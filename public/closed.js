/* "Sorry, we're closed" sign. The owner flips the store switch in the admin.
   Wording comes from the site settings: store.closedTitle and store.closedText. */
(function () {
  var DEFAULT_TITLE = "SORRY, WE'RE CLOSED";
  var DEFAULT_TEXT = "We are not currently taking requests. Please check back later.";
  var DEFAULT_LINK = "If you have an open request, check on it here.";

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // Returns true when the store is closed. hideIds are page sections to hide while closed.
  window.applyStoreState = function (site, hideIds) {
    var store = site && site.store;
    if (!store || store.open !== false) return false;
    (hideIds || []).forEach(function (id) {
      var n = document.getElementById(id);
      if (n) n.style.display = "none";
    });
    // No new requests while closed, so the REQUEST and WANTED BOARD tabs go too. MY REQUESTS stays.
    document.querySelectorAll('a[href="request.html"], a[href="wanted.html"]').forEach(function (a) { a.style.display = "none"; });
    if (document.getElementById("closedSign")) return true;

    var wrap = make("div", "closed-sign");
    wrap.id = "closedSign";
    wrap.setAttribute("role", "status");
    var board = make("div", "closed-board");
    board.append(make("div", "closed-title", store.closedTitle || DEFAULT_TITLE));
    board.append(make("p", "closed-text", store.closedText || DEFAULT_TEXT));
    var link = make("a", "closed-link", store.closedLinkText || DEFAULT_LINK);
    link.href = "order.html";
    board.append(link);
    wrap.append(board);

    var nav = document.getElementById("navRow");
    if (nav && nav.parentNode) nav.parentNode.insertBefore(wrap, nav.nextSibling);
    else document.body.insertBefore(wrap, document.body.firstChild);
    return true;
  };
})();
