// Loads what visitors see, so a change made in the admin shows on the next page load.
// The site settings (open or closed, caps, page switches, wording) are read fresh every time.
// The catalog is fetched by version, so it is cached but never out of date.
(function () {
  var sitePromise = null;

  function readSite() {
    if (!sitePromise) {
      sitePromise = fetch("/api/site", { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("site request failed (" + r.status + ")");
        return r.json();
      });
    }
    return sitePromise;
  }

  // Returns { site } or, with withItems, { site, sections, items }.
  window.vsLoad = function (withItems) {
    return readSite().then(function (live) {
      if (!withItems) return { site: live.site || {} };
      return fetch("/api/catalog?v=" + encodeURIComponent(live.v)).then(function (r) {
        if (!r.ok) throw new Error("catalog request failed (" + r.status + ")");
        return r.json();
      }).then(function (data) {
        data.site = live.site || data.site || {};
        return data;
      });
    });
  };

  // A read-only demo says so on every page.
  readSite().then(function (live) {
    if (live.demo && window.vsDemoBadge) window.vsDemoBadge("site");
  }).catch(function () { /* no label */ });

  // The owner picks the look guests see first. Visitors can still choose their own.
  readSite().then(function (live) {
    var site = live.site || {};
    if (window.VS_THEME && window.VS_THEME.setSiteDefault) window.VS_THEME.setSiteDefault(site.defaultTheme || "auto");
  }).catch(function () { /* keep the current look */ });

  // The WANTED BOARD tab is hidden while the board is switched off or the store is closed.
  readSite().then(function (live) {
    var site = live.site || {};
    var off = (site.wanted && site.wanted.enabled === false) || (site.store && site.store.open === false);
    if (!off) return;
    document.querySelectorAll('a[href="wanted.html"]').forEach(function (a) { a.style.display = "none"; });
  }).catch(function () { /* the tab just stays visible */ });
})();
