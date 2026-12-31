/* 3D Interactive Cube Player & Dedicated 3D Solve Replay Window */
export function createSolver3D(deps) {
  const { $, esc, fmt, toks, run, inv, rotFor, ordR, pairs, nG, COL, FN, ID, S, ROT, getST, cmb, alg, ent, all, V, B, app, mv, sl } = deps;
        const X3 = { tok: 0 },
          X3H =
            '<div class="x3s" id="x3s"><span class="x3ph" id="x3ph" hidden></span><div id="x3n"></div><div class="x3z"><button id="x3i" aria-label="Zoom in">+</button><button id="x3o" aria-label="Zoom out">−</button><button id="x3h" aria-label="Reset view" title="Reset view">⌂</button></div></div><div class="x3sc-wrap"><input type="range" id="x3sc" min="0" max="0" value="0" aria-label="Replay progress" /></div><div class="x3r"><button id="x3a" aria-label="Solved cube, start of scramble">⏮</button><button id="x3b" aria-label="Step back">◀</button><button id="x3p" class="p" style="min-width:92px">Play</button><button id="x3c" aria-label="Step forward">▶</button><button id="x3e" aria-label="Jump to solved">⏭</button><select id="x3v" aria-label="Speed"><option value="rt">Real-time</option><option value="520">Slow</option><option value="300" selected>Normal</option><option value="120">Fast</option></select><button id="x3q" aria-label="Scrambled cube">Scr</button></div><p class="note" id="x3t"></p><div id="x3m"></div>';
        const FT3 = (() => {
          const h = 28,
            I = [
              [1, 0, 0],
              [0, 1, 0],
              [0, 0, 1],
            ];
          return {
            F: [I, [0, 0, h]],
            B: [
              [
                [-1, 0, 0],
                [0, 1, 0],
                [0, 0, -1],
              ],
              [0, 0, -h],
            ],
            R: [
              [
                [0, 0, 1],
                [0, 1, 0],
                [-1, 0, 0],
              ],
              [h, 0, 0],
            ],
            L: [
              [
                [0, 0, -1],
                [0, 1, 0],
                [1, 0, 0],
              ],
              [-h, 0, 0],
            ],
            U: [
              [
                [1, 0, 0],
                [0, 0, -1],
                [0, 1, 0],
              ],
              [0, -h, 0],
            ],
            D: [
              [
                [1, 0, 0],
                [0, 0, 1],
                [0, -1, 0],
              ],
              [0, h, 0],
            ],
          };
        })();
        const fm3 = (R, p) =>
            "matrix3d(" +
            [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, p[0], p[1], p[2], 1] +
            ")",
          mv3 = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]),
          mm3 = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])),
          rc3 = (ax, t) => {
            const c = Math.cos(t),
              s = Math.sin(t);
            return ax == 0
              ? [
                  [1, 0, 0],
                  [0, c, -s],
                  [0, s, c],
                ]
              : ax == 1
                ? [
                    [c, 0, -s],
                    [0, 1, 0],
                    [s, 0, c],
                  ]
                : [
                    [c, -s, 0],
                    [s, c, 0],
                    [0, 0, 1],
                  ];
          };
        function plInit(R) {
          const bx = $("#x3s");
          if (!bx) return;
          const tok = ++X3.tok,
            sc = $("#x3n"),
            G = 60,
            els = [];
          const DEG = Math.PI / 180;
          const CROSS_DOWN_M = {
            D: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
            U: rc3(2, Math.PI),
            F: rc3(0, Math.PI / 2),
            B: rc3(0, -Math.PI / 2),
            R: rc3(2, Math.PI / 2),
            L: rc3(2, -Math.PI / 2),
          };
          const initCrossFace =
            window._scReplayLog && window._scReplayMeta && window._scReplayMeta.ms && window._scReplayMeta.ms.crossFace
              ? window._scReplayMeta.ms.crossFace
              : "D";
          const baseCamM = () => mm3(mm3(rc3(0, -28 * DEG), rc3(1, -35 * DEG)), CROSS_DOWN_M[initCrossFace] || CROSS_DOWN_M.D);
          let camM = baseCamM(),
            zm = 0.83,
            st = R.col.slice(),
            idx = 0,
            busy = false,
            playing = false;
          const piv = document.createElement("div");
          piv.className = "x3piv";
          sc.appendChild(piv);
          let animId = 0, animRaf = 0, pivEls = [];
          const stickerEls = [];
          const mk = (o, f, x, y, z, w, slot) => {
            const [M, q] = FT3[f],
              e = document.createElement("div");
            e.className = "x3f";
            let i = null;
            if (slot >= 0) {
              i = document.createElement("i");
              e.appendChild(i);
            }
            const p = [x * G + q[0], -y * G + q[1], z * G + q[2]];
            e.style.transform = fm3(M, p);
            o = { el: e, i, slot, w, lastCol: "" };
            sc.appendChild(e);
            els.push(o);
            if (i) stickerEls.push(o);
          };
          S.forEach(([[x, y, z]], i) => mk(0, FN[i], x, y, z, [x, y, z], i));
          for (const x of all)
            for (const y of all)
              for (const z of all) {
                if (!x && !y && !z) continue;
                for (const f in V) if (x * V[f][0] + y * V[f][1] + z * V[f][2] != 1) mk(0, f, x, y, z, [x, y, z], -1);
              }
          const releasePiv = () => {
            if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
            piv.style.transform = "";
            if (pivEls.length) {
              const frag = document.createDocumentFragment();
              for (let j = 0; j < pivEls.length; j++) frag.appendChild(pivEls[j].el);
              sc.appendChild(frag);
              pivEls = [];
            }
          };
          const paint = () => {
            for (let j = 0; j < stickerEls.length; j++) {
              const o = stickerEls[j];
              const col = COL[FN[st[o.slot]]];
              if (o.lastCol !== col) {
                o.lastCol = col;
                o.i.style.background = col;
              }
            }
          };
          const cam = () => (sc.style.transform = "scale(" + zm + ") " + fm3(camM, [0, 0, 0]));
          let nS = 0;
          const mvs = [];
          let replayMode = window._scReplayLog ? "actual" : "planned";
          const initStartSt =
            replayMode === "actual" && window._scReplayMeta && Array.isArray(window._scReplayMeta.startState) && window._scReplayMeta.startState.length === 54
              ? window._scReplayMeta.startState.slice()
              : null;
          try {
            if (replayMode === "actual") {
              if (!initStartSt) {
                toks($("#sc").value).forEach(([c, n]) => mvs.push([c, n, -1]));
                nS = mvs.length;
              }
            } else {
              const rs = rotFor(getST().sco),
                c0 = run(rs + " " + $("#sc").value + " " + inv(rs), ID),
                r = ROT.find(([rr]) => "" + run(rr, c0) == "" + R.col);
              if (r) {
                toks(rs + " " + $("#sc").value + " " + inv(rs) + " " + r[0]).forEach(([c, n]) => mvs.push([c, n, -1]));
                nS = mvs.length;
              }
            }
          } catch (e) {
            mvs.length = 0;
            nS = 0;
          }
          const actualEntries = window._scReplayLog
            ? window._scReplayLog
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .map((tokStr) => {
                  const [m, ts] = tokStr.split(":");
                  return { m, t: Math.max(0, Math.round(Number(ts) || 0)) };
                })
                .filter((x) => x.m)
            : [];
          const mvTimes = new Array(nS).fill(null);
          const mvPhases = new Array(nS).fill("SCR");
          if ($("#x3v")) {
            const rtOpt = $("#x3v").querySelector('option[value="rt"]');
            if (rtOpt) rtOpt.hidden = !(replayMode === "actual" && actualEntries.length);
            $("#x3v").value = replayMode === "actual" && actualEntries.length ? "rt" : "300";
          }
          let h = nS
            ? '<div><b class="L">SCR</b><code class="alg"><span class="m">' +
              mvs.map(([c, n], j) => '<span class="mv" data-j="' + (j + 1) + '">' + esc(fmt([[c, n]])) + "</span>").join(" ") +
              "</span></code></div>"
            : "";

          if (replayMode === "actual" && actualEntries.length) {
            const meta = window._scReplayMeta || {};
            const ms = meta.ms || {};
            const memoOff = meta.memo || 0;
            const style = window._scReplayStyle || "";
            const pauseMap = new Map();
            for (const p of meta.pauses || []) {
              if (p && p.afterMove != null) pauseMap.set(p.afterMove, p.dur || 0);
            }
            const f2lSteps = (() => {
              if (style !== "CFOP" || ms.crossAt == null || !Array.isArray(ms.f2lPairs) || !ms.f2lPairs.length) return null;
              const cT = Math.max(0, ms.crossAt - memoOff);
              const times = ms.f2lPairs.map((v) => Math.max(cT, v - memoOff)).sort((a, b) => a - b);
              const xCnt = times.filter((v) => v - cT <= 150).length;
              const cLab = ["CROSS", "X-CROSS", "XX-CROSS", "XXX-CROSS", "XXXX-CROSS"][Math.min(4, xCnt)];
              const out = [{ lab: cLab, cls: "ph-cross", end: cT }];
              const rem = times.slice(xCnt);
              let pNum = xCnt + 1;
              for (let i = 0; i < rem.length; ) {
                let j = i + 1;
                while (j < rem.length && rem[j] - rem[i] <= 250) j++;
                const cnt = j - i;
                const nums = Array.from({ length: cnt }, (_, k) => pNum + k).join("+");
                out.push({ lab: cnt > 1 ? `F2L ${nums}` : `F2L ${pNum}`, cls: "ph-f2l", end: rem[j - 1] });
                pNum += cnt;
                i = j;
              }
              return out;
            })();
            const phaseOf = (t) => {
              if (style === "CFOP" && ms.f2lAt != null) {
                const cT = Math.max(0, (ms.crossAt ?? 0) - memoOff);
                const fT = Math.max(cT, ms.f2lAt - memoOff);
                const oT = ms.ollAt != null ? Math.max(fT, ms.ollAt - memoOff) : fT;
                if (f2lSteps) {
                  for (const st of f2lSteps) if (t <= st.end) return [st.lab, st.cls];
                } else {
                  if (t <= cT) return ["CROSS", "ph-cross"];
                }
                if (t <= fT) return ["F2L", "ph-f2l"];
                if (t <= oT) return [ms.ollCase ? "OLL · " + ms.ollCase.replace(/^OLL \d+ · /, "") : "OLL", "ph-oll"];
                return [ms.pllCase ? "PLL · " + ms.pllCase.replace(/-perm$/, "") : "PLL", "ph-pll"];
              }
              if (style === "3BLD" && (ms.edgesOnlyAt != null || ms.cornersOnlyAt != null)) {
                if (ms.edgesOnlyAt != null) {
                  const eT = Math.max(0, ms.edgesOnlyAt - memoOff);
                  return t <= eT ? ["EDGES", "ph-edges"] : ["CORNERS", "ph-corners"];
                }
                const cT = Math.max(0, ms.cornersOnlyAt - memoOff);
                return t <= cT ? ["CORNERS", "ph-corners"] : ["EDGES", "ph-edges"];
              }
              return [style === "3BLD" ? "EXEC" : "SOLVE", style === "3BLD" ? "ph-edges" : "ph-f2l"];
            };
            const groups = [];
            actualEntries.forEach((ent, eIdx) => {
              const [labTxt, cls] = phaseOf(ent.t);
              let g = groups[groups.length - 1];
              if (!g || g.lab !== labTxt) {
                g = { lab: labTxt, cls, entries: [] };
                groups.push(g);
              }
              g.entries.push({ ...ent, eIdx });
            });
            groups.forEach((g, gi) => {
              let rowHtml = "";
              g.entries.forEach((ent) => {
                const pDur = pauseMap.get(ent.eIdx);
                if (pDur) {
                  rowHtml += '<span class="mv-p" title="Pause ' + (pDur / 1000).toFixed(2) + 's">⏱' + (pDur / 1000).toFixed(1) + "s</span> ";
                }
                const parsed = toks(ent.m);
                parsed.forEach(([c, n]) => {
                  const jNum = mvs.push([c, n, gi]);
                  mvTimes.push(ent.t);
                  mvPhases.push(g.lab);
                  rowHtml += '<span class="mv" data-j="' + jNum + '">' + esc(fmt([[c, n]])) + "</span> ";
                });
              });
              h += '<div class="rp-ph-row ' + g.cls + '"><b class="L rp-ph-lab">' + esc(g.lab) + '</b><code class="alg">' + rowHtml.trim() + "</code></div>";
            });
          } else {
            const items = ordR(R);
            items.forEach((r, g) => {
              if (!toks(cmb(r.a)).length) return;
              h +=
                '<div><b class="L">' +
                (r.t == "PAR" ? "PAR" : esc(sl(r, 0))) +
                '</b><code class="alg">' +
                [
                  ["s", r.a[0]],
                  ["m", r.a[1]],
                  ["u", r.a[2]],
                ]
                  .filter((x) => x[1] && toks(x[1]).length)
                  .map(
                    ([k, x]) =>
                      '<span class="' +
                      k +
                      '">' +
                      toks(x)
                        .map(([c, n]) => {
                          const jNum = mvs.push([c, n, g]);
                          mvTimes.push(null);
                          mvPhases.push(r.t == "PAR" ? "PAR" : sl(r, 0));
                          return '<span class="mv" data-j="' + jNum + '">' + esc(fmt([[c, n]])) + "</span>";
                        })
                        .join(" ") +
                      "</span>",
                  )
                  .join("<i>|</i>") +
                "</code></div>";
            });
          }

          $("#x3m").innerHTML = h
            ? '<div class="cmp">' + h + "</div>"
            : '<p class="note">Nothing to execute: the cube is already solved for the selected method.</p>';
          const sp = [...$("#x3m").querySelectorAll("span.mv")],
            bt = () => ($("#x3p").textContent = playing ? "Pause" : "Play"),
            mark = (k = idx) => {
              sp.forEach((s, j) => (s.className = j < k ? "mv d" : "mv"));
              const c = sp[k - 1],
                m = $("#x3m");
              if (k && c) {
                c.className = "mv c";
                const rw = c.closest(".cmp>div");
                if (rw) {
                  const top = rw.offsetTop - 4;
                  if (top < m.scrollTop || top + rw.offsetHeight > m.scrollTop + m.clientHeight) {
                    m.scrollTo({ top: Math.max(0, top), behavior: playing ? "auto" : "smooth" });
                  }
                }
              }
              const curT = k > nS && mvTimes[k - 1] != null ? " · " + (mvTimes[k - 1] / 1000).toFixed(2) + "s" : "";
              const curPh = k > nS && mvPhases[k - 1] ? " · " + mvPhases[k - 1] : "";
              if ($("#x3sc")) {
                $("#x3sc").max = String(mvs.length);
                $("#x3sc").value = String(k);
              }
              const phEl = $("#x3ph");
              if (phEl) {
                const phTxt = k > nS && mvPhases[k - 1] ? mvPhases[k - 1] : "";
                phEl.hidden = !phTxt;
                phEl.textContent = phTxt;
              }
              $("#x3t").textContent =
                (replayMode === "actual" ? ("Your " + (window._scReplayStyle ? window._scReplayStyle + " " : "") + "solve · ") : "") +
                k + " / " + mvs.length + " moves" + curT + curPh;
            },
            setTo = (i) => {
              playing = false;
              animId++;
              busy = false;
              releasePiv();
              st = initStartSt ? initStartSt.slice() : nS ? ID.slice() : R.col.slice();
              for (let j = 0; j < i; j++) st = app(st, mv(mvs[j][0], mvs[j][1]));
              idx = i;
              paint();
              mark();
              bt();
            };
          const anim = (c, n, customDu) =>
            new Promise((res) => {
              const myAnim = ++animId;
              const [a, l, d] = B[c],
                tot = (d * n * Math.PI) / 2,
                rawV = $("#x3v").value,
                baseDu = customDu != null ? customDu : rawV === "rt" ? 115 : +rawV || 260,
                du = Math.max(45, baseDu * (Math.abs(n) == 2 ? 1.24 : 1));
              releasePiv();
              const frag = document.createDocumentFragment();
              pivEls = els.filter((o) => l.includes(o.w[a]));
              for (let j = 0; j < pivEls.length; j++) frag.appendChild(pivEls[j].el);
              piv.appendChild(frag);
              let t0 = null;
              const finish = (completed) => {
                if (myAnim === animId) releasePiv();
                res(completed);
              };
              const fr = (now) => {
                if (myAnim !== animId || tok != X3.tok) return finish(false);
                if (t0 === null) t0 = now;
                const t = Math.min(1, (now - t0) / du);
                /* Crisp magnetic-speedcube cubic ease-out */
                const e = 1 - Math.pow(1 - t, 3);
                piv.style.transform = fm3(rc3(a, tot * e), [0, 0, 0]);
                if (t < 1) animRaf = requestAnimationFrame(fr);
                else {
                  animRaf = 0;
                  finish(true);
                }
              };
              animRaf = requestAnimationFrame(fr);
            });
          const waitInterruptible = (msWait) =>
            new Promise((res) => {
              if (msWait <= 8) return res();
              const end = performance.now() + msWait;
              const poll = (now) => {
                if (!playing || tok != X3.tok || now >= end) return res();
                requestAnimationFrame(poll);
              };
              requestAnimationFrame(poll);
            });
          async function step(d, customDu) {
            if (busy) return;
            let c, n;
            if (d > 0 && idx < mvs.length) {
              [c, n] = mvs[idx];
            } else if (d < 0 && idx > 0) {
              [c, n] = mvs[idx - 1];
              n = -n;
            } else return;
            busy = true;
            mark(idx + d);
            const ok = await anim(c, n, customDu);
            if (!ok || tok != X3.tok) return;
            st = app(st, mv(c, n));
            idx += d;
            busy = false;
            paint();
            mark();
          }
          async function play() {
            if (playing) {
              playing = false;
              bt();
              return;
            }
            if (busy) return;
            if (idx >= mvs.length) setTo(nS);
            playing = true;
            bt();
            while (playing && idx < mvs.length && tok == X3.tok) {
              if ($("#x3v").value === "rt" && idx >= nS && mvTimes[idx] != null) {
                const prevT = idx > nS && mvTimes[idx - 1] != null ? mvTimes[idx - 1] : 0;
                const gap = Math.min(3500, Math.max(0, mvTimes[idx] - prevT));
                const moveDur = Math.min(145, Math.max(52, gap > 0 ? Math.min(gap * 0.88, 140) : 100));
                if (gap > moveDur) await waitInterruptible(gap - moveDur);
                if (!playing || tok != X3.tok) break;
                await step(1, moveDur);
              } else {
                await step(1);
              }
            }
            if (tok == X3.tok) {
              playing = false;
              bt();
            }
          }
          const jump = (i) => {
            setTo(i);
          };
          $("#x3a").onclick = () => jump(0);
          $("#x3q").onclick = () => jump(nS);
          $("#x3q").hidden = !nS;
          $("#x3e").onclick = () => jump(mvs.length);
          $("#x3b").onclick = () => {
            playing = false;
            bt();
            step(-1);
          };
          $("#x3c").onclick = () => {
            playing = false;
            bt();
            step(1);
          };
          $("#x3p").onclick = play;
          $("#x3m").onclick = (e) => {
            const s = e.target.closest("span.mv");
            if (s) jump(+s.dataset.j);
          };
          $("#x3i").onclick = () => {
            zm = Math.min(3, zm * 1.15);
            cam();
          };
          if ($("#x3sc")) {
            $("#x3sc").min = String(replayMode === "actual" && nS ? nS : 0);
            $("#x3sc").max = String(mvs.length);
            $("#x3sc").oninput = (e) => { if (!busy) setTo(+e.target.value); };
          }
          $("#x3h").onclick = () => {
            camM = baseCamM();
            zm = 0.83;
            cam();
          };
          $("#x3o").onclick = () => {
            zm = Math.max(0.6, zm / 1.15);
            cam();
          };
          const pt = new Map();
          let pd = 0, tapX = 0, tapY = 0, tapMoved = false;
          bx.onpointerdown = (e) => {
            if (e.target.closest(".x3z")) return;
            bx.setPointerCapture(e.pointerId);
            pt.set(e.pointerId, [e.clientX, e.clientY]);
            pd = 0;
            if (pt.size === 1) { tapX = e.clientX; tapY = e.clientY; tapMoved = false; }
            else tapMoved = true;
          };
          bx.onpointermove = (e) => {
            const p = pt.get(e.pointerId);
            if (!p) return;
            if (pt.size == 2) {
              tapMoved = true;
              const o = [...pt.entries()].find((a) => a[0] != e.pointerId)[1];
              pt.set(e.pointerId, [e.clientX, e.clientY]);
              const d = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
              if (pd) zm = Math.min(3, Math.max(0.6, (zm * d) / pd));
              pd = d;
            } else {
              if (Math.hypot(e.clientX - tapX, e.clientY - tapY) > 6) tapMoved = true;
              const dx = (e.clientX - p[0]) * 0.01;
              const dy = (e.clientY - p[1]) * 0.01;
              camM = mm3(rc3(0, -dy), mm3(rc3(1, -dx), camM));
              pt.set(e.pointerId, [e.clientX, e.clientY]);
            }
            cam();
          };
          bx.onpointerup = (e) => {
            const wasTap = !tapMoved && pt.size === 1 && pt.has(e.pointerId);
            pt.delete(e.pointerId);
            pd = 0;
            if (wasTap) play();
          };
          bx.onpointercancel = (e) => {
            pt.delete(e.pointerId);
            pd = 0;
            tapMoved = true;
          };
          bx.onwheel = (e) => {
            e.preventDefault();
            zm = Math.min(3, Math.max(0.6, zm * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
            cam();
          };
          cam();
          setTo(nS);
        }

        /* ===== Dedicated 3D Solve Replay Window ===== */
        let rpOriginParent = null, rpOriginNodes = [];
        window.closeReplayWindow = function (backToSolves = true) {
          const win = $("#scReplayWin");
          if (!win || win.hidden) return;
          const playBtn = $("#x3p");
          if (playBtn && playBtn.textContent === "Pause") playBtn.click();
          if (rpOriginParent && rpOriginParent.isConnected && rpOriginNodes.length) {
            rpOriginNodes.forEach((nd) => rpOriginParent.appendChild(nd));
          }
          rpOriginParent = null;
          rpOriginNodes = [];
          win.hidden = true;
          window._scReplayLog = "";
          window._scReplayStyle = "";
          window._scReplayMeta = null;
          if (backToSolves && parent !== window && typeof window.returnToSolves === "function") {
            window.returnToSolves();
          }
        };
        window.openReplayWindow = function (style, meta) {
          const win = $("#scReplayWin"), body = $("#rpBody"), stEl = $("#rpStyle"), metaEl = $("#rpMeta");
          const x3s = $("#x3s");
          if (!win || !body || !x3s) return;
          const parentBox = x3s.parentElement;
          if (parentBox && parentBox !== body) {
            rpOriginParent = parentBox;
            const ids = ["x3s", "x3t", "x3m"];
            rpOriginNodes = [...parentBox.children].filter((el) => ids.includes(el.id) || el.classList.contains("x3r") || el.classList.contains("x3sc-wrap"));
            body.replaceChildren(...rpOriginNodes);
          }
          if (stEl) {
            if (style) {
              stEl.hidden = false;
              stEl.textContent = style;
              stEl.className = "rp-pill " + (style === "CFOP" ? "rp-pill-cfop" : "rp-pill-3bld");
            } else {
              stEl.hidden = true;
            }
          }
          if (metaEl) {
            const parts = [];
            if (meta && meta.time) parts.push("Time " + meta.time);
            if (meta && meta.stm != null) parts.push(meta.stm + " STM");
            if (meta && meta.tps != null) parts.push(meta.tps + " TPS");
            if (meta && meta.reason) parts.push(meta.reason);
            metaEl.hidden = !parts.length;
            metaEl.textContent = parts.join(" · ");
          }
          win.hidden = false;
          if ($("#x3q") && !$("#x3q").hidden) $("#x3q").click();
          if ($("#rpClose") && !$("#rpClose")._bound) {
            $("#rpClose")._bound = true;
            $("#rpClose").onclick = () => window.closeReplayWindow();
            win.addEventListener("click", (e) => { if (e.target === win) window.closeReplayWindow(); });
            window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !win.hidden) window.closeReplayWindow(); });
          }
        };

  return { X3, X3H, plInit };
}
