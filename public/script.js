const BOOT_LINES = [
  "VAULT STOCKROOM TERMLINK PROTOCOL",
  "INITIALIZING VENDOR DATABASE...",
  "LOADING CATALOG... OK",
  "CONNECTION ESTABLISHED",
];

// Sections the visitor has folded away. Remembered in this browser only.
let COLLAPSED = new Set();
try { COLLAPSED = new Set(JSON.parse(localStorage.getItem("vs_collapsed") || "[]")); } catch { /* storage unavailable */ }
function saveCollapsed() { try { localStorage.setItem("vs_collapsed", JSON.stringify([...COLLAPSED])); } catch { /* ignore */ } }

let STATE = { site: null, sections: [], items: [], filterText: "", showUnavailable: false };

function typeBoot(cb) {
  if (window.VS_THEME && window.VS_THEME.family() !== "terminal") { cb(); return; }
  const el = document.getElementById("boot");
  let out = "", li = 0;
  (function nextLine() {
    if (li >= BOOT_LINES.length) {
      out += "\n> READY_";
      el.innerHTML = out.replace(/(READY_)/, '<span class="ready">$1</span>');
      setTimeout(cb, 250);
      return;
    }
    out += (li > 0 ? "\n" : "") + BOOT_LINES[li];
    el.textContent = out;
    li++;
    setTimeout(nextLine, 90);
  })();
}

async function loadData() {
  const data = await vsLoad(true);
  STATE.site = data.site || {};
  STATE.sections = data.sections || [];
  STATE.items = data.items || [];
}

function renderHeader() {
  const c = STATE.site;
  document.getElementById("campName").textContent = c.campName || "CAMP NAME";
  document.getElementById("ign").textContent = c.inGameName || "-";
  document.getElementById("discord").textContent = c.discord || "-";
  document.getElementById("server").textContent = c.server || "-";
  document.getElementById("tagline").textContent = c.tagline || "";
  document.getElementById("note").textContent = c.note || "";
  document.getElementById("masthead").style.display = "";
  document.getElementById("navRow").style.display = "";
  document.getElementById("controls").style.display = "";
  document.getElementById("lastUpdated").textContent = "LOADED " + new Date().toLocaleString();
  const banner = document.getElementById("tradeBanner");
  if (c.trade) {
    if (c.trade.acceptingCaps === false) {
      banner.textContent = c.trade.note || "Not accepting caps right now, materials, items, or other trades only.";
      banner.className = "trade-banner";
      banner.style.display = "";
    } else if (c.trade.note) {
      banner.textContent = c.trade.note;
      banner.className = "trade-banner accepting";
      banner.style.display = "";
    }
  }
}

function updateCartBar() {
  const list = cartLoad();
  const bar = document.getElementById("cartBar");
  bar.classList.toggle("visible", list.length > 0);
  document.getElementById("cartCount").textContent = list.length + (list.length === 1 ? " ITEM SELECTED" : " ITEMS SELECTED");
}

function onSelectToggle(item, checked) {
  if (checked) {
    // Entries from the customize panel carry only an id and name, so the asking price is looked up here.
    const full = STATE.items.find(x => x.id === item.id);
    let entry = full && full.price && !item.price ? { ...item, price: full.price } : item;
    // Resources and ammo are asked for by the amount, up to what is in stock.
    if (full && full.stock) entry = { ...entry, max: full.qtyHave || 1 };
    cartAdd(entry);
  } else cartRemove(item.id);
  updateCartBar();
}

function sectionHead(idx, title, avail, total, label, sec) {
  const head = document.createElement("summary");
  head.className = "section-head";
  const chev = document.createElement("span"); chev.className = "chev"; chev.setAttribute("aria-hidden", "true");
  const i = document.createElement("span"); i.className = "idx"; i.textContent = String(idx).padStart(2, "0");
  const t = document.createElement("span"); t.className = "section-title"; t.textContent = title.toUpperCase();
  const ico = document.createElement("span"); ico.className = "sec-ico"; ico.setAttribute("aria-hidden", "true");
  if (sec && window.vsSectionIcon) ico.appendChild(window.vsSectionIcon(sec, 22));
  const c = document.createElement("span"); c.className = "section-count"; c.textContent = label || (avail + " / " + total + " AVAILABLE");
  head.append(chev, i, ico, t, c);
  return head;
}

