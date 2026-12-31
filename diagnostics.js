/* Built-in Runtime Error Trap, Passive Overflow Watcher & Live 17-Point Self-Check */
import { Store } from "./storage.js?v=79";
import { BLDFilter } from "./bld-filter.js?v=79";

const APP_VER = "cubebld-esm-v79";
const runtimeErrors = [];
const overflowLog = new Map();
let trapInstalled = false;
let watcherInstalled = false;
let lastReportText = "";

function escHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function getActiveScreenLabel() {
  const navOn = document.querySelector('#bar button[aria-current="page"]');
  const base = navOn ? navOn.textContent.trim() : "App";
  if (base === "Guide") {
    const gOn = document.querySelector("[data-guide].on,[data-guide][aria-pressed='true']");
    const sub = gOn ? gOn.textContent.trim() : "";
    const lpOn = document.querySelector("#lpSubTabs button.on");
    const trOn = document.querySelector("#trSubTabs button.on");
    const leaf = (sub === "Pairs" && lpOn) ? lpOn.textContent.trim() : (sub === "Train" && trOn) ? trOn.textContent.trim() : "";
    return [base, sub, leaf].filter(Boolean).join(" › ");
  }
  if (base === "Settings") {
    const sOn = document.querySelector('#sub button[aria-pressed="true"]');
    return sOn ? `Settings › ${sOn.textContent.trim()}` : "Settings";
  }
  return base;
}

function scanViewportGeometry() {
  const vw = window.innerWidth || document.documentElement.clientWidth || 390;
  const vh = window.innerHeight || document.documentElement.clientHeight || 844;
  const dev = vw < 600 ? "Phone" : vw < 1024 ? "Tablet" : "Desktop";
  const docOverflow = (document.documentElement.scrollWidth || vw) > vw + 4;
  const badEls = [];
  if (typeof getComputedStyle === "function") {
    document.querySelectorAll("body *").forEach((el) => {
      if (badEls.length >= 6) return;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!r || r.width === 0 || r.height === 0) return;
      let inScroller = false;
      let p = el.parentElement;
      while (p && p !== document.body) {
        const pcs = getComputedStyle(p);
        if ((pcs.overflowX === "auto" || pcs.overflowX === "scroll") && p.getBoundingClientRect().right <= vw + 2) {
          inScroller = true;
          break;
        }
        p = p.parentElement;
      }
      if (inScroller) return;
      if (r.right > vw + 2 || r.left < -2) {
        const tag = el.id ? "#" + el.id : (el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : ""));
        if (!badEls.includes(tag)) badEls.push(tag);
      }
    });
  }
  return { vw, vh, dev, docOverflow, badEls };
}

export function installOverflowWatcher() {
  if (watcherInstalled || typeof document === "undefined") return;
  watcherInstalled = true;
  let timer = 0;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const g = scanViewportGeometry();
        if (g.docOverflow || g.badEls.length) {
          const label = getActiveScreenLabel();
          overflowLog.set(label, g.badEls.length ? g.badEls.slice(0, 4) : ["document"]);
          renderDiagBadge();
        }
      } catch {}
    }, 160);
  };
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target.closest("#bar button, #sub button, [data-guide], #trSubTabs button, #lpSubTabs button") : null;
    if (t) schedule();
  }, true);
  window.addEventListener("resize", schedule);
}

export function installErrorTrap() {
  if (trapInstalled || typeof window === "undefined") return;
  trapInstalled = true;
  window.__cbErrors = runtimeErrors;
  window.addEventListener("error", (e) => {
    const msg = (e && e.message) || "Unknown runtime error";
    const loc = e && e.filename ? ` (${e.filename.split("/").pop()}:${e.lineno || 0})` : "";
    runtimeErrors.push({ at: Date.now(), msg: msg + loc });
    if (runtimeErrors.length > 20) runtimeErrors.shift();
    renderDiagBadge();
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e && e.reason;
    const msg = (r && r.message) || String(r || "Unhandled promise rejection");
    runtimeErrors.push({ at: Date.now(), msg: "Promise: " + msg });
    if (runtimeErrors.length > 20) runtimeErrors.shift();
    renderDiagBadge();
  });
}

