/* Shared helpers for rendering the FO76 camp catalog.
   Used by script.js (public site), admin.js (local editor), and request.js (cart summary). */

const STAR_LABELS = { "1": "\u2605", "2": "\u2605\u2605", "3": "\u2605\u2605\u2605", "4": "\u2605\u2605\u2605\u2605" };

const LOOT_GROUPS = [
  { key: "outfit", label: "OUTFITS" },
  { key: "headwear", label: "HEADWEAR" },
  { key: "fasnacht", label: "FASNACHT MASKS" },
  { key: "event", label: "EVENT AND HOLIDAY" },
];

// Groups inside resources and ammo.
const STOCK_GROUPS = [
  { key: "scrap", label: "SCRAP MATERIALS" },
  { key: "flux", label: "FLUX AND NUCLEAR" },
  { key: "ballistic", label: "BALLISTIC AMMO" },
  { key: "energy", label: "ENERGY AMMO AND FUEL" },
  { key: "heavy", label: "HEAVY AND EXPLOSIVE AMMO" },
  { key: "other", label: "OTHER" },
];

// Groups inside the plan lists (the key is stored in each plan's categories).
const PLAN_GROUPS = [
  { key: "weapons", label: "WEAPON PLANS" },
  { key: "weaponmods", label: "WEAPON MOD PLANS" },
  { key: "armor", label: "ARMOR AND APPAREL PLANS" },
  { key: "armormods", label: "ARMOR MOD PLANS" },
  { key: "powerarmor", label: "POWER ARMOR PLANS" },
  { key: "backpack", label: "BACKPACK PLANS" },
  { key: "camp", label: "CAMP BUILD PLANS" },
  { key: "other", label: "OTHER PLANS" },
];

const WEAPON_CATEGORIES = [
  { key: "blunt", label: "MELEE - BLUNT WEAPONS" },
  { key: "fist", label: "MELEE - FIST WEAPONS" },
  { key: "power-tools", label: "MELEE - POWER TOOLS" },
  { key: "sharp", label: "MELEE - SHARP WEAPONS" },
  { key: "energy", label: "RANGED - ENERGY GUNS" },
  { key: "heavy", label: "RANGED - HEAVY GUNS" },
  { key: "launchers", label: "RANGED - LAUNCHERS" },
  { key: "machine-guns", label: "RANGED - MACHINE GUNS" },
  { key: "pipe", label: "RANGED - PIPE GUNS" },
  { key: "survival", label: "RANGED - SURVIVAL" },
];

function countAvailable(list) {
  return list.filter(i => i.available).length;
}

function modCountForType(modsByTier, type) {
  let total = 0, available = 0;
  for (const star of Object.keys(modsByTier)) {
    for (const item of modsByTier[star]) {
      if (!item.appliesTo.includes(type)) continue;
      total++;
      if (item.available) available++;
    }
  }
  return { total, available };
}

function modTotalCount(modsByTier) {
  let total = 0, available = 0;
  for (const star of Object.keys(modsByTier)) {
    for (const item of modsByTier[star]) {
      total++;
      if (item.available) available++;
    }
  }
  return { total, available };
}

function categoryCount(list, catKey) {
  const inCat = list.filter(it => (it.categories || []).includes(catKey));
  return { total: inCat.length, available: inCat.filter(it => it.available).length };
}

/**
 * Small "CHECK ALL / UNCHECK ALL" control for an admin section. Mutates every item in `list`
 * and calls onBulkToggle() (expected to fully re-render) so every view of any shared item
 * (e.g. a mod or weapon that appears in more than one section) stays in sync.
 */
