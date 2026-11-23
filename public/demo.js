// Demo label. Shown only when the server says this is a read-only demo (DEMO_MODE=1).
// A small tag in the lower right corner: a short explanation, and a button to the other side of the site.
(function () {
  window.vsDemoBadge = function (here) {
    if (document.getElementById("demoBadge")) return;
    var box = document.createElement("div");
    box.id = "demoBadge";
    box.className = "demo-badge";
    box.setAttribute("role", "note");

    var tag = document.createElement("strong");
    tag.textContent = "DEMO MODE";
    var text = document.createElement("span");
    text.className = "demo-text";
    text.textContent = "Read only, with made-up sample data. Nothing here is saved or sent.";

    var go = document.createElement("a");
    go.className = "demo-go";
    go.href = here === "admin" ? "/" : "/admin/";
    go.textContent = here === "admin" ? "VIEW SITE" : "ADMIN";

    var close = document.createElement("button");
    close.type = "button";
    close.className = "demo-x";
    close.setAttribute("aria-label", "Hide the demo note");
    close.textContent = "×";
    close.addEventListener("click", function () {
      text.hidden = true;
      close.hidden = true;
    });

    box.append(tag, text, go, close);
    document.body.append(box);
  };
})();