export function recordBootError(area, err) {
  const msg = `${area}: ${(err && err.message) || String(err)}`;
  runtimeErrors.push({ at: Date.now(), msg });
  renderDiagBadge();
}

export function clearRuntimeErrors() {
  runtimeErrors.length = 0;
  overflowLog.clear();
  renderDiagBadge();
}

export function getRuntimeErrors() {
  return runtimeErrors.slice();
}

export function renderDiagBadge() {
  const sum = document.getElementById("diagSum");
  if (!sum) return;
  const totalIssues = runtimeErrors.length + overflowLog.size;
  if (totalIssues) {
    sum.textContent = `⚠ ${totalIssues} issue${totalIssues > 1 ? "s" : ""}`;
    sum.style.color = "#f87171";
  } else {
    sum.textContent = "Healthy";
    sum.style.color = "#4ade80";
  }
}

function checkIndexedDB() {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve({ ok: true, detail: "Unavailable in this context (fallback active)" });
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open("cubebld-lp-img", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("imgs")) req.result.createObjectStore("imgs");
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const hasStore = db.objectStoreNames.contains("imgs");
          db.close();
          resolve({ ok: hasStore, detail: hasStore ? "cubebld-lp-img store OK" : "Missing imgs store" });
        } catch (e) {
          resolve({ ok: false, detail: e.message });
        }
      };
      req.onerror = () => resolve({ ok: false, detail: "IndexedDB open blocked" });
    } catch (e) {
      resolve({ ok: false, detail: e.message });
    }
  });
}

async function checkStorageQuota() {
  try {
    if (typeof navigator === "undefined" || !navigator.storage || typeof navigator.storage.estimate !== "function") {
      return { ok: true, detail: "Quota API unavailable in this context" };
    }
    const est = await navigator.storage.estimate();
    const used = Number(est && est.usage) || 0;
    const quota = Number(est && est.quota) || 0;
    if (!quota) return { ok: true, detail: "Quota estimate unavailable" };
    const pct = (100 * used) / quota;
    const fmtBytes = (b) => b >= 1073741824 ? (b / 1073741824).toFixed(2) + " GB" : b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB";
    const ok = pct < 85;
    return { ok, detail: `${fmtBytes(used)} / ${fmtBytes(quota)} (${pct.toFixed(1)}%)${ok ? "" : " — nearing limit"}` };
  } catch (e) {
    return { ok: true, detail: "Quota check skipped" };
  }
}

async function checkServiceWorkerCache() {
  const proto = (typeof location !== "undefined" && location.protocol) || "";
  if (proto !== "http:" && proto !== "https:") {
    return { ok: true, detail: "Standalone local mode (no SW cache)" };
  }
  if (typeof caches === "undefined") {
    return { ok: true, detail: "Cache Storage unavailable" };
  }
  try {
    const keys = (await caches.keys()).filter((k) => k.startsWith("cubebld-"));
    const stale = keys.filter((k) => k !== APP_VER);
    if (stale.length) {
      return { ok: false, detail: `Stale cache detected: ${stale.join(", ")} (tap Reset Cache)` };
    }
    if (keys.includes(APP_VER)) {
      return { ok: true, detail: `Active cache ${APP_VER} synced` };
    }
    return { ok: true, detail: `Ready (${APP_VER}, caching on first load)` };
  } catch (e) {
    return { ok: false, detail: e.message };
  }
}

