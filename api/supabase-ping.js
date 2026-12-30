/* =========================================================
   MF NAUTIC TURKEY — /api/supabase-ping
   Vercel zamanlanmış görevi (bkz. vercel.json > crons) her gün
   çağırır. Ücretsiz Supabase projeleri uzun süre istek almazsa
   duraklatılır; bu görev veritabanına gerçek bir sorgu atar.
   CRON_SECRET ortam değişkeni tanımlıysa yalnızca Vercel'in
   kendi çağrıları kabul edilir.
   ========================================================= */
var SUPABASE_URL = "https://bawkhuehmbskhjikjztg.supabase.co";
var SUPABASE_KEY = "sb_publishable_3g4Ij5yTpHS5nHy5fwQ5yQ_npYr2nb7";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  var secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== "Bearer " + secret) {
    return res.status(401).json({ ok: false });
  }

  var lastError;
  for (var attempt = 1; attempt <= 3; attempt++) {
    try {
      var r = await fetch(SUPABASE_URL + "/rest/v1/products?select=id&limit=1", {
        headers: { apikey: SUPABASE_KEY },
        signal: AbortSignal.timeout(10000)
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      await r.json();
      return res.status(200).json({ ok: true, attempt: attempt });
    } catch (err) {
      lastError = err;
      if (attempt < 3) await new Promise(function (ok) { setTimeout(ok, 2000); });
    }
  }
  console.error("[supabase-ping] Supabase yanıt vermedi:", lastError);
  return res.status(502).json({ ok: false });
};
