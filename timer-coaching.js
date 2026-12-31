import { SmartCube } from "./smartcube.js?v=79";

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

const invTok = (m) => (m.endsWith("2") ? m : m.endsWith("'") ? m[0] : m + "'");
      const OPP_FACE = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };
      const tokQ = (m) => (m.endsWith("2") ? 2 : m.endsWith("'") ? 3 : 1);
      const mkTok = (f, q) => { const r = ((q % 4) + 4) % 4; return r === 0 ? null : r === 1 ? f : r === 2 ? f + "2" : f + "'"; };
      function simplifyMoves(list) {
        const arr = list.map((m) => ({ f: m[0], q: tokQ(m) }));
        let changed = true;
        while (changed) {
          changed = false;
          for (let i = 0; i < arr.length; i++) {
            if (arr[i].q === 0) { arr.splice(i, 1); changed = true; break; }
            if (i + 1 < arr.length && arr[i].f === arr[i + 1].f) {
              const q = (arr[i].q + arr[i + 1].q) % 4;
              if (q === 0) arr.splice(i, 2);
              else arr.splice(i, 2, { f: arr[i].f, q });
              changed = true;
              break;
            }
            if (i + 2 < arr.length && OPP_FACE[arr[i].f] === arr[i + 1].f && arr[i].f === arr[i + 2].f) {
              const q = (arr[i].q + arr[i + 2].q) % 4;
              const mid = arr[i + 1];
              if (q === 0) arr.splice(i, 3, mid);
              else arr.splice(i, 3, mid, { f: arr[i].f, q });
              changed = true;
              break;
            }
          }
        }
        return arr.map((x) => mkTok(x.f, x.q)).filter(Boolean);
      }

