/* =========================================================
   MF NAUTIC TURKEY — product-templates.js
   Ürün kartı ve ürün detay şablonları. Hem tarayıcıda (canlı
   güncelleme, dil değişimi) hem de scripts/build.js içinde
   (kalıcı HTML üretimi) aynı kod kullanılır.
   mf-supabase.js'ten sonra yüklenmelidir.
   ========================================================= */
(function (global) {
  var MF = global.MF;
  var SITE_ORIGIN = "https://www.mfnautic.com";
  var esc = MF.escapeHtml;

  function tr(row, field, lang) {
    if (!row) return "";
    var v = row[field + "_" + lang];
    if (v === undefined || v === null || v === "") v = row[field + "_tr"];
    return v === undefined || v === null ? "" : v;
  }
  function list(v) { return Array.isArray(v) ? v : []; }
  function text(item, lang) { return (item && (item[lang] || item.tr)) || ""; }

  /* pages: { "urun-slug": "dosya.html" } — derlemede sayfası üretilmiş ürünler.
     Sonradan eklenen ürünler bir sonraki derlemeye kadar urun.html'i kullanır. */
  function productHref(slug, pages) {
    if (pages && Object.prototype.hasOwnProperty.call(pages, slug)) return pages[slug];
    return "urun.html?slug=" + encodeURIComponent(slug);
  }
  function productUrl(slug, pages) { return SITE_ORIGIN + "/urunler/" + productHref(slug, pages); }

  function card(p, lang, pages) {
    var en = lang === "en";
    var title = tr(p, "title", lang), tag = tr(p, "tag", lang);
    var href = esc(productHref(p.slug, pages));
    var waText = en ? "Hello, I would like information about " + title + "."
                    : "Merhaba, " + title + " hakkında bilgi almak istiyorum.";
    var media = p.image_url
      ? '<img src="' + esc(p.image_url) + '" alt="' + esc(title) + '" loading="lazy">'
      : MF.icon(p.icon);
    return (
      '<div class="prod-card">' +
      '<a href="' + href + '" class="prod-media" aria-label="' + esc(title) + '">' + media + "</a>" +
      '<div class="prod-body">' +
      (tag ? '<span class="tag-badge" style="margin-bottom:10px">' + esc(tag) + "</span>" : "") +
      '<h3><a href="' + href + '" style="color:inherit;text-decoration:none">' + esc(title) + "</a></h3>" +
      "<p>" + esc(tr(p, "summary", lang)) + "</p>" +
      '<div class="prod-foot">' +
      '<a href="' + href + '">' + (en ? "Details" : "Detayları Gör") + MF.icon("arrow-right") + "</a>" +
      '<a href="../iletisim.html?subject=urun&amp;msg=' + encodeURIComponent(waText) + '" class="wa-link">' +
      (en ? "Request Info" : "Bilgi İste") + "</a>" +
      "</div></div></div>"
    );
  }

  function check(t) {
    return '<li><span class="tick">' + MF.icon("check") + "</span><span>" + esc(t) + "</span></li>";
  }

  function docCard(doc, lang) {
    var note = tr(doc, "note", lang);
    var links = list(doc.links).map(function (l) {
      var local = l.url && l.url.indexOf("/assets/") === 0;
      return '<a href="' + esc(l.url) + '"' + (local ? " download" : ' target="_blank" rel="noopener"') +
        ' class="lang-pill">' + MF.icon("download") + "<span>" + esc(l.label || l.lang) + "</span></a>";
    }).join("");
    return (
      '<div class="pd-doc-card"><div class="pd-doc-card-head"><div class="doc-ic">' + MF.icon("file-text") + "</div>" +
      "<div><b>" + esc(tr(doc, "title", lang)) + "</b>" +
      (note ? '<span class="pd-doc-note">' + esc(note) + "</span>" : "") +
      '</div></div><div class="pd-doc-langs">' + links + "</div></div>"
    );
  }

  /* Detay sayfasının tamamı: html = id -> iç HTML, show = id -> görünür mü,
     attrs = id -> { nitelik: değer }. */
  function detail(p, docs, lang, pages) {
    var en = lang === "en";
    var title = tr(p, "title", lang), summary = tr(p, "summary", lang), tag = tr(p, "tag", lang);
    var url = productUrl(p.slug, pages);
    var img = p.image_url
      ? (/^https?:/.test(p.image_url) ? p.image_url : SITE_ORIGIN + p.image_url)
      : SITE_ORIGIN + "/assets/images/banners/banner-teak-deck.jpg";
    var media = p.image_url
      ? '<img src="' + esc(p.image_url) + '" alt="' + esc(title) + '" loading="lazy">'
      : '<div class="cls">' + MF.icon(p.icon) + "</div>";
    var embed = MF.youtubeEmbed(p.video_url);
    var cat = p.categories;
    var catTitle = cat ? tr(cat, "title", lang) : "";
    var ogTitle = title + " | MF Nautic Turkey";
    var quote = en ? "Hello, I would like a price quote for " + title + "."
                   : "Merhaba, " + title + " için fiyat teklifi almak istiyorum.";

    var crumbs = [
      { name: en ? "Home" : "Anasayfa", item: SITE_ORIGIN + "/" },
      { name: en ? "Products" : "Ürünler", item: SITE_ORIGIN + "/urunler/index.html" }
    ];
    if (cat) crumbs.push({ name: catTitle, item: SITE_ORIGIN + "/urunler/" + cat.slug + ".html" });
    crumbs.push({ name: title, item: url });

    return {
      docTitle: title + (en ? " Technical Data | MF Nautic Turkey" : " Teknik Özellikleri | MF Nautic Turkey"),
      html: {
        "pd-title": esc(title),
        "pd-lead": esc(summary),
        "pd-badge": esc(tag),
        "pd-crumb-current": esc(title),
        "pd-crumb-cat": cat
          ? '<a href="' + esc(cat.slug) + '.html">' + esc(catTitle) + "</a>" +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>'
          : "",
        "pd-about-title": esc(title),
        "pd-about-body": esc(tr(p, "body", lang) || summary),
        "pd-media": media,
        "pd-media-2": media,
        "pd-features": list(p.features).map(function (f) { return check(text(f, lang)); }).join(""),
        "pd-spec-table": list(p.specs).map(function (s) {
          return "<tr><td>" + esc(tr(s, "k", lang)) + "</td><td>" + esc(tr(s, "v", lang)) + "</td></tr>";
        }).join(""),
        "pd-packaging": list(p.packaging).map(function (x) { return check(text(x, lang)); }).join(""),
        "pd-docs-list": list(docs).map(function (d) { return docCard(d, lang); }).join(""),
        "pd-video-wrap": embed
          ? '<iframe src="' + esc(embed) + '" title="' + esc(title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>'
          : "",
        "pd-cta-title": esc(en ? "Get a quote for " + title : title + " için teklif alın")
      },
      show: {
        "pd-badge": !!tag,
        "pd-spec-section": list(p.specs).length > 0,
        "pd-pack-section": list(p.packaging).length > 0,
        "pd-docs-section": list(docs).length > 0,
        "pd-video-section": !!embed
      },
      attrs: {
        "meta-desc": { content: summary },
        "canonical-tag": { href: url },
        "og-title": { content: ogTitle },
        "og-desc": { content: summary },
        "og-url": { content: url },
        "og-image": { content: img },
        "twitter-title": { content: ogTitle },
        "twitter-desc": { content: summary },
        "twitter-image": { content: img },
        "pd-cta-link": { href: "../iletisim.html?subject=urun&msg=" + encodeURIComponent(quote) }
      },
      jsonld: {
        "product-jsonld": {
          "@context": "https://schema.org",
          "@type": "Product",
          "name": title,
          "description": summary,
          "image": img,
          "url": url,
          "brand": { "@type": "Brand", "name": "Tikal Marine Systems" },
          "manufacturer": { "@type": "Organization", "name": "Tikal Marine Systems GmbH" }
        },
        "breadcrumb-jsonld": {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          "itemListElement": crumbs.map(function (c, i) {
            return { "@type": "ListItem", "position": i + 1, "name": c.name, "item": c.item };
          })
        }
      }
    };
  }

  /* Derlemenin sayfaya gömdüğü son bilinen veri (yoksa null). */
  function embedded() {
    var el = document.getElementById("mf-data");
    if (!el) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }

  global.MFProducts = { card: card, detail: detail, productHref: productHref, embedded: embedded };
})(window);