function subhead(text) {
  const d = document.createElement("div");
  d.className = "subhead";
  d.textContent = text;
  return d;
}

function renderCatalog() {
  const root = document.getElementById("catalog");
  root.innerHTML = "";
  const opts = {
    editable: false,
    showUnavailable: STATE.showUnavailable,
    filterText: STATE.filterText,
    selectable: true,
    selectedIds: cartIds(),
    onSelectToggle,
  };
  const show = STATE.showUnavailable;
  const q = STATE.filterText.trim().toLowerCase();
  const searching = !!q; // while searching, only sections and groups with a match are shown
  const isShown = it => (show || it.available) && (!q || it.name.toLowerCase().includes(q));
  const matchCount = items => items.filter(isShown).length;
  const tag = (avail, total, matches) => searching ? `${matches} ${matches === 1 ? "MATCH" : "MATCHES"}` : `${avail} / ${total} AVAILABLE`;
  let idx = 0;

  for (const sec of STATE.sections) {
    // Plans the owner has to trade are listed here. Plans the owner still needs are on the Wanted Board page.
    const sparse = sec.kind === "plan" || sec.kind === "stock";
    const list = STATE.items.filter(it => it.section === sec.id && (!sparse || it.available));
    if (sparse && !list.length) continue;
    const avail = countAvailable(list);
    if (avail === 0 && !show) continue;
    if (searching && matchCount(list) === 0) continue;
    const section = document.createElement("details");
    section.className = "section";
    section.id = "sec-" + sec.id;
    section.dataset.sec = sec.id;
    section.dataset.title = sec.title;
    section.dataset.kind = sec.kind || "";
    section.open = searching || !COLLAPSED.has(sec.id);

    if (sec.id === "mods") {
      const byTier = { "1": [], "2": [], "3": [], "4": [] };
      for (const it of list) if (byTier[it.tier]) byTier[it.tier].push({ ...it, appliesTo: it.appliesTo || [] });
      section.appendChild(sectionHead(++idx, sec.title, avail, list.length, tag(avail, list.length, matchCount(list)), sec));
      if (STATE.site.modsNote) {
        const p = document.createElement("p");
        p.className = "note";
        p.textContent = STATE.site.modsNote;
        section.appendChild(p);
      }
      for (const mt of [
        { type: "weapon", label: "LEGENDARY WEAPON MODS" },
        { type: "armor", label: "LEGENDARY ARMOR MODS" },
        { type: "powerArmor", label: "LEGENDARY POWER ARMOR MODS" },
      ]) {
        const counts = modCountForType(byTier, mt.type);
        if (counts.total === 0 || (counts.available === 0 && !show)) continue;
        const typed = list.filter(it => (it.appliesTo || []).includes(mt.type));
        if (searching && matchCount(typed) === 0) continue;
        section.appendChild(subhead(searching ? mt.label : `${mt.label} (${counts.available}/${counts.total})`));
        const div = document.createElement("div");
        div.className = "mod-group";
        section.appendChild(div);
        renderModSection(div, byTier, { ...opts, modType: mt.type });
      }
    } else if (sec.id === "weapons") {
      section.appendChild(sectionHead(++idx, sec.title, avail, list.length, tag(avail, list.length, matchCount(list)), sec));
      for (const cat of WEAPON_CATEGORIES) {
        const counts = categoryCount(list, cat.key);
        if (counts.total === 0 || (counts.available === 0 && !show)) continue;
        const inCat = list.filter(it => (it.categories || []).includes(cat.key));
        if (searching && matchCount(inCat) === 0) continue;
        section.appendChild(subhead(searching ? cat.label : `${cat.label} (${counts.available}/${counts.total})`));
        const grid = document.createElement("div");
        grid.className = "item-grid";
        section.appendChild(grid);
        renderItemGrid(grid, list.filter(it => (it.categories || []).includes(cat.key)), opts);
      }
    } else if (sec.kind === "plan") {
      section.appendChild(sectionHead(++idx, sec.title, avail, list.length, tag(avail, list.length, matchCount(list)), sec));
      if (STATE.site.planNote) {
        const p = document.createElement("p");
        p.className = "note";
        p.textContent = STATE.site.planNote;
        section.appendChild(p);
      }
      const known = new Set(PLAN_GROUPS.map(g => g.key));
      for (const grp of PLAN_GROUPS) {
        const part = list.filter(it => (known.has((it.categories || [])[0]) ? it.categories[0] : "other") === grp.key);
        const counts = { total: part.length, available: countAvailable(part) };
        if (counts.total === 0 || (counts.available === 0 && !show)) continue;
        if (searching && matchCount(part) === 0) continue;
        section.appendChild(subhead(searching ? grp.label : `${grp.label} (${counts.available}/${counts.total})`));
        const grid = document.createElement("div");
        grid.className = "item-grid";
        section.appendChild(grid);
        renderItemGrid(grid, part, opts);
      }
    } else if (sec.kind === "stock") {
      section.appendChild(sectionHead(++idx, sec.title, avail, list.length, tag(avail, list.length, matchCount(list)), sec));
      const known = new Set(STOCK_GROUPS.map(g => g.key));
      for (const grp of STOCK_GROUPS) {
        const part = list.filter(it => (known.has((it.categories || [])[0]) ? it.categories[0] : "other") === grp.key);
        const counts = { total: part.length, available: countAvailable(part) };
        if (counts.total === 0 || (counts.available === 0 && !show)) continue;
        if (searching && matchCount(part) === 0) continue;
        section.appendChild(subhead(searching ? grp.label : `${grp.label} (${counts.available}/${counts.total})`));
        const grid = document.createElement("div");
        grid.className = "item-grid";
        section.appendChild(grid);
        renderItemGrid(grid, part, opts);
      }
    } else if (sec.kind === "loot") {
      section.appendChild(sectionHead(++idx, sec.title, avail, list.length, tag(avail, list.length, matchCount(list)), sec));
      if (STATE.site.lootNote) {
        const p = document.createElement("p");
        p.className = "note";
        p.textContent = STATE.site.lootNote;
        section.appendChild(p);
      }
      for (const grp of LOOT_GROUPS) {
        const part = list.filter(it => (it.categories || ["outfit"])[0] === grp.key);
        const counts = { total: part.length, available: countAvailable(part) };
        if (counts.total === 0 || (counts.available === 0 && !show)) continue;
        if (searching && matchCount(part) === 0) continue;
        section.appendChild(subhead(searching ? grp.label : `${grp.label} (${counts.available}/${counts.total})`));
        const grid = document.createElement("div");
        grid.className = "item-grid";
        section.appendChild(grid);
        renderItemGrid(grid, part, opts);
      }
    } else {
      section.appendChild(sectionHead(++idx, sec.title, avail, list.length, tag(avail, list.length, matchCount(list)), sec));
      const grid = document.createElement("div");
      grid.className = "item-grid";
      section.appendChild(grid);
      renderItemGrid(grid, list, opts);
    }
    // Everything under the heading folds away with it.
    const body = document.createElement("div");
    body.className = "section-body";
    while (section.children.length > 1) body.appendChild(section.children[1]);
    section.appendChild(body);
    section.firstChild.addEventListener("click", e => {
      e.preventDefault();
      setSectionOpen(section, !section.open);
      syncFoldAll();
    });
    root.appendChild(section);
  }

  renderJump();

  if (!root.children.length) {
    const p = document.createElement("p");
    p.className = "note";
    p.textContent = searching
      ? "// nothing matches \"" + STATE.filterText.trim() + "\""
      : show
      ? "// nothing in the catalog yet"
      : "// nothing currently marked available, toggle SHOW OUT-OF-STOCK to see the full catalog";
    root.appendChild(p);
  }
}

