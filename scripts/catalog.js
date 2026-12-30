/* Yayınlanan ürün verisinin Supabase sorguları.
   scripts/build.js ve api/nightly-rebuild.js ortak kullanır; ikisi aynı veriyi
   görmezse gece görevi her gece boşuna yayın başlatır. */
exports.catalogUrls = (base) => ({
  products: base + "/rest/v1/products?select=*,categories(slug,title_tr,title_en)&published=eq.true&order=sort_order,slug",
  documents: base + "/rest/v1/documents?select=*&product_id=not.is.null&order=sort_order,id"
});
