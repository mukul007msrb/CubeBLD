import { Store } from "./storage.js";
import { TN } from "./scramble.js";

window.TN = TN;

const $ = (i) => document.getElementById(i);
const F = { t: $("t"), b: $("b") };
const W = (k) => F[k].contentWindow;
const API = (k) => W(k) && W(k).CubeAPI;

const NAV = [
  ["Timer", "t", 0],
  ["Solves", "t", 1],
  ["Stats", "t", 2],
  ["Solver", "b", "s"],
  ["Guide", "b", "d"],
  ["Settings"],
];
const ICON = {
  Timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  Solves: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  Stats: '<path d="M5 20v-8M12 20V4M19 20v-11"/>',
  Solver: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  Guide: '<path d="M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v14"/>',
  Settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
};

const GRP = [3, 2, 1].map((n) => {
  const g = document.createElement("div");
  g.className = "grp";
  g.style.flex = n + " 1 0";
  $("bar").append(g);
  return g;
});

let ready = false;
let set = "t";
let launch = "t";
try { launch = Store.get("cube-app-startup") === "b" ? "b" : "t"; } catch {}
let page = launch === "b" ? 3 : 0;

const btn = NAV.map(([n], i) => {
  const e = document.createElement("button");
  e.type = "button";
  e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg><span>${n}</span>`;
  e.addEventListener("click", () => {
    if (i === 5 && page !== 5) set = page < 3 ? "t" : "b";
    go(i);
  });
  GRP[i < 3 ? 0 : i < 5 ? 1 : 2].append(e);
  return e;
});

let popping = false;
function note(i, memos) {
  const s = { i, set, memos: !!memos };
  const c = history.state;
  try {
    if (!c || c.i === undefined) history.replaceState(s, "");
    else if (!popping && (c.i !== s.i || c.memos !== s.memos || (i === 5 && c.set !== s.set))) history.pushState(s, "");
  } catch {}
}

window.addEventListener("popstate", (e) => {
  const s = e.state;
  if (!s) return;
  if (ready && ["t", "b"].some((k) => !F[k].hidden && API(k) && API(k).back())) {
    history.pushState({ i: page, set, memos: false }, "");
    return;
  }
  popping = true;
  set = s.set;
  go(s.i);
  if (s.memos && ready && API("b")) API("b").showView("a");
  setTimeout(() => { popping = false; }, 60);
});

function paint(i, memos) {
  page = i;
  note(i, memos);
  const k = i === 5 ? set : NAV[i][1];
  for (const n in F) F[n].hidden = k === "startup" || n !== k;
  $("startup").hidden = k !== "startup";
  btn.forEach((e, j) => {
    const on = i === j;
    e.setAttribute("aria-pressed", String(on));
    e.setAttribute("aria-current", on ? "page" : "false");
  });
  $("sub").hidden = $("setHead").hidden = i !== 5;
  for (const e of $("sub").children) e.setAttribute("aria-pressed", String(e.dataset.s === set));
  if (k === "startup") {
    document.querySelectorAll('input[name="startupPage"]').forEach((r) => { r.checked = r.value === launch; });
  }
}

function go(i) {
  const k = i === 5 ? set : NAV[i][1];
  const v = i === 5 ? (k === "t" ? 3 : "g") : NAV[i][2];
  paint(i);
  if (ready && k !== "startup" && API(k)) {
    k === "t" ? API(k).showTab(v) : API(k).showView(v);
    F[k].focus();
  }
}

for (const e of $("sub").children) {
  e.addEventListener("click", () => { set = e.dataset.s; go(5); });
}
document.querySelectorAll('input[name="startupPage"]').forEach((r) => {
  r.addEventListener("change", () => {
    launch = r.value;
    try {
      Store.set("cube-app-startup", launch);
      $("startupSaved").textContent = "Saved. " + (launch === "t" ? "Timer" : "BLD Solver") + " will open next time.";
    } catch {
      $("startupSaved").textContent = "Could not save this choice in browser storage.";
    }
  });
});

function follow(k) {
  const d = W(k).document;
  let i, memos = false;
  if (k === "t") {
    const n = [...d.querySelectorAll("nav [role=tab]")].findIndex((e) => e.getAttribute("aria-selected") === "true");
    i = n === 3 ? 5 : n;
  } else {
    const v = ["s", "a", "d", "g"].find((x) => !d.getElementById(x).hidden);
    i = v === "g" ? 5 : v === "d" ? 4 : 3;
    memos = v === "a";
  }
  if (F[k].hidden) return;
  if (i === 5) set = k;
  paint(i, memos);
}

function theme(from) {
  const de = W(from).document.documentElement;
  const th = de.dataset.theme;
  const ac = de.dataset.accent || "mint";
  const o = from === "t" ? "b" : "t";
  document.documentElement.dataset.theme = th;
  document.documentElement.dataset.accent = ac;
  const mc = document.querySelector("meta[name=theme-color]");
  if (mc) mc.content = th === "light" ? "#f5f5f2" : th === "oled" ? "#000000" : "#07070a";
  if (W(o).document.documentElement.dataset.theme !== th && API(o)) API(o).setTheme(th);
  if (W(o).document.documentElement.dataset.accent !== ac && API(o) && API(o).setAccent) API(o).setAccent(ac);
}

window.send = (from) => {
  const s = API(from) && API(from).getScramble();
  if (!s) return;
  if (from === "t") { go(3); API("b").solveScramble(s); }
  else { go(0); API("t").setScramble(s); }
};
window.replayInSolver = (s, log, style, meta) => {
  if (!s && !(meta && meta.startState)) return;
  go(3);
  API("b").replaySolve(s || "", log, style, meta);
};
window.returnToSolves = () => go(1);
window.openDrillWeak = (targets) => { go(4); API("b").openFocusDrill(targets); };
window.getSmartCubeStatus = () => (API("t") && API("t").getSmartCube ? API("t").getSmartCube().getStatus() : { connected: false });
window.connectMockSmartCube = () => (API("t") && API("t").getSmartCube ? API("t").getSmartCube().connectMock() : null);

function addSendBtn(k, sel, text) {
  const d = W(k).document;
  if (d.getElementById("solveBtn")) return;
  const e = d.createElement("button");
  e.type = "button";
  e.id = "solveBtn";
  e.title = text;
  e.setAttribute("aria-label", text);
  e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg>';
  e.addEventListener("click", () => window.send(k));
  const host = d.querySelector(sel);
  if (host) host.append(e);
}

function waitForFrame(k) {
  return new Promise((resolve) => {
    const check = () => {
      try {
        if (API(k)) { resolve(); return true; }
      } catch {}
      return false;
    };
    if (check()) return;
    F[k].addEventListener("load", () => {
      if (check()) return;
      try { W(k).addEventListener("cubeapi-ready", () => check(), { once: true }); } catch {}
      const iv = setInterval(() => { if (check()) clearInterval(iv); }, 30);
    });
    const iv0 = setInterval(() => { if (check()) clearInterval(iv0); }, 40);
  });
}

Promise.all([waitForFrame("t"), waitForFrame("b")]).then(() => {
  ready = true;
  addSendBtn("t", ".qs", "Solve");
  const thEl = W("b").document.querySelector("#th");
  if (thEl && thEl.closest(".st-f")) thEl.closest(".st-f").style.display = "none";
  for (const n in F) {
    const d = W(n).document;
    new MutationObserver(() => theme(n)).observe(d.documentElement, { attributeFilter: ["data-theme", "data-accent"] });
    if (n === "t") {
      const nv = d.querySelector("nav");
      if (nv) new MutationObserver(() => follow("t")).observe(nv, { subtree: true, attributeFilter: ["aria-selected"] });
    } else {
      const mo = new MutationObserver(() => follow("b"));
      ["s", "a", "d", "g"].forEach((id) => {
        const el = d.getElementById(id);
        if (el) mo.observe(el, { attributeFilter: ["hidden"] });
      });
    }
    const p = d.getElementById("svp");
    const st = d.createElement("style");
    st.textContent = ".st-top{display:none!important}";
    d.head.append(st);
    if (p) new MutationObserver(() => { $("setPill").textContent = p.textContent; }).observe(p, { childList: true, characterData: true, subtree: true });
  }
  theme("t");
  const body = W("t").document.body;
  new MutationObserver(() => { $("bar").hidden = body.classList.contains("run") || body.classList.contains("hold"); }).observe(body, { attributeFilter: ["class"] });
  if (API("t") && API("t").getSmartCube) {
    const sc = API("t").getSmartCube();
    sc.onMove((ev) => { try { API("b").onSmartMove && API("b").onSmartMove(ev); } catch {} });
    sc.onStatus((st) => { try { API("b").onSmartStatus && API("b").onSmartStatus(st); } catch {} });
    try { API("b").onSmartStatus && API("b").onSmartStatus(sc.getStatus()); } catch {}
  }
  go(page);
});

paint(page);

/* Service Worker registration & update banner */
let pwaReg = null;
let pwaReloading = false;
window.showPwaUpdate = () => { const u = $("pwaUpd"); if (u) u.hidden = false; };
$("pwaReload").addEventListener("click", () => {
  pwaReloading = true;
  if (pwaReg && pwaReg.waiting) {
    pwaReg.waiting.postMessage({ type: "SKIP_WAITING" });
    setTimeout(() => location.reload(), 1500);
  } else {
    location.reload();
  }
});
$("pwaClose").addEventListener("click", () => { $("pwaUpd").hidden = true; });
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    pwaReg = reg;
    if (reg.waiting) window.showPwaUpdate();
    reg.addEventListener("updatefound", () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener("statechange", () => {
        if (nw.state === "installed" && navigator.serviceWorker.controller) window.showPwaUpdate();
      });
    });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (pwaReloading) location.reload();
  });
}
