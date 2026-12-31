import { Store } from "./storage.js";
import { TN } from "./scramble.js";
import { BLDFilter } from "./bld-filter.js";
import { SmartCube } from "./smartcube.js";
import { invTok, OPP_FACE, simplifyMoves, buildCfopCoaching, buildBldCoaching } from "./timer-coaching.js";

const $ = (i) => document.getElementById(i);
const now = () => performance.now();
let S = [];
let opt = { insp: false, hold: false, beep: false, theme: "#17327a,#1b8fb5" };

      let D = { cur: "Practice", data: {} };
      try {
        Object.assign(opt, JSON.parse(Store.get("cube3-opt")));
      } catch (e) {}
      try {
        const raw = Store.get("cube3-sessions");
        /* keep one untouched copy whenever the stored data is about to be repaired or replaced */
        let bad = false;
        try {
          const x = JSON.parse(raw);
          bad = !!raw && !(x && x.data && Object.values(x.data).every((a) => Array.isArray(a) && a.every((q) => q && Number.isFinite(Number(q.t)) && typeof q.scr === "string")));
        } catch (e) {
          bad = true;
        }
        if (bad) Store.set("cube3-sessions-damaged-" + Date.now(), raw);
        const d = JSON.parse(Store.get("cube3-sessions"));
        if (d) D = upgradeData(d, raw);
        else D.data.Practice = JSON.parse(Store.get("cube3-solves")) || [];
      } catch (e) {}
      if (opt.v !== 2) {
        opt.v = 2;
        opt.hold = true;
      }
      if (!D || typeof D !== "object" || !D.data || typeof D.data !== "object" || Array.isArray(D.data)) {
        D = { cur: "Practice", data: { Practice: [] } };
      }
      if (typeof D.cur !== "string" || !D.cur) D.cur = "Practice";
      for (const k of Object.keys(D.data)) {
        if (!Array.isArray(D.data[k])) D.data[k] = [];
        D.data[k] = D.data[k]
          .filter((q) => q && typeof q === "object" && Number.isFinite(Number(q.t)) && typeof q.scr === "string")
          .map((q) => ({
            ...q,
            t: Math.max(0, Math.floor(Number(q.t) / 10) * 10),
            at: Number.isFinite(Number(q.at)) ? Number(q.at) : Date.now(),
            pen: ["+2", "dnf"].includes(q.pen) ? q.pen : null,
            note: typeof q.note === "string" ? q.note : "",
            sp: Array.isArray(q.sp) && q.sp.every(Number.isFinite) ? q.sp : undefined,
            spK: typeof q.spK === "string" || typeof q.spK === "number" ? q.spK : undefined,
            dnf: q.dnf && typeof q.dnf === "object" ? q.dnf : undefined,
            sc: q.sc && typeof q.sc === "object" ? q.sc : undefined,
          }));
      }
      if (!Object.prototype.hasOwnProperty.call(D.data, D.cur)) D.data[D.cur] = [];
      S = D.data[D.cur];
      if (!D.v) D.v = DATA_VERSION;
      const save = () => {
        try {
          D.data[D.cur] = S;
          Store.set("cube3-sessions", JSON.stringify(D));
          Store.set("cube3-opt", JSON.stringify(opt));
        } catch (e) {
          const m = document.getElementById("msg");
          if (m) m.textContent = "Could not save. Browser storage is full or blocked: export a backup now.";
        }
      };

      /* scrambles: TNoodle min2phase port from the BLD solver; custom lengths are random moves */
      const FACES = "URFDLB",
        KIND = { all: "all", e: "edges", c: "corners" };
      function quick(n) {
        let o = [],
          a = -1,
          b = -1;
        while (o.length < n) {
          const f = (Math.random() * 6) | 0;
          if (f === a || (f % 3 === a % 3 && f === b)) continue;
          b = a;
          a = f;
          o.push(FACES[f] + ["", "'", "2"][(Math.random() * 3) | 0]);
        }
        return o.join(" ");
      }
      let W,
        scr = "",
        want = null;
      const stock = { all: [], e: [], c: [] },
        busy = {};
      const gen = (t) => TN.fmt(TN.generate(undefined, undefined, KIND[t]).moves);
      function got(t, s) {
        busy[t] = false;
        stock[t].push(s);
        if (want === t) {
          want = null;
          show(stock[t].shift());
          make(t);
        }
      }
      function local(t) {
        setTimeout(() => {
          try {
            got(t, gen(t));
          } catch (e) {
            busy[t] = false;
            $("scr").textContent = "Scramble failed. Tap New scramble.";
          }
        }, 50);
      }
      function make(t) {
        if (busy[t] || stock[t].length) return;
        busy[t] = true;
        W ? W.postMessage(t) : local(t);
      }
      let fltJob = null, fltJobId = 0;
      try {
        W = new Worker("./scramble-worker.js", { type: "module" });
        W.onmessage = (e) => {
          const msg = e.data;
          if (msg[0] === "plain") got(msg[1], msg[2]);
          else if (msg[0] === "flt-prog" && fltJob && fltJob.id === msg[1]) fltJob.onProg(msg[2]);
          else if (msg[0] === "flt-ok" && fltJob && fltJob.id === msg[1]) fltJob.onOk(msg[2], msg[3]);
          else if (msg[0] === "flt-err" && fltJob && fltJob.id === msg[1]) fltJob.onErr(msg[2]);
        };
        W.onerror = () => {
          W = null;
          for (const t in busy) if (busy[t]) local(t);
          if (fltJob) fltJob.fallback();
        };
      } catch (e) {
        W = null;
      }

      const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      function cancelFilterJob() {
        if (!fltJob) return;
        const j = fltJob;
        fltJob = null;
        if (j.cancel) j.cancel();
        if (W) try { W.postMessage({ cmd: "cancel" }); } catch {}
        if ($("tFltCancel")) $("tFltCancel").hidden = true;
      }
      function next() {
        cancelFilterJob();
        want = null;
        const t = opt.st;
        const useFlt = BLDFilter.isActive(opt.flt);
        if (useFlt) {
          const id = ++fltJobId;
          const cfg = BLDFilter.getActiveCfg();
          show("");
          $("scr").textContent = "Filtering scramble…";
          if ($("tFltCancel")) $("tFltCancel").hidden = false;
          const onOk = (s, tries) => {
            if (!fltJob || fltJob.id !== id) return;
            fltJob = null;
            if ($("tFltCancel")) $("tFltCancel").hidden = true;
            show(s);
            if ($("tFltTag")) {
              let cueTxt = "";
              if (opt.flt && opt.flt.inject) {
                try {
                  const rawLp = Store.get("bld-lp");
                  const entries = rawLp ? (JSON.parse(rawLp).entries || {}) : {};
                  const toks = String(opt.flt.inject).toUpperCase().split(/[\s,;]+/).filter(Boolean);
                  const cues = toks.map((k) => {
                    const e = entries[k];
                    return e && (e.emoji || e.w) ? `${k}: ${e.emoji ? e.emoji + " " : ""}${e.w || ""}`.trim() : null;
                  }).filter(Boolean).slice(0, 3);
                  if (cues.length) cueTxt = " · " + cues.join(", ");
                } catch {}
              }
              $("tFltTag").textContent = "Filter: " + BLDFilter.describe(opt.flt) + cueTxt + " (" + tries + " tries)";
            }
          };
          const onErr = (msg) => {
            if (!fltJob || fltJob.id !== id) return;
            fltJob = null;
            if ($("tFltCancel")) $("tFltCancel").hidden = true;
            $("scr").textContent = msg;
          };
          const onProg = (n) => {
            if (!fltJob || fltJob.id !== id) return;
            $("scr").textContent = "Filtering scramble… (" + n + " states)";
          };
          const runLocal = () => {
            const job = BLDFilter.generateAsync(TN, opt.flt, t, cfg, { maxTries: 12000, timeoutMs: 8000, onProgress: ({ tries }) => onProg(tries) });
            if (fltJob && fltJob.id === id) fltJob.cancel = job.cancel;
            job.promise.then((r) => onOk(r.scramble, r.tries), (e) => { if (!(e && e.cancelled)) onErr(e.message || "Filter failed"); });
          };
          fltJob = { id, onOk, onErr, onProg, fallback: runLocal, cancel: null };
          if (W) W.postMessage({ cmd: "filter", id, type: t, flt: opt.flt, cfg, maxTries: 12000, timeoutMs: 8000 });
          else runLocal();
          return;
        }
        if (t === "all" && opt.len) return show(quick(opt.len));
        if (stock[t].length) {
          show(stock[t].shift());
          make(t);
        } else {
          want = t;
          show("");
          make(t);
        }
      }
      const past = [];
      let shown = "";
      function show(s) {
        if (s) {
          if (shown && s !== shown) past.push(shown);
          shown = s;
          $("prev").disabled = !past.length;
          past.splice(0, past.length - 50);
          try {
            Store.set("cube3-scr", JSON.stringify({ shown, past }));
          } catch (x) {}
        }
        scr = s;
        $("scr").textContent = s || "Generating scramble…";
        if (typeof resetScrambleGuide === "function") resetScrambleGuide(s);
        if (typeof SmartCube !== "undefined" && SmartCube.isConnected()) drawState(SmartCube.getState());
        else draw(s);
      }

      /* cube net: stickers as 3D position + normal */
      const N = [
          [0, 1, 0],
          [1, 0, 0],
          [0, 0, 1],
          [0, -1, 0],
          [-1, 0, 0],
          [0, 0, -1],
        ],
        COL = ["#fff", "#d6232f", "#10a153", "#ffd500", "#ff8a00", "#1565d8"];
      const at = [
        [3, 0, (x, y, z) => [x, z]],
        [6, 3, (x, y, z) => [-z, -y]],
        [3, 3, (x, y, z) => [x, -y]],
        [3, 6, (x, y, z) => [x, -z]],
        [0, 3, (x, y, z) => [z, -y]],
        [9, 3, (x, y, z) => [-x, -y]],
      ];
      function draw(s) {
        let st = [];
        N.forEach((n, f) => {
          for (let a = -1; a < 2; a++)
            for (let b = -1; b < 2; b++) {
              const p = n.slice(),
                ax = [0, 1, 2].filter((i) => !n[i]);
              p[ax[0]] = a;
              p[ax[1]] = b;
              st.push({ p, n: n.slice(), f });
            }
        });
        for (const m of s.split(" ").filter(Boolean)) {
          const n = N[FACES.indexOf(m[0])],
            k = n.findIndex((v) => v),
            i = (k + 1) % 3,
            j = (k + 2) % 3,
            turns = m[1] === "2" ? 2 : m[1] ? 3 : 1;
          for (const q of st)
            if (q.p[k] === n[k])
              for (let r = 0; r < turns; r++)
                for (const v of [q.p, q.n]) {
                  const t = v[i];
                  v[i] = n[k] * v[j];
                  v[j] = -n[k] * t;
                }
        }
        $("net").innerHTML = st
          .map((q) => {
            const f = N.findIndex((n) => n.every((v, i) => v === q.n[i])),
              [ox, oy, m] = at[f],
              [c, r] = m(...q.p);
            return `<rect x="${(ox + c + 1) * 10 + (ox / 3) * 0.7}" y="${(oy + r + 1) * 10 + (oy / 3) * 0.7}" width="9.4" height="9.4" rx="1.5" fill="${COL[q.f]}" stroke="#0006" stroke-width=".4"/>`;
          })
          .join("");
      }

      const FACE_COL_MAP = { U: "#fff", R: "#d6232f", F: "#10a153", D: "#ffd500", L: "#ff8a00", B: "#1565d8" };
      const NET_OFF = { U: [3, 0], R: [6, 3], F: [3, 3], D: [3, 6], L: [0, 3], B: [9, 3] };
      function drawState(st) {
        if (!Array.isArray(st) || st.length !== 54) return;
        const rects = [];
        for (const f of ["U", "R", "F", "D", "L", "B"]) {
          const [ox, oy] = NET_OFF[f];
          const cells = BLDFilter.CELL[f];
          for (let i = 0; i < 9; i++) {
            const r = Math.floor(i / 3), c = i % 3;
            const col = FACE_COL_MAP[BLDFilter.FN[st[cells[i]]]] || "#888";
            rects.push(`<rect x="${(ox + c) * 10 + (ox / 3) * 0.7}" y="${(oy + r) * 10 + (oy / 3) * 0.7}" width="9.4" height="9.4" rx="1.5" fill="${col}" stroke="#0006" stroke-width=".4"/>`);
          }
        }
        $("net").innerHTML = rects.join("");
      }

      /* Guided Scramble Assistant (with move simplification & state-aware recovery) when Smart Cube is connected */
      let sgMoves = [], sgIdx = 0, sgWrong = [], sgHalf = null, sgMatched = false, sgPrefixKeys = [];
      function rebuildPrefixKeys() {
        sgPrefixKeys = [];
        let st = BLDFilter.ID.slice();
        sgPrefixKeys.push("" + st);
        for (const mv of sgMoves) {
          st = BLDFilter.run(mv, st);
          sgPrefixKeys.push("" + st);
        }
      }
      function resetScrambleGuide(s) {
        sgMoves = BLDFilter.toks(s || "").map(([c, n]) => c + (Math.abs(n) === 2 ? "2" : n < 0 ? "'" : ""));
        sgIdx = 0;
        sgWrong = [];
        sgHalf = null;
        sgMatched = false;
        rebuildPrefixKeys();
        if (typeof resetFreeScramble === "function") resetFreeScramble();
        renderScrambleGuide();
      }
      function renderScrambleGuide() {
        const el = $("scr");
        if (!el || !scr) return;
        if (typeof SmartCube === "undefined" || !SmartCube.isConnected() || state !== "idle") {
          el.textContent = scr;
          return;
        }
        if (opt.scFreeStart && typeof freeMoves !== "undefined" && freeMoves.length) {
          el.innerHTML = (typeof freeArmed !== "undefined" && freeArmed)
            ? '<span class="sg-done">✓ Free scramble armed — turn cube to start!</span>'
            : '<span class="sg-rem">Free scrambling… pause 1.5s to arm</span>';
          return;
        }
        const targetKey = sgPrefixKeys.length ? sgPrefixKeys[sgPrefixKeys.length - 1] : "" + BLDFilter.run(scr, BLDFilter.ID);
        const curKey = "" + SmartCube.getState();
        if (curKey === targetKey) {
          if (!sgMatched && opt.vib && navigator.vibrate) {
            try { navigator.vibrate([30, 50, 30]); } catch {}
          }
          sgMatched = true;
          sgWrong = [];
          sgHalf = null;
          sgIdx = sgMoves.length;
          const readyMsg = opt.scAutoStart ? "✓ Scrambled — turn to auto-start!" : "✓ Scrambled — ready to solve!";
          el.innerHTML = `<span class="sg-done">${readyMsg}</span><div class="sg-raw">${esc(scr)}</div>`;
          return;
        }
        const toksH = sgMoves.map((m, i) => {
          if (i < sgIdx) return `<span class="sg-ok">${m}</span>`;
          if (i === sgIdx) return `<span class="sg-cur">${m}</span>`;
          return `<span class="sg-rem">${m}</span>`;
        }).join(" ");
        const undoSeq = sgWrong.length ? simplifyMoves(sgWrong.slice().reverse().map(invTok)) : [];
        let undoH = "";
        if (undoSeq.length) {
          const shown = undoSeq.length > 5 ? undoSeq.slice(0, 4).join(" ") + "…" : undoSeq.join(" ");
          const extra = undoSeq.length > 4 ? ` <button type="button" class="sg-fix" id="sgNewBtn">New scramble</button>` : "";
          undoH = `<div class="sg-err">Off-scramble · Undo: <b>${shown}</b>${extra}</div>`;
        }
        el.innerHTML = toksH + undoH;
        if ($("sgNewBtn")) {
          $("sgNewBtn").onclick = (e) => {
            e.stopPropagation();
            if (typeof next === "function") next();
          };
        }
      }
      function onSmartScrambleMove(ev) {
        drawState(ev.state);
        if (state !== "idle" || !sgMoves.length) return;
        const m = ev.move;
        const curKey = "" + ev.state;
        const targetKey = sgPrefixKeys.length ? sgPrefixKeys[sgPrefixKeys.length - 1] : "" + BLDFilter.run(scr, BLDFilter.ID);
        if (curKey === targetKey) {
          sgIdx = sgMoves.length;
          sgWrong = [];
          sgHalf = null;
          renderScrambleGuide();
          return;
        }
        if (ev.solved) {
          sgIdx = 0;
          sgWrong = [];
          sgHalf = null;
          sgMatched = false;
          renderScrambleGuide();
          return;
        }
        if (sgWrong.length) {
          sgWrong = simplifyMoves([...sgWrong, m]);
          const hitIdx = sgPrefixKeys.indexOf(curKey);
          if (hitIdx >= 0) {
            sgIdx = hitIdx;
            sgWrong = [];
            sgHalf = null;
          }
        } else if (sgIdx < sgMoves.length) {
          const exp = sgMoves[sgIdx];
          if (sgHalf && m === invTok(sgHalf)) {
            sgMoves[sgIdx] = sgHalf[0] + "2";
            sgHalf = null;
            rebuildPrefixKeys();
          } else if (m === exp) {
            sgIdx++;
            sgHalf = null;
          } else if (exp.endsWith("2") && m[0] === exp[0] && !m.endsWith("2")) {
            sgMoves[sgIdx] = m;
            sgHalf = m;
          } else if (!sgHalf && sgIdx + 1 < sgMoves.length && OPP_FACE[exp[0]] === sgMoves[sgIdx + 1][0] && (m === sgMoves[sgIdx + 1] || (sgMoves[sgIdx + 1].endsWith("2") && m[0] === sgMoves[sgIdx + 1][0] && !m.endsWith("2")))) {
            const nxt = sgMoves[sgIdx + 1];
            sgMoves[sgIdx + 1] = exp;
            if (m === nxt) {
              sgMoves[sgIdx] = nxt;
              sgIdx++;
              sgHalf = null;
            } else {
              sgMoves[sgIdx] = m;
              sgHalf = m;
            }
            rebuildPrefixKeys();
          } else {
            const hitIdx = sgPrefixKeys.indexOf(curKey);
            if (hitIdx >= 0) {
              sgIdx = hitIdx;
              sgHalf = null;
            } else {
              sgWrong = simplifyMoves([m]);
              if (opt.vib && navigator.vibrate) { try { navigator.vibrate(65); } catch {} }
            }
          }
        } else {
          if (curKey !== targetKey) {
            sgWrong = simplifyMoves([m]);
            if (opt.vib && navigator.vibrate) { try { navigator.vibrate(65); } catch {} }
          }
        }
        renderScrambleGuide();
      }

      /* times: truncated to hundredths, like the app */

      function fmt(ms) {
        if (ms === Infinity) return "DNF";
        if (ms == null) return "–";
        let c = Math.floor(ms / 10),
          h = Math.floor(c / 360000),
          m = Math.floor(c / 6000) % 60,
          s = Math.floor(c / 100) % 60,
          d = String(c % 100).padStart(2, "0"),
          p = (n) => String(n).padStart(2, "0");
        return (h ? h + ":" + p(m) + ":" + p(s) : m ? m + ":" + p(s) : s) + "." + d;
      }
      const val = (x) => (x.pen === "dnf" ? Infinity : Math.floor(Math.max(0, Number(x.t) || 0) / 10) * 10 + (x.pen === "+2" ? 2000 : 0)),
        label = (x) => fmt(val(x)) + (x.pen === "+2" ? "+" : "");
      function avg(a, n) {
        if (a.length < n) return null;
        const v = a
            .slice(-n)
            .map(val)
            .sort((x, y) => x - y),
          k = n < 5 ? 0 : Math.ceil(n * 0.05),
          m = v.slice(k, n - k),
          r = m.reduce((x, y) => x + y, 0) / m.length;
        return r === Infinity ? r : Math.floor((r + 5) / 10) * 10;
      }
      let sel = null,
        ac;
      const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
      function seriesOf(pool, n) {
        return pool.map((_, i) => (i < n - 1 ? null : avg(pool.slice(i - n + 1, i + 1), n)));
      }
      function series(n) {
        return seriesOf(S, n);
      }
      function getStatsPool() {
        const m = typeof stSectorMode !== "undefined" ? stSectorMode : "all";
        if (m === "cfop") return S.filter((q) => q && ((q.sc && q.sc.style === "CFOP") || q.spK === 4));
        if (m === "bld") return S.filter((q) => q && ((q.sc && q.sc.style === "3BLD") || q.spK === "bld2" || q.spK === "bld4" || q.dnf));
        return S;
      }
      let solvesDirty = true, statsDirty = true;
      function renderSolvesTab() {
        solvesDirty = false;
        $("empty").hidden = !!S.length;
        renderSolveList();
        $("solveCount").textContent = `${S.length} ${S.length === 1 ? "solve" : "solves"} in this session`;
      }
      function renderStatsTab() {
        statsDirty = false;
        const pool = getStatsPool();
        const last = pool[pool.length - 1],
          vals = pool.map(val),
          ok = vals.filter(Number.isFinite),
          meanVal = mean(ok),
          best = ok.length ? ok.reduce((a, b) => Math.min(a, b), Infinity) : null,
          worst = ok.length ? ok.reduce((a, b) => Math.max(a, b), -Infinity) : null,
          sd = meanVal == null ? null : Math.sqrt(mean(ok.map((v) => (v - meanVal) ** 2))),
          dnf = pool.length - ok.length,
          valid = ok.length;
        const curAo5 = avg(pool, 5), curAo12 = avg(pool, 12);
        $("statsCards").innerHTML = [
          ["Solves", pool.length],
          ["Best single", fmt(best)],
          ["Current Ao5", fmt(curAo5)],
          ["Current Ao12", fmt(curAo12)],
        ]
          .map(([k, v]) => `<div class="stat-card"><small>${k}</small><strong>${v}</strong></div>`)
          .join("");
        let h = `<tr><th>Metric</th><th>Current</th><th>Best</th></tr><tr><td>Single</td><td>${last ? label(last) : "–"}</td><td>${fmt(best)}</td></tr>`;
        for (const n of [3, 5, 12, 50, 100]) {
          const allW = seriesOf(pool, n);
          const windows = allW.filter((v) => v != null);
          const finite = windows.filter(Number.isFinite);
          const cur = windows.length ? windows[windows.length - 1] : null;
          h += `<tr><td>${n === 3 ? "Mo3" : "Ao" + n}</td><td>${fmt(cur)}</td><td>${fmt(finite.length ? Math.min(...finite) : windows.length ? Infinity : null)}</td></tr>`;
        }
        h += `<tr><td>Worst valid single</td><td>–</td><td>${fmt(worst)}</td></tr><tr><td>Mean (valid solves)</td><td>${fmt(meanVal == null ? null : Math.floor((meanVal + 5) / 10) * 10)}</td><td>–</td></tr><tr><td>Std. deviation</td><td>${fmt(sd)}</td><td>–</td></tr><tr><td>Best single · all sessions</td><td>–</td><td>${fmt(pb())}</td></tr><tr><td>DNF</td><td>${dnf}</td><td>–</td></tr><tr><td>Valid solves</td><td>${valid}/${pool.length}</td><td>–</td></tr>`;
        if (opt.goal > 0 && ok.length) {
          const u = ok.filter((v) => v < opt.goal).length;
          h += `<tr><td>Under goal (${fmt(opt.goal)})</td><td>${u}/${ok.length} (${Math.round((u / ok.length) * 100)}%)</td><td>–</td></tr>`;
        }
        $("stats").innerHTML = h;
        drawStatsGraph();
        drawDist();
        if (typeof drawSectorStats === "function") drawSectorStats();
        drawSmartAnalytics();
        drawAccuracy();
        drawFatigue();
        drawPhases();
        drawDnfBreakdown();
        drawWeaknessHeatmap();
        $("legGoal").hidden = !(opt.goal > 0);
      }
      function render(forceAll = false) {
        if (!S.includes(sel)) sel = S[S.length - 1] || null;
        $("right").innerHTML = [
          ["Ao5", avg(S, 5)],
          ["Ao12", avg(S, 12)],
        ]
          .map(([k, v]) => `<div><small>${k}</small>${fmt(v)}</div>`)
          .join("");
        bkInfo();
        {
          const rec = S.slice(-5).reverse();
          $("last5").hidden = !rec.length;
          $("l5row").replaceChildren(
            ...rec.map((q) => {
              const b = document.createElement("button");
              b.textContent = label(q);
              b.onclick = () => { if (typeof selTab === "function") selTab(1); open(q); };
              return b;
            }),
          );
        }
        const sesKeys = Object.keys(D.data);
        $("ses").replaceChildren(...sesKeys.map((k) => new Option(k, k, false, k === D.cur)));
        if ($("sesQuick")) $("sesQuick").replaceChildren(...sesKeys.map((k) => new Option(k, k, false, k === D.cur)));
        solvesDirty = true;
        statsDirty = true;
        if (forceAll || !$("v1").hidden) renderSolvesTab();
        if (forceAll || !$("v2").hidden) renderStatsTab();
      }
      let G = null;
      function drawStatsGraph(pick) {
        const pool = getStatsPool(),
          svg = $("graph"),
          count = Math.min(50, pool.length),
          offset = pool.length - count,
          items = pool.slice(offset),
          single = items.map(val),
          ao = seriesOf(pool, 5).slice(offset);
        const finite = [...single, ...ao].filter(Number.isFinite);
        const gridLeft = 48,
          gridRight = 350,
          gridTop = 18,
          gridBottom = 178;
        if (!finite.length) {
          G = null;
          $("gtip").textContent = "";
          svg.innerHTML =
            '<text x="180" y="105" fill="#9aa4b5" text-anchor="middle" font-size="13">Your graph appears after a valid solve</text>';
          $("graphRange").textContent = "No valid times yet";
          return;
        }
        if (opt.goal > 0) finite.push(opt.goal);
        let lo = Math.min(...finite),
          hi = Math.max(...finite),
          pad = Math.max(1000, (hi - lo) * 0.12);
        lo = Math.max(0, lo - pad);
        hi += pad;
        if (hi <= lo) hi = lo + 1000;
        const y = (v) => gridBottom - ((v - lo) / (hi - lo)) * (gridBottom - gridTop),
          x = (i) => (count <= 1 ? (gridLeft + gridRight) / 2 : gridLeft + (i * (gridRight - gridLeft)) / (count - 1));
        const path = (a) => {
          let d = "",
            active = false;
          a.forEach((v, i) => {
            if (!Number.isFinite(v)) {
              active = false;
              return;
            }
            d += (active ? " L" : " M") + x(i).toFixed(1) + " " + y(v).toFixed(1);
            active = true;
          });
          return d;
        };
        const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
        const grid = ticks
          .map((v) => {
            const yy = y(v);
            return `<line x1="${gridLeft}" y1="${yy}" x2="${gridRight}" y2="${yy}" stroke="#8884"/><text x="${gridLeft - 7}" y="${yy + 3}" fill="#8490a3" font-size="9" text-anchor="end">${fmt(v)}</text>`;
          })
          .join("");
        const xLabels = [0, Math.floor((count - 1) / 2), Math.max(0, count - 1)]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((i) => `<text x="${x(i)}" y="199" fill="#8490a3" font-size="9" text-anchor="middle">${offset + i + 1}</text>`)
          .join("");
        const dots = single
          .map((v, i) =>
            Number.isFinite(v)
              ? `<circle cx="${x(i)}" cy="${y(v)}" r="2.5" fill="currentColor"/>`
              : v === Infinity
                ? `<path d="M${x(i) - 3},${gridBottom - 5} l6,6 m0,-6 l-6,6" stroke="#ff737d" stroke-width="1.8"/>`
                : "",
          )
          .join("");
        const goalLine =
          opt.goal > 0
            ? `<line x1="${gridLeft}" y1="${y(opt.goal)}" x2="${gridRight}" y2="${y(opt.goal)}" stroke-dasharray="5 4" stroke-width="1.4" style="stroke:var(--good)"/><text x="${gridRight}" y="${y(opt.goal) - 4}" font-size="9" text-anchor="end" style="fill:var(--good)">Goal ${fmt(opt.goal)}</text>`
            : "";
        const mk =
          pick == null || pick < 0 || pick >= count
            ? ""
            : `<line x1="${x(pick)}" y1="${gridTop}" x2="${x(pick)}" y2="${gridBottom}" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="3 3"/>` +
              (Number.isFinite(single[pick])
                ? `<circle cx="${x(pick)}" cy="${y(single[pick])}" r="5.5" fill="none" style="stroke:var(--good)" stroke-width="2"/>`
                : "");
        svg.innerHTML =
          grid +
          goalLine +
          `<path d="${path(single)}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>` +
          dots +
          `<path d="${path(ao)}" fill="none" stroke="#f5c84b" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>` +
          xLabels +
          mk;
        $("graphRange").textContent = `Solves ${offset + 1}–${S.length}`;
        G = { count, gl: gridLeft, gr: gridRight };
        const tip = $("gtip");
        if (pick == null || pick < 0 || pick >= count) {
          tip.textContent = "Tap or drag on the graph to inspect a solve";
        } else {
          const q = items[pick],
            b = document.createElement("b"),
            sm = document.createElement("small");
          b.textContent = `#${offset + pick + 1} · ${label(q)}`;
          sm.textContent = q.scr;
          tip.replaceChildren(b, ` · Ao5 ${fmt(ao[pick])}`, sm);
        }
      }
      const gpick = (e) => {
        if (!G) return;
        const r = $("graph").getBoundingClientRect();
        if (!r.width) return;
        const vx = ((e.clientX - r.left) / r.width) * 360;
        drawStatsGraph(G.count <= 1 ? 0 : Math.max(0, Math.min(G.count - 1, Math.round(((vx - G.gl) / (G.gr - G.gl)) * (G.count - 1)))));
      };
      $("graph").onpointerdown = (e) => {
        try {
          $("graph").setPointerCapture(e.pointerId);
        } catch (x) {}
        gpick(e);
      };
      $("graph").onpointermove = (e) => {
        if (e.pointerType === "mouse" || e.buttons) gpick(e);
      };
      function renderSolveList() {
        const term = $("solveSearch").value.trim().toLowerCase(),
          filter = $("solveFilter").value;
        const idx = new Map(S.map((q, i) => [q, i + 1])),
          ok = S.map(val).filter(Number.isFinite),
          bestV = ok.reduce((a, b) => Math.min(a, b), Infinity),
          worstV = ok.reduce((a, b) => Math.max(a, b), -Infinity);
        const matches = S.slice()
          .reverse()
          .filter((q) => {
            const status = q.pen === "+2" ? "plus" : q.pen === "dnf" ? "dnf" : "normal";
            const hay = [label(q), q.scr, q.note || ""].join(" ").toLowerCase();
            return (filter === "all" || filter === status || (filter === "notes" && !!q.note) || (filter === "smart" && !!q.sc)) && (!term || hay.includes(term));
          });
        $("list").replaceChildren(
          ...matches.map((q) => {
            const li = document.createElement("li"),
              b = document.createElement("button"),
              n = document.createElement("span"),
              v = val(q);
            n.className = "n";
            n.textContent = "#" + idx.get(q);
            b.append(n, label(q) + (q.note ? "  •" : ""));
            if (q.sc && q.sc.style) {
              const tg = document.createElement("span");
              tg.className = "s-tag " + (q.sc.style === "CFOP" ? "s-tag-cfop" : "s-tag-3bld");
              tg.textContent = q.sc.style;
              b.append(tg);
            }
            if (Number.isFinite(v)) {
              if (v === bestV) b.classList.add("best");
              else if (v === worstV) b.classList.add("worst");
            }
            if (pick) {
              b.setAttribute("aria-pressed", pick.has(q));
              if (pick.has(q)) b.style.outline = "3px solid currentColor";
            }
            /* hold a time to start selecting; a scroll or early release cancels */
            let hold = 0,
              x = 0,
              y = 0;
            const drop = () => clearTimeout(hold);
            b.style.userSelect = b.style.webkitUserSelect = b.style.webkitTouchCallout = "none";
            b.onpointerdown = (e) => {
              drop();
              if (pick || e.button) return;
              x = e.clientX;
              y = e.clientY;
              hold = setTimeout(() => {
                if (!b.isConnected) return;
                pick = new Set([q]);
                pickUndo = null;
                pickArm = 0;
                if (navigator.vibrate && opt.vib) navigator.vibrate(25);
                renderSolveList();
              }, 500);
            };
            b.onpointermove = (e) => {
              if (Math.hypot(e.clientX - x, e.clientY - y) > 10) drop();
            };
            b.onpointerup = b.onpointercancel = b.onpointerleave = drop;
            b.oncontextmenu = (e) => e.preventDefault();
            b.onclick = () => {
              if (!pick) return open(q);
              pick.has(q) ? pick.delete(q) : pick.add(q);
              renderSolveList();
            };
            li.append(b);
            return li;
          }),
        );
        $("empty").hidden = !!S.length;
        $("noMatches").hidden = !S.length || !!matches.length;
        pickBar(matches);
      }
      /* select several solves and delete them together */
      var pick = null,
        pickUndo = null,
        pickArm = 0;
      function pickBar(shown) {
        let bar = $("pickBar");
        if (!bar) {
          bar = document.createElement("div");
          bar.id = "pickBar";
          bar.className = "row";
          bar.style.flexWrap = "wrap";
          $("list").before(bar);
        }
        const btn = (text, fn) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = text;
          b.onclick = fn;
          return b;
        };
        const redraw = () => {
          pickArm = 0;
          renderSolveList();
        };
        if (!pick) {
          bar.hidden = true;
          bar.replaceChildren();
          return;
        }
        bar.hidden = false;
        /* only what is on screen can be deleted */
        const chosen = shown.filter((q) => pick.has(q));
        const del = btn(pickArm ? `Tap again to delete ${chosen.length}` : `Delete (${chosen.length})`, () => {
          if (!pickArm) {
            pickArm = 1;
            renderSolveList();
            return;
          }
          pickUndo = { s: S, q: chosen };
          for (const q of chosen) S.splice(S.indexOf(q), 1);
          pick = null;
          pickArm = 0;
          sel = null;
          save();
          render();
          T.textContent = "0.00";
        });
        del.disabled = !chosen.length;
        bar.replaceChildren(
          btn("Select all", () => (shown.forEach((q) => pick.add(q)), redraw())),
          del,
          btn("Cancel", () => ((pick = null), redraw())),
        );
      }
      function pb() {
        const v = Object.values(D.data).flat().map(val).filter(isFinite);
        return v.length ? Math.min(...v) : null;
      }
      function open(q) {
        sel = q;
        disarm();
        $("dt").textContent = label(q);
        $("dm").textContent =
          `Solve #${S.indexOf(q) + 1} · ${new Date(q.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`;
        $("ds").textContent = q.scr || "Manual entry (no scramble)";
        $("cs").hidden = !q.scr;
        $("cs").removeAttribute("data-st");
        $("dsp").replaceChildren(
          ...phases(q).map((p) => {
            const d = document.createElement("div"),
              a = document.createElement("span"),
              b = document.createElement("b");
            a.textContent = p.name;
            b.textContent = fmt(p.dur);
            d.append(a, b);
            return d;
          }),
        );
        if ($("d2")) $("d2").classList.toggle("on", q.pen === "+2");
        if ($("dd")) $("dd").classList.toggle("on", q.pen === "dnf");
        $("note").value = q.note || "";
        if (typeof renderDnfSummary === "function") renderDnfSummary(q);
        if (typeof renderSmartTel === "function") renderSmartTel(q);
        $("dlg").open || $("dlg").showModal();
      }
      function tone(f, d) {
        if (opt.call !== "beep" || !ac) return;
        const o = ac.createOscillator();
        o.frequency.value = f;
        o.connect(ac.destination);
        o.start();
        o.stop(ac.currentTime + d);
      }

      /* timer states: idle, insp, run */
      let state = "idle",
        down = false,
        ready = false,
        holdT,
        t0,
        i0,
        raf,
        pen = null,
        skip = false,
        warn = 0,
        spl = [];
      const T = $("t"),
        say = (s) => {
          $("msg").textContent = s;
          $("msg").classList.remove("pb");
        };
      function ui() {
        document.body.classList.toggle("run", state !== "idle");
        $("hint").hidden = state !== "idle";
      }

      function tick() {
        if (state === "run") {
          T.textContent = opt.hide ? "Solving" : fmt(now() - t0);
        } else if (state === "insp") {
          const e = (now() - i0) / 1000;
          if (e > 17) {
            add(0, "dnf");
            return;
          }
          pen = e >= 15 ? "+2" : null;
          if (warn < 1 && e >= 8) {
            warn = 1;
            callOut(8);
          }
          if (warn < 2 && e >= 12) {
            warn = 2;
            callOut(12);
          }
          T.textContent = e >= 15 ? "+2" : Math.ceil(15 - e);
          say(e >= 12 ? "12 seconds" : e >= 8 ? "8 seconds" : "Inspection");
        }
        raf = requestAnimationFrame(tick);
      }
      function add(t, p) {
        cancelAnimationFrame(raf);
        clearTimeout(holdT);
        state = "idle";
        skip = down;
        down = ready = false;
        T.className = "";
        if (opt.call === "say" && "speechSynthesis" in window) speechSynthesis.cancel();
        const old = S.map(val).filter(isFinite),
          x = { t, pen: p, scr, at: Date.now() };
        const sc_n = splitCount(opt.split);
        if (spl.length && spl.length === sc_n - 1) { x.sp = spl; x.spK = opt.split; }
        if (scActive && scMoves.length) {
          const execMs = scExecStart ? Math.max(10, t - scMemoMs) : t;
          // PLL skip: if F2L finished and cube solved before OLL was recorded, OLL finished at solve end
          if (scMs.f2lAt != null && scMs.ollAt == null) {
            const lastT = scMoves[scMoves.length - 1].t;
            scMs.ollAt = scMemoMs + lastT;
            if (!scMs.pllCase) scMs.pllCase = "PLL Skip";
          }
          const cleanMs = {};
          for (const k of ["crossFace", "crossAt", "f2lAt", "f2lPairs", "ollAt", "ollCase", "pllCase", "edgesOnlyAt", "cornersOnlyAt"]) {
            if (scMs[k] !== undefined && scMs[k] !== null) cleanMs[k] = scMs[k];
          }
          const cls = SmartCube.classifySolve({ memoMs: scMemoMs, milestones: cleanMs, moves: scMoves, optSplit: opt.split, stType: opt.st });
          x.sc = {
            ...SmartCube.summarize(scMoves, scMemoMs, execMs, opt.scPause || 700),
            style: cls.style,
            reason: cls.reason,
            ms: cleanMs,
          };
          if (scStartState) x.sc.startState = scStartState;
          if (!x.sp && cls.sp) { x.sp = cls.sp; x.spK = cls.spK; }
          else if (!x.sp && scMemoMs > 0) { x.sp = [scMemoMs]; x.spK = "bld2"; }
        }
        scActive = false; scPhase = "idle"; scMemoMs = 0; scExecStart = 0; scMoves = []; scMs = {}; scStartState = null;
        spl = [];
        S.push(x);
        sel = x;
        save();
        render();
        ui();
        T.textContent = label(x);
        const wins = [];
        if (old.length && val(x) < Math.min(...old)) wins.push("single");
        for (const n of [12, 5]) {
          const cur = avg(S, n);
          if (cur != null && Number.isFinite(cur) && S.length - 1 >= n) {
            const prev = bestAvg(S.slice(0, -1), n);
            if (prev === null || cur < prev) wins.push("Ao" + n);
          }
        }
        const a = avg(S.slice(0, -1), 5),
          d = val(x) - a;
        const baseMsg = wins.length
          ? "New best " + wins.join(" + ") + "!"
          : a != null && isFinite(d)
            ? fmt(Math.abs(d)) + (d < 0 ? " faster" : " slower") + " than your previous Ao5"
            : "";
        const scMsg = x.sc
          ? `${x.sc.style ? x.sc.style + " · " : ""}${x.sc.stm} STM · ${x.sc.tps} TPS${x.sc.style === "3BLD" && x.sc.memo >= 1000 ? " · Memo " + fmt(x.sc.memo) : ""}`
          : "";
        say([baseMsg, scMsg].filter(Boolean).join(" · "));
        if (wins.length) {
          $("msg").classList.add("pb");
          if (opt.vib && navigator.vibrate) navigator.vibrate([40, 60, 40]);
        }
        next();
      }
      function press() {
        if (down || (state === "idle" && !scr)) return;
        down = true;
        prime();
        wakeSync();
        if (state === "run") {
          const el = now() - t0;
          const sn = splitCount(opt.split);
          if (sn >= 2 && spl.length < sn - 1) {
            if (el - (spl.length ? spl[spl.length - 1] : 0) >= 150) {
              spl.push(Math.floor(el / 10) * 10);
              const nm = splitLabels(opt.split, sn);
              say(opt.hide ? "Now: " + nm[spl.length] : nm[spl.length - 1] + " " + fmt(spl[spl.length - 1]) + " · now: " + nm[spl.length]);
            }
            return;
          }
          if (el >= 80) add(Math.floor(el / 10) * 10, pen);
          return;
        }
        if (state === "idle" && opt.insp) return;
        ready = !opt.hold;
        if (state === "idle") {
          T.textContent = "0.00";
          say("");
        }
        if (opt.hold) {
          document.body.classList.add("hold");
          T.className = "wait";
          holdT = setTimeout(() => {
            ready = true;
            T.className = "go";
            if (opt.vib && navigator.vibrate) navigator.vibrate(25);
          }, opt.delay || 500);
        }
      }
      function release() {
        document.body.classList.remove("hold");
        if (!down) {
          skip = false;
          return;
        }
        down = false;
        clearTimeout(holdT);
        if (skip) {
          skip = false;
          return;
        }
        if (state === "idle" && opt.insp) {
          state = "insp";
          i0 = now();
          warn = 0;
          pen = null;
          ui();
          tick();
          return;
        }
        if (!ready) {
          T.className = "";
          if (state === "idle") T.textContent = sel ? label(sel) : "0.00";
          return;
        }
        cancelAnimationFrame(raf);
        T.className = "";
        if (state !== "insp") pen = null;
        else {
          /* judge the penalty from the clock: the screen may not have repainted */
          const e = (now() - i0) / 1000;
          if (e > 17) return add(0, "dnf");
          pen = e >= 15 ? "+2" : null;
        }
        if (typeof resetFreeScramble === "function") resetFreeScramble();
        state = "run";
        ready = false;
        t0 = now();
        spl = [];
        scActive = SmartCube.isConnected();
        scPhase = scActive ? "memo" : "idle";
        scMemoMs = 0;
        scExecStart = 0;
        scMoves = [];
        scMs = {};
        scStartState = null;
        if (scActive) {
          if (!SmartCube.hasHardwareState()) SmartCube.resetToScramble(scr);
          drawState(SmartCube.getState());
          say("Live cube active — turn cube to start");
        }
        if (!scActive) say(splitCount(opt.split) >= 2 ? "Now: " + splitLabels(opt.split, splitCount(opt.split))[0] : "");
        ui();
        tick();
      }
      function disarm() {
        document.body.classList.remove("hold");
        down = ready = false;
        clearTimeout(holdT);
        T.className = "";
      }
      function cancel() {
        if (state === "idle") return;
        if (typeof resetFreeScramble === "function") resetFreeScramble();
        spl = []; scActive = false; scPhase = "idle"; scMemoMs = 0; scExecStart = 0; scMoves = []; scMs = {}; scStartState = null;
        cancelAnimationFrame(raf);
        disarm();
        state = "idle";
        ui();
        T.textContent = "0.00";
        say("Cancelled");
      }
      const PH = {
        2: ["F2L", "Last layer"],
        3: ["Cross + F2L", "OLL", "PLL"],
        4: ["Cross", "F2L", "OLL", "PLL"],
        bld2: ["Memo", "Exec"],
        bld4: ["Corner Memo", "Edge Memo", "Edges", "Corners"],
      };
      const PH_NAME = { 2: "CFOP 2-phase", 3: "CFOP 3-phase", 4: "CFOP 4-phase", bld2: "BLD 2-phase", bld4: "BLD 4-phase" };
      const splitCount = (k) => (PH[k] ? PH[k].length : 0);
      const splitLabels = (k, n) => PH[k] || PH[n] || Array.from({ length: n }, (_, i) => "Phase " + (i + 1));
      let wl = null,
        wlBusy = false;
      function wakeSync() {
        const want = !!opt.wake && !$("v0").hidden && document.visibilityState === "visible";
        if (want) {
          if (!wl && !wlBusy && navigator.wakeLock) {
            wlBusy = true;
            navigator.wakeLock.request("screen").then(
              (l) => {
                wl = l;
                l.addEventListener("release", () => {
                  if (wl === l) wl = null;
                });
                wlBusy = false;
                wakeSync();
              },
              () => {
                wlBusy = false;
              },
            );
          }
        } else if (wl) {
          const l = wl;
          wl = null;
          l.release().catch(() => {});
        }
      }
      document.addEventListener("visibilitychange", wakeSync);
      function prime(force) {
        if (!force && !opt.insp) return;
        try {
          if (opt.call === "beep") {
            ac = ac || new AudioContext();
            ac.resume();
          } else if (opt.call === "say" && "speechSynthesis" in window) {
            const u = new SpeechSynthesisUtterance(" ");
            u.volume = 0;
            speechSynthesis.speak(u);
          }
        } catch (e) {}
      }
      function callOut(n) {
        if (opt.call === "beep") tone(n === 8 ? 660 : 990, n === 8 ? 0.2 : 0.4);
        else if (opt.call === "say" && "speechSynthesis" in window) {
          try {
            speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(n + " seconds");
            u.lang = "en-US";
            u.rate = 1.1;
            speechSynthesis.speak(u);
          } catch (e) {}
        }
      }
      function bestAvg(a, n) {
        let b = null;
        for (let i = n; i <= a.length; i++) {
          const v = avg(a.slice(i - n, i), n);
          if (v != null && Number.isFinite(v) && (b === null || v < b)) b = v;
        }
        return b;
      }

      let scActive = false, scPhase = "idle", scMemoMs = 0, scExecStart = 0, scMoves = [], scMs = {}, scStartState = null;
      let freeArmed = false, freeArmTimer = null, freeMoves = [], freeStartState = null;
      function resetFreeScramble() {
        clearTimeout(freeArmTimer);
        freeArmTimer = null;
        freeArmed = false;
        freeMoves = [];
        freeStartState = null;
      }
      function trackSmartMilestones(ev, el) {
        const m = ev.ms;
        if (!m) return;
        if (ev.solved) {
          const tNow = Math.round(el);
          if (scMs.f2lAt != null && scMs.ollAt == null) {
            scMs.ollAt = tNow;
            scMs.pllCase = "PLL Skip";
          } else if (scMs.crossAt != null && scMs.f2lAt == null) {
            const rec = (scMs.byFace && scMs.crossFace && scMs.byFace[scMs.crossFace]) || {};
            const sa = Array.isArray(rec.slotAt) ? rec.slotAt.slice() : [null, null, null, null];
            for (let si = 0; si < 4; si++) if (sa[si] == null) sa[si] = tNow;
            scMs.f2lAt = tNow;
            scMs.f2lPairs = sa.sort((a, b) => a - b);
            scMs.ollAt = tNow;
            scMs.ollCase = "OLL Skip";
            scMs.pllCase = "PLL Skip";
          }
          return;
        }
        if (!scMs.byFace) scMs.byFace = {};
        if (m.byFace) {
          for (const f of ["U", "D", "F", "B", "R", "L"]) {
            const stF = m.byFace[f];
            if (!stF) continue;
            const rec = (scMs.byFace[f] = scMs.byFace[f] || {});
            if (!rec.slotAt) rec.slotAt = [null, null, null, null];
            if (stF.cross) {
              if (rec.crossAt == null) {
                rec.crossAt = Math.round(el);
                const xCnt = stF.slotCount || 0;
                const xLab = ["Cross", "X-Cross", "XX-Cross", "XXX-Cross", "XXXX-Cross"][Math.min(4, xCnt)];
                if (scMs.crossAt == null) {
                  scMs.crossAt = rec.crossAt;
                  scMs.crossFace = f;
                  if (scMemoMs < 2500) say("CFOP · " + xLab + " " + fmt(el));
                }
              }
              if (rec.f2lAt == null && Array.isArray(stF.slots)) {
                let newlySolved = 0;
                for (let si = 0; si < 4; si++) {
                  if (stF.slots[si]) {
                    if (rec.slotAt[si] == null) {
                      rec.slotAt[si] = Math.round(el);
                      newlySolved++;
                    }
                  } else {
                    rec.slotAt[si] = null;
                  }
                }
                if (newlySolved >= 2 && Math.round(el) > rec.crossAt && scMs.crossFace === f && scMemoMs < 2500) {
                  say("CFOP · " + newlySolved + "× Multislot " + fmt(el));
                }
              }
            }
            if (stF.f2l && rec.f2lAt == null) {
              rec.f2lAt = Math.round(el);
              for (let si = 0; si < 4; si++) if (rec.slotAt[si] == null) rec.slotAt[si] = rec.f2lAt;
              if (scMs.f2lAt == null) {
                scMs.crossFace = f;
                scMs.crossAt = rec.crossAt != null ? rec.crossAt : rec.f2lAt;
                scMs.f2lAt = rec.f2lAt;
                scMs.f2lPairs = rec.slotAt.slice().sort((a, b) => a - b);
                if (typeof SmartCube.identifyOll === "function") scMs.ollCase = SmartCube.identifyOll(ev.state, f);
                if (scMemoMs < 2500) say("CFOP · F2L " + fmt(el) + (scMs.ollCase ? " · " + scMs.ollCase : ""));
              }
            }
            if (stF.oll && rec.ollAt == null) {
              rec.ollAt = Math.round(el);
              if (scMs.crossFace === f && scMs.ollAt == null) {
                scMs.ollAt = rec.ollAt;
                if (typeof SmartCube.identifyPll === "function") scMs.pllCase = SmartCube.identifyPll(ev.state, f);
                if (scMemoMs < 2500) say("CFOP · OLL " + fmt(el) + (scMs.pllCase ? " · " + scMs.pllCase : ""));
              }
            }
          }
        }
        if (scMs.f2lAt == null) {
          const cfSt = scMs.crossFace && m.byFace && m.byFace[scMs.crossFace];
          const midCfopF2l = scMemoMs < 2500 && cfSt && cfSt.cross && (cfSt.slotCount || 0) >= 2;
          if (m.bldEdgesDone && scMs.edgesOnlyAt == null && !midCfopF2l) {
            scMs.edgesOnlyAt = Math.round(el);
            say("3BLD · Edges done " + fmt(el));
          }
          if (m.bldCornersDone && scMs.cornersOnlyAt == null && !midCfopF2l) {
            scMs.cornersOnlyAt = Math.round(el);
            say("3BLD · Corners done " + fmt(el));
          }
        }
      }
      SmartCube.onMove((ev) => {
        if (typeof drawState === "function" && ev.state) drawState(ev.state);
        if (state === "idle") {
          if (opt.scFreeStart && opt.mode !== "type") {
            if (freeArmed) {
              const handScr = freeMoves.join(" ");
              const armedSt = freeStartState ? freeStartState.slice() : null;
              resetFreeScramble();
              if (handScr) scr = handScr;
              scStartState = armedSt && handScr && "" + BLDFilter.run(handScr, BLDFilter.ID) === "" + armedSt ? null : armedSt;
              cancelAnimationFrame(raf);
              disarm();
              pen = null;
              state = "run";
              t0 = now();
              spl = [];
              scActive = true;
              scPhase = "exec";
              scMemoMs = 0;
              scExecStart = ev.t;
              scMoves = [{ m: ev.move, t: 0 }];
              scMs = {};
              say("Free solve · Solving…");
              trackSmartMilestones(ev, 0);
              ui();
              tick();
              if (ev.solved) add(10, pen);
              return;
            }
            if (ev.solved) {
              resetFreeScramble();
              say("Cube solved — scramble freely");
              if (typeof renderScrambleGuide === "function") renderScrambleGuide();
              return;
            }
            freeMoves.push(ev.move);
            clearTimeout(freeArmTimer);
            say("Scrambling… pause 1.5s to arm");
            if (typeof renderScrambleGuide === "function") renderScrambleGuide();
            freeArmTimer = setTimeout(() => {
              freeArmTimer = null;
              if (state === "idle" && opt.scFreeStart && SmartCube.isConnected() && !SmartCube.getStatus().solved) {
                freeArmed = true;
                freeStartState = SmartCube.getState().slice();
                say("✓ Armed — turn cube to start!");
                if (opt.vib && navigator.vibrate) { try { navigator.vibrate(25); } catch {} }
                if (typeof renderScrambleGuide === "function") renderScrambleGuide();
              }
            }, 1500);
            return;
          }
          if (opt.scAutoStart && typeof sgMatched !== "undefined" && sgMatched && opt.mode !== "type" && scr) {
            sgMatched = false;
            cancelAnimationFrame(raf);
            disarm();
            pen = null;
            state = "run";
            t0 = now();
            spl = [];
            scActive = true;
            scPhase = "exec";
            scMemoMs = 0;
            scExecStart = ev.t;
            scMoves = [{ m: ev.move, t: 0 }];
            scMs = {};
            scStartState = null;
            say("Auto-started · Solving…");
            trackSmartMilestones(ev, 0);
            ui();
            tick();
            if (ev.solved) add(10, pen);
            return;
          }
          if (typeof onSmartScrambleMove === "function") onSmartScrambleMove(ev);
          return;
        }
        if (state === "insp") {
          const e = (now() - i0) / 1000;
          if (e > 17) { add(0, "dnf"); return; }
          pen = e >= 15 ? "+2" : null;
          cancelAnimationFrame(raf);
          disarm();
          state = "run";
          t0 = now();
          spl = [];
          scActive = true;
          scPhase = "exec";
          scMemoMs = 0;
          scExecStart = ev.t;
          scMoves = [{ m: ev.move, t: 0 }];
          scMs = {};
          scStartState = null;
          say(pen ? "Inspection +2 · Solving…" : "Solving…");
          trackSmartMilestones(ev, 0);
          ui();
          tick();
          if (ev.solved) add(10, pen);
          return;
        }
        if (state !== "run" || !scActive) return;
        const el = now() - t0;
        if (scPhase === "memo") {
          scPhase = "exec";
          scMemoMs = Math.floor(el / 10) * 10;
          scExecStart = ev.t;
          say(scMemoMs >= 2500 ? "3BLD Memo " + fmt(scMemoMs) + " · Executing…" : "Executing…");
        }
        const mvT = Math.max(0, Math.round(ev.t - scExecStart));
        scMoves.push({ m: ev.move, t: mvT });
        trackSmartMilestones(ev, scMemoMs + mvT);
        if (ev.solved && el >= 80) {
          add(Math.floor(el / 10) * 10, pen);
        }
      });

      function parseTime(str) {
        str = String(str).trim().toLowerCase();
        if (!str) return null;
        if (str === "dnf") return { t: 0, pen: "dnf" };
        let pen = null;
        if (str.endsWith("+")) {
          pen = "+2";
          str = str.slice(0, -1).trim();
        }
        const parts = str.split(":");
        if (parts.length > 3 || !parts.every((x) => /^\d+(\.\d+)?$/.test(x)) || !parts.slice(0, -1).every((x) => /^\d+$/.test(x)))
          return null;
        if (parts.length > 1 && parts.slice(1).some((x) => parseFloat(x) >= 60)) return null;
        let sec = 0;
        for (const x of parts) sec = sec * 60 + parseFloat(x);
        const t = Math.round(sec * 100) * 10;
        return t > 0 && t < 3.6e8 ? { t, pen } : null;
      }
      function setGoalField() {
        $("goal").value = opt.goal > 0 ? fmt(opt.goal) : "";
      }
      $("goal").oninput = (e) => {
        const v = e.target.value.trim();
        if (!v) opt.goal = 0;
        else {
          const r = parseTime(v);
          if (!r || r.pen) {
            $("goalMsg").textContent = "Enter a time like 15 or 14.5";
            return;
          }
          opt.goal = r.t;
        }
        $("goalMsg").textContent = "";
        saved();
        render();
      };
      async function copyText(t) {
        try {
          await navigator.clipboard.writeText(t);
          return true;
        } catch (e) {
          try {
            const a = document.createElement("textarea");
            a.value = t;
            a.style.cssText = "position:fixed;opacity:0";
            (document.querySelector("dialog[open]") || document.body).append(a);
            a.select();
            const ok = document.execCommand("copy");
            a.remove();
            return ok;
          } catch (x) {
            return false;
          }
        }
      }
      function toast(m) {
        let e = document.getElementById("btToast");
        if (!e) {
          e = document.createElement("div");
          e.id = "btToast";
          e.setAttribute("role", "status");
        }
        (document.querySelector("dialog[open]") || document.body).append(e);
        e.textContent = m;
        e.classList.add("on");
        clearTimeout(e._t);
        e._t = setTimeout(() => e.classList.remove("on"), 1500);
      }
      $("cs").onclick = async () => {
        if (!sel || !sel.scr) return;
        const b = $("cs"),
          ok = await copyText(sel.scr);
        b.dataset.st = ok ? "ok" : "err";
        toast(ok ? "Scramble copied" : "Copy blocked");
        clearTimeout(b._t);
        b._t = setTimeout(() => b.removeAttribute("data-st"), 1500);
      };
      (() => {
        const s = $("scr");
        let tm = 0,
          x0 = 0,
          y0 = 0;
        const cancel = () => {
          clearTimeout(tm);
          tm = 0;
          s.classList.remove("lp");
        };
        s.addEventListener("pointerdown", (e) => {
          if (e.button || !scr) return;
          x0 = e.clientX;
          y0 = e.clientY;
          s.classList.add("lp");
          tm = setTimeout(async () => {
            tm = 0;
            s.classList.remove("lp");
            const ok = await copyText(scr);
            if (navigator.vibrate) {
              try {
                navigator.vibrate(25);
              } catch {}
            }
            toast(ok ? "Scramble copied" : "Copy blocked");
          }, 500);
        });
        s.addEventListener("pointermove", (e) => {
          if (tm && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancel();
        });
        ["pointerup", "pointercancel", "pointerleave"].forEach((n) => s.addEventListener(n, cancel));
        s.addEventListener("contextmenu", (e) => e.preventDefault());
      })();
      function phases(q) {
        const sp = Array.isArray(q.sp) && q.sp.every(Number.isFinite) ? q.sp : [];
        if (!sp.length) return [];
        const n = sp.length + 1,
          k = q.spK && PH[q.spK] && PH[q.spK].length === n ? q.spK : q.sc && n === 2 ? "bld2" : n,
          nm = splitLabels(k, n),
          cum = [...sp, Math.floor(q.t / 10) * 10];
        return cum.map((c, i) => ({ name: nm[i], dur: Math.max(0, c - (i ? cum[i - 1] : 0)), key: String(k) }));
      }
      function drawPhases() {
        const by = {};
        for (const q of S) {
          if (q.pen === "dnf") continue;
          const p = phases(q);
          if (p.length) {
            const gk = p[0].key;
            (by[gk] = by[gk] || []).push(p);
          }
        }
        const ks = Object.keys(by);
        $("phCard").hidden = !ks.length;
        if (!ks.length) return;
        const gk = by[String(opt.split)] ? String(opt.split) : ks.sort((a, b) => by[b].length - by[a].length)[0],
          L = by[gk],
          n = L[0].length;
        const avgs = Array.from({ length: n }, (_, i) => L.reduce((a, p) => a + p[i].dur, 0) / L.length),
          tot = avgs.reduce((a, b) => a + b, 0) || 1;
        const lbl = PH_NAME[gk] || `${n} phases`;
        $("phTitle").textContent = `Phase breakdown · ${lbl} · ${L.length} ${L.length === 1 ? "solve" : "solves"}`;
        $("phTable").innerHTML =
          "<tr><th>Phase</th><th>Average</th><th>Share</th><th>Best</th></tr>" +
          avgs
            .map(
              (a, i) =>
                `<tr><td>${L[0][i].name}</td><td>${fmt(Math.round(a / 10) * 10)}</td><td>${Math.round((a / tot) * 100)}%</td><td>${fmt(Math.min(...L.map((p) => p[i].dur)))}</td></tr>`,
            )
            .join("");
      }
      function drawDist() {
        const pool = typeof getStatsPool === "function" ? getStatsPool() : S,
          svg = $("dist"),
          v = pool.map(val).filter(Number.isFinite);
        if (v.length < 2) {
          svg.innerHTML = '<text x="180" y="85" fill="#9aa4b5" text-anchor="middle" font-size="13">Needs at least 2 valid solves</text>';
          $("distNote").textContent = "";
          return;
        }
        const lo = v.reduce((a, b) => Math.min(a, b)),
          hi = v.reduce((a, b) => Math.max(a, b)),
          W = [100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 30000, 60000, 120000, 300000],
          w = W.find((w) => Math.floor(hi / w) - Math.floor(lo / w) < 10) || W[W.length - 1];
        const st = Math.floor(lo / w) * w,
          cnt = Math.floor(hi / w) - Math.floor(lo / w) + 1,
          bins = new Array(cnt).fill(0);
        for (const t of v) bins[Math.floor((t - st) / w)]++;
        const L = 14,
          R = 346,
          T0 = 22,
          B = 140,
          mx = Math.max(...bins),
          bw = (R - L) / cnt,
          lab = (ms) => (w >= 1000 ? fmt(ms).replace(/\.00$/, "") : (ms / 1000).toFixed(w % 100 === 0 ? 1 : 2)),
          k = cnt > 7 ? 2 : 1;
        let h = "";
        bins.forEach((c, i) => {
          if (!c) return;
          const bh = (c / mx) * (B - T0);
          h += `<rect x="${L + i * bw + 2}" y="${B - bh}" width="${bw - 4}" height="${bh}" rx="2" fill="currentColor" fill-opacity=".75"/><text x="${L + i * bw + bw / 2}" y="${B - bh - 4}" font-size="10" text-anchor="middle" fill="currentColor">${c}</text>`;
        });
        for (let i = 0; i <= cnt; i += k)
          h += `<text x="${L + i * bw}" y="${B + 14}" font-size="9" text-anchor="middle" fill="#8490a3">${lab(st + i * w)}</text>`;
        h += `<line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="#8884"/>`;
        if (opt.goal > 0 && opt.goal >= st && opt.goal <= st + cnt * w) {
          const gx = L + ((opt.goal - st) / w) * bw;
          h += `<line x1="${gx}" y1="${T0 - 8}" x2="${gx}" y2="${B}" stroke-dasharray="4 3" stroke-width="1.5" style="stroke:var(--good)"/><text x="${gx}" y="${T0 - 11}" font-size="9" text-anchor="middle" style="fill:var(--good)">Goal ${fmt(opt.goal)}</text>`;
        }
        svg.innerHTML = h;
        $("distNote").textContent = "Bins of " + (w >= 1000 ? w / 1000 + " s" : w + " ms");
      }
      function bkInfo() {
        const total = Object.values(D.data).reduce((n, a) => n + a.length, 0),
          lb = opt.lastBackup || 0,
          sinceBk = total - (opt.lastBackupCount || 0);
        let t;
        if (!lb) t = "Never backed up";
        else {
          const d = Math.floor((Date.now() - lb) / 864e5);
          t = d < 1 ? "Backed up today" : d === 1 ? "Backed up yesterday" : `Backed up ${d} days ago`;
        }
        const stale = total > 0 && (!lb || Date.now() - lb > 14 * 864e5 || sinceBk >= 50);
        $("bkSum").textContent = total ? (sinceBk >= 50 ? `${sinceBk} new solves · back up` : t) : "Copy, export and restore";
        $("bkNote").textContent = total ? t + (sinceBk >= 50 ? ` (${sinceBk} solves since last backup) — download a .json backup soon.` : stale ? " — your solves live only in this browser, so back them up." : ".") : "";
        $("bkSum").classList.toggle("warn", stale);
        $("bkNote").classList.toggle("warn", stale);
      }
      $("addTime").onclick = () => {
        $("mt").value = "";
        $("ms").value = scr || "";
        $("mm").textContent = "";
        $("mdlg").showModal();
        $("mt").focus();
      };
      $("mcancel").onclick = () => $("mdlg").close();
      $("msave").onclick = () => {
        const r = parseTyped($("mt").value);
        if (!r) {
          $("mm").textContent = "Enter digits like 912 (9.12) or 10520 (1:05.20), or DNF.";
          return;
        }
        const x = { t: r.t, pen: r.pen, scr: $("ms").value.trim().replace(/\s+/g, " "), at: Date.now(), note: "", man: true };
        S.push(x);
        sel = x;
        save();
        render();
        $("mdlg").close();
        T.textContent = label(x);
        say("Time added");
        if (x.scr && x.scr === scr) next();
      };
      $("mt").onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          $("msave").click();
        }
      };
      function parseCSV(t) {
        const rows = [];
        let r = [],
          f = "",
          q = false;
        for (let i = 0; i < t.length; i++) {
          const c = t[i];
          if (q) {
            if (c === '"') {
              if (t[i + 1] === '"') {
                f += '"';
                i++;
              } else q = false;
            } else f += c;
          } else if (c === '"') q = true;
          else if (c === ",") {
            r.push(f);
            f = "";
          } else if (c === "\n" || c === "\r") {
            if (c === "\r" && t[i + 1] === "\n") i++;
            r.push(f);
            f = "";
            rows.push(r);
            r = [];
          } else f += c;
        }
        if (f !== "" || r.length) {
          r.push(f);
          rows.push(r);
        }
        return rows;
      }
      function importCsv(t) {
        if (!/[\r\n]/.test(t)) t = t.replace(/\\r\\n/g, "\r\n");
        const rows = parseCSV(t).filter((r) => r.some((c) => c !== "")),
          h = (rows[0] || []).map((c) => c.trim().toLowerCase()),
          ti = h.indexOf("time (ms)");
        if (ti < 0) {
          $("bm").textContent = "That file is not a backup or a CSV exported from this timer.";
          return;
        }
        const pi = h.indexOf("penalty"),
          si = h.indexOf("scramble"),
          ni = h.indexOf("note"),
          di = h.indexOf("date"),
          spi = h.indexOf("splits (ms)"),
          spki = h.indexOf("split type"),
          dnfi = h.indexOf("dnf forensics"),
          sci = h.indexOf("smart cube");
        let n = 0,
          k = 0;
        for (const r of rows.slice(1)) {
          const tt = Number(r[ti]);
          if (!Number.isFinite(tt) || tt < 0) continue;
          const pr = (r[pi] || "").trim().toLowerCase(),
            q = {
              t: Math.floor(tt / 10) * 10,
              pen: pr === "+2" ? "+2" : pr === "dnf" ? "dnf" : null,
              scr: (r[si] || "").trim(),
              note: r[ni] || "",
              at: Date.parse(r[di]),
            };
          if (!Number.isFinite(q.at)) q.at = Date.now() + k++;
          const sp = spi >= 0 ? (r[spi] || "").split(/\s+/).filter(Boolean).map(Number) : [];
          if (sp.length && sp.every(Number.isFinite)) q.sp = sp;
          if (spki >= 0 && r[spki]) {
            const sk = r[spki].trim();
            if (sk === "bld2" || sk === "bld4") q.spK = sk;
            else if (/^[234]$/.test(sk)) q.spK = +sk;
          }
          if (dnfi >= 0 && r[dnfi]) {
            try {
              const parsed = JSON.parse(r[dnfi]);
              if (parsed && typeof parsed === "object") q.dnf = parsed;
            } catch {}
          }
          if (sci >= 0 && r[sci]) {
            try {
              const parsed = JSON.parse(r[sci]);
              if (parsed && typeof parsed === "object") q.sc = parsed;
            } catch {}
          }
          if (!S.some((c) => c.at === q.at && c.t === q.t)) {
            S.push(q);
            n++;
          }
        }
        S.sort((a, b) => a.at - b.at);
        save();
        render();
        $("bm").textContent = `${n} solves imported into “${D.cur}”.`;
      }
      const APPKEYS = ["cube3-opt", "bld-st", "bld-cs", "cube-app-startup", "bld-pt", "bld-drill", "bld-lp"];
      function readLpImages() {
        if (typeof indexedDB === "undefined") return Promise.resolve({});
        return new Promise((resolve) => {
          try {
            const req = indexedDB.open("cubebld-lp-img", 1);
            req.onupgradeneeded = () => {
              if (!req.result.objectStoreNames.contains("imgs")) req.result.createObjectStore("imgs");
            };
            req.onsuccess = () => {
              const db = req.result;
              if (!db.objectStoreNames.contains("imgs")) { db.close(); return resolve({}); }
              const out = {};
              const tx = db.transaction("imgs", "readonly");
              const cur = tx.objectStore("imgs").openCursor();
              cur.onsuccess = () => {
                const c = cur.result;
                if (c) {
                  if (typeof c.value === "string") out[c.key] = c.value;
                  c.continue();
                } else { db.close(); resolve(out); }
              };
              cur.onerror = () => { db.close(); resolve(out); };
            };
            req.onerror = () => resolve({});
          } catch { resolve({}); }
        });
      }
      const SAFE_IMG_URI = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
      function writeLpImages(map) {
        if (typeof indexedDB === "undefined" || !map || typeof map !== "object") return Promise.resolve(0);
        const entries = Object.entries(map).filter(([k, v]) => typeof k === "string" && typeof v === "string" && SAFE_IMG_URI.test(v));
        if (!entries.length) return Promise.resolve(0);
        return new Promise((resolve) => {
          try {
            const req = indexedDB.open("cubebld-lp-img", 1);
            req.onupgradeneeded = () => {
              if (!req.result.objectStoreNames.contains("imgs")) req.result.createObjectStore("imgs");
            };
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction("imgs", "readwrite");
              const st = tx.objectStore("imgs");
              for (const [k, v] of entries) st.put(v, k);
              tx.oncomplete = () => { db.close(); resolve(entries.length); };
              tx.onerror = () => { db.close(); resolve(0); };
            };
            req.onerror = () => resolve(0);
          } catch { resolve(0); }
        });
      }
      function restoreBackup(txt) {
        try {
          const d = JSON.parse(txt),
            list = Object.entries(d.data);
          if (
            !list.length ||
            !list.every(
              ([k, a]) =>
                typeof k === "string" &&
                k.length > 0 &&
                k !== "__proto__" &&
                Array.isArray(a) &&
                a.every(
                  (q) =>
                    q &&
                    typeof q === "object" &&
                    Number.isFinite(q.t) &&
                    q.t >= 0 &&
                    typeof q.scr === "string" &&
                    (!q.pen || q.pen === "+2" || q.pen === "dnf") &&
                    (q.at == null || Number.isFinite(q.at)) &&
                    (q.note == null || typeof q.note === "string"),
                ),
            )
          )
            throw 0;
          let n = 0,
            k = 0;
          for (const [key, a] of list) {
            if (key === "__proto__") continue;
            const cur = Object.prototype.hasOwnProperty.call(D.data, key) ? D.data[key] : (D.data[key] = []);
            for (const q of a) {
              const z = {
                ...q,
                t: Math.floor(q.t / 10) * 10,
                at: Number.isFinite(q.at) ? q.at : Date.now() + k++,
                pen: q.pen || null,
                note: q.note || "",
                sp: Array.isArray(q.sp) && q.sp.every(Number.isFinite) ? q.sp : undefined,
                spK: typeof q.spK === "string" || typeof q.spK === "number" ? q.spK : undefined,
                dnf: q.dnf && typeof q.dnf === "object" ? q.dnf : undefined,
                sc: q.sc && typeof q.sc === "object" ? q.sc : undefined,
              };
              if (!cur.some((c) => c.at === z.at)) cur.push(z) && n++;
            }
            cur.sort((p, q) => p.at - q.at);
          }
          S = D.data[D.cur] = D.data[D.cur] || [];
          save();
          render();
          $("bm").textContent = n + " solves restored";
          let got = 0;
          for (const k of APPKEYS) {
            if (d.app && typeof d.app[k] === "string") {
              try {
                Store.set(k, d.app[k]);
                got++;
              } catch (x) {}
            }
          }
          const imgPromise = d.lpImages ? writeLpImages(d.lpImages) : Promise.resolve(0);
          imgPromise.then((imgCnt) => {
            if (got || imgCnt) {
              $("bm").textContent += (imgCnt ? ` + ${imgCnt} letter-pair images` : "") + (got ? " and settings" : "") + " restored. Reloading…";
              setTimeout(() => (parent !== window ? parent : window).location.reload(), 1200);
            }
          });
        } catch (e) {
          $("bm").textContent = "That is not a complete backup. Paste the whole text and try again.";
        }
      }
      function salvageDamaged(raw) {
        const out = {};
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object" && parsed.data && typeof parsed.data === "object") {
            for (const [k, arr] of Object.entries(parsed.data)) {
              if (k === "__proto__" || !Array.isArray(arr)) continue;
              const good = arr.filter((q) => q && typeof q === "object" && Number.isFinite(Number(q.t)) && typeof q.scr === "string");
              if (good.length) out[k] = good;
            }
            return out;
          }
          if (Array.isArray(parsed)) {
            const good = parsed.filter((q) => q && typeof q === "object" && Number.isFinite(Number(q.t)) && typeof q.scr === "string");
            if (good.length) out.Recovered = good;
            return out;
          }
        } catch {}
        const found = [];
        const re = /\{[^{}]*"t"\s*:\s*\d+[^{}]*"scr"\s*:\s*"[^"]*"[^{}]*\}/g;
        let m;
        while ((m = re.exec(String(raw || "")))) {
          try {
            const q = JSON.parse(m[0]);
            if (q && Number.isFinite(Number(q.t)) && typeof q.scr === "string") found.push(q);
          } catch {}
        }
        if (found.length) out.Recovered = found;
        return out;
      }
      function renderDamagedRecovery() {
        const box = $("dmgBox");
        if (!box) return;
        let keys = [];
        try {
          keys = Store.keys().filter((k) => k.startsWith("cube3-sessions-damaged-")).sort().reverse();
        } catch {}
        box.hidden = !keys.length;
        if (!keys.length) return;
        $("dmgCount").textContent = keys.length + (keys.length === 1 ? " snapshot" : " snapshots");
        const list = $("dmgList");
        list.replaceChildren(
          ...keys.map((k) => {
            const raw = Store.get(k) || "";
            const ts = Number(k.replace("cube3-sessions-damaged-", ""));
            const dt = Number.isFinite(ts) && ts > 1e11 ? new Date(ts).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : k;
            const item = document.createElement("div");
            item.className = "dmg-item";
            const info = document.createElement("div");
            info.textContent = `${dt} · ${(raw.length / 1024).toFixed(1)} KB`;
            const row = document.createElement("div");
            row.className = "row";
            const mkBtn = (label, fn, cls) => {
              const b = document.createElement("button");
              b.type = "button";
              b.textContent = label;
              if (cls) b.className = cls;
              b.onclick = fn;
              return b;
            };
            row.append(
              mkBtn("Inspect", () => {
                $("dmgView").hidden = false;
                $("dmgView").value = raw;
                $("dmgMsg").textContent = "Showing raw snapshot (" + raw.length + " chars).";
              }),
              mkBtn("Copy", async () => {
                const ok = await copyText(raw);
                $("dmgMsg").textContent = ok ? "Snapshot copied." : "Copy blocked.";
              }),
              mkBtn("Repair & restore", () => {
                const salvaged = salvageDamaged(raw);
                const entries = Object.entries(salvaged);
                if (!entries.length) {
                  $("dmgMsg").textContent = "No valid solves could be extracted from this snapshot.";
                  return;
                }
                let added = 0, idx = 0;
                for (const [sn, arr] of entries) {
                  const target = D.data[sn] ? sn : (D.data[sn] = [], sn);
                  const cur = D.data[target];
                  for (const q of arr) {
                    const z = {
                      ...q,
                      t: Math.max(0, Math.floor(Number(q.t) / 10) * 10),
                      at: Number.isFinite(Number(q.at)) ? Number(q.at) : Date.now() + idx++,
                      pen: ["+2", "dnf"].includes(q.pen) ? q.pen : null,
                      note: typeof q.note === "string" ? q.note : "",
                      sp: Array.isArray(q.sp) && q.sp.every(Number.isFinite) ? q.sp : undefined,
                      spK: typeof q.spK === "string" || typeof q.spK === "number" ? q.spK : undefined,
                      dnf: q.dnf && typeof q.dnf === "object" ? q.dnf : undefined,
                      sc: q.sc && typeof q.sc === "object" ? q.sc : undefined,
                    };
                    if (!cur.some((c) => c.at === z.at && c.t === z.t)) { cur.push(z); added++; }
                  }
                  cur.sort((a, b) => a.at - b.at);
                }
                S = D.data[D.cur] = D.data[D.cur] || [];
                save();
                render();
                $("dmgMsg").textContent = `Recovered ${added} ${added === 1 ? "solve" : "solves"} across ${entries.length} ${entries.length === 1 ? "session" : "sessions"}.`;
              }),
              mkBtn("Clear", () => {
                try { Store.remove(k); } catch {}
                $("dmgView").hidden = true;
                $("dmgMsg").textContent = "Snapshot removed.";
                renderDamagedRecovery();
              }, "danger-soft"),
            );
            item.append(info, row);
            return item;
          }),
        );
      }
      $("impBtn").onclick = () => $("imp").click();
      $("imp").onchange = async (e) => {
        const f = e.target.files[0];
        e.target.value = "";
        if (!f) return;
        if (f.size > 2e7) {
          $("bm").textContent = "That file is too large.";
          return;
        }
        try {
          const t = (await f.text()).replace(/^\uFEFF/, "").trim();
          if (t[0] === "{") {
            $("bk").value = t;
            restoreBackup(t);
          } else importCsv(t);
        } catch (x) {
          $("bm").textContent = "Could not read that file.";
        }
      };
      function parseTyped(v) {
        v = String(v).trim();
        const m = v.match(/^(\d{1,7})(\+)?$/);
        if (!m) return parseTime(v);
        const d = m[1],
          cs = +d.slice(-2),
          ss = +(d.slice(-4, -2) || 0),
          mm = +(d.slice(0, -4) || 0);
        if (ss >= 60) return null;
        const t = ((mm * 60 + ss) * 100 + cs) * 10;
        return t > 0 ? { t, pen: m[2] ? "+2" : null } : null;
      }
      $("tt").oninput = () => {
        const r = $("tt").value.trim() ? parseTyped($("tt").value) : null,
          m = $("tmsg");
        m.classList.remove("pb");
        m.textContent = r ? "→ " + (r.pen === "dnf" ? "DNF" : fmt(r.t) + (r.pen === "+2" ? " (+2)" : "")) : "";
      };
      function saveTyped() {
        const r = parseTyped($("tt").value),
          m = $("tmsg");
        if (!scr) {
          m.textContent = "Scramble is still generating… try again in a second.";
          return;
        }
        if (!r) {
          m.textContent = "Enter digits like 912 (9.12) or 10520 (1:05.20), or DNF.";
          return;
        }
        add(r.t, r.pen);
        const g = $("msg");
        m.textContent = label(sel) + (g.textContent ? " · " + g.textContent : "");
        m.classList.toggle("pb", g.classList.contains("pb"));
        $("tt").value = "";
        $("tt").focus();
      }
      $("tsave").onclick = saveTyped;
      $("tt").onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveTyped();
        }
      };
      const timerSurface = $("v0");
      const ignoredTimerTargets = "button, input, textarea, select, #scr, .qs";
      let activePtr = null;
      timerSurface.addEventListener("contextmenu", (e) => {
        if (opt.mode !== "type" && !e.target.closest("input, textarea")) e.preventDefault();
      });
      timerSurface.addEventListener("selectstart", (e) => {
        if (opt.mode !== "type" && !e.target.closest("input, textarea")) e.preventDefault();
      });
      timerSurface.addEventListener(
        "touchstart",
        (e) => {
          if (opt.mode === "type" || e.target.closest(ignoredTimerTargets)) return;
          if (e.cancelable) e.preventDefault();
        },
        { passive: false },
      );
      timerSurface.onpointerdown = (e) => {
        if (opt.mode === "type" || e.button || e.target.closest(ignoredTimerTargets)) return;
        if (activePtr !== null && activePtr !== e.pointerId) return;
        e.preventDefault();
        activePtr = e.pointerId;
        try {
          timerSurface.setPointerCapture(e.pointerId);
        } catch {}
        press();
      };
      timerSurface.onpointerup = (e) => {
        if (activePtr !== null && e.pointerId !== activePtr) return;
        activePtr = null;
        if (down || skip) release();
      };
      timerSurface.onpointercancel = (e) => {
        if (activePtr !== null && e.pointerId !== activePtr) return;
        activePtr = null;
        disarm();
        if (state === "idle") {
          T.textContent = sel ? label(sel) : "0.00";
          say("");
        }
      };
      timerSurface.onlostpointercapture = (e) => {
        if (activePtr !== null && e.pointerId !== activePtr) return;
        activePtr = null;
        if (down) {
          disarm();
          if (state === "idle") T.textContent = sel ? label(sel) : "0.00";
        }
      };
      addEventListener("blur", () => {
        activePtr = null;
        if (down) disarm();
      });
      const onTimer = () => !$("v0").hidden && !$("dlg").open && opt.mode !== "type";
      const typing = (e) =>
        e.target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable);
      addEventListener("keydown", (e) => {
        if (!onTimer() || typing(e)) return;
        if (e.key === "Escape") {
          cancel();
          return;
        }
        if (e.code === "Space") {
          e.preventDefault();
          if (!e.repeat) press();
        }
      });
      addEventListener("keyup", (e) => {
        if (!onTimer() || typing(e)) return;
        if (e.code === "Space") {
          e.preventDefault();
          if (down || skip) release();
        }
      });
      const toggle = (p) => {
        if (!sel) return;
        sel.pen = sel.pen === p ? null : p;
        save();
        render();
        if (S.length && S[S.length - 1] === sel) T.textContent = label(sel);
        $("dt").textContent = label(sel);
        if ($("d2")) $("d2").classList.toggle("on", sel.pen === "+2");
        if ($("dd")) $("dd").classList.toggle("on", sel.pen === "dnf");
        if (typeof renderDnfSummary === "function") renderDnfSummary(sel);
      };
      $("d2").onclick = () => toggle("+2");
      $("dd").onclick = () => toggle("dnf");
      $("close").onclick = () => $("dlg").close();
      if ($("dlgX")) $("dlgX").onclick = () => $("dlg").close();
      $("note").oninput = (e) => {
        sel.note = e.target.value;
        save();
      };
      $("dlg").onclose = render;
      let armed;
      const delText = () => {
        armed = 0;
        $("del").textContent = "Delete";
      };
      $("del").onclick = () => {
        if (!armed) {
          $("del").textContent = "Tap again";
          armed = setTimeout(delText, 2500);
          return;
        }
        clearTimeout(armed);
        delText();
        const i = S.indexOf(sel);
        clearTimeout(undoTimer);
        gone = i >= 0 ? [S, i, sel] : null;
        if (i >= 0) S.splice(i, 1);
        sel = null;
        save();
        $("dlg").close();
        render();
        T.textContent = "0.00";
        say("");
        if (gone) {
          say("Solve deleted");
          if ($("undo")) {
            $("undo").hidden = false;
            undoTimer = setTimeout(() => { if ($("undo")) $("undo").hidden = true; }, 6000);
          }
        }
      };
      $("prev").onclick = (e) => {
        if (past.length) {
          want = null;
          shown = past.pop();
          show(shown);
        }
        e.target.blur();
      };
      $("new").onclick = (e) => {
        next();
        e.target.blur();
      };
      const tabs = [...document.querySelectorAll("nav button")];

      /* ===== DNF Forensics & Visual State Diff ===== */
      function renderDnfSummary(q) {
        const btn = $("dnfBtn"), box = $("dnfSum");
        if (!btn || !box) return;
        const isD = q && q.pen === "dnf";
        btn.hidden = !isD;
        if (!isD || !q.dnf) {
          box.hidden = true;
          box.innerHTML = "";
          return;
        }
        const d = q.dnf;
        const tags = Array.isArray(d.tags) && d.tags.length ? d.tags.join(", ") : "Untagged";
        const cls = d.delta && d.delta.cls ? d.delta.cls : "";
        const fp = d.delta && d.delta.flaggedPairs && d.delta.flaggedPairs.length ? " · Pairs: " + d.delta.flaggedPairs.join(" ") : "";
        box.hidden = false;
        box.innerHTML = `<b>DNF Analysis:</b> ${esc(tags)}${cls ? " · " + esc(cls) : ""}${esc(fp)}${d.delta && d.delta.summary ? "<br><small style='color:var(--dim)'>" + esc(d.delta.summary) + "</small>" : ""}`;
      }

      let dnfDraft = null, dnfEditMode = "flip", dnfSwapPick = null;
      function openDnfAnalyzer(q) {
        if (!q || q.pen !== "dnf") return;
        const prev = q.dnf || {};
        dnfDraft = {
          tags: Array.isArray(prev.tags) ? prev.tags.slice() : [],
          flips: prev.delta && Array.isArray(prev.delta.flips) ? prev.delta.flips.slice() : [],
          twists: prev.delta && Array.isArray(prev.delta.twists) ? prev.delta.twists.map((x) => ({ ...x })) : [],
          eCycles: prev.delta && Array.isArray(prev.delta.eCycles) ? prev.delta.eCycles.map((c) => c.slice()) : [],
          cCycles: prev.delta && Array.isArray(prev.delta.cCycles) ? prev.delta.cCycles.map((c) => c.slice()) : [],
          note: prev.note || "",
        };
        dnfEditMode = "flip";
        dnfSwapPick = null;
        $("dnfMeta").textContent = q.scr ? "Scramble: " + q.scr : "No scramble stored";
        $("dnfMoves").value = "";
        $("dnfNote").value = dnfDraft.note;
        renderDnfModal();
        $("dnfdlg").open || $("dnfdlg").showModal();
      }
      function renderDnfModal() {
        if (!dnfDraft) return;
        $("dnfTags").replaceChildren(
          ...BLDFilter.DNF_TAGS.map((tag) => {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = tag;
            b.classList.toggle("on", dnfDraft.tags.includes(tag));
            b.onclick = () => {
              const i = dnfDraft.tags.indexOf(tag);
              if (i >= 0) dnfDraft.tags.splice(i, 1);
              else dnfDraft.tags.push(tag);
              renderDnfModal();
            };
            return b;
          }),
        );
        for (const b of $("dnfMode").children) b.classList.toggle("on", b.dataset.m === dnfEditMode);
        const list = dnfEditMode === "flip" ? BLDFilter.EDGE_POS : dnfEditMode === "twist" ? BLDFilter.CORN_POS : [...BLDFilter.EDGE_POS, ...BLDFilter.CORN_POS];
        $("dnfPieces").replaceChildren(
          ...list.map((pos) => {
            const b = document.createElement("button");
            b.type = "button";
            let lbl = pos, hit = false;
            if (dnfEditMode === "flip") {
              hit = dnfDraft.flips.includes(pos);
              if (hit) lbl += " ↻";
            } else if (dnfEditMode === "twist") {
              const tw = dnfDraft.twists.find((x) => x.pos === pos);
              if (tw) { hit = true; lbl += tw.dir > 0 ? " +1" : " -1"; }
            } else {
              const inCyc = [...dnfDraft.eCycles, ...dnfDraft.cCycles].some((c) => c.includes(pos));
              hit = inCyc;
              if (dnfSwapPick === pos) b.classList.add("sel");
            }
            b.textContent = lbl;
            if (hit) b.classList.add("hit");
            b.onclick = () => {
              if (dnfEditMode === "flip") {
                const i = dnfDraft.flips.indexOf(pos);
                if (i >= 0) dnfDraft.flips.splice(i, 1);
                else dnfDraft.flips.push(pos);
              } else if (dnfEditMode === "twist") {
                const i = dnfDraft.twists.findIndex((x) => x.pos === pos);
                if (i < 0) dnfDraft.twists.push({ pos, dir: 1 });
                else if (dnfDraft.twists[i].dir > 0) dnfDraft.twists[i].dir = -1;
                else dnfDraft.twists.splice(i, 1);
              } else {
                if (!dnfSwapPick) { dnfSwapPick = pos; }
                else if (dnfSwapPick === pos) { dnfSwapPick = null; }
                else if (dnfSwapPick.length === pos.length) {
                  const arr = pos.length === 2 ? dnfDraft.eCycles : dnfDraft.cCycles;
                  const existing = arr.find((c) => c.includes(dnfSwapPick) || c.includes(pos));
                  if (existing) {
                    if (!existing.includes(pos)) existing.push(pos);
                    else if (!existing.includes(dnfSwapPick)) existing.push(dnfSwapPick);
                  } else arr.push([dnfSwapPick, pos]);
                  dnfSwapPick = null;
                } else {
                  dnfSwapPick = pos;
                }
              }
              renderDnfModal();
            };
            return b;
          }),
        );
        const delta = BLDFilter.classifyDiff(dnfDraft, sel ? sel.scr : "");
        const pairsTxt = delta.flaggedPairs.length ? "<br><b>Correlated memo pairs:</b> " + delta.flaggedPairs.join(", ") : "";
        const letTxt = delta.flaggedLetters.length ? " (letters: " + delta.flaggedLetters.join(" ") + ")" : "";
        $("dnfPreview").innerHTML = `<b>Classification:</b> ${esc(delta.cls)}<br>${esc(delta.summary)}${esc(pairsTxt)}${esc(letTxt)}`;
      }
      if ($("dnfBtn")) {
        $("dnfBtn").onclick = () => openDnfAnalyzer(sel);
        $("dnfMode").onclick = (e) => {
          const b = e.target.closest("button");
          if (!b) return;
          dnfEditMode = b.dataset.m;
          dnfSwapPick = null;
          renderDnfModal();
        };
        $("dnfEval").onclick = () => {
          const mv = $("dnfMoves").value.trim();
          if (!mv || !dnfDraft) return;
          const d = BLDFilter.classifyDiff({ moves: mv }, sel ? sel.scr : "");
          dnfDraft.flips = d.flips;
          dnfDraft.twists = d.twists;
          dnfDraft.eCycles = d.eCycles;
          dnfDraft.cCycles = d.cCycles;
          renderDnfModal();
        };
        $("dnfClear").onclick = () => {
          if (!dnfDraft) return;
          dnfDraft.flips = []; dnfDraft.twists = []; dnfDraft.eCycles = []; dnfDraft.cCycles = [];
          dnfSwapPick = null;
          $("dnfMoves").value = "";
          renderDnfModal();
        };
        $("dnfCancel").onclick = () => $("dnfdlg").close();
        $("dnfSave").onclick = () => {
          if (!sel || !dnfDraft) return;
          const delta = BLDFilter.classifyDiff(dnfDraft, sel.scr || "");
          sel.dnf = { tags: dnfDraft.tags.slice(), delta, note: $("dnfNote").value.trim() };
          save();
          renderDnfSummary(sel);
          render();
          $("dnfdlg").close();
          toast("DNF analysis saved");
        };
      }

      function drawDnfBreakdown() {
        const card = $("dnfCard"), body = $("dnfBody");
        if (!card || !body) return;
        const dnfs = S.filter((q) => q.pen === "dnf");
        card.hidden = !dnfs.length;
        if (!dnfs.length) return;
        const rate = Math.round((dnfs.length / S.length) * 100);
        const half = Math.floor(S.length / 2);
        let trend = "";
        if (S.length >= 6) {
          const r1 = Math.round((S.slice(0, half).filter((q) => q.pen === "dnf").length / half) * 100);
          const r2 = Math.round((S.slice(half).filter((q) => q.pen === "dnf").length / (S.length - half)) * 100);
          trend = ` · Trend: ${r1}% → ${r2}%`;
        }
        $("dnfTitle").textContent = `DNF forensics · ${dnfs.length} DNFs (${rate}%)${trend}`;
        const tagCounts = {}, clsCounts = {}, pairCounts = {};
        let analyzed = 0;
        for (const q of dnfs) {
          if (!q.dnf) continue;
          analyzed++;
          for (const t of q.dnf.tags || []) tagCounts[t] = (tagCounts[t] || 0) + 1;
          const c = q.dnf.delta && q.dnf.delta.cls;
          if (c && c !== "Solved (no diff)") clsCounts[c] = (clsCounts[c] || 0) + 1;
          for (const p of (q.dnf.delta && q.dnf.delta.flaggedPairs) || []) pairCounts[p] = (pairCounts[p] || 0) + 1;
        }
        if (!analyzed) {
          body.innerHTML = '<p class="page-sub">Tap any DNF solve in Solves → Analyze DNF to track root causes and problem letter pairs.</p>';
          return;
        }
        const barList = (obj, title) => {
          const entries = Object.entries(obj).sort((a, b) => b[1] - a[1]);
          if (!entries.length) return "";
          return `<div class="page-sub" style="margin-top:8px;font-weight:700">${title}</div>` +
            entries.map(([k, n]) => {
              const pct = Math.round((n / analyzed) * 100);
              return `<div class="dnf-bar-row"><span>${esc(k)}</span><b>${n} (${pct}%)</b><div class="dnf-bar"><i style="width:${pct}%"></i></div></div>`;
            }).join("");
        };
        const topPairs = Object.entries(pairCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
        body.innerHTML =
          `<div class="page-sub">${analyzed}/${dnfs.length} DNFs analyzed</div>` +
          barList(tagCounts, "Root causes") +
          barList(clsCounts, "State classifications") +
          (topPairs.length
            ? '<div class="page-sub" style="margin-top:8px;font-weight:700">Top DNF-correlated letter pairs</div><div class="dnf-pairs">' +
              topPairs.map(([p, n]) => `<span>${esc(p)} ×${n}</span>`).join("") + "</div>"
            : "");
      }

      /* ===== Smart-Cube Telemetry renderer in Solve details ===== */
      function renderSmartTel(q) {
        const box = $("scTel");
        if (!box) return;
        if (!q || !q.sc) {
          box.hidden = true;
          box.innerHTML = "";
          return;
        }
        const sc = q.sc;
        const isCfop = sc.style === "CFOP";
        const pauses = Array.isArray(sc.pauses) ? sc.pauses : [];
        const pauseTotal = pauses.reduce((a, p) => a + (p.dur || 0), 0);
        const entries = SmartCube.parseLog(sc.log || "");
        const maxT = Math.max(100, sc.exec || (entries.length ? entries[entries.length - 1].t : 100));
        const ms = sc.ms || {};
        const memoOff = sc.memo || 0;
        const execTot = Math.max(10, sc.exec || maxT);

        // 1. Core speed, fluency, wasted-move & L/R hand balance metrics
        let peakTps = sc.tps || 0;
        const winN = entries.length >= 5 ? 5 : entries.length >= 3 ? 3 : 0;
        if (winN) {
          for (let i = winN - 1; i < entries.length; i++) {
            const dt = entries[i].t - entries[i - winN + 1].t;
            if (dt >= 80) {
              const cand = +((winN - 1) / (dt / 1000)).toFixed(2);
              if (cand > peakTps && cand <= 25) peakTps = cand;
            }
          }
        }
        const activeMs = Math.max(10, execTot - pauseTotal);
        const activeTps = sc.stm ? +(sc.stm / (activeMs / 1000)).toFixed(2) : 0;
        const fluency = Math.max(0, Math.min(100, Math.round((activeMs / execTot) * 100)));
        const maxPause = pauses.reduce((b, p) => (!b || (p.dur || 0) > (b.dur || 0) ? p : b), null);
        const dblCnt = entries.filter((e) => e.m.endsWith("2")).length;
        const sliceCnt = entries.filter((e) => /^[MES]/.test(e.m)).length;
        const qtrCnt = Math.max(0, entries.length - dblCnt);

        // Wasted moves: backtracks (R R', U' U, F2 F2) and triple quarter turns (U U U)
        let wasted = 0;
        const invM = (m) => (m.endsWith("2") ? m : m.endsWith("'") ? m[0] : m + "'");
        for (let i = 1; i < entries.length; i++) {
          if (entries[i].m === invM(entries[i - 1].m)) { wasted += 2; i++; }
          else if (i >= 2 && entries[i].m === entries[i - 1].m && entries[i].m === entries[i - 2].m && !entries[i].m.endsWith("2")) {
            wasted += 2;
          }
        }
        let rSide = 0, lSide = 0;
        for (const e of entries) {
          const f = e.m[0];
          if (f === "R" || f === "F") rSide++;
          else if (f === "L" || f === "B") lSide++;
        }
        const rlTot = rSide + lSide;
        const rlTxt = rlTot >= 4 ? ` · R/L ${Math.round((rSide / rlTot) * 100)}/${Math.round((lSide / rlTot) * 100)}%` : "";

        // 2. Session-average deltas, Per-Phase PBs & OLL/PLL case history
        const peers = S.filter((x) => x && x.pen !== "dnf" && x.sc && x.sc.style === sc.style);
        const otherPeers = peers.filter((x) => x !== q);
        const cfopSpansOf = (x) => {
          const m2 = x.sc && x.sc.ms;
          if (!m2 || m2.f2lAt == null) return null;
          const mo = x.sc.memo || 0;
          const ex = Math.max(10, x.sc.exec || 10);
          const c = Math.max(0, (m2.crossAt ?? 0) - mo);
          const f = Math.max(c, m2.f2lAt - mo);
          const o = m2.ollAt != null ? Math.max(f, m2.ollAt - mo) : f;
          return { cross: c, f2l: Math.max(0, f - c), oll: Math.max(0, o - f), pll: Math.max(0, ex - o) };
        };
        const avgOf = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
        const minOf = (arr) => (arr.length ? Math.min(...arr) : null);
        const maxOf = (arr) => (arr.length ? Math.max(...arr) : null);

        const peerCfop = otherPeers.map(cfopSpansOf).filter(Boolean);
        const allCfop = peers.map(cfopSpansOf).filter(Boolean);
        const curCfop = isCfop ? cfopSpansOf(q) : null;
        const avgPhase = {
          cross: avgOf(peerCfop.map((x) => x.cross)),
          f2l: avgOf(peerCfop.map((x) => x.f2l)),
          oll: avgOf(peerCfop.map((x) => x.oll)),
          pll: avgOf(peerCfop.map((x) => x.pll)),
        };
        const pbBadges = [];
        if (peers.length >= 2 && q.pen !== "dnf") {
          const bestTps = maxOf(peers.map((x) => x.sc.tps || 0));
          const bestStm = minOf(peers.map((x) => x.sc.stm || Infinity));
          if (sc.tps && sc.tps >= bestTps) pbBadges.push("PB TPS");
          if (sc.stm && sc.stm <= bestStm) pbBadges.push("Lowest STM");
          const minPos = (arr) => { const p = arr.filter((v) => v > 0); return p.length ? Math.min(...p) : Infinity; };
          if (curCfop && allCfop.length >= 2) {
            if (curCfop.cross > 0 && curCfop.cross <= minPos(allCfop.map((x) => x.cross))) pbBadges.push("PB Cross");
            if (curCfop.f2l > 0 && curCfop.f2l <= minPos(allCfop.map((x) => x.f2l))) pbBadges.push("PB F2L");
            if (curCfop.oll > 0 && curCfop.oll <= minPos(allCfop.map((x) => x.oll))) pbBadges.push("PB OLL");
            if (curCfop.pll > 0 && curCfop.pll <= minPos(allCfop.map((x) => x.pll))) pbBadges.push("PB PLL");
          }
        }
        const deltaHtml = (curMs, avgMs) => {
          if (avgMs == null || curMs == null) return "";
          const d = Math.round(curMs - avgMs);
          if (Math.abs(d) < 30) return "";
          const sign = d < 0 ? "−" : "+";
          return ` <small class="${d < 0 ? "sc-d-ok" : "sc-d-hi"}">${sign}${(Math.abs(d) / 1000).toFixed(2)}</small>`;
        };

        // 3. Per-phase breakdown with between-step Gaps, multi-step speeds & reconstruction lines
        let phaseHtml = "";
        let multiStepHtml = "";
        let stackedBarHtml = "";
        let llHistHtml = "";
        const phRows = [];
        const stepMetrics = [];
        const stepGaps = [];
        const reconLines = [];
        const tlBands = []; // { start, end, col }

        const addRow = (nm, a, b, cls, isFirst = false, isSummary = false, avgRef = null, reconLabel = null) => {
          const dur = Math.max(0, b - a);
          const seg = entries.filter((e) => (isFirst ? e.t >= 0 && e.t <= b : e.t > a && e.t <= b));
          const mCnt = seg.length;
          const pTpsNum = dur >= 50 && mCnt ? +(mCnt / (dur / 1000)).toFixed(1) : null;
          let gapMs = null;
          if (!isFirst && !isSummary && seg.length) {
            const prevEnd = entries.filter((e) => e.t <= a).reduce((mx, e) => Math.max(mx, e.t), a);
            gapMs = Math.max(0, seg[0].t - prevEnd);
            stepGaps.push({ name: nm.replace(/^↳\s*/, ""), gap: gapMs });
          }
          if (!isSummary && pTpsNum != null) stepMetrics.push({ name: nm.replace(/^↳\s*/, ""), tps: pTpsNum, dur, stm: mCnt });
          if (!isSummary && seg.length) {
            reconLines.push(`${seg.map((e) => e.m).join(" ")} // ${reconLabel || nm.replace(/^↳\s*/, "")} (${fmt(Math.floor(dur / 10) * 10)})`);
          }
          const gapTxt = gapMs == null ? "–" : (gapMs / 1000).toFixed(2) + "s";
          const gapCls = gapMs != null && gapMs >= (opt.scPause || 700) ? ' class="sc-gap-hi"' : "";
          const dTag = avgRef != null ? deltaHtml(dur, avgRef) : "";
          phRows.push(`<tr class="${cls}"><td>${esc(nm)}</td><td>${fmt(Math.floor(dur / 10) * 10)}${dTag}</td><td${gapCls}>${gapTxt}</td><td>${mCnt}</td><td>${pTpsNum != null ? pTpsNum.toFixed(1) : "–"}</td></tr>`);
        };

        if (isCfop && ms.f2lAt != null) {
          const cT = Math.max(0, (ms.crossAt ?? 0) - memoOff);
          const fT = Math.max(cT, ms.f2lAt - memoOff);
          const oT = ms.ollAt != null ? Math.max(fT, ms.ollAt - memoOff) : fT;
          tlBands.push(
            { start: 0, end: cT, col: "#38bdf8" },
            { start: cT, end: fT, col: "var(--good)" },
            { start: fT, end: oT, col: "#f5c84b" },
            { start: oT, end: execTot, col: "#a78bfa" },
          );
          const pC = Math.round((cT / execTot) * 100);
          const pF = Math.round(((fT - cT) / execTot) * 100);
          const pO = Math.round(((oT - fT) / execTot) * 100);
          const pP = Math.max(0, 100 - pC - pF - pO);
          stackedBarHtml =
            `<div class="sc-pbar-wrap">` +
            `<div class="sc-pbar">` +
            (pC ? `<i style="width:${pC}%;background:#38bdf8" title="Cross ${pC}%"></i>` : "") +
            (pF ? `<i style="width:${pF}%;background:var(--good)" title="F2L ${pF}%"></i>` : "") +
            (pO ? `<i style="width:${pO}%;background:#f5c84b" title="OLL ${pO}%"></i>` : "") +
            (pP ? `<i style="width:${pP}%;background:#a78bfa" title="PLL ${pP}%"></i>` : "") +
            `</div>` +
            `<div class="sc-pbar-leg"><span><b style="color:#38bdf8">■</b> Cross ${pC}%</span><span><b style="color:var(--good)">■</b> F2L ${pF}%</span><span><b style="color:#f5c84b">■</b> OLL ${pO}%</span><span><b style="color:#a78bfa">■</b> PLL ${pP}%</span></div>` +
            `</div>`;

          const bd = typeof SmartCube !== "undefined" && SmartCube.buildF2lBreakdown
            ? SmartCube.buildF2lBreakdown(ms.crossAt, ms.f2lPairs, memoOff)
            : null;
          if (bd && bd.steps.length) {
            const cStep = bd.steps[0];
            addRow(cStep.label, 0, cStep.end, bd.xCount > 0 ? "ph-c ph-xc" : "ph-c", true, false, avgPhase.cross, cStep.label);
            const pSteps = bd.steps.slice(1);
            if (pSteps.length) {
              addRow("F2L (all)", cStep.end, fT, "ph-f", false, true, avgPhase.f2l);
              for (const ps of pSteps) {
                addRow("↳ " + ps.label, ps.start, ps.end, ps.multi ? "ph-f ph-sub ph-ms" : "ph-f ph-sub", false, false, null, ps.label);
              }
            }
          } else {
            addRow("Cross", 0, cT, "ph-c", true, false, avgPhase.cross, "Cross");
            addRow("F2L", cT, fT, "ph-f", false, false, avgPhase.f2l, "F2L");
          }
          addRow(ms.ollCase ? `OLL (${ms.ollCase})` : "OLL", fT, oT, "ph-o", false, false, avgPhase.oll, ms.ollCase || "OLL");
          addRow(ms.pllCase ? `PLL (${ms.pllCase})` : "PLL", oT, execTot, "ph-p", false, false, avgPhase.pll, ms.pllCase || "PLL");

          const f2lAllMoves = entries.filter((e) => e.t <= fT).length;
          const llMoves = entries.filter((e) => e.t > fT).length;
          const f2lAllTps = fT >= 50 && f2lAllMoves ? (f2lAllMoves / (fT / 1000)).toFixed(1) : "–";
          const llDur = Math.max(0, execTot - fT);
          const llTps = llDur >= 50 && llMoves ? (llMoves / (llDur / 1000)).toFixed(1) : "–";
          const totGap = stepGaps.reduce((a, g) => a + g.gap, 0);
          const avgGap = stepGaps.length ? Math.round(totGap / stepGaps.length) : 0;
          const bestSt = stepMetrics.reduce((b, x) => (!b || x.tps > b.tps ? x : b), null);
          const slowSt = stepMetrics.reduce((b, x) => (!b || x.tps < b.tps ? x : b), null);
          multiStepHtml =
            `<div class="sc-mstep">` +
            `<span><b>Cross+F2L:</b> ${f2lAllTps} TPS (${f2lAllMoves} STM) · <b>LL:</b> ${llTps} TPS (${llMoves} STM)</span>` +
            `<span><b>Step pauses:</b> ${fmt(Math.floor(totGap / 10) * 10)} total (${(avgGap / 1000).toFixed(2)}s avg)</span>` +
            (bestSt && slowSt && bestSt.name !== slowSt.name
              ? `<span><b>Fastest:</b> ${esc(bestSt.name)} (${bestSt.tps} TPS) · <b>Slowest:</b> ${esc(slowSt.name)} (${slowSt.tps} TPS)</span>`
              : "") +
            `</div>`;

          // OLL / PLL case history in session
          const llLines = [];
          if (ms.ollCase && ms.ollCase !== "OLL Skip") {
            const hits = peers.filter((x) => x.sc.ms && x.sc.ms.ollCase === ms.ollCase).map(cfopSpansOf).filter(Boolean);
            if (hits.length) {
              const aO = avgOf(hits.map((x) => x.oll));
              llLines.push(`<span><b>${esc(ms.ollCase)}:</b> ${hits.length}× in session · avg ${fmt(Math.floor(aO / 10) * 10)}</span>`);
            }
          }
          if (ms.pllCase && ms.pllCase !== "PLL Skip") {
            const hits = peers.filter((x) => x.sc.ms && x.sc.ms.pllCase === ms.pllCase).map(cfopSpansOf).filter(Boolean);
            if (hits.length) {
              const aP = avgOf(hits.map((x) => x.pll));
              llLines.push(`<span><b>${esc(ms.pllCase)}:</b> ${hits.length}× in session · avg ${fmt(Math.floor(aP / 10) * 10)}</span>`);
            }
          }
          if (llLines.length) llHistHtml = `<div class="sc-mstep">${llLines.join("")}</div>`;
        } else if (sc.style === "3BLD" && (ms.edgesOnlyAt != null || ms.cornersOnlyAt != null)) {
          const splitT = Math.max(0, (ms.edgesOnlyAt != null ? ms.edgesOnlyAt : ms.cornersOnlyAt) - memoOff);
          const first = ms.edgesOnlyAt != null ? ["Edges", "ph-f", "var(--good)"] : ["Corners", "ph-p", "#a78bfa"];
          const second = ms.edgesOnlyAt != null ? ["Corners", "ph-p", "#a78bfa"] : ["Edges", "ph-f", "var(--good)"];
          tlBands.push({ start: 0, end: splitT, col: first[2] }, { start: splitT, end: execTot, col: second[2] });
          const totBld = (sc.memo || 0) + execTot;
          const pM = Math.round(((sc.memo || 0) / totBld) * 100);
          const p1 = Math.round((splitT / totBld) * 100);
          const p2 = Math.max(0, 100 - pM - p1);
          stackedBarHtml =
            `<div class="sc-pbar-wrap">` +
            `<div class="sc-pbar">` +
            (pM ? `<i style="width:${pM}%;background:#38bdf8" title="Memo ${pM}%"></i>` : "") +
            (p1 ? `<i style="width:${p1}%;background:${first[2]}" title="${first[0]} ${p1}%"></i>` : "") +
            (p2 ? `<i style="width:${p2}%;background:${second[2]}" title="${second[0]} ${p2}%"></i>` : "") +
            `</div>` +
            `<div class="sc-pbar-leg">${pM ? `<span><b style="color:#38bdf8">■</b> Memo ${pM}%</span>` : ""}<span><b style="color:${first[2]}">■</b> ${first[0]} ${p1}%</span><span><b style="color:${second[2]}">■</b> ${second[0]} ${p2}%</span></div>` +
            `</div>`;
          addRow(first[0], 0, splitT, first[1], true, false, null, first[0]);
          addRow(second[0], splitT, execTot, second[1], false, false, null, second[0]);
          if (stepGaps.length) {
            multiStepHtml = `<div class="sc-mstep"><span><b>Transition pause (${first[0]} → ${second[0]}):</b> ${(stepGaps[0].gap / 1000).toFixed(2)}s</span></div>`;
          }
        } else if (entries.length) {
          reconLines.push(entries.map((e) => e.m).join(" "));
        }
        if (phRows.length) {
          phaseHtml = `<div class="sc-tbl-wrap"><table class="sc-ph-tbl"><thead><tr><th>Phase</th><th>Time</th><th>Gap</th><th>STM</th><th>TPS</th></tr></thead><tbody>${phRows.join("")}</tbody></table></div>`;
        }

        // 4. Phase-colored SVG timeline + rolling TPS sparkline
        const W0 = 300, H0 = 40;
        let svg = `<rect x="0" y="20" width="${W0}" height="10" rx="4" fill="var(--panel2)"/>`;
        for (const b of tlBands) {
          const x1 = (b.start / maxT) * W0, w = Math.max(1, ((b.end - b.start) / maxT) * W0);
          svg += `<rect x="${x1.toFixed(1)}" y="20" width="${w.toFixed(1)}" height="10" rx="2" fill="${b.col}" fill-opacity="0.28"/>`;
        }
        for (const p of pauses) {
          const x1 = (p.at / maxT) * W0, w = Math.max(3, (p.dur / maxT) * W0);
          svg += `<rect x="${x1.toFixed(1)}" y="18" width="${w.toFixed(1)}" height="14" rx="2" fill="var(--bad)" fill-opacity="0.78"/>`;
        }
        for (const e of entries) {
          const x = (e.t / maxT) * W0;
          const band = tlBands.find((b) => e.t >= b.start && e.t <= b.end);
          svg += `<line x1="${x.toFixed(1)}" y1="18" x2="${x.toFixed(1)}" y2="32" stroke="${band ? band.col : "var(--good)"}" stroke-width="1.3" stroke-opacity="0.9"/>`;
        }
        // Rolling 4-move TPS curve across top half of timeline (y: 3..16)
        if (entries.length >= 4) {
          const pts = [];
          let mxTps = 1;
          for (let i = 3; i < entries.length; i++) {
            const dt = Math.max(80, entries[i].t - entries[i - 3].t);
            const v = Math.min(20, 3 / (dt / 1000));
            if (v > mxTps) mxTps = v;
            pts.push([(entries[i].t / maxT) * W0, v]);
          }
          const dPath = pts.map(([x, v], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${(16 - (v / mxTps) * 13).toFixed(1)}`).join(" ");
          svg += `<path d="${dPath}" fill="none" stroke="var(--ink)" stroke-opacity="0.65" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
        }

        // 5. Formatted reconstruction (long-press to copy, NO copy button)
        const reconHeader = `// ${label(q)} · ${sc.style || "Solve"}${ms.crossFace ? " (" + ms.crossFace + "-cross)" : ""} · ${sc.stm} STM · ${sc.tps} TPS`;
        const reconScr = q.scr ? `// Scramble: ${q.scr}` : "";
        const reconText = [reconHeader, reconScr, ...reconLines].filter(Boolean).join("\n");
        const reconHtml = reconLines.length
          ? `<details class="sc-recon"><summary>Reconstruction <small>hold to copy</small></summary><pre id="scReconPre">${esc(reconText)}</pre></details>`
          : "";

        const avgStepGap = stepGaps.length ? (stepGaps.reduce((a, g) => a + g.gap, 0) / stepGaps.length / 1000).toFixed(2) + "s" : "–";
        const avgSessionTps = avgOf(otherPeers.map((x) => x.sc.tps || 0));
        const tpsDelta = avgSessionTps != null && sc.tps ? (Math.abs(sc.tps - avgSessionTps) >= 0.15 ? ` <small class="${sc.tps >= avgSessionTps ? "sc-d-ok" : "sc-d-hi"}">${sc.tps >= avgSessionTps ? "+" : "−"}${Math.abs(sc.tps - avgSessionTps).toFixed(1)}</small>` : "") : "";
        const topGridHtml = isCfop
          ? `<div class="sc-tel-grid">` +
            `<div><b>${fmt(sc.exec)}</b><small>Time</small></div>` +
            `<div><b>${sc.tps}${tpsDelta}</b><small>Avg TPS</small></div>` +
            `<div><b>${peakTps}</b><small>Peak TPS</small></div>` +
            `<div><b>${activeTps}</b><small>Active TPS</small></div>` +
            `<div><b>${fluency}%</b><small>Fluency</small></div>` +
            `<div><b>${avgStepGap}</b><small>Avg step gap</small></div>` +
            `<div><b>${sc.stm} / ${sc.qtm}</b><small>STM / QTM</small></div>` +
            `<div><b>${pauses.length} (${fmt(pauseTotal)})</b><small>Pauses</small></div>` +
            `<div><b>${maxPause ? fmt(maxPause.dur) + " #" + maxPause.afterMove : "–"}</b><small>Longest pause</small></div>` +
            `</div>`
          : `<div class="sc-tel-grid">` +
            `<div><b>${fmt(sc.memo)}</b><small>Memo</small></div>` +
            `<div><b>${fmt(sc.exec)}</b><small>Exec</small></div>` +
            `<div><b>${sc.tps}${tpsDelta}</b><small>Avg TPS</small></div>` +
            `<div><b>${peakTps}</b><small>Peak TPS</small></div>` +
            `<div><b>${activeTps}</b><small>Active TPS</small></div>` +
            `<div><b>${fluency}%</b><small>Fluency</small></div>` +
            `<div><b>${sc.stm} / ${sc.qtm}</b><small>STM / QTM</small></div>` +
            `<div><b>${pauses.length} (${fmt(pauseTotal)})</b><small>Pauses</small></div>` +
            `<div><b>${maxPause ? fmt(maxPause.dur) + " #" + maxPause.afterMove : "–"}</b><small>Longest pause</small></div>` +
            `</div>`;

        box.hidden = false;
        const stCls = isCfop ? "cfop" : "3bld";
        const styleBadge = sc.style ? `<div class="sc-style-bar"><span class="sc-pill sc-st-${stCls}">${esc(sc.style)}</span><small>${esc(sc.reason || "")}</small></div>` : "";
        const pbStrip = pbBadges.length ? `<div class="sc-pbs">${pbBadges.map((b) => `<span>★ ${esc(b)}</span>`).join("")}</div>` : "";
        const wastedHtml = wasted ? ` · <b class="sc-d-hi">${wasted} wasted</b>` : ` · 0 wasted`;
        box.innerHTML =
          `<div style="font-weight:700;font-size:12.5px">Smart-cube telemetry</div>` +
          styleBadge +
          pbStrip +
          topGridHtml +
          stackedBarHtml +
          phaseHtml +
          multiStepHtml +
          llHistHtml +
          `<div class="sc-mix">Moves: ${qtrCnt} quarter · ${dblCnt} double${sliceCnt ? " · " + sliceCnt + " slice" : ""}${wastedHtml}${rlTxt}</div>` +
          `<svg class="sc-tl sc-tl-tall" viewBox="0 0 ${W0} ${H0}" role="img" aria-label="Phase timeline and TPS curve">${svg}</svg>` +
          reconHtml +
          ((q.scr || sc.startState) && sc.log ? `<button type="button" id="scReplay">Replay in 3D Solver</button>` : "");

        // Long-press on reconstruction <pre> copies formatted reconstruction cleanly (no copy button!)
        const pre = $("scReconPre");
        if (pre) {
          let lpT = 0, lx = 0, ly = 0;
          const cancelLp = () => { clearTimeout(lpT); lpT = 0; pre.classList.remove("lp"); };
          pre.addEventListener("pointerdown", (e) => {
            if (e.button) return;
            lx = e.clientX; ly = e.clientY;
            pre.classList.add("lp");
            lpT = setTimeout(async () => {
              cancelLp();
              const ok = await copyText(reconText);
              if (opt.vib && navigator.vibrate) { try { navigator.vibrate(25); } catch {} }
              toast(ok ? "Reconstruction copied" : "Copy blocked");
            }, 450);
          });
          pre.addEventListener("pointermove", (e) => { if (lpT && Math.hypot(e.clientX - lx, e.clientY - ly) > 10) cancelLp(); });
          ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => pre.addEventListener(ev, cancelLp));
          pre.addEventListener("contextmenu", (e) => e.preventDefault());
        }

        const rb = $("scReplay");
        if (rb) {
          rb.onclick = () => {
            if (parent !== window && parent.replayInSolver) {
              $("dlg").close();
              parent.replayInSolver(q.scr || "", sc.log, sc.style || "", { time: label(q), stm: sc.stm, tps: sc.tps, memo: sc.memo, exec: sc.exec, reason: sc.reason || "", ms: sc.ms || null, pauses: sc.pauses || [], startState: sc.startState || null });
            } else toast("Open in full app to replay in 3D");
          };
        }
      }
      function drawWeaknessHeatmap() {
        const card = $("weakCard"), body = $("weakBody");
        if (!card || !body) return;
        const map = {};
        const addSig = (key, pts, sig) => {
          const k = String(key || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
          if (!k) return;
          const e = (map[k] = map[k] || { key: k, score: 0, dnf: 0, pause: 0, drill: 0 });
          e.score += pts;
          e[sig]++;
        };

        for (const q of S) {
          if (q.dnf && q.dnf.delta) {
            for (const p of q.dnf.delta.flaggedPairs || []) addSig(p, 35, "dnf");
            for (const l of q.dnf.delta.flaggedLetters || []) addSig(l, 18, "dnf");
          }
        }

        for (const q of S) {
          if (q.sc && Array.isArray(q.sc.pauses) && q.sc.pauses.length && q.sc.stm > 0 && q.scr) {
            try {
              const info = BLDFilter.analyze(q.scr);
              const seq = [...(info.ePairs || []), ...(info.cPairs || [])];
              if (!seq.length) continue;
              for (const p of q.sc.pauses) {
                const frac = Math.max(0, Math.min(0.999, (p.afterMove || 0) / Math.max(1, q.sc.stm)));
                const hit = seq[Math.floor(frac * seq.length)];
                if (hit) addSig(hit, Math.min(30, Math.round((p.dur || 600) / 50)), "pause");
              }
            } catch {}
          }
        }

        try {
          const raw = Store.get("bld-drill");
          const tdb = raw ? JSON.parse(raw) : null;
          if (tdb && tdb.items) {
            for (const [id, r] of Object.entries(tdb.items)) {
              if (!r || !r.seen) continue;
              const acc = r.ok / r.seen;
              const pts = Math.round((1 - acc) * 45 + Math.min(25, (r.avgMs || 0) / 180));
              if (pts >= 8) {
                const clean = String(r.lab || id.split(":").pop()).replace(/\s*\(.*?\)/g, "").trim();
                addSig(clean, pts, "drill");
              }
            }
          }
        } catch {}

        const ranked = Object.values(map).sort((a, b) => b.score - a.score).slice(0, 10);
        card.hidden = !ranked.length;
        if (!ranked.length) return;
        const maxS = Math.max(1, ranked[0].score);
        const top5 = ranked.slice(0, 5).map((x) => x.key);

        let lpMap = {};
        try {
          const rawLp = Store.get("bld-lp");
          const parsedLp = rawLp ? JSON.parse(rawLp) : null;
          if (parsedLp && parsedLp.entries) lpMap = parsedLp.entries;
        } catch {}
        body.innerHTML =
          '<div class="weak-list">' +
          ranked
            .map((x) => {
              const pct = Math.max(12, Math.round((x.score / maxS) * 100));
              const badges = [
                x.dnf ? `<span class="wb wb-dnf">DNF ×${x.dnf}</span>` : "",
                x.pause ? `<span class="wb wb-p">Pause ×${x.pause}</span>` : "",
                x.drill ? `<span class="wb wb-d">Drill</span>` : "",
              ].filter(Boolean).join("");
              const lpE = lpMap[x.key]; const cue = lpE && (lpE.emoji || lpE.w) ? `<span class="wb wb-lp">${lpE.emoji ? esc(lpE.emoji) + " " : ""}${esc(lpE.w || "")}</span>` : "";
              return `<div class="weak-row"><b class="wk-k">${x.key}</b><div class="wk-bar"><i style="width:${pct}%"></i></div><div class="wk-b">${cue}${badges}</div></div>`;
            })
            .join("") +
          "</div>";

        const btn = $("drillWeakBtn");
        if (btn) {
          btn.onclick = () => {
            if (parent !== window && parent.openDrillWeak) {
              parent.openDrillWeak(top5);
            } else {
              opt.flt = { ...BLDFilter.defaultFilter(), on: true, inject: top5[0] };
              apply();
              saved();
              selTab(0);
              next();
              toast("Filtering scrambles for " + top5[0]);
            }
          };
        }
      }

      let SC_G = null;
      function drawSmartAnalytics(pick) {
        const card = $("scStatsCard");
        if (!card) return;
        const scSolves = S.map((q, idx) => ({ q, idx: idx + 1 })).filter(({ q }) => q.sc && q.sc.stm > 0);
        card.hidden = !scSolves.length;
        if (!scSolves.length) return;
        const recent = scSolves.slice(-40);
        const n = recent.length;
        const avgTps = recent.reduce((a, x) => a + (x.q.sc.tps || 0), 0) / n;
        const bestTps = Math.max(...recent.map((x) => x.q.sc.tps || 0));
        const avgStm = recent.reduce((a, x) => a + (x.q.sc.stm || 0), 0) / n;
        const avgQtm = recent.reduce((a, x) => a + (x.q.sc.qtm || x.q.sc.stm || 0), 0) / n;
        const avgMemo = recent.reduce((a, x) => a + (x.q.sc.memo || 0), 0) / n;
        const avgExec = recent.reduce((a, x) => a + (x.q.sc.exec || 0), 0) / n;
        const avgPauses = recent.reduce((a, x) => a + ((x.q.sc.pauses && x.q.sc.pauses.length) || 0), 0) / n;

        $("scStatsTitle").textContent = `Smart-Cube analytics · ${scSolves.length} ${scSolves.length === 1 ? "solve" : "solves"}`;
        $("scKpis").innerHTML = [
          ["Avg TPS", avgTps.toFixed(2)],
          ["Best TPS", bestTps.toFixed(2)],
          ["Avg STM / QTM", `${avgStm.toFixed(1)} / ${avgQtm.toFixed(1)}`],
          ["Avg Pauses", avgPauses.toFixed(1)],
        ].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("");

        const svg = $("scChart");
        const gL = 36, gR = 346, gT = 16, gB = 132;
        const tpsArr = recent.map((x) => x.q.sc.tps || 0);
        const pArr = recent.map((x) => (x.q.sc.pauses && x.q.sc.pauses.length) || 0);
        const maxTps = Math.max(2, ...tpsArr) * 1.15;
        const maxP = Math.max(2, ...pArr);
        const gx = (i) => (n <= 1 ? (gL + gR) / 2 : gL + (i * (gR - gL)) / (n - 1));
        const gyT = (v) => gB - (v / maxTps) * (gB - gT);
        const bw = Math.max(4, Math.min(16, (gR - gL) / Math.max(n, 4) * 0.55));
        const bars = pArr.map((p, i) => {
          if (!p) return "";
          const h = (p / maxP) * (gB - gT) * 0.65;
          return `<rect x="${(gx(i) - bw / 2).toFixed(1)}" y="${(gB - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="rgba(245,200,75,.34)"/>`;
        }).join("");
        const lineD = tpsArr.map((v, i) => `${i === 0 ? "M" : "L"}${gx(i).toFixed(1)} ${gyT(v).toFixed(1)}`).join(" ");
        const areaD = n > 1 ? `${lineD} L${gx(n - 1).toFixed(1)} ${gB} L${gx(0).toFixed(1)} ${gB} Z` : "";
        const dots = tpsArr.map((v, i) => `<circle cx="${gx(i).toFixed(1)}" cy="${gyT(v).toFixed(1)}" r="3" style="fill:var(--good)"/>`).join("");
        const grid = [0, 0.5, 1].map((f) => {
          const yy = gB - f * (gB - gT);
          return `<line x1="${gL}" y1="${yy.toFixed(1)}" x2="${gR}" y2="${yy.toFixed(1)}" stroke="#8883"/><text x="${gL - 5}" y="${(yy + 3).toFixed(1)}" fill="#8490a3" font-size="9" text-anchor="end">${(maxTps * f).toFixed(1)}</text>`;
        }).join("");
        const mk = pick != null && pick >= 0 && pick < n
          ? `<line x1="${gx(pick).toFixed(1)}" y1="${gT}" x2="${gx(pick).toFixed(1)}" y2="${gB}" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="3 3"/><circle cx="${gx(pick).toFixed(1)}" cy="${gyT(tpsArr[pick]).toFixed(1)}" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/>`
          : "";
        svg.innerHTML =
          grid +
          bars +
          (areaD ? `<path d="${areaD}" style="fill:var(--good)" fill-opacity=".12"/>` : "") +
          (n > 1 ? `<path d="${lineD}" fill="none" style="stroke:var(--good)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : "") +
          dots + mk +
          `<text x="${gL}" y="149" fill="#8490a3" font-size="9">Line: TPS · Gold bars: Pauses</text>`;
        SC_G = { n, gL, gR, recent };

        const tip = $("scTip");
        if (pick != null && pick >= 0 && pick < n) {
          const it = recent[pick], sc = it.q.sc;
          tip.textContent = `#${it.idx} · ${sc.tps.toFixed(2)} TPS · ${sc.stm} STM · ${(sc.pauses || []).length} pauses · Memo ${fmt(sc.memo)} / Exec ${fmt(sc.exec)}`;
        } else {
          tip.textContent = "Tap or drag on the chart to inspect a smart-cube solve";
        }

        const totME = avgMemo + avgExec || 1;
        const mPct = Math.round((avgMemo / totME) * 100), ePct = 100 - mPct;
        let pShort = 0, pMed = 0, pLong = 0;
        for (const { q } of recent) {
          for (const p of q.sc.pauses || []) {
            if (p.dur < 1000) pShort++;
            else if (p.dur < 2000) pMed++;
            else pLong++;
          }
        }
        const pTot = pShort + pMed + pLong || 1;
        $("scBars").innerHTML =
          `<div class="sc-ratio"><div class="sc-rlab"><span>Memo ${fmt(Math.round(avgMemo / 10) * 10)} (${mPct}%)</span><span>Exec ${fmt(Math.round(avgExec / 10) * 10)} (${ePct}%)</span></div>` +
          `<div class="sc-rbar"><i class="r-m" style="width:${mPct}%"></i><i class="r-e" style="width:${ePct}%"></i></div></div>` +
          `<div class="sc-pdist"><small>Pause durations (${pShort + pMed + pLong} total)</small><div class="sc-pgrid">` +
          `<div><span>&lt;1.0s</span><div class="lp-mbar"><i style="width:${Math.round((pShort / pTot) * 100)}%"></i></div><b>${pShort}</b></div>` +
          `<div><span>1–2s</span><div class="lp-mbar"><i style="width:${Math.round((pMed / pTot) * 100)}%;background:#f5c84b"></i></div><b>${pMed}</b></div>` +
          `<div><span>2.0s+</span><div class="lp-mbar"><i style="width:${Math.round((pLong / pTot) * 100)}%;background:#ff737d"></i></div><b>${pLong}</b></div>` +
          `</div></div>`;
      }
      if ($("scChart")) {
        const scPick = (e) => {
          if (!SC_G) return;
          const r = $("scChart").getBoundingClientRect();
          if (!r.width) return;
          const vx = ((e.clientX - r.left) / r.width) * 360;
          const i = SC_G.n <= 1 ? 0 : Math.max(0, Math.min(SC_G.n - 1, Math.round(((vx - SC_G.gL) / (SC_G.gR - SC_G.gL)) * (SC_G.n - 1))));
          drawSmartAnalytics(i);
        };
        $("scChart").onpointerdown = (e) => { try { $("scChart").setPointerCapture(e.pointerId); } catch {} scPick(e); };
        $("scChart").onpointermove = (e) => { if (e.pointerType === "mouse" || e.buttons) scPick(e); };
      }

      function drawAccuracy() {
        const card = $("accCard");
        if (!card) return;
        card.hidden = S.length < 3;
        if (S.length < 3) return;
        const okCount = S.filter((q) => q.pen !== "dnf").length;
        const overall = Math.round((okCount / S.length) * 100);
        let curStr = 0, bestStr = 0, curClean = 0, bestClean = 0;
        for (const q of S) {
          if (q.pen !== "dnf") { curStr++; if (curStr > bestStr) bestStr = curStr; }
          else curStr = 0;
          if (!q.pen) { curClean++; if (curClean > bestClean) bestClean = curClean; }
          else curClean = 0;
        }
        const win = S.length >= 25 ? 25 : S.length >= 12 ? 10 : Math.max(2, Math.floor(S.length / 2));
        const pts = [];
        for (let i = win - 1; i < S.length; i++) {
          let c = 0;
          for (let j = i - win + 1; j <= i; j++) if (S[j].pen !== "dnf") c++;
          pts.push((c / win) * 100);
        }
        $("accTitle").textContent = `Consistency & rolling accuracy (Mo${win})`;
        $("accKpis").innerHTML = [
          ["Success rate", overall + "%"],
          ["Current streak", curStr],
          ["Best streak", bestStr],
          ["Clean streak", `${curClean} (best ${bestClean})`],
        ].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("");

        const svg = $("accChart");
        const gL = 36, gR = 346, gT = 14, gB = 98, m = pts.length;
        const gx = (i) => (m <= 1 ? (gL + gR) / 2 : gL + (i * (gR - gL)) / (m - 1));
        const gy = (v) => gB - (v / 100) * (gB - gT);
        const grid = [0, 50, 100].map((v) => {
          const yy = gy(v);
          return `<line x1="${gL}" y1="${yy.toFixed(1)}" x2="${gR}" y2="${yy.toFixed(1)}" stroke="#8883"/><text x="${gL - 5}" y="${(yy + 3).toFixed(1)}" fill="#8490a3" font-size="9" text-anchor="end">${v}%</text>`;
        }).join("");
        const lineD = pts.map((v, i) => `${i === 0 ? "M" : "L"}${gx(i).toFixed(1)} ${gy(v).toFixed(1)}`).join(" ");
        const areaD = m > 1 ? `${lineD} L${gx(m - 1).toFixed(1)} ${gB} L${gx(0).toFixed(1)} ${gB} Z` : "";
        svg.innerHTML =
          grid +
          (areaD ? `<path d="${areaD}" style="fill:var(--good)" fill-opacity=".14"/>` : "") +
          (m > 1 ? `<path d="${lineD}" fill="none" style="stroke:var(--good)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : `<circle cx="${gx(0)}" cy="${gy(pts[0])}" r="4" style="fill:var(--good)"/>`);
      }

      function drawFatigue() {
        const card = $("fatCard"), body = $("fatBody");
        if (!card || !body) return;
        card.hidden = S.length < 6;
        if (S.length < 6) return;
        const defs = S.length >= 11
          ? [["#1–10", 0, 10], ["#11–25", 10, 25], ["#26–50", 25, 50], ["#51+", 50, S.length]]
          : [["#1–5", 0, 5], ["#6+", 5, S.length]];
        const buckets = defs
          .map(([lab, a, b]) => {
            const sl = S.slice(a, b);
            if (!sl.length) return null;
            const ok = sl.map(val).filter(Number.isFinite);
            const avgT = ok.length ? ok.reduce((x, y) => x + y, 0) / ok.length : null;
            const dnfPct = Math.round(((sl.length - ok.length) / sl.length) * 100);
            return { lab, n: sl.length, avgT, dnfPct };
          })
          .filter(Boolean);
        const maxT = Math.max(1, ...buckets.map((b) => b.avgT || 0));
        body.innerHTML =
          '<div class="fat-list">' +
          buckets.map((b) => {
            const w = b.avgT ? Math.max(12, Math.round((b.avgT / maxT) * 100)) : 0;
            return `<div class="fat-row"><b>${b.lab}</b><div class="lp-mbar"><i style="width:${w}%"></i></div><span>${b.avgT ? fmt(Math.round(b.avgT / 10) * 10) : "DNF"} · ${b.dnfPct}% DNF</span></div>`;
          }).join("") +
          "</div>";
      }

      let stSectorMode = "all";
      const CROSS_COL_NAME = { U: "White", D: "Yellow", F: "Green", B: "Blue", R: "Red", L: "Orange" };
      function applyStatsSector() {
        const cfopSec = $("cfopSector"), bldSec = $("bldSector");
        if (cfopSec) cfopSec.hidden = stSectorMode === "bld";
        if (bldSec) bldSec.hidden = stSectorMode === "cfop";
        if ($("stSecSeg")) {
          for (const b of $("stSecSeg").children) {
            const on = b.dataset.v === stSectorMode;
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", on);
          }
        }
      }
      if ($("stSecSeg")) {
        $("stSecSeg").onclick = (e) => {
          const b = e.target.closest("button[data-v]");
          if (!b) return;
          stSectorMode = b.dataset.v;
          applyStatsSector();
          if (typeof renderStatsTab === "function") renderStatsTab();
        };
      }
      function renderCoachList(cardId, bodyId, tips, emptyInfo) {
        const card = $(cardId), body = $(bodyId);
        if (!card || !body) return;
        card.hidden = false;
        if (!tips.length) {
          const e = emptyInfo || { kind: "good", title: "Coaching ready", detail: "Keep logging solves to surface personalized priorities." };
          body.innerHTML = `<div class="coach-item coach-${e.kind}"><div class="coach-hd"><b>${esc(e.title)}</b></div><div class="coach-d">${esc(e.detail)}</div></div>`;
          return;
        }
        tips.sort((a, b) => b.pri - a.pri);
        body.innerHTML = tips.slice(0, 4).map((t) =>
          `<div class="coach-item coach-${t.kind}"><div class="coach-hd"><b>${esc(t.title)}</b></div><div class="coach-d">${esc(t.detail)}</div></div>`
        ).join("");
      }
      function drawSectorStats() {
        applyStatsSector();
        // ---- CFOP Sector ----
        const cfopSolves = S.filter((q) => q && ((q.sc && q.sc.style === "CFOP") || q.spK === 4));
        const cfopOk = cfopSolves.filter((q) => q.pen !== "dnf");
        if ($("cfopSecSub")) $("cfopSecSub").textContent = cfopSolves.length ? `${cfopSolves.length} solve${cfopSolves.length === 1 ? "" : "s"}` : "No CFOP data yet";
        const cfopBody = $("cfopBody");
        if (cfopBody) {
          if (!cfopSolves.length) {
            renderCoachList("cfopCoach", "cfopCoachBody", [], { kind: "focus", title: "0 / 3 CFOP smart-cube solves", detail: "Complete 3+ CFOP smart-cube solves to unlock automated leak & lookahead coaching." });
            cfopBody.innerHTML = '<p class="page-sub">Complete a CFOP smart-cube solve (or 4-phase split) to see Cross / F2L / OLL / PLL averages, F2L pair speeds, slowest OLL/PLL cases, and cross-color stats.</p>';
          } else {
            const times = cfopOk.map(val).filter(Number.isFinite);
            const avgT = times.length ? Math.floor((times.reduce((a, b) => a + b, 0) / times.length) / 10) * 10 : null;
            const bestT = times.length ? Math.min(...times) : null;
            const scList = cfopOk.filter((q) => q.sc);
            const avgTps = scList.length ? (scList.reduce((a, q) => a + (q.sc.tps || 0), 0) / scList.length).toFixed(2) : "–";
            const avgStm = scList.length ? (scList.reduce((a, q) => a + (q.sc.stm || 0), 0) / scList.length).toFixed(1) : "–";
            let xCrossCnt = 0, multiCnt = 0;
            const phAgg = { cross: [], f2l: [], oll: [], pll: [] };
            const pairAgg = [[], [], [], []]; // [{ dur, gap }] per F2L pair order #1..#4
            const ollHist = {}, pllHist = {}, crossColAgg = {};
            for (const q of cfopOk) {
              const m = q.sc && q.sc.ms;
              if (m && m.f2lAt != null) {
                const mo = q.sc.memo || 0, ex = Math.max(10, q.sc.exec || 10);
                const c = Math.max(0, (m.crossAt ?? 0) - mo);
                const f = Math.max(c, m.f2lAt - mo);
                const o = m.ollAt != null ? Math.max(f, m.ollAt - mo) : f;
                const ollDur = Math.max(0, o - f), pllDur = Math.max(0, ex - o);
                phAgg.cross.push(c);
                phAgg.f2l.push(Math.max(0, f - c));
                phAgg.oll.push(ollDur);
                phAgg.pll.push(pllDur);
                const ents = q.sc.log ? SmartCube.parseLog(q.sc.log) : [];
                const gapAfter = (boundary) => {
                  const first = ents.find((e) => e.t > boundary);
                  if (!first) return null;
                  const prev = ents.filter((e) => e.t <= boundary).reduce((mx, e) => Math.max(mx, e.t), boundary);
                  return Math.max(0, first.t - prev);
                };
                if (m.crossFace) {
                  const cn = CROSS_COL_NAME[m.crossFace] || m.crossFace;
                  (crossColAgg[cn] = crossColAgg[cn] || []).push(val(q));
                }
                const bd = SmartCube.buildF2lBreakdown ? SmartCube.buildF2lBreakdown(m.crossAt, m.f2lPairs, mo) : null;
                if (bd) {
                  if (bd.xCount > 0) xCrossCnt++;
                  if (bd.multislots > 0) multiCnt++;
                  let pIdx = bd.xCount;
                  for (const ps of bd.steps.slice(1)) {
                    if (pIdx < 4 && !ps.multi) {
                      pairAgg[pIdx].push({ dur: Math.max(0, ps.end - ps.start), gap: gapAfter(ps.start) });
                    }
                    pIdx += ps.count || 1;
                  }
                }
                if (m.ollCase && m.ollCase !== "OLL Skip") {
                  (ollHist[m.ollCase] = ollHist[m.ollCase] || []).push({ dur: ollDur, gap: gapAfter(f) });
                }
                if (m.pllCase && m.pllCase !== "PLL Skip") {
                  (pllHist[m.pllCase] = pllHist[m.pllCase] || []).push({ dur: pllDur, gap: gapAfter(o) });
                }
              }
            }
            const mAvg = (a) => (a.length ? Math.floor((a.reduce((x, y) => x + y, 0) / a.length) / 10) * 10 : null);
            const mMin = (a) => (a.length ? Math.floor(Math.min(...a) / 10) * 10 : null);
            const totPh = (mAvg(phAgg.cross) || 0) + (mAvg(phAgg.f2l) || 0) + (mAvg(phAgg.oll) || 0) + (mAvg(phAgg.pll) || 0) || 1;
            const phTbl = phAgg.cross.length
              ? `<table class="sc-ph-tbl"><thead><tr><th>Phase</th><th>Avg</th><th>Best</th><th>Share</th></tr></thead><tbody>` +
                [["Cross", phAgg.cross, "ph-c"], ["F2L", phAgg.f2l, "ph-f"], ["OLL", phAgg.oll, "ph-o"], ["PLL", phAgg.pll, "ph-p"]]
                  .map(([nm, arr, cls]) => {
                    const av = mAvg(arr), bs = mMin(arr);
                    return `<tr class="${cls}"><td>${nm}</td><td>${fmt(av)}</td><td>${fmt(bs)}</td><td>${Math.round(((av || 0) / totPh) * 100)}%</td></tr>`;
                  }).join("") +
                `</tbody></table>`
              : "";

            // F2L Pair-by-Pair Averages (#1 -> #4)
            const hasPairs = pairAgg.some((a) => a.length > 0);
            const pairHtml = hasPairs
              ? `<div class="sc-sub-hd">F2L pair averages</div><div class="sc-kpis">` +
                pairAgg.map((arr, idx) => {
                  const avD = mAvg(arr.map((x) => x.dur));
                  const gaps = arr.map((x) => x.gap).filter((g) => g != null);
                  const avG = gaps.length ? (gaps.reduce((a, b) => a + b, 0) / gaps.length / 1000).toFixed(2) + "s gap" : "";
                  return `<div><small>Pair #${idx + 1}</small><b>${fmt(avD)}</b>${avG ? `<small>${avG}</small>` : ""}</div>`;
                }).join("") +
                `</div>`
              : "";

            // Slowest OLL & PLL Cases to practice
            const slowCases = (obj, labelTxt) => {
              const list = Object.entries(obj)
                .map(([k, arr]) => {
                  const av = mAvg(arr.map((x) => x.dur));
                  const gs = arr.map((x) => x.gap).filter((g) => g != null);
                  const gAvg = gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : null;
                  return { k, n: arr.length, av, gAvg };
                })
                .filter((x) => x.av != null)
                .sort((a, b) => b.av - a.av)
                .slice(0, 3);
              if (!list.length) return "";
              return `<div class="sc-mstep"><span><b>Slowest ${labelTxt}:</b> ` +
                list.map((x) => `${esc(x.k)} (${fmt(x.av)}${x.gAvg != null ? " · " + (x.gAvg / 1000).toFixed(2) + "s gap" : ""})`).join(" · ") +
                `</span></div>`;
            };

            // Cross-color breakdown
            const ccList = Object.entries(crossColAgg).sort((a, b) => b[1].length - a[1].length);
            const ccHtml = ccList.length
              ? `<div class="sc-mstep"><span><b>Cross color:</b> ` +
                ccList.map(([c, arr]) => `${esc(c)} ${arr.length}× (${fmt(mAvg(arr))})`).join(" · ") +
                `</span></div>`
              : "";

            cfopBody.innerHTML =
              `<div class="sc-kpis">` +
              `<div><small>Best CFOP</small><b>${fmt(bestT)}</b></div>` +
              `<div><small>Mean CFOP</small><b>${fmt(avgT)}</b></div>` +
              `<div><small>Avg TPS</small><b>${avgTps}</b></div>` +
              `<div><small>Avg STM</small><b>${avgStm}</b></div>` +
              (xCrossCnt || multiCnt ? `<div><small>X-Cross / Multi</small><b>${xCrossCnt} / ${multiCnt}</b></div>` : "") +
              `</div>` +
              phTbl +
              pairHtml +
              slowCases(ollHist, "OLLs") +
              slowCases(pllHist, "PLLs") +
              ccHtml;
            const cfScN = cfopOk.filter((q) => q.sc).length;
            renderCoachList(
              "cfopCoach",
              "cfopCoachBody",
              buildCfopCoaching({ cfopOk, phAgg, pairAgg, ollHist, pllHist }),
              cfScN < 3
                ? { kind: "focus", title: `${cfScN} / 3 CFOP smart-cube solves`, detail: "Complete 3+ CFOP smart-cube solves to unlock personalized phase, lookahead, and LL coaching." }
                : { kind: "good", title: "CFOP metrics look balanced", detail: "Phase splits, fluency, and move efficiency are all within healthy targets—keep pushing TPS." }
            );
          }
        }

        // ---- 3BLD Sector ----
        const bldSolves = S.filter((q) => q && ((q.sc && q.sc.style === "3BLD") || q.spK === "bld2" || q.spK === "bld4" || q.dnf));
        const bldOk = bldSolves.filter((q) => q.pen !== "dnf");
        if ($("bldSecSub")) $("bldSecSub").textContent = bldSolves.length ? `${bldSolves.length} solve${bldSolves.length === 1 ? "" : "s"}` : "No 3BLD data yet";
        const bldBody = $("bldBody");
        if (bldBody) {
          if (!bldSolves.length) {
            renderCoachList("bldCoach", "bldCoachBody", [], { kind: "focus", title: "0 / 3 3BLD solves", detail: "Complete 3+ 3BLD solves to unlock memo/exec balance, parity accuracy, and fatigue coaching." });
            bldBody.innerHTML = '<p class="page-sub">Complete a 3BLD solve (smart cube, BLD split, or DNF forensics) to see Memo/Exec trends, Parity vs. Even accuracy, and execution speed.</p>';
          } else {
            const acc = Math.round((bldOk.length / bldSolves.length) * 100);
            const times = bldOk.map(val).filter(Number.isFinite);
            const bestT = times.length ? Math.min(...times) : null;
            const avgT = times.length ? Math.floor((times.reduce((a, b) => a + b, 0) / times.length) / 10) * 10 : null;
            const memos = [], execs = [], tpsArr = [], trendPts = [];
            let evTot = 0, evOk = 0, parTot = 0, parOk = 0;
            const evTimes = [], parTimes = [];
            const parCache = drawSectorStats._parCache || (drawSectorStats._parCache = new Map());
            if (parCache.size > 2000) parCache.clear();
            for (const q of bldSolves) {
              if (q.scr) {
                let isPar = parCache.get(q.scr);
                if (isPar === undefined) {
                  try { isPar = !!BLDFilter.analyze(q.scr).parity; } catch { isPar = null; }
                  parCache.set(q.scr, isPar);
                }
                if (isPar === false) { evTot++; if (q.pen !== "dnf") { evOk++; evTimes.push(val(q)); } }
                else if (isPar === true) { parTot++; if (q.pen !== "dnf") { parOk++; parTimes.push(val(q)); } }
              }
              if (q.pen !== "dnf") {
                let mMs = null, eMs = null;
                if (q.sc) {
                  if (q.sc.memo > 0) mMs = q.sc.memo;
                  if (q.sc.exec > 0) eMs = q.sc.exec;
                  if (q.sc.tps > 0) tpsArr.push(q.sc.tps);
                } else if (Array.isArray(q.sp) && q.sp.length && (q.spK === "bld2" || q.spK === "bld4")) {
                  mMs = q.spK === "bld4" && q.sp.length >= 2 ? q.sp[1] : q.sp[0];
                  eMs = Math.max(10, q.t - mMs);
                }
                if (mMs != null) memos.push(mMs);
                if (eMs != null) execs.push(eMs);
                if (mMs != null && eMs != null) trendPts.push({ m: mMs, e: eMs });
              }
            }
            const mAvg = (a) => (a.length ? Math.floor((a.reduce((x, y) => x + y, 0) / a.length) / 10) * 10 : null);
            const avgM = mAvg(memos), avgE = mAvg(execs);
            const avgTps = tpsArr.length ? (tpsArr.reduce((a, b) => a + b, 0) / tpsArr.length).toFixed(2) : "–";

            let ratioHtml = "";
            if (avgM != null && avgE != null) {
              const tot = avgM + avgE || 1;
              const pM = Math.round((avgM / tot) * 100), pE = 100 - pM;
              ratioHtml =
                `<div class="sc-pbar-wrap" style="margin-top:8px">` +
                `<div class="sc-pbar"><i style="width:${pM}%;background:#38bdf8"></i><i style="width:${pE}%;background:var(--good)"></i></div>` +
                `<div class="sc-pbar-leg"><span><b style="color:#38bdf8">■</b> Memo ${fmt(avgM)} (${pM}%)</span><span><b style="color:var(--good)">■</b> Exec ${fmt(avgE)} (${pE}%)</span></div>` +
                `</div>`;
            }

            // Parity vs. Even Accuracy & Speed
            const parHtml = (evTot || parTot)
              ? `<div class="sc-mstep" style="margin-top:8px"><span><b>Even:</b> ${evTot ? Math.round((evOk / evTot) * 100) + "% (" + evOk + "/" + evTot + ")" + (evTimes.length ? " · " + fmt(mAvg(evTimes)) : "") : "–"} · <b>Parity:</b> ${parTot ? Math.round((parOk / parTot) * 100) + "% (" + parOk + "/" + parTot + ")" + (parTimes.length ? " · " + fmt(mAvg(parTimes)) : "") : "–"}</span></div>`
              : "";

            // Memo vs. Exec Trend Sparkline (last 25 solves)
            let trendSvg = "";
            const recTr = trendPts.slice(-25);
            if (recTr.length >= 2) {
              const gL = 38, gR = 348, gT = 12, gB = 92, n = recTr.length;
              const mxV = Math.max(1000, ...recTr.flatMap((p) => [p.m, p.e])) * 1.1;
              const gx = (i) => gL + (i * (gR - gL)) / (n - 1);
              const gy = (v) => gB - (v / mxV) * (gB - gT);
              const dM = recTr.map((p, i) => `${i === 0 ? "M" : "L"}${gx(i).toFixed(1)} ${gy(p.m).toFixed(1)}`).join(" ");
              const dE = recTr.map((p, i) => `${i === 0 ? "M" : "L"}${gx(i).toFixed(1)} ${gy(p.e).toFixed(1)}`).join(" ");
              const grid = [0, 0.5, 1].map((f) => {
                const yy = gB - f * (gB - gT);
                return `<line x1="${gL}" y1="${yy.toFixed(1)}" x2="${gR}" y2="${yy.toFixed(1)}" stroke="#8883"/><text x="${gL - 5}" y="${(yy + 3).toFixed(1)}" fill="#8490a3" font-size="9" text-anchor="end">${Math.round((mxV * f) / 1000)}s</text>`;
              }).join("");
              trendSvg =
                `<div class="sc-sub-hd">Memo vs. Exec trend (last ${n})</div>` +
                `<svg class="sc-bld-tr" viewBox="0 0 360 108" role="img" aria-label="Memo vs Exec trend">` +
                grid +
                `<path d="${dM}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
                `<path d="${dE}" fill="none" style="stroke:var(--good)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
                `<text x="${gL}" y="105" fill="#8490a3" font-size="9">Cyan: Memo · Mint: Exec</text></svg>`;
            }

            bldBody.innerHTML =
              `<div class="sc-kpis">` +
              `<div><small>3BLD Success</small><b>${acc}% (${bldOk.length}/${bldSolves.length})</b></div>` +
              `<div><small>Best 3BLD</small><b>${fmt(bestT)}</b></div>` +
              `<div><small>Mean 3BLD</small><b>${fmt(avgT)}</b></div>` +
              `<div><small>Avg Memo</small><b>${fmt(avgM)}</b></div>` +
              `<div><small>Avg Exec</small><b>${fmt(avgE)}</b></div>` +
              `<div><small>Exec TPS</small><b>${avgTps}</b></div>` +
              `</div>` +
              ratioHtml +
              parHtml +
              trendSvg;
            renderCoachList(
              "bldCoach",
              "bldCoachBody",
              buildBldCoaching({ bldSolves, bldOk, avgM, avgE, evTot, evOk, parTot, parOk }),
              bldSolves.length < 3
                ? { kind: "focus", title: `${bldSolves.length} / 3 3BLD solves`, detail: "Complete 3+ 3BLD solves to unlock memo/exec balance, parity accuracy, and DNF coaching." }
                : { kind: "good", title: "3BLD metrics look balanced", detail: "Accuracy, memo/exec split, and parity consistency are steady—keep logging solves for deeper trends." }
            );
          }
        }
      }

      const selTab = (i) => {
        disarm();
        tabs.forEach((c, j) => {
          c.setAttribute("aria-selected", i === j);
          $("v" + j).hidden = i !== j;
        });
        if (i === 1 && solvesDirty) renderSolvesTab();
        if (i === 2 && statsDirty) renderStatsTab();
        wakeSync();
        const s = document.querySelector("section:not([hidden])");
        if (s) s.scrollTop = 0;
      };
      tabs.forEach(
        (b, i) =>
          (b.onclick = () => {
            selTab(i);
            b.blur();
          }),
      );
      /* swipe left/right (touch or pen) to move between Timer, Solves, Stats, Settings */
      let sw = null;
      const noSwipe = "#graph, input, textarea, select, dialog";
      document.addEventListener(
        "pointerdown",
        (e) => {
          sw =
            e.pointerType === "mouse" ||
            !e.isPrimary ||
            state !== "idle" ||
            document.querySelector("dialog[open]") ||
            e.target.closest(noSwipe)
              ? null
              : { x: e.clientX, y: e.clientY, id: e.pointerId };
        },
        true,
      );
      document.addEventListener(
        "pointermove",
        (e) => {
          if (!sw || e.pointerId !== sw.id) return;
          const dx = e.clientX - sw.x,
            dy = e.clientY - sw.y;
          if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx)) {
            sw = null;
            return;
          }
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          sw = null;
          const cur = tabs.findIndex((b) => b.getAttribute("aria-selected") === "true"),
            ni = cur + (dx < 0 ? 1 : -1);
          if (ni < 0 || ni >= tabs.length) return;
          selTab(ni);
          if (cur === 0) {
            T.textContent = sel ? label(sel) : "0.00";
            say("");
          }
        },
        true,
      );
      document.addEventListener(
        "pointerup",
        () => {
          sw = null;
        },
        true,
      );
      document.addEventListener(
        "pointercancel",
        () => {
          sw = null;
        },
        true,
      );
      $("copy").onclick = async (e) => {
        const b = e.currentTarget,
          ok = await copyText(S.map((q, i) => `${i + 1}. ${label(q)}  ${q.scr}${q.note ? "  (" + q.note + ")" : ""}`).join("\n"));
        b.dataset.st = ok ? "ok" : "err";
        b.textContent = ok ? "Copied" : "Copy was blocked";
        toast(ok ? "All times copied" : "Copy blocked");
        clearTimeout(b._t);
        b._t = setTimeout(() => {
          b.textContent = "Copy all times";
          b.removeAttribute("data-st");
        }, 2000);
      };
      let gone, undoTimer;
      if ($("undo")) $("undo").onclick = () => {
        if (!gone || gone[0] !== S) return;
        const [a, i, q] = gone;
        a.splice(Math.min(i, a.length), 0, q);
        sel = q;
        gone = null;
        clearTimeout(undoTimer);
        save();
        render();
        T.textContent = label(q);
        say("");
        if ($("undo")) $("undo").hidden = true;
      };
      function use(k) {
        dsReset();
        $("sm").textContent = "";
        save();
        clearTimeout(undoTimer);
        gone = null;
        if ($("undo")) $("undo").hidden = true;
        D.cur = k;
        S = Object.prototype.hasOwnProperty.call(D.data, k) ? D.data[k] : (D.data[k] = []);
        sel = null;
        save();
        render();
        T.textContent = "0.00";
        say("");
      }
      $("ses").onchange = (e) => use(e.target.value);
      if ($("sesQuick")) $("sesQuick").onchange = (e) => use(e.target.value);
      $("add").onclick = () => {
        const k = $("sn").value.trim();
        if (!k || k === "__proto__" || k === "prototype") return;
        $("sn").value = "";
        use(k);
      };
      $("renameSession").onclick = () => {
        $("rn").value = D.cur;
        $("rm").textContent = "";
        $("rdlg").showModal();
        $("rn").select();
      };
      $("rcancel").onclick = () => $("rdlg").close();
      $("rsave").onclick = () => {
        const old = D.cur,
          name = $("rn").value.trim();
        if (!name || name === "__proto__" || name === "prototype") {
          $("rm").textContent = "Enter a valid name.";
          return;
        }
        if (name === old) {
          $("rdlg").close();
          return;
        }
        if (Object.prototype.hasOwnProperty.call(D.data, name)) {
          $("rm").textContent = "A session with that name already exists.";
          return;
        }
        D.data[name] = D.data[old];
        delete D.data[old];
        D.cur = name;
        S = D.data[name];
        save();
        render();
        $("rdlg").close();
        $("sm").textContent = "Session renamed.";
      };
      $("rn").onkeydown = (e) => {
        if (e.key === "Enter") $("rsave").click();
      };
      let dsT = 0;
      const dsReset = () => {
        clearTimeout(dsT);
        dsT = 0;
        $("deleteSession").textContent = "Delete session";
      };
      $("deleteSession").onclick = () => {
        if (Object.keys(D.data).length <= 1) {
          $("sm").textContent = "You need to keep at least one session.";
          return;
        }
        if (!dsT) {
          $("deleteSession").textContent = "Tap again to delete";
          $("sm").textContent = `This deletes “${D.cur}” and its ${S.length} solves.`;
          dsT = setTimeout(() => {
            dsReset();
            $("sm").textContent = "";
          }, 3000);
          return;
        }
        dsReset();
        delete D.data[D.cur];
        D.cur = Object.keys(D.data)[0];
        S = D.data[D.cur] || [];
        sel = null;
        save();
        render();
        T.textContent = "0.00";
        say("Session deleted");
        $("sm").textContent = "Session deleted.";
      };
      $("exportCsv").onclick = () => {
        const esc = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
        const rows = [
          ["Solve", "Time (ms)", "Displayed time", "Penalty", "Scramble", "Note", "Date", "Splits (ms)", "Split type", "DNF Forensics", "Smart Cube"],
          ...S.map((q, i) => [
            i + 1,
            q.t,
            label(q),
            q.pen || "",
            q.scr,
            q.note || "",
            new Date(q.at).toISOString(),
            Array.isArray(q.sp) ? q.sp.join(" ") : "",
            q.spK != null ? String(q.spK) : "",
            q.dnf ? JSON.stringify(q.dnf) : "",
            q.sc ? JSON.stringify(q.sc) : "",
          ]),
        ];
        const csv = rows.map((r) => r.map(esc).join(",")).join("\r\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" }),
          url = URL.createObjectURL(blob),
          a = document.createElement("a");
        a.href = url;
        a.download = (D.cur.replace(/[^a-z0-9-_]+/gi, "_") || "session") + "_solves.csv";
        a.click();
        URL.revokeObjectURL(url);
        $("bm").textContent = "CSV exported.";
      };
      $("solveSearch").oninput = renderSolveList;
      $("solveFilter").onchange = renderSolveList;
      $("back").onclick = async () => {
        opt.lastBackup = Date.now();
        opt.lastBackupCount = Object.values(D.data).reduce((n, a) => n + a.length, 0);
        save();
        const app = {};
        for (const k of APPKEYS) {
          try {
            const v = Store.get(k);
            if (v !== null) app[k] = v;
          } catch (x) {}
        }
        const t = JSON.stringify({ ...D, app });
        bkInfo();
        $("bk").value = t;
        try {
          await navigator.clipboard.writeText(t);
          $("bm").textContent = "Backup copied. Save it somewhere safe.";
        } catch (e) {
          $("bk").select();
          $("bm").textContent = "Select the text and copy it.";
        }
      };
      $("rest").onclick = () => restoreBackup($("bk").value);
      if ($("dlBack")) {
        $("dlBack").onclick = async () => {
          opt.lastBackup = Date.now();
          opt.lastBackupCount = Object.values(D.data).reduce((n, a) => n + a.length, 0);
          save();
          const app = {};
          for (const k of APPKEYS) {
            try { const v = Store.get(k); if (v !== null) app[k] = v; } catch {}
          }
          const lpImages = await readLpImages();
          const imgCount = Object.keys(lpImages).length;
          const payload = imgCount ? { ...D, app, lpImages } : { ...D, app };
          const json = JSON.stringify(payload);
          const blob = new Blob([json], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob), a = document.createElement("a");
          a.href = url;
          a.download = "cubebld_backup_" + new Date().toISOString().slice(0, 10) + ".json";
          a.click();
          URL.revokeObjectURL(url);
          bkInfo();
          $("bm").textContent = "Backup JSON downloaded (includes solves, settings, drills, letter pairs" + (imgCount ? ` & ${imgCount} custom images` : "") + ").";
        };
      }
      if ($("accCol")) {
        $("accCol").onclick = (e) => {
          const b = e.target.closest("button[data-v]");
          if (!b) return;
          opt.accent = b.dataset.v;
          apply();
          saved();
        };
      }
      const DEF = {
        insp: false,
        hold: true,
        hide: false,
        delay: 500,
        th: "dark",
        accent: "mint",
        ts: 1,
        ss: 20,
        cube: true,
        avgs: true,
        st: "all",
        len: 0,
        mode: "timer",
        call: "off",
        wake: true,
        vib: true,
        split: 0,
        goal: 0,
        flt: BLDFilter.defaultFilter(),
        scProto: "auto",
        scMac: "CC:A3:00:00:0C:41",
        scAutoStart: false,
        scFreeStart: false,
        scPause: 700,
      };
      if (opt.call === undefined) opt.call = opt.beep ? "beep" : "off";
      for (const k in DEF) if (opt[k] === undefined) opt[k] = DEF[k];
      if (!["off", "beep", "say"].includes(opt.call)) opt.call = "off";
      if (![0, 2, 3, 4, "bld2", "bld4"].includes(opt.split)) opt.split = 0;
      if (!["all", "e", "c"].includes(opt.st)) opt.st = "all";
      opt.len = Number.isInteger(Number(opt.len)) && opt.len >= 0 && opt.len <= 100 ? Number(opt.len) : 0;
      opt.delay = Number(opt.delay) > 0 ? Number(opt.delay) : 500;
      if (!["timer", "type"].includes(opt.mode)) opt.mode = "timer";
      opt.goal = Number(opt.goal) > 0 ? Number(opt.goal) : 0;
      opt.flt = BLDFilter.sanitizeFilter(opt.flt);
      let pill;
      const saved = () => {
        save();
        wakeSync();
        $("svp").classList.add("on");
        clearTimeout(pill);
        pill = setTimeout(() => $("svp").classList.remove("on"), 900);
      };
      function apply() {
        const r = document.documentElement;
        r.dataset.theme = opt.th;
        r.dataset.accent = opt.accent || "mint";
        if ($("accCol")) for (const b of $("accCol").children) { const on = b.dataset.v === (opt.accent || "mint"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
        r.style.setProperty("--ts", opt.ts);
        r.style.setProperty("--ss", opt.ss + "px");
        $("net").style.display = opt.cube ? "" : "none";
        $("right").hidden = !opt.avgs;
        for (const k of ["insp", "hold", "hide", "wake", "vib", "cube", "avgs"]) $(k).checked = opt[k];
        $("ts").value = opt.ts;
        $("ss").value = opt.ss;
        $("len").value = opt.len;
        $("len").disabled = opt.st !== "all";
        for (const b of $("qst").children) {
          const on = b.dataset.v === opt.st;
          b.classList.toggle("on", on);
          b.setAttribute("aria-pressed", on);
        }
        $("pad").hidden = opt.mode === "type";
        $("typebox").hidden = opt.mode !== "type";
        for (const k of ["delay", "th", "st", "call", "split", "mode"])
          for (const b of $(k).children) {
            const on = b.dataset.v === String(opt[k]);
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", on);
          }
              if ($("tFltOn")) {
          const f = (opt.flt = BLDFilter.sanitizeFilter(opt.flt));
          $("tFltOn").checked = !!f.on;
          $("tFltPar").value = f.parity;
          $("tFltTw").value = f.twists;
          $("tFltFl").value = f.flips;
          $("tFltEb").value = f.eBrk;
          $("tFltCb").value = f.cBrk;
          $("tFltScp").value = f.injectScope;
          $("tFltMin").value = f.minT;
          $("tFltMax").value = f.maxT;
          $("tFltInj").value = f.inject;
          if ($("tFltPresets")) {
            $("tFltPresets").querySelectorAll("button[data-pr]").forEach((b) => {
              const on = !!f.on && f.preset === b.dataset.pr;
              b.classList.toggle("on", on);
              b.setAttribute("aria-pressed", String(on));
            });
          }
          const act = BLDFilter.isActive(f);
          $("tFltRow").hidden = !act;
          $("tFltTag").textContent = act ? "Filter: " + BLDFilter.describe(f) : "";
        }
      }
      for (const k of ["insp", "hold", "hide", "wake", "vib", "cube", "avgs", "ts", "ss"])
        $(k).oninput = $(k).onchange = (e) => {
          const t = e.target;
          opt[k] = t.type === "checkbox" ? t.checked : +t.value;
          apply();
          saved();
        };
      $("len").onchange = (e) => {
        opt.len = +e.target.value;
        apply();
        saved();
        next();
      };
      $("qst").onclick = (e) => {
        const v = e.target.dataset.v;
        if (!v) return;
        opt.st = v;
        apply();
        saved();
        next();
        e.target.blur();
      };
      for (const k of ["delay", "th", "st", "call", "split", "mode"])
        $(k).onclick = (e) => {
          const v = e.target.dataset.v;
          if (!v) return;
          opt[k] = k === "delay" ? +v : k === "split" ? (v === "bld2" || v === "bld4" ? v : +v) : v;
          apply();
          saved();
          if (k === "st") next();
          if (k === "call" && v !== "off") {
            prime(true);
            callOut(8);
          }
        };
      let ra;
      $("reset").onclick = (e) => {
        const b = e.target;
        if (!ra) {
          b.textContent = "Tap again to reset";
          ra = setTimeout(() => {
            ra = 0;
            b.textContent = "Reset all settings";
          }, 2500);
          return;
        }
        clearTimeout(ra);
        ra = 0;
        b.textContent = "Reset all settings";
        Object.assign(opt, DEF);
        if (typeof resetFreeScramble === "function") resetFreeScramble();
        setGoalField();
        apply();
        syncSmartUI();
        saved();
        next();
      };

      if ($("tFltPresets")) {
        $("tFltPresets").innerHTML = BLDFilter.PRESETS.map(
          (p) => `<button type="button" class="flt-chip" data-pr="${p.id}" title="${p.tip}">${p.label}</button>`,
        ).join("");
        $("tFltPresets").onclick = (e) => {
          const b = e.target.closest("button[data-pr]");
          if (!b) return;
          const id = b.dataset.pr;
          opt.flt = opt.flt && opt.flt.preset === id && opt.flt.on ? BLDFilter.defaultFilter() : BLDFilter.applyPreset(id);
          apply();
          saved();
          if (opt.flt.on) next();
        };
      }
      if ($("tFltOn")) {
        const readTFlt = (regen, keepPreset) => {
          opt.flt = BLDFilter.sanitizeFilter({
            on: $("tFltOn").checked,
            parity: $("tFltPar").value,
            twists: $("tFltTw").value,
            flips: $("tFltFl").value,
            eBrk: $("tFltEb").value,
            cBrk: $("tFltCb").value,
            injectScope: $("tFltScp").value,
            minT: $("tFltMin").value,
            maxT: $("tFltMax").value,
            inject: $("tFltInj").value,
            preset: keepPreset ? ((opt.flt && opt.flt.preset) || "") : "",
          });
          apply();
          saved();
          if (regen) next();
        };
        for (const id of ["tFltOn", "tFltPar", "tFltTw", "tFltFl", "tFltEb", "tFltCb", "tFltScp"])
          $(id).onchange = () => readTFlt(true, id === "tFltOn");
        for (const id of ["tFltMin", "tFltMax", "tFltInj"])
          $(id).oninput = () => readTFlt(false);
        $("tFltReset").onclick = () => {
          opt.flt = BLDFilter.defaultFilter();
          apply();
          saved();
          next();
        };
        $("tFltCancel").onclick = () => {
          cancelFilterJob();
          $("scr").textContent = scr || "Cancelled. Tap New scramble.";
        };
      }

      /* ===== Smart-Cube Settings & Status UI ===== */
      let scConnecting = false;
      function formatMac(raw) {
        const hex = String(raw || "").replace(/[^0-9a-fA-F]/g, "").toUpperCase();
        if (hex.length !== 12) return null;
        return hex.match(/../g).join(":");
      }
      function syncSmartUI(st) {
        const s = st || SmartCube.getStatus();
        if (!s.connected && typeof resetFreeScramble === "function") resetFreeScramble();
        const protoTag = s.proto === "qiyi" ? "QiYi" : s.mode === "mock" ? "Mock" : "BLE";
        const batTxt = s.battery != null ? ` · ${s.battery}%` : (s.proto === "qiyi" && s.connected ? " · Syncing…" : "");
        const stateTxt = s.connected ? (s.solved ? " · Solved" : " · Scrambled") : "";
        if ($("scSum")) $("scSum").textContent = s.reconnecting ? "Reconnecting…" : (s.connected ? `${s.deviceName}${batTxt}` : "Disconnected");
        if ($("scStatus")) {
          $("scStatus").classList.toggle("sc-on", !!s.connected);
          $("scStatus").classList.remove("sc-err");
          $("scStatus").textContent = s.reconnecting
            ? `Connection dropped — reconnecting to ${s.deviceName || "smart cube"}…`
            : s.connected
            ? `Connected (${protoTag}): ${s.deviceName}${s.battery != null ? " · Battery " + s.battery + "%" : ""}${stateTxt}`
            : s.bleSupported
              ? "Ready to pair a Bluetooth smart cube (QiYi, GoCube), or use Mock Mode to test offline."
              : "Web Bluetooth is not supported here. Open over HTTPS in Chrome/Edge on Android or Desktop, or use Mock Mode.";
        }
        if ($("scConnBtn")) {
          $("scConnBtn").textContent = scConnecting ? "Connecting…" : (s.connected && s.mode === "ble" ? "Disconnect BLE" : "Connect Bluetooth");
          $("scConnBtn").disabled = scConnecting || (!s.bleSupported && !(s.connected && s.mode === "ble"));
        }
        if ($("scMockBtn")) $("scMockBtn").textContent = s.connected && s.mode === "mock" ? "Disconnect Mock" : "Mock Smart Cube";
        if ($("scCalBtn")) $("scCalBtn").disabled = !s.connected;
        if ($("scQuickBtn")) {
          $("scQuickBtn").hidden = !!s.connected;
          $("scQuickBtn").disabled = scConnecting || !!s.reconnecting;
        }
        if ($("scBadgeRow")) {
          $("scBadgeRow").hidden = !s.connected;
          const badgeTag = s.proto === "qiyi" ? "QIYI" : s.mode === "mock" ? "MOCK" : "BLE";
          $("scBadge").textContent = s.connected ? `${badgeTag}${batTxt}` : "";
        }
        if (typeof drawState === "function" && s.connected) drawState(SmartCube.getState());
        else if (typeof draw === "function" && scr) draw(scr);
        if (typeof renderScrambleGuide === "function") renderScrambleGuide();
        const curProto = ["auto", "qiyi", "gocube"].includes(opt.scProto) ? opt.scProto : "auto";
        if ($("scProto")) $("scProto").value = curProto;
        if ($("scMacWrap")) $("scMacWrap").hidden = !(curProto === "auto" || curProto === "qiyi");
        if ($("scMac")) $("scMac").value = opt.scMac || SmartCube.qiyi.DEFAULT_MAC;
        if ($("scAutoStart")) $("scAutoStart").checked = !!opt.scAutoStart;
        if ($("scFreeStart")) $("scFreeStart").checked = !!opt.scFreeStart;
        if ($("scPause")) $("scPause").value = String(opt.scPause || 700);
      }
      SmartCube.onStatus(syncSmartUI);
      if ($("scQuickBtn")) {
        $("scQuickBtn").onclick = (e) => {
          e.target.blur();
          if (SmartCube.bleSupported() && $("scConnBtn")) {
            $("scConnBtn").click();
          } else {
            selTab(3);
            if ($("scSec")) { $("scSec").open = true; $("scSec").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
          }
        };
      }
      if ($("scBadge")) {
        $("scBadge").onclick = () => {
          selTab(3);
          if ($("scSec")) {
            $("scSec").open = true;
            $("scSec").scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        };
      }
      if ($("scSyncQuick")) {
        $("scSyncQuick").onclick = (e) => {
          e.stopPropagation();
          e.target.blur();
          SmartCube.calibrateSolved();
          if (typeof resetScrambleGuide === "function") resetScrambleGuide(scr);
          if (typeof drawState === "function") drawState(SmartCube.getState());
          toast("Cube synced as solved");
        };
      }
      if ($("scConnBtn")) {
        $("scConnBtn").onclick = async () => {
          if (scConnecting) return;
          const s = SmartCube.getStatus();
          if (s.connected && s.mode === "ble") { SmartCube.disconnect(); toast("Bluetooth cube disconnected"); return; }
          const proto = opt.scProto || "auto";
          const mac = formatMac(opt.scMac || SmartCube.qiyi.DEFAULT_MAC);
          if ((proto === "qiyi" || proto === "auto") && !mac) {
            if ($("scStatus")) {
              $("scStatus").classList.add("sc-err");
              $("scStatus").textContent = "Invalid QiYi MAC address. Use format CC:A3:00:00:0C:41.";
            }
            return;
          }
          scConnecting = true;
          syncSmartUI();
          try {
            await SmartCube.connectBLE(proto, { mac: mac || SmartCube.qiyi.DEFAULT_MAC });
            toast("Smart cube connected");
          } catch (e) {
            const msg = e && e.name === "NotFoundError"
              ? "Bluetooth pairing cancelled."
              : (e && e.message) || "Could not connect to Bluetooth cube.";
            if ($("scStatus")) {
              $("scStatus").classList.remove("sc-on");
              $("scStatus").classList.add("sc-err");
              $("scStatus").textContent = msg;
            }
          } finally {
            scConnecting = false;
            syncSmartUI();
          }
        };
        $("scMockBtn").onclick = () => {
          const s = SmartCube.getStatus();
          if (s.connected && s.mode === "mock") { SmartCube.disconnect(); toast("Mock cube disconnected"); }
          else { SmartCube.connectMock(); toast("Mock smart cube connected"); }
        };
        $("scCalBtn").onclick = () => {
          SmartCube.calibrateSolved();
          resetScrambleGuide(scr);
          drawState(SmartCube.getState());
          toast("Calibrated as solved");
        };
        if ($("scSimScrBtn")) {
          $("scSimScrBtn").onclick = () => {
            if (!scr) return toast("Wait for scramble");
            if (!SmartCube.isConnected()) SmartCube.connectMock();
            selTab(0);
            if (state !== "idle") cancel();
            resetScrambleGuide(scr);
            SmartCube.simulateScramble(scr, 85);
            toast("Simulating scramble on live cube…");
          };
        }
        if ($("scSimCfopBtn")) {
          $("scSimCfopBtn").onclick = () => {
            if (!SmartCube.isConnected()) SmartCube.connectMock();
            selTab(0);
            if (state !== "idle") cancel();
            /* Short realistic CFOP-style scramble (F2L+OLL+PLL) so live cube hits Cross -> F2L -> OLL -> PLL */
            const cfopScr = "R U R' U' R' F R2 U' R' U' R U R' F' R U2 R' U' R U' R'";
            show(cfopScr);
            const prevHold = opt.hold, prevInsp = opt.insp;
            opt.hold = false; opt.insp = false;
            press(); release();
            opt.hold = prevHold; opt.insp = prevInsp;
            SmartCube.simulateSolve(BLDFilter.inv(cfopScr), { memoMs: 120, stepMs: 55, pauseMs: 0 });
            toast("Simulating CFOP solve (Cross/F2L/OLL/PLL)…");
          };
        }
        $("scSimBtn").onclick = () => {
          if (!scr) return toast("Wait for scramble");
          if (!SmartCube.isConnected()) SmartCube.connectMock();
          selTab(0);
          if (state !== "idle") cancel();
          const prevHold = opt.hold, prevInsp = opt.insp;
          opt.hold = false; opt.insp = false;
          press(); release();
          opt.hold = prevHold; opt.insp = prevInsp;
          SmartCube.simulateSolve(BLDFilter.inv(scr), { memoMs: 350, stepMs: 45, pauseMs: 850 });
          toast("Simulating 3BLD solve…");
        };
        $("scProto").onchange = (e) => { opt.scProto = e.target.value; saved(); syncSmartUI(); };
        if ($("scMac")) $("scMac").onchange = (e) => {
          const fmtMac = formatMac(e.target.value);
          if (fmtMac) {
            opt.scMac = fmtMac;
            e.target.value = fmtMac;
            saved();
            syncSmartUI();
          } else {
            toast("Invalid MAC format (use XX:XX:XX:XX:XX:XX)");
            e.target.value = opt.scMac || SmartCube.qiyi.DEFAULT_MAC;
          }
        };
        if ($("scAutoStart")) $("scAutoStart").onchange = (e) => { opt.scAutoStart = e.target.checked; saved(); syncSmartUI(); };
        if ($("scFreeStart")) $("scFreeStart").onchange = (e) => { opt.scFreeStart = e.target.checked; if (!opt.scFreeStart && typeof resetFreeScramble === "function") resetFreeScramble(); saved(); syncSmartUI(); };
        $("scPause").onchange = (e) => { opt.scPause = +e.target.value || 700; saved(); };
      }
      syncSmartUI();
      renderDamagedRecovery();
      apply();
      setGoalField();
      let kept = null;
      try {
        kept = JSON.parse(Store.get("cube3-scr"));
      } catch (x) {}
      if (kept && typeof kept.shown === "string" && kept.shown && Array.isArray(kept.past)) {
        past.push(...kept.past.filter((x) => typeof x === "string"));
        shown = kept.shown;
        show(shown);
      } else next();
      render();
      if (sel) T.textContent = label(sel);
      wakeSync();

/* Everything the outer page may ask of the Timer. */
window.CubeAPI = {
  showTab: (i) => selTab(i),
  setTheme: (th) => { opt.th = th; apply(); save(); },
  setAccent: (ac) => { opt.accent = ac; apply(); save(); },
  getScramble: () => scr,
  setScramble: (s) => { want = null; show(s); },
  getMoveLog: () => (sel && sel.sc ? sel.sc.log : ""),
  getSmartCube: () => SmartCube,
  /* returns true if something was closed, so Back stays on this screen */
  back: () => {
    const d = document.querySelector("dialog[open]");
    if (d) { d.close(); return true; }
    if (pick) { pick = null; renderSolveList(); return true; }
    return false;
  },
};

try { window.dispatchEvent(new Event("cubeapi-ready")); } catch {}