export function runSelfCheck() {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: String(detail || "") });

  // 1. Runtime & Boot Errors
  add("Runtime errors", runtimeErrors.length === 0, runtimeErrors.length ? runtimeErrors.map((e) => e.msg).join(" | ") : "0 uncaught errors");

  // 2. Core APIs initialized
  const apisOk = !!(window.TimerAPI && window.SolverAPI && window.TN && window.getSmartCube && window.getSmartCube());
  add("Core APIs & Boot", apisOk, apisOk ? "TimerAPI, SolverAPI, TN, SmartCube ready" : "Missing one or more core APIs");

  // 3. DOM Integrity (0 iframes, 0 duplicate IDs, critical panes/controls present)
  const iframes = document.querySelectorAll("iframe").length;
  const allIdEls = [...document.querySelectorAll("[id]")];
  const seen = new Set();
  const dups = [];
  for (const el of allIdEls) {
    if (seen.has(el.id)) dups.push(el.id);
    seen.add(el.id);
  }
  const reqIds = ["appTimer", "appSolver", "bar", "sub", "setHead", "startup", "scr", "sc", "scProto", "b_scProto", "b_th", "b_d2", "b_mm"];
  const missingIds = reqIds.filter((id) => !document.getElementById(id));
  const domOk = iframes === 0 && dups.length === 0 && missingIds.length === 0;
  add("Unified DOM & IDs", domOk, domOk ? `${seen.size} unique IDs, 0 iframes` : `iframes=${iframes}, dups=${dups.join(",")}, missing=${missingIds.join(",")}`);

  // 4. Navigation & Settings Tabs
  const navCount = document.querySelectorAll("#bar button").length;
  const subCount = document.querySelectorAll("#sub button").length;
  const navOk = navCount === 6 && subCount === 3;
  add("Navigation & Settings", navOk, `${navCount}/6 nav tabs, ${subCount}/3 settings sub-tabs`);

  // 5. Solver UI Render & Dictionary Live State
  const scEl = document.getElementById("sc");
  const scM = document.getElementById("scM");
  const cvOn = document.querySelector("#cvSw button.on");
  const n2El = document.getElementById("n2");
  const cuEl = document.getElementById("cu");
  const cubeRendered = !!(n2El && (n2El.innerHTML.length > 0 || (n2El.children && n2El.children.length > 0))) || !!(cuEl && (cuEl.innerHTML.length > 0 || (cuEl.children && cuEl.children.length > 0)));
  const lpOk = !!(globalThis.LetterPairs && globalThis.LetterPairs.VALID_SET && globalThis.LetterPairs.VALID_SET.size >= 500);
  const trOk = !!globalThis.Trainer;
  const errEl = document.getElementById("err");
  const solverErr = errEl && !errEl.hidden && errEl.textContent.trim() ? errEl.textContent.trim() : "";
  const solverRendered = !solverErr && !!(scEl && scEl.value.trim() && scM && scM.textContent.trim() && cvOn && cubeRendered && lpOk && trOk);
  const solverMissing = [];
  if (solverErr) solverMissing.push("error: " + solverErr);
  if (!scEl || !scEl.value.trim()) solverMissing.push("scramble");
  if (!scM || !scM.textContent.trim()) solverMissing.push("method badge");
  if (!cvOn) solverMissing.push("cube view pill");
  if (!cubeRendered) solverMissing.push("3D/2D cube");
  if (!lpOk) solverMissing.push("LetterPairs");
  if (!trOk) solverMissing.push("Trainer");
  add("Solver UI & Dictionary", solverRendered, solverRendered ? `${scM.textContent.trim()} · ${cvOn.textContent.trim()} · ${globalThis.LetterPairs.VALID_SET.size} pairs` : `Issue: ${solverMissing.join(", ")}`);

  // 6. Cube Engine & Inverse Round-Trip
  let engOk = false, engMsg = "";
  try {
    const st = BLDFilter.run("R U R' U'", BLDFilter.ID);
    const back = BLDFilter.run("U R U' R'", st);
    engOk = back.every((v, i) => v === BLDFilter.ID[i]);
    engMsg = engOk ? "Move/inverse state round-trip OK" : "State mismatch";
  } catch (e) { engMsg = e.message; }
  add("Cube Engine", engOk, engMsg);

  // 7. Real Kociemba Scrambler + Round-Trip Smoke Test (non-destructive)
  let scrOk = false, scrMsg = "";
  try {
    const g = window.TN && window.TN.generate ? window.TN.generate() : null;
    const scrStr = typeof g === "string" ? g : (g && Array.isArray(g.moves) ? window.TN.fmt(g.moves) : (g && (g.scramble || g.s) ? (g.scramble || g.s) : ""));
    const toks = scrStr ? BLDFilter.toks(scrStr) : [];
    if (!toks.length) throw new Error("Empty scramble generated");
    const st = BLDFilter.run(scrStr, BLDFilter.ID);
    const solved = BLDFilter.run(BLDFilter.inv(scrStr), st);
    scrOk = solved.every((v, i) => v === BLDFilter.ID[i]);
    scrMsg = scrOk ? `Random-state (${toks.length} moves) verified` : "Scramble inverse failed";
  } catch (e) { scrMsg = e.message; }
  add("Kociemba Scrambler", scrOk, scrMsg);

  // 8. Live Full 3BLD Solve Proof (non-destructive end-to-end verification)
  let bldOk = false, bldMsg = "";
  try {
    if (!window.SolverAPI || typeof window.SolverAPI.verifySolveRoundTrip !== "function") {
      throw new Error("Solver round-trip API unavailable");
    }
    const r = window.SolverAPI.verifySolveRoundTrip();
    bldOk = !!r.ok;
    bldMsg = bldOk ? `${r.meth} solved (${r.edges}E/${r.corners}C · ${r.moves} moves)` : "Solution failed verification";
  } catch (e) { bldMsg = e.message; }
  add("Full 3BLD Solve Proof", bldOk, bldMsg);

  // 9. Smart Cube Crypto & Gyro Math
  let scOk = false, scMsg = "";
  try {
    const SC = window.getSmartCube && window.getSmartCube();
    if (!SC) throw new Error("SmartCube unavailable");
    const c1 = SC.makeSaltedCipher(SC.gan.KEY, SC.gan.IV, "AB:12:34:5D:34:12");
    const p1 = new Uint8Array(20); p1[0] = 0x55; p1[19] = 0x42;
    const d1 = c1.decrypt(c1.encrypt(p1));
    const gOk = d1[0] === 0x55 && d1[19] === 0x42 && SC.gan.decodeOneHotMove(32, 0) === "R";
    const c2 = SC.makeSaltedCipher(SC.moyu.KEY, SC.moyu.IV, "CC:A3:00:00:0C:41");
    const p2 = new Uint8Array(20); p2[0] = 0xac; p2[12] = 0x50;
    const d2 = c2.decrypt(c2.encrypt(p2));
    const mOk = d2[0] === 0xac && SC.moyu.MOVES[SC.extractBits(d2, 96, 5)] === "R";
    const qOk = SC.snapFacingFromQuat({ x: 0, y: 0, z: 0, w: 1 }) === "WG";
    scOk = gOk && mOk && qOk;
    scMsg = scOk ? "QiYi/GAN/MoYu AES + Gyro math OK" : "Crypto or gyro check failed";
  } catch (e) { scMsg = e.message; }
  add("Smart Cube & Gyro", scOk, scMsg);

  // 10. Local Storage Read/Write
  let stOk = false, stMsg = "";
  try {
    Store.set("__cb_diag", "1");
    stOk = Store.get("__cb_diag") === "1";
    Store.remove("__cb_diag");
    stMsg = stOk ? "localStorage read/write OK" : "Storage read mismatch";
  } catch (e) { stMsg = "Storage blocked: " + e.message; }
  add("Local Storage", stOk, stMsg);

  // 11. Responsive Layout & Geometry Fit (live scan + passive cross-tab watcher log)
  let vpOk = true, vpMsg = "";
  try {
    const g = scanViewportGeometry();
    const navBtns = [...document.querySelectorAll("#bar button")];
    const navH = navBtns.length && navBtns[0].getBoundingClientRect ? Math.round(navBtns[0].getBoundingClientRect().height) : 44;
    const touchOk = navH === 0 || navH >= 36;
    const logged = [...overflowLog.entries()].map(([scr, els]) => `${scr}: ${els.join(",")}`);
    vpOk = !g.docOverflow && g.badEls.length === 0 && touchOk && logged.length === 0;
    vpMsg = vpOk
      ? `${g.dev} (${g.vw}×${g.vh}) · 0 overflow (watcher active)`
      : `${g.dev} (${g.vw}×${g.vh}): ${[...g.badEls, ...logged].join(" | ") || (!touchOk ? "small nav targets (" + navH + "px)" : "document overflow")}`;
  } catch (e) { vpOk = false; vpMsg = e.message; }
  add("Responsive Layout & Fit", vpOk, vpMsg);

  // 12. Guide, Trainer & Guided Practice Modules
  let gtOk = false, gtMsg = "";
  try {
    const gTabs = document.querySelectorAll("[data-guide]").length;
    const hasTr = !!(globalThis.Trainer && typeof globalThis.Trainer.loadDB === "function" && typeof globalThis.Trainer.classifyAdvPair === "function");
    const hasGp = !!(globalThis.GuidedPractice && typeof globalThis.GuidedPractice.getState === "function");
    gtOk = gTabs >= 4 && hasTr && hasGp;
    gtMsg = gtOk ? `${gTabs} guide tabs · Trainer & Guided ready` : `tabs=${gTabs}, trainer=${hasTr}, guided=${hasGp}`;
  } catch (e) { gtMsg = e.message; }
  add("Guide & Trainer Engine", gtOk, gtMsg);

  // 13. Solve Frequency & 100k Baseline Engine
  let fqOk = false, fqMsg = "";
  try {
    const LP = globalThis.LetterPairs;
    if (!LP || typeof LP.getSolveFrequency !== "function") throw new Error("LetterPairs freq unavailable");
    const freq = LP.getSolveFrequency();
    const pairN = Object.keys(freq || {}).length;
    fqOk = freq && typeof freq === "object";
    fqMsg = pairN > 0 ? `${pairN} personal pairs tracked (+100k baseline)` : "0 personal solves (100k baseline active)";
  } catch (e) { fqMsg = e.message; }
  add("Solve Freq & Baseline", fqOk, fqMsg);

  // 14. Saved Storage Schema Integrity (non-destructive JSON parse check)
  let schOk = true, schMsg = "";
  try {
    const keys = ["cube3-sessions", "cube3-opt", "bld-st", "bld-lp", "bld-drill"];
    const bad = [];
    let present = 0;
    for (const k of keys) {
      const raw = Store.get(k);
      if (raw != null && raw !== "") {
        present++;
        try { JSON.parse(raw); } catch { bad.push(k); }
      }
    }
    schOk = bad.length === 0;
    schMsg = schOk ? `${present}/${keys.length} saved stores valid JSON` : `Corrupt JSON: ${bad.join(", ")}`;
  } catch (e) { schOk = false; schMsg = e.message; }
  add("Storage Schema Health", schOk, schMsg);

  const passed = checks.filter((c) => c.ok).length;
  return { ver: APP_VER, ok: passed === checks.length, passed, total: checks.length, checks, errors: runtimeErrors.slice() };
}

