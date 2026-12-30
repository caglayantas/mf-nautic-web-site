/* =========================================================
   MF NAUTIC TURKEY — product-detail.js
   Ürün detay sayfaları derlemede kalıcı HTML olarak üretilir
   (urunler/<slug>.html). Bu dosya onları Supabase'deki güncel
   veriyle tazeler; ulaşılamazsa sayfa olduğu gibi kalır.
   urun.html?slug=... ise henüz kalıcı sayfası üretilmemiş yeni
   ürünler içindir; sayfası olan ürünleri oraya yönlendirir.
   ========================================================= */
(function () {
  var product = null, docs = [], pages = {};

  function render() {
    if (!product) return;
    var d = MFProducts.detail(product, docs, MF.getLang(), pages);
    document.title = d.docTitle;
    Object.keys(d.html).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.innerHTML !== d.html[id]) el.innerHTML = d.html[id];
    });
    Object.keys(d.show).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.display = d.show[id] ? "" : "none";
    });
    Object.keys(d.attrs).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) Object.keys(d.attrs[id]).forEach(function (a) { el.setAttribute(a, d.attrs[id][a]); });
    });
    Object.keys(d.jsonld).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) {
        el = document.createElement("script");
        el.type = "application/ld+json";
        el.id = id;
        document.head.appendChild(el);
      }
      el.textContent = JSON.stringify(d.jsonld[id]);
    });
  }

  function showNotFound() {
    document.getElementById("pd-content").style.display = "none";
    document.getElementById("pd-notfound").style.display = "";
    document.getElementById("pd-title").textContent = "—";
    // Boş sayfanın (soft-404) indekslenmesini önle
    document.getElementById("pd-robots").setAttribute("content", "noindex, follow");
  }

  document.addEventListener("DOMContentLoaded", async function () {
    var data = MFProducts.embedded() || {};
    pages = data.pages || {};
    var slug;
    if (data.product) {
      product = data.product;
      docs = data.documents || [];
      slug = product.slug;
      if (MF.getLang() !== "tr") render();
    } else {
      slug = new URLSearchParams(window.location.search).get("slug");
      if (slug && Object.prototype.hasOwnProperty.call(pages, slug)) {
        window.location.replace(pages[slug]);
        return;
      }
    }
    document.querySelectorAll(".lang-switch button").forEach(function (btn) {
      btn.addEventListener("click", function () { setTimeout(render, 0); });
    });

    var live = null;
    try { live = slug ? await MF.getProductBySlug(slug) : null; }
    catch (e) { console.error("[MF] Canlı ürün alınamadı:", e); }
    if (live) {
      var liveDocs = [];
      try { liveDocs = await MF.getDocumentsByProductId(live.id); }
      catch (e) { console.error("[MF] Canlı dokümanlar alınamadı:", e); }
      product = live;
      if (liveDocs.length) docs = liveDocs;
      render();
      if (!data.product) document.getElementById("pd-robots").setAttribute("content", "index, follow");
    } else if (!product) {
      showNotFound();
    }
  });
})();