function setSectionOpen(section, open) {
  section.open = open;
  if (open) COLLAPSED.delete(section.dataset.sec); else COLLAPSED.add(section.dataset.sec);
  saveCollapsed();
}

function shownSections() { return [...document.querySelectorAll("#catalog > details.section")]; }

function syncFoldAll() {
  const btn = document.getElementById("foldAllBtn");
  if (!btn) return;
  const all = shownSections();
  const allOpen = all.every(d => d.open);
  btn.textContent = allOpen ? "COLLAPSE ALL" : "EXPAND ALL";
  btn.dataset.mode = allOpen ? "collapse" : "expand";
}

function jumpTo(id) {
  const section = document.getElementById("sec-" + id);
  if (!section) return;
  if (!section.open) setSectionOpen(section, true);
  syncFoldAll();
  const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  section.firstChild.focus({ preventScroll: true });
}

// Section shortcuts: buttons on wide screens, a dropdown on phones, plus one collapse/expand button.
function renderJump() {
  const bar = document.getElementById("jumpBar");
  if (!bar) return;
  const list = shownSections();
  bar.textContent = "";
  bar.hidden = list.length < 2;
  if (bar.hidden) return;

  const nav = document.createElement("nav");
  nav.className = "jump-pills";
  nav.setAttribute("aria-label", "Jump to a section");
  const select = document.createElement("select");
  select.className = "jump-select";
  select.setAttribute("aria-label", "Jump to a section");
  const first = document.createElement("option");
  first.value = ""; first.textContent = "JUMP TO SECTION...";
  select.appendChild(first);
  for (const d of list) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "jump-pill";
    if (window.vsSectionIcon) b.appendChild(window.vsSectionIcon({ id: d.dataset.sec, kind: d.dataset.kind }, 14));
    b.appendChild(document.createTextNode(d.dataset.title.toUpperCase()));
    b.addEventListener("click", () => jumpTo(d.dataset.sec));
    nav.appendChild(b);
    const o = document.createElement("option");
    o.value = d.dataset.sec; o.textContent = d.dataset.title.toUpperCase();
    select.appendChild(o);
  }
  select.addEventListener("change", () => { if (select.value) jumpTo(select.value); select.value = ""; });

  const fold = document.createElement("button");
  fold.type = "button"; fold.id = "foldAllBtn"; fold.className = "jump-all";
  fold.addEventListener("click", () => {
    const collapse = fold.dataset.mode === "collapse";
    shownSections().forEach(d => setSectionOpen(d, !collapse));
    syncFoldAll();
  });
  bar.append(nav, select, fold);
  syncFoldAll();
  keepOffset();
}

