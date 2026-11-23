// Builds a request. SEND asks the owner for the trade. If the owner accepts, it becomes an order.
const BOOT_LINES = ["VAULT STOCKROOM TERMLINK PROTOCOL", "OPENING REQUEST BUILDER..."];

function typeBoot(cb) {
  if (window.VS_THEME && window.VS_THEME.family() !== "terminal") { cb(); return; }
  const el = document.getElementById("boot");
  let out = "", li = 0;
  (function nextLine() {
    if (li >= BOOT_LINES.length) {
      out += "\n> READY_";
      el.innerHTML = out.replace(/(READY_)/, '<span class="ready">$1</span>');
      setTimeout(cb, 200);
      return;
    }
    out += (li > 0 ? "\n" : "") + BOOT_LINES[li];
    el.textContent = out;
    li++;
    setTimeout(nextLine, 90);
  })();
}

function renderHeader(c) {
  document.getElementById("campName").textContent = c.campName || "CAMP NAME";
  document.getElementById("ign").textContent = c.inGameName || "-";
  document.getElementById("discord").textContent = c.discord || "-";
  document.getElementById("server").textContent = c.server || "-";
  document.getElementById("masthead").style.display = "";
  document.getElementById("navRow").style.display = "";
  document.getElementById("requestMain").style.display = "";
}

// An amount box for resources and ammo. The new amount is saved straight back to the stored list.
function qtyControl(it, max, suffix, load, save, onChange) {
  const label = document.createElement("label");
  label.className = "qty-label";
  label.append("AMOUNT ");
  const inp = document.createElement("input");
  inp.type = "number"; inp.min = "1"; inp.max = String(max); inp.className = "qty-input";
  inp.value = String(it.qty || 1);
  inp.setAttribute("aria-label", "Amount of " + it.name);
  inp.addEventListener("input", () => {
    const n = Math.max(1, Math.min(max, parseInt(inp.value, 10) || 1));
    const list = load();
    const at = list.findIndex(x => x.id === it.id);
    if (at >= 0) { list[at].qty = n; save(list); }
    onChange();
  });
  label.append(inp, suffix);
  return label;
}

// Each selected item is its own block: name, then its level and chosen mods, with a way to remove it.
function drawCart(onChange) {
  const box = document.getElementById("cartList");
  box.textContent = "";
  const items = cartLoad();
  if (!items.length) {
    const p = document.createElement("p");
    p.className = "note";
    p.append("Nothing selected yet. Pick items in the ");
    const a = document.createElement("a");
    a.href = "index.html"; a.textContent = "catalog";
    p.append(a, ", or describe what you want below.");
    box.append(p);
    onChange();
    return;
  }
  const ul = document.createElement("ul");
  ul.className = "order-items";
  for (const it of items) {
    const li = document.createElement("li");
    const row = document.createElement("div");
    row.className = "cart-line";
    const main = document.createElement("div");
    main.className = "cl-main";
    const nm = document.createElement("div");
    nm.className = "oi-name";
    nm.textContent = it.name;
    main.append(nm);
    for (const d of itemDetailLines(it)) {
      const line = document.createElement("div");
      line.className = "oi-detail";
      line.textContent = d;
      main.append(line);
    }
    if (it.max) main.append(qtyControl(it, it.max, " (" + it.max.toLocaleString("en-US") + " in stock)", cartLoad, cartSave, onChange));
    const ask = [it.price && priceText(it.price) && priceText(it.price) + priceUnit(it.price), it.price && it.price.note].filter(Boolean).join(" \u00B7 ");
    if (ask) {
      const line = document.createElement("div");
      line.className = "oi-detail";
      line.textContent = "Asking: " + ask;
      main.append(line);
    }
    const rm = document.createElement("button");
    rm.type = "button"; rm.className = "btn"; rm.textContent = "REMOVE";
    rm.setAttribute("aria-label", "Remove " + it.name);
    rm.addEventListener("click", () => { cartRemove(it.id); drawCart(onChange); });
    row.append(main, rm);
    li.append(row);
    ul.append(li);
  }
  box.append(ul);
  onChange();
}