function buildCheckAllRow(list, onBulkToggle) {
  const row = document.createElement("div");
  row.className = "check-all-row";
  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "btn-mini";
  allBtn.textContent = "CHECK ALL";
  allBtn.addEventListener("click", () => {
    list.forEach(it => { it.available = true; });
    onBulkToggle();
  });
  const noneBtn = document.createElement("button");
  noneBtn.type = "button";
  noneBtn.className = "btn-mini";
  noneBtn.textContent = "UNCHECK ALL";
  noneBtn.addEventListener("click", () => {
    list.forEach(it => { it.available = false; });
    onBulkToggle();
  });
  row.appendChild(allBtn);
  row.appendChild(noneBtn);
  return row;
}

/* Builds the DOM node for one item row/card, used by both flat grids and mod columns. */
function buildItemNode(it, opts) {
  if (opts.editable) {
    const row = document.createElement("div");
    row.className = "admin-item";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!it.available;
    cb.id = "chk-" + it.id;
    cb.addEventListener("change", () => {
      it.available = cb.checked;
      if (opts.onToggle) opts.onToggle();
    });

    const label = document.createElement("label");
    label.htmlFor = cb.id;
    label.textContent = it.name;

    row.appendChild(cb);
    row.appendChild(label);

    if (it.categories && it.categories.length) {
      const tags = document.createElement("span");
      tags.className = "applies-tags";
      tags.textContent = it.categories.join(", ");
      row.appendChild(tags);
    }

    // Editable material field(s), if this item type carries one
    if ("material" in it) {
      const matInput = document.createElement("input");
      matInput.className = "item-material-input";
      matInput.placeholder = "material needed";
      matInput.value = it.material || "";
      matInput.addEventListener("input", () => { it.material = matInput.value; });
      row.appendChild(matInput);
    }
    if ("materials" in it) {
      const matInput = document.createElement("input");
      matInput.className = "item-material-input";
      matInput.placeholder = "materials, comma-separated";
      matInput.value = (it.materials || []).join(", ");
      matInput.addEventListener("input", () => {
        it.materials = matInput.value.split(",").map(s => s.trim()).filter(Boolean);
      });
      row.appendChild(matInput);
    }

    return row;
  }

  // Public / read-only rendering
  const canSelect = !!(opts.selectable && it.available);
  const div = document.createElement(canSelect ? "label" : "div");
  div.className = "item " + (it.available ? "available" : "unavailable");

  div.appendChild(buildGutter(it, opts));

  const body = document.createElement("span");
  body.className = "item-body";

  const nameLine = document.createElement("span");
  nameLine.className = "item-name";
  nameLine.textContent = it.name;
  if (it.available && it.qtyHave > 1) {
    const q = document.createElement("span");
    q.className = "item-qty";
    q.textContent = " x" + it.qtyHave;
    q.setAttribute("aria-label", it.qtyHave + " in stock");
    nameLine.appendChild(q);
  }
  body.appendChild(nameLine);

  // What the owner would like in return, when they have said.
  if (it.available && it.price) {
    const text = priceText(it.price);
    if (text) {
      const ask = document.createElement("span");
      ask.className = "item-price";
      ask.textContent = "ASKING " + text + priceUnit(it.price);
      body.appendChild(ask);
    }
    if (it.price.note) {
      const note = document.createElement("span");
      note.className = "item-ask";
      note.textContent = it.price.note;
      body.appendChild(note);
    }
  }

  if (it.material) {
    const mat = document.createElement("span");
    mat.className = "item-material";
    mat.textContent = "\u21B3 " + it.material;
    body.appendChild(mat);
  }
  if (it.materials && it.materials.length) {
    const mat = document.createElement("span");
    mat.className = "item-materials";
    mat.textContent = "\u21B3 " + it.materials.join(" \u00B7 ");
    body.appendChild(mat);
  }
  // Where it comes from, when the owner has said, and a warning on a plan whose crafted item cannot be traded.
  if (it.from || it.fromNote || it.noTrade) {
    const from = document.createElement("span");
    from.className = "item-material item-from";
    const chip = (icon, tip, cls) => {
      const c = document.createElement("span");
      c.className = "ichip " + (cls || "");
      c.tabIndex = 0;
      c.setAttribute("data-tip", tip);
      c.setAttribute("aria-label", tip);
      if (window.vsIcon) c.appendChild(window.vsIcon(icon, 15));
      from.appendChild(c);
    };
    if (it.noTrade) chip("notrade", "The crafted item cannot be traded. Only the plan is tracked.", "warn");
    if (it.from) chip(it.from, "Comes from: " + (FROM_LABELS[it.from] || "Other"));
    if (it.fromNote) from.append(document.createTextNode(it.fromNote));
    body.appendChild(from);
  }
  div.appendChild(body);

  if (it.gearMods && it.gearMods.length && opts.selectable && it.available) return wrapWithGearMods(div, it, opts);
  return div;
}

