/* =========================================================
   MF NAUTIC TURKEY — scripts/build.js   (node scripts/build.js)
   Siteyi dist/ klasörüne üretir (bağımlılık yok, Node 20+):
     - her ürün için kalıcı urunler/<slug>.html sayfası
     - ürünleri içine yazılmış kategori sayfaları
     - sitemap.xml ve data/products.json (son bilinen ürünler)
   Ürün verisi sırasıyla şuralardan alınır:
     1) Supabase   2) yayındaki sitenin data/products.json dosyası
     3) depodaki data/products.json
   Hiçbiri yoksa derleme durur; yayındaki sürüm aynen kalır.
   --snapshot : Supabase'den gelen veriyi depodaki dosyaya da yazar.
   ========================================================= */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const SITE = "https://www.mfnautic.com";
const SNAPSHOT = path.join(ROOT, "data", "products.json");

/* Tarayıcıyla aynı şablonlar */
const sandbox = { console, URLSearchParams };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of ["mf-supabase.js", "product-templates.js"]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, "assets/js", f), "utf8"), sandbox, { filename: f });
}
const { MF, MFProducts } = sandbox;

/* ---------------- Veri ---------------- */
async function getJson(url, headers) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      last = e;
      if (i < 2) await new Promise((ok) => setTimeout(ok, 1500));
    }
  }
  throw last;
}

function validate(d) {
  if (!d || !Array.isArray(d.products) || !d.products.length || !Array.isArray(d.documents)) {
    throw new Error("ürün listesi boş veya geçersiz");
  }
  for (const p of d.products) {
    if (!/^[A-Za-z0-9_-]+$/.test(p.slug || "")) throw new Error("geçersiz ürün slug'ı: " + p.slug);
  }
  return d;
}

async function fromSupabase() {
  const headers = { apikey: MF.config.key };
  const rest = MF.config.url + "/rest/v1/";
  const [products, documents] = await Promise.all([
    getJson(rest + "products?select=*,categories(slug,title_tr,title_en)&published=eq.true&order=sort_order,slug", headers),
    getJson(rest + "documents?select=*&product_id=not.is.null&order=sort_order,id", headers)
  ]);
  return validate({ products, documents });
}

async function loadData() {
  const sources = [
    ["Supabase", fromSupabase],
    ["yayındaki site", async () => validate(await getJson(SITE + "/data/products.json"))],
    ["depodaki data/products.json", async () => validate(JSON.parse(fs.readFileSync(SNAPSHOT, "utf8")))]
  ];
  for (const [name, load] of sources) {
    try {
      const data = await load();
      console.log(`Ürün kaynağı: ${name} (${data.products.length} ürün)`);
      return { data, name };
    } catch (e) {
      console.warn(`UYARI: ${name} kullanılamadı: ${e.message}`);
    }
  }
  throw new Error("Hiçbir kaynaktan ürün verisi alınamadı.");
}

/* Supabase Storage'daki görseller siteye kopyalanır ki Supabase kapalıyken de
   görünsünler. Dosya adları benzersizdir (yüklemede üretilir), bu yüzden depodaki
   ya da yayındaki kopya güvenle kullanılabilir. */