// Items the visitor chose to offer on the wanted board, each with a way to take it back out.
function drawOffers() {
  const field = document.getElementById("offerField");
  const box = document.getElementById("offerList");
  box.textContent = "";
  const list = offersLoad();
  field.style.display = list.length ? "" : "none";
  if (!list.length) return;
  const ul = document.createElement("ul");
  ul.className = "order-items";
  for (const it of list) {
    const li = document.createElement("li");
    const row = document.createElement("div");
    row.className = "cart-line";
    const main = document.createElement("div");
    main.className = "cl-main";
    const nm = document.createElement("div");
    nm.className = "oi-name";
    nm.textContent = it.name;
    main.append(nm);
    if (it.stock) main.append(qtyControl(it, 9999, "", offersLoad, offersSave, () => {}));
    const rm = document.createElement("button");
    rm.type = "button"; rm.className = "btn"; rm.textContent = "REMOVE";
    rm.setAttribute("aria-label", "Remove " + it.name);
    rm.addEventListener("click", () => { offerRemove(it.id); drawOffers(); });
    row.append(main, rm);
    li.append(row);
    ul.append(li);
  }
  box.append(ul);
}

function setStatus(msg, kind) {
  const el = document.getElementById("formStatus");
  el.textContent = msg;
  el.className = "form-status " + (kind || "");
}

