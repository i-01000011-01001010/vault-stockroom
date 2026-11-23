// Visitor view of one request: status, the owner's answer, a message thread,
// and an optional browser notification for when the owner replies.
(function () {
  "use strict";
  const main = document.getElementById("orderMain");
  const params = new URLSearchParams(location.search);
  const id = params.get("id") || "";
  const token = params.get("t") || "";
  const LABEL = { new: "WAITING FOR THE OWNER", accepted: "ACCEPTED, NOW AN ORDER", denied: "DECLINED", countered: "COUNTER OFFER", completed: "COMPLETED", cancelled: "CANCELLED" };
  const ACTION_TEXT = {
    sent: "Request sent", accept: "Owner accepted", deny: "Owner declined", counter: "Owner sent a counter offer",
    complete: "Marked completed", reopen: "Reopened", accept_counter: "You accepted the counter offer",
    decline_counter: "You declined the counter offer", cancel: "You cancelled the request", blocked: "",
  };

  let draft = "";      // what the visitor has typed but not sent, kept across refreshes
  let lastSig = "";    // skip redraws when nothing changed

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  // Each requested item is its own block: the name, then its level and chosen mods.
  function detailLines(i) {
    const out = [];
    if (i.level) out.push("Level: " + i.level);
    for (const m of i.mods || []) out.push((m.piece ? m.piece + " " : "") + m.slot + ": " + m.mod);
    return out;
  }
  function itemBlock(name, lines) {
    const li = el("li");
    li.append(el("div", "oi-name", name));
    for (const d of lines) li.append(el("div", "oi-detail", d));
    return li;
  }
  const when = (iso) => { try { return new Date(iso).toLocaleString(); } catch { return iso; } };

  async function call(path, method, body) {
    const res = await fetch(path, {
      method, headers: { "X-Requested-With": "vault-stockroom", "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Something went wrong.");
    return data;
  }

  function mine() {
    try { return JSON.parse(localStorage.getItem("vs_orders") || "[]"); } catch { return []; }
  }
  const orderUrl = (o) => "order.html?id=" + encodeURIComponent(o.id) + "&t=" + encodeURIComponent(o.token);

  /* ---------------- list of my requests ---------------- */
  function list() {
    main.textContent = "";
    const sec = el("section", "section");
    const lh = el("div", "section-head");
    lh.append(el("span", "section-title", "MY REQUESTS"));
    sec.append(lh);
    const all = mine();
    if (!all.length) sec.append(el("p", "note", "No requests from this browser yet. Pick items in the catalog, then press SEND REQUEST on the REQUEST page."));
    for (const o of all) {
      const a = el("a", "order-link", "Request " + o.id + " (" + when(o.at) + ")");
      a.href = orderUrl(o);
      sec.append(a, document.createElement("br"));
    }
    main.append(sec);
  }

  // Opened from a browser notification: go straight to the request that changed most recently.
  async function openLatest() {
    const all = mine().slice(0, 8);
    const found = await Promise.all(all.map(async (o) => {
      try {
        const res = await fetch("/api/orders/" + encodeURIComponent(o.id) + "?t=" + encodeURIComponent(o.token));
        if (!res.ok) return null;
        const d = await res.json();
        return { o, at: d.updatedAt || "" };
      } catch { return null; }
    }));
    const best = found.filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
    if (best) location.replace(orderUrl(best.o));
    else list();
  }

  /* ---------------- browser notifications ---------------- */
  const pushKey = "vs_push_" + id;
  const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function keyBytes(b64) {
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }
  function pushOn() { try { return localStorage.getItem(pushKey) === "1"; } catch { return false; } }
  function setPushOn(v) { try { if (v) localStorage.setItem(pushKey, "1"); else localStorage.removeItem(pushKey); } catch { /* ignore */ } }

  async function turnOnPush(o) {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") throw new Error("Notifications are blocked for this site. Allow them in your browser settings, then try again.");
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    const opts = { userVisibleOnly: true, applicationServerKey: keyBytes(o.push.key) };
    if (!sub) {
      sub = await reg.pushManager.subscribe(opts);
    }
    try {
      await call("/api/orders/" + id + "/push", "POST", { t: token, endpoint: sub.endpoint, on: true });
    } catch (e) {
      // An old subscription made with a different key cannot be reused. Start over once.
      await sub.unsubscribe();
      sub = await reg.pushManager.subscribe(opts);
      await call("/api/orders/" + id + "/push", "POST", { t: token, endpoint: sub.endpoint, on: true });
    }
    setPushOn(true);
  }

  async function turnOffPush() {
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = reg && (await reg.pushManager.getSubscription());
      if (sub) await call("/api/orders/" + id + "/push", "POST", { t: token, endpoint: sub.endpoint, on: false });
    } catch { /* nothing to undo */ }
    setPushOn(false);
  }

  function notifyBox(o, redraw) {
    const box = el("div", "order-box");
    box.append(el("strong", null, "GET A NOTICE WHEN THE OWNER REPLIES"));
    const msg = el("div", "form-status");
    if (!pushSupported()) {
      box.append(el("p", "note", isIos()
        ? "On iPhone and iPad, add this site to your Home Screen first (Share, then Add to Home Screen), then open it from there to turn on notices. Until then, bookmark this page and check back."
        : "This browser cannot show notices. Bookmark this page and check back later."));
      return box;
    }
    if (pushOn() && Notification.permission === "granted") {
      box.append(el("p", "note", "Notices are on for this browser. You will get one when the owner replies or updates this request."));
      const off = el("button", "btn", "TURN OFF NOTICES"); off.type = "button";
      off.addEventListener("click", async () => { await turnOffPush(); redraw(); });
      box.append(off);
      return box;
    }
    box.append(el("p", "note", "Your browser can tell you when there is an update, even if this page is closed. No account or email needed."));
    const on = el("button", "submit-btn", "NOTIFY ME"); on.type = "button";
    on.addEventListener("click", async () => {
      on.disabled = true;
      try { await turnOnPush(o); redraw(); }
      catch (e) { msg.textContent = e.message; msg.className = "form-status err"; on.disabled = false; }
    });
    box.append(on, msg);
    return box;
  }

  /* ---------------- one request ---------------- */
  function thread(o, redraw) {
    const sec = el("div", "thread-wrap");
    sec.append(el("div", "subhead", "MESSAGES"));
    const t = el("div", "thread");
    if (!o.messages.length) t.append(el("p", "note", "No messages yet. Write one below. The owner sees it in their admin, and you can turn on notices to hear back."));
    for (const m of o.messages) {
      const row = el("div", "thread-msg " + (m.owner ? "from-owner" : "from-you"));
      row.append(el("div", "thread-meta", (m.owner ? "OWNER" : "YOU") + " | " + when(m.at)), el("div", "thread-body", m.body));
      t.append(row);
    }
    sec.append(t);

    const box = el("textarea"); box.id = "msgBox"; box.maxLength = 1000; box.rows = 3; box.placeholder = "Write a message to the owner";
    box.value = draft;
    box.addEventListener("input", () => { draft = box.value; });
    const status = el("div", "form-status");
    const send = el("button", "submit-btn", "SEND MESSAGE"); send.type = "button";
    send.addEventListener("click", async () => {
      const text = box.value.trim();
      if (!text) { status.textContent = "Write a message first."; status.className = "form-status err"; return; }
      send.disabled = true;
      try { await call("/api/orders/" + id + "/messages", "POST", { t: token, body: text }); draft = ""; lastSig = ""; await load(); }
      catch (e) { status.textContent = e.message; status.className = "form-status err"; send.disabled = false; }
    });
    const row = el("div", "form-actions"); row.append(send);
    sec.append(box, row, status);
    return sec;
  }

  function contactBox(o) {
    const c = o.contact || {};
    if (!c.discordLink && !c.note && !c.discordName) return null;
    const box = el("div", "order-box");
    box.append(el("strong", null, "OTHER WAYS TO REACH THE OWNER"));
    if (c.note) box.append(el("p", null, c.note));
    if (c.discordLink) {
      const p = el("p");
      p.append("Discord: ");
      const a = el("a", null, c.discordName ? c.discordName + " (open profile)" : "open profile");
      a.href = c.discordLink; a.target = "_blank"; a.rel = "noopener";
      p.append(a);
      box.append(p);
    } else if (c.discordName) {
      box.append(el("p", null, "Discord: " + c.discordName));
    }
    return box;
  }

  function render(o) {
    const hadFocus = document.activeElement && document.activeElement.id === "msgBox";
    const caret = hadFocus ? document.activeElement.selectionStart : 0;
    main.textContent = "";
    const redraw = () => render(o);
    const sec = el("section", "section");
    const head = el("div", "section-head");
    head.append(el("span", "section-title", (["accepted", "completed"].includes(o.status) ? "ORDER " : "REQUEST ") + o.id), el("span", "section-count", LABEL[o.status] || o.status.toUpperCase()));
    sec.append(head);
    if (o.store && o.store.open === false) sec.append(el("p", "note", "The store is closed to new requests right now. You can still follow and message about this one."));
    sec.append(el("p", "note", "Bookmark this page. It is the only link to this request, and anyone with it can see it."));

    if (o.status === "countered") {
      const box = el("div", "order-box counter");
      box.append(el("strong", null, "The owner made a counter offer:"), el("p", null, o.counterText));
      const msg = el("div", "form-status");
      const act = (action) => async () => {
        try { await call("/api/orders/" + id + "/respond", "POST", { t: token, action }); await load(); }
        catch (e) { msg.textContent = e.message; msg.className = "form-status err"; }
      };
      const yes = el("button", "submit-btn", "ACCEPT COUNTER OFFER"); yes.type = "button"; yes.addEventListener("click", act("accept_counter"));
      const no = el("button", "btn", "DECLINE"); no.type = "button"; no.addEventListener("click", act("decline_counter"));
      const row = el("div", "form-actions");
      row.append(yes, no);
      box.append(row, msg);
      sec.append(box);
    } else if (o.ownerNote && ["accepted", "denied", "completed"].includes(o.status)) {
      const box = el("div", "order-box");
      box.append(el("strong", null, "Note from the owner:"), el("p", null, o.ownerNote));
      sec.append(box);
    }
    if (o.status === "accepted") sec.append(el("p", "note", "The owner accepted your request, so it is now an order. Use the messages below to arrange the trade."));

    if (o.items.length || o.wantsText) {
      sec.append(el("div", "subhead", "WHAT YOU ASKED FOR"));
      const ul = el("ul", "order-items");
      for (const i of o.items) ul.append(itemBlock(i.name + (i.qty ? " x" + i.qty.toLocaleString("en-US") : ""), detailLines(i)));
      if (o.wantsText) ul.append(itemBlock("Also looking for", [o.wantsText]));
      sec.append(ul);
    }
    if (o.offers && o.offers.length) {
      sec.append(el("div", "subhead", "WHAT YOU ARE OFFERING"));
      const ou = el("ul", "order-items");
      for (const i of o.offers) ou.append(itemBlock(i.name + (i.qty ? " x" + i.qty.toLocaleString("en-US") : ""), []));
      sec.append(ou);
    }
    if (o.caps) sec.append(el("p", null, "Caps offered: " + Number(o.caps).toLocaleString("en-US")));
    if (o.offering) sec.append(el("p", null, "Also offering: " + o.offering));
    if (o.message) sec.append(el("p", null, "Message: " + o.message));

    sec.append(thread(o, redraw));
    if (o.push && o.push.enabled) sec.append(notifyBox(o, redraw));
    const cb = contactBox(o);
    if (cb) sec.append(cb);

    sec.append(el("div", "subhead", "HISTORY"));
    const hist = el("ul", "order-history");
    for (const e of o.events) {
      const t = ACTION_TEXT[e.action];
      if (!t) continue;
      hist.append(el("li", null, when(e.at) + ": " + t + (e.note ? " (" + e.note + ")" : "")));
    }
    sec.append(hist);

    if (["new", "countered", "accepted"].includes(o.status)) {
      const c = el("button", "btn", "CANCEL THIS REQUEST"); c.type = "button";
      c.addEventListener("click", async () => {
        if (!confirm("Cancel this request?")) return;
        try { await call("/api/orders/" + id + "/respond", "POST", { t: token, action: "cancel" }); await load(); } catch (e) { alert(e.message); }
      });
      sec.append(c);
    }
    main.append(sec);
    if (hadFocus) {
      const b = document.getElementById("msgBox");
      if (b) { b.focus(); try { b.setSelectionRange(caret, caret); } catch { /* ignore */ } }
    }
  }

  async function load() {
    const res = await fetch("/api/orders/" + encodeURIComponent(id) + "?t=" + encodeURIComponent(token));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { main.textContent = ""; main.append(el("p", "note", data.error || "Could not load this request.")); return; }
    const sig = [data.updatedAt, data.status, data.messages.length].join("|");
    if (sig === lastSig) return;
    lastSig = sig;
    render(data);
  }

  if (!id) { if (params.get("latest")) openLatest(); else list(); }
  else { load(); setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 30000); }
})();
