import { Store } from "./storage.js?v=80";
import { BLDFilter } from "./bld-filter.js?v=80";
import { PRELOAD_580 } from "./solver-lp-data.js?v=80";

        /* ===== Personal Letter-Pair Dictionary (Word + Image, 580 entries) ===== */
        export function createLetterPairs({ $, esc, dp, getCUR, getST, getTrainer, goV }) {
        const LetterPairs = (() => {
          const LP_KEY = "bld-lp";
          const IDB_NAME = "cubebld-lp-img";
          const IDB_STORE = "imgs";
          const DAY = 86400000;
          const SPF = "ABCDEFGHIJKLMNOPQRSTUVWX";
          const M2_DOUBLES = new Set(["CC", "WW", "II", "SS"]);
          const TAGS = ["", "person", "object", "animal", "place", "action", "custom"];
          const EMOJIS = [
            "🍎", "🐻", "🚗", "💎", "🦅", "🔥", "🎸", "🏠", "🧊", "🃏", "👑", "🦁",
            "🌙", "🥷", "🐙", "🍕", "👸", "🤖", "🐍", "🐯", "☂️", "🌋", "🐳", "⚡",
            "🎯", "🚀", "⚔️", "🎩", "🧸", "🛸", "🦖", "🦊", "🐝", "🌵", "⚓", "🧭",
          ];

          /* Canonical 580-entry catalog: 24 singles + 552 ordered non-doubles + 4 M2 doubles (CC/WW/II/SS) */
          const ALL_KEYS = (() => {
            const singles = [...SPF];
            const pairs = [];
            for (const a of SPF) {
              for (const b of SPF) {
                if (a !== b || M2_DOUBLES.has(a + b)) pairs.push(a + b);
              }
            }
            return { singles, pairs, all: [...pairs, ...singles] };
          })();
          const VALID_SET = new Set(ALL_KEYS.all);

          const todayKey = () => {
            const d = new Date();
            return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
          };

          /* Built-in 580-entry 3BLD Letter-Pair Dictionary (auto-seeded non-destructively once) */


          function seedPreloaded(db) {
            if (!db || !db.cfg || db.cfg.seeded580) return false;
            const nowTs = Date.now();
            for (const [k, pair] of Object.entries(PRELOAD_580)) {
              if (!VALID_SET.has(k)) continue;
              const cur = db.entries[k];
              if (!cur || !cur.w) {
                db.entries[k] = {
                  w: pair[0] || "",
                  n: pair[1] || "",
                  img: cur && cur.img ? cur.img : "",
                  emoji: cur && cur.emoji ? cur.emoji : undefined,
                  tag: cur && cur.tag ? cur.tag : "",
                  flag: cur && cur.flag ? cur.flag : "",
                  srs: (cur && cur.srs) || { reps: 0, ivl: 0, ef: 2.5, due: 0, seen: 0, ok: 0, avgMs: 0, lastMs: 0 },
                  at: (cur && cur.at) || nowTs,
                };
              }
            }
            db.cfg.seeded580 = true;
            return true;
          }

          function defaultDB() {
            return {
              v: 1,
              entries: {},
              ignores: {},
              cfg: { goal: 10, keyMode: "canon", showHints: false, imgOnlyRev: false, seeded580: false },
              daily: { date: todayKey(), count: 0, streak: 0, lastDone: "" },
              rev: { streak: 0, bestStreak: 0, bestSpeedAvg: 0, bestHitPct: 0, totalDone: 0 },
            };
          }

          function loadDB() {
            let db = defaultDB();
            try {
              const raw = Store.get(LP_KEY);
              const d = raw ? JSON.parse(raw) : null;
              if (d && typeof d === "object" && d.entries && typeof d.entries === "object") {
                db = {
                  ...db,
                  ...d,
                  ignores: d.ignores && typeof d.ignores === "object" ? d.ignores : {},
                  cfg: { ...db.cfg, ...(d.cfg || {}) },
                  daily: { ...db.daily, ...(d.daily || {}) },
                  rev: { ...db.rev, ...(d.rev || {}) },
                };
              }
            } catch {}
            if (seedPreloaded(db)) {
              try { Store.set(LP_KEY, JSON.stringify(db)); } catch {}
            }
            return db;
          }
          let LPDB = loadDB();
          function saveDB() {
            try {
              Store.set(LP_KEY, JSON.stringify(LPDB));
            } catch {}
          }

          function bumpDaily() {
            const tk = todayKey();
            if (LPDB.daily.date !== tk) {
              const yest = new Date(Date.now() - DAY);
              const yk = yest.getFullYear() + "-" + String(yest.getMonth() + 1).padStart(2, "0") + "-" + String(yest.getDate()).padStart(2, "0");
              if (LPDB.daily.lastDone !== yk && LPDB.daily.lastDone !== tk) LPDB.daily.streak = 0;
              LPDB.daily.date = tk;
              LPDB.daily.count = 0;
            }
            LPDB.daily.count++;
            if (LPDB.daily.count >= (LPDB.cfg.goal || 10) && LPDB.daily.lastDone !== tk) {
              LPDB.daily.streak = (LPDB.daily.streak || 0) + 1;
              LPDB.daily.lastDone = tk;
            }
          }

          /* ===== Offline IndexedDB Image Store with Graceful Fallback ===== */
          let idbPromise = null;
          let idbOk = typeof indexedDB !== "undefined";
          const imgMemCache = new Map();

          function openIDB() {
            if (!idbOk) return Promise.resolve(null);
            if (idbPromise) return idbPromise;
            idbPromise = new Promise((resolve) => {
              try {
                const req = indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = () => {
                  const db = req.result;
                  if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => { idbOk = false; resolve(null); };
              } catch {
                idbOk = false;
                resolve(null);
              }
            });
            return idbPromise;
          }

          async function putImage(key, dataUrl) {
            imgMemCache.set(key, dataUrl);
            const db = await openIDB();
            if (!db) return false;
            return new Promise((resolve) => {
              try {
                const tx = db.transaction(IDB_STORE, "readwrite");
                tx.objectStore(IDB_STORE).put(dataUrl, key);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
              } catch { resolve(false); }
            });
          }

          const SAFE_IMG_URI = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
          const safeImg = (u) => (typeof u === "string" && SAFE_IMG_URI.test(u) ? u : null);
          async function getImage(key) {
            if (!key) return null;
            if (imgMemCache.has(key)) return safeImg(imgMemCache.get(key));
            const db = await openIDB();
            if (!db) return null;
            return new Promise((resolve) => {
              try {
                const tx = db.transaction(IDB_STORE, "readonly");
                const req = tx.objectStore(IDB_STORE).get(key);
                req.onsuccess = () => {
                  const ok = safeImg(req.result);
                  if (ok) imgMemCache.set(key, ok);
                  resolve(ok);
                };
                req.onerror = () => resolve(null);
              } catch { resolve(null); }
            });
          }

          async function delImage(key) {
            imgMemCache.delete(key);
            const db = await openIDB();
            if (!db) return;
            return new Promise((resolve) => {
              try {
                const tx = db.transaction(IDB_STORE, "readwrite");
                tx.objectStore(IDB_STORE).delete(key);
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
              } catch { resolve(); }
            });
          }

          async function getAllImages() {
            const out = {};
            for (const [k, v] of imgMemCache.entries()) out[k] = v;
            const db = await openIDB();
            if (!db) return out;
            return new Promise((resolve) => {
              try {
                const tx = db.transaction(IDB_STORE, "readonly");
                const st = tx.objectStore(IDB_STORE);
                const req = st.openCursor();
                req.onsuccess = () => {
                  const cur = req.result;
                  if (cur) {
                    out[cur.key] = cur.value;
                    imgMemCache.set(cur.key, cur.value);
                    cur.continue();
                  } else resolve(out);
                };
                req.onerror = () => resolve(out);
              } catch { resolve(out); }
            });
          }

          async function estimateImgBytes() {
            const all = await getAllImages();
            let bytes = 0, count = 0;
            for (const v of Object.values(all)) {
              if (typeof v === "string") { bytes += Math.round(v.length * 0.75); count++; }
            }
            return { bytes, count };
          }

          function compressImageFile(file) {
            return new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onerror = () => reject(Error("Could not read image"));
              reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(Error("Invalid image"));
                img.onload = () => {
                  const maxD = 256;
                  let w = img.width, h = img.height;
                  if (w > maxD || h > maxD) {
                    const sc = maxD / Math.max(w, h);
                    w = Math.max(1, Math.round(w * sc));
                    h = Math.max(1, Math.round(h * sc));
                  }
                  const cv = document.createElement("canvas");
                  cv.width = w; cv.height = h;
                  const ctx = cv.getContext("2d");
                  ctx.drawImage(img, 0, 0, w, h);
                  let url = cv.toDataURL("image/webp", 0.72);
                  if (!url.startsWith("data:image/webp")) url = cv.toDataURL("image/jpeg", 0.75);
                  resolve(url);
                };
                img.src = reader.result;
              };
              reader.readAsDataURL(file);
            });
          }

          /* ===== Display & Canonical Key Helpers ===== */
          const dispKey = (k) => [...String(k || "")].map((ch) => dp(ch)).join("");
          function toCanonKey(disp) {
            const s = String(disp || "").toUpperCase().replace(/[^A-Z]/g, "");
            if (!getST().sch || getST().sch.length !== 24 || LPDB.cfg.keyMode === "disp") return s;
            let out = "";
            for (const ch of s) {
              const idx = getST().sch.indexOf(ch);
              out += idx >= 0 ? SPF[idx] : ch;
            }
            return out;
          }

          function getEntry(k) {
            return LPDB.entries[k] || null;
          }

          function hasVisual(e) {
            return !!(e && ((e.img && e.img.startsWith("idb:")) || e.emoji));
          }

          function setEntry(k, patch) {
            if (!VALID_SET.has(k)) return null;
            const prev = LPDB.entries[k];
            const isNew = !prev || (!prev.w && !hasVisual(prev));
            const next = {
              w: "",
              n: "",
              img: "",
              emoji: "",
              tag: "",
              flag: "",
              srs: prev && prev.srs ? prev.srs : { reps: 0, ivl: 0, ef: 2.5, due: 0, seen: 0, ok: 0, avgMs: 0, lastMs: 0 },
              ...(prev || {}),
              ...patch,
              at: Date.now(),
            };
            if (!next.w && !next.n && !next.img && !next.emoji && !next.tag && !next.flag) {
              delete LPDB.entries[k];
            } else {
              LPDB.entries[k] = next;
              if (isNew && (next.w || hasVisual(next))) bumpDaily();
            }
            saveDB();
            return LPDB.entries[k] || null;
          }

          function masteryOf(e) {
            const r = e && e.srs;
            if (!r || !r.seen) return "unseen";
            const acc = r.ok / r.seen;
            if (r.reps >= 3 && r.ivl >= 14 && acc >= 0.85) return "fluent";
            if (r.reps >= 2) return "reviewing";
            return "learning";
          }

          function gradeSRS(k, quality, ms) {
            const e = LPDB.entries[k];
            if (!e) return;
            const nowT = Date.now();
            const r = (e.srs = e.srs || { reps: 0, ivl: 0, ef: 2.5, due: 0, seen: 0, ok: 0, avgMs: 0, lastMs: 0 });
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
            saveDB();
          }

          /* ===== Solve History & Frequency Helpers ===== */
          const FREQ_100K_B36 = "0rie8caa79088a98a8980898b0zp7hljfgafijhfh7gf8fffcg0l6fhgfh7cgbed96cc6dddbgc0ajeefb6c8bcc97cb5ccca66007765604555464540444bgb550ec5a5c9bb9a6993999agba690d9a6f9acb96bbaabebgba5aa08a589abb9aga4aagag5948db09579997a4773767bg5f58cb80485aac95882888095403444304445a40444b53agba547b99509997a5870777a9dj4adb6546099693762666b7pf58cb774770a8558b2887agba59a999499909959g3dg9bgba59aa93099a90958735880owj39ca5645548503652555a76655505605555460550555agba5995995989a8a50848c5agba599999399459969038590a5404054450344340330333bgca599999098945a5984089bgbb59999949995995454909bgba5946995999a795584880";
          let freqSrc = "auto"; // auto | user | base100k
          let lastSolveCount = 0;
          function getBaseline100kFreq() {
            const out = {};
            for (let i = 0; i < 24; i++) {
              for (let j = 0; j < 24; j++) {
                const v = parseInt(FREQ_100K_B36[i * 24 + j], 36);
                if (v > 0) out[SPF[i] + SPF[j]] = v;
              }
            }
            return out;
          }
          let freqCache = null, freqAt = 0;
          function getSolveFrequency() {
            if (freqCache && Date.now() - freqAt < 15000) return freqCache;
            const counts = {};
            try {
              const raw = Store.get("cube3-sessions");
              const d = raw ? JSON.parse(raw) : null;
              if (d && d.data) {
                const solves = Object.values(d.data).flat().filter((q) => q && q.scr).slice(-150);
                lastSolveCount = solves.length;
                for (const q of solves) {
                  if (!q || !q.scr) continue;
                  try {
                    const info = BLDFilter.analyze(q.scr);
                    const eRaw = info.eMemo.map((x) => x[0]);
                    const cRaw = info.cMemo.map((x) => x[0]);
                    for (const arr of [eRaw, cRaw]) {
                      for (let i = 0; i + 1 < arr.length; i += 2) {
                        const pk = arr[i] + arr[i + 1];
                        if (VALID_SET.has(pk)) counts[pk] = (counts[pk] || 0) + 1;
                      }
                      if (arr.length % 2 === 1) {
                        const sk = arr[arr.length - 1];
                        if (VALID_SET.has(sk)) counts[sk] = (counts[sk] || 0) + 1;
                      }
                    }
                  } catch {}
                }
              }
            } catch {}
            freqCache = counts;
            freqAt = Date.now();
            return counts;
          }

          function getLastScrambleKeys() {
            const out = [];
            const add = (k) => { if (VALID_SET.has(k) && !out.includes(k)) out.push(k); };
            if (getCUR()) {
              for (const arr of [getCUR().e || [], getCUR().c || []]) {
                for (let i = 0; i + 1 < arr.length; i += 2) add(arr[i].t + arr[i + 1].t);
                if (arr.length % 2 === 1) add(arr[arr.length - 1].t);
              }
            }
            return out;
          }

          function getWeakestKeys() {
            const out = [];
            const add = (k) => {
              const ck = toCanonKey(k);
              if (VALID_SET.has(ck) && !out.includes(ck)) out.push(ck);
            };
            try {
              const raw = Store.get("cube3-sessions");
              const d = raw ? JSON.parse(raw) : null;
              if (d && d.data) {
                for (const q of Object.values(d.data).flat()) {
                  if (q && q.dnf && q.dnf.delta) {
                    for (const p of q.dnf.delta.flaggedPairs || []) add(p);
                    for (const l of q.dnf.delta.flaggedLetters || []) add(l);
                  }
                }
              }
            } catch {}
            if (typeof getTrainer() !== "undefined") {
              for (const w of getTrainer().getWeakest(20)) add(w.lab.replace(/\s*\(.*?\)/g, ""));
            }
            return out;
          }

          /* ===== Smart Queue for Quick Fill ===== */
          let subTab = "revise"; // revise | build | check | stats
          let queueMode = "unfilled"; // unfilled | last | freq | weak | row | m2dbl | singles | noimg | flagged
          let rowFilter = "A";
          let curKey = "AB";
          let bulkOpen = false;
          let sketchOpen = false;
          let moreEmojis = false;
          let skColor = "#5df0b4";
          let lastBulkPreview = null;

          function firstGrapheme(str) {
            const s = String(str || "").trim();
            if (!s) return "";
            try {
              if (typeof Intl !== "undefined" && Intl.Segmenter) {
                const seg = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)];
                return seg[0] ? seg[0].segment : "";
              }
            } catch {}
            return [...s].slice(0, 2).join("");
          }

          function checkLiveWord(k, word) {
            const nw = normW(word);
            if (!nw) return "";
            const mp = metaphoneLite(nw), sx = soundex(nw), st = stemW(nw);
            const hits = [];
            for (const ok of ALL_KEYS.all) {
              if (ok === k || !LPDB.entries[ok] || !LPDB.entries[ok].w) continue;
              const ow = normW(LPDB.entries[ok].w);
              if (!ow) continue;
              const isRev = k.length === 2 && ok.length === 2 && k[0] === ok[1] && k[1] === ok[0];
              if (ow === nw) { hits.push(`Duplicate with ${dispKey(ok)} ("${LPDB.entries[ok].w}")`); continue; }
              const dist = editDist(nw.replace(/\s+/g, ""), ow.replace(/\s+/g, ""));
              const phon = (mp && mp === metaphoneLite(ow)) || (sx && sx === soundex(ow) && dist <= 2);
              const near = (nw.length >= 3 && ow.length >= 3 && dist <= 1) || (nw.length >= 6 && ow.length >= 6 && dist <= 2);
              if (isRev && (phon || near || (nw.length >= 3 && ow.slice(0, 3) === nw.slice(0, 3)))) {
                hits.push(`Reverse-pair clash with ${dispKey(ok)} ("${LPDB.entries[ok].w}")`);
              } else if (st.length >= 4 && st === stemW(ow)) {
                hits.push(`Same root as ${dispKey(ok)} ("${LPDB.entries[ok].w}")`);
              } else if (phon || near) {
                hits.push(`Sounds close to ${dispKey(ok)} ("${LPDB.entries[ok].w}")`);
              }
              if (hits.length >= 2) break;
            }
            return hits.join(" · ");
          }

          function buildQueue() {
            const E_ = LPDB.entries;
            if (queueMode === "last") {
              const ks = getLastScrambleKeys();
              const un = ks.filter((k) => !E_[k] || !E_[k].w);
              return un.length ? un : ks;
            }
            if (queueMode === "freq") {
              const freq = getSolveFrequency();
              return ALL_KEYS.all
                .filter((k) => !E_[k] || !E_[k].w)
                .sort((a, b) => (freq[b] || 0) - (freq[a] || 0));
            }
            if (queueMode === "weak") {
              const wk = getWeakestKeys();
              const un = wk.filter((k) => !E_[k] || !E_[k].w);
              return un.length ? un : wk.length ? wk : ALL_KEYS.pairs.filter((k) => !E_[k] || !E_[k].w);
            }
            if (queueMode === "row") return ALL_KEYS.pairs.filter((k) => k[0] === rowFilter);
            if (queueMode === "m2dbl") return ["CC", "WW", "II", "SS"];
            if (queueMode === "singles") return ALL_KEYS.singles.slice();
            if (queueMode === "noimg") return ALL_KEYS.all.filter((k) => E_[k] && E_[k].w && !hasVisual(E_[k]));
            if (queueMode === "flagged") return ALL_KEYS.all.filter((k) => E_[k] && E_[k].flag);
            return ALL_KEYS.all.filter((k) => !E_[k] || !E_[k].w);
          }

          function parseBulkText(txt) {
            const lines = String(txt || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            const parsed = [];
            for (const line of lines) {
              if (/^(pair|key|letters)[,\t]/i.test(line)) continue;
              const parts = line.includes("\t") ? line.split("\t") : line.split(",");
              const rawK = (parts[0] || "").replace(/^"|"$/g, "").trim();
              const k = toCanonKey(rawK);
              if (!VALID_SET.has(k)) continue;
              const w = (parts[1] || "").replace(/^"|"$/g, "").trim();
              const n = (parts[2] || "").replace(/^"|"$/g, "").trim();
              const tag = (parts[3] || "").replace(/^"|"$/g, "").trim().toLowerCase();
              if (!w) continue;
              parsed.push({ k, w, n, tag: TAGS.includes(tag) ? tag : "" });
            }
            return parsed;
          }

          /* ===== Phase 1 UI: Quick Fill Builder ===== */
          async function renderBuilder() {
            const body = $("#lpBody");
            if (!body) return;
            const q = buildQueue();
            if (!VALID_SET.has(curKey)) curKey = q[0] || "AB";
            const e = getEntry(curKey) || { w: "", n: "", img: "", emoji: "", tag: "", flag: "" };
            const isM2D = M2_DOUBLES.has(curKey);
            const isSingle = curKey.length === 1;
            const tk = todayKey();
            const todayCnt = LPDB.daily.date === tk ? LPDB.daily.count : 0;
            const goal = LPDB.cfg.goal || 10;
            const goalPct = Math.min(100, Math.round((todayCnt / goal) * 100));
            const filledPairs = ALL_KEYS.pairs.filter((k) => LPDB.entries[k] && LPDB.entries[k].w).length;
            const imgUrl = e.img && e.img.startsWith("idb:") ? await getImage(curKey) : null;
            const est = await estimateImgBytes();

            body.innerHTML =
              `<div class="lp-goal">` +
              `<div class="lp-goal-top"><span>Daily goal: <b>${todayCnt}/${goal}</b> · Streak <b>${LPDB.daily.streak || 0}d</b></span><span>${filledPairs}/${ALL_KEYS.pairs.length} pairs</span></div>` +
              `<div class="lp-bar"><i style="width:${goalPct}%"></i></div>` +
              `</div>` +
              `<div class="lp-qbar">` +
              `<label class="st-f"><b>Queue (${q.length})</b><select id="lpQueue">` +
              [
                ["unfilled", "Unfilled pairs & singles"],
                ["last", "From last scramble / solve"],
                ["freq", "Most frequent missing (history)"],
                ["weak", "Weakest pairs first"],
                ["row", "By 1st letter (A–X)"],
                ["m2dbl", "M2 special doubles (CC/WW/II/SS)"],
                ["singles", "24 single letters (A–X)"],
                ["noimg", "Word-only (missing image)"],
                ["flagged", "Flagged for review"],
              ].map(([v, l]) => `<option value="${v}"${queueMode === v ? " selected" : ""}>${l}</option>`).join("") +
              `</select></label>` +
              `<label class="st-f"><b>Jump</b><input type="text" id="lpJump" maxlength="2" placeholder="AB" autocapitalize="characters" autocomplete="off" /></label>` +
              `</div>` +
              (queueMode === "row"
                ? `<div class="lp-rows" id="lpRows">${[...SPF].map((ch) => `<button type="button" data-r="${ch}" class="${rowFilter === ch ? "on" : ""}">${esc(dp(ch))}</button>`).join("")}</div>`
                : "") +
              `<div class="tr-card lp-card" id="lpCard">` +
              `<div class="tr-top"><span class="lp-big">${esc(dispKey(curKey))}</span>` +
              `<div class="lp-badges">${isM2D ? '<span class="tr-tag lp-m2t">M2 double-swap</span>' : isSingle ? '<span class="tr-tag">Single letter</span>' : '<span class="tr-tag">Pair</span>'}` +
              `<button type="button" class="st-btn" id="lpFlagBtn">${e.flag ? "⚑ Flagged" : "⚐ Flag"}</button></div></div>` +
              `<label class="st-f"><b>Word / Phrase</b><input type="text" id="lpWord" value="${esc(e.w || "")}" placeholder="e.g. Bear, Iron Man..." autocomplete="off" /></label>` +
              `<div class="lp-live-warn" id="lpLiveWarn" hidden></div>` +
              `<div class="lp-vis-box">` +
              `<div class="lp-vis-prev" id="lpVisPrev">` +
              (imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(dispKey(curKey))}" />` : e.emoji ? `<span class="lp-emj">${esc(e.emoji)}</span>` : `<span class="lp-novis">No image yet</span>`) +
              `</div>` +
              `<div class="lp-vis-acts">` +
              `<button type="button" class="st-btn" id="lpPickImg">Upload image</button><input type="file" id="lpImgIn" accept="image/*" hidden />` +
              `<button type="button" class="st-btn" id="lpSketchBtn">${sketchOpen ? "Close sketch" : "Quick sketch"}</button>` +
              (imgUrl || e.emoji ? `<button type="button" class="st-btn" id="lpClrImg">Clear visual</button>` : "") +
              `<small class="note" style="margin:0">${idbOk ? `Images: ${est.count} (${(est.bytes / 1024).toFixed(0)} KB)` : "IndexedDB unavailable — using emoji/text"}</small>` +
              `</div></div>` +
              `<div class="lp-emj-row"><input type="text" id="lpCustomEmj" value="${esc(e.emoji || "")}" maxlength="12" placeholder="Paste emoji…" aria-label="Custom emoji" /><button type="button" class="st-btn" id="lpSetEmj">Set</button><button type="button" class="st-btn" id="lpMoreEmj">${moreEmojis ? "Less" : "More"}</button></div>` +
              `<div class="lp-emojis" id="lpEmojis">${(moreEmojis ? EMOJIS : EMOJIS.slice(0, 18)).map((em) => `<button type="button" data-em="${em}" class="${e.emoji === em ? "on" : ""}">${em}</button>`).join("")}</div>` +
              (sketchOpen
                ? `<div class="lp-sketch"><div class="lp-sk-cols" id="lpSkCols">${["#5df0b4", "#ffffff", "#f5c84b", "#ff737d", "#6eb5ff"].map((col) => `<button type="button" data-c="${col}" style="background:${col}" class="${skColor === col ? "on" : ""}" aria-label="Ink color"></button>`).join("")}</div><canvas id="lpCv" width="128" height="128"></canvas><div class="lp-sk-acts"><button type="button" class="p" id="lpSkSave">Save sketch</button><button type="button" class="st-btn" id="lpSkClr">Clear</button></div></div>`
                : "") +
              `<div class="flt-grid">` +
              `<label class="st-f"><b>Category</b><select id="lpTag">${TAGS.map((t) => `<option value="${t}"${e.tag === t ? " selected" : ""}>${t ? t[0].toUpperCase() + t.slice(1) : "None"}</option>`).join("")}</select></label>` +
              `<label class="st-f"><b>Daily goal</b><select id="lpGoalSel">${[5, 10, 15, 20, 30].map((g) => `<option value="${g}"${goal === g ? " selected" : ""}>${g} / day</option>`).join("")}</select></label>` +
              `</div>` +
              `<details class="lp-note-d"${e.n ? " open" : ""}><summary>Story / action cue (optional)</summary><input type="text" id="lpNote" value="${esc(e.n || "")}" placeholder="e.g. Bear riding a bike..." autocomplete="off" /></details>` +
              `<div class="tr-foot"><button type="button" class="st-btn" id="lpPrev">◀ Prev</button><button type="button" class="p" id="lpSaveNext">Save &amp; Next ▶</button></div>` +
              `</div>` +
              `<details class="lp-bulk"${bulkOpen ? " open" : ""}><summary><b>Bulk Import / Export (CSV, TSV, JSON &amp; Images)</b></summary>` +
              `<div class="lp-bulk-body">` +
              `<textarea id="lpBulkTxt" rows="4" placeholder="Paste CSV/TSV lines: AB,Apple,Red fruit,object"></textarea>` +
              `<div class="tr-foot"><button type="button" class="st-btn" id="lpBulkPrev">Preview import</button><button type="button" class="p" id="lpBulkGo" disabled>Confirm import</button></div>` +
              `<div id="lpBulkMsg" class="note"></div>` +
              `<div class="tr-foot"><button type="button" class="st-btn" id="lpExpCsv">Export CSV</button><button type="button" class="st-btn" id="lpExpJson">Export Text JSON</button><button type="button" class="st-btn" id="lpExpFull">Export JSON + Images</button><button type="button" class="st-btn" id="lpImpFullBtn">Import JSON + Images</button><input type="file" id="lpImpFull" accept=".json,application/json" hidden /></div>` +
              `</div></details>`;

            /* Wire Builder Events */
            $("#lpQueue").onchange = (ev) => { queueMode = ev.target.value; const nq = buildQueue(); if (nq.length) curKey = nq[0]; renderBuilder(); };
            if ($("#lpRows")) {
              $("#lpRows").onclick = (ev) => {
                const b = ev.target.closest("button[data-r]");
                if (!b) return;
                rowFilter = b.dataset.r;
                const nq = buildQueue();
                if (nq.length) curKey = nq[0];
                renderBuilder();
              };
            }
            $("#lpJump").oninput = (ev) => {
              const v = toCanonKey(ev.target.value);
              if (VALID_SET.has(v)) { curKey = v; renderBuilder(); }
            };
            const readDraft = () => ({
              w: ($("#lpWord").value || "").trim(),
              n: ($("#lpNote") ? $("#lpNote").value : "").trim(),
              tag: $("#lpTag") ? $("#lpTag").value : "",
            });
            const saveCurrent = () => setEntry(curKey, readDraft());
            const syncLiveWarn = () => {
              const box = $("#lpLiveWarn");
              if (!box) return;
              const msg = checkLiveWord(curKey, $("#lpWord").value);
              box.hidden = !msg;
              box.textContent = msg ? "⚠ " + msg : "";
            };
            $("#lpWord").oninput = syncLiveWarn;
            syncLiveWarn();
            const stepNext = (dir) => {
              saveCurrent();
              const nq = buildQueue();
              if (!nq.length) { renderBuilder(); return; }
              const i = nq.indexOf(curKey);
              curKey = i < 0 ? nq[0] : nq[(i + dir + nq.length) % nq.length];
              sketchOpen = false;
              renderBuilder();
              if ($("#lpWord")) $("#lpWord").focus();
            };
            $("#lpSaveNext").onclick = () => stepNext(1);
            $("#lpPrev").onclick = () => stepNext(-1);
            $("#lpWord").onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); stepNext(1); } };
            $("#lpFlagBtn").onclick = () => {
              const cur = getEntry(curKey);
              setEntry(curKey, { ...readDraft(), flag: cur && cur.flag ? "" : "needs-better" });
              renderBuilder();
            };
            $("#lpGoalSel").onchange = (ev) => { LPDB.cfg.goal = +ev.target.value || 10; saveDB(); renderBuilder(); };
            const applyCustomEmoji = () => {
              const g = firstGrapheme($("#lpCustomEmj").value);
              if (!g) return;
              setEntry(curKey, { ...readDraft(), emoji: g });
              renderBuilder();
            };
            $("#lpSetEmj").onclick = applyCustomEmoji;
            $("#lpCustomEmj").onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); applyCustomEmoji(); } };
            $("#lpMoreEmj").onclick = () => { moreEmojis = !moreEmojis; renderBuilder(); };
            $("#lpEmojis").onclick = (ev) => {
              const b = ev.target.closest("button[data-em]");
              if (!b) return;
              setEntry(curKey, { ...readDraft(), emoji: b.dataset.em });
              renderBuilder();
            };
            const attachImageFile = async (f) => {
              if (!f) return;
              try {
                const url = await compressImageFile(f);
                await putImage(curKey, url);
                setEntry(curKey, { ...readDraft(), img: "idb:" + curKey });
                renderBuilder();
              } catch (err) {
                if (window.toast) window.toast(err.message || "Image failed");
              }
            };
            $("#lpPickImg").onclick = () => $("#lpImgIn").click();
            $("#lpImgIn").onchange = (ev) => attachImageFile(ev.target.files[0]);
            const prevBox = $("#lpVisPrev");
            prevBox.ondragover = (ev) => { ev.preventDefault(); prevBox.classList.add("lp-drop"); };
            prevBox.ondragleave = () => prevBox.classList.remove("lp-drop");
            prevBox.ondrop = (ev) => {
              ev.preventDefault();
              prevBox.classList.remove("lp-drop");
              const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
              if (f && f.type.startsWith("image/")) attachImageFile(f);
            };
            if ($("#lpClrImg")) {
              $("#lpClrImg").onclick = async () => {
                await delImage(curKey);
                setEntry(curKey, { img: "", emoji: "" });
                renderBuilder();
              };
            }
            $("#lpCard").onpaste = async (ev) => {
              const items = ev.clipboardData && ev.clipboardData.items;
              if (!items) return;
              for (const it of items) {
                if (it.type && it.type.startsWith("image/")) {
                  ev.preventDefault();
                  const f = it.getAsFile();
                  if (f) await attachImageFile(f);
                  return;
                }
              }
            };
            $("#lpSketchBtn").onclick = () => { sketchOpen = !sketchOpen; renderBuilder(); };
            if (sketchOpen && $("#lpCv")) {
              const cv = $("#lpCv"), ctx = cv.getContext("2d");
              ctx.fillStyle = "#161920"; ctx.fillRect(0, 0, 128, 128);
              ctx.strokeStyle = skColor; ctx.lineWidth = 4; ctx.lineCap = "round";
              if ($("#lpSkCols")) $("#lpSkCols").onclick = (ev) => { const b = ev.target.closest("button[data-c]"); if (!b) return; skColor = b.dataset.c; ctx.strokeStyle = skColor; $("#lpSkCols").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); };
              let drawing = false;
              const pt = (ev) => { const r = cv.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * 128, ((ev.clientY - r.top) / r.height) * 128]; };
              cv.onpointerdown = (ev) => { drawing = true; cv.setPointerCapture(ev.pointerId); const [x, y] = pt(ev); ctx.beginPath(); ctx.moveTo(x, y); };
              cv.onpointermove = (ev) => { if (!drawing) return; const [x, y] = pt(ev); ctx.lineTo(x, y); ctx.stroke(); };
              cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
              $("#lpSkClr").onclick = () => { ctx.fillStyle = "#161920"; ctx.fillRect(0, 0, 128, 128); };
              $("#lpSkSave").onclick = async () => {
                const url = cv.toDataURL("image/png");
                await putImage(curKey, url);
                setEntry(curKey, { ...readDraft(), img: "idb:" + curKey });
                sketchOpen = false;
                renderBuilder();
              };
            }
            /* Bulk Import / Export */
            $("#lpBulkPrev").onclick = () => {
              const rows = parseBulkText($("#lpBulkTxt").value);
              let add = 0, upd = 0;
              for (const r of rows) {
                if (LPDB.entries[r.k] && LPDB.entries[r.k].w) upd++;
                else add++;
              }
              lastBulkPreview = rows;
              $("#lpBulkMsg").textContent = rows.length
                ? `Ready: ${add} new, ${upd} existing (${rows.length} valid entries). Existing entries will only be updated if you confirm.`
                : "No valid A–X pairs/singles found. Format: AB,Apple,note,object";
              $("#lpBulkGo").disabled = !rows.length;
            };
            $("#lpBulkGo").onclick = () => {
              if (!lastBulkPreview || !lastBulkPreview.length) return;
              let n = 0;
              for (const r of lastBulkPreview) {
                setEntry(r.k, { w: r.w, n: r.n || (getEntry(r.k) && getEntry(r.k).n) || "", tag: r.tag || (getEntry(r.k) && getEntry(r.k).tag) || "" });
                n++;
              }
              lastBulkPreview = null;
              $("#lpBulkTxt").value = "";
              $("#lpBulkGo").disabled = true;
              $("#lpBulkMsg").textContent = `Imported ${n} entries.`;
              renderBuilder();
            };
            $("#lpExpCsv").onclick = () => {
              const escC = (v) => '"' + String(v || "").replace(/"/g, '""') + '"';
              const rows = [["Pair", "Word", "Note", "Category", "Emoji"]];
              for (const k of ALL_KEYS.all) {
                const en = LPDB.entries[k];
                if (en && (en.w || en.emoji)) rows.push([dispKey(k), en.w || "", en.n || "", en.tag || "", en.emoji || ""]);
              }
              const blob = new Blob([rows.map((r) => r.map(escC).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
              const u = URL.createObjectURL(blob), a = document.createElement("a");
              a.href = u; a.download = "cubebld_letter_pairs.csv"; a.click(); URL.revokeObjectURL(u);
            };
            $("#lpExpJson").onclick = () => {
              const payload = JSON.stringify({ v: 1, lp: LPDB });
              const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
              const u = URL.createObjectURL(blob), a = document.createElement("a");
              a.href = u; a.download = "cubebld_letter_pairs.json"; a.click(); URL.revokeObjectURL(u);
            };
            $("#lpExpFull").onclick = async () => {
              const imgs = await getAllImages();
              const payload = JSON.stringify({ v: 1, lp: LPDB, imgs });
              const blob = new Blob([payload], { type: "application/json" });
              const u = URL.createObjectURL(blob), a = document.createElement("a");
              a.href = u; a.download = "cubebld_letter_pairs_with_images.json"; a.click(); URL.revokeObjectURL(u);
            };
            $("#lpImpFullBtn").onclick = () => $("#lpImpFull").click();
            $("#lpImpFull").onchange = async (ev) => {
              const f = ev.target.files[0];
              ev.target.value = "";
              if (!f) return;
              try {
                const parsed = JSON.parse(await f.text());
                if (parsed && parsed.lp && parsed.lp.entries) {
                  for (const [k, v] of Object.entries(parsed.lp.entries)) {
                    if (VALID_SET.has(k) && v && typeof v === "object") LPDB.entries[k] = { ...v };
                  }
                  saveDB();
                }
                if (parsed && parsed.imgs && typeof parsed.imgs === "object") {
                  for (const [k, url] of Object.entries(parsed.imgs)) {
                    if (VALID_SET.has(k) && safeImg(url)) await putImage(k, url);
                  }
                }
                renderBuilder();
                if (window.toast) window.toast("Dictionary + images imported");
              } catch {
                if (window.toast) window.toast("Invalid dictionary JSON");
              }
            };
          }

          /* ===== Phase 2: Flashcard Revision Engine (Forward SRS, Reverse Recall, Timed Speed Drill) ===== */
          let revMode = "fwd"; // fwd | rev | speed
          let revDeck = "row"; // row | batch15 | due | all | learning | fluent | m2dbl | singles | last
          let revRow = "A";
          let revFocus = null;
          let revCur = null;
          let revShown = false;
          let revT0 = 0;
          let revThinkMs = 0;
          let revStat = { ok: 0, tot: 0, streak: (LPDB.rev && LPDB.rev.streak) || 0, sumMs: 0, fb: "" };
          function persistRev(hit) {
            if (!LPDB.rev) LPDB.rev = { streak: 0, bestStreak: 0, bestSpeedAvg: 0, bestHitPct: 0, totalDone: 0 };
            LPDB.rev.totalDone = (LPDB.rev.totalDone || 0) + 1;
            LPDB.rev.streak = hit ? (LPDB.rev.streak || 0) + 1 : 0;
            if (LPDB.rev.streak > (LPDB.rev.bestStreak || 0)) LPDB.rev.bestStreak = LPDB.rev.streak;
            revStat.streak = LPDB.rev.streak;
            saveDB();
          }
          /* Speed Drill sprint state */
          let spLen = 20;      // 10 | 20 | 30 | 0 (endless)
          let spPace = 1500;   // 1000 | 1500 | 2000 | 3000 ms target
          let spState = "idle"; // idle | run | pause | done
          let spRaf = 0, spFlashT = 0;
          let spLog = [];      // [{ k, w, dt, ok, onPace }]
          let spFlash = null;  // { ok, text, sub }

          function stopSpeedLoop() {
            if (spRaf) { cancelAnimationFrame(spRaf); spRaf = 0; }
            if (spFlashT) { clearTimeout(spFlashT); spFlashT = 0; }
          }

          const M2OP_IMPOSSIBLE = new Set(["AK", "AU", "EK", "EU", "RK", "RU", "KA", "KE", "KR", "UA", "UE", "UR", "QA", "ED", "RH", "UG", "UL", "LU", "PK", "VK"]);
          function isBufferImpossible(k) {
            const st = getST();
            return st && st.em === "m2" && st.cm === "op" && st.eb === "U" && st.cb === "A" && M2OP_IMPOSSIBLE.has(k);
          }
          function buildRevDeck() {
            const nowT = Date.now();
            const filledAll = ALL_KEYS.all.filter((k) => LPDB.entries[k] && (LPDB.entries[k].w || hasVisual(LPDB.entries[k])));
            const filled = revDeck === "all" ? filledAll : filledAll.filter((k) => !isBufferImpossible(k));
            if (revFocus && revFocus.length) {
              const f = revFocus.filter((k) => LPDB.entries[k] && (LPDB.entries[k].w || hasVisual(LPDB.entries[k])));
              if (f.length) return f;
            }
            if (revDeck === "batch15" || revDeck === "due") {
              const due = filled.filter((k) => {
                const s = LPDB.entries[k].srs;
                return !s || !s.seen || (s.due && s.due <= nowT) || masteryOf(LPDB.entries[k]) === "learning";
              });
              const pool = due.length ? due : filled;
              return revDeck === "batch15" ? pool.slice(0, 15) : pool;
            }
            if (revDeck === "learning") return filled.filter((k) => masteryOf(LPDB.entries[k]) === "learning");
            if (revDeck === "fluent") return filled.filter((k) => masteryOf(LPDB.entries[k]) === "fluent");
            if (revDeck === "m2dbl") return ["CC", "WW", "II", "SS"].filter((k) => filled.includes(k));
            if (revDeck === "singles") return ALL_KEYS.singles.filter((k) => filled.includes(k));
            if (revDeck === "last") return getLastScrambleKeys().filter((k) => filled.includes(k));
            if (revDeck === "row") return ALL_KEYS.pairs.filter((k) => k[0] === revRow && filled.includes(k));
            return filled;
          }

          function pickRevCard(deck, avoid) {
            if (!deck.length) return null;
            const nowT = Date.now();
            const scored = deck.map((k) => {
              const e = LPDB.entries[k], s = e && e.srs;
              let p = 50;
              if (s && s.due && s.due <= nowT) p = 100;
              else if (masteryOf(e) === "learning") p = 85;
              else if (masteryOf(e) === "unseen") p = 70;
              else if (masteryOf(e) === "reviewing") p = 40;
              else p = 15;
              if (k === avoid && deck.length > 1) p -= 95;
              return { k, p: p + Math.random() * 10 };
            });
            scored.sort((a, b) => b.p - a.p);
            return scored[0].k;
          }

          function startSpeedSprint() {
            stopSpeedLoop();
            const deck = buildRevDeck();
            if (!deck.length) return;
            spLog = [];
            spFlash = null;
            spState = "run";
            revCur = pickRevCard(deck, null);
            revT0 = performance.now();
            renderRevise();
          }

          function advanceSpeedCard(hit, timedOut = false) {
            if (spState !== "run" || !revCur) return;
            stopSpeedLoop();
            const dt = timedOut ? spPace : Math.max(10, Math.round(performance.now() - revT0));
            const cur = getEntry(revCur) || {};
            const onPace = hit && dt <= spPace;
            const q = !hit ? 1 : onPace ? 5 : 4;
            gradeSRS(revCur, q, dt);
            revStat.tot++;
            revStat.sumMs += dt;
            if (hit) revStat.ok++;
            persistRev(hit);
            spLog.push({ k: revCur, w: cur.w || "(visual)", n: cur.n || "", dt, ok: hit, onPace });
            spFlash = {
              ok: hit,
              text: hit ? `✓ ${dispKey(revCur)} = ${cur.w || "(visual)"} · ${(dt / 1000).toFixed(2)}s` : `✗ ${dispKey(revCur)} = ${cur.w || "(visual)"}${timedOut ? " (time up)" : ""}`,
              sub: !hit && cur.n ? cur.n : "",
            };
            if (spLen > 0 && spLog.length >= spLen) {
              const hitsN = spLog.filter((x) => x.ok).length;
              const pct = Math.round((hitsN / spLog.length) * 100);
              const avgD = Math.round(spLog.reduce((a, x) => a + x.dt, 0) / spLog.length);
              if (pct >= 80 && (!LPDB.rev.bestSpeedAvg || avgD < LPDB.rev.bestSpeedAvg)) {
                LPDB.rev.bestSpeedAvg = avgD;
                LPDB.rev.bestHitPct = pct;
                saveDB();
              }
              spState = "done";
              renderRevise();
              return;
            }
            const nextCard = pickRevCard(buildRevDeck(), revCur);
            if (!hit) {
              /* Brief 850ms reveal on miss/timeout so you encode the right word */
              spState = "pause";
              renderRevise();
              spFlashT = setTimeout(() => {
                spFlashT = 0;
                if (revMode !== "speed" || spState !== "pause") return;
                revCur = nextCard;
                spState = "run";
                revT0 = performance.now();
                renderRevise();
              }, 850);
            } else {
              revCur = nextCard;
              revT0 = performance.now();
              renderRevise();
            }
          }

          function tickSpeedBar() {
            stopSpeedLoop();
            if (revMode !== "speed" || spState !== "run") return;
            const step = () => {
              if (revMode !== "speed" || spState !== "run") { spRaf = 0; return; }
              const dEl = $("#d"), pEl = $("#guidePairs");
              if (!dEl || dEl.hidden || !pEl || pEl.hidden || subTab !== "revise") { spRaf = 0; return; }
              const dt = performance.now() - revT0;
              const pct = Math.max(0, 100 - (dt / spPace) * 100);
              const fill = $("#spBarFill"), tm = $("#spLiveMs");
              if (fill) {
                fill.style.width = pct.toFixed(1) + "%";
                fill.className = "sp-bar-fill " + (pct > 45 ? "sp-ok" : pct > 18 ? "sp-mid" : "sp-low");
              }
              if (tm) tm.textContent = (dt / 1000).toFixed(2) + "s";
              if (dt >= spPace) {
                spRaf = 0;
                advanceSpeedCard(false, true);
                return;
              }
              spRaf = requestAnimationFrame(step);
            };
            spRaf = requestAnimationFrame(step);
          }

          async function renderRevise() {
            const body = $("#lpBody");
            if (!body) return;
            if (revMode !== "speed") stopSpeedLoop();
            const deck = buildRevDeck();
            if (!revCur || !deck.includes(revCur)) {
              revCur = pickRevCard(deck, null);
              revShown = false;
              revT0 = performance.now();
            }
            const avgMs = revStat.tot ? Math.round(revStat.sumMs / revStat.tot) : 0;
            const e = revCur ? getEntry(revCur) : null;
            const imgUrl = e && e.img && e.img.startsWith("idb:") ? await getImage(revCur) : null;
            const imgOnly = !!LPDB.cfg.imgOnlyRev && (imgUrl || (e && e.emoji));

            let cardHtml = "";
            if (!deck.length) {
              cardHtml = `<div class="tr-card"><p class="note" style="margin:0">No filled entries match this deck yet. Add words in <b>Quick Fill</b> first!</p></div>`;
            } else if (revMode === "speed") {
              const progTxt = spLen > 0 ? `${Math.min(spLog.length + (spState === "run" ? 1 : 0), spLen)} / ${spLen}` : `${spLog.length} done`;
              if (spState === "idle") {
                cardHtml =
                  `<div class="tr-card lp-rev-card">` +
                  `<div class="tr-top"><span class="tr-tag">Reflex Speed Sprint</span><span class="tr-mst m-fluent">${deck.length} cards</span></div>` +
                  `<div class="sp-cfg">` +
                  `<label class="st-f"><b>Cards</b><select id="spLenSel">${[[10, "10 cards"], [20, "20 cards"], [30, "30 cards"], [0, "Endless"]].map(([v, l]) => `<option value="${v}"${spLen === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>` +
                  `<label class="st-f"><b>Pace limit</b><select id="spPaceSel">${[[1000, "1.0s (Pro)"], [1500, "1.5s (Fast)"], [2000, "2.0s (Target)"], [3000, "3.0s (Learn)"]].map(([v, l]) => `<option value="${v}"${spPace === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>` +
                  `</div>` +
                  (LPDB.rev && LPDB.rev.bestSpeedAvg ? `<div class="note" style="margin:0;text-align:center;color:var(--good)">Best sprint: <b>${(LPDB.rev.bestSpeedAvg / 1000).toFixed(2)}s</b> avg (${LPDB.rev.bestHitPct}% hit) · Best streak: <b>${LPDB.rev.bestStreak || 0}</b></div>` : "") +
                  `<p class="note" style="margin:0;text-align:center">Say or picture the word the instant each pair flashes. Tap <b>Got it!</b> (or press <b>Space</b>) before the bar runs out.</p>` +
                  `<button type="button" class="p" id="spStartBtn">Start Sprint (Space)</button>` +
                  `</div>`;
              } else if (spState === "done") {
                const hits = spLog.filter((x) => x.ok).length;
                const onP = spLog.filter((x) => x.onPace).length;
                const totN = spLog.length || 1;
                const hitPct = Math.round((hits / totN) * 100);
                const spAvg = Math.round(spLog.reduce((a, x) => a + x.dt, 0) / totN);
                const fastest = spLog.filter((x) => x.ok).reduce((b, x) => (!b || x.dt < b.dt ? x : b), null);
                const weak = spLog.filter((x) => !x.ok || x.dt > spPace * 0.85);
                const weakKeys = [...new Set(weak.map((x) => x.k))];
                cardHtml =
                  `<div class="tr-card lp-rev-card">` +
                  `<div class="tr-top"><span class="tr-tag">Sprint Complete</span><span class="tr-mst ${hitPct >= 85 ? "m-fluent" : "m-learning"}">${hitPct}% hit</span></div>` +
                  `<div class="sp-sum-grid">` +
                  `<div><b>${hits}/${spLog.length}</b><small>Recalled</small></div>` +
                  `<div><b>${(spAvg / 1000).toFixed(2)}s</b><small>Avg speed</small></div>` +
                  `<div><b>${onP}/${spLog.length}</b><small>Under ${(spPace / 1000).toFixed(1)}s</small></div>` +
                  `<div><b>${fastest ? (fastest.dt / 1000).toFixed(2) + "s" : "–"}</b><small>Fastest</small></div>` +
                  `</div>` +
                  (weak.length
                    ? `<div class="sp-weak-box"><small>Missed / slow pairs (${weakKeys.length})</small><div class="sp-weak-list">${weak.slice(0, 12).map((x) => `<span class="${x.ok ? "sp-w-slow" : "sp-w-miss"}"><b>${esc(dispKey(x.k))}</b> ${esc(x.w)} · ${(x.dt / 1000).toFixed(2)}s</span>`).join("")}</div></div>`
                    : `<div class="tr-fb"><span class="ok">Clean sweep — every pair recalled on pace!</span></div>`) +
                  `<div class="sp-acts">` +
                  (weakKeys.length ? `<button type="button" class="p" id="spDrillWeak">Drill ${weakKeys.length} missed/slow</button>` : "") +
                  `<button type="button" class="${weakKeys.length ? "st-btn" : "p"}" id="spAgainBtn">Run again</button>` +
                  `<button type="button" class="st-btn" id="spBackCfg">Change pace</button>` +
                  `</div>` +
                  `</div>`;
              } else {
                const isPause = spState === "pause";
                cardHtml =
                  `<div class="tr-card lp-rev-card">` +
                  `<div class="tr-top"><span class="tr-tag">Sprint · ${progTxt}</span><span class="sp-live-ms" id="spLiveMs">${isPause ? "MISS" : "0.00s"}</span></div>` +
                  `<div class="sp-bar"><div class="sp-bar-fill ${isPause ? "sp-low" : "sp-ok"}" id="spBarFill" style="width:${isPause ? "0" : "100"}%"></div></div>` +
                  `<div class="lp-big" style="text-align:center">${esc(dispKey(revCur))}</div>` +
                  (spFlash ? `<div class="sp-flash ${spFlash.ok ? "ok" : "no"}"><b>${esc(spFlash.text)}</b>${spFlash.sub ? `<small>${esc(spFlash.sub)}</small>` : ""}</div>` : "") +
                  `<div class="sp-acts">` +
                  `<button type="button" class="p sp-hit-btn" id="spHitBtn"${isPause ? " disabled" : ""}>✓ Got it! (Space)</button>` +
                  `<button type="button" class="r-ag sp-miss-btn" id="spMissBtn"${isPause ? " disabled" : ""}>✗ Miss (X)</button>` +
                  `</div>` +
                  `<div class="tr-foot"><button type="button" class="st-btn" id="spStopBtn">Finish &amp; Summary</button><button type="button" class="st-btn" id="lpRevEdit">Edit (E)</button></div>` +
                  `</div>`;
              }
            } else if (revMode === "rev") {
              cardHtml =
                `<div class="tr-card lp-rev-card">` +
                `<div class="tr-top"><span class="tr-tag">${e.tag || "Reverse recall"}</span><span class="tr-mst m-${masteryOf(e)}">${masteryOf(e)}</span></div>` +
                `<div class="lp-rev-vis">${imgUrl ? `<img src="${esc(imgUrl)}" alt="Visual cue" />` : e.emoji ? `<span class="lp-emj">${esc(e.emoji)}</span>` : ""}</div>` +
                (!imgOnly ? `<div class="lp-rev-word">${esc(e.w || "(no word)")}</div>` : `<small class="note" style="text-align:center">Image-only mode</small>`) +
                (e.n && !imgOnly ? `<div class="note" style="text-align:center">${esc(e.n)}</div>` : "") +
                `<div class="lp-rev-inrow"><input type="text" id="lpRevIn" maxlength="2" placeholder="Type pair (e.g. AB)" autocapitalize="characters" autocomplete="off" /><button type="button" class="p" id="lpRevCheck">Check</button></div>` +
                `<div class="tr-foot"><button type="button" class="st-btn" id="lpRevSkip">Skip (S)</button><button type="button" class="st-btn" id="lpRevFlag">${e.flag ? "⚑ Flagged" : "⚐ Flag"}</button><button type="button" class="st-btn" id="lpRevEdit">Edit (E)</button></div>` +
                `</div>`;
            } else {
              const fastSug = revShown && revThinkMs > 0 && revThinkMs <= 1800;
              const slowSug = revShown && revThinkMs > 1800;
              cardHtml =
                `<div class="tr-card lp-rev-card${!revShown ? " lp-tap-flip" : ""}" id="lpFwdCard">` +
                `<div class="tr-top"><span class="tr-tag">Flashcard${revShown && revThinkMs ? ` · ${(revThinkMs / 1000).toFixed(2)}s` : ""}</span><span class="tr-mst m-${masteryOf(e)}">${masteryOf(e)}</span></div>` +
                `<div class="lp-big" style="text-align:center">${esc(dispKey(revCur))}</div>` +
                (!revShown
                  ? `<div class="lp-flip-cue">Tap to reveal</div>` +
                    `<button type="button" class="p" id="lpRevReveal" hidden>Reveal</button>`
                  : `<div class="lp-rev-ans">` +
                    `<div class="lp-rev-vis">${imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(dispKey(revCur))}" />` : e.emoji ? `<span class="lp-emj">${esc(e.emoji)}</span>` : ""}</div>` +
                    `<div class="lp-rev-word">${esc(e.w || "(visual only)")}</div>` +
                    (e.n ? `<div class="note" style="text-align:center">${esc(e.n)}</div>` : "") +
                    `</div>` +
                    `<div class="lp-rate3" id="lpRevRate">` +
                    `<button type="button" data-q="1" class="r-ag"><b>✗ Forgot</b><small>Soon</small></button>` +
                    `<button type="button" data-q="3" class="r-hd${slowSug ? " sug" : ""}"><b>~ Slow</b><small>Review</small></button>` +
                    `<button type="button" data-q="${revThinkMs <= 2000 ? 5 : 4}" class="r-ez${fastSug ? " sug" : ""}"><b>✓ Instant</b><small>Got it</small></button>` +
                    `</div>`) +
                `<div class="tr-foot"><button type="button" class="st-btn" id="lpRevSkip">Skip</button><button type="button" class="st-btn" id="lpRevFlag">${e.flag ? "⚑ Flagged" : "⚐ Flag"}</button><button type="button" class="st-btn" id="lpRevEdit">Edit</button></div>` +
                `</div>`;
            }

            body.innerHTML =
              `<div class="seg lp-rev-seg" id="lpRevMode">` +
              `<button type="button" data-rm="fwd" class="${revMode === "fwd" ? "on" : ""}">Pair → Word</button>` +
              `<button type="button" data-rm="rev" class="${revMode === "rev" ? "on" : ""}">Word → Pair</button>` +
              `<button type="button" data-rm="speed" class="${revMode === "speed" ? "on" : ""}">Speed</button>` +
              `</div>` +
              `<div class="lp-rev-bar">` +
              `<select id="lpRevDeck" aria-label="Revision deck">` +
              [
                ["row", `1st letter (${deck.length})`],
                ["batch15", `Daily 15 (${deck.length})`],
                ["last", `Last scramble (${deck.length})`],
                ["learning", `Learning (${deck.length})`],
                ["due", `Due / unseen (${deck.length})`],
                ["m2dbl", `M2 doubles (${deck.length})`],
                ["singles", `Single letters (${deck.length})`],
                ["fluent", `Fluent (${deck.length})`],
                ["all", `All filled (${deck.length})`],
              ].map(([v, l]) => `<option value="${v}"${revDeck === v ? " selected" : ""}>${l}</option>`).join("") +
              `</select>` +
              `<span class="lp-rev-pill" title="Current streak &amp; average recall time">${revStat.streak}🔥 · ${avgMs ? (avgMs / 1000).toFixed(1) + "s" : "–"}</span>` +
              `</div>` +
              (revDeck === "row"
                ? `<div class="lp-rstrip" id="lpRevRowBar" role="group" aria-label="First letter row">${[...SPF].map((ch) => `<button type="button" data-rr="${ch}" class="${revRow === ch ? "on" : ""}">${esc(dp(ch))}</button>`).join("")}</div>`
                : "") +
              (revFocus ? `<div class="tr-focus"><span>Focused revision: <b>${revFocus.length} pairs</b></span><button type="button" class="st-btn" id="lpClrRevF">Full deck</button></div>` : "") +
              (revMode === "rev" ? `<label class="tr-chk"><input type="checkbox" id="lpImgOnly"${LPDB.cfg.imgOnlyRev ? " checked" : ""}/> Image-only prompt (hide word when visual exists)</label>` : "") +
              (revMode !== "speed" && revStat.fb ? `<div class="tr-fb">${revStat.fb}</div>` : "") +
              cardHtml;

            $("#lpRevMode").onclick = (ev) => {
              const b = ev.target.closest("button[data-rm]");
              if (!b) return;
              stopSpeedLoop();
              revMode = b.dataset.rm;
              spState = "idle";
              spFlash = null;
              revShown = false;
              revT0 = performance.now();
              renderRevise();
            };
            $("#lpRevDeck").onchange = (ev) => { stopSpeedLoop(); revDeck = ev.target.value; revCur = null; if (revMode === "speed") spState = "idle"; renderRevise(); };
            if ($("#lpRevRowBar")) {
              const onBtn = $("#lpRevRowBar").querySelector("button.on");
              if (onBtn && onBtn.scrollIntoView) try { onBtn.scrollIntoView({ inline: "nearest", block: "nearest" }); } catch {}
              $("#lpRevRowBar").onclick = (ev) => {
                const b = ev.target.closest("button[data-rr]");
                if (!b) return;
                stopSpeedLoop();
                revRow = b.dataset.rr;
                revCur = null;
                revShown = false;
                if (revMode === "speed") spState = "idle";
                renderRevise();
              };
            }
            if ($("#lpClrRevF")) $("#lpClrRevF").onclick = () => { stopSpeedLoop(); revFocus = null; revCur = null; if (revMode === "speed") spState = "idle"; renderRevise(); };
            if ($("#lpImgOnly")) $("#lpImgOnly").onchange = (ev) => { LPDB.cfg.imgOnlyRev = ev.target.checked; saveDB(); renderRevise(); };
            if ($("#spLenSel")) $("#spLenSel").onchange = (ev) => { spLen = +ev.target.value; };
            if ($("#spPaceSel")) $("#spPaceSel").onchange = (ev) => { spPace = +ev.target.value; };
            if ($("#spStartBtn")) $("#spStartBtn").onclick = startSpeedSprint;
            if ($("#spHitBtn")) $("#spHitBtn").onclick = () => advanceSpeedCard(true, false);
            if ($("#spMissBtn")) $("#spMissBtn").onclick = () => advanceSpeedCard(false, false);
            if ($("#spStopBtn")) $("#spStopBtn").onclick = () => { stopSpeedLoop(); spState = spLog.length ? "done" : "idle"; renderRevise(); };
            if ($("#spAgainBtn")) $("#spAgainBtn").onclick = startSpeedSprint;
            if ($("#spBackCfg")) $("#spBackCfg").onclick = () => { stopSpeedLoop(); spState = "idle"; renderRevise(); };
            if ($("#spDrillWeak")) {
              $("#spDrillWeak").onclick = () => {
                const wk = [...new Set(spLog.filter((x) => !x.ok || x.dt > spPace * 0.85).map((x) => x.k))];
                if (wk.length) revFocus = wk;
                startSpeedSprint();
              };
            }
            const doFlip = () => {
              if (revShown) return;
              revThinkMs = Math.max(50, Math.round(performance.now() - revT0));
              revShown = true;
              renderRevise();
            };
            if ($("#lpRevReveal")) $("#lpRevReveal").onclick = doFlip;
            if ($("#lpFwdCard") && !revShown) {
              $("#lpFwdCard").onclick = (ev) => {
                if (ev.target.closest("button")) return;
                doFlip();
              };
            }
            if ($("#lpRevRate")) {
              $("#lpRevRate").onclick = (ev) => {
                const b = ev.target.closest("button[data-q]");
                if (!b || !revCur) return;
                const q = +b.dataset.q, dt = revThinkMs || Math.max(50, Math.round(performance.now() - revT0));
                gradeSRS(revCur, q, dt);
                revStat.tot++; revStat.sumMs += dt;
                persistRev(q >= 3);
                if (q >= 3) { revStat.ok++; revStat.fb = `<span class="ok">✓ ${esc(dispKey(revCur))} · ${(dt / 1000).toFixed(2)}s</span>`; }
                else { revStat.fb = `<span class="no">✗ ${esc(dispKey(revCur))} queued again soon</span>`; }
                revCur = pickRevCard(buildRevDeck(), revCur);
                revShown = false;
                revThinkMs = 0;
                revT0 = performance.now();
                renderRevise();
              };
            }
            if ($("#lpRevCheck")) {
              const checkRev = () => {
                const got = toCanonKey($("#lpRevIn").value);
                const dt = Math.round(performance.now() - revT0);
                const ok = got === revCur;
                gradeSRS(revCur, ok ? (dt < 2500 ? 5 : 4) : 1, dt);
                revStat.tot++; revStat.sumMs += dt;
                if (ok) { revStat.ok++; revStat.streak++; revStat.fb = `<span class="ok">✓ ${esc(dispKey(revCur))} (${dt} ms)</span>`; }
                else { revStat.streak = 0; revStat.fb = `<span class="no">✗ You typed ${esc($("#lpRevIn").value || "—")} — answer was ${esc(dispKey(revCur))} (${esc(e.w || "")})</span>`; }
                revCur = pickRevCard(buildRevDeck(), revCur);
                revShown = false;
                revT0 = performance.now();
                renderRevise();
              };
              $("#lpRevCheck").onclick = checkRev;
              $("#lpRevIn").onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); checkRev(); } };
              $("#lpRevIn").focus();
            }
            if ($("#lpRevSkip")) {
              $("#lpRevSkip").onclick = () => {
                revCur = pickRevCard(buildRevDeck(), revCur);
                revShown = false;
                revT0 = performance.now();
                renderRevise();
              };
            }
            if ($("#lpRevFlag")) {
              $("#lpRevFlag").onclick = () => {
                if (!revCur) return;
                const cur = getEntry(revCur);
                setEntry(revCur, { flag: cur && cur.flag ? "" : "needs-better" });
                renderRevise();
              };
            }
            if ($("#lpRevEdit")) {
              $("#lpRevEdit").onclick = () => { stopSpeedLoop(); if (revCur) openPair(revCur, "build"); };
            }
            if (revMode === "speed" && spState === "run") tickSpeedBar();
          }

          document.addEventListener("keydown", (e) => {
            const dEl = $("#d"), pEl = $("#guidePairs");
            if (!dEl || dEl.hidden || !pEl || pEl.hidden || subTab !== "revise") return;
            if (e.target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable)) return;
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            if (revMode === "speed") {
              if (e.code === "Space") {
                e.preventDefault();
                if ($("#spStartBtn")) $("#spStartBtn").click();
                else if ($("#spHitBtn") && !$("#spHitBtn").disabled) $("#spHitBtn").click();
              } else if ((e.key === "x" || e.key === "X" || e.key === "1") && $("#spMissBtn") && !$("#spMissBtn").disabled) {
                e.preventDefault(); $("#spMissBtn").click();
              } else if (e.key === "Escape" && $("#spStopBtn")) {
                e.preventDefault(); $("#spStopBtn").click();
              }
            } else if (e.code === "Space" && $("#lpRevReveal")) { e.preventDefault(); $("#lpRevReveal").click(); }
            else if (/^[1-3]$/.test(e.key) && $("#lpRevRate")) {
              const btns = $("#lpRevRate").querySelectorAll("button[data-q]");
              const btn = btns[Number(e.key) - 1];
              if (btn) { e.preventDefault(); btn.click(); }
            } else if ((e.key === "s" || e.key === "S") && $("#lpRevSkip")) { e.preventDefault(); $("#lpRevSkip").click(); }
            else if ((e.key === "e" || e.key === "E") && $("#lpRevEdit")) { e.preventDefault(); $("#lpRevEdit").click(); }
          });
          /* ===== Phase 3: Quality & Conflict Checker ("Checker Device") ===== */
          const normW = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
          const stemW = (s) => {
            const w = normW(s).split(" ")[0] || "";
            if (w.length <= 3) return w;
            if (w.endsWith("ies")) return w.slice(0, -3) + "y";
            if (/(ch|sh|s|x|z)es$/.test(w)) return w.slice(0, -2);
            return w.replace(/(ing|ed|er|ly|s)$/, "");
          };
          function soundex(s) {
            const w = normW(s).replace(/[^a-z]/g, "");
            if (!w) return "";
            const map = { b: 1, f: 1, p: 1, v: 1, c: 2, g: 2, j: 2, k: 2, q: 2, s: 2, x: 2, z: 2, d: 3, t: 3, l: 4, m: 5, n: 5, r: 6 };
            let out = w[0].toUpperCase(), prev = map[w[0]] || 0;
            for (let i = 1; i < w.length && out.length < 4; i++) {
              const code = map[w[i]] || 0;
              if (code && code !== prev) out += code;
              prev = code;
            }
            return out.padEnd(4, "0");
          }
          function metaphoneLite(s) {
            let w = normW(s).replace(/[^a-z]/g, "");
            if (!w) return "";
            w = w
              .replace(/^(kn|gn|pn|ae|wr)/, (m) => m[1])
              .replace(/^wh/, "w")
              .replace(/ph/g, "f")
              .replace(/gh/g, "")
              .replace(/ck/g, "k")
              .replace(/c(?=[eiy])/g, "s")
              .replace(/[cq]/g, "k")
              .replace(/z/g, "s")
              .replace(/v/g, "f")
              .replace(/x/g, "ks")
              .replace(/([a-z])\1+/g, "$1");
            return (w[0] || "") + w.slice(1).replace(/[aeiouy]/g, "");
          }
          function editDist(a, b) {
            if (a === b) return 0;
            const la = a.length, lb = b.length;
            if (Math.abs(la - lb) > 2) return 99;
            const dp = Array.from({ length: lb + 1 }, (_, j) => j);
            for (let i = 1; i <= la; i++) {
              let prev = dp[0];
              dp[0] = i;
              for (let j = 1; j <= lb; j++) {
                const tmp = dp[j];
                dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
                prev = tmp;
              }
            }
            return dp[lb];
          }

          function runChecker(includeIgnored = false) {
            const warnings = [];
            const conflictKeys = new Set();
            const active = ALL_KEYS.all
              .filter((k) => LPDB.entries[k])
              .map((k) => {
                const e = LPDB.entries[k];
                const nw = normW(e.w);
                return { k, e, nw, sx: soundex(nw), mp: metaphoneLite(nw), st: stemW(nw), words: nw ? nw.split(" ").length : 0 };
              });

            const addWarn = (id, type, sev, keys, title, detail) => {
              const ignored = !!LPDB.ignores[id];
              if (!ignored) keys.forEach((k) => conflictKeys.add(k));
              if (!ignored || includeIgnored) warnings.push({ id, type, sev, keys, title, detail, ignored });
            };

            // 1. Exact duplicate words
            const byWord = {};
            for (const x of active) {
              if (!x.nw) continue;
              (byWord[x.nw] = byWord[x.nw] || []).push(x.k);
            }
            for (const [w, ks] of Object.entries(byWord)) {
              if (ks.length > 1) {
                for (let i = 0; i < ks.length; i++) {
                  for (let j = i + 1; j < ks.length; j++) {
                    const pair = [ks[i], ks[j]].sort();
                    addWarn("dup:" + pair.join(":"), "dup", "high", pair, `Exact duplicate "${w}"`, `${dispKey(pair[0])} and ${dispKey(pair[1])} both use "${w}".`);
                  }
                }
              }
            }

            // 2. Pairwise: Reverse-pair clash (AB vs BA), Phonetic collision, Shared root
            const seenPair = new Set();
            for (let i = 0; i < active.length; i++) {
              const A = active[i];
              if (!A.nw) continue;
              for (let j = i + 1; j < active.length; j++) {
                const B = active[j];
                if (!B.nw || A.nw === B.nw) continue;
                const pair = [A.k, B.k].sort();
                const pk = pair.join(":");
                const isRev = A.k.length === 2 && B.k.length === 2 && A.k[0] === B.k[1] && A.k[1] === B.k[0];
                const dist = editDist(A.nw.replace(/\s+/g, ""), B.nw.replace(/\s+/g, ""));
                const phonHit = (A.mp && A.mp === B.mp) || (A.sx && A.sx === B.sx && dist <= 2);
                const nearHit = (A.nw.length >= 3 && B.nw.length >= 3 && dist <= 1) || (A.nw.length >= 6 && B.nw.length >= 6 && dist <= 2);
                const pref3 = A.nw.length >= 3 && B.nw.length >= 3 && A.nw.slice(0, 3) === B.nw.slice(0, 3);
                const rootHit = A.st.length >= 4 && A.st === B.st;

                if (isRev && (phonHit || nearHit || pref3 || (A.e.tag && A.e.tag === B.e.tag && dist <= 2))) {
                  seenPair.add(pk);
                  addWarn("rev:" + pk, "rev", "high", pair, `Reverse-pair clash (${dispKey(pair[0])} ↔ ${dispKey(pair[1])})`, `"${A.e.w}" and "${B.e.w}" are easy to swap on reverse pairs.`);
                } else if (rootHit && !seenPair.has(pk)) {
                  seenPair.add(pk);
                  addWarn("root:" + pk, "root", "med", pair, `Shared root ("${A.e.w}" / "${B.e.w}")`, `${dispKey(pair[0])} and ${dispKey(pair[1])} share the root "${A.st}".`);
                } else if ((phonHit || nearHit) && !seenPair.has(pk)) {
                  seenPair.add(pk);
                  addWarn("phon:" + pk, "phon", "med", pair, `Similar-sounding ("${A.e.w}" / "${B.e.w}")`, `${dispKey(pair[0])} and ${dispKey(pair[1])} sound or look very close.`);
                }
              }
            }

            // 3. Completeness & vividness checks
            for (const x of active) {
              if (!x.e.w && hasVisual(x.e)) addWarn("noword:" + x.k, "comp", "low", [x.k], `Missing word (${dispKey(x.k)})`, `Has a visual cue but no word.`);
              if (x.words > 4) addWarn("long:" + x.k, "comp", "low", [x.k], `Long phrase (${dispKey(x.k)})`, `"${x.e.w}" has ${x.words} words — shorter 1–2 word cues recall faster.`);
              if (x.e.flag) addWarn("flag:" + x.k, "comp", "low", [x.k], `Flagged for improvement (${dispKey(x.k)})`, `"${x.e.w || "(empty)"}" is marked for review.`);
            }

            const sevOrd = { high: 0, med: 1, low: 2 };
            warnings.sort((a, b) => sevOrd[a.sev] - sevOrd[b.sev]);
            return { warnings, conflictKeys };
          }

          let chkFilter = "all"; // all | high | phon | comp
          let chkShowIgn = false;
          let chkFixId = "";

          function renderChecker() {
            const body = $("#lpBody");
            if (!body) return;
            const { warnings } = runChecker(chkShowIgn);
            const shown = warnings.filter((w) => {
              if (chkFilter === "high") return w.type === "dup" || w.type === "rev";
              if (chkFilter === "phon") return w.type === "phon" || w.type === "root";
              if (chkFilter === "comp") return w.type === "comp";
              return true;
            });
            const counts = {
              dup: warnings.filter((w) => !w.ignored && (w.type === "dup" || w.type === "rev")).length,
              phon: warnings.filter((w) => !w.ignored && (w.type === "phon" || w.type === "root")).length,
              comp: warnings.filter((w) => !w.ignored && w.type === "comp").length,
            };

            body.innerHTML =
              `<div class="tr-stats"><span class="no">Duplicates/Reverse ${counts.dup}</span><span>Sound/Root ${counts.phon}</span><span>Completeness ${counts.comp}</span></div>` +
              `<div class="seg" id="lpChkF" style="margin-bottom:8px">` +
              `<button type="button" data-cf="all" class="${chkFilter === "all" ? "on" : ""}">All (${warnings.length})</button>` +
              `<button type="button" data-cf="high" class="${chkFilter === "high" ? "on" : ""}">Dup/Rev</button>` +
              `<button type="button" data-cf="phon" class="${chkFilter === "phon" ? "on" : ""}">Sound/Root</button>` +
              `<button type="button" data-cf="comp" class="${chkFilter === "comp" ? "on" : ""}">Quality</button>` +
              `</div>` +
              `<label class="tr-chk"><input type="checkbox" id="lpChkIgn"${chkShowIgn ? " checked" : ""}/> Show ignored warnings</label>` +
              (!shown.length
                ? `<div class="tr-card"><p class="ok" style="margin:0;font-weight:700">✓ No conflicts or issues found in this category!</p></div>`
                : `<div class="lp-chk-list">` +
                  shown.slice(0, 60).map((w) => {
                    const isFix = chkFixId === w.id;
                    let fixHtml = "";
                    if (isFix && w.keys.length === 2) {
                      const [k1, k2] = w.keys;
                      const e1 = getEntry(k1) || { w: "" }, e2 = getEntry(k2) || { w: "" };
                      fixHtml =
                        `<div class="lp-sbs" data-k1="${k1}" data-k2="${k2}">` +
                        `<label class="st-f"><b>${esc(dispKey(k1))}</b><input type="text" class="sbs-w1" value="${esc(e1.w || "")}" /></label>` +
                        `<label class="st-f"><b>${esc(dispKey(k2))}</b><input type="text" class="sbs-w2" value="${esc(e2.w || "")}" /></label>` +
                        `<div class="tr-foot" style="grid-column:1/-1"><button type="button" class="st-btn sbs-swap">Swap words</button><button type="button" class="p sbs-save">Save both</button></div>` +
                        `</div>`;
                    }
                    return (
                      `<div class="lp-wcard sev-${w.sev}${w.ignored ? " is-ign" : ""}">` +
                      `<div class="lp-whd"><b>${esc(w.title)}</b><span class="lp-wtype">${w.type}</span></div>` +
                      `<div class="note" style="margin:0">${esc(w.detail)}</div>` +
                      `<div class="lp-wacts">` +
                      (w.keys.length === 2
                        ? `<button type="button" class="st-btn" data-fix="${esc(w.id)}">${isFix ? "Close fix" : "Fix side-by-side"}</button>`
                        : `<button type="button" class="st-btn" data-edit="${esc(w.keys[0])}">Edit ${esc(dispKey(w.keys[0]))}</button>`) +
                      `<button type="button" class="st-btn" data-ign="${esc(w.id)}">${w.ignored ? "Un-ignore" : "Ignore"}</button>` +
                      `</div>` +
                      fixHtml +
                      `</div>`
                    );
                  }).join("") +
                  `</div>`);

            $("#lpChkF").onclick = (ev) => { const b = ev.target.closest("button[data-cf]"); if (b) { chkFilter = b.dataset.cf; renderChecker(); } };
            $("#lpChkIgn").onchange = (ev) => { chkShowIgn = ev.target.checked; renderChecker(); };
            body.querySelectorAll("button[data-ign]").forEach((b) => {
              b.onclick = () => {
                const id = b.dataset.ign;
                if (LPDB.ignores[id]) delete LPDB.ignores[id];
                else LPDB.ignores[id] = 1;
                saveDB();
                renderChecker();
              };
            });
            body.querySelectorAll("button[data-edit]").forEach((b) => {
              b.onclick = () => openPair(b.dataset.edit, "build");
            });
            body.querySelectorAll("button[data-fix]").forEach((b) => {
              b.onclick = () => { chkFixId = chkFixId === b.dataset.fix ? "" : b.dataset.fix; renderChecker(); };
            });
            const sbs = body.querySelector(".lp-sbs");
            if (sbs) {
              const k1 = sbs.dataset.k1, k2 = sbs.dataset.k2;
              const i1 = sbs.querySelector(".sbs-w1"), i2 = sbs.querySelector(".sbs-w2");
              sbs.querySelector(".sbs-swap").onclick = () => { const t = i1.value; i1.value = i2.value; i2.value = t; };
              sbs.querySelector(".sbs-save").onclick = () => {
                setEntry(k1, { w: i1.value.trim() });
                setEntry(k2, { w: i2.value.trim() });
                chkFixId = "";
                renderChecker();
              };
            }
          }
          /* ===== Phase 4: Statistical Dashboard & 24x24 Heatmap Matrix ===== */
          let mxMode = "comp"; // comp | mast | conf | freq
          let mxSel = "";

          async function renderStats() {
            const body = $("#lpBody");
            if (!body) return;
            const nowT = Date.now();
            const E_ = LPDB.entries;
            const pairsFilled = ALL_KEYS.pairs.filter((k) => E_[k] && E_[k].w).length;
            const pairsFull = ALL_KEYS.pairs.filter((k) => E_[k] && E_[k].w && hasVisual(E_[k])).length;
            const singlesFilled = ALL_KEYS.singles.filter((k) => E_[k] && E_[k].w).length;
            const m2Filled = ["CC", "WW", "II", "SS"].filter((k) => E_[k] && E_[k].w).length;
            let due = 0, learning = 0, reviewing = 0, fluent = 0;
            let revOk = 0, revSeen = 0, revMsSum = 0, revMsN = 0;
            const weakList = [];
            for (const k of ALL_KEYS.all) {
              const e = E_[k];
              if (!e || (!e.w && !hasVisual(e))) continue;
              const m = masteryOf(e);
              if (m === "learning") learning++;
              else if (m === "reviewing") reviewing++;
              else if (m === "fluent") fluent++;
              if (e.srs && e.srs.due && e.srs.due <= nowT) due++;
              if (e.srs && e.srs.seen) {
                revSeen += e.srs.seen;
                revOk += e.srs.ok;
                if (e.srs.avgMs) { revMsSum += e.srs.avgMs; revMsN++; }
                const acc = e.srs.ok / e.srs.seen;
                const sc = (1 - acc) * 100 + (e.srs.avgMs || 0) / 100 + (e.srs.reps === 0 ? 20 : 0);
                weakList.push({ k, acc: Math.round(acc * 100), avgMs: e.srs.avgMs || 0, sc });
              }
            }
            weakList.sort((a, b) => b.sc - a.sc);
            const { warnings, conflictKeys } = runChecker(false);
            const userFreq = mxMode === "freq" ? getSolveFrequency() : {};
            const hasUserFreq = Object.keys(userFreq).length > 0;
            const activeFreqSrc = freqSrc === "base100k" || (!hasUserFreq && freqSrc !== "user") ? "base100k" : "user";
            const freq = mxMode === "freq" ? (activeFreqSrc === "base100k" ? getBaseline100kFreq() : userFreq) : {};
            const maxFreq = Math.max(1, ...Object.values(freq));

            /* Build 24x24 Matrix HTML */
            const headRow = '<tr><th></th>' + [...SPF].map((c) => `<th>${esc(dp(c))}</th>`).join("") + "</tr>";
            const bodyRows = [...SPF].map((r) => {
              return (
                `<tr><th>${esc(dp(r))}</th>` +
                [...SPF].map((c) => {
                  const k = r + c;
                  if (!VALID_SET.has(k)) return '<td class="lp-mx-na"></td>';
                  const e = E_[k];
                  const isM2 = M2_DOUBLES.has(k);
                  let cls = "lp-mx-c";
                  if (isM2) cls += " lp-mx-m2";
                  if (mxSel === k) cls += " lp-mx-sel";
                  let style = "";
                  if (mxMode === "comp") {
                    if (e && e.w && hasVisual(e)) cls += " c-full";
                    else if (e && (e.w || hasVisual(e))) cls += " c-word";
                  } else if (mxMode === "mast") {
                    const m = masteryOf(e);
                    cls += " m-" + m;
                  } else if (mxMode === "conf") {
                    if (conflictKeys.has(k)) cls += " c-conf";
                    else if (e && e.w) cls += " c-ok";
                  } else if (mxMode === "freq") {
                    const v = freq[k] || 0;
                    if (v > 0) {
                      const op = (0.2 + 0.8 * (v / maxFreq)).toFixed(2);
                      style = ` style="background:rgba(93,240,180,${op})"`;
                    }
                  }
                  return `<td class="${cls}" data-k="${k}" title="${esc(dispKey(k))}${e && e.w ? ": " + esc(e.w) : ""}"${style}></td>`;
                }).join("") +
                "</tr>"
              );
            }).join("");

            /* Selected cell inspector */
            let selHtml = "";
            if (mxSel && VALID_SET.has(mxSel)) {
              const se = getEntry(mxSel);
              const sImg = se && se.img && se.img.startsWith("idb:") ? await getImage(mxSel) : null;
              selHtml =
                `<div class="lp-mx-insp">` +
                `<b>${esc(dispKey(mxSel))}</b>` +
                (sImg ? `<img src="${esc(sImg)}" alt="" />` : se && se.emoji ? `<span>${esc(se.emoji)}</span>` : "") +
                `<span>${se && se.w ? esc(se.w) : "<i>Empty</i>"}${se && se.n ? " · " + esc(se.n) : ""}</span>` +
                `<button type="button" class="p" id="lpMxEdit">Edit</button>` +
                `</div>`;
            }

            /* Per-first-letter progress bars */
            const rowBars = [...SPF].map((r) => {
              const rowKeys = ALL_KEYS.pairs.filter((k) => k[0] === r);
              const done = rowKeys.filter((k) => E_[k] && E_[k].w).length;
              const pct = Math.round((done / rowKeys.length) * 100);
              return (
                `<div class="lp-rbar">` +
                `<b>${esc(dp(r))}</b>` +
                `<div class="lp-bar"><i style="width:${pct}%"></i></div>` +
                `<small>${done}/${rowKeys.length}</small>` +
                `<button type="button" class="st-btn" data-fillr="${r}">Fill</button>` +
                `</div>`
              );
            }).join("");

            const accPct = revSeen ? Math.round((revOk / revSeen) * 100) : 0;
            const avgRevMs = revMsN ? Math.round(revMsSum / revMsN) : 0;

            body.innerHTML =
              `<div class="lp-kpis">` +
              `<div><small>Pairs filled</small><b>${pairsFilled}/556 (${Math.round((pairsFilled / 556) * 100)}%)</b></div>` +
              `<div><small>Word + Image</small><b>${pairsFull}/556</b></div>` +
              `<div><small>Singles (A–X)</small><b>${singlesFilled}/24</b></div>` +
              `<div><small>M2 Doubles</small><b>${m2Filled}/4</b></div>` +
              `<div><small>Conflicts</small><b class="${warnings.length ? "no" : "ok"}">${warnings.length}</b></div>` +
              `<div><small>Daily streak</small><b>${LPDB.daily.streak || 0}d</b></div>` +
              `</div>` +
              `<div class="tr-stats"><span>Due ${due}</span><span class="m-learning">Learning ${learning}</span><span class="m-reviewing">Review ${reviewing}</span><span class="m-fluent">Fluent ${fluent}</span></div>` +
              `<div class="tr-card">` +
              `<div class="tr-top"><b>24×24 Letter-Pair Matrix</b><small class="note" style="margin:0">Gold border = CC/WW/II/SS</small></div>` +
              `<div class="seg" id="lpMxMode">` +
              `<button type="button" data-mm="comp" class="${mxMode === "comp" ? "on" : ""}">Completion</button>` +
              `<button type="button" data-mm="mast" class="${mxMode === "mast" ? "on" : ""}">Mastery</button>` +
              `<button type="button" data-mm="conf" class="${mxMode === "conf" ? "on" : ""}">Conflicts</button>` +
              `<button type="button" data-mm="freq" class="${mxMode === "freq" ? "on" : ""}">Solve Freq</button>` +
              `</div>` +
              (mxMode === "freq" ? `<div class="lp-freq-bar"><div class="seg lp-freq-seg" id="lpFreqSrc"><button type="button" data-fs="user" class="${activeFreqSrc === "user" ? "on" : ""}">My Solves (${lastSolveCount})</button><button type="button" data-fs="base100k" class="${activeFreqSrc === "base100k" ? "on" : ""}">100k Baseline</button></div><small class="note" style="margin:0">${activeFreqSrc === "base100k" ? (hasUserFreq ? "Empirical M2/OP frequency across 100,000 scrambles." : "0 Timer solves saved yet — showing 100k-scramble M2/OP baseline.") : `From your last ${lastSolveCount} Timer solve${lastSolveCount === 1 ? "" : "s"}.`}</small></div>` : "") + `<div class="lp-mx-wrap"><table class="lp-mx" id="lpMxTbl">${headRow}${bodyRows}</table></div>` +
              selHtml +
              `</div>` +
              `<div class="tr-card" style="margin-top:8px">` +
              `<div class="tr-top"><b>Revision Analytics</b>${weakList.length ? '<button type="button" class="p" id="lpRevWeak10">Revise weakest 10</button>' : ""}</div>` +
              `<div class="tr-stats"><span>Accuracy ${accPct}% (${revOk}/${revSeen})</span><span>Avg recall ${avgRevMs} ms</span></div>` +
              (weakList.length
                ? `<div class="lp-wlist">${weakList.slice(0, 6).map((w) => `<span><b>${esc(dispKey(w.k))}</b> ${w.acc}% · ${w.avgMs}ms</span>`).join("")}</div>`
                : `<p class="note" style="margin:0">Complete a few flashcards in <b>Revise</b> to see recall analytics.</p>`) +
              `</div>` +
              `<details class="lp-bulk"><summary><b>Per-letter progress (A–X)</b></summary><div class="lp-rbars" id="lpRbars">${rowBars}</div></details>`;

            $("#lpMxMode").onclick = (ev) => { const b = ev.target.closest("button[data-mm]"); if (b) { mxMode = b.dataset.mm; if (mxMode === "freq") freqCache = null; renderStats(); } };
            if ($("#lpFreqSrc")) $("#lpFreqSrc").onclick = (ev) => { const b = ev.target.closest("button[data-fs]"); if (b) { freqSrc = b.dataset.fs; renderStats(); } };
            $("#lpMxTbl").onclick = (ev) => {
              const td = ev.target.closest("td[data-k]");
              if (!td) return;
              mxSel = td.dataset.k;
              renderStats();
            };
            if ($("#lpMxEdit")) $("#lpMxEdit").onclick = () => openPair(mxSel, "build");
            if ($("#lpRevWeak10")) {
              $("#lpRevWeak10").onclick = () => {
                revFocus = weakList.slice(0, 10).map((x) => x.k);
                revCur = null;
                subTab = "revise";
                $("#lpSubTabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.lt === "revise"));
                renderRevise();
              };
            }
            if ($("#lpRbars")) {
              $("#lpRbars").onclick = (ev) => {
                const b = ev.target.closest("button[data-fillr]");
                if (!b) return;
                queueMode = "row";
                rowFilter = b.dataset.fillr;
                const nq = buildQueue();
                if (nq.length) curKey = nq[0];
                subTab = "build";
                $("#lpSubTabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.lt === "build"));
                renderBuilder();
              };
            }
          }

          function render() {
            const box = $("#guidePairs");
            if (!box) return;
            if (!$("#lpSubTabs")) {
              box.innerHTML =
                `<div class="seg" id="lpSubTabs" style="margin-bottom:10px">` +
                `<button type="button" data-lt="revise" class="${subTab === "revise" ? "on" : ""}">Revise</button>` +
                `<button type="button" data-lt="build" class="${subTab === "build" ? "on" : ""}">Quick Fill</button>` +
                `<button type="button" data-lt="check">Checker</button>` +
                `<button type="button" data-lt="stats">Stats</button>` +
                `</div><div id="lpBody"></div>`;
              $("#lpSubTabs").onclick = (e) => {
                const b = e.target.closest("button");
                if (!b) return;
                stopSpeedLoop();
                subTab = b.dataset.lt;
                $("#lpSubTabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
                renderActive();
              };
            }
            renderActive();
          }

          function renderActive() {
            if (subTab === "build") renderBuilder();
            else if (subTab === "revise") renderRevise();
            else if (subTab === "check") renderChecker();
            else renderStats();
          }

          function openPair(k, tab = "build") {
            const ck = toCanonKey(k);
            if (VALID_SET.has(ck)) curKey = ck;
            subTab = tab;
            goV("d");
            const pb = document.querySelector('[data-guide="pairs"]');
            if (pb) pb.click();
            if ($("#lpSubTabs")) {
              $("#lpSubTabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.lt === subTab));
            }
            renderActive();
          }

          return {
            ALL_KEYS, M2_DOUBLES, VALID_SET,
            getEntry, setEntry, getImage, putImage, delImage, hasVisual,
            dispKey, toCanonKey, gradeSRS, masteryOf, parseBulkText,
            getSolveFrequency, getLastScrambleKeys, getWeakestKeys, runChecker,
            openPair, openReviseFocus: (ks) => { revFocus = ks; revCur = null; openPair(ks && ks[0] || 'AB', 'revise'); }, render,
            getDB: () => LPDB,
            saveDB,
          };
        })();
        if (typeof globalThis !== "undefined") globalThis.LetterPairs = LetterPairs;
        return LetterPairs;
}