const MIRROR = "assets/images/supabase/";
async function mirrorImage(p, saveToRepo) {
  const url = p.image_url || "";
  if (!url.startsWith(MF.config.url + "/storage/")) return p;
  const file = MIRROR + path.basename(new URL(url).pathname);
  const target = path.join(DIST, file);
  if (!fs.existsSync(target)) {
    let buf;
    for (const src of [url, SITE + "/" + file]) {
      try {
        const r = await fetch(src, { signal: AbortSignal.timeout(20000) });
        if (!r.ok || !/^image\//.test(r.headers.get("content-type") || "")) throw new Error("HTTP " + r.status);
        buf = Buffer.from(await r.arrayBuffer());
        break;
      } catch (e) { console.warn(`UYARI: görsel alınamadı (${src}): ${e.message}`); }
    }
    if (!buf) return p;
    for (const root of saveToRepo ? [DIST, ROOT] : [DIST]) {
      fs.mkdirSync(path.join(root, MIRROR), { recursive: true });
      fs.writeFileSync(path.join(root, file), buf);
    }
  }
  return { ...p, image_url: "/" + file };
}

/* ---------------- HTML yardımcıları ---------------- */
const jsonScript = (id, type, v) =>
  `<script type="${type}" id="${id}">${JSON.stringify(v).replace(/</g, "\\u003c")}</script>`;

function openTag(html, id) {
  const m = new RegExp(`<([a-z0-9]+)\\b[^>]*\\bid="${id}"[^>]*>`).exec(html);
  if (!m) throw new Error(`şablonda #${id} bulunamadı`);
  return { start: m.index, end: m.index + m[0].length, tag: m[1], text: m[0] };
}
/* Şablondaki doldurulan öğeler aynı türden iç öğe içermez; ilk kapanış doğru kapanıştır. */
function setInner(html, id, inner) {
  const t = openTag(html, id);
  const close = html.indexOf(`</${t.tag}>`, t.end);
  return html.slice(0, t.end) + inner + html.slice(close);
}
function setAttr(html, id, name, value) {
  const t = openTag(html, id);
  const re = new RegExp(` ${name}="[^"]*"`);
  if (!re.test(t.text)) throw new Error(`#${id} üzerinde ${name} yok`);
  return html.slice(0, t.start) + t.text.replace(re, () => ` ${name}="${MF.escapeHtml(value)}"`) + html.slice(t.end);
}
function setVisible(html, id, visible) {
  const t = openTag(html, id);
  let tag = t.text.replace(/;?display:none/, "").replace(' style=""', "");
  if (!visible) tag = / style="/.test(tag) ? tag.replace(/ style="([^"]*)"/, ' style="$1;display:none"') : tag.replace(/>$/, ' style="display:none">');
  return html.slice(0, t.start) + tag + html.slice(t.end);
}
const beforeFirstScript = (html, block) => html.replace(/(\s*)<script src="https:\/\/cdn\.jsdelivr/, (m) => "\n  " + block + m);

/* ---------------- Sayfalar ---------------- */
function productPage(template, p, docs, pages) {
  const d = MFProducts.detail(p, docs, "tr", pages);
  let h = template.replace(/<title>[^<]*<\/title>/, () => `<title>${MF.escapeHtml(d.docTitle)}</title>`);
  for (const [id, v] of Object.entries(d.html)) h = setInner(h, id, v);
  for (const [id, v] of Object.entries(d.show)) h = setVisible(h, id, v);
  for (const [id, a] of Object.entries(d.attrs)) for (const [k, v] of Object.entries(a)) h = setAttr(h, id, k, v);
  h = setAttr(h, "pd-robots", "content", "index, follow");
  const ld = Object.entries(d.jsonld).map(([id, v]) => jsonScript(id, "application/ld+json", v)).join("\n");
  h = h.replace("</head>", () => ld + "\n</head>");
  return beforeFirstScript(h, jsonScript("mf-data", "application/json", { product: p, documents: docs, pages }));
}

function categoryPage(html, products, pages) {
  const cards = products.map((p) => MFProducts.card(p, "tr", pages)).join("\n");
  const re = /(<div class="prod-grid" id="prod-grid"[^>]*>)<div class="form-note">[^<]*<\/div>(<\/div>)/;
  if (!re.test(html)) throw new Error("kategori sayfasında ürün alanı bulunamadı");
  html = html.replace(re, (m, a, b) => a + (cards || '<p class="form-note">Bu kategoride henüz ürün eklenmedi.</p>') + b);
  return beforeFirstScript(html, jsonScript("mf-data", "application/json", { products, pages }));
}

const PRIORITY = [
  [/^index\.html$/, "weekly", "1.0"], [/^urunler\/index\.html$/, "weekly", "0.9"],
  [/^(hakkimizda|iletisim)\.html$/, "monthly", "0.6"],
  [/^(gizlilik|kullanim|kvkk|cerez)-/, "yearly", "0.3"], [/./, "monthly", "0.7"]
];
function sitemap(files, lastmods, categories) {
  const rows = files.map((f) => {
    let [, freq, prio] = PRIORITY.find(([re]) => re.test(f));
    if (categories.has(f)) prio = "0.8";
    const lm = lastmods[f] ? `<lastmod>${lastmods[f]}</lastmod>` : "";
    return `  <url><loc>${SITE}/${f === "index.html" ? "" : f}</loc>${lm}<changefreq>${freq}</changefreq><priority>${prio}</priority></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}

async function main() {
  const { data, name } = await loadData();
  const snapshot = JSON.stringify(data, null, 1) + "\n";
  if (process.argv.includes("--snapshot")) {
    if (name !== "Supabase") throw new Error("--snapshot yalnızca Supabase'e ulaşıldığında yazılır");
    fs.writeFileSync(SNAPSHOT, snapshot);
  }

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST);
  for (const d of ["assets", "urunler", "yonetim", "admin"]) fs.cpSync(path.join(ROOT, d), path.join(DIST, d), { recursive: true });
  for (const f of fs.readdirSync(ROOT)) if (/\.html$|^robots\.txt$/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
  fs.mkdirSync(path.join(DIST, "data"));
  fs.writeFileSync(path.join(DIST, "data", "products.json"), snapshot);

  data.products = await Promise.all(data.products.map((p) => mirrorImage(p, process.argv.includes("--snapshot"))));

  /* data-requires="x.html": hedef sayfa yoksa menü/footer satırı yayınlanmaz */
  const rootPages = fs.readdirSync(DIST).filter((f) => f.endsWith(".html"));
  const sources = [...rootPages, ...fs.readdirSync(path.join(DIST, "urunler")).filter((f) => f.endsWith(".html")).map((f) => "urunler/" + f)];
  const read = (f) => fs.readFileSync(path.join(DIST, f), "utf8");
  const write = (f, s) => fs.writeFileSync(path.join(DIST, f), s);
  for (const f of sources) {
    write(f, read(f).replace(/^[ \t]*<li data-requires="([^"]+)">.*<\/li>\r?\n/gm, (line, target) => {
      if (rootPages.includes(target)) return line.replace(/ data-requires="[^"]+"/, "");
      return "";
    }));
  }
  if (!rootPages.includes("sss.html")) console.warn("UYARI: sss.html yok; SSS bağlantıları yayınlanmadı.");

  /* Ürün sayfası adı: <slug>.html; var olan bir sayfayla çakışırsa <slug>-urun.html */
  const taken = new Set(sources.map((f) => path.basename(f).toLowerCase()));
  const pages = {};
  for (const p of data.products) {
    let file = p.slug + ".html";
    if (taken.has(file.toLowerCase())) file = p.slug + "-urun.html";
    if (taken.has(file.toLowerCase())) throw new Error("sayfa adı çakışması: " + file);
    taken.add(file.toLowerCase());
    pages[p.slug] = file;
  }

  const template = read("urunler/urun.html");
  const lastmods = {};
  for (const p of data.products) {
    const f = "urunler/" + pages[p.slug];
    write(f, productPage(template, p, data.documents.filter((d) => d.product_id === p.id), pages));
    if (p.updated_at) lastmods[f] = String(p.updated_at).slice(0, 10);
  }
  write("urunler/urun.html", beforeFirstScript(template, jsonScript("mf-data", "application/json", { pages })));

  const categories = new Set();
  for (const f of sources) {
    const m = /id="prod-grid" data-cat-slug="([^"]+)"/.exec(read(f));
    if (!m) continue;
    categories.add(f);
    write(f, categoryPage(read(f), data.products.filter((p) => p.categories && p.categories.slug === m[1]), pages));
  }

  const listed = sources.filter((f) => f !== "404.html" && f !== "urunler/urun.html");
  listed.sort((a, b) => (b === "index.html") - (a === "index.html"));
  write("sitemap.xml", sitemap([...listed, ...Object.values(pages).map((f) => "urunler/" + f)], lastmods, categories));
  console.log(`dist/ hazır: ${data.products.length} ürün sayfası, ${categories.size} kategori sayfası.`);
}

main().catch((e) => { console.error("DERLEME HATASI:", e.message); process.exit(1); });