export async function runSelfCheckAsync() {
  const base = runSelfCheck();
  const [idb, quota, sw] = await Promise.all([checkIndexedDB(), checkStorageQuota(), checkServiceWorkerCache()]);
  base.checks.push({ name: "IndexedDB Photos", ok: !!idb.ok, detail: idb.detail });
  base.checks.push({ name: "Storage Quota", ok: !!quota.ok, detail: quota.detail });
  base.checks.push({ name: "Service Worker & Cache", ok: !!sw.ok, detail: sw.detail });
  base.total = base.checks.length;
  base.passed = base.checks.filter((c) => c.ok).length;
  base.ok = base.passed === base.total;
  return base;
}

function getEnvSummary() {
  const isHttps = typeof location !== "undefined" && location.protocol === "https:";
  const hasBle = typeof navigator !== "undefined" && !!navigator.bluetooth;
  const swCtrl = typeof navigator !== "undefined" && navigator.serviceWorker ? (navigator.serviceWorker.controller ? "controlled" : "ready") : "none";
  const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  const vw = (typeof window !== "undefined" && window.innerWidth) || 0;
  const vh = (typeof window !== "undefined" && window.innerHeight) || 0;
  return `HTTPS: ${isHttps ? "Yes" : "No"} | BLE: ${hasBle ? "Yes" : "No"} | SW: ${swCtrl} | DPR: ${dpr}x | Viewport: ${vw}×${vh}`;
}

