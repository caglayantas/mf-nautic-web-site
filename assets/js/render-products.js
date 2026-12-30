/* =========================================================
   MF NAUTIC TURKEY — render-products.js
   Kategori sayfalarındaki ürünler derlemede HTML'e yazılır.
   Bu dosya sayfayı Supabase'deki güncel veriyle tazeler; Supabase'e
   ulaşılamazsa ya da boş dönerse sayfadaki ürünlere dokunmaz.
   ========================================================= */
(function () {
  document.addEventListener("DOMContentLoaded", async function () {
    var container = document.getElementById("prod-grid");
    if (!container) return;
    var data = MFProducts.embedded() || {};
    var products = data.products || [];
    var pages = data.pages || {};

    function render() {
      var lang = MF.getLang();
      container.innerHTML = products.length
        ? products.map(function (p) { return MFProducts.card(p, lang, pages); }).join("")
        : '<p class="form-note">' + (lang === "en" ? "No products in this category yet." : "Bu kategoride henüz ürün eklenmedi.") + "</p>";
    }

    if (products.length && MF.getLang() !== "tr") render();
    document.querySelectorAll(".lang-switch button").forEach(function (btn) {
      btn.addEventListener("click", function () { setTimeout(render, 0); });
    });

    var live = [];
    try {
      live = await MF.getProductsByCategorySlug(container.getAttribute("data-cat-slug"));
    } catch (e) { console.error("[MF] Canlı ürünler alınamadı:", e); }
    if (live.length) products = live;
    if (live.length || !products.length) render();
  });
})();