// Keeps a section heading from hiding under the sticky search bar after a jump.
function keepOffset() {
  const c = document.getElementById("controls");
  if (!c) return;
  const stuck = getComputedStyle(c).position === "sticky";
  document.documentElement.style.setProperty("--sticky-h", (stuck ? c.offsetHeight + 16 : 12) + "px");
}
window.addEventListener("resize", () => keepOffset());

function attachControls() {
  document.getElementById("search").addEventListener("input", e => { STATE.filterText = e.target.value; renderCatalog(); });
  document.getElementById("showUnavailable").addEventListener("change", e => {
    STATE.showUnavailable = e.target.checked;
    document.getElementById("toggleLabel").classList.toggle("active", e.target.checked);
    renderCatalog();
  });
  document.getElementById("cartClearBtn").addEventListener("click", () => { cartClear(); updateCartBar(); renderCatalog(); });
  document.getElementById("cartReviewBtn").addEventListener("click", () => { window.location.href = "request.html"; });
}

(function init() {
  typeBoot(async () => {
    try {
      await loadData();
      renderHeader();
      if (window.applyStoreState && window.applyStoreState(STATE.site, ["controls", "catalog", "cartBar"])) return;
      if (window.showNoticeIfNeeded) window.showNoticeIfNeeded(STATE.site);
      renderCatalog();
      attachControls();
      updateCartBar();
    } catch (err) {
      const bootEl = document.getElementById("boot");
      bootEl.classList.add("show-error");
      bootEl.textContent += "\n\n!! ERROR LOADING DATA: " + err.message;
      console.error(err);
    }
  });
})();