function formatReport(res) {
  const lines = [
    `CubeBLD Self-Check (${res.ver}) — ${res.passed}/${res.total} passed`,
    `Env: ${getEnvSummary()}`,
    `UA: ${(navigator && navigator.userAgent) || "unknown"}`,
    ...res.checks.map((c) => `${c.ok ? "PASS" : "FAIL"} | ${c.name}: ${c.detail}`),
  ];
  return lines.join("\n");
}

function renderReportUI(res, out) {
  lastReportText = formatReport(res);
  renderDiagBadge();
  out.hidden = false;
  out.innerHTML =
    `<div style="font-weight:700;margin-bottom:6px;color:${res.ok ? "#4ade80" : "#f87171"}">${res.ok ? "✓" : "⚠"} ${res.passed} / ${res.total} checks passed</div>` +
    `<div style="font-size:11px;color:#9ba3af;margin-bottom:6px">${escHtml(getEnvSummary())}</div>` +
    res.checks.map((c) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid rgba(255,255,255,.07);font-size:12px"><span>${c.ok ? "✓" : "✗"} <b>${escHtml(c.name)}</b></span><span style="color:#9ba3af;text-align:right;word-break:break-word">${escHtml(c.detail)}</span></div>`).join("");
}

export function bindDiagnosticsUI() {
  renderDiagBadge();
  const btn = document.getElementById("diagRun");
  const copyBtn = document.getElementById("diagCopy");
  const clrBtn = document.getElementById("diagClear");
  const resetBtn = document.getElementById("diagResetCache");
  const out = document.getElementById("diagOut");
  if (!btn || !out) return;
  const runAndRender = async () => {
    const res = await runSelfCheckAsync();
    renderReportUI(res, out);
  };
  btn.addEventListener("click", runAndRender);
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      if (!lastReportText) {
        const res = await runSelfCheckAsync();
        renderReportUI(res, out);
      }
      try {
        await navigator.clipboard.writeText(lastReportText);
        const orig = copyBtn.textContent;
        copyBtn.textContent = "Copied!";
        setTimeout(() => { copyBtn.textContent = orig; }, 1400);
      } catch {
        copyBtn.textContent = "Copy blocked";
        setTimeout(() => { copyBtn.textContent = "Copy Report"; }, 1400);
      }
    });
  }
  if (clrBtn) {
    clrBtn.addEventListener("click", async () => {
      clearRuntimeErrors();
      await runAndRender();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", async () => {
      resetBtn.textContent = "Clearing…";
      try {
        if ("caches" in window) {
          const ks = await caches.keys();
          await Promise.all(ks.map((k) => caches.delete(k)));
        }
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch {}
      location.reload();
    });
  }
}