const FROM_LABELS = { loot: "Loot", vendor: "Vendor", event: "Event", quest: "Quest", scoreboard: "Scoreboard", atomic: "Atomic Shop", first: "Fallout 1st", other: "Other" };

/* Weapons and armor with standard mods get a small CUSTOMIZE button beside the row. It opens a
   panel for that one item: a level (MAX unless changed) and one mod per slot. The choices are
   stored on the same request line as the item, so the request never lists the same gear twice. */
function cleanLevel(text) {
  const v = String(text || "").trim().toUpperCase();
  if (!v || v === "MAX") return "MAX";
  const n = /^\d{1,2}$/.test(v) ? parseInt(v, 10) : 0;
  return n >= 1 && n <= 50 ? String(n) : null;
}

function wrapWithGearMods(rowNode, it, opts) {
  const mk = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const wrap = mk("div", "item-wrap");
  const top = mk("div", "item-top");
  top.appendChild(rowNode);
  const btn = mk("button", "customize-btn");
  btn.type = "button";
  const setBtn = (custom) => {
    const tip = custom ? "Customized. Tap to change the level or mods." : "Customize: choose a level and mods";
    btn.textContent = "";
    if (window.vsIcon) btn.appendChild(window.vsIcon("custom", 16));
    else btn.textContent = custom ? "CUSTOMIZED" : "CUSTOMIZE";
    btn.setAttribute("data-tip", tip);
    btn.setAttribute("data-tip-pos", "end");
    btn.setAttribute("aria-label", tip);
  };
  setBtn(false);
  btn.setAttribute("aria-expanded", "false");
  top.appendChild(btn);
  wrap.appendChild(top);
  const note = mk("div", "cust-note");
  note.hidden = true;
  wrap.appendChild(note);

  const panel = mk("div", "gear-panel");
  panel.hidden = true;
  wrap.appendChild(panel);
  panel.appendChild(mk("div", "gear-title", "CUSTOMIZE: " + it.name));
  panel.appendChild(mk("p", "hint", "Choose a level and one mod for each slot you care about. Leave a slot on No preference if you do not mind. This stays on the same line as the item in your request."));

  const lvlRow = mk("label", "build-level");
  lvlRow.append("LEVEL ");
  const lvl = mk("input");
  lvl.type = "text"; lvl.value = "MAX"; lvl.maxLength = 3; lvl.size = 4; lvl.autocomplete = "off";
  lvl.setAttribute("aria-label", "Level, MAX or a number");
  lvlRow.appendChild(lvl);
  lvlRow.appendChild(mk("span", "build-lvl-hint", " MAX, or type a number from 1 to 50"));
  panel.appendChild(lvlRow);

  const uid = "b" + Math.random().toString(36).slice(2, 8);
  const groups = []; // { g, none, inputs: [{ input, mod }] }
  it.gearMods.forEach((g, gi) => {
    panel.appendChild(mk("div", "modslot", ((g.piece ? g.piece + ": " : "") + g.slot).toUpperCase()));
    const list = mk("div", "modlist");
    const grp = { g, inputs: [] };
    const chip = (label, value) => {
      const lab = mk("label", "modchip");
      const r = mk("input");
      r.type = "radio"; r.name = uid + "-" + gi; r.value = value;
      lab.append(r, document.createTextNode(label));
      list.appendChild(lab);
      return r;
    };
    grp.none = chip("No preference", "");
    grp.none.checked = true;
    for (const m of g.mods) grp.inputs.push({ input: chip(m.n, m.id), mod: m });
    groups.push(grp);
    panel.appendChild(list);
  });

  const actions = mk("div", "build-actions");
  const save = mk("button", "btn primary", "SAVE TO MY REQUEST");
  save.type = "button";
  const reset = mk("button", "btn", "CLEAR CHOICES");
  reset.type = "button";
  const msg = mk("span", "build-msg");
  actions.append(save, reset, msg);
  panel.appendChild(actions);

  const cb = rowNode.querySelector('input[type="checkbox"]');
  const inCart = () => cartLoad().find((x) => x.id === it.id);

  function setOpen(open) {
    panel.hidden = !open;
    wrap.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  function clearUi() {
    lvl.value = "MAX";
    groups.forEach((grp) => { grp.none.checked = true; });
  }
  function loadUi(entry) {
    lvl.value = (entry && entry.level) || "MAX";
    for (const grp of groups) {
      grp.none.checked = true;
      const chosen = ((entry && entry.mods) || []).find((p) => (p.piece || "") === (grp.g.piece || "") && p.slot === grp.g.slot);
      if (chosen) { const hit = grp.inputs.find((x) => x.mod.n === chosen.mod); if (hit) hit.input.checked = true; }
    }
  }
  function refresh() {
    const e = inCart();
    const custom = !!(e && ((e.mods && e.mods.length) || (e.level && e.level !== "MAX")));
    setBtn(custom);
    btn.classList.toggle("on", custom);
    note.hidden = !custom;
    if (custom) {
      const n = (e.mods || []).length;
      note.textContent = "Level " + (e.level || "MAX") + (n ? ", " + n + (n === 1 ? " mod" : " mods") + " chosen" : "");
    }
  }

  btn.addEventListener("click", () => { if (panel.hidden) loadUi(inCart()); setOpen(panel.hidden); msg.textContent = ""; });
  reset.addEventListener("click", () => {
    clearUi();
    if (inCart() && opts.onSelectToggle) opts.onSelectToggle({ id: it.id, name: it.name }, true);
    refresh();
    msg.className = "build-msg";
    msg.textContent = "Cleared.";
  });
  save.addEventListener("click", () => {
    const level = cleanLevel(lvl.value);
    if (level === null) { msg.className = "build-msg err"; msg.textContent = "Level must be MAX or a number from 1 to 50."; return; }
    const picks = [];
    for (const grp of groups) {
      const hit = grp.inputs.find((x) => x.input.checked);
      if (hit) picks.push({ piece: grp.g.piece || "", slot: grp.g.slot, mod: hit.mod.n });
    }
    const entry = { id: it.id, name: it.name };
    if (picks.length || level !== "MAX") { entry.level = level; if (picks.length) entry.mods = picks; }
    if (opts.onSelectToggle) opts.onSelectToggle(entry, true);
    if (cb) cb.checked = true;
    refresh();
    setOpen(false);
  });
  // Unchecking the item removes its line, customization included.
  if (cb) cb.addEventListener("change", () => { if (!cb.checked) clearUi(); refresh(); });

  refresh();
  return wrap;
}

/* What goes into a request for this row. Mods always carry their star tier and the
   kind of gear they are for, so "Agility" can never be mistaken for another star level. */
const MOD_TYPE_LABELS = { weapon: "weapon", armor: "armor", powerArmor: "power armor" };
function requestEntry(it, opts) {
  if (it.tier && opts.modType) {
    return {
      id: it.id + "@" + opts.modType,
      name: it.tier + "-star " + it.name + " (" + (MOD_TYPE_LABELS[opts.modType] || opts.modType) + " legendary mod)",
    };
  }
  return { id: it.id, name: it.name };
}

/* Leading cell of a public row: the select checkbox when the item is available,
   an X marker when it is not, so names always line up in one column. */
function buildGutter(it, opts) {
  const gutter = document.createElement("span");
  gutter.className = "item-gutter";
  if (opts.selectable && it.available) {
    const selCb = document.createElement("input");
    selCb.type = "checkbox";
    const pick = requestEntry(it, opts);
    selCb.checked = opts.selectedIds ? opts.selectedIds.has(pick.id) : false;
    selCb.setAttribute("aria-label", "Select " + pick.name);
    selCb.addEventListener("change", () => {
      if (opts.onSelectToggle) opts.onSelectToggle(pick, selCb.checked);
    });
    // Keep a click on the checkbox from also opening a mod tooltip
    gutter.addEventListener("click", e => e.stopPropagation());
    gutter.appendChild(selCb);
  } else if (!it.available) {
    const mark = document.createElement("span");
    mark.className = "off-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "\u2715";
    gutter.appendChild(mark);
  }
  return gutter;
}

/**
 * Render one flat item list (weapons / armor / apparel / serums) into a container.
 * opts: { editable, showUnavailable, filterText, onToggle, selectable, selectedIds, onSelectToggle }
 */
function renderItemGrid(container, items, opts) {
  container.innerHTML = "";
  const filterText = (opts.filterText || "").toLowerCase();
  const visible = items.filter(it => {
    if (!opts.editable && !opts.showUnavailable && !it.available) return false;
    if (filterText && !it.name.toLowerCase().includes(filterText)) return false;
    return true;
  });

  if (visible.length === 0) {
    const p = document.createElement("div");
    p.className = "empty-msg";
    p.textContent = opts.editable ? "No items match." : "// nothing currently listed in this category, check back soon";
    container.appendChild(p);
    return;
  }

  for (const it of visible) {
    container.appendChild(buildItemNode(it, opts));
  }
}

/**
 * Render one applicability section of the MODS catalog (weapon / armor / powerArmor)
 * as star-tier columns, filtering the shared master mod list by opts.modType.
 * opts: same as renderItemGrid, plus required opts.modType ("weapon"|"armor"|"powerArmor")
 */
function renderModSection(container, modsByTier, opts) {
  container.innerHTML = "";
  const filterText = (opts.filterText || "").toLowerCase();
  const cols = document.createElement("div");
  cols.className = "star-columns" + (!opts.editable && filterText ? " filtered" : "");

  ["1", "2", "3", "4"].forEach(star => {
    const items = (modsByTier[star] || []).filter(it => it.appliesTo.includes(opts.modType));
    const visible = items.filter(it => {
      if (!opts.editable && !opts.showUnavailable && !it.available) return false;
      if (filterText && !it.name.toLowerCase().includes(filterText)) return false;
      return true;
    });

    // While searching, a star level with no match is left out instead of showing "n/a".
    if (!opts.editable && filterText && visible.length === 0) return;
    const col = document.createElement("div");
    col.className = "star-col";
    const head = document.createElement("div");
    head.className = "star-col-head";
    head.innerHTML = `<span class="stars">${STAR_LABELS[star]}</span> ${star}-STAR`;
    col.appendChild(head);

    if (visible.length === 0) {
      const p = document.createElement("div");
      p.className = "empty-msg";
      p.textContent = opts.editable ? "No items." : "n/a";
      col.appendChild(p);
    } else {
      visible.forEach(it => col.appendChild(buildModNode(it, opts)));
    }
    cols.appendChild(col);
  });

  container.appendChild(cols);
}

/**
 * Render the admin's single master mod list for one star tier (no weapon/armor split,
 * so a shared mod is only ever checked once).
 */
function renderModAdminTier(container, tierList, opts) {
  container.innerHTML = "";
  const filterText = (opts.filterText || "").toLowerCase();
  const visible = tierList.filter(it => !filterText || it.name.toLowerCase().includes(filterText));
  if (visible.length === 0) {
    const p = document.createElement("div");
    p.className = "empty-msg";
    p.textContent = "No items match.";
    container.appendChild(p);
    return;
  }
  visible.forEach(it => container.appendChild(buildModNode(it, opts)));
}

const TYPE_LABEL = { weapon: "WEAPON", armor: "ARMOR", powerArmor: "POWER ARMOR" };

function buildModNode(it, opts) {
  if (opts.editable) {
    const row = document.createElement("div");
    row.className = "admin-item";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!it.available;
    cb.id = "chk-" + it.id;
    cb.addEventListener("change", () => {
      it.available = cb.checked;
      if (opts.onToggle) opts.onToggle();
    });

    const label = document.createElement("label");
    label.htmlFor = cb.id;
    label.textContent = it.name;

    const tags = document.createElement("span");
    tags.className = "applies-tags";
    tags.textContent = it.appliesTo.map(t => ({ weapon: "W", armor: "A", powerArmor: "PA" })[t]).join("/");

    const matInput = document.createElement("input");
    matInput.className = "item-material-input";
    matInput.placeholder = "material needed";
    matInput.value = it.material || "";
    matInput.addEventListener("input", () => { it.material = matInput.value; });

    row.appendChild(cb);
    row.appendChild(label);
    row.appendChild(tags);
    row.appendChild(matInput);
    return row;
  }

  const div = document.createElement("div");
  div.className = "item mod-item " + (it.available ? "available" : "unavailable");
  div.tabIndex = 0;

  div.appendChild(buildGutter(it, opts));

  const body = document.createElement("span");
  body.className = "item-body";
  const nameLine = document.createElement("span");
  nameLine.className = "item-name";
  nameLine.textContent = it.name;
  body.appendChild(nameLine);
  if (it.material) {
    const mat = document.createElement("span");
    mat.className = "item-material";
    mat.textContent = "\u21B3 " + it.material;
    body.appendChild(mat);
  }
  div.appendChild(body);

  attachModTooltip(div, it);
  return div;
}

/* Hover/focus/tap tooltip showing the mod's effect for every applicable item type. */
function attachModTooltip(el, mod) {
  let tip = null;
  function show() {
    hide();
    tip = document.createElement("div");
    tip.className = "mod-tooltip";
    const title = document.createElement("div");
    title.className = "mod-tooltip-title";
    title.textContent = mod.name + " Legendary Mod";
    tip.appendChild(title);
    mod.appliesTo.forEach(type => {
      const block = document.createElement("div");
      block.className = "mod-tooltip-block";
      const label = document.createElement("div");
      label.className = "mod-tooltip-type";
      label.textContent = "[" + TYPE_LABEL[type] + "]";
      const text = document.createElement("div");
      text.className = "mod-tooltip-text";
      text.textContent = (mod.effects && mod.effects[type]) || "n/a";
      block.appendChild(label);
      block.appendChild(text);
      tip.appendChild(block);
    });
    if (mod.notes) {
      const notes = document.createElement("div");
      notes.className = "mod-tooltip-notes";
      notes.textContent = mod.notes;
      tip.appendChild(notes);
    }
    document.body.appendChild(tip);
    const r = el.getBoundingClientRect();
    const top = window.scrollY + r.bottom + 6;
    let left = window.scrollX + r.left;
    tip.style.top = top + "px";
    tip.style.left = left + "px";
    const tr = tip.getBoundingClientRect();
    if (tr.right > window.innerWidth - 8) {
      left = Math.max(8, window.scrollX + window.innerWidth - tr.width - 8);
      tip.style.left = left + "px";
    }
  }
  function hide() {
    if (tip) { tip.remove(); tip = null; }
  }
  el.addEventListener("mouseenter", show);
  el.addEventListener("mouseleave", hide);
  el.addEventListener("focus", show);
  el.addEventListener("blur", hide);
  el.addEventListener("click", e => {
    if (tip) hide(); else show();
  });
}


