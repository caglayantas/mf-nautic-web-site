/* =========================================================
   MF NAUTIC TURKEY — /api/nightly-rebuild
   Vercel zamanlanmış görevi (bkz. vercel.json > crons) her gece
   çağırır. Paneldeki ürünler yayındaki data/products.json ile
   aynı değilse siteyi yeniden yayınlatır; böylece yeni ürünlerin
   kalıcı sayfası ve sitemap kaydı kendiliğinden oluşur.
   DEPLOY_HOOK_URL: Vercel > Settings > Git > Deploy Hooks (main).
   CRON_SECRET tanımlıysa yalnızca Vercel'in çağrıları kabul edilir.
   ========================================================= */
var catalogUrls = require("../scripts/catalog.js").catalogUrls;

var SUPABASE_URL = "https://bawkhuehmbskhjikjztg.supabase.co";
var SUPABASE_KEY = "sb_publishable_3g4Ij5yTpHS5nHy5fwQ5yQ_npYr2nb7";
var LIVE_DATA = "https://www.mfnautic.com/data/products.json";

async function getJson(url, headers) {
  var r = await fetch(url, { headers: headers || {}, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("HTTP " + r.status + " " + new URL(url).pathname);
  return r.json();
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  var secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== "Bearer " + secret) {
    return res.status(401).json({ ok: false });
  }

  try {
    var urls = catalogUrls(SUPABASE_URL);
    var auth = { apikey: SUPABASE_KEY };
    var got = await Promise.all([
      getJson(urls.products, auth),
      getJson(urls.documents, auth),
      getJson(LIVE_DATA + "?t=" + Date.now())
    ]);
    if (!got[0].length) throw new Error("Supabase boş ürün listesi döndürdü");

    var live = got[2];
    var changed = JSON.stringify([got[0], got[1]]) !== JSON.stringify([live.products, live.documents]);
    var hook = process.env.DEPLOY_HOOK_URL;
    if (!changed) return res.status(200).json({ ok: true, changed: false, hookReady: !!hook });

    if (!hook) throw new Error("ürünler değişmiş ama DEPLOY_HOOK_URL tanımlı değil");
    var r = await fetch(hook, { method: "POST", signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error("Deploy Hook HTTP " + r.status);
    console.log("[nightly-rebuild] ürünler değişmiş, yeni yayın başlatıldı");
    return res.status(200).json({ ok: true, changed: true, deployed: true });
  } catch (err) {
    console.error("[nightly-rebuild]", err.message);
    return res.status(502).json({ ok: false });
  }
};
