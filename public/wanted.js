// The wanted board: plans and items the owner is still looking for. A visitor who has one presses
// tick, and it is added to their request as something they are offering.
const BOOT_LINES = ["VAULT STOCKROOM TERMLINK PROTOCOL", "OPENING WANTED BOARD..."];

let COLLAPSED = new Set(); // groups the visitor folded away, this visit only
let STATE = { site: null, sections: [], items: [], filterText: "" };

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
  document.getElementById("tagline").textContent = c.tagline || "";
  document.getElementById("note").textContent = c.note || "";
  document.getElementById("masthead").style.display = "";
  document.getElementById("navRow").style.display = "";
}

function updateCartBar() {
  const n = offersLoad().length;
  document.getElementById("cartBar").classList.toggle("visible", n > 0);
  document.getElementById("cartCount").textContent = n + (n === 1 ? " ITEM OFFERED" : " ITEMS OFFERED");
}

function make(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

// Sub-groups inside a section, the same ones the catalog uses.
function subgroups(sec, list) {
  const keyed = (groups, pick, known) => groups
    .map(g => ({ label: g.label, list: list.filter(it => (known.has(pick(it)) ? pick(it) : "other") === g.key) }))
    .filter(g => g.list.length);
  if (sec.id === "weapons") return WEAPON_CATEGORIES.map(c => ({ label: c.label, list: list.filter(it => (it.categories || []).includes(c.key)) })).filter(g => g.list.length);
  if (sec.kind === "plan") return keyed(PLAN_GROUPS, it => (it.categories || [])[0], new Set(PLAN_GROUPS.map(g => g.key)));
  if (sec.kind === "stock") return keyed(STOCK_GROUPS, it => (it.categories || [])[0], new Set(STOCK_GROUPS.map(g => g.key)));
  if (sec.kind === "loot") return keyed(LOOT_GROUPS, it => (it.categories || ["outfit"])[0], new Set(LOOT_GROUPS.map(g => g.key)));
  return [{ label: "", list }];
}

function groupsFor(items) {
  const groups = [];
  for (const sec of STATE.sections) {
    const list = items.filter(it => it.section === sec.id);
    if (list.length) groups.push({ key: "s-" + sec.id, label: sec.title.toUpperCase(), list, sec });
  }
  return groups;
}

// One row, built like a catalog row: a tick on the left, the name, and the amount wanted.
function wantRow(it, offered) {
  const div = make("label", "item available");
  const gutter = make("span", "item-gutter");
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = offered.has(it.id);
  cb.setAttribute("aria-label", "I can offer " + it.name);
  cb.addEventListener("change", () => {
    if (cb.checked) { offerAdd(it); offered.add(it.id); } else { offerRemove(it.id); offered.delete(it.id); }
    updateCartBar();
  });
  gutter.append(cb);
  const body = make("span", "item-body");
  const name = make("span", "item-name", it.name);
  if (it.stock && it.want > 1) name.append(make("span", "item-qty", " x" + it.want.toLocaleString("en-US")));
  body.append(name);
  div.append(gutter, body);
  return div;
}

function render() {
  const root = document.getElementById("wantedMain");
  root.textContent = "";
  const q = STATE.filterText.trim().toLowerCase();
  const items = STATE.items.filter(it => it.want && (!q || it.name.toLowerCase().includes(q)));
  const offered = new Set(offersLoad().map(o => o.id));
  const note = make("p", "note", STATE.site.wantNote || "These are the plans and items I am still looking for. Have one? Tick it, and it is added to your request as something you are offering. Then review and send the request.");
  root.append(note);
  const groups = groupsFor(items);
  if (!groups.length) {
    root.append(make("p", "note", q ? "// nothing on the board matches \"" + STATE.filterText.trim() + "\"" : "// nothing wanted right now, check back later"));
    renderJump(groups);
    return;
  }
  let idx = 0;
  for (const g of groups) {
    const sec = document.createElement("details");
    sec.className = "section";
    sec.id = "grp-" + g.key;
    sec.dataset.sec = g.key;
    sec.dataset.title = g.label;
    // Long lists start folded; a search opens whatever matches.
    const stays = COLLAPSED.has("open:" + g.key);
    sec.open = !!q || stays || (!g.sec.kind || g.sec.kind !== "plan") && !COLLAPSED.has(g.key);
    const head = document.createElement("summary");
    head.className = "section-head";
    const chev = make("span", "chev"); chev.setAttribute("aria-hidden", "true");
    head.append(chev, make("span", "idx", String(++idx).padStart(2, "0")), make("span", "section-title", g.label),
      make("span", "section-count", q ? g.list.length + (g.list.length === 1 ? " MATCH" : " MATCHES") : g.list.length + " WANTED"));
    head.addEventListener("click", e => {
      e.preventDefault();
      sec.open = !sec.open;
      if (sec.open) { COLLAPSED.delete(g.key); COLLAPSED.add("open:" + g.key); } else { COLLAPSED.add(g.key); COLLAPSED.delete("open:" + g.key); }
      syncFoldAll();
    });
    const body = make("div", "section-body");
    for (const sub of subgroups(g.sec, g.list)) {
      const grid = make("div", "item-grid");
      for (const it of sub.list) grid.append(wantRow(it, offered));
      if (!sub.label) { body.append(grid); continue; }
      // Each sub-section folds on its own. Plan sub-sections start folded so a long list stays short.
      const key = "sub:" + g.key + ":" + sub.label;
      const det = document.createElement("details");
      det.className = "subsection";
      det.dataset.sub = key;
      det.dataset.label = sub.label;
      det.id = "sub-" + g.key + "-" + sub.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const startsOpen = g.sec.kind !== "plan";
      det.open = !!q || COLLAPSED.has("open:" + key) || (startsOpen && !COLLAPSED.has(key));
      const sh = document.createElement("summary");
      sh.className = "subhead sub-head";
      const sc = make("span", "chev"); sc.setAttribute("aria-hidden", "true");
      sh.append(sc, make("span", "sub-title", q ? sub.label : sub.label + " (" + sub.list.length + ")"));
      sh.addEventListener("click", e => {
        e.preventDefault();
        det.open = !det.open;
        if (det.open) { COLLAPSED.delete(key); COLLAPSED.add("open:" + key); } else { COLLAPSED.add(key); COLLAPSED.delete("open:" + key); }
        syncFoldAll();
      });
      det.append(sh, grid);
      body.append(det);
    }
    sec.append(head, body);
    root.append(sec);
  }
  renderJump(groups);
}

function syncFoldAll() {
  const btn = document.getElementById("foldAllBtn");
  if (!btn) return;
  const all = [...document.querySelectorAll("#wantedMain details")];
  const allOpen = all.every(d => d.open);
  btn.textContent = allOpen ? "COLLAPSE ALL" : "EXPAND ALL";
  btn.dataset.mode = allOpen ? "collapse" : "expand";
}

function jumpTo(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const mark = d => { const k = d.dataset.sec || d.dataset.sub; if (!d.open) { d.open = true; COLLAPSED.delete(k); COLLAPSED.add("open:" + k); } };
  // A sub-section opens its section first.
  const parent = el.parentElement && el.parentElement.closest("details");
  if (parent) mark(parent);
  mark(el);
  syncFoldAll();
  const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  el.firstChild.focus({ preventScroll: true });
}

function renderJump(groups) {
  const bar = document.getElementById("jumpBar");
  bar.textContent = "";
  // Jump to a section; with only one section, jump to its sub-sections instead.
  let targets = groups.map(g => ({ id: "grp-" + g.key, label: g.label }));
  if (targets.length < 2) targets = [...document.querySelectorAll("#wantedMain details.subsection")].map(d => ({ id: d.id, label: d.dataset.label }));
  const folds = document.querySelectorAll("#wantedMain details").length > 0;
  bar.hidden = !folds;
  if (bar.hidden) return;
  const nav = make("nav", "jump-pills");
  nav.setAttribute("aria-label", "Jump to a group");
  const select = make("select", "jump-select");
  select.setAttribute("aria-label", "Jump to a group");
  const first = make("option", null, "JUMP TO GROUP...");
  first.value = "";
  select.append(first);
  for (const g of targets.length < 2 ? [] : targets) {
    const b = make("button", "jump-pill", g.label);
    b.type = "button";
    b.addEventListener("click", () => jumpTo(g.id));
    nav.append(b);
    const o = make("option", null, g.label);
    o.value = g.id;
    select.append(o);
  }
  select.addEventListener("change", () => { if (select.value) jumpTo(select.value); select.value = ""; });
  const fold = make("button", "jump-all");
  fold.type = "button"; fold.id = "foldAllBtn";
  fold.addEventListener("click", () => {
    const collapse = fold.dataset.mode === "collapse";
    document.querySelectorAll("#wantedMain details").forEach(d => {
      d.open = !collapse;
      const k = d.dataset.sec || d.dataset.sub;
      if (d.open) { COLLAPSED.delete(k); COLLAPSED.add("open:" + k); } else { COLLAPSED.add(k); COLLAPSED.delete("open:" + k); }
    });
    syncFoldAll();
  });
  bar.append(nav, ...(targets.length < 2 ? [] : [select]), fold);
  syncFoldAll();
  keepOffset();
}

function keepOffset() {
  const c = document.getElementById("controls");
  const stuck = getComputedStyle(c).position === "sticky";
  document.documentElement.style.setProperty("--sticky-h", (stuck ? c.offsetHeight + 16 : 12) + "px");
}
window.addEventListener("resize", () => keepOffset());

(function init() {
  typeBoot(async () => {
    try {
      const data = await vsLoad(true);
      STATE.site = data.site || {};
      STATE.sections = data.sections || [];
      STATE.items = data.items || [];
      renderHeader(STATE.site);
      if (window.applyStoreState && window.applyStoreState(STATE.site, ["controls", "wantedMain", "cartBar"])) return;
      if (STATE.site.wanted && STATE.site.wanted.enabled === false) {
        document.getElementById("wantedMain").style.display = "";
        document.getElementById("wantedMain").append(make("p", "note", "// the wanted board is switched off right now"));
        return;
      }
      if (window.showNoticeIfNeeded) window.showNoticeIfNeeded(STATE.site);
      document.getElementById("controls").style.display = "";
      document.getElementById("wantedMain").style.display = "";
      render();
      updateCartBar();
      document.getElementById("search").addEventListener("input", e => { STATE.filterText = e.target.value; render(); });
      document.getElementById("cartClearBtn").addEventListener("click", () => { offersClear(); updateCartBar(); render(); });
      document.getElementById("cartReviewBtn").addEventListener("click", () => { window.location.href = "request.html"; });
    } catch (err) {
      const bootEl = document.getElementById("boot");
      bootEl.classList.add("show-error");
      bootEl.textContent += "\n\n!! ERROR LOADING DATA: " + err.message;
    }
  });
})();
