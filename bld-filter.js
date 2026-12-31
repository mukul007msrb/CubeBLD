import { Store } from "./storage.js?v=80";
/* Shared 3BLD state analyzer & constrained scramble filter (works in Timer, Solver, Web Workers, and Node). */
const BLDFilter = (() => {
  "use strict";
  const V = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
  const S = [], IX = {}, all = [-1, 0, 1];
  const K = (p, n) => p + "|" + n;
  for (const x of all)
    for (const y of all)
      for (const z of all)
        for (const n of Object.values(V))
          if (x * n[0] + y * n[1] + z * n[2] === 1) {
            IX[K([x, y, z], n)] = S.length;
            S.push([[x, y, z], n]);
          }
  const ID = S.map((_, i) => i);
  const FN = S.map(([, n]) => Object.keys(V).find((k) => V[k] + "" === n + ""));
  const CELL = { U: [], R: [], F: [], D: [], L: [], B: [] };
  S.forEach(([[x, y, z]], i) => {
    const f = FN[i];
    const [r, c] = { U: [z + 1, x + 1], D: [1 - z, x + 1], F: [1 - y, x + 1], B: [1 - y, 1 - x], R: [1 - y, 1 - z], L: [1 - y, z + 1] }[f];
    CELL[f][r * 3 + c] = i;
  });
  const FL_IDX = "URFDLB".split("").flatMap((f) => CELL[f]);

  const rot = ([x, y, z], a) => (a === 0 ? [x, z, -y] : a === 1 ? [-z, y, x] : [y, -x, z]);
  const B = {
    R: [0, [1], 1], L: [0, [-1], -1], M: [0, [0], -1], x: [0, all, 1], r: [0, [0, 1], 1], l: [0, [-1, 0], -1],
    U: [1, [1], 1], D: [1, [-1], -1], E: [1, [0], -1], y: [1, all, 1], u: [1, [0, 1], 1], d: [1, [-1, 0], -1],
    F: [2, [1], 1], B: [2, [-1], -1], S: [2, [0], 1], z: [2, all, 1], f: [2, [0, 1], 1], b: [2, [-1, 0], -1],
  };
  const MC = {};
  const mv = (c, n) => {
    const k = c + n;
    if (!MC[k]) {
      const [a, l, d] = B[c];
      MC[k] = S.map(([p, q]) => {
        if (l.includes(p[a]))
          for (let i = 0; i < (((d * n) % 4) + 4) % 4; i++) {
            p = rot(p, a);
            q = rot(q, a);
          }
        return IX[K(p, q)];
      });
    }
    return MC[k];
  };
  function toks(s) {
    const o = [], st = [];
    for (const m of String(s || "").replace(/’/g, "'").matchAll(/\(|\)\s*(?:[x×*]\s*(\d+))?|([RLUDFBMESxyzrludfb])(?!\s*[3-9])(w?)\s?(2?)('?)/g)) {
      if (m[0] === "(") st.push(o.length);
      else if (m[0][0] === ")") {
        if (!st.length) continue;
        const p = o.splice(st.pop());
        for (let i = 0; i < (+m[1] || 1); i++) o.push(...p);
      } else o.push([m[3] ? m[2].toLowerCase() : m[2], (m[4] ? 2 : 1) * (m[5] ? -1 : 1)]);
    }
    return o;
  }
  const app = (c, p) => {
    const r = new Array(54);
    for (let i = 0; i < 54; i++) r[p[i]] = c[i];
    return r;
  };
  const run = (a, c = ID) => toks(a).reduce((s, [m, n]) => app(s, mv(m, n)), c);
  const inv = (a) => toks(a).reverse().map(([c, n]) => c + (Math.abs(n) === 2 ? "2" : -n < 0 ? "'" : "")).join(" ");
  const perm = (c) => {
    const p = new Array(54);
    for (let i = 0; i < 54; i++) p[c[i]] = i;
    return p;
  };
  const vec = (n) => [0, 1, 2].map((k) => [...n].reduce((a, f) => a + V[f][k], 0));
  const at = (n) => IX[K(vec(n), V[n[0]])];
  const pc = (i) => "" + S[i][0];

  const ROT = (() => {
    const seen = {}, o = [];
    let q = [""];
    while (q.length) {
      const n = [];
      for (const r of q) {
        const s = run(r, ID), k = "" + s;
        if (seen[k]) continue;
        seen[k] = 1;
        o.push([r, s]);
        for (const m of ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"]) n.push((r + " " + m).trim());
      }
      q = n;
    }
    return o;
  })();
  const CTR = ["U", "D", "F", "B", "R", "L"].map((f) => at(f));
  const cKey = (st) => CTR.map((q) => st[q]).join();
  const rotFor = (v) => {
    const [t, f] = (v || "U:F").split(":");
    const r = ROT.find(([, s]) => FN[s[at("U")]] === t && FN[s[at("F")]] === f);
    return r ? r[0] : "";
  };
  function frame(c0, v) {
    const [t, f] = (v || "U:F").split(":");
    const r = ROT.find(([rr]) => {
      const x = run(rr, c0);
      return FN[x[at("U")]] === t && FN[x[at("F")]] === f;
    });
    if (!r) return c0;
    const col = run(r[0], c0), k = cKey(col);
    const h = ROT.find(([, x]) => cKey(x) === k);
    if (!h) return col;
    const bk = perm(h[1]);
    return col.map((x) => bk[x]);
  }
  function cw(n) {
    if (n.length < 3) return n;
    const [a, b, c] = [...n].map((f) => V[f]);
    return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) > 0
      ? n : n[0] + n[2] + n[1];
  }
  function sw(a, b) {
    a = cw(a); b = cw(b);
    const p = ID.slice();
    for (let k = 0; k < a.length; k++) {
      const i = at(a[k] + a.replace(a[k], "")), j = at(b[k] + b.replace(b[k], ""));
      p[i] = j; p[j] = i;
    }
    return p;
  }

  const mp = (s) => Object.fromEntries(s.split(" ").map((n, i) => ["ABCDEFGHIJKLMNOPQRSTUVWX"[i], n]));
  const E = mp("UB UR UF UL LU LF LD LB FU FR FD FL RU RB RD RF BU BL BD BR DF DR DB DL");
  const Q = mp("UBL UBR UFR UFL LUB LFU LDF LBD FUL FRU FDR FLD RUF RBU RDB RFD BUR BLU BDL BRD DFL DFR DBR DBL");

  // Map each piece (edge or corner) sticker group for fast facelet -> sticker-ID reconstruction
  const PIECES = [];
  const byPiece = {};
  for (let i = 0; i < 54; i++) {
    const key = pc(i);
    (byPiece[key] = byPiece[key] || []).push(i);
  }
  for (const key in byPiece) PIECES.push(byPiece[key]);
  const PIECE_LOOKUP = {};
  for (const grp of PIECES) {
    const sig = grp.map((i) => FN[i]).sort().join("");
    PIECE_LOOKUP[sig] = grp;
  }

  function fromFacelets(fl) {
    const faceColors = new Array(54);
    for (let k = 0; k < 54; k++) faceColors[FL_IDX[k]] = fl[k];
    const c = new Array(54);
    for (const grp of PIECES) {
      const cols = grp.map((i) => faceColors[i]);
      const sig = cols.slice().sort().join("");
      const homeGrp = PIECE_LOOKUP[sig];
      if (!homeGrp) return ID.slice();
      for (let j = 0; j < grp.length; j++) {
        const col = cols[j];
        const homeSticker = homeGrp.find((hi) => FN[hi] === col);
        c[grp[j]] = homeSticker;
      }
    }
    return c;
  }

  const SW_CACHE = {};
  const swCached = (a, b) => SW_CACHE[a + "|" + b] || (SW_CACHE[a + "|" + b] = sw(a, b));

  function traceMemo(c, m, buf, cr) {
    const b = at(m[buf]), pb = pc(b), ks = Object.keys(m);
    const L = ks.filter((l) => pc(at(m[l])) !== pb);
    const o = [];
    for (let g = 0; g < 60; g++) {
      const h = c[b];
      let t, br = 0;
      if (pc(h) !== pb) t = ks.find((l) => at(m[l]) === h);
      else {
        const u = L.filter((l) => c[at(m[l])] !== at(m[l]));
        t = cr === "last" ? u[u.length - 1] : u[0];
        if (!t) return o;
        br = 1;
      }
      o.push([t, br]);
      c = app(c, swCached(m[buf], m[t]));
    }
    return o;
  }

  const dpLetter = (l, sch) => (sch && sch.length === 24 && /^[A-X]$/.test(l) ? sch[l.charCodeAt(0) - 65] : l);

  function getActiveCfg(overrides) {
    let st = {};
    try {
      if (typeof Store !== "undefined") st = JSON.parse(Store.get("bld-st")) || {};
    } catch {}
    const em = (overrides && overrides.em) || st.em || "m2";
    const cm = (overrides && overrides.cm) || st.cm || "op";
    const eb = (overrides && overrides.eb) || (em === "op" ? "B" : em === "oz" || em === "3s" ? "C" : st.eb || "U");
    const cb = (overrides && overrides.cb) || (cm === "oz" || cm === "3s" ? "C" : st.cb || "A");
    return {
      sco: (overrides && overrides.sco) || st.sco || "U:F",
      sol: (overrides && overrides.sol) || st.sol || "B:R",
      sch: overrides && overrides.sch != null ? overrides.sch : (st.sch || ""),
      cr: (overrides && overrides.cr) || st.cr || "first",
      em, cm, eb, cb,
    };
  }

  function analyze(input, cfgIn) {
    const cfg = getActiveCfg(cfgIn);
    let c0;
    if (Array.isArray(input) && input.length === 54) c0 = input.slice();
    else if (typeof input === "string" && /^[URFDLB]{54}$/.test(input)) c0 = fromFacelets(input);
    else c0 = run(String(input || ""), ID);

    const rs = rotFor(cfg.sco);
    const oriented = rs ? run(rs + " " + inv(rs), c0) : c0;
    // Note: if input was facelets/moves in WCA orientation, apply sco->sol framing properly:
    let c;
    if (typeof input === "string" && !/^[URFDLB]{54}$/.test(input)) {
      c = frame(run(rs + " " + input + " " + inv(rs), ID), cfg.sol);
    } else {
      // Facelets from TN represent a cube scrambled in standard U:F orientation; rotate into sco then frame into sol
      const rSc = rs ? run(rs, ID) : ID;
      const rScInv = perm(rSc);
      const conj = new Array(54);
      for (let i = 0; i < 54; i++) conj[i] = rScInv[c0[rSc[i]]];
      c = frame(conj, cfg.sol);
    }

    let flips = 0, twists = 0;
    for (let i = 0; i < 54; i++) {
      const n = S[i][0].filter((v) => v).length;
      if (n > 1 && pc(c[i]) === pc(i) && c[i] !== i) {
        if (n === 2) flips++;
        else twists++;
      }
    }
    flips /= 2;
    twists /= 3;

    const eMemo = traceMemo(c, E, cfg.eb, cfg.cr);
    const cMemo = traceMemo(c, Q, cfg.cb, cfg.cr);
    const eBrk = eMemo.filter((x) => x[1]).length;
    const cBrk = cMemo.filter((x) => x[1]).length;
    const eDisp = eMemo.map(([l]) => dpLetter(l, cfg.sch));
    const cDisp = cMemo.map(([l]) => dpLetter(l, cfg.sch));
    const toPairs = (arr) => {
      const p = [];
      for (let i = 0; i + 1 < arr.length; i += 2) p.push(arr[i] + arr[i + 1]);
      return p;
    };
    return {
      c,
      parity: eMemo.length % 2 === 1,
      flips,
      twists,
      eMemo,
      cMemo,
      eBrk,
      cBrk,
      eLen: eMemo.length,
      cLen: cMemo.length,
      totLen: eMemo.length + cMemo.length,
      eDisp,
      cDisp,
      ePairs: toPairs(eDisp),
      cPairs: toPairs(cDisp),
    };
  }

  const ADV_M2_KEYS = new Set(
    "AC AI AW AS QC QI QW QS CA CQ CW CS IA IQ IW IS WA WQ WC WI SA SQ SC SI BC BD BE BJ BL BR BT BV BW BX CB CD DB DC DJ DL DM DR DT DV DW DX EB EF EG EH FE FG FH GE GF GH HE HF HG JB JD JT JV JW LB LD LR LW LX MD MN MO MP NM NO NP OM ON OP PM PN PO RB RD RL RW RX TB TD TJ TV TW VB VD VJ VT VW WB WD WJ WL WR WT WV WX XB XD XL XR XW".split(" "),
  );
  const ADV_OUTER = "BDEFGHJLMNOPRTVX";
  function isAdvM2Pair(a, c) {
    if (!a || !c || a === c) return false;
    if (ADV_M2_KEYS.has(a + c)) return true;
    const ia = "IS".includes(a), ic = "IS".includes(c);
    return (ia && ADV_OUTER.includes(c)) || (ic && ADV_OUTER.includes(a));
  }
  const PRESETS = [
    { id: "m2slice", label: "M2 M-Slice", tip: "3+ M-slice edge targets (C/W/I/S/A/Q) with 2nd-slot swap" },
    { id: "advm2", label: "Adv M2 Pairs", tip: "3+ verifiable Advanced M2 pairs in edge memo" },
    { id: "ozhelp", label: "Orozco Helper", tip: "Includes Orozco helper slot (Q edge / B corner) + even-slot inverses" },
    { id: "fliptwist", label: "Flips & Twists", tip: "2+ flipped edges or 2+ twisted corners" },
    { id: "brkpar", label: "Breaks + Parity", tip: "Parity with 2+ edge or corner cycle breaks" },
  ];
  function applyPreset(id) {
    const f = defaultFilter();
    if (!PRESETS.some((x) => x.id === id)) return f;
    f.on = true;
    f.preset = id;
    if (id === "brkpar") f.parity = "yes";
    return f;
  }

  function defaultFilter() {
    return {
      on: false,
      parity: "any",
      twists: "any",
      flips: "any",
      eBrk: "any",
      cBrk: "any",
      minT: "",
      maxT: "",
      inject: "",
      injectScope: "any",
      preset: "",
    };
  }

  function sanitizeFilter(f) {
    const d = defaultFilter();
    if (!f || typeof f !== "object") return d;
    d.on = !!f.on;
    if (["any", "yes", "no"].includes(f.parity)) d.parity = f.parity;
    if (["any", "0", "1", "2", "1+", "2+"].includes(f.twists)) d.twists = f.twists;
    if (["any", "0", "1", "2", "1+", "2+"].includes(f.flips)) d.flips = f.flips;
    if (["any", "0", "1", "2", "3", "1+", "2+", "3+"].includes(f.eBrk)) d.eBrk = f.eBrk;
    if (["any", "0", "1", "2", "1+", "2+"].includes(f.cBrk)) d.cBrk = f.cBrk;
    d.minT = f.minT !== "" && f.minT != null && Number.isFinite(+f.minT) && +f.minT >= 0 ? String(Math.floor(+f.minT)) : "";
    d.maxT = f.maxT !== "" && f.maxT != null && Number.isFinite(+f.maxT) && +f.maxT >= 0 ? String(Math.floor(+f.maxT)) : "";
    d.inject = typeof f.inject === "string" ? f.inject.toUpperCase().replace(/[^A-Z,\s]/g, "").trim() : "";
    if (["any", "e", "c"].includes(f.injectScope)) d.injectScope = f.injectScope;
    if (PRESETS.some((x) => x.id === f.preset)) d.preset = f.preset;
    return d;
  }

  function isActive(f) {
    if (!f || !f.on) return false;
    return (
      f.parity !== "any" ||
      f.twists !== "any" ||
      f.flips !== "any" ||
      f.eBrk !== "any" ||
      f.cBrk !== "any" ||
      f.minT !== "" ||
      f.maxT !== "" ||
      !!(f.inject && f.inject.trim()) ||
      !!f.preset
    );
  }

  function matchCount(val, rule) {
    if (!rule || rule === "any") return true;
    if (rule.endsWith("+")) return val >= parseInt(rule, 10);
    return val === parseInt(rule, 10);
  }

  function matches(info, flt, stType) {
    if (!isActive(flt)) return true;
    if (flt.parity === "yes" && !info.parity) return false;
    if (flt.parity === "no" && info.parity) return false;
    if (stType !== "e" && !matchCount(info.twists, flt.twists)) return false;
    if (stType !== "c" && !matchCount(info.flips, flt.flips)) return false;
    if (stType !== "c" && !matchCount(info.eBrk, flt.eBrk)) return false;
    if (stType !== "e" && !matchCount(info.cBrk, flt.cBrk)) return false;
    const tCount = stType === "e" ? info.eLen : stType === "c" ? info.cLen : info.totLen;
    if (flt.minT !== "" && tCount < +flt.minT) return false;
    if (flt.maxT !== "" && tCount > +flt.maxT) return false;
    if (flt.preset) {
      const eRaw = info.eMemo.map((x) => x[0]);
      const cRaw = info.cMemo.map((x) => x[0]);
      if (flt.preset === "m2slice") {
        let cnt = 0, hasSwap2 = false;
        eRaw.forEach((l, i) => {
          if ("CWISAQ".includes(l)) cnt++;
          if (i % 2 === 1 && "CWIS".includes(l)) hasSwap2 = true;
        });
        if (cnt < 3 || !hasSwap2) return false;
      } else if (flt.preset === "advm2") {
        let pairs = 0;
        for (let i = 0; i + 1 < eRaw.length; i += 2) {
          if (isAdvM2Pair(eRaw[i], eRaw[i + 1])) pairs++;
        }
        if (pairs < 3) return false;
      } else if (flt.preset === "ozhelp") {
        const hasHelp = eRaw.includes("Q") || cRaw.includes("B");
        const hasEven = eRaw.length >= 4 || cRaw.length >= 4;
        if (!hasHelp || !hasEven) return false;
      } else if (flt.preset === "fliptwist") {
        if (info.flips < 2 && info.twists < 2) return false;
      } else if (flt.preset === "brkpar") {
        if (!info.parity || (info.eBrk < 2 && info.cBrk < 2)) return false;
      }
    }
    if (flt.inject && flt.inject.trim()) {
      const tokens = flt.inject.toUpperCase().split(/[\s,]+/).filter(Boolean);
      const scope = stType === "e" ? "e" : stType === "c" ? "c" : flt.injectScope;
      const letters = scope === "e" ? info.eDisp : scope === "c" ? info.cDisp : [...info.eDisp, ...info.cDisp];
      const pairList = scope === "e" ? info.ePairs : scope === "c" ? info.cPairs : [...info.ePairs, ...info.cPairs];
      const seqStr = scope === "e" ? info.eDisp.join("") : scope === "c" ? info.cDisp.join("") : info.eDisp.join("") + "|" + info.cDisp.join("");
      for (const tok of tokens) {
        if (tok.length === 1) {
          if (!letters.includes(tok)) return false;
        } else if (tok.length === 2) {
          if (!pairList.includes(tok)) return false;
        } else {
          if (!seqStr.includes(tok)) return false;
        }
      }
    }
    return true;
  }

  function describe(f) {
    if (!isActive(f)) return "Off";
    const p = [];
    if (f.preset) { const pr = PRESETS.find((x) => x.id === f.preset); if (pr) p.push(pr.label); }
    if (f.parity === "yes") p.push("Parity");
    if (f.parity === "no") p.push("No parity");
    if (f.twists !== "any") p.push(f.twists + " twists");
    if (f.flips !== "any") p.push(f.flips + " flips");
    if (f.eBrk !== "any") p.push("E-brk " + f.eBrk);
    if (f.cBrk !== "any") p.push("C-brk " + f.cBrk);
    if (f.minT !== "" || f.maxT !== "") p.push((f.minT || "0") + "–" + (f.maxT || "∞") + " targets");
    if (f.inject) p.push("has " + f.inject);
    return p.join(" · ");
  }

  function generateAsync(TNRef, flt, stType, cfgIn, opts) {
    const f = sanitizeFilter(flt);
    const kind = { all: "all", e: "edges", c: "corners" }[stType] || "all";
    const maxTries = (opts && opts.maxTries) || 12000;
    const timeoutMs = (opts && opts.timeoutMs) || 8000;
    const onProgress = (opts && opts.onProgress) || (() => {});
    const cfg = getActiveCfg(cfgIn);
    let cancelled = false;
    const cancel = () => { cancelled = true; };

    const promise = new Promise((resolve, reject) => {
      if (!isActive(f)) {
        try {
          const r = TNRef.generate(undefined, undefined, kind);
          resolve({ scramble: TNRef.fmt(r.moves), tries: 1, info: analyze(r.facelets, cfg) });
        } catch (e) {
          reject(e);
        }
        return;
      }
      const tStart = Date.now();
      let tries = 0;
      const BATCH = 120;
      function step() {
        if (cancelled) return reject(Object.assign(new Error("Scramble search cancelled."), { cancelled: true }));
        for (let i = 0; i < BATCH; i++) {
          tries++;
          const fl = TNRef.randomFacelets(kind);
          const info = analyze(fl, cfg);
          if (matches(info, f, stType)) {
            const solved = TNRef.solveFacelets(fl);
            if (solved && solved.moves) {
              return resolve({ scramble: TNRef.fmt(solved.moves), tries, info });
            }
          }
          if (tries >= maxTries || Date.now() - tStart >= timeoutMs) {
            return reject(new Error("No matching scramble found in " + tries + " tries. Relax one of your filters and try again."));
          }
        }
        onProgress({ tries, elapsed: Date.now() - tStart });
        setTimeout(step, 0);
      }
      setTimeout(step, 0);
    });

    return { promise, cancel };
  }


  const DNF_TAGS = [
    "Memo slip",
    "Missed flip",
    "Missed twist",
    "Parity error",
    "Dropped cycle break",
    "Wrong setup/undo",
    "Exec swap",
    "Other",
  ];

  const EDGE_POS = ["UB", "UR", "UF", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BL", "BR"];
  const CORN_POS = ["UBL", "UBR", "UFR", "UFL", "DFL", "DFR", "DBR", "DBL"];

  function pieceCycles(state, posList) {
    const visited = new Set(), cycles = [], flipsOrTwists = [];
    const posByPiece = {};
    for (const p of posList) posByPiece[pc(at(p))] = p;
    for (const p of posList) {
      if (visited.has(p)) continue;
      const startIdx = at(p);
      const curPiece = pc(state[startIdx]);
      if (curPiece === pc(startIdx)) {
        visited.add(p);
        if (state[startIdx] !== startIdx) {
          if (p.length === 2) flipsOrTwists.push(p);
          else {
            // Determine twist direction (+1 CW, -1 CCW)
            const cwp = cw(p);
            const s0 = at(cwp[0] + cwp[1] + cwp[2]);
            const s1 = at(cwp[1] + cwp[2] + cwp[0]);
            const dir = state[s0] === s1 ? 1 : -1;
            flipsOrTwists.push({ pos: p, dir });
          }
        }
        continue;
      }
      const cyc = [];
      let cur = p;
      while (!visited.has(cur)) {
        visited.add(cur);
        cyc.push(cur);
        const nextPiece = pc(state[at(cur)]);
        cur = posByPiece[nextPiece];
        if (!cur) break;
      }
      if (cyc.length >= 2) cycles.push(cyc);
    }
    return { cycles, ori: flipsOrTwists };
  }

  function classifyDiff(input, scramble, cfgIn) {
    const cfg = getActiveCfg(cfgIn);
    let st = ID.slice();
    let flips = [], twists = [], eCycles = [], cCycles = [];

    if (input && typeof input.moves === "string" && input.moves.trim()) {
      st = run(input.moves.trim(), ID);
      const er = pieceCycles(st, EDGE_POS);
      const cr = pieceCycles(st, CORN_POS);
      flips = er.ori;
      twists = cr.ori;
      eCycles = er.cycles;
      cCycles = cr.cycles;
    } else if (input) {
      flips = Array.isArray(input.flips) ? [...new Set(input.flips)] : [];
      twists = Array.isArray(input.twists) ? input.twists.filter((x) => x && x.pos && x.dir) : [];
      eCycles = Array.isArray(input.eCycles) ? input.eCycles.filter((c) => c.length >= 2) : [];
      cCycles = Array.isArray(input.cCycles) ? input.cCycles.filter((c) => c.length >= 2) : [];
    }

    const nFlip = flips.length;
    const nTwist = twists.length;
    const e2 = eCycles.filter((c) => c.length === 2).length;
    const c2 = cCycles.filter((c) => c.length === 2).length;
    const e3 = eCycles.filter((c) => c.length === 3).length;
    const c3 = cCycles.filter((c) => c.length === 3).length;
    const totalCyc = eCycles.length + cCycles.length;

    let cls = "Multi-piece mismatch";
    if (!nFlip && !nTwist && !totalCyc) cls = "Solved (no diff)";
    else if (nFlip === 2 && !nTwist && !totalCyc) cls = "2-flip";
    else if (nFlip > 0 && !nTwist && !totalCyc) cls = nFlip + "-flip";
    else if (!nFlip && nTwist > 0 && !totalCyc) cls = nTwist + "-twist";
    else if (!nFlip && !nTwist && ((e2 === 1 && c2 === 1 && totalCyc === 2) || (e2 === 1 && totalCyc === 1) || (c2 === 1 && totalCyc === 1)))
      cls = "Single 2-cycle / parity swap";
    else if (!nFlip && !nTwist && totalCyc === 1 && (e3 === 1 || c3 === 1))
      cls = "3-cycle off";
    else if (totalCyc === 0 && nFlip > 0 && nTwist > 0)
      cls = nFlip + "-flip + " + nTwist + "-twist";

    const parts = [];
    if (nFlip) parts.push(nFlip + " flipped edge" + (nFlip > 1 ? "s" : "") + " (" + flips.join(", ") + ")");
    if (nTwist) parts.push(nTwist + " twisted corner" + (nTwist > 1 ? "s" : "") + " (" + twists.map((t) => t.pos + (t.dir > 0 ? " CW" : " CCW")).join(", ") + ")");
    if (eCycles.length) parts.push("edges " + eCycles.map((c) => "(" + c.join("→") + ")").join(" "));
    if (cCycles.length) parts.push("corners " + cCycles.map((c) => "(" + c.join("→") + ")").join(" "));
    const summary = parts.length ? parts.join(" · ") : "No piece differences recorded";

    // Correlate affected pieces back to expected memo letters & pairs for this scramble
    const affectedEdgePieces = new Set([...flips, ...eCycles.flat()].map((p) => pc(at(p))));
    const affectedCornPieces = new Set([...twists.map((t) => t.pos), ...cCycles.flat()].map((p) => pc(at(p))));
    const flaggedLetters = [];
    const flaggedPairs = [];
    if (scramble && scramble.trim()) {
      try {
        const info = analyze(scramble, cfg);
        info.eMemo.forEach(([l], idx) => {
          if (affectedEdgePieces.has(pc(at(E[l])))) {
            const dl = dpLetter(l, cfg.sch);
            if (!flaggedLetters.includes(dl)) flaggedLetters.push(dl);
            const pi = Math.floor(idx / 2);
            if (info.ePairs[pi] && !flaggedPairs.includes(info.ePairs[pi])) flaggedPairs.push(info.ePairs[pi]);
          }
        });
        info.cMemo.forEach(([l], idx) => {
          if (affectedCornPieces.has(pc(at(Q[l])))) {
            const dl = dpLetter(l, cfg.sch);
            if (!flaggedLetters.includes(dl)) flaggedLetters.push(dl);
            const pi = Math.floor(idx / 2);
            if (info.cPairs[pi] && !flaggedPairs.includes(info.cPairs[pi])) flaggedPairs.push(info.cPairs[pi]);
          }
        });
      } catch {}
    }

    return { cls, summary, flips, twists, eCycles, cCycles, flaggedLetters, flaggedPairs };
  }

  return {
    E, Q, S, ID, FN, CELL, DNF_TAGS, EDGE_POS, CORN_POS, classifyDiff,
    run, inv, toks, app, sw, at, pc, frame, rotFor, fromFacelets,
    PRESETS, applyPreset, isAdvM2Pair,
    defaultFilter, sanitizeFilter, isActive, matches, describe,
    getActiveCfg, analyze, generateAsync,
  };
})();

if (typeof globalThis !== "undefined") globalThis.BLDFilter = BLDFilter;
export { BLDFilter };