function buildCfopCoaching({ cfopOk, phAgg, pairAgg, ollHist, pllHist }) {
        const tips = [];
        const scOk = cfopOk.filter((q) => q.sc);
        if (scOk.length < 3) return tips;
        const avgN = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

        // 1. Phase share vs balanced CFOP targets (12% Cross / 50% F2L / 16% OLL / 22% PLL)
        if (phAgg.cross.length >= 3) {
          const aC = avgN(phAgg.cross), aF = avgN(phAgg.f2l), aO = avgN(phAgg.oll), aP = avgN(phAgg.pll);
          const tot = (aC + aF + aO + aP) || 1;
          const checks = [
            { nm: "Cross", pct: (aC / tot) * 100, tgt: 12, avg: aC, tip: "Plan full cross in inspection and aim for ≤ 8 moves." },
            { nm: "F2L", pct: (aF / tot) * 100, tgt: 50, avg: aF, tip: "Focus on smoother lookahead and reducing pauses between pairs." },
            { nm: "OLL", pct: (aO / tot) * 100, tgt: 16, avg: aO, tip: "Drill 2-sided OLL recognition and cleaner triggers." },
            { nm: "PLL", pct: (aP / tot) * 100, tgt: 22, avg: aP, tip: "Practice 2-sided PLL recognition and your slowest perms." },
          ];
          const worst = checks.map((c) => ({ ...c, ex: c.pct - c.tgt })).sort((a, b) => b.ex - a.ex)[0];
          if (worst && worst.ex >= 4) {
            tips.push({
              pri: 90 + worst.ex,
              kind: "warn",
              title: `${worst.nm} is your biggest time leak (${Math.round(worst.pct)}% vs ~${worst.tgt}% target)`,
              detail: `Avg ${worst.nm} is ${fmt(Math.floor(worst.avg / 10) * 10)}. ${worst.tip}`,
            });
          }
        }

        // 2. Fluency & Active TPS vs Avg TPS (Lookahead vs Turning Speed)
        const fluArr = [], actTpsArr = [], avgTpsArr = [], stmArr = [], wastedArr = [];
        let rTot = 0, lTot = 0;
        const invM = (m) => (m.endsWith("2") ? m : m.endsWith("'") ? m[0] : m + "'");
        for (const q of scOk) {
          const sc = q.sc;
          const exec = Math.max(10, sc.exec || 10);
          const pTot = (sc.pauses || []).reduce((a, p) => a + (p.dur || 0), 0);
          const act = Math.max(10, exec - pTot);
          fluArr.push((act / exec) * 100);
          if (sc.stm) {
            stmArr.push(sc.stm);
            actTpsArr.push(sc.stm / (act / 1000));
            avgTpsArr.push(sc.tps || sc.stm / (exec / 1000));
          }
          const ents = sc.log ? SmartCube.parseLog(sc.log) : [];
          let w = 0;
          for (let i = 1; i < ents.length; i++) {
            if (ents[i].m === invM(ents[i - 1].m)) { w += 2; i++; }
            else if (i >= 2 && ents[i].m === ents[i - 1].m && ents[i].m === ents[i - 2].m && !ents[i].m.endsWith("2")) w += 2;
          }
          if (ents.length) wastedArr.push(w);
          const cf = sc.ms && sc.ms.crossFace;
          if (!cf || cf === "D") {
            for (const e of ents) {
              if (e.m[0] === "R" || e.m[0] === "F") rTot++;
              else if (e.m[0] === "L" || e.m[0] === "B") lTot++;
            }
          }
        }
        const mFlu = Math.round(avgN(fluArr) || 0);
        const mAct = avgN(actTpsArr) || 0, mAvg = avgN(avgTpsArr) || 0;
        if (mFlu < 76 && mAct - mAvg >= 0.6) {
          tips.push({
            pri: 85,
            kind: "warn",
            title: `Lookahead bottleneck (${mFlu}% fluency)`,
            detail: `Active turning is ${mAct.toFixed(1)} TPS, but pauses drop Avg TPS to ${mAvg.toFixed(1)}. Turning slightly slower to eliminate pauses will cut time faster than rushing.`,
          });
        } else if (mFlu >= 86 && mAvg < 4.0) {
          tips.push({
            pri: 68,
            kind: "focus",
            title: `Smooth flow (${mFlu}% fluency) — push TPS`,
            detail: `You rarely pause (${mAvg.toFixed(1)} TPS). Drill faster fingertricks on F2L inserts and PLL execution.`,
          });
        } else if (mFlu >= 85) {
          tips.push({
            pri: 40,
            kind: "good",
            title: `Strong fluency (${mFlu}%)`,
            detail: `Clean turning cadence: ${mAvg.toFixed(1)} Avg TPS (${mAct.toFixed(1)} Active TPS).`,
          });
        }

        // 3. Biggest transition / recognition gap across F2L pairs, OLL, PLL
        const gapCands = [];
        pairAgg.forEach((arr, idx) => {
          const gs = arr.map((x) => x.gap).filter((g) => g != null);
          if (gs.length >= 2) gapCands.push({ nm: idx === 0 ? "Cross → F2L #1" : `F2L Pair #${idx + 1}`, g: avgN(gs), isFirst: idx === 0 });
        });
        for (const [nm, obj] of [["OLL recognition", ollHist], ["PLL recognition", pllHist]]) {
          const gs = Object.values(obj).flat().map((x) => x.gap).filter((g) => g != null);
          if (gs.length >= 2) gapCands.push({ nm, g: avgN(gs), isLL: true });
        }
        const topGap = gapCands.sort((a, b) => b.g - a.g)[0];
        if (topGap && topGap.g >= 450) {
          tips.push({
            pri: 78 + Math.min(15, topGap.g / 100),
            kind: topGap.g >= 750 ? "warn" : "focus",
            title: `Longest transition: ${topGap.nm} (${(topGap.g / 1000).toFixed(2)}s avg)`,
            detail: topGap.isFirst
              ? "Track your first F2L pair during inspection while planning cross to remove this stall."
              : topGap.isLL
                ? "Drill 2-sided recognition so you can trigger the alg immediately without peeking."
                : "Look ahead for the next pair while finishing the previous insertion.",
          });
        }

        // 4. Move efficiency (wasted moves, high STM, R/L hand bias)
        const mWasted = avgN(wastedArr);
        const mStm = avgN(stmArr);
        if (mWasted != null && mWasted >= 2.0) {
          tips.push({
            pri: 72,
            kind: "focus",
            title: `Wasted turns averaging ${mWasted.toFixed(1)}/solve`,
            detail: "Backtracks (R R', U' U) and triple turns are adding extra moves—avoid hesitation U-flicks.",
          });
        } else if (mStm != null && mStm > 62) {
          tips.push({
            pri: 64,
            kind: "focus",
            title: `High move count (${mStm.toFixed(1)} STM avg)`,
            detail: "Aim under 58 STM by using more efficient F2L inserts and fewer cube rotations.",
          });
        }
        const rlSum = rTot + lTot;
        if (rlSum >= 40) {
          const rPct = Math.round((rTot / rlSum) * 100);
          if (rPct >= 72 || rPct <= 28) {
            const weak = rPct >= 72 ? "left" : "right";
            tips.push({
              pri: 55,
              kind: "focus",
              title: `Hand bias: R/L ${rPct}/${100 - rPct}%`,
              detail: `Practice ${weak}-hand and back-slot F2L inserts so you don't rotate just to use your dominant hand.`,
            });
          }
        }

        // 5. Slowest OLL / PLL outlier (normalized against its own phase average)
        const ollBase = avgN(phAgg.oll.filter((v) => v > 0)) || 0;
        const pllBase = avgN(phAgg.pll.filter((v) => v > 0)) || 0;
        const mapLL = (obj, base, phName) =>
          Object.entries(obj).map(([k, arr]) => {
            const av = avgN(arr.map((x) => x.dur));
            const g = avgN(arr.map((x) => x.gap).filter((v) => v != null));
            const ratio = av != null && base > 0 ? av / base : 1;
            const extra = av != null && base > 0 ? av - base : 0;
            return { k, n: arr.length, av, g, ratio, extra, phName };
          });
        const allLL = [...mapLL(pllHist, pllBase, "PLL"), ...mapLL(ollHist, ollBase, "OLL")]
          .filter((x) => x.av != null && (scOk.length >= 15 ? x.n >= 2 : x.n >= 1))
          .sort((a, b) => b.ratio - a.ratio || b.av - a.av);
        if (allLL.length) {
          const s1 = allLL[0];
          const isRecog = s1.g != null && s1.g >= 650;
          const pctOver = s1.ratio >= 1.12 ? ` (+${Math.round((s1.ratio - 1) * 100)}% vs ${s1.phName} avg)` : "";
          tips.push({
            pri: 62,
            kind: "focus",
            title: `Drill ${s1.k} (${fmt(Math.floor(s1.av / 10) * 10)} avg${s1.n > 1 ? " · " + s1.n + "×" : ""})`,
            detail: isRecog
              ? `Recognition gap averages ${(s1.g / 1000).toFixed(2)}s${pctOver}—practice spotting it from 2 sides.`
              : `Execution speed is the bottleneck${pctOver}—drill fingertricks or test an alternate alg.`,
          });
        }
        return tips;
      }

      function buildBldCoaching({ bldSolves, bldOk, avgM, avgE, evTot, evOk, parTot, parOk }) {
        const tips = [];
        if (bldSolves.length < 3) return tips;
        const acc = Math.round((bldOk.length / bldSolves.length) * 100);

        // 1. Parity vs Even accuracy gap
        if (evTot >= 2 && parTot >= 2) {
          const evAcc = Math.round((evOk / evTot) * 100);
          const parAcc = Math.round((parOk / parTot) * 100);
          if (evAcc - parAcc >= 12) {
            tips.push({
              pri: 92,
              kind: "warn",
              title: `Parity accuracy drop (${parAcc}% vs ${evAcc}% Even)`,
              detail: "Most extra DNFs happen on Parity solves—verify your parity alg and M2 swap order.",
            });
          }
        }

        // 2. Memo vs Exec balance
        if (avgM != null && avgE != null && avgM + avgE > 0) {
          const mPct = Math.round((avgM / (avgM + avgE)) * 100);
          if (mPct >= 52) {
            tips.push({
              pri: 80,
              kind: "focus",
              title: `Memo takes ${mPct}% of your solve (${fmt(avgM)})`,
              detail: "Drill Letter-Pair Flashcards to speed up image recall and cut review passes.",
            });
          } else if (mPct <= 32) {
            tips.push({
              pri: 75,
              kind: "focus",
              title: `Execution takes ${100 - mPct}% of your solve (${fmt(avgE)})`,
              detail: "Memo is fast—drill alg execution speed and weak target transitions.",
            });
          }
        }

        // 3. Overall accuracy coaching
        if (bldSolves.length >= 5) {
          if (acc < 55) {
            tips.push({
              pri: 86,
              kind: "warn",
              title: `3BLD accuracy at ${acc}% (${bldOk.length}/${bldSolves.length})`,
              detail: "Slow memo slightly and do one clean review pass before executing to build consistency.",
            });
          } else if (acc >= 80) {
            tips.push({
              pri: 45,
              kind: "good",
              title: `High 3BLD consistency (${acc}%)`,
              detail: "Your accuracy is strong—you have room to push memo pace faster.",
            });
          }
        }

        // 4. Session fatigue check
        if (bldSolves.length >= 10) {
          const half = Math.floor(bldSolves.length / 2);
          const d1 = Math.round((bldSolves.slice(0, half).filter((q) => q.pen === "dnf").length / half) * 100);
          const d2 = Math.round((bldSolves.slice(half).filter((q) => q.pen === "dnf").length / (bldSolves.length - half)) * 100);
          if (d2 - d1 >= 15) {
            tips.push({
              pri: 70,
              kind: "warn",
              title: `Fatigue drop-off (${d1}% → ${d2}% DNF rate)`,
              detail: "Accuracy drops in the second half of your session—try shorter focused sets of 5–8 solves.",
            });
          }
        }

        // 5. Top DNF root cause tag
        const tagCnt = {};
        for (const q of bldSolves) {
          if (q.pen === "dnf" && q.dnf && Array.isArray(q.dnf.tags)) {
            for (const t of q.dnf.tags) tagCnt[t] = (tagCnt[t] || 0) + 1;
          }
        }
        const topTag = Object.entries(tagCnt).sort((a, b) => b[1] - a[1])[0];
        if (topTag && topTag[1] >= 2) {
          tips.push({
            pri: 76,
            kind: "focus",
            title: `Top DNF cause: ${topTag[0]} (${topTag[1]}×)`,
            detail: "Check DNF forensics and drill the correlated weak pairs below.",
          });
        }
        return tips;
      }

export { invTok, OPP_FACE, simplifyMoves, buildCfopCoaching, buildBldCoaching };
