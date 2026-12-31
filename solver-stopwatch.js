import { Store } from "./storage.js?v=74";

export function initStopwatch() {
/* ===== BLD solve timer: on-demand pop-up stopwatch for a single solve ===== */
      window.toast = (m) => {
        let e = document.getElementById("btToast");
        if (!e) {
          e = document.createElement("div");
          e.id = "btToast";
          e.setAttribute("role", "status");
          document.body.append(e);
        }
        e.textContent = m;
        e.classList.add("on");
        clearTimeout(e._t);
        e._t = setTimeout(() => e.classList.remove("on"), 1500);
      };
      (() => {
        const $ = (id) => document.getElementById(id);
        const popup = $("bldTimerPopup"),
          launcher = $("bldTimerLauncher"),
          pad = $("bldTimerPad");
        if (!popup || !launcher || !pad) return;
        document.querySelector(".scramble-title").append(launcher);
        const head = popup.querySelector(".btd-head"),
          display = $("bldTimerDisplay"),
          hint = $("bldTimerHint"),
          foot = $("bldTimerFoot"),
          scrEl = $("bldTimerScr"),
          gear = $("bldTimerSettings"),
          resetBtn = $("bldTimerReset"),
          closeBtn = $("bldTimerClose"),
          nextBtn = $("bldTimerNext"),
          moreBtn = $("bldTimerMore"),
          scIn = $("sc"),
          sx = $("sx"),
          toast = (m) => window.toast(m);

        /* ---------- settings (saved under their own key) ---------- */
        const DEF = { show: 1, hold: 1, scr: 1, vib: 1, auto: 0, dt: 0, side: "r", sz: 380, pp: null, lp: null };
        const PT = (() => {
          const o = { ...DEF };
          try {
            const s = JSON.parse(Store.get("bld-pt"));
            if (s && typeof s === "object") {
              Object.assign(o, s);
              if (s.sz == null && s.size === "l") o.sz = 520;
            } else {
              const v = Store.get("bld-popup-timer-haptics");
              if (v !== null) o.vib = v === "1" ? 1 : 0;
            }
          } catch {}
          const pos = (a) => (Array.isArray(a) && a.length === 2 && a.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) ? a : null);
          for (const k of ["show", "hold", "scr", "vib", "auto", "dt"]) o[k] = o[k] ? 1 : 0;
          o.side = o.side === "l" ? "l" : "r";
          o.sz = Math.min(600, Math.max(260, Math.round(+o.sz) || 380));
          o.pp = pos(o.pp);
          o.lp = pos(o.lp);
          delete o.size;
          delete o.prec;
          return o;
        })();
        const keep = () => {
          try {
            Store.set("bld-pt", JSON.stringify(PT));
          } catch {}
        };

        /* ---------- state ---------- */
        let running = false,
          done = false,
          isOpen = false,
          t0 = 0,
          el = 0,
          raf = 0,
          lastS = "";
        let holding = false,
          ready = false,
          holdT = 0,
          lastTap = 0,
          hdT = 0;
        let popDrag = null,
          popMoved = false,
          btnDrag = null,
          btnMoved = false;
        let resetArm = 0,
          lastSc = scIn ? scIn.value : "",
          wantToast = false;
        const HOLD_MS = 350,
          DOUBLE_TAP_MS = 400,
          MIN_RUN_MS = 150;

        /* ---------- display ---------- */
        const p2 = (n) => String(n).padStart(2, "0");
        const fmt = (ms) => {
          const cs = Math.floor(Math.max(0, ms) / 10),
            h = Math.floor(cs / 360000),
            m = Math.floor(cs / 6000) % 60,
            s = Math.floor(cs / 100) % 60;
          return (h ? h + ":" + p2(m) : String(m)) + ":" + p2(s) + "." + p2(cs % 100);
        };
        const cur = () => el + (running ? performance.now() - t0 : 0);
        const dMain = document.createElement("span"),
          dFrac = document.createElement("i");
        display.textContent = "";
        display.append(dMain, dFrac);
        const render = () => {
          const s = fmt(cur());
          if (s === lastS) return;
          lastS = s;
          const k = s.lastIndexOf(".");
          dMain.textContent = s.slice(0, k);
          dFrac.textContent = s.slice(k);
          display.style.setProperty("--n", String(s.length));
        };
        const tick = () => {
          if (!running) {
            raf = 0;
            return;
          }
          render();
          raf = requestAnimationFrame(tick);
        };
        const buzz = (p) => {
          if (PT.vib && navigator.vibrate) {
            try {
              navigator.vibrate(p);
            } catch {}
          }
        };
        const setHint = () => {
          const h = running ? "Tap to stop" : holding ? (ready ? "Release" : "Hold…") : PT.hold ? "Hold to start" : "Tap to start";
          hint.textContent = h;
          pad.setAttribute("aria-label", "Solve timer. " + h);
          foot.textContent = running || PT.dt ? "" : "Double-tap to collapse";
        };
        function updScr() {
          const v = scIn ? scIn.value.trim().replace(/\s+/g, " ") : "";
          scrEl.textContent = v;
          scrEl.hidden = !(PT.scr && v);
          place();
        }

        /* ---------- layout: visibility, size and saved positions ---------- */
        const cl = (v) => Math.min(1, Math.max(0, v)),
          fit = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
        function place() {
          const W = innerWidth,
            H = innerHeight;
          if (PT.pp && !popup.hidden) {
            const w = popup.offsetWidth,
              h = popup.offsetHeight;
            popup.style.left = fit(PT.pp[0] * W, w / 2 + 8, W - w / 2 - 8) + "px";
            popup.style.top = fit(PT.pp[1] * H, h / 2 + 8, H - h / 2 - 8) + "px";
          } else if (!PT.pp) {
            popup.style.left = "";
            popup.style.top = "";
          }
          launcher.classList.toggle("moved", !!PT.lp);
          if (PT.lp) {
            const s = launcher.offsetWidth || 40;
            launcher.style.cssText +=
              ";right:auto;bottom:auto;left:" + fit(PT.lp[0] * W, 8, W - s - 8) + "px;top:" + fit(PT.lp[1] * H, 8, H - s - 8) + "px";
          } else {
            for (const k of ["left", "top", "right", "bottom"]) launcher.style[k] = "";
          }
        }
        function sync() {
          const s = $("s"),
            vis = !!PT.show && !!s && !s.hidden;
          launcher.hidden = !vis;
          launcher.classList.toggle("left", PT.side === "l");
          launcher.classList.toggle("running", running);
          launcher.setAttribute("aria-expanded", String(isOpen && vis));
          popup.hidden = !(vis && isOpen);
          popup.style.setProperty("--btw", PT.sz + "px");
          popup.classList.toggle("running", running);
          popup.classList.toggle("done", done);
          place();
        }

        /* ---------- stopwatch ---------- */
        const clearHold = () => {
          clearTimeout(holdT);
          holding = ready = false;
          pad.classList.remove("wait", "go");
        };
        function start() {
          if (running) return;
          if (done) {
            el = 0;
            done = false;
          }
          t0 = performance.now();
          running = true;
          setHint();
          sync();
          buzz(20);
          if (!raf) raf = requestAnimationFrame(tick);
        }
        function stop() {
          if (!running || performance.now() - t0 < MIN_RUN_MS) return;
          el = cur();
          running = false;
          done = true;
          cancelAnimationFrame(raf);
          raf = 0;
          render();
          setHint();
          sync();
          buzz([30, 40, 30]);
        }
        function reset() {
          clearHold();
          cancelAnimationFrame(raf);
          raf = 0;
          running = done = false;
          t0 = el = 0;
          render();
          setHint();
          sync();
        }
        function open() {
          isOpen = true;
          updScr();
          sync();
          render();
          setHint();
        }
        function close(refocus) {
          clearHold();
          isOpen = false;
          popup.classList.remove("settings-open");
          gear.setAttribute("aria-expanded", "false");
          sync();
          if (refocus) {
            try {
              launcher.focus({ preventScroll: true });
            } catch {}
          }
        }
        function collapse() {
          if (popup.hidden || popup.classList.contains("bye")) return;
          const r = popup.getBoundingClientRect(),
            l = launcher.getBoundingClientRect();
          popup.style.transformOrigin = l.left + l.width / 2 - r.left + "px " + (l.top + l.height / 2 - r.top) + "px";
          if (!PT.dt) {
            PT.dt = 1;
            keep();
          }
          popup.classList.add("bye");
          setTimeout(() => {
            popup.classList.remove("bye");
            popup.style.transformOrigin = "";
            close(false);
          }, 160);
        }
        /* a running timer needs a second tap on Reset, so a slip never wipes a solve */
        function confirmReset() {
          if (resetArm) {
            clearTimeout(resetArm);
            resetArm = 0;
            return true;
          }
          toast("Tap reset again to clear the running timer");
          resetArm = setTimeout(() => {
            resetArm = 0;
          }, 2500);
          return false;
        }

        /* ---------- pad: hold to start, tap to stop, double-tap to collapse ---------- */
        pad.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          e.preventDefault();
          if (running) {
            stop();
            lastTap = 0;
            return;
          }
          if (!PT.hold) {
            start();
            lastTap = 0;
            return;
          }
          try {
            pad.setPointerCapture(e.pointerId);
          } catch {}
          holding = true;
          ready = false;
          pad.classList.add("wait");
          setHint();
          holdT = setTimeout(() => {
            ready = true;
            pad.classList.replace("wait", "go");
            buzz(20);
            setHint();
          }, HOLD_MS);
        });
        function endHold(released) {
          if (!holding) return;
          const wasReady = ready;
          clearHold();
          if (released && wasReady) {
            lastTap = 0;
            start();
            return;
          }
          if (released) {
            const n = performance.now();
            if (n - lastTap < DOUBLE_TAP_MS) {
              lastTap = 0;
              setHint();
              collapse();
              return;
            }
            lastTap = n;
          }
          setHint();
        }
        pad.addEventListener("pointerup", () => endHold(true));
        pad.addEventListener("pointercancel", () => endHold(false));
        pad.addEventListener("contextmenu", (e) => e.preventDefault());
        pad.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.code === "Space") {
            e.preventDefault();
            if (!e.repeat) running ? stop() : start();
          }
        });

        /* ---------- buttons ---------- */
        launcher.addEventListener("click", () => {
          if (btnMoved) return;
          isOpen ? close(true) : open();
        });
        closeBtn.addEventListener("click", () => close(true));
        resetBtn.addEventListener("click", () => {
          if (!running || confirmReset()) reset();
        });
        gear.addEventListener("click", () => {
          const o = popup.classList.toggle("settings-open");
          gear.setAttribute("aria-expanded", String(o));
          place();
          if (o) setTimeout(() => $("bldTimerSetRow").scrollIntoView({ block: "nearest", behavior: "smooth" }), 30);
        });
        nextBtn.addEventListener("click", () => {
          if (running) return toast("Stop the timer first");
          const rn = $("rn");
          if (!rn || rn.disabled) return toast("Still generating…");
          reset();
          wantToast = true;
          rn.click();
        });
        moreBtn.addEventListener("click", () => {
          close(false);
          const nb = document.querySelector("nav button[data-v=g]");
          if (nb) nb.click();
          const d = $("ptSec");
          if (d) {
            d.open = true;
            setTimeout(() => d.scrollIntoView({ block: "start" }), 60);
          }
        });

        /* ---------- dragging: hold the heading to move the pop-up, drag the clock button to move it ---------- */
        const dragBegin = (el_, e) => {
          const r = el_.getBoundingClientRect();
          return {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            ox: e.clientX - r.left - (el_ === popup ? r.width / 2 : 0),
            oy: e.clientY - r.top - (el_ === popup ? r.height / 2 : 0),
            on: false,
          };
        };
        head.addEventListener("pointerdown", (e) => {
          if (e.target.closest("button") || (e.pointerType === "mouse" && e.button)) return;
          popDrag = dragBegin(popup, e);
          try {
            head.setPointerCapture(e.pointerId);
          } catch {}
        });
        head.addEventListener("pointermove", (e) => {
          const d = popDrag;
          if (!d || e.pointerId !== d.id) return;
          if (!d.on) {
            if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
            d.on = true;
            head.classList.add("drag");
          }
          PT.pp = [cl((e.clientX - d.ox) / innerWidth), cl((e.clientY - d.oy) / innerHeight)];
          place();
        });
        const popDragEnd = () => {
          const d = popDrag;
          popDrag = null;
          if (!d) return;
          head.classList.remove("drag");
          if (d.on) {
            popMoved = true;
            setTimeout(() => {
              popMoved = false;
            }, 60);
            keep();
          }
        };
        head.addEventListener("pointerup", popDragEnd);
        head.addEventListener("pointercancel", popDragEnd);
        launcher.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "mouse" && e.button) return;
          btnDrag = dragBegin(launcher, e);
          try {
            launcher.setPointerCapture(e.pointerId);
          } catch {}
        });
        launcher.addEventListener("pointermove", (e) => {
          const d = btnDrag;
          if (!d || e.pointerId !== d.id) return;
          if (!d.on) {
            if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
            d.on = true;
          }
          PT.lp = [cl((e.clientX - d.ox) / innerWidth), cl((e.clientY - d.oy) / innerHeight)];
          place();
        });
        const btnDragEnd = () => {
          const d = btnDrag;
          btnDrag = null;
          if (d && d.on) {
            btnMoved = true;
            setTimeout(() => {
              btnMoved = false;
            }, 80);
            keep();
          }
        };
        launcher.addEventListener("pointerup", btnDragEnd);
        launcher.addEventListener("pointercancel", btnDragEnd);
        /* double-tap the heading or footer to collapse */
        popup.addEventListener("pointerup", (e) => {
          if (e.target.closest("button,input,label,.seg,#bldTimerPad,.btd-set")) return;
          if (popMoved) {
            hdT = 0;
            return;
          }
          const n = performance.now();
          if (n - hdT < DOUBLE_TAP_MS) {
            hdT = 0;
            collapse();
          } else hdT = n;
        });

        /* ---------- global listeners ---------- */
        document.addEventListener("pointerdown", (e) => {
          if (popup.hidden || running || popup.contains(e.target) || launcher.contains(e.target)) return;
          close(false);
        }); /* outside tap never closes a running timer */
        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && !popup.hidden) close(true);
        });
        document.addEventListener("visibilitychange", () => {
          if (!document.hidden) render();
        });
        addEventListener("pageshow", render);
        addEventListener("resize", place);

        /* ---------- settings UI (Settings tab + pop-up panel stay in sync) ---------- */
        let pill;
        const flash = () => {
          const p = $("svp");
          if (!p) return;
          p.textContent = "Saved ✓";
          p.classList.add("on");
          clearTimeout(pill);
          pill = setTimeout(() => {
            p.textContent = "Auto-saved";
            p.classList.remove("on");
          }, 1400);
        };
        const pct = () => Math.round(PT.sz / 3.8) + "%";
        function syncUI() {
          document.querySelectorAll("input[data-pt]").forEach((i) => {
            i.checked = !!PT[i.dataset.pt];
          });
          document.querySelectorAll("input[data-pt-range]").forEach((i) => {
            i.value = PT[i.dataset.ptRange];
          });
          document.querySelectorAll("[data-pt-val=sz]").forEach((x) => {
            x.textContent = pct();
          });
          document.querySelectorAll(".seg[data-pt-seg]").forEach((g) => {
            for (const x of g.children) {
              const on = String(PT[g.dataset.ptSeg]) === x.dataset.v;
              x.classList.toggle("on", on);
              x.setAttribute("aria-pressed", on);
            }
          });
          const m = $("ptMore");
          if (m) {
            m.classList.toggle("st-off", !PT.show);
            m.inert = !PT.show;
          }
          const s = $("sum7");
          if (s) s.textContent = PT.show ? (PT.side === "r" ? "Right" : "Left") + " · " + pct() : "Off";
        }
        function setPT(k, v) {
          PT[k] = v;
          if (k === "side") PT.lp = null;
          keep();
          if (k === "show" && !v) {
            clearHold();
            isOpen = false;
            popup.classList.remove("settings-open");
          }
          if (k === "scr") updScr();
          sync();
          syncUI();
          render();
          setHint();
          flash();
        }
        document.querySelectorAll("#g input[data-pt],#g input[data-pt-range]").forEach((i) => {
          i.onchange = null;
        }); /* the solver's own handler must not re-run on these */
        document.addEventListener("change", (e) => {
          const i = e.target.closest("input[data-pt]");
          if (i) setPT(i.dataset.pt, i.checked ? 1 : 0);
        });
        document.addEventListener("input", (e) => {
          const r = e.target.closest("input[data-pt-range]");
          if (r) setPT(r.dataset.ptRange, +r.value);
        });
        document.addEventListener("click", (e) => {
          const x = e.target.closest(".seg[data-pt-seg] button");
          if (x) setPT(x.parentElement.dataset.ptSeg, x.dataset.v);
        });
        const rp = $("ptResetPos");
        if (rp)
          rp.addEventListener("click", () => {
            PT.pp = PT.lp = null;
            keep();
            place();
            flash();
            toast("Positions reset");
          });

        /* ---------- follow the Solver tab and the scramble ---------- */
        const tabs = new MutationObserver(sync);
        for (const id of ["s", "a", "d", "g"]) {
          const n = $(id);
          if (n) tabs.observe(n, { attributes: true, attributeFilter: ["hidden"] });
        }
        if (scIn) scIn.addEventListener("input", updScr);
        if (sx)
          new MutationObserver(() => {
            const v = scIn ? scIn.value : "";
            if (v === lastSc) return;
            lastSc = v;
            updScr();
            if (wantToast) {
              wantToast = false;
              toast("New scramble");
            }
            if (PT.auto && !running && (done || el)) reset();
          }).observe(sx, { childList: true, characterData: true, subtree: true });

        /* ---------- accessible names for the copy icons ---------- */
        const nameCopyIcons = () =>
          document.querySelectorAll("button[data-cp]:not([aria-label])").forEach((b) => {
            const h = b.closest("h3"),
              c = b.closest("details.col"),
              n =
                h && h.firstChild
                  ? h.firstChild.textContent.trim()
                  : c && c.dataset.id
                    ? c.dataset.id
                    : b.textContent.replace(/copy/i, "").trim(),
              l = "Copy" + (n ? " " + n.toLowerCase() : "");
            b.setAttribute("aria-label", l);
            b.title = l;
          });
        new MutationObserver(nameCopyIcons).observe(document.body, { childList: true, subtree: true });
        nameCopyIcons();

        document.addEventListener("click", (e) => {
          const r = e.target.closest(".rl>div.hasalt");
          if (!r) return;
          const a = r.querySelector(":scope>.alts");
          a.hidden = !a.hidden;
          r.classList.toggle("open", !a.hidden);
          r.setAttribute("aria-expanded", String(!a.hidden));
        });
        document.addEventListener("keydown", (e) => {
          if ((e.key == "Enter" || e.key == " ") && e.target.classList && e.target.classList.contains("hasalt")) {
            e.preventDefault();
            e.target.click();
          }
        });
        syncUI();
        sync();
        render();
        setHint();
      })();
}
