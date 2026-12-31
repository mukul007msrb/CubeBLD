/* Method-Agnostic 3BLD Training & Learning Engine (OP, M2, Adv M2, Orozco, Quiz, Audio Pacer) */
import { Store } from "./storage.js?v=79";
import { createLetterPairs } from "./solver-pairs.js?v=79";

export function createTrainer(deps) {
  const { $, esc, getST, getCUR, ADVO, COL, E, Q, ID, S, OPF, OPN, OPP, advAlg, alg, algH, at, dp, ent, expandRepeats, go, goV, inv, len, memo, olab, opK, opp, ozA, pairs, perm, rotFor, rows, run, show, verify } = deps;
        /* ===== Method-Agnostic Training & Learning Engine (OP, M2, Adv M2, Orozco) ===== */
        const Trainer = (() => {
          const DRILL_KEY = "bld-drill";
          const DAY = 86400000;
          const SPF = "ABCDEFGHIJKLMNOPQRSTUVWX";

          function loadDB() {
            try {
              const raw = Store.get(DRILL_KEY);
              const parsed = raw ? JSON.parse(raw) : null;
              if (parsed && typeof parsed === "object" && parsed.items && typeof parsed.items === "object") return parsed;
            } catch {}
            return { v: 1, items: {}, hist: [] };
          }
          let TDB = loadDB();
          function saveDB() {
            try {
              Store.set(DRILL_KEY, JSON.stringify(TDB));
            } catch {}
          }

          function masteryOf(rec) {
            if (!rec || !rec.seen) return "unseen";
            const acc = rec.seen ? rec.ok / rec.seen : 0;
            if (rec.reps >= 3 && rec.ivl >= 14 && acc >= 0.85) return "fluent";
            if (rec.reps >= 2) return "reviewing";
            return "learning";
          }

          /* SM-2 style update: quality 1=Again, 3=Hard, 4=Good, 5=Easy */
          function recordResult(id, lab, quality, ms) {
            const nowT = Date.now();
            const r = TDB.items[id] || { reps: 0, ivl: 0, ef: 2.5, due: 0, seen: 0, ok: 0, avgMs: 0, lastMs: 0, lab };
            r.lab = lab || r.lab || id;
            r.seen++;
            if (quality >= 3) r.ok++;
            if (ms > 0) {
              r.lastMs = Math.round(ms);
              r.avgMs = r.avgMs ? Math.round(r.avgMs * 0.7 + ms * 0.3) : Math.round(ms);
            }
            if (quality < 3) {
              r.reps = 0;
              r.ivl = 0;
              r.due = nowT + 60000;
            } else {
              if (r.reps === 0) r.ivl = 1;
              else if (r.reps === 1) r.ivl = quality === 3 ? 3 : 6;
              else r.ivl = Math.max(1, Math.round(r.ivl * r.ef * (quality === 3 ? 0.8 : quality === 5 ? 1.25 : 1)));
              r.reps++;
              r.ef = Math.max(1.3, +(r.ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2));
              r.due = nowT + r.ivl * DAY;
            }
            TDB.items[id] = r;
            saveDB();
            return r;
          }

          const ADV_GROUPS = [
            ["g1", "M-slice pairs"],
            ["g2", "I/S first + outer"],
            ["g3", "Outer first + I/S"],
            ["g4", "Same face, same ring"],
            ["g5", "Right outer + left outer"],
            ["g6", "W/C or easy + face edge"],
          ];
          function classifyAdvPair(a, c) {
            const fs_ = (x) => ("EFGH".includes(x) ? "li" : "DLRX".includes(x) ? "lo" : "MNOP".includes(x) ? "ri" : "BJTV".includes(x) ? "ro" : "");
            const A_ = fs_(a), C_ = fs_(c);
            if (ADVO.has(a + c)) return "g1";
            if (A_ && A_ === C_) return "g4";
            if (A_ + C_ === "rolo" || A_ + C_ === "loro") return "g5";
            if ("IS".includes(a) || "IS".includes(c)) return "IS".includes(a) ? "g2" : "g3";
            if (A_ || C_) return "g6";
            return "g1";
          }

          function buildDeck(mode, subFilter, focusList) {
            const items = [];
            const cleanAlg = (arr) => expandRepeats(arr.filter(Boolean).join(" ").replace(/\s+/g, " ").trim());
            const prevEm = getST().em, prevCm = getST().cm, prevEb = getST().eb, prevCb = getST().cb;

            const withMode = (em, cm, eb, cb, fn) => {
              getST().em = em; getST().cm = cm; getST().eb = eb; getST().cb = cb;
              try { fn(); } finally { getST().em = prevEm; getST().cm = prevCm; getST().eb = prevEb; getST().cb = prevCb; }
            };

            if (mode === "single-m2") {
              withMode("m2", prevCm, "U", prevCb, () => {
                for (const l of Object.keys(E)) {
                  if (l === "U" || l === "K") continue;
                  const e = ent("e", l);
                  if (!e || verify("e", e) === false) continue;
                  const full = cleanAlg(alg(e));
                  items.push({
                    id: "m2:e:" + l,
                    lab: dp(l),
                    keyDisp: dp(l),
                    raw: l,
                    title: dp(l) + " · " + E[l] + " (M2 1st slot)",
                    tag: opp(l) ? "M-slice (1st slot)" : "M2 Edge",
                    algParts: alg(e),
                    algStr: full,
                    setupScr: inv(full),
                    note: opp(l) ? "1st of pair: execute normally. If 2nd of pair, swap to " + dp(OPP[l]) + "." : "Setup | M2 | undo.",
                  });
                  if (opp(l)) {
                    const swL = OPP[l], se = ent("e", swL);
                    if (se) {
                      const sfull = cleanAlg(alg(se));
                      items.push({
                        id: "m2:e:" + l + "2",
                        lab: dp(l) + " (2nd→" + dp(swL) + ")",
                        keyDisp: dp(l),
                        raw: l,
                        title: dp(l) + " as 2nd of pair → execute " + dp(swL),
                        tag: "M2 2nd-slot swap",
                        algParts: alg(se),
                        algStr: sfull,
                        setupScr: inv(sfull),
                        note: "M-slice swap rule: " + dp(l) + " in an even slot uses " + dp(swL) + " (" + E[swL] + ").",
                      });
                    }
                  }
                }
              });
            } else if (mode === "single-op-e") {
              withMode("op", prevCm, "B", prevCb, () => {
                for (const l of Object.keys(E)) {
                  if (l === "B" || l === "M") continue;
                  const e = ent("e", l);
                  if (!e || verify("e", e) === false) continue;
                  const full = cleanAlg(alg(e));
                  items.push({
                    id: "op:e:" + l,
                    lab: dp(l),
                    keyDisp: dp(l),
                    raw: l,
                    title: dp(l) + " · " + E[l] + " (OP Edge)",
                    tag: "OP Edge (" + (OPN[opK(l)] || "T") + ")",
                    algParts: alg(e),
                    algStr: full,
                    setupScr: inv(full),
                    note: "Buffer UR (" + dp("B") + "). Setup | " + (OPN[opK(l)] || "T") + "-perm | undo.",
                  });
                }
              });
            } else if (mode === "single-op-c") {
              withMode(prevEm, "op", prevEb, "A", () => {
                for (const l of Object.keys(Q)) {
                  if ("AER".includes(l)) continue;
                  const e = ent("c", l);
                  if (!e || verify("c", e) === false) continue;
                  const full = cleanAlg(alg(e));
                  items.push({
                    id: "op:c:" + l,
                    lab: dp(l),
                    keyDisp: dp(l),
                    raw: l,
                    title: dp(l) + " · " + Q[l] + " (OP Corner)",
                    tag: "OP Corner",
                    algParts: alg(e),
                    algStr: full,
                    setupScr: inv(full),
                    note: "Buffer UBL (" + dp("A") + "). Setup | Y-perm | undo.",
                  });
                }
              });
            } else if (mode === "adv-m2") {
              withMode("m2", prevCm, "U", prevCb, () => {
                const ks = Object.keys(E);
                for (const a of ks) {
                  for (const c of ks) {
                    if (a === c) continue;
                    const f = advAlg(a, c);
                    if (!f) continue;
                    const grp = classifyAdvPair(a, c);
                    if (subFilter && subFilter !== "all" && grp !== subFilter) continue;
                    try {
                      const r = rows("e", [[a, 0], [c, 0]]);
                      const std = expandRepeats(r.map((x) => x.a.join(" ").replace(/\s+/g, " ").trim()).join(" "));
                      if ("" + run(f, ID) !== "" + run(std, ID)) continue;
                      const combClean = expandRepeats(f);
                      const nComb = len(combClean), nStd = len(std), saved = nStd - nComb;
                      const gName = (ADV_GROUPS.find((x) => x[0] === grp) || [, ""])[1];
                      items.push({
                        id: "advm2:" + a + c,
                        lab: dp(a) + dp(c),
                        keyDisp: dp(a) + dp(c),
                        raw: a + c,
                        grp,
                        title: dp(a) + " " + dp(c) + " · " + E[a] + " → " + E[c],
                        tag: gName,
                        algParts: ["", f, ""],
                        algStr: combClean,
                        stdStr: std,
                        nComb,
                        nStd,
                        saved,
                        setupScr: inv(combClean),
                        note: `${nComb} moves vs ${nStd} std (${saved >= 0 ? "saves " + saved : "+" + (-saved)})`,
                      });
                    } catch {}
                  }
                }
              });
            } else if (mode === "orozco-e" || mode === "orozco-c") {
              const isE = mode === "orozco-e";
              const k = isE ? "e" : "c";
              const M = isE ? E : Q;
              const helper = isE ? "Q" : "B";
              withMode("oz", "oz", "C", "C", () => {
                for (const l of Object.keys(M)) {
                  const e = ent(k, l);
                  if (!e) continue;
                  if (e.sk) {
                    items.push({
                      id: "oz:" + k + ":" + l + ":skip",
                      lab: dp(l) + " (helper)",
                      keyDisp: dp(l),
                      raw: l,
                      title: dp(l) + " · " + M[l] + " (Orozco Helper Skip)",
                      tag: "Helper skip",
                      algParts: ["", "Skip (no moves — counts as 1 slot!)", ""],
                      algStr: "",
                      setupScr: "",
                      note: "Helper piece (" + M[helper] + "): do no alg, but the next letter flips slot parity (1st ↔ 2nd).",
                    });
                    continue;
                  }
                  if (verify(k, e) === false) continue;
                  const a1 = cleanAlg(ozA(e, k, 0));
                  const isFlipTwist = (isE && l === "A") || (!isE && (l === "N" || l === "Q"));
                  items.push({
                    id: "oz:" + k + ":" + l + ":1",
                    lab: dp(l) + (isFlipTwist ? " (flip/twist)" : " (1st)"),
                    keyDisp: dp(l),
                    raw: l,
                    title: dp(l) + " · " + M[l] + (isFlipTwist ? " (Orozco Flip/Twist)" : " (Orozco 1st slot)"),
                    tag: isFlipTwist ? "Orozco Flip/Twist" : "Orozco 1st slot (Forward)",
                    algParts: ozA(e, k, 0),
                    algStr: a1,
                    setupScr: inv(a1),
                    note: isFlipTwist ? "Self-inverse orientation alg for " + M[l] + "." : "Odd memo slot: execute table commutator forward.",
                  });
                  if (!isFlipTwist) {
                    const a2 = cleanAlg(ozA(e, k, 1));
                    items.push({
                      id: "oz:" + k + ":" + l + ":2",
                      lab: dp(l) + " (2nd inv)",
                      keyDisp: dp(l),
                      raw: l,
                      title: dp(l) + " · " + M[l] + " (Orozco 2nd slot · Inverse)",
                      tag: "Orozco 2nd slot (Inverse)",
                      algParts: ozA(e, k, 1),
                      algStr: a2,
                      setupScr: inv(a2),
                      note: "Even memo slot: execute inverse commutator.",
                    });
                  }
                }
              });
            }

            if (focusList && focusList.length) {
              const fset = new Set(focusList.map((s) => String(s).toUpperCase().trim()));
              const filtered = items.filter((it) => fset.has((it.keyDisp || "").toUpperCase()) || fset.has(it.lab.toUpperCase()) || fset.has(it.raw.toUpperCase()) || fset.has(it.id.toUpperCase()));
              if (filtered.length) return filtered;
            }
            return items;
          }

          function pickNext(deck, lastId) {
            if (!deck.length) return null;
            const nowT = Date.now();
            const scored = deck.map((it) => {
              const r = TDB.items[it.id];
              const m = masteryOf(r);
              let prio = 0;
              if (r && r.due && r.due <= nowT) prio = 100 + Math.min(50, (nowT - r.due) / 60000);
              else if (m === "learning") prio = 80;
              else if (m === "unseen") prio = 60;
              else if (m === "reviewing") prio = 30;
              else prio = 10;
              if (it.id === lastId && deck.length > 1) prio -= 90;
              return { it, prio: prio + Math.random() * 5 };
            });
            scored.sort((a, b) => b.prio - a.prio);
            return scored[0].it;
          }

          function getWeakest(limit = 5) {
            const arr = Object.entries(TDB.items)
              .filter(([, r]) => r && r.seen >= 1)
              .map(([id, r]) => {
                const acc = r.seen ? r.ok / r.seen : 1;
                const score = (1 - acc) * 100 + (r.avgMs || 0) / 120 + (r.reps === 0 ? 20 : 0);
                return { id, lab: r.lab || id, seen: r.seen, acc: Math.round(acc * 100), avgMs: r.avgMs || 0, score, mastery: masteryOf(r) };
              })
              .sort((a, b) => b.score - a.score);
            return arr.slice(0, limit);
          }

          /* ===== UI State ===== */
          let subTab = "drill"; // drill | quiz | audio
          let drillMode = ""; // auto from getST() on first open
          let advGrp = "all";
          let hideAlg = true;
          let revealed = false;
          let curCard = null;
          let focusTargets = null;
          let dRun = false, dT0 = 0, dMs = 0, dRaf = 0;

          function defaultMode() {
            if (getST().em === "m2" && getST().adv) return "adv-m2";
            if (getST().em === "oz") return "orozco-e";
            if (getST().cm === "oz") return "orozco-c";
            if (getST().em === "op") return "single-op-e";
            return "single-m2";
          }

          function fmtMs(ms) {
            if (!ms) return "0.00s";
            return (ms / 1000).toFixed(2) + "s";
          }

          function stopTimer() {
            if (dRun) {
              dRun = false;
              cancelAnimationFrame(dRaf);
              dMs = performance.now() - dT0;
              revealed = true;
              renderDrill();
            }
          }

          function startTimer() {
            dRun = true;
            dT0 = performance.now();
            dMs = 0;
            const step = () => {
              if (!dRun) return;
              const el = $("#trTime");
              if (el) el.textContent = fmtMs(performance.now() - dT0);
              dRaf = requestAnimationFrame(step);
            };
            step();
            const btn = $("#trTimerBtn");
            if (btn) btn.textContent = "Stop";
          }

          function renderDrill() {
            const root = $("#trBody");
            if (!root) return;
            if (!drillMode) drillMode = defaultMode();
            const deck = buildDeck(drillMode, advGrp, focusTargets);
            const counts = { unseen: 0, learning: 0, reviewing: 0, fluent: 0 };
            for (const it of deck) counts[masteryOf(TDB.items[it.id])]++;
            if (!curCard || !deck.some((x) => x.id === curCard.id)) {
              curCard = pickNext(deck, null);
              revealed = !hideAlg;
              dMs = 0;
            }
            const c = curCard;
            const rec = c ? TDB.items[c.id] : null;
            const mState = masteryOf(rec);
            const totCards = Math.max(1, deck.length);
            const nowT = Date.now();
            const dueCnt = deck.filter((it) => { const r = TDB.items[it.id]; return r && r.due && r.due <= nowT; }).length;
            const pFlu = Math.round((counts.fluent / totCards) * 100);
            const pRev = Math.round((counts.reviewing / totCards) * 100);
            const pLrn = Math.round((counts.learning / totCards) * 100);

            /* Preview next SM-2 intervals for Again / Hard / Good / Easy */
            const nextIvl = (q) => {
              if (q < 3) return "1m";
              const reps = rec ? rec.reps : 0, ivl = rec ? rec.ivl : 0, ef = rec ? rec.ef : 2.5;
              if (reps === 0) return "1d";
              if (reps === 1) return (q === 3 ? 3 : 6) + "d";
              return Math.max(1, Math.round(ivl * ef * (q === 3 ? 0.8 : q === 5 ? 1.25 : 1))) + "d";
            };
            const heroLetters = c
              ? drillMode === "adv-m2"
                ? dp(c.raw[0]) + " " + dp(c.raw[1])
                : c.id.endsWith("2") && c.id.startsWith("m2:e:")
                  ? dp(c.raw) + " → " + dp(OPP[c.raw])
                  : dp(c.raw)
              : "";
            const cueHtml = (() => {
              if (!c || typeof LetterPairs === "undefined") return "";
              const en = LetterPairs.getEntry(c.raw);
              return en && (en.w || en.emoji) ? `<div class="za-cue">${en.emoji ? esc(en.emoji) + " " : ""}${esc(en.w || "")}</div>` : "";
            })();

            root.innerHTML =
              `<div class="za-top">` +
              `<select id="trMode" class="za-sel" aria-label="Drill deck">` +
              [
                ["single-m2", "M2 Edges + Swaps"],
                ["adv-m2", "Advanced M2 Pairs"],
                ["orozco-e", "Orozco Edges"],
                ["orozco-c", "Orozco Corners"],
                ["single-op-e", "Old Pochmann Edges"],
                ["single-op-c", "Old Pochmann Corners"],
              ].map(([v, l]) => `<option value="${v}"${drillMode === v ? " selected" : ""}>${l}</option>`).join("") +
              `</select>` +
              `<div class="za-tacts">` +
              `<button type="button" class="za-ic${hideAlg ? " on" : ""}" id="trEye" title="${hideAlg ? "Auto-hide alg: ON" : "Auto-hide alg: OFF"}" aria-label="Toggle auto-hide alg">👁</button>` +
              `<button type="button" class="za-ic" id="trSendSc" title="Load in Solver" aria-label="Load in Solver"${c && c.setupScr ? "" : " disabled"}>⚡</button>` +
              `</div></div>` +
              (drillMode === "adv-m2"
                ? `<div class="za-grp-row"><select id="trAdvG" class="za-sel" aria-label="Pair group"><option value="all">All 6 pair groups</option>` +
                  ADV_GROUPS.map(([v, l]) => `<option value="${v}"${advGrp === v ? " selected" : ""}>${l}</option>`).join("") +
                  `</select></div>`
                : "") +
              (focusTargets
                ? `<div class="tr-focus"><span>Focused: <b>${esc(focusTargets.join(", "))}</b></span><button type="button" class="st-btn" id="trClrFocus">Full deck</button></div>`
                : "") +
              `<div class="za-prog">` +
              `<div class="za-pmeta"><span>Mastery · ${deck.length} cards</span><span>${counts.fluent} Fluent · ${dueCnt} Due</span></div>` +
              `<div class="za-pbar"><i style="width:${pFlu}%;background:var(--good)"></i><i style="width:${pRev}%;background:#6eb5ff"></i><i style="width:${pLrn}%;background:#f5c84b"></i></div>` +
              `</div>` +
              `<input type="checkbox" id="trHide"${hideAlg ? " checked" : ""} hidden />` +
              (c
                ? `<div class="za-card">` +
                  `<div class="za-meta"><span class="za-chip">${esc(c.tag)}</span><span class="za-dot m-${mState}">${mState}${rec ? ` · ${Math.round((rec.ok / rec.seen) * 100)}%` : ""}</span></div>` +
                  `<div class="za-hero"><div class="za-letters">${esc(heroLetters)}</div><div class="tr-title za-sub">${esc(c.title)}</div>${cueHtml}</div>` +
                  (c.setupScr
                    ? `<div class="za-scr"><div><small>Setup Scramble</small><code>${esc(c.setupScr)}</code></div><button type="button" class="za-ic za-sm" id="trCopyScr" title="Copy setup" aria-label="Copy setup">⧉</button></div>`
                    : "") +
                  `<div class="za-timer"><span class="za-tval" id="trTime">${fmtMs(dMs)}</span><button type="button" class="za-pri" id="trTimerBtn">${dRun ? "Stop" : "Start"}</button><button type="button" class="za-gho" id="trRevBtn">${revealed ? "Hide" : "Reveal"}</button></div>` +
                  `<div class="za-ans"${revealed ? "" : " hidden"}>` +
                  `<div class="za-alg">${algH(c.algParts, drillMode.endsWith("-c") ? "c" : "e")}</div>` +
                  (c.stdStr
                    ? `<div class="tr-cmp-box za-cmp"><div class="za-save">${c.saved > 0 ? "Saves " + c.saved + " moves vs std" : c.nComb + " moves"}</div><div class="za-std">Standard (${c.nStd}m): <code>${esc(c.stdStr)}</code></div></div>`
                    : "") +
                  `<p class="note" style="margin:2px 0 0;text-align:center">${esc(c.note)}</p>` +
                  `</div>` +
                  `<div class="tr-rate za-rate" role="group" aria-label="Rate recall">` +
                  `<button type="button" data-q="1" class="r-ag"><b>Again</b><small>${nextIvl(1)}</small></button>` +
                  `<button type="button" data-q="3" class="r-hd"><b>Hard</b><small>${nextIvl(3)}</small></button>` +
                  `<button type="button" data-q="4" class="r-gd"><b>Good</b><small>${nextIvl(4)}</small></button>` +
                  `<button type="button" data-q="5" class="r-ez"><b>Easy</b><small>${nextIvl(5)}</small></button>` +
                  `</div>` +
                  `</div>` +
                  `<div class="za-foot"><button type="button" class="za-lnk" id="trSkip">Skip card →</button><button type="button" class="za-lnk" id="trResetDb">Reset stats</button></div>`
                : '<p class="note">No drill cards match this filter.</p>');

            $("#trMode").onchange = (e) => {
              drillMode = e.target.value;
              curCard = null;
              renderDrill();
            };
            if ($("#trAdvG")) {
              $("#trAdvG").onchange = (e) => {
                advGrp = e.target.value;
                curCard = null;
                renderDrill();
              };
            }
            if ($("#trClrFocus")) {
              $("#trClrFocus").onclick = () => {
                focusTargets = null;
                curCard = null;
                renderDrill();
              };
            }
            $("#trHide").onchange = (e) => {
              hideAlg = e.target.checked;
              revealed = !hideAlg;
              renderDrill();
            };
            if ($("#trEye")) {
              $("#trEye").onclick = () => {
                hideAlg = !hideAlg;
                revealed = !hideAlg;
                renderDrill();
              };
            }
            if ($("#trCopyScr")) {
              $("#trCopyScr").onclick = async () => {
                if (!c || !c.setupScr) return;
                try { await navigator.clipboard.writeText(c.setupScr); if (window.toast) window.toast("Setup copied"); } catch {}
              };
            }
            if ($("#trTimerBtn")) {
              $("#trTimerBtn").onclick = () => (dRun ? stopTimer() : startTimer());
            }
            if ($("#trRevBtn")) {
              $("#trRevBtn").onclick = () => {
                revealed = !revealed;
                renderDrill();
              };
            }
            if ($("#trSkip")) {
              $("#trSkip").onclick = () => {
                stopTimer();
                curCard = pickNext(deck, curCard && curCard.id);
                revealed = !hideAlg;
                dMs = 0;
                renderDrill();
              };
            }
            if ($("#trSendSc")) {
              $("#trSendSc").onclick = () => {
                if (!c || !c.setupScr) return;
                const rs = rotFor(getST().sco), rv = rotFor(getST().sol);
                const oriented = getST().sco === getST().sol ? c.setupScr : [inv(rs), rv, c.setupScr, inv(rv), rs].filter(Boolean).join(" ").trim();
                $("#sc").value = oriented;
                goV("s");
                go();
              };
            }
            if ($("#trResetDb")) {
              let arm = 0;
              $("#trResetDb").onclick = (e) => {
                const b = e.currentTarget;
                if (!arm) {
                  arm = 1;
                  b.textContent = "Tap again to reset";
                  setTimeout(() => { arm = 0; if (b.isConnected) b.textContent = "Reset stats"; }, 2500);
                  return;
                }
                TDB = { v: 1, items: {}, hist: [] };
                saveDB();
                renderDrill();
              };
            }
            root.querySelectorAll(".tr-rate button").forEach((b) => {
              b.onclick = () => {
                stopTimer();
                if (!c) return;
                recordResult(c.id, c.lab, +b.dataset.q, dMs);
                curCard = pickNext(deck, c.id);
                revealed = !hideAlg;
                dMs = 0;
                renderDrill();
              };
            });
          }

          /* ===== Quick Quiz: Sticker-to-Letter Flashcards + Swap & Inverse Micro-Drills ===== */
          let quizMode = "sticker"; // sticker | rules
          let quizScope = "both"; // both | e | c
          let qCur = null, qT0 = 0, qScore = 0, qTotal = 0, qStreak = 0, qSumMs = 0, qFeedback = "";

          const FACE_LAYOUT = [
            ["U", 1, 0, ["A", "A", "B", "D", "", "B", "D", "C", "C"]],
            ["L", 0, 1, ["E", "E", "F", "H", "", "F", "H", "G", "G"]],
            ["F", 1, 1, ["I", "I", "J", "L", "", "J", "L", "K", "K"]],
            ["R", 2, 1, ["M", "M", "N", "P", "", "N", "P", "O", "O"]],
            ["B", 3, 1, ["Q", "Q", "R", "T", "", "R", "T", "S", "S"]],
            ["D", 1, 2, ["U", "U", "V", "X", "", "V", "X", "W", "W"]],
          ];
          const EDGE_CELLS = [1, 3, 5, 7];
          const CORN_CELLS = [0, 2, 6, 8];

          function orientColors() {
            const V3 = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
            const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
            const key = (v) => Object.keys(V3).find((k) => V3[k] + "" === v + "");
            const [t, f] = (getST().sol || "U:F").split(":");
            const r = key(cr(V3[t], V3[f]));
            return { U: t, F: f, R: r, B: OPF[f], L: OPF[r], D: OPF[t] };
          }

          function nextStickerQ() {
            const fIdx = Math.floor(Math.random() * 6);
            const [face, , , grid] = FACE_LAYOUT[fIdx];
            const pool = quizScope === "e" ? EDGE_CELLS : quizScope === "c" ? CORN_CELLS : [...EDGE_CELLS, ...CORN_CELLS];
            const cell = pool[Math.floor(Math.random() * pool.length)];
            const rawL = grid[cell];
            const kind = EDGE_CELLS.includes(cell) ? "edge" : "corner";
            qCur = { face, cell, rawL, ans: dp(rawL), kind };
            qT0 = performance.now();
          }

          function nextRuleQ() {
            const kinds = [];
            if (getST().em === "m2") kinds.push("m2swap", "advm2grp");
            if (getST().em === "oz" || getST().cm === "oz") kinds.push("ozslot", "ozhelp");
            if (!kinds.length) kinds.push("m2swap", "ozslot", "advm2grp");
            const pick = kinds[Math.floor(Math.random() * kinds.length)];
            if (pick === "m2swap") {
              const letters = ["C", "W", "I", "S", "A", "Q", "B", "J"];
              const l = letters[Math.floor(Math.random() * letters.length)];
              const ans = opp(l) ? dp(OPP[l]) : dp(l);
              const opts = [...new Set([ans, dp(l), dp("C"), dp("W"), dp("I"), dp("S")])].slice(0, 4).sort();
              qCur = {
                prompt: `2nd letter of an M2 pair is ${dp(l)} (${E[l]}) → which target alg do you execute?`,
                opts,
                ans,
                explain: opp(l) ? `${dp(l)} is on the M-slice (C↔W, I↔S), so 2nd slot executes ${ans}.` : `${dp(l)} is not swapped on the 2nd slot, so execute ${ans} normally.`,
              };
            } else if (pick === "ozslot") {
              const isE = getST().em === "oz" || Math.random() < 0.5;
              const M = isE ? E : Q;
              const pool = Object.keys(M).filter((l) => l !== "C" && l !== (isE ? "Q" : "B") && !(isE && l === "A") && !(!isE && (l === "N" || l === "Q")));
              const l = pool[Math.floor(Math.random() * pool.length)];
              const slot = Math.random() < 0.5 ? 1 : 2;
              const ans = slot === 1 ? "Forward (table alg)" : "Inverse";
              qCur = {
                prompt: `Orozco ${isE ? "edge" : "corner"} target ${dp(l)} (${M[l]}) in ${slot === 1 ? "1st (odd)" : "2nd (even)"} slot → which alg?`,
                opts: ["Forward (table alg)", "Inverse", "Skip (helper)"],
                ans,
                explain: slot === 1 ? "1st/odd slot uses the forward table commutator." : "2nd/even slot uses the inverse commutator.",
              };
            } else if (pick === "ozhelp") {
              const isE = getST().em === "oz" || Math.random() < 0.5;
              const helper = isE ? "Q" : "B";
              const other = isE ? "G" : "J";
              const firstHelper = Math.random() < 0.5;
              const pair = firstHelper ? dp(helper) + " " + dp(other) : dp(other) + " " + dp(helper);
              const ans = firstHelper ? "Skip helper, then Inverse" : "Forward, then skip helper";
              qCur = {
                prompt: `Orozco ${isE ? "edge" : "corner"} pair "${pair}" (${dp(helper)} is helper) → how do you execute?`,
                opts: ["Skip helper, then Inverse", "Skip helper, then Forward", "Forward, then skip helper", "Inverse, then skip helper"],
                ans,
                explain: `Helper ${dp(helper)} takes no moves but STILL occupies its slot, so ${dp(other)} uses ${firstHelper ? "2nd-slot Inverse" : "1st-slot Forward"}.`,
              };
            } else {
              const samplePairs = [
                ["A", "C"], ["I", "B"], ["D", "S"], ["E", "G"], ["B", "D"], ["B", "W"], ["W", "C"], ["J", "V"],
              ];
              const [a, c] = samplePairs[Math.floor(Math.random() * samplePairs.length)];
              const g = classifyAdvPair(a, c);
              const ans = (ADV_GROUPS.find((x) => x[0] === g) || [, ""])[1];
              const others = ADV_GROUPS.map((x) => x[1]).filter((x) => x !== ans).sort(() => Math.random() - 0.5).slice(0, 3);
              qCur = {
                prompt: `Identify the Advanced M2 pair group for "${dp(a)} ${dp(c)}" (${E[a]} → ${E[c]}):`,
                opts: [ans, ...others].sort(),
                ans,
                explain: `${dp(a)} ${dp(c)} belongs to "${ans}" (alg: ${advAlg(a, c) || "std"}).`,
              };
            }
            qT0 = performance.now();
          }

          function renderQuiz() {
            const root = $("#trBody");
            if (!root) return;
            if (!qCur) quizMode === "sticker" ? nextStickerQ() : nextRuleQ();
            const avg = qTotal ? Math.round(qSumMs / qTotal) : 0;
            const o = orientColors();
            const letters = [...(getST().sch && getST().sch.length === 24 ? getST().sch : SPF)];

            let body = "";
            if (quizMode === "sticker") {
              const netH =
                '<div class="st-net tr-net">' +
                FACE_LAYOUT.map(
                  ([f, x, y, grid]) =>
                    `<div class="st-nf" style="grid-column:${x + 1};grid-row:${y + 1}">` +
                    grid
                      .map((_, ci) => {
                        const hit = qCur.face === f && qCur.cell === ci;
                        return `<i style="background:${COL[o[f]]}" class="${hit ? "tr-hit" : ""}">${hit ? "?" : ""}</i>`;
                      })
                      .join("") +
                    "</div>",
                ).join("") +
                "</div>";
              body =
                `<div class="tr-bar"><div class="seg" id="qScope"><button type="button" data-s="both" class="${quizScope === "both" ? "on" : ""}">Both</button><button type="button" data-s="e" class="${quizScope === "e" ? "on" : ""}">Edges</button><button type="button" data-s="c" class="${quizScope === "c" ? "on" : ""}">Corners</button></div></div>` +
                `<p class="note" style="margin:4px 0">Solving orientation: ${esc(olab(getST().sol))}. Tap or type the letter for the highlighted ${qCur.kind} sticker:</p>` +
                netH +
                `<div class="tr-lgrid" id="qLetters">` +
                letters.map((ch) => `<button type="button" data-l="${esc(ch)}">${esc(ch)}</button>`).join("") +
                `</div>`;
            } else {
              body =
                `<div class="tr-qcard"><div class="tr-qprompt">${esc(qCur.prompt)}</div><div class="tr-qopts" id="qOpts">` +
                qCur.opts.map((opt) => `<button type="button" data-o="${esc(opt)}">${esc(opt)}</button>`).join("") +
                `</div></div>`;
            }

            root.innerHTML =
              `<div class="seg" id="qModeBar" style="margin-bottom:8px"><button type="button" data-qm="sticker" class="${quizMode === "sticker" ? "on" : ""}">Sticker Flashcards</button><button type="button" data-qm="rules" class="${quizMode === "rules" ? "on" : ""}">Swap &amp; Inverse Quiz</button></div>` +
              `<div class="tr-stats"><span>Score ${qScore}/${qTotal}</span><span>Streak ${qStreak}</span><span>Avg ${avg} ms</span></div>` +
              (qFeedback ? `<div class="tr-fb">${qFeedback}</div>` : "") +
              body;

            $("#qModeBar").onclick = (e) => {
              const b = e.target.closest("button");
              if (!b) return;
              quizMode = b.dataset.qm;
              qCur = null;
              qFeedback = "";
              renderQuiz();
            };
            if ($("#qScope")) {
              $("#qScope").onclick = (e) => {
                const b = e.target.closest("button");
                if (!b) return;
                quizScope = b.dataset.s;
                qCur = null;
                renderQuiz();
              };
            }
            if ($("#qLetters")) {
              $("#qLetters").onclick = (e) => {
                const b = e.target.closest("button");
                if (!b) return;
                const dt = Math.round(performance.now() - qT0);
                qTotal++;
                qSumMs += dt;
                const ok = b.dataset.l === qCur.ans;
                if (ok) {
                  qScore++;
                  qStreak++;
                  qFeedback = `<span class="ok">✓ ${esc(qCur.ans)} (${dt} ms)</span>`;
                } else {
                  qStreak = 0;
                  qFeedback = `<span class="no">✗ You tapped ${esc(b.dataset.l)} — correct was ${esc(qCur.ans)}</span>`;
                }
                recordResult("rec:" + qCur.kind[0] + ":" + qCur.rawL, qCur.ans, ok ? (dt < 1800 ? 5 : 4) : 1, dt);
                nextStickerQ();
                renderQuiz();
              };
            }
            if ($("#qOpts")) {
              $("#qOpts").onclick = (e) => {
                const b = e.target.closest("button");
                if (!b) return;
                const dt = Math.round(performance.now() - qT0);
                qTotal++;
                qSumMs += dt;
                const ok = b.dataset.o === qCur.ans;
                if (ok) {
                  qScore++;
                  qStreak++;
                  qFeedback = `<span class="ok">✓ Correct (${dt} ms)</span> · ${esc(qCur.explain)}`;
                } else {
                  qStreak = 0;
                  qFeedback = `<span class="no">✗ ${esc(qCur.explain)}</span>`;
                }
                nextRuleQ();
                renderQuiz();
              };
            }
          }

          /* ===== Audio-Memo Pacer & Recall Trainer ===== */
          let auLen = 8, auGrp = "pair", auMs = 1100, auPause = 5, auVoice = true, auSrc = "letters";
          let auPhase = "idle"; // idle | show | pause | recall | done
          let auSeq = [], auIdx = 0, auTimer = 0, auLeft = 0, auResult = null;

          function clearAu() {
            clearTimeout(auTimer);
            clearInterval(auTimer);
            try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch {}
          }

          function genMemoSeq(n) {
            const buf = new Set([getST().eb, getST().cb]);
            const pool = [...SPF].filter((l) => !buf.has(l)).map((l) => dp(l));
            const out = [];
            while (out.length < n) {
              const ch = pool[Math.floor(Math.random() * pool.length)];
              if (out[out.length - 1] === ch) continue;
              out.push(ch);
            }
            return out;
          }

          function speakText(txt) {
            if (!auVoice || !("speechSynthesis" in window)) return;
            try {
              speechSynthesis.cancel();
              const u = new SpeechSynthesisUtterance(txt);
              u.lang = "en-US";
              u.rate = Math.min(1.8, Math.max(0.8, 1200 / Math.max(400, auMs)));
              speechSynthesis.speak(u);
            } catch {}
          }

          function startAudioMemo() {
            clearAu();
            auSeq = genMemoSeq(auLen);
            const chunks = auGrp === "pair"
              ? Array.from({ length: Math.ceil(auSeq.length / 2) }, (_, i) => {
                  const rawPair = auSeq.slice(i * 2, i * 2 + 2).join("");
                  if (auSrc === "words" && typeof LetterPairs !== "undefined") {
                    const en = LetterPairs.getEntry(LetterPairs.toCanonKey(rawPair));
                    if (en && en.w) return en.w;
                  }
                  return rawPair.split("").join(" ");
                })
              : auSeq.map((ch) => {
                  if (auSrc === "words" && typeof LetterPairs !== "undefined") {
                    const en = LetterPairs.getEntry(LetterPairs.toCanonKey(ch));
                    if (en && en.w) return en.w;
                  }
                  return ch;
                });
            auPhase = "show";
            auIdx = 0;
            auResult = null;
            renderAudio(chunks[0]);
            speakText(chunks[0]);
            const nextStep = () => {
              auIdx++;
              if (auIdx < chunks.length) {
                renderAudio(chunks[auIdx]);
                speakText(chunks[auIdx]);
                auTimer = setTimeout(nextStep, auMs);
              } else if (auPause > 0) {
                auPhase = "pause";
                auLeft = auPause;
                renderAudio("");
                auTimer = setInterval(() => {
                  auLeft--;
                  if (auLeft <= 0) {
                    clearInterval(auTimer);
                    auPhase = "recall";
                    renderAudio("");
                  } else renderAudio("");
                }, 1000);
              } else {
                auPhase = "recall";
                renderAudio("");
              }
            };
            auTimer = setTimeout(nextStep, auMs);
          }

          function renderAudio(flashChunk) {
            const root = $("#trBody");
            if (!root) return;
            const hasSpeech = "speechSynthesis" in window;
            let stage = "";
            if (auPhase === "idle") {
              stage = `<div class="tr-stage"><p class="note">Paces ${auLen} letters (${auGrp === "pair" ? "pairs" : "singles"}) at ${(auMs / 1000).toFixed(1)}s each, waits ${auPause}s, then tests recall.</p><button type="button" class="p" id="auStart">Start Audio Memo</button></div>`;
            } else if (auPhase === "show") {
              stage = `<div class="tr-stage"><div class="tr-flash">${esc(flashChunk || "")}</div><small>Chunk ${auIdx + 1} · ${auVoice && hasSpeech ? "Voice + Visual" : "Visual flash"}</small><button type="button" class="st-btn" id="auStop">Cancel</button></div>`;
            } else if (auPhase === "pause") {
              stage = `<div class="tr-stage"><div class="tr-flash">Hold… ${auLeft}s</div><small>Retention pause</small><button type="button" class="st-btn" id="auSkipP">Recall now</button></div>`;
            } else if (auPhase === "recall") {
              stage = `<div class="tr-stage"><label class="st-f"><b>Type the memo you heard</b><input type="text" id="auIn" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="e.g. ${auSeq.slice(0, 4).join("")}..." /></label><button type="button" class="p" id="auCheck">Check recall</button></div>`;
            } else if (auPhase === "done" && auResult) {
              stage =
                `<div class="tr-stage">` +
                `<div class="tr-score">Accuracy: <b>${auResult.pct}%</b> (${auResult.ok}/${auResult.total})</div>` +
                `<div class="tr-diff">${auResult.cells.map((c) => `<span class="${c.ok ? "ok" : "no"}">${esc(c.exp)}${c.ok ? "" : `(${esc(c.got || "·")})`}</span>`).join(" ")}</div>` +
                ((() => { if (typeof LetterPairs === "undefined") return ""; const miss = []; for (let i = 0; i + 1 < auResult.cells.length; i += 2) { if (!auResult.cells[i].ok || !auResult.cells[i + 1].ok) { const pk = LetterPairs.toCanonKey(auResult.cells[i].exp + auResult.cells[i + 1].exp); const en = LetterPairs.getEntry(pk); if (en && (en.w || en.emoji)) miss.push(`${esc(auResult.cells[i].exp + auResult.cells[i + 1].exp)}: ${en.emoji ? esc(en.emoji) + " " : ""}${esc(en.w || "")}`); } } return miss.length ? `<div class="note" style="text-align:center">Missed cues: ${miss.join(" · ")}</div>` : ""; })()) +
                `<button type="button" class="p" id="auStart">Try another memo</button>` +
                `</div>`;
            }

            root.innerHTML =
              `<div class="flt-grid">` +
              `<label class="st-f"><b>Length</b><select id="auLen">${[6, 8, 10, 12, 14].map((n) => `<option value="${n}"${auLen === n ? " selected" : ""}>${n} letters</option>`).join("")}</select></label>` +
              `<label class="st-f"><b>Grouping</b><select id="auGrp"><option value="pair"${auGrp === "pair" ? " selected" : ""}>Letter pairs</option><option value="single"${auGrp === "single" ? " selected" : ""}>Single letters</option></select></label>` +
              `<label class="st-f"><b>Pace</b><select id="auMs">${[[1600, "Slow (1.6s)"], [1100, "Medium (1.1s)"], [750, "Fast (0.75s)"], [500, "Sprint (0.5s)"]].map(([v, l]) => `<option value="${v}"${auMs === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>` +
              `<label class="st-f"><b>Retention</b><select id="auPause">${[0, 3, 5, 10, 15].map((s) => `<option value="${s}"${auPause === s ? " selected" : ""}>${s === 0 ? "None" : s + "s pause"}</option>`).join("")}</select></label>` +
              `<label class="st-f" style="grid-column:1/-1"><b>Audio prompt</b><select id="auSrc"><option value="letters"${auSrc === "letters" ? " selected" : ""}>Letter pairs / singles</option><option value="words"${auSrc === "words" ? " selected" : ""}>Your saved dictionary words (recall letters)</option></select></label>` +
              `</div>` +
              `<label class="tr-chk"><input type="checkbox" id="auVoice"${auVoice && hasSpeech ? " checked" : ""}${hasSpeech ? "" : " disabled"}/> Speak aloud (Web Speech)${hasSpeech ? "" : " — visual flash fallback active"}</label>` +
              stage;

            $("#auLen").onchange = (e) => { auLen = +e.target.value; if (auPhase === "idle") renderAudio(); };
            $("#auGrp").onchange = (e) => { auGrp = e.target.value; if (auPhase === "idle") renderAudio(); };
            $("#auMs").onchange = (e) => { auMs = +e.target.value; if (auPhase === "idle") renderAudio(); };
            $("#auPause").onchange = (e) => { auPause = +e.target.value; if (auPhase === "idle") renderAudio(); };
            if ($("#auSrc")) $("#auSrc").onchange = (e) => { auSrc = e.target.value; if (auPhase === "idle") renderAudio(); };
            $("#auVoice").onchange = (e) => { auVoice = e.target.checked; };
            if ($("#auStart")) $("#auStart").onclick = startAudioMemo;
            if ($("#auStop")) $("#auStop").onclick = () => { clearAu(); auPhase = "idle"; renderAudio(); };
            if ($("#auSkipP")) $("#auSkipP").onclick = () => { clearAu(); auPhase = "recall"; renderAudio(); };
            if ($("#auCheck")) {
              const grade = () => {
                const got = ($("#auIn").value || "").toUpperCase().replace(/[^A-Z]/g, "").split("");
                let ok = 0;
                const cells = auSeq.map((exp, i) => {
                  const hit = got[i] === exp;
                  if (hit) ok++;
                  return { exp, got: got[i] || "", ok };
                });
                auResult = { ok, total: auSeq.length, pct: Math.round((ok / auSeq.length) * 100), cells };
                auPhase = "done";
                renderAudio();
              };
              $("#auCheck").onclick = grade;
              $("#auIn").onkeydown = (e) => { if (e.key === "Enter") grade(); };
              $("#auIn").focus();
            }
          }

          function render() {
            const box = $("#guideTrain");
            if (!box) return;
            if (!$("#trSubTabs")) {
              box.innerHTML =
                `<div class="seg" id="trSubTabs" style="margin-bottom:10px">` +
                `<button type="button" data-st="drill" class="on">Alg &amp; Target Drill</button>` +
                `<button type="button" data-st="quiz">Quick Quiz</button>` +
                `<button type="button" data-st="audio">Audio Memo</button>` +
                `</div><div id="trBody"></div>`;
              $("#trSubTabs").onclick = (e) => {
                const b = e.target.closest("button");
                if (!b) return;
                stopTimer();
                clearAu();
                subTab = b.dataset.st;
                $("#trSubTabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
                renderActive();
              };
            }
            renderActive();
          }

          function renderActive() {
            if (subTab === "drill") renderDrill();
            else if (subTab === "quiz") renderQuiz();
            else renderAudio();
          }

          function openFocusDrill(targets, mode) {
            focusTargets = Array.isArray(targets) && targets.length ? targets : null;
            if (mode) drillMode = mode;
            else if (focusTargets && focusTargets.some((t) => t.length === 2)) drillMode = "adv-m2";
            else drillMode = defaultMode();
            subTab = "drill";
            curCard = null;
            goV("d");
            const tb = document.querySelector('[data-guide="train"]');
            if (tb) tb.click();
            else render();
          }

          document.addEventListener("keydown", (e) => {
            const dEl = $("#d"), trEl = $("#guideTrain");
            if (!dEl || dEl.hidden || !trEl || trEl.hidden) return;
            if (e.target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable)) return;
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            if (subTab === "quiz" && quizMode === "sticker" && /^[a-z]$/i.test(e.key)) {
              const btn = trEl.querySelector(`#qLetters button[data-l="${e.key.toUpperCase()}"]`);
              if (btn) { e.preventDefault(); btn.click(); }
            } else if (subTab === "drill") {
              if (e.code === "Space") {
                e.preventDefault();
                if (!e.repeat && $("#trTimerBtn")) $("#trTimerBtn").click();
              } else if (e.key === "r" || e.key === "R") {
                if ($("#trRevBtn")) { e.preventDefault(); $("#trRevBtn").click(); }
              } else if (/^[1-4]$/.test(e.key)) {
                const mapQ = { "1": "1", "2": "3", "3": "4", "4": "5" };
                const btn = trEl.querySelector(`.tr-rate button[data-q="${mapQ[e.key]}"]`);
                if (btn) { e.preventDefault(); btn.click(); }
              }
            }
          });

          return {
            render,
            getWeakest,
            openFocusDrill,
            recordResult,
            loadDB: () => TDB,
            classifyAdvPair,
            ADV_GROUPS,
          };
        })();
        if (typeof globalThis !== "undefined") globalThis.Trainer = Trainer;

        const LetterPairs = createLetterPairs({ $, esc, dp, getCUR: () => getCUR(), getST: () => getST(), getTrainer: () => Trainer, goV });

  return Trainer;
}
