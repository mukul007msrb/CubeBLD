/* Timer DNF Forensics, Visual State Diff & Smart-Cube Solve Details Telemetry */
import { SmartCube } from "./smartcube.js?v=75";
import { BLDFilter } from "./bld-filter.js?v=75";

export function createTimerDnfTelemetry(deps) {
  const { $, esc, fmt, label, copyText, toast, save, render, getS, getOpt, getSel } = deps;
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
              if (dnfSwapPick === pos) b.classList.add("getSel()");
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
        const delta = BLDFilter.classifyDiff(dnfDraft, getSel() ? getSel().scr : "");
        const pairsTxt = delta.flaggedPairs.length ? "<br><b>Correlated memo pairs:</b> " + delta.flaggedPairs.join(", ") : "";
        const letTxt = delta.flaggedLetters.length ? " (letters: " + delta.flaggedLetters.join(" ") + ")" : "";
        $("dnfPreview").innerHTML = `<b>Classification:</b> ${esc(delta.cls)}<br>${esc(delta.summary)}${esc(pairsTxt)}${esc(letTxt)}`;
      }
      if ($("dnfBtn")) {
        $("dnfBtn").onclick = () => openDnfAnalyzer(getSel());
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
          const d = BLDFilter.classifyDiff({ moves: mv }, getSel() ? getSel().scr : "");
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
          if (!getSel() || !dnfDraft) return;
          const delta = BLDFilter.classifyDiff(dnfDraft, getSel().scr || "");
          getSel().dnf = { tags: dnfDraft.tags.slice(), delta, note: $("dnfNote").value.trim() };
          save();
          renderDnfSummary(getSel());
          render();
          $("dnfdlg").close();
          toast("DNF analysis saved");
        };
      }

      function drawDnfBreakdown() {
        const card = $("dnfCard"), body = $("dnfBody");
        if (!card || !body) return;
        const dnfs = getS().filter((q) => q.pen === "dnf");
        card.hidden = !dnfs.length;
        if (!dnfs.length) return;
        const rate = Math.round((dnfs.length / getS().length) * 100);
        const half = Math.floor(getS().length / 2);
        let trend = "";
        if (getS().length >= 6) {
          const r1 = Math.round((getS().slice(0, half).filter((q) => q.pen === "dnf").length / half) * 100);
          const r2 = Math.round((getS().slice(half).filter((q) => q.pen === "dnf").length / (getS().length - half)) * 100);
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
        const peers = getS().filter((x) => x && x.pen !== "dnf" && x.sc && x.sc.style === sc.style);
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
          const gapCls = gapMs != null && gapMs >= (getOpt().scPause || 700) ? ' class="sc-gap-hi"' : "";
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
              if (getOpt().vib && navigator.vibrate) { try { navigator.vibrate(25); } catch {} }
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
            if (window.replayInSolver) {
              $("dlg").close();
              window.replayInSolver(q.scr || "", sc.log, sc.style || "", { time: label(q), stm: sc.stm, tps: sc.tps, memo: sc.memo, exec: sc.exec, reason: sc.reason || "", ms: sc.ms || null, pauses: sc.pauses || [], startState: sc.startState || null });
            } else toast("Open in full app to replay in 3D");
          };
        }
      }

  return { renderDnfSummary, openDnfAnalyzer, renderSmartTel, drawDnfBreakdown };
}
