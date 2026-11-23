// Shows a browser notification when the owner replies to a request.
// The push message has no content. The wording comes from the site settings.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("push", function (event) {
  event.waitUntil((async function () {
    var title = "Vault Stockroom";
    var body = "The owner replied to your request.";
    try {
      var res = await fetch("/api/site");
      var data = await res.json();
      var site = data.site || {};
      var n = site.notify || {};
      title = n.title || site.campName || title;
      body = n.text || body;
    } catch (e) { /* offline: use the defaults */ }
    await self.registration.showNotification(title, {
      body: body,
      tag: "vs-order",
      renotify: true,
      data: { url: "/order.html?latest=1" },
    });
  })());
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "/order.html";
  event.waitUntil((async function () {
    var all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (var i = 0; i < all.length; i++) {
      var c = all[i];
      if (c.url.indexOf("/order.html") !== -1 && "focus" in c) {
        await c.focus();
        if ("navigate" in c) { try { await c.navigate(url); } catch (e) { /* ignore */ } }
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
