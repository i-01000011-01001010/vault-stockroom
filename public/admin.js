// Vault Stockroom admin. All text goes in through textContent, never innerHTML.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const PLAN_GROUPS = [
    { key: "weapons", label: "WEAPON PLANS" }, { key: "weaponmods", label: "WEAPON MOD PLANS" },
    { key: "armor", label: "ARMOR AND APPAREL PLANS" }, { key: "armormods", label: "ARMOR MOD PLANS" },
    { key: "powerarmor", label: "POWER ARMOR PLANS" }, { key: "backpack", label: "BACKPACK PLANS" },
    { key: "camp", label: "CAMP BUILD PLANS" }, { key: "other", label: "OTHER PLANS" },
  ];
  const STOCK_GROUPS = [
    { key: "scrap", label: "SCRAP MATERIALS" }, { key: "flux", label: "FLUX AND NUCLEAR" },
    { key: "ballistic", label: "BALLISTIC AMMO" }, { key: "energy", label: "ENERGY AMMO AND FUEL" },
    { key: "heavy", label: "HEAVY AND EXPLOSIVE AMMO" }, { key: "other", label: "OTHER" },
  ];
  const WEAPON_CATS = ["blunt", "fist", "power-tools", "sharp", "energy", "heavy", "launchers", "machine-guns", "pipe", "survival"];
  const APPLIES = [["weapon", "Weapon"], ["armor", "Armor"], ["powerArmor", "Power armor"]];

  let DATA = null;            // last loaded server data
  let dirty = new Map();      // item id -> {learned, offering}
  let tab = "orders";
  let search = "";
  let planFilter = "all";
  const openGroups = new Set();
  let openSections = new Set(["mods"]);

  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids) if (kid) n.append(kid);
    return n;
  }

  /* ---------------- Icons and hover text ---------------- */
  // A small icon button. The text appears on hover, on keyboard focus and on a tap, and is also the spoken label.
  function ibtn(icon, tip, cls) {
    const b = el("button", { type: "button", class: "ibtn" + (cls ? " " + cls : ""), "data-tip": tip, "data-tip-pos": "end", "aria-label": tip });
    b.append(window.vsIcon(icon, 17));
    return b;
  }
  // A checkbox that looks like an icon. The real checkbox stays in place for keyboards and screen readers.
  function itog(input, icon, tip, pos) {
    const l = el("label", { class: "itog", "data-tip": tip, "data-tip-pos": pos || "" });
    l.append(input, window.vsIcon(icon, 18));
    return l;
  }
  // Help text that stays out of the way until asked for.
  function help(text) {
    const d = el("details", { class: "help" });
    d.append(el("summary", null, window.vsIcon("help", 16), el("span", { text: "HOW THIS WORKS" })), el("p", { text }));
    return d;
  }
  const HEAD_TIPS = {
    learned: "Learned: you know how to make it", known: "Known: you know this plan", collected: "Collected: you own at least one",
    offer: "Offering: visitors can see it and ask for it", want: "Wanted: shows on the public Wanted Board", item: "", plan: "",
  };
  function headRow(first, withWant) {
    const cell = (k) => {
      const c = el("span", { class: "hcell" });
      if (k && HEAD_TIPS[k]) { c.setAttribute("data-tip", HEAD_TIPS[k]); c.setAttribute("tabindex", "0"); c.setAttribute("aria-label", HEAD_TIPS[k]); c.append(window.vsIcon(k === "known" || k === "collected" ? "learned" : k, 16)); }
      return c;
    };
    return el("div", { class: "arow head" }, cell(first), cell("offer"), cell(withWant ? "want" : ""), el("span"), el("span"));
  }

  function say(text, isErr) {
    const m = $("topMsg");
    m.textContent = text || "";
    m.className = "msg" + (isErr ? " err" : "");
  }

  async function api(path, method = "GET", body) {
    const opts = { method, headers: { "X-Requested-With": "vault-stockroom" }, credentials: "same-origin" };
    if (body !== undefined) { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
    let res;
    try { res = await fetch(path, opts); } catch (e) { throw new Error("Could not reach the server."); }
    const type = res.headers.get("content-type") || "";
    if (!type.includes("application/json")) {
      // Cloudflare Access answers with a login page when the session has expired.
      throw new Error("Your sign-in expired. Reload the page to sign in again.");
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed (" + res.status + ").");
    return data;
  }

  let ITEM_MAP = new Map();   // item id -> item
  let PLAN_USERS = new Map(); // plan id -> the craftable items it teaches
  const SYNCS = new Set();    // row refreshers, so one change can update other rows on screen
  const refreshRows = () => SYNCS.forEach((f) => f());
  async function reload() {
    DATA = await api("/api/admin/data");
    ITEM_MAP = new Map(DATA.items.map((i) => [i.id, i]));
    PLAN_USERS = new Map();
    for (const i of DATA.items) if (i.planId) { if (!PLAN_USERS.has(i.planId)) PLAN_USERS.set(i.planId, []); PLAN_USERS.get(i.planId).push(i); }
  }

  const STATE_KEYS = ["learned", "offering", "qtyHave", "qtyWant", "priceMode", "priceLines", "pricePer", "priceNote"];
  const ZERO = { learned: false, offering: false, qtyHave: 0, qtyWant: 0, priceMode: "all", priceLines: [], pricePer: 1, priceNote: "" };
  const same = (a, b) => (Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a) === JSON.stringify(b) : a === b);
  function stored(it) {
    const out = {};
    for (const k of STATE_KEYS) out[k] = it[k] === undefined || it[k] === null ? ZERO[k] : it[k];
    out.priceLines = out.priceLines.map((l) => ({ ...l }));
    return out;
  }
  const ownState = (it) => dirty.get(it.id) || stored(it);
  function effective(it) {
    const own = ownState(it);
    // A craftable with a plan is known exactly when its plan is.
    const plan = it.planId ? ITEM_MAP.get(it.planId) : null;
    return plan ? { ...own, learned: effective(plan).learned } : own;
  }
  // Ticking a plan as known makes the items it teaches available, as offered. They can be switched off afterwards.
  function planKnown(plan, known) {
    setFlag(plan, "learned", known);
    if (known) for (const c of PLAN_USERS.get(plan.id) || []) if (!effective(c).offering) setFlag(c, "offering", true);
  }
  function setFlags(it, changes) {
    const next = { ...ownState(it), ...changes };
    const base = stored(it);
    if (STATE_KEYS.every((k) => same(next[k], base[k]))) dirty.delete(it.id);
    else dirty.set(it.id, next);
    updateBar();
  }
  function setFlag(it, key, val) { setFlags(it, { [key]: val }); }

  // Currencies: caps is built in, the rest come from the Settings tab.
  const currencyList = () => (DATA.site && DATA.site.currencies) || [];
  function unitFor(c, n) {
    if (c === "caps") return n === 1 ? "cap" : "caps";
    const cur = currencyList().find((x) => x.id === c);
    if (!cur) return c + " (removed)";
    return (n === 1 ? cur.name : cur.plural) + (cur.enabled ? "" : " (retired)");
  }
  function updateBar() {
    const n = dirty.size;
    $("saveBar").classList.toggle("visible", n > 0);
    $("saveCount").textContent = n + (n === 1 ? " unsaved change" : " unsaved changes");
  }

  /* ---------------- Stock tab ---------------- */
  function isLoot(it) {
    const sec = DATA.sections.find((x) => x.id === it.section);
    return !!sec && sec.kind === "loot";
  }
  function isPlan(it) {
    const sec = DATA.sections.find((x) => x.id === it.section);
    return !!sec && sec.kind === "plan";
  }
  // Resources and ammo are counted by the amount, with no learned or known state.
  function isStock(it) {
    const sec = DATA.sections.find((x) => x.id === it.section);
    return !!sec && sec.kind === "stock";
  }
  // Loot, plans, resources and ammo are things you hold copies of, so they carry a quantity.
  const hasStock = (it) => isLoot(it) || isPlan(it) || isStock(it);

  function priceSummary(cur) {
    const bits = [];
    if (cur.priceLines.length) {
      const words = cur.priceLines.map((l) => l.n.toLocaleString("en-US") + " " + unitFor(l.c, l.n));
      bits.push(words.join(cur.priceMode === "any" ? " or " : " and ") + (cur.pricePer > 1 ? " per " + cur.pricePer.toLocaleString("en-US") : ""));
    }
    if (cur.priceNote) bits.push(cur.priceNote);
    return bits.join(" / ");
  }

  // Picks the plan that teaches a craftable, and for weapons what it is a version of.
  function linkPanel(it, onClose) {
    const box = el("div", { class: "price-panel" });
    const msg = el("div", { class: "hint" });
    const save = async (body) => {
      try { await api("/api/admin/items/" + it.id + "/links", "PUT", body); await reload(); render(); say("Saved."); }
      catch (e) { msg.textContent = e.message; }
    };
    const searcher = (label, pool, current, field, none) => {
      const input = el("input", { type: "text", placeholder: "Type to search", style: "width:100%", "aria-label": label });
      if (field === "planId") input.value = it.name.replace(/^Short /, "");
      const list = el("div", { class: "link-list" });
      const draw = () => {
        list.textContent = "";
        const q = input.value.trim().toLowerCase();
        const hits = pool.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 12);
        for (const p of hits) {
          list.append(el("button", { type: "button", class: "btn", text: p.name, onclick: () => save({ [field]: p.id }) }));
        }
        if (!hits.length) list.append(el("span", { class: "hint", text: "Nothing matches." }));
      };
      input.addEventListener("input", draw);
      const curName = current ? (ITEM_MAP.get(current) || {}).name || current : null;
      box.append(el("label", { class: "fl", text: label }),
        el("div", { class: "hint", text: curName ? "Now: " + curName : none }),
        curName ? el("button", { type: "button", class: "btn", text: "REMOVE LINK", onclick: () => save({ [field]: null }) }) : null,
        input, list);
      draw();
    };
    const plans = DATA.items.filter((i) => isPlan(i));
    searcher("PLAN THAT TEACHES THIS", plans, it.planId, "planId", "No plan linked, so this item has its own known tick.");
    if (it.section === "weapons") {
      const weapons = DATA.items.filter((i) => i.section === "weapons" && i.id !== it.id);
      searcher("THIS IS A SPECIAL VERSION OF (USES THAT WEAPON'S MODS)", weapons, it.variantOf, "variantOf", "Not a version of another weapon.");
    }
    box.append(msg);
    return box;
  }

  const FROM_LABELS = { loot: "LOOT", vendor: "VENDOR", event: "EVENT", quest: "QUEST", scoreboard: "SCOREBOARD", atomic: "ATOMIC SHOP", first: "FALLOUT 1ST", other: "OTHER" };

  // Whether the finished item can be traded and where it comes from. Saves as you change it.
  // On a plan, the tick means the item the plan crafts can be traded.
  function infoPanel(it, onChange) {
    const plan = isPlan(it);
    const box = el("div", { class: "price-panel" });
    const msg = el("div", { class: "hint" });
    const save = async (body) => {
      try {
        await api("/api/admin/items/" + it.id + "/info", "PUT", body);
        if ("tradable" in body) { if (body.tradable === null) delete it.tradable; else it.tradable = body.tradable; }
        if ("obtainedFrom" in body) { if (body.obtainedFrom) it.from = body.obtainedFrom; else delete it.from; }
        if ("obtainedNote" in body) { if (body.obtainedNote) it.fromNote = body.obtainedNote; else delete it.fromNote; }
        msg.textContent = "Saved.";
        onChange();
      } catch (e) { msg.textContent = e.message; }
    };
    const trade = el("select", { "aria-label": (plan ? "Can the crafted item be traded: " : "Can it be traded: ") + it.name },
      el("option", { value: "", text: "NOT CHECKED YET" }),
      el("option", { value: "yes", text: plan ? "YES, THE CRAFTED ITEM CAN BE TRADED" : "YES, TRADABLE" }),
      el("option", { value: "no", text: plan ? "NO, THE CRAFTED ITEM CANNOT BE TRADED" : "NO, NOT TRADABLE" }));
    trade.value = it.tradable === true ? "yes" : it.tradable === false ? "no" : "";
    trade.addEventListener("change", () => save({ tradable: trade.value === "" ? null : trade.value === "yes" }));
    const from = el("select", { "aria-label": "Where it comes from: " + it.name }, el("option", { value: "", text: "NOT SET" }),
      ...Object.entries(FROM_LABELS).map(([v, l]) => el("option", { value: v, text: l })));
    from.value = it.from || "";
    from.addEventListener("change", () => save({ obtainedFrom: from.value || null }));
    const note = el("input", { type: "text", maxlength: "120", style: "width:100%", placeholder: "For example: plan bought from a vendor with stamps", "aria-label": "Note on where it comes from: " + it.name });
    note.value = it.fromNote || "";
    note.addEventListener("change", () => save({ obtainedNote: note.value.trim() }));
    box.append(
      el("p", { class: "hint", text: plan ? "Tick whether the item this plan crafts can be traded once made. Items marked not tradable are never shown to visitors." : "Items marked not tradable stay here but are never shown to visitors." }),
      el("label", { class: "fl", text: plan ? "CAN THE CRAFTED ITEM BE TRADED" : "TRADABLE" }), trade,
      el("label", { class: "fl", text: "WHERE IT COMES FROM" }), from,
      el("label", { class: "fl", text: "NOTE" }), note, msg);
    return box;
  }

  function itemRow(it) {
    const cur = effective(it);
    const stock = hasStock(it);
    const plan = isPlan(it);
    const bulk = isStock(it);
    const learned = el("input", { type: "checkbox", "aria-label": (plan ? "Known: " : "Learned: ") + it.name });
    const offering = el("input", { type: "checkbox", "aria-label": "Offering: " + it.name });
    learned.checked = cur.learned; offering.checked = cur.offering;
    const linkedPlan = it.planId ? ITEM_MAP.get(it.planId) : null;
    if (linkedPlan) learned.disabled = true;
    const warnText = stock ? "Offering, but none in stock" : "Offering, but not learned yet. Double check it.";
    const warn = el("span", { class: "ichip warn", "data-tip": warnText, tabindex: "0", "aria-label": warnText }, window.vsIcon("alert", 16));
    const qty = stock ? el("input", { type: "number", min: "0", max: "9999", class: "qty-input", "aria-label": "Quantity in stock: " + it.name, title: "How many you have" }) : null;
    if (qty) qty.value = String(cur.qtyHave || 0);
    const wantBox = el("input", { type: bulk ? "number" : "checkbox", "aria-label": "Wanted: " + it.name });
    if (bulk) { wantBox.min = "0"; wantBox.max = "9999"; wantBox.className = "qty-input"; wantBox.value = String(cur.qtyWant || 0); }
    else wantBox.checked = cur.qtyWant > 0;
    // Counted items (stock) take a number; everything else is a star toggle in its own column.
    const wantTip = bulk ? "How many you are looking for. They show on the public Wanted Board." : "Wanted: shows on the public Wanted Board. Works on things you already have too, for trade, for a friend or for your stock.";
    const wantLabel = bulk ? el("label", { class: "qty-label want-label", "data-tip": wantTip, "data-tip-pos": "end" }, window.vsIcon("want", 15), wantBox) : null;
    const wantTog = bulk ? el("span") : itog(wantBox, "want", wantTip);
    const sum = el("small", { class: "price-sum" });
    const sync = () => {
      const now = effective(it);
      if (linkedPlan) learned.checked = now.learned;
      const none = stock ? !(now.qtyHave > 0) : !learned.checked;
      offering.checked = now.offering;
      if (qty) qty.value = String(now.qtyHave || 0);
      warn.style.display = offering.checked && none ? "" : "none";
      const text = priceSummary(now);
      sum.textContent = text ? "Asking: " + text : "";
      sum.style.display = text ? "" : "none";
    };
    learned.addEventListener("change", () => {
      if (plan) planKnown(it, learned.checked); else setFlag(it, "learned", learned.checked);
      sync();
      refreshRows();
    });
    offering.addEventListener("change", () => { setFlag(it, "offering", offering.checked); sync(); });
    if (bulk) wantBox.addEventListener("input", () => setFlag(it, "qtyWant", Math.max(0, Math.min(9999, parseInt(wantBox.value, 10) || 0))));
    else wantBox.addEventListener("change", () => setFlag(it, "qtyWant", wantBox.checked ? 1 : 0));
    if (qty) {
      qty.addEventListener("input", () => {
        const n = Math.max(0, Math.min(9999, parseInt(qty.value, 10) || 0));
        setFlag(it, "qtyHave", n);
        // Owning a piece of loot means it is collected. A plan copy in the stash is not the same as knowing the plan.
        if (n > 0 && !plan && !bulk && !learned.checked) { learned.checked = true; setFlag(it, "learned", true); }
        sync();
      });
    }

    const meta = [];
    if (it.tier) meta.push(it.tier + "-star");
    if (it.appliesTo) meta.push(it.appliesTo.map((a) => ({ weapon: "W", armor: "A", powerArmor: "PA" }[a] || a)).join("/"));
    const nm = el("div", { class: "nm", text: it.name });
    // Status icons (plan known, tradable, where it comes from) sit right after the name, so the buttons keep a tidy column.
    const statusChips = el("span", { class: "nm-chips" });
    nm.append(statusChips);
    if (it.material) nm.append(el("small", { text: it.material }));
    nm.append(sum);
    const badges = el("div", { class: "badges" }, warn);
    if (qty) badges.append(el("label", { class: "qty-label", "data-tip": "How many you have", "data-tip-pos": "end" }, window.vsIcon("stock", 15), qty));
    if (wantLabel) badges.append(wantLabel);
    if (meta.length) badges.append(el("span", { class: "badge meta", text: meta.join(" ") }));

    // Price expectations open in a small panel under the row, so rows stay short on a phone.
    const detailsBtn = ibtn("price", "What I want in return");
    detailsBtn.setAttribute("data-tip-pos", "start");
    detailsBtn.setAttribute("aria-expanded", "false");
    const wrap = el("div", { class: "arow-wrap" });
    const learnTip = plan ? HEAD_TIPS.known : isLoot(it) ? HEAD_TIPS.collected : HEAD_TIPS.learned;
    const row = el("div", { class: "arow" },
      bulk ? el("span") : itog(learned, "learned", linkedPlan ? "Known through its plan. Change it on the plan: " + linkedPlan.name : learnTip, "start"),
      itog(offering, "offer", HEAD_TIPS.offer), wantTog, nm, badges);
    let pricePanel = null;
    const drawBtn = () => { const n = effective(it); detailsBtn.classList.toggle("set", !!(n.priceLines.length || n.priceNote)); };
    detailsBtn.addEventListener("click", () => {
      if (pricePanel) { pricePanel.remove(); pricePanel = null; detailsBtn.setAttribute("aria-expanded", "false"); return; }
      detailsBtn.setAttribute("aria-expanded", "true");
      const now = effective(it);
      let lines = now.priceLines.map((l) => ({ ...l }));
      let mode = now.priceMode;
      let per = now.pricePer || 1;
      const note = el("input", { type: "text", maxlength: "200", style: "width:100%", placeholder: "For example: prefers other glowing masks", "aria-label": "Note on what you want: " + it.name });
      note.value = now.priceNote || "";
      const commit = () => {
        const clean = lines.filter((l) => l.n > 0).map((l) => ({ c: l.c, n: l.n }));
        setFlags(it, { priceLines: clean, priceMode: clean.length > 1 ? mode : "all", pricePer: bulk ? per : 1, priceNote: note.value.trim() });
        drawBtn(); sync();
      };
      note.addEventListener("input", commit);
      const linesBox = el("div");
      const draw = () => {
        linesBox.textContent = "";
        const usable = [{ id: "caps", label: "caps" }, ...currencyList().filter((c) => c.enabled).map((c) => ({ id: c.id, label: c.plural }))];
        lines.forEach((l, idx) => {
          const n = el("input", { type: "number", min: "1", max: "1000000", class: "qty-input", style: "width:110px", "aria-label": "Amount asked: " + it.name });
          n.value = l.n ? String(l.n) : "";
          n.addEventListener("input", () => { l.n = Math.max(0, Math.min(1000000, parseInt(n.value, 10) || 0)); commit(); });
          const sel = el("select", { "aria-label": "Currency: " + it.name });
          const others = new Set(lines.filter((x) => x !== l).map((x) => x.c));
          const opts = usable.filter((u) => !others.has(u.id));
          // A currency that was retired or removed stays selectable on the lines already using it.
          if (!opts.some((u) => u.id === l.c)) opts.push({ id: l.c, label: unitFor(l.c, 2) });
          for (const u of opts) sel.append(el("option", { value: u.id, text: u.label }));
          sel.value = l.c;
          sel.addEventListener("change", () => { l.c = sel.value; commit(); draw(); });
          const rm = el("button", { type: "button", class: "badge badge-btn", text: "REMOVE", "aria-label": "Remove this price line" });
          rm.addEventListener("click", () => { lines.splice(idx, 1); commit(); draw(); });
          linesBox.append(el("div", { class: "price-fields" }, n, sel, rm));
        });
        if (lines.length > 1) {
          const m = el("select", { "aria-label": "How the lines combine" },
            el("option", { value: "all", text: "ASKING ALL OF THESE" }), el("option", { value: "any", text: "ANY ONE OF THESE (BUYER PICKS)" }));
          m.value = mode;
          m.addEventListener("change", () => { mode = m.value; commit(); });
          linesBox.append(el("div", { class: "price-fields" }, m));
        }
        const free = usable.filter((u) => !lines.some((l) => l.c === u.id));
        if (free.length && lines.length < 6) {
          linesBox.append(el("button", { type: "button", class: "btn", text: "ADD A PRICE", onclick: () => { lines.push({ c: free[0].id, n: 0 }); draw(); } }));
        }
        if (bulk && lines.length) {
          const pr = el("input", { type: "number", min: "1", max: "9999", class: "qty-input", style: "width:100px", "aria-label": "Price is for every this many: " + it.name });
          pr.value = String(per);
          pr.addEventListener("input", () => { per = Math.max(1, Math.min(9999, parseInt(pr.value, 10) || 1)); commit(); });
          linesBox.append(el("div", { class: "price-fields" }, el("label", { class: "fl", text: "THIS PRICE IS FOR EVERY" }), pr, el("span", { class: "hint", text: "units. 1 means each, 100 means per hundred." })));
        }
      };
      draw();
      pricePanel = el("div", { class: "price-panel" },
        el("p", { class: "hint", text: "What you would like in return. Everything here is a starting point, and visitors can offer something different. Add caps, another currency, or several, and choose whether you want all of them or any one. Leave empty for no preference." }),
        linesBox,
        el("label", { class: "fl", text: "NOTE (WHAT YOU WOULD LIKE, TRADES YOU PREFER)" }), note);
      wrap.append(pricePanel);
    });
    drawBtn();
    badges.append(detailsBtn);
    sync();
    SYNCS.add(sync);

    // A plan lists what it teaches, with one tick to offer those items for trade.
    const teaches = plan ? PLAN_USERS.get(it.id) || [] : [];
    if (teaches.length) {
      const cft = el("input", { type: "checkbox", "aria-label": "Craft for trade: " + it.name });
      const cftSync = () => { cft.checked = teaches.some((c) => effective(c).offering); };
      cftSync();
      cft.addEventListener("change", () => { teaches.forEach((c) => setFlag(c, "offering", cft.checked)); refreshRows(); });
      SYNCS.add(cftSync);
      badges.append(el("label", { class: "ctog", "data-tip": "Craft for trade: offer " + teaches.map((c) => c.name).join(", ") + " once you know this plan", "data-tip-pos": "end" }, cft, window.vsIcon("offer", 17)));
    }
    if (linkedPlan) {
      const pb = el("span", { class: "ichip", tabindex: "0" }, window.vsIcon("learned", 16));
      const pbSync = () => { const k = effective(it).learned; pb.classList.toggle("on", k); const t = (k ? "Plan known: " : "Plan not known yet: ") + linkedPlan.name; pb.setAttribute("data-tip", t); pb.setAttribute("aria-label", t); };
      pbSync(); SYNCS.add(pbSync);
      statusChips.append(pb);
    }

    // Links: which plan teaches a craftable, and which weapon a unique is a version of.
    const craftSec = DATA.sections.find((x) => x.id === it.section);
    if (craftSec && craftSec.kind === "craft") {
      const lb = ibtn("link", linkedPlan ? "Linked to a plan. Change the link" : "Link to the plan that teaches it", linkedPlan ? "set" : "");
      lb.setAttribute("data-tip-pos", "start");
      let lp = null;
      lb.addEventListener("click", () => {
        if (lp) { lp.remove(); lp = null; return; }
        lp = linkPanel(it, () => { lp = null; });
        wrap.append(lp);
      });
      badges.append(lb);
    }

    // Info: tradable and where it comes from. The chips show what is set, and the button opens the panel.
    const infoChips = el("span", { class: "info-chips" });
    const drawChips = () => {
      infoChips.textContent = "";
      const chip = (icon, tip, cls) => infoChips.append(el("span", { class: "ichip " + (cls || ""), "data-tip": tip, "data-tip-pos": "start", tabindex: "0", "aria-label": tip }, window.vsIcon(icon, 16)));
      if (it.tradable === false) chip("notrade", plan ? "The item this plan crafts cannot be traded" : "Not tradable. Hidden from visitors", "warn");
      else if (it.tradable === true) chip("tradable", plan ? "The item this plan crafts can be traded" : "Confirmed tradable", "on");
      if (it.from) chip(it.from, "From: " + (FROM_LABELS[it.from] || it.from).toLowerCase() + (it.fromNote ? ". " + it.fromNote : ""));
    };
    drawChips();
    const infoBtn = ibtn("info", "Tradable, and where it comes from");
    let ip = null;
    infoBtn.addEventListener("click", () => {
      if (ip) { ip.remove(); ip = null; return; }
      ip = infoPanel(it, drawChips);
      wrap.append(ip);
    });
    statusChips.append(infoChips);
    badges.append(infoBtn);
    if (it.source === "custom") badges.append(el("span", { class: "badge custom", text: "CUSTOM" }));
    // Delete takes two confirmations. Saying no at either one stops there.
    badges.append(Object.assign(ibtn("trash", "Delete this item", "danger"), { onclick: async () => {
        if (!confirm("Delete \"" + it.name + "\"?")) return;
        if (!confirm("Are you sure? \"" + it.name + "\" will be removed" + (it.source === "custom" ? " for good." : " and hidden everywhere. You can restore it from the list at the bottom of this tab."))) return;
        try { await api("/api/admin/items/" + it.id, "DELETE"); dirty.delete(it.id); await reload(); render(); say("Deleted."); }
        catch (e) { say(e.message, true); }
      } }));
    wrap.prepend(row);
    if (!(DATA.gearMods && DATA.gearMods[it.id])) {
      // Weapons and armor keep an empty spot where the mods button would be, so their buttons line up.
      if (DATA.items.some((x) => x.section === it.section && DATA.gearMods && DATA.gearMods[x.id])) badges.append(el("span", { class: "slot mods-slot" }));
      return wrap;
    }
    const modsBtn = ibtn("mods", "Standard mods you have learned", "mods-slot");
    const modsCount = el("span", { class: "cnt" });
    modsBtn.append(modsCount);
    badges.append(modsBtn);
    let panel = null;
    modsBtn.addEventListener("click", () => {
      if (panel) { panel.remove(); panel = null; return; }
      panel = modPanel(it, (n, total) => { modsCount.textContent = n + "/" + total; });
      wrap.append(panel);
    });
    const all = DATA.gearMods[it.id].flatMap((g) => g.mods);
    modsCount.textContent = all.filter((m) => (m.pid && ITEM_MAP.get(m.pid) ? effective(ITEM_MAP.get(m.pid)).learned : m.k)).length + "/" + all.length;
    return wrap;
  }

  /* ---------------- Gear mods (weapon and armor) ---------------- */
  const LEARN_TEXT = { k: "known from the start", s: "learned by scrapping", p: "plan" };

  async function setMods(it, mods, val, redraw) {
    const todo = mods.filter((m) => m.k !== val);
    if (!todo.length) return;
    todo.forEach((m) => { m.k = val; });
    redraw();
    try {
      await api("/api/admin/mods/state", "POST", { ids: todo.map((m) => m.id), learned: val });
      say("Saved " + todo.length + " mod" + (todo.length === 1 ? "" : "s") + ".");
    } catch (e) {
      todo.forEach((m) => { m.k = !val; });
      redraw();
      say(e.message, true);
    }
  }

  function modPanel(it, onCount) {
    const groups = DATA.gearMods[it.id] || [];
    const all = groups.flatMap((g) => g.mods);
    const box = el("div", { class: "modpanel" });
    const draw = () => {
      box.textContent = "";
      const planOf = (m) => (m.pid ? ITEM_MAP.get(m.pid) : null);
      const on = (m) => (planOf(m) ? effective(planOf(m)).learned : m.k);
      const n = all.filter(on).length;
      onCount(n, all.length);
      // Mods that have a plan follow that plan, so they are not ticked here.
      const btn = (label, list, val) => el("button", { type: "button", class: "btn", text: label, onclick: () => setMods(it, list.filter((m) => !m.pid), val, draw) });
      box.append(el("div", { class: "sec-actions" },
        el("span", { class: "summary", text: n + " of " + all.length + " learned" }),
        btn("TICK ALL", all, true),
        btn("TICK SCRAP-LEARNED", all.filter((m) => m.l === "s" || m.l === "k"), true),
        btn("CLEAR", all, false)));
      for (const g of groups) {
        const title = (g.piece ? g.piece + ": " : "") + g.slot;
        box.append(el("div", { class: "modslot" },
          el("span", { class: "modslot-name", text: title.toUpperCase() }),
          btn("ALL", g.mods, true), btn("NONE", g.mods, false)));
        const list = el("div", { class: "modlist" });
        for (const m of g.mods) {
          const cb = el("input", { type: "checkbox", "aria-label": title + ": " + m.n });
          cb.checked = on(m);
          if (planOf(m)) { cb.disabled = true; cb.title = "Known through its plan: " + planOf(m).name; }
          cb.addEventListener("change", () => setMods(it, [m], cb.checked, draw));
          const lab = el("label", { class: "modchip" }, cb, el("span", { text: m.n }));
          if (m.l === "p") lab.append(el("small", { class: "badge", text: "PLAN" }));
          if (m.l === "k") lab.append(el("small", { class: "badge", text: "START" }));
          if (m.l) lab.title = LEARN_TEXT[m.l] + (m.p ? ": " + m.p : "");
          list.append(lab);
        }
        box.append(list);
      }
    };
    draw();
    return box;
  }

  function renderStock(root) {
    SYNCS.clear();
    const real = DATA.items.filter((i) => !isPlan(i) && !isStock(i));
    const total = real.length;
    const learnedN = real.filter((i) => effective(i).learned).length;
    const offerN = real.filter((i) => effective(i).offering).length;
    const warnN = real.filter((i) => { const e = effective(i); return e.offering && !e.learned; }).length;
    const planAll = DATA.items.filter(isPlan);
    const planKnown = planAll.filter((i) => effective(i).learned).length;
    const planWanted = planAll.filter((i) => effective(i).qtyWant > 0).length;

    root.append(help("LEARNED means you know the plan or recipe. OFFERING means visitors can see it on the public page. Offering something you have not learned is flagged so you can double check it. WANT puts something on the public WANTED board, even if you already have it."));
    const searchBox = el("input", { type: "text", class: "search-box", placeholder: "SEARCH...", "aria-label": "Search items", value: search });
    const bar = el("div", { class: "toolbar" }, searchBox,
      el("span", { class: "summary" },
        el("strong", { text: String(learnedN) }), " learned, ",
        el("strong", { text: String(offerN) }), " offering, of " + total,
        warnN ? el("span", { class: "badge warn", text: warnN + " offering without learned" }) : null,
        planAll.length ? el("span", { class: "badge", style: "margin-left:8px", text: planKnown + " plans known, " + planWanted + " wanted" }) : null));
    root.append(bar);
    const listWrap = el("div");
    root.append(listWrap);

    // Floating buttons that stay on screen while scrolling: close every section, open every section, back to the top.
    const setAll = (open) => listWrap.querySelectorAll("details.sec-block").forEach((d) => { d.open = open; });
    const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mkFloat = (icon, tip, fn) => { const b = ibtn(icon, tip, "float-btn"); b.setAttribute("data-tip-pos", "left"); b.addEventListener("click", fn); return b; };
    root.append(el("div", { class: "float-nav", role: "group", "aria-label": "Page shortcuts" },
      mkFloat("collapse", "Collapse all sections", () => setAll(false)),
      mkFloat("expand", "Expand all sections", () => setAll(true)),
      mkFloat("top", "Back to the top", () => window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }))));

    const draw = () => {
      listWrap.textContent = "";
      const q = search.trim().toLowerCase();
      for (const sec of DATA.sections) {
        const all = DATA.items.filter((i) => i.section === sec.id);
        const shown = q ? all.filter((i) => i.name.toLowerCase().includes(q)) : all;
        if (q && !shown.length) continue;
        const det = el("details", { class: "sec-block" });
        if (openSections.has(sec.id) || q) det.open = true;
        det.addEventListener("toggle", () => { if (det.open) openSections.add(sec.id); else openSections.delete(sec.id); });
        const l = all.filter((i) => effective(i).learned).length;
        const o = all.filter((i) => effective(i).offering).length;
        const w = all.filter((i) => effective(i).qtyWant > 0).length;
        const planSec = sec.kind === "plan";
        const stockSec = sec.kind === "stock";
        const forTrade = all.filter((i) => { const e = effective(i); return e.offering; }).length;
        const wantedN = all.filter((i) => effective(i).qtyWant > 0).length;
        det.append(el("summary", null,
          el("span", { class: "chev", "aria-hidden": "true" }),
          el("span", { class: "sec-ico" }, window.vsSectionIcon(sec, 18)),
          el("span", { class: "sec-name", text: sec.title.toUpperCase() + (sec.enabled ? "" : " (HIDDEN)") }),
          el("span", { class: "section-count", text: stockSec ? forTrade + " for trade / " + wantedN + " wanted / " + all.length : planSec ? l + " known / " + w + " wanted / " + all.length : l + " learned / " + o + " offering / " + all.length + (w ? " / " + w + " wanted" : "") })));
        const body = el("div", { class: "sec-body" });
        const bulk = (label, fn, icon) => Object.assign(ibtn(icon || "check", label), { onclick: () => { shown.forEach(fn); draw(); } });
        const lootSec = sec.kind === "loot";
        const wantIfMissing = (i) => { const e = effective(i); if (!e.learned && !(e.qtyHave > 0)) setFlag(i, "qtyWant", 1); };
        const fill = () => {
          if (planSec) {
            const FILTERS = [
              ["all", "ALL", () => true],
              ["notknown", "NOT KNOWN", (i) => !effective(i).learned],
              ["known", "KNOWN", (i) => effective(i).learned],
              ["wanted", "WANTED", (i) => effective(i).qtyWant > 0],
              ["trade", "FOR TRADE", (i) => { const e = effective(i); return e.offering || e.qtyHave > 0; }],
            ];
            const test = (FILTERS.find((f) => f[0] === planFilter) || FILTERS[0])[2];
            const view = shown.filter(test);
            const chips = el("div", { class: "sec-actions" });
            for (const [key, label, fn] of FILTERS) {
              const b = el("button", { type: "button", class: "btn" + (planFilter === key ? " primary" : ""), text: label + " (" + shown.filter(fn).length + ")", "aria-pressed": String(planFilter === key) });
              b.addEventListener("click", () => { planFilter = key; draw(); });
              chips.append(b);
            }
            body.append(chips);
            body.append(el("div", { class: "sec-actions tools" },
              Object.assign(ibtn("markall", "Mark every plan shown as known"), { onclick: () => { view.forEach((i) => setFlag(i, "learned", true)); draw(); } }),
              Object.assign(ibtn("wantall", "Want every plan shown that you do not know yet"), { onclick: () => { view.forEach(wantIfMissing); draw(); } }),
              Object.assign(ibtn("clearwant", "Clear the want on every plan shown"), { onclick: () => { view.forEach((i) => setFlag(i, "qtyWant", 0)); draw(); } })));
            body.append(help("KNOWN means you have learned the plan. To trade a plan you hold, put the number of copies in QTY and tick OFFER. A plan you know can still be offered, which suits rare plans you keep out of your vendor. WHAT I WANT adds your asking caps, leader bobbleheads or a note, and visitors can negotiate. Plans you mark WANT appear on the public WANTED board, even ones you already know. Open a group below to see its plans."));
            body.append(headRow("known", true));
            if (!view.length) body.append(el("p", { class: "hint", text: "No plans match this filter." }));
            for (const g of PLAN_GROUPS) {
              const mine = view.filter((i) => (i.categories || ["other"])[0] === g.key);
              if (!mine.length) continue;
              const k = mine.filter((i) => effective(i).learned).length;
              const t = mine.filter((i) => { const e = effective(i); return e.offering || e.qtyHave > 0; }).length;
              const gd = el("details", { class: "grp-block" });
              if (openGroups.has(g.key) || q || planFilter !== "all") gd.open = true;
              gd.append(el("summary", null,
                el("span", { class: "chev", "aria-hidden": "true" }),
                el("span", { text: g.label }),
                el("span", { class: "section-count", text: k + " known / " + t + " for trade / " + mine.length })));
              const gb = el("div", { class: "grp-body" });
              let built = false;
              const buildRows = () => { if (built) return; built = true; for (const it of mine) gb.append(itemRow(it)); };
              gd.addEventListener("toggle", () => {
                if (gd.open) { openGroups.add(g.key); buildRows(); } else openGroups.delete(g.key);
              });
              if (gd.open) buildRows();
              gd.append(gb);
              body.append(gd);
            }
            return;
          } else if (stockSec) {
            body.append(el("div", { class: "sec-actions tools" },
              bulk("Offer everything shown that you have in stock", (i) => { if (effective(i).qtyHave > 0) setFlag(i, "offering", true); }, "offerall"),
              bulk("Stop offering everything shown", (i) => setFlag(i, "offering", false), "clearoffer"),
              bulk("Clear the want on everything shown", (i) => setFlag(i, "qtyWant", 0), "clearwant")));
            body.append(help("Type how many you have in QTY, then tick OFFER to list them for trade. Visitors can ask for any amount up to what you have in stock. Put the amount you are looking for in WANT and it shows on the public Wanted Board, where visitors can offer some. WHAT I WANT sets your asking price for a bundle, for example 1 leader bobblehead for every 100. Everything is negotiable."));
            body.append(headRow("", false));
          } else {
            body.append(el("div", { class: "sec-actions tools" },
              bulk(lootSec ? "Mark everything shown as collected" : "Mark everything shown as learned", (i) => setFlag(i, "learned", true), "markall"),
              bulk(lootSec ? "Offer everything shown that you have" : "Offer everything shown that you have learned", (i) => { if (lootSec ? effective(i).qtyHave > 0 : effective(i).learned) setFlag(i, "offering", true); }, "offerall"),
              bulk("Stop offering everything shown", (i) => setFlag(i, "offering", false), "clearoffer"),
              bulk("Want everything shown that you do not have yet", wantIfMissing, "wantall"),
              bulk("Clear the want on everything shown", (i) => setFlag(i, "qtyWant", 0), "clearwant")));
            if (lootSec) body.append(help("COLLECTED means you own at least one. Type how many you have in QTY, then tick OFFER to list it for trade. Visitors see the quantity next to the name. Tick WANT on pieces you are looking for, and they go on the public WANTED board."));
            body.append(headRow(lootSec ? "collected" : "learned", true));
          }
          let lastTier = null, lastGroup = null;
          const list = shown;
          for (const it of list) {
            if (stockSec) {
              const key = (it.categories || ["other"])[0];
              if (key !== lastGroup) {
                lastGroup = key;
                const g = STOCK_GROUPS.find((x) => x.key === key) || STOCK_GROUPS[STOCK_GROUPS.length - 1];
                body.append(el("div", { class: "subhead", text: g.label }));
              }
            }
            if (sec.id === "mods" && it.tier !== lastTier) {
              lastTier = it.tier;
              body.append(el("div", { class: "subhead", text: it.tier + "-STAR LEGENDARY MODS" }));
            }
            body.append(itemRow(it));
          }
        };
        // Plan lists are long, so their rows are only built once the section is opened.
        if (planSec && !det.open) {
          let built = false;
          det.addEventListener("toggle", () => { if (det.open && !built) { built = true; fill(); } });
        } else fill();
        det.append(body);
        listWrap.append(det);
      }
      if (!listWrap.children.length) listWrap.append(el("p", { class: "hint", text: "Nothing matches that search." }));
    };
    searchBox.addEventListener("input", () => { search = searchBox.value; draw(); });
    draw();
    root.append(customForm());
    root.append(deletedList());
  }

  // Deleted standard items can be brought back here, or removed for good. Custom items are removed for good right away.
  function deletedList() {
    const gone = (DATA && DATA.deleted) || [];
    const det = el("details", { class: "sec" }, el("summary", { text: "DELETED ITEMS (" + gone.length + ")" }));
    const body = el("div", { class: "sec-body" });
    if (!gone.length) body.append(el("p", { class: "hint", text: "Nothing has been deleted." }));
    for (const g of gone) {
      const sec = (DATA.sections.find((x) => x.id === g.section) || {}).title || g.section;
      const origin = [sec, g.source === "custom" ? "your own item" : "catalog" + (g.version ? " " + g.version : ""), g.from ? "from: " + (FROM_LABELS[g.from] || g.from).toLowerCase() : ""].filter(Boolean).join(" / ");
      const restoreBtn = ibtn("restore", "Restore this item", "");
      restoreBtn.addEventListener("click", async () => {
        try { await api("/api/admin/items/" + g.id + "/restore", "POST", {}); await reload(); render(); say("Restored."); }
        catch (e) { say(e.message, true); }
      });
      // Removing for good takes two confirmations. Saying no at either one stops there.
      const purgeBtn = ibtn("purge", "Delete forever. This cannot be undone", "danger");
      purgeBtn.addEventListener("click", async () => {
        if (!confirm("Remove \"" + g.name + "\" completely?")) return;
        if (!confirm("Are you sure? \"" + g.name + "\" will be gone for good and cannot be restored.")) return;
        try { await api("/api/admin/items/" + g.id + "/purge", "POST", {}); await reload(); render(); say("Removed for good."); }
        catch (e) { say(e.message, true); }
      });
      body.append(el("div", { class: "del-row" },
        el("div", { class: "nm", text: g.name }, el("small", { text: origin })),
        el("div", { class: "del-actions" }, restoreBtn, purgeBtn)));
    }
    det.append(body);
    return det;
  }

  function customForm() {
    const secSel = el("select", { id: "cSection" }, ...DATA.sections.map((s) => el("option", { value: s.id, text: s.title })));
    const name = el("input", { type: "text", id: "cName", maxlength: "80" });
    const material = el("input", { type: "text", id: "cMaterial", maxlength: "120" });
    const tier = el("select", { id: "cTier" }, ...[1, 2, 3, 4].map((n) => el("option", { value: String(n), text: n + "-star" })));
    const effect = el("input", { type: "text", id: "cEffect", maxlength: "200" });
    const applies = el("div", { class: "checks" }, ...APPLIES.map(([v, l]) => el("label", null, el("input", { type: "checkbox", value: v }), l)));
    const cats = el("div", { class: "checks" }, ...WEAPON_CATS.map((c) => el("label", null, el("input", { type: "checkbox", value: c }), c)));
    const modBox = el("div", null, el("label", { class: "fl", text: "STAR TIER" }), tier, el("label", { class: "fl", text: "APPLIES TO" }), applies, el("label", { class: "fl", text: "EFFECT (OPTIONAL)" }), effect);
    const wBox = el("div", null, el("label", { class: "fl", text: "WEAPON CATEGORIES" }), cats);
    const msg = el("div", { class: "msg" });
    const sync = () => { modBox.style.display = secSel.value === "mods" ? "" : "none"; wBox.style.display = secSel.value === "weapons" ? "" : "none"; };
    secSel.addEventListener("change", sync);
    sync();
    const checked = (box) => [...box.querySelectorAll("input:checked")].map((i) => i.value);
    const add = el("button", {
      type: "button", class: "btn primary", text: "ADD CUSTOM ITEM",
      onclick: async () => {
        msg.className = "msg"; msg.textContent = "";
        try {
          await api("/api/admin/items", "POST", {
            section: secSel.value, name: name.value, material: material.value,
            tier: Number(tier.value), appliesTo: checked(applies), effect: effect.value, categories: checked(cats),
          });
          name.value = ""; material.value = ""; effect.value = "";
          await reload(); render(); say("Custom item added.");
        } catch (e) { msg.className = "msg err"; msg.textContent = e.message; }
      },
    });
    return el("div", { class: "panel" }, el("h3", { text: "ADD YOUR OWN ITEM" }),
      el("p", { class: "hint", text: "Custom items are yours alone. Catalog updates never touch them. If the catalog later adds the same item, you will see two entries and can delete your copy." }),
      el("label", { class: "fl", text: "SECTION" }), secSel,
      el("label", { class: "fl", text: "NAME" }), name,
      el("label", { class: "fl", text: "MATERIAL NEEDED (OPTIONAL)" }), material,
      modBox, wBox, el("div", { style: "margin-top:12px" }, add), msg);
  }

  /* ---------------- Orders tab ---------------- */
  const STATUS_TEXT = { new: "NEW REQUEST", accepted: "ACCEPTED ORDER", denied: "DECLINED", countered: "COUNTERED", completed: "COMPLETED", cancelled: "CANCELLED" };
  let showClosedOrders = false;

  async function renderOrders(root) {
    root.append(el("p", { class: "hint", text: "A visitor sends a request. Accepting it turns it into an order, and completing the order records the trade. Discord only tells you a request arrived. Answer it here." }));
    let data;
    try { data = await api("/api/admin/orders"); } catch (e) { say(e.message, true); return; }
    const open = data.orders.filter((o) => ["new", "countered", "accepted"].includes(o.status));
    const waiting = data.orders.filter((o) => ["new", "countered"].includes(o.status));
    const accepted = data.orders.filter((o) => o.status === "accepted");
    const shown = showClosedOrders ? data.orders : [...waiting, ...accepted];
    const kind = (o) => (["accepted", "completed"].includes(o.status) ? "ORDER" : "REQUEST");
    const toggle = el("button", { type: "button", class: "btn", text: showClosedOrders ? "SHOW OPEN ONLY" : "SHOW ALL (" + data.orders.length + ")", onclick: () => { showClosedOrders = !showClosedOrders; render(); } });
    root.append(el("div", { class: "toolbar" }, el("span", { class: "summary" }, el("strong", { text: String(waiting.length) }), " requests waiting, ", el("strong", { text: String(accepted.length) }), " accepted orders, ", el("strong", { text: String(data.completed) }), " completed trades"), toggle));
    if (!shown.length) root.append(el("p", { class: "hint", text: showClosedOrders ? "No requests yet." : "No open requests or orders." }));

    for (const o of shown) {
      const card = el("div", { class: "order-card " + o.status });
      const who = o.discordLink ? el("a", { href: o.discordLink, target: "_blank", rel: "noopener", text: o.ign || "unknown" }) : el("strong", { text: o.ign || "unknown" });
      card.append(el("div", { class: "order-head" },
        el("span", null, kind(o) + " #" + o.id + " from ", who, o.discord && !o.discordLink ? " (Discord: " + o.discord + ")" : ""),
        el("span", { class: "status-chip", text: STATUS_TEXT[o.status] || o.status }),
        o.awaitingReply ? el("span", { class: "chip-warn", text: "AWAITING YOUR REPLY" }) : null,
        o.discordOk ? el("span", { class: "chip-warn", text: "OK TO MESSAGE ON DISCORD" }) : null,
        el("span", { class: "hint", text: new Date(o.createdAt).toLocaleString() })));
      const ul = el("ul", { class: "order-items" });
      const block = (name, lines) => el("li", null, el("div", { class: "oi-name", text: name }), ...lines.map((d) => el("div", { class: "oi-detail", text: d })));
      for (const i of o.items) {
        const lines = [];
        if (i.level) lines.push("Level: " + i.level);
        for (const m of i.mods || []) lines.push((m.piece ? m.piece + " " : "") + m.slot + ": " + m.mod);
        ul.append(block(i.name + (i.qty ? " x" + i.qty.toLocaleString("en-US") : ""), lines));
      }
      if (o.wantsText) ul.append(block("Also looking for", [o.wantsText]));
      card.append(ul);
      if (o.offers && o.offers.length) {
        card.append(el("div", { class: "oi-sub", text: "OFFERED FROM THE WANTED BOARD" }));
        const ou = el("ul", { class: "order-items" });
        for (const i of o.offers) ou.append(block(i.name + (i.qty ? " x" + i.qty.toLocaleString("en-US") : ""), []));
        card.append(ou);
      }
      if (o.caps) card.append(el("p", { text: "Caps offered: " + Number(o.caps).toLocaleString("en-US") }));
      if (o.offering) card.append(el("p", { text: "Also offering: " + o.offering }));
      if (o.message) card.append(el("p", { text: "Message: " + o.message }));
      if (o.counterText) card.append(el("p", { class: "hint", text: "Your counter: " + o.counterText }));
      const hist = o.events.filter((e) => e.action !== "sent").map((e) => new Date(e.at).toLocaleString() + " " + e.actor + ": " + e.action + (e.note ? " (" + e.note + ")" : ""));
      if (hist.length) card.append(el("p", { class: "hint", text: hist.join(" | ") }));

      // Visitor messages sit on the left with the accent border, yours on the right.
      if (o.messages.length) {
        const th = el("div", { class: "thread" });
        for (const m of o.messages) {
          th.append(el("div", { class: "thread-msg " + (m.owner ? "from-you" : "from-owner") },
            el("div", { class: "thread-meta", text: (m.owner ? "YOU" : (o.ign || "VISITOR").toUpperCase()) + " | " + new Date(m.at).toLocaleString() }),
            el("div", { class: "thread-body", text: m.body })));
        }
        card.append(th);
      }
      const reply = el("textarea", { class: "reply-box", placeholder: "Message to the visitor. They can get a browser notice when you send it.", maxlength: "1000" });
      const replyBtn = el("button", {
        type: "button", class: "btn", text: "SEND MESSAGE",
        onclick: async () => {
          if (!reply.value.trim()) { say("Write a message first.", true); return; }
          try { await api("/api/admin/orders/" + o.id + "/messages", "POST", { body: reply.value }); say("Message sent."); render(); }
          catch (e) { say(e.message, true); }
        },
      });
      card.append(reply, el("div", { class: "form-actions" }, replyBtn));

      const note = el("textarea", { placeholder: "Note for accept, decline or counter (a counter offer needs one)", maxlength: "600" });
      const act = (action, label, cls) => el("button", {
        type: "button", class: "btn " + (cls || ""), text: label,
        onclick: async () => {
          try { await api("/api/admin/orders/" + o.id, "POST", { action, note: note.value }); say("Request " + o.id + " updated."); render(); }
          catch (e) { say(e.message, true); }
        },
      });
      const btns = el("div", { class: "form-actions" });
      if (["new", "countered"].includes(o.status)) btns.append(act("accept", "ACCEPT", "primary"), act("counter", "COUNTER"), act("deny", "DECLINE"));
      if (o.status === "accepted") btns.append(act("complete", "MARK COMPLETED", "primary"), act("deny", "CANCEL ORDER"));
      if (["denied", "cancelled", "completed"].includes(o.status)) btns.append(act("reopen", "REOPEN"));
      btns.append(el("button", {
        type: "button", class: "btn", text: "BLOCK SENDER",
        onclick: async () => {
          if (!confirm("Block this sender from sending more requests?")) return;
          try { await api("/api/admin/orders/" + o.id + "/block", "POST", {}); say("Blocked."); render(); } catch (e) { say(e.message, true); }
        },
      }));
      btns.append(el("button", {
        type: "button", class: "btn danger", text: "DELETE",
        title: "Remove this request from the admin. The visitor is not told.",
        onclick: async () => {
          if (!confirm("Delete this request and its messages? This cannot be undone and the visitor is not told. For spam, use BLOCK SENDER first so they cannot send another.")) return;
          try { await api("/api/admin/orders/" + o.id, "DELETE"); say("Request " + o.id + " deleted."); render(); } catch (e) { say(e.message, true); }
        },
      }));
      card.append(note);
      card.append(btns);
      root.append(card);
    }

    if (data.blocks.length) {
      root.append(el("div", { class: "subhead", text: "BLOCKED SENDERS" }));
      for (const b of data.blocks) {
        root.append(el("div", { class: "del-row" }, el("span", { class: "nm", text: (b.reason || "blocked") + " (" + new Date(b.created_at).toLocaleDateString() + ")" }),
          el("button", { type: "button", class: "btn", text: "UNBLOCK", onclick: async () => { try { await api("/api/admin/blocks/" + b.ip_hash, "DELETE"); render(); } catch (e) { say(e.message, true); } } })));
      }
    }
  }


  /* ---------------- Store switch ---------------- */
  function renderStoreBar() {
    const bar = $("storeBar");
    if (!bar) return;
    bar.textContent = "";
    if (!DATA) return;
    const open = !(DATA.site && DATA.site.store && DATA.site.store.open === false);
    bar.className = "store-bar " + (open ? "open" : "closed");
    bar.append(
      el("span", { class: "store-state", text: open ? "STORE IS OPEN" : "STORE IS CLOSED" }),
      el("button", {
        type: "button", class: "btn " + (open ? "danger" : "primary"), text: open ? "CLOSE THE STORE" : "OPEN THE STORE",
        onclick: async () => {
          try {
            await api("/api/admin/store", "POST", { open: !open });
            DATA.site = DATA.site || {};
            DATA.site.store = { ...(DATA.site.store || {}), open: !open };
            renderStoreBar();
            say(open ? "Store closed. Visitors see the closed sign. The public page updates within about a minute." : "Store open.");
          } catch (e) { say(e.message, true); }
        },
      }));
  }

  /* ---------------- Contact tab ---------------- */
  async function saveSitePart(part) {
    const res = await api("/api/admin/site", "PUT", { site: part });
    DATA.site = res.site;
  }

  async function renderContact(root) {
    let alerts;
    try { alerts = await api("/api/admin/alerts"); } catch (e) { say(e.message, true); return; }
    const s = DATA.site || {};
    const store = s.store || {};
    const contact = s.contact || {};
    const notify = s.notify || {};
    const input = (val, max, ph) => { const n = el("input", { type: "text", maxlength: String(max), placeholder: ph || "" }); n.value = val || ""; return n; };
    const area = (val, max, ph) => { const n = el("textarea", { maxlength: String(max), placeholder: ph || "" }); n.value = val || ""; return n; };
    const check = (label, on) => { const cb = el("input", { type: "checkbox" }); cb.checked = on; return { cb, row: el("label", { class: "row-check" }, cb, el("span", { text: label })) }; };
    const shout = (msg) => (text, isErr) => { msg.className = "msg" + (isErr ? " err" : ""); msg.textContent = text; };

    // Closed sign wording
    {
      const title = input(store.closedTitle, 60, "SORRY, WE'RE CLOSED");
      const text = area(store.closedText, 300, "We are not currently taking requests. Please check back later.");
      const linkText = input(store.closedLinkText, 120, "If you have an open request, check on it here.");
      const msg = el("div", { class: "msg" }); const out = shout(msg);
      root.append(el("div", { class: "panel" }, el("h3", { text: "CLOSED SIGN" }),
        el("p", { class: "hint", text: "Use the STORE button at the top of the admin to open and close the store. While it is closed, visitors see this sign instead of the catalog, the items are hidden and they cannot send new requests. People who already sent one can still follow it and message you. Leave a box empty to use the standard wording." }),
        el("label", { class: "fl", text: "SIGN TITLE" }), title,
        el("label", { class: "fl", text: "SIGN MESSAGE" }), text,
        el("label", { class: "fl", text: "LINK TO OPEN REQUESTS" }), linkText,
        el("div", { style: "margin-top:12px" }, el("button", { type: "button", class: "btn primary", text: "SAVE SIGN WORDING", onclick: async () => {
          try { await saveSitePart({ store: { closedTitle: title.value, closedText: text.value, closedLinkText: linkText.value } }); out("Saved."); } catch (e) { out(e.message, true); }
        } })), msg));
    }

    // How visitors can reach the owner
    {
      const link = input(contact.discordLink, 200, "https://discord.com/users/your-numeric-id");
      const note = area(contact.note, 400, "Add me on Discord and I can message you there.");
      const msg = el("div", { class: "msg" }); const out = shout(msg);
      root.append(el("div", { class: "panel" }, el("h3", { text: "HOW VISITORS REACH YOU" }),
        el("p", { class: "hint", text: "Conversations happen in the message thread on each request. If you also want visitors to be able to add you on Discord, paste your profile link. To get it: in Discord open Settings, Advanced, turn on Developer Mode, then right click your name and choose Copy User ID. The link is https://discord.com/users/ followed by that number." }),
        el("label", { class: "fl", text: "YOUR DISCORD PROFILE LINK (OPTIONAL)" }), link,
        el("label", { class: "fl", text: "NOTE SHOWN NEXT TO IT (OPTIONAL)" }), note,
        el("div", { style: "margin-top:12px" }, el("button", { type: "button", class: "btn primary", text: "SAVE", onclick: async () => {
          try { await saveSitePart({ contact: { discordLink: link.value, note: note.value } }); out("Saved."); } catch (e) { out(e.message, true); }
        } })), msg));
    }

    // Browser notices for visitors
    {
      const on = check("Let visitors turn on browser notices for their requests", notify.push !== false);
      const title = input(notify.title, 60, "Camp name");
      const text = input(notify.text, 120, "The owner replied to your request.");
      const msg = el("div", { class: "msg" }); const out = shout(msg);
      root.append(el("div", { class: "panel" }, el("h3", { text: "BROWSER NOTICES (FOR VISITORS)" }),
        el("p", { class: "hint", text: "A visitor taps NOTIFY ME on their request page and their browser tells them when you reply or answer. It needs no account, email or Discord. The notice only says there is an update, so nothing private is sent through the browser's push service. On iPhone the visitor must add the site to their Home Screen first." }),
        on.row,
        el("label", { class: "fl", text: "NOTICE TITLE (BLANK = YOUR CAMP NAME)" }), title,
        el("label", { class: "fl", text: "NOTICE TEXT (BLANK = STANDARD WORDING)" }), text,
        el("p", { class: "hint", text: alerts.pushReady ? "Notice keys: ready." : "Notice keys will be created the first time a visitor turns notices on." }),
        el("div", { style: "margin-top:12px" }, el("button", { type: "button", class: "btn primary", text: "SAVE", onclick: async () => {
          try { await saveSitePart({ notify: { push: on.cb.checked, title: title.value, text: text.value } }); out("Saved."); } catch (e) { out(e.message, true); }
        } })), msg));
    }

    // Discord alerts for the owner
    {
      const en = check("Send me Discord alerts for new requests and visitor replies", alerts.enabled);
      const th = check("My webhook is in a forum channel (one forum post per request)", alerts.threads);
      const hook = el("input", { type: "password", autocomplete: "off", maxlength: "300", placeholder: alerts.webhookSet ? "A webhook is set. Paste a new one to replace it." : "https://discord.com/api/webhooks/..." });
      const msg = el("div", { class: "msg" }); const out = shout(msg);
      const where = alerts.webhookSet ? "A webhook is saved." : "No webhook yet. Alerts stay off until you paste one and tick the first box.";
      const save = (extra) => async () => {
        try { await api("/api/admin/alerts", "PUT", { enabled: en.cb.checked, threads: th.cb.checked, webhook: hook.value, ...extra }); render(); say("Discord settings saved."); }
        catch (e) { out(e.message, true); }
      };
      root.append(el("div", { class: "panel" }, el("h3", { text: "DISCORD ALERTS (FOR YOU)" }),
        el("p", { class: "hint", text: "Discord is only a doorbell. It tells you a request or message arrived, with a link back here. Create the webhook in Discord: channel settings, Integrations, Webhooks, New Webhook, Copy Webhook URL. Treat it like a password. For a Forum channel, tick the box below and every request gets its own post." }),
        en.row, th.row,
        el("label", { class: "fl", text: "DISCORD WEBHOOK URL" }), hook,
        el("p", { class: "hint", text: where }),
        el("div", { class: "form-actions", style: "margin-top:12px" },
          el("button", { type: "button", class: "btn primary", text: "SAVE", onclick: save({}) }),
          el("button", { type: "button", class: "btn", text: "SEND TEST ALERT", onclick: async () => {
            try { const r = await api("/api/admin/alerts/test", "POST", {}); out(r.ok ? "Sent. Check Discord. " + r.detail : r.detail + (r.status ? " (Discord said " + r.status + ")" : ""), !r.ok); }
            catch (e) { out(e.message, true); }
          } }),
          alerts.webhookSet ? el("button", { type: "button", class: "btn danger", text: "REMOVE SAVED WEBHOOK", onclick: save({ clearWebhook: true, webhook: "" }) }) : null), msg));
    }
  }

  /* ---------------- Sections tab ---------------- */
  function renderSections(root) {
    root.append(el("p", { class: "hint", text: "Hide a section to take it off the public catalog. Your learned and offering choices are kept, so turning it back on restores everything." }));
    const p = el("div", { class: "panel" });
    for (const s of DATA.sections) {
      const cb = el("input", { type: "checkbox" });
      cb.checked = s.enabled;
      cb.addEventListener("change", async () => {
        try { await api("/api/admin/sections", "POST", { id: s.id, enabled: cb.checked }); s.enabled = cb.checked; say(s.title + (cb.checked ? " is now shown." : " is now hidden.")); }
        catch (e) { cb.checked = !cb.checked; say(e.message, true); }
      });
      p.append(el("label", { class: "row-check" }, cb, el("span", { text: s.title })));
    }
    // The Wanted Board page has its own switch.
    const board = (DATA.site && DATA.site.wanted) || {};
    const wcb = el("input", { type: "checkbox" });
    wcb.checked = board.enabled !== false;
    wcb.addEventListener("change", async () => {
      try {
        const res = await api("/api/admin/site", "PUT", { site: { wanted: { enabled: wcb.checked } } });
        DATA.site = res.site;
        say("The Wanted Board is now " + (wcb.checked ? "shown." : "hidden."));
      } catch (e) { wcb.checked = !wcb.checked; say(e.message, true); }
    });
    p.append(el("div", { class: "subhead", text: "PAGES" }));
    p.append(el("label", { class: "row-check" }, wcb, el("span", { text: "Wanted Board (the page where visitors can offer the plans and items you want)" })));
    root.append(p);
  }

  /* ---------------- Site tab ---------------- */
  function renderSite(root) {
    const s = DATA.site || {};
    const t = s.trade || {};
    const n = s.notice || {};
    const fields = [
      ["campName", "CAMP NAME", s.campName, 80], ["inGameName", "IN-GAME NAME", s.inGameName, 40],
      ["discord", "DISCORD", s.discord, 40], ["server", "PLATFORM", s.server, 40],
      ["tagline", "TAGLINE", s.tagline, 800], ["note", "NOTE UNDER THE TAGLINE", s.note, 300],
      ["modsNote", "NOTE ON THE LEGENDARY MODS SECTION", s.modsNote, 400],
      ["lootNote", "NOTE ON THE LOOTED APPAREL SECTION", s.lootNote, 400],
      ["planNote", "NOTE ON THE PLANS FOR TRADE SECTION", s.planNote, 400],
      ["wantNote", "NOTE ON THE WANTED BOARD", s.wantNote, 400],
    ];
    const inputs = {};
    const p = el("div", { class: "panel" });
    for (const [k, label, val, max] of fields) {
      inputs[k] = max > 100 ? el("textarea", { maxlength: String(max) }) : el("input", { type: "text", maxlength: String(max) });
      inputs[k].value = val || "";
      p.append(el("label", { class: "fl", text: label }), inputs[k]);
    }
    const caps = el("input", { type: "checkbox" }); caps.checked = t.acceptingCaps !== false;
    const capsLimit = el("input", { type: "number", min: "1", max: "1000000", step: "1", class: "qty-input", style: "width:120px", "aria-label": "Most caps a visitor can offer" });
    capsLimit.value = String(t.capsLimit || 40000);
    const tradeNote = el("input", { type: "text", maxlength: "300" }); tradeNote.value = t.note || "";
    const noticeOn = el("input", { type: "checkbox" }); noticeOn.checked = n.enabled !== false;
    const nTitle = el("input", { type: "text", maxlength: "60" }); nTitle.value = n.title || "";
    const nText = el("textarea", { maxlength: "300" }); nText.value = n.text || "";
    const themeSel = el("select", { "aria-label": "Default theme for guests" });
    for (const [id, label] of [["auto", "Auto (clean, follows the device)"], ["daybreak", "Daybreak (light)"], ["gunmetal", "Gunmetal (dark)"], ["amber-phosphor", "Amber Phosphor (terminal)"], ["green-phosphor", "Green Phosphor (terminal)"]]) themeSel.append(el("option", { value: id, text: label }));
    themeSel.value = s.defaultTheme || "auto";
    p.append(el("label", { class: "fl", text: "DEFAULT THEME FOR GUESTS" }), themeSel,
      el("p", { class: "hint", text: "What visitors see the first time they arrive. They can still pick their own from the theme menu, and their choice is kept." }));
    p.append(
      el("label", { class: "row-check" }, caps, el("span", { text: "Accepting caps (shows a caps field on the request page)" })),
      el("label", { class: "fl", text: "MOST CAPS A VISITOR CAN OFFER" }), capsLimit,
      el("label", { class: "fl", text: "TRADE BANNER TEXT (OPTIONAL)" }), tradeNote,
      el("label", { class: "row-check" }, noticeOn, el("span", { text: "Show the first-visit notice" })),
      el("label", { class: "fl", text: "NOTICE TITLE (BLANK = DEFAULT)" }), nTitle,
      el("label", { class: "fl", text: "NOTICE TEXT (BLANK = DEFAULT)" }), nText);
    const msg = el("div", { class: "msg" });
    p.append(el("div", { style: "margin-top:12px" }, el("button", {
      type: "button", class: "btn primary", text: "SAVE SITE SETTINGS",
      onclick: async () => {
        const site = { defaultTheme: themeSel.value, trade: { acceptingCaps: caps.checked, capsLimit: Number(capsLimit.value), note: tradeNote.value }, notice: { enabled: noticeOn.checked, title: nTitle.value, text: nText.value } };
        for (const k of Object.keys(inputs)) site[k] = inputs[k].value;
        try { const res = await api("/api/admin/site", "PUT", { site }); DATA.site = res.site; msg.className = "msg"; msg.textContent = "Saved."; }
        catch (e) { msg.className = "msg err"; msg.textContent = e.message; }
      },
    })), msg);
    root.append(p);
  }

  /* ---------------- Currencies (Settings tab) ---------------- */
  function renderCurrencies(root) {
    const rows = currencyList().map((c) => ({ ...c }));
    const used = (id) => DATA.items.filter((i) => effective(i).priceLines.some((l) => l.c === id)).length;
    const p = el("div", { class: "panel" });
    p.append(el("h3", { text: "CURRENCIES" }),
      el("p", { class: "hint", text: "What you can ask for besides caps. Caps is built in. Each item picks from this list in WHAT I WANT. Renaming a currency changes it everywhere at once. Switch one off to retire it: it disappears from the public pages and the pickers, and the amounts stay saved so you can bring it back. A currency that no item uses can be removed." }),
      el("p", { class: "hint", text: "Caps are always available and stay controlled by the caps settings above." }));
    const list = el("div");
    const msg = el("div", { class: "msg" });
    const draw = () => {
      list.textContent = "";
      rows.forEach((r, idx) => {
        const name = el("input", { type: "text", maxlength: "40", placeholder: "Singular, like leader bobblehead", "aria-label": "Currency name" });
        name.value = r.name;
        const plural = el("input", { type: "text", maxlength: "40", placeholder: "Plural, like leader bobbleheads", "aria-label": "Currency plural" });
        plural.value = r.plural;
        name.addEventListener("input", () => { r.name = name.value; });
        plural.addEventListener("input", () => { r.plural = plural.value; });
        const on = el("input", { type: "checkbox", "aria-label": "In use" });
        on.checked = r.enabled;
        on.addEventListener("change", () => { r.enabled = on.checked; });
        const n = r.id ? used(r.id) : 0;
        const rm = el("button", { type: "button", class: "badge badge-btn", text: n ? "USED ON " + n : "REMOVE", disabled: n ? "true" : null });
        if (!n) rm.addEventListener("click", () => { rows.splice(idx, 1); draw(); });
        list.append(el("div", { class: "currency-row" },
          el("label", { class: "qty-label" }, "ON ", on), name, plural, rm));
      });
    };
    draw();
    p.append(list, el("div", { style: "margin-top:12px; display:flex; gap:8px; flex-wrap:wrap" },
      el("button", { type: "button", class: "btn", text: "ADD A CURRENCY", onclick: () => { if (rows.length < 12) { rows.push({ id: "", name: "", plural: "", enabled: true }); draw(); } } }),
      el("button", {
        type: "button", class: "btn primary", text: "SAVE CURRENCIES",
        onclick: async () => {
          try {
            const res = await api("/api/admin/site", "PUT", { site: { currencies: rows.filter((r) => r.name.trim()).map((r) => ({ id: r.id, name: r.name, plural: r.plural, enabled: r.enabled })) } });
            DATA.site = res.site;
            msg.className = "msg"; msg.textContent = "Saved.";
            render();
          } catch (e) { msg.className = "msg err"; msg.textContent = e.message; }
        },
      })), msg);
    root.append(p);
  }

  /* ---------------- Backup tab ---------------- */
  function renderBackup(root) {
    const file = el("input", { type: "file", accept: "application/json,.json" });
    const msg = el("div", { class: "msg" });
    root.append(el("div", { class: "panel" }, el("h3", { text: "CATALOG DATA" }),
      el("p", { class: "hint", text: "Catalog version: " + (DATA.catalogVersion || "unknown") + ". Weapon and armor mod list version: " + (DATA.modsVersion || "unknown") + ". Versions are dates (year.month.day) of the data that was loaded into this database." })));
    root.append(el("div", { class: "panel" }, el("h3", { text: "EXPORT" }),
      el("p", { class: "hint", text: "Downloads your site settings, section switches, learned/offering choices, learned weapon and armor mods and custom items as one file. Keep a copy somewhere safe. It is also how you move to a fresh deployment." }),
      el("a", { class: "btn", href: "/api/admin/export", download: true, text: "DOWNLOAD EXPORT" })));
    root.append(el("div", { class: "panel" }, el("h3", { text: "IMPORT" }),
      el("p", { class: "hint", text: "Restores an export file. This replaces your current settings and choices." }),
      file, el("div", { style: "margin-top:12px" }, el("button", {
        type: "button", class: "btn danger", text: "IMPORT FILE",
        onclick: async () => {
          const f = file.files[0];
          if (!f) { msg.className = "msg err"; msg.textContent = "Choose a file first."; return; }
          if (!confirm("Replace your current settings and choices with this file?")) return;
          try {
            const body = JSON.parse(await f.text());
            await api("/api/admin/import", "POST", body);
            dirty.clear(); updateBar(); await reload();
            msg.className = "msg"; msg.textContent = "Import complete.";
          } catch (e) { msg.className = "msg err"; msg.textContent = e.message; }
        },
      })), msg));
    root.append(el("p", { class: "hint", text: "Catalog version: " + (DATA.catalogVersion || "unknown") }));
  }

  /* ---------------- Activity tab ---------------- */
  async function renderActivity(root) {
    root.append(el("p", { class: "hint", text: "The last 100 changes made through the admin." }));
    try {
      const { entries } = await api("/api/admin/audit");
      const table = el("table", { class: "log" }, el("thead", null, el("tr", null, ...["WHEN", "WHO", "WHAT", "DETAIL"].map((h) => el("th", { text: h })))));
      const body = el("tbody");
      for (const e of entries) body.append(el("tr", null,
        el("td", { text: new Date(e.at).toLocaleString() }), el("td", { text: e.actor }), el("td", { text: e.action }), el("td", { text: e.detail || "" })));
      table.append(body);
      root.append(table);
      if (!entries.length) root.append(el("p", { class: "hint", text: "Nothing yet." }));
    } catch (e) { say(e.message, true); }
  }

  /* ---------------- shell ---------------- */
  function render() {
    const root = $("adminMain");
    root.textContent = "";
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    if (!DATA) return;
    if (tab === "stock") renderStock(root);
    else if (tab === "orders") renderOrders(root);
    else if (tab === "sections") renderSections(root);
    else if (tab === "settings") {
      root.append(el("div", { class: "subhead", text: "SITE" }));
      renderSite(root);
      root.append(el("div", { class: "subhead", text: "CURRENCIES" }));
      renderCurrencies(root);
      root.append(el("div", { class: "subhead", text: "CONTACT, ALERTS AND CLOSED SIGN" }));
      renderContact(root);
    }
    else if (tab === "backup") renderBackup(root);
    else renderActivity(root);
  }

  async function save() {
    if (!dirty.size) return;
    const changes = [...dirty].map(([id, v]) => ({ id, ...v }));
    $("saveBtn").disabled = true;
    try {
      for (let i = 0; i < changes.length; i += 500) await api("/api/admin/state", "POST", { changes: changes.slice(i, i + 500) });
      for (const c of changes) { const it = DATA.items.find((x) => x.id === c.id); if (it) { for (const k of STATE_KEYS) it[k] = c[k]; } }
      dirty.clear(); updateBar(); render();
      say("Saved. The public page updates within about a minute.");
    } catch (e) { say(e.message, true); }
    $("saveBtn").disabled = false;
  }

  async function init() {
    if (location.hash === "#orders") tab = "orders";
    document.querySelectorAll(".tab").forEach((b) => {
      const label = b.textContent;
      b.textContent = "";
      b.append(window.vsIcon(b.dataset.tab, 16), el("span", { class: "tab-label", text: label }));
      b.setAttribute("data-tip", label.charAt(0) + label.slice(1).toLowerCase());
      b.addEventListener("click", () => { tab = b.dataset.tab; say(""); render(); });
    });
    $("saveBtn").addEventListener("click", save);
    $("discardBtn").addEventListener("click", () => { dirty.clear(); updateBar(); render(); });
    window.addEventListener("beforeunload", (e) => { if (dirty.size) { e.preventDefault(); e.returnValue = ""; } });
    try {
      const who = await api("/api/admin/whoami");
      $("who").textContent = who.demo ? "Demo, read only" : "Signed in as " + who.email;
      if (who.demo && window.vsDemoBadge) window.vsDemoBadge("admin");
      await reload();
      renderStoreBar();
      render();
    } catch (e) {
      $("who").textContent = "Not signed in";
      say(e.message, true);
    }
  }
  init();
})();