(function init() {
  typeBoot(async () => {
    try {
      const site = (await vsLoad(false)).site;
      renderHeader(site);
      if (window.applyStoreState && window.applyStoreState(site, ["requestMain"])) return;
      if (window.showNoticeIfNeeded) window.showNoticeIfNeeded(site);
      const who = (site.discord || "").trim();
      document.getElementById("fDiscordLabel").textContent = "YOUR DISCORD (OPTIONAL, SO " + (who ? who.toUpperCase() : "WE") + " CAN REACH YOU)";
      const link = site.contact && site.contact.discordLink;
      if (link) {
        const hint = document.getElementById("discordHint");
        hint.append("Prefer to talk on Discord? Add the owner: ");
        const a = document.createElement("a");
        a.href = link; a.target = "_blank"; a.rel = "noopener"; a.textContent = site.discord || "open profile";
        hint.append(a);
        if (site.contact.note) hint.append(" " + site.contact.note);
      }
      const form = document.getElementById("requestForm");
      const trade0 = site.trade || {};
      const limit0 = trade0.capsLimit || 40000;
      const capsOn0 = trade0.acceptingCaps !== false;
      // The owner's asking prices add up into a suggested offer. It is only a starting point.
      // The asking price fills the offer fields on its own and keeps following the cart, until the visitor
      // types in a field. After that their words win, and the button restores the asking price.
      const touched = { caps: false, offering: false };
      const form0 = document.getElementById("requestForm");
      form0.caps.addEventListener("input", () => { touched.caps = true; });
      form0.offering.addEventListener("input", () => { touched.offering = true; });
      const applySuggestion = (force) => {
        const box = document.getElementById("suggestBox");
        if (force) { touched.caps = false; touched.offering = false; }
        const caps = box.style.display === "none" ? 0 : Number(box.dataset.caps || 0);
        const text = box.style.display === "none" ? "" : box.dataset.text || "";
        if (!touched.caps && capsOn0) form0.caps.value = caps > 0 ? String(caps) : "";
        if (!touched.offering) form0.offering.value = text;
      };
      const suggest = () => {
        const box = document.getElementById("suggestBox");
        const items = cartLoad().filter((i) => i.price && Array.isArray(i.price.lines) && i.price.lines.length);
        // Prices where every line is wanted add up. Prices where the buyer picks one are listed as choices.
        const totals = new Map();
        const choices = [];
        const notes = [];
        for (const i of items) {
          // A price on resources or ammo is per bundle, so it grows with the amount asked for.
          const f = i.max ? (i.qty || 1) / (i.price.per || 1) : 1;
          const lines = i.price.lines.map(l => ({ ...l, n: Math.max(1, Math.ceil(l.n * f)) }));
          if (i.price.mode === "any") choices.push(i.name + (i.max ? " x" + (i.qty || 1) : "") + ": " + priceText({ mode: "any", lines }));
          else for (const l of lines) {
            const t = totals.get(l.c) || { c: l.c, n: 0, s: l.s, p: l.p };
            t.n += l.n;
            totals.set(l.c, t);
          }
          if (i.price.note) notes.push(i.name + ": " + i.price.note);
        }
        const all = [...totals.values()];
        if (!capsOn0) { const at = all.findIndex((t) => t.c === "caps"); if (at >= 0) all.splice(at, 1); }
        if (!all.length && !choices.length && !notes.length) { box.style.display = "none"; return; }
        box.style.display = "";
        const sum = all.map(priceLineText).join(" and ");
        const lines = [];
        if (sum) lines.push("Asking prices on your picks add up to " + sum + ".");
        if (choices.length) lines.push("Pick one where there is a choice: " + choices.join("; ") + ".");
        lines.push("They are filled in below as a starting point. Change them to whatever you want to offer.");
        document.getElementById("suggestText").textContent = lines.join(" ");
        const nl = document.getElementById("suggestNotes");
        nl.textContent = notes.join("  |  ");
        nl.style.display = notes.length ? "" : "none";
        const caps = all.find((t) => t.c === "caps");
        box.dataset.caps = String(caps ? Math.min(caps.n, limit0) : 0);
        box.dataset.text = all.filter((t) => t.c !== "caps").map(priceLineText).join("; ");
        document.getElementById("suggestUse").style.display = all.length ? "" : "none";
        applySuggestion(false);
      };
      drawCart(suggest);
      drawOffers();
      document.getElementById("suggestUse").addEventListener("click", () => applySuggestion(true));
      // Point visitors at the wanted board only while it is switched on.
      if (!(site.wanted && site.wanted.enabled === false)) {
        const hint = document.getElementById("offeringHint");
        hint.append("Not sure what to offer? Visit the ");
        const wb = document.createElement("a");
        wb.href = "wanted.html"; wb.textContent = "Wanted Board";
        hint.append(wb, " to see the items I am looking for.");
      }
      // Caps can be offered only while the owner is taking them, up to the owner's limit.
      const trade = site.trade || {};
      const capsLimit = trade.capsLimit || 40000;
      const capsOn = trade.acceptingCaps !== false;
      if (capsOn) {
        document.getElementById("capsField").style.display = "";
        const max = capsLimit.toLocaleString("en-US");
        document.getElementById("fCapsLabel").textContent = "CAPS YOU ARE OFFERING (0 TO " + max + ")";
        document.getElementById("capsNote").textContent = "Leave it at 0 if you are not offering caps.";
        form.caps.max = String(capsLimit);
      }
      document.getElementById("sendBtn").addEventListener("click", async () => {
        const btn = document.getElementById("sendBtn");
        if (!form.ign.value.trim()) { setStatus("Please add your in-game name first.", "err"); form.ign.focus(); return; }
        let caps = 0;
        if (capsOn && form.caps.value.trim() !== "") {
          caps = Number(form.caps.value);
          if (!Number.isInteger(caps) || caps < 0 || caps > capsLimit) {
            setStatus("Caps must be a whole number from 0 to " + capsLimit.toLocaleString("en-US") + ".", "err");
            form.caps.focus();
            return;
          }
        }
        btn.disabled = true;
        setStatus("Sending...", "");
        try {
          const res = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "vault-stockroom" },
            body: JSON.stringify({
              ign: form.ign.value, discord: form.discord.value, discordOk: form.discordOk.checked, website: form.website.value,
              items: cartLoad(), offers: offersLoad(), caps, wantsText: form.wants.value, offering: form.offering.value, message: form.message.value,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "Could not send the request.");
          try {
            const mine = JSON.parse(localStorage.getItem("vs_orders") || "[]");
            mine.unshift({ id: data.id, token: data.token, at: new Date().toISOString() });
            localStorage.setItem("vs_orders", JSON.stringify(mine.slice(0, 30)));
          } catch { /* storage unavailable, the link still works */ }
          cartClear();
          offersClear();
          location.href = "order.html?id=" + encodeURIComponent(data.id) + "&t=" + encodeURIComponent(data.token);
        } catch (e) {
          setStatus(e.message, "err");
          btn.disabled = false;
        }
      });
    } catch (err) {
      const bootEl = document.getElementById("boot");
      bootEl.classList.add("show-error");
      bootEl.textContent += "\n\n!! ERROR LOADING DATA: " + err.message;
    }
  });
})();
