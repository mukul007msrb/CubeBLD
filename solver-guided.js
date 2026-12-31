/* Smart-Cube Guided Practice Mode for BLD Solver */
export function createGuidedPractice(deps) {
  const { $, esc, ordR, expandRepeats, dp, isEOZ, isCOZ, toks, len, cKey, ID, ROT, run, getST, ent, alg, ozA } = deps;

          let active = false;
          let connected = false;
          let deviceName = "";
          let solRef = null;
          let steps = [];
          let idx = 0;
          let stepStartState = null;
          let liveState = null;
          let expectedState = null;
          let wrongStates = [];
          let stepMoves = [];
          let statusMsg = "";
          let statusKind = "info";
          let hideAlg = false;

          function checkConn() {
            try {
              if (window.getSmartCubeStatus) {
                const st = window.getSmartCubeStatus();
                connected = !!st.connected;
                deviceName = st.deviceName || "";
              }
            } catch {}
          }

          function buildSteps(R) {
            if (!R) return [];
            const seq = ordR(R);
            const out = [];
            for (const r of seq) {
              const aStr = expandRepeats(r.a.join(" ").replace(/\s+/g, " ").trim());
              if (!aStr) continue;
              const isEdge = R.ex.includes(r);
              const isCorn = R.c.includes(r);
              const isPar = R.par === r;
              let label = isPar ? "Parity" : r.cm ? dp(r.cm[0].t) + " " + dp(r.cm[1].t) + " (Adv M2)" : dp(r.t);
              if (!isPar && !r.cm) {
                if (r.sw) label += " → " + dp(r.u) + " (M2 2nd swap)";
                else if (r.iv) label += " (Orozco inverse)";
                else if (isEdge && isEOZ()) label += " (Orozco 1st)";
                else if (isCorn && isCOZ()) label += " (Orozco 1st)";
              }
              const hwMoves = toks(aStr).reduce((sum, [c, n]) => {
                const mult = /^[MESrludfb]$/.test(c) ? 2 : 1;
                return sum + mult * (Math.abs(n) === 2 ? 2 : 1);
              }, 0);
              out.push({ r, isEdge, isCorn, isPar, algStr: aStr, label, nMoves: len(aStr), hwMoves });
            }
            return out;
          }

          const ID_CK = cKey(ID);
          function canonState(c) {
            const r = ROT.find(([rr]) => cKey(run(rr, c)) === ID_CK);
            return "" + (r ? run(r[0], c) : c);
          }

          function prepareStep() {
            stepMoves = [];
            wrongStates = [];
            if (!steps.length || idx >= steps.length) {
              expectedState = null;
              statusMsg = "All steps completed! Cube solved.";
              statusKind = "ok";
              render();
              return;
            }
            const st = steps[idx];
            stepStartState = liveState.slice();
            expectedState = run(st.algStr, stepStartState);
            const r = st.r;
            if (st.isEdge && r.sw && getST().em === "m2") {
              try {
                const wrongE = ent("e", r.t);
                if (wrongE) {
                  const wAlg = expandRepeats(alg(wrongE).join(" "));
                  wrongStates.push({
                    state: canonState(run(wAlg, stepStartState)),
                    msg: `Mistake: Executed ${dp(r.t)} instead of ${dp(r.u)} on 2nd slot of M2 pair!`,
                  });
                }
              } catch {}
            }
            if ((st.isEdge && isEOZ()) || (st.isCorn && isCOZ())) {
              const k = st.isEdge ? "e" : "c";
              if (!r.sk && !(k === "e" && r.t === "A") && !(k === "c" && (r.t === "N" || r.t === "Q"))) {
                try {
                  const e = ent(k, r.t);
                  if (e) {
                    const wrongDir = r.iv ? 0 : 1;
                    const wAlg = expandRepeats(ozA(e, k, wrongDir).join(" "));
                    wrongStates.push({
                      state: canonState(run(wAlg, stepStartState)),
                      msg: `Mistake: Executed ${r.iv ? "forward" : "inverse"} Orozco alg instead of ${r.iv ? "inverse" : "forward"} for ${dp(r.t)}!`,
                    });
                  }
                } catch {}
              }
            }
            statusMsg = `Execute ${st.label} (${st.nMoves} moves)…`;
            statusKind = "info";
            render();
          }

          function formatStepMoves(list) {
            if (!list.length) return "";
            try {
              if (window.document && parent.document.getElementById("t")) {
                const tw = parent.document.getElementById("t").contentWindow;
                if (tw && tw.SmartCube && tw.SmartCube.coalesceSlices) {
                  return tw.SmartCube.coalesceSlices(list).map((x) => x.m).join(" ");
                }
              }
            } catch {}
            return list.map((x) => (typeof x === "string" ? x : x.m)).join(" ");
          }
          function start() {
            if (!solRef) return;
            steps = buildSteps(solRef);
            idx = 0;
            liveState = solRef.start.slice();
            active = true;
            prepareStep();
          }

          function stop() {
            active = false;
            statusMsg = "";
            render();
          }

          function onMove(ev) {
            if (!active || !ev || !ev.move || !steps.length || idx >= steps.length) return;
            const mvStr = String(ev.move).trim();
            if (!mvStr) return;
            try {
              liveState = run(mvStr, liveState);
            } catch {
              return;
            }
            if (/^[xyz][2']?$/.test(mvStr)) return;
            stepMoves.push({ m: mvStr, t: performance.now() });
            const curKey = canonState(liveState);
            if (expectedState && curKey === canonState(expectedState)) {
              const doneLabel = steps[idx].label;
              liveState = expectedState.slice();
              idx++;
              if (idx < steps.length) {
                prepareStep();
                statusMsg = `✓ ${doneLabel} done! Next: ${steps[idx].label}`;
                statusKind = "ok";
                render();
              } else {
                prepareStep();
              }
              return;
            }
            for (const w of wrongStates) {
              if (curKey === w.state) {
                statusMsg = w.msg;
                statusKind = "err";
                render();
                return;
              }
            }
            const curStep = steps[idx];
            const maxAllowed = Math.max(curStep.nMoves, curStep.hwMoves || curStep.nMoves) + 4;
            if (stepMoves.length > maxAllowed) {
              statusMsg = `Off-target move sequence (${stepMoves.length} moves vs ~${curStep.hwMoves || curStep.nMoves} turns). Tap Reset step to retry.`;
              statusKind = "err";
            } else {
              statusMsg = `${stepMoves.length} / ~${curStep.nMoves} moves…`;
              statusKind = "info";
            }
            render();
          }

          function onStatus(st) {
            connected = !!(st && st.connected);
            deviceName = (st && st.deviceName) || "";
            render();
          }

          function bindSolution(R) {
            solRef = R;
            checkConn();
            if (active) start();
            else render();
          }

          function render() {
            const box = $("#gpCard");
            if (!box) return;
            if (!solRef) { box.hidden = true; return; }
            box.hidden = false;
            const st = steps[idx];
            box.innerHTML =
              `<div class="gp-hd"><div><b>Guided Practice</b> <small>${connected ? esc(deviceName || "Smart Cube connected") : "No smart cube connected"}</small></div>` +
              `<div class="gp-acts">` +
              (!connected ? `<button type="button" class="st-btn" id="gpConn">Connect Bluetooth</button>` : "") +
              `<button type="button" class="${active ? "st-btn" : "p"}" id="gpToggle"${!connected && !active ? " disabled" : ""}>${active ? "Stop Guided" : "Start Guided"}</button>` +
              `</div></div>` +
              (active
                ? `<div class="gp-body">` +
                  `<div class="gp-prog">Step ${Math.min(idx + 1, steps.length)} / ${steps.length}` +
                  `<label class="gp-hk"><input type="checkbox" id="gpHide"${hideAlg ? " checked" : ""}/> Hide alg</label></div>` +
                  (st
                    ? `<div class="gp-step"><b>${esc(st.label)}</b>` +
                      (!hideAlg ? `<code class="alg">${esc(st.algStr)}</code>` : `<small class="note">Algorithm hidden — execute from memory</small>`) +
                      `</div>`
                    : "") +
                  `<div class="gp-st gp-${statusKind}" id="gpStatus">${esc(statusMsg)}</div>` +
                  (stepMoves.length ? `<div class="gp-mvs">Moves: <code>${esc(formatStepMoves(stepMoves))}</code></div>` : "") +
                  `<div class="gp-foot"><button type="button" class="st-btn" id="gpReset">Reset step</button><button type="button" class="st-btn" id="gpSkip"${idx >= steps.length ? " disabled" : ""}>Skip step</button></div>` +
                  `</div>`
                : `<p class="note" style="margin:0">Connect a Bluetooth smart cube to verify each target/pair live and catch M2 swap or Orozco inverse mistakes immediately.</p>`);

            if ($("#gpConn")) $("#gpConn").onclick = () => { try { if (window.toggleSmartCubeConnect) window.toggleSmartCubeConnect(); } catch {} };
            if ($("#gpToggle")) $("#gpToggle").onclick = () => (active ? stop() : start());
            if ($("#gpHide")) $("#gpHide").onchange = (e) => { hideAlg = e.target.checked; render(); };
            if ($("#gpReset")) $("#gpReset").onclick = () => { liveState = stepStartState.slice(); prepareStep(); };
            if ($("#gpSkip")) $("#gpSkip").onclick = () => {
              if (idx < steps.length) {
                liveState = expectedState.slice();
                idx++;
                prepareStep();
              }
            };
          }

          return {
            bindSolution, start, stop, onMove, onStatus,
            getState: () => ({ active, connected, idx, total: steps.length, statusMsg, statusKind, stepMoves, currentAlg: steps[idx] ? steps[idx].algStr : '' }),
          };
}
