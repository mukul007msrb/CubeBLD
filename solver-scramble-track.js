/* Live Smart-Cube Scramble Verification Tracker for BLD Solver */
export function createScrambleTracker({ isGuidedActive }) {
  let connected = false;
  let targetMoves = [];
  let doneIdx = 0;
  let wrongStack = [];
  let lastScr = "";

  const invMove = (m) => (m.endsWith("2") ? m : m.endsWith("'") ? m[0] : m + "'");
  const parseMoves = (str) => {
    const out = [];
    const toks = String(str || "").trim().split(/\s+/).filter(Boolean);
    for (const t of toks) {
      if (/^[URFDLB][2']?$/.test(t)) out.push(t);
    }
    return out;
  };
  const simplifyStack = (arr) => {
    const st = [];
    for (const m of arr) {
      const f = m[0], q = m.endsWith("2") ? 2 : m.endsWith("'") ? 3 : 1;
      if (st.length && st[st.length - 1][0] === f) {
        const pq = st[st.length - 1].endsWith("2") ? 2 : st[st.length - 1].endsWith("'") ? 3 : 1;
        const nq = (pq + q) % 4;
        st.pop();
        if (nq === 1) st.push(f);
        else if (nq === 2) st.push(f + "2");
        else if (nq === 3) st.push(f + "'");
      } else {
        st.push(m);
      }
    }
    return st;
  };

  function render() {
    const box = document.getElementById("scScrTrack");
    if (!box) return;
    if (!connected || !targetMoves.length) { box.hidden = true; return; }
    box.hidden = false;
    const isDone = doneIdx >= targetMoves.length && !wrongStack.length;
    const isErr = wrongStack.length > 0;
    const hdCls = isDone ? " ok" : isErr ? " err" : "";
    const statusTxt = isDone
      ? "✓ Scrambled — ready for Guided Practice"
      : isErr
        ? `Wrong turn — Undo: ${wrongStack.slice().reverse().map(invMove).join(" ")}`
        : `Scramble progress: ${doneIdx} / ${targetMoves.length}`;
    const mvHtml = targetMoves.map((m, i) => {
      if (i < doneIdx) return `<span class="st-dn">${m}</span>`;
      if (i === doneIdx) return `<span class="${isErr ? "st-fix" : "st-nx"}">${m}</span>`;
      return `<span class="st-rm">${m}</span>`;
    }).join("");
    box.innerHTML =
      `<div class="sc-st-hd${hdCls}"><strong>${statusTxt}</strong><span>${isDone ? "100%" : Math.round((doneIdx / targetMoves.length) * 100) + "%"}</span></div>` +
      `<div class="sc-st-mvs">${mvHtml}</div>`;
  }

  function reset(scrStr) {
    const s = String(scrStr != null ? scrStr : (document.getElementById("sc") ? document.getElementById("sc").value : "")).trim();
    lastScr = s;
    targetMoves = parseMoves(s);
    doneIdx = 0;
    wrongStack = [];
    render();
  }

  function onMove(ev) {
    if (!connected || !targetMoves.length) return;
    if (typeof isGuidedActive === "function" && isGuidedActive()) return;
    const curVal = document.getElementById("sc") ? document.getElementById("sc").value.trim() : "";
    if (curVal !== lastScr) reset(curVal);
    const mv = typeof ev === "string" ? ev : (ev && ev.move);
    if (!mv || !/^[URFDLB][2']?$/.test(mv)) return;
    if (wrongStack.length) {
      wrongStack = simplifyStack([...wrongStack, mv]);
      render();
      return;
    }
    if (doneIdx >= targetMoves.length) {
      wrongStack = simplifyStack([mv]);
      render();
      return;
    }
    const want = targetMoves[doneIdx];
    if (mv === want) {
      doneIdx++;
    } else if (want.endsWith("2") && mv[0] === want[0] && !mv.endsWith("2")) {
      targetMoves[doneIdx] = mv;
    } else {
      wrongStack = simplifyStack([mv]);
    }
    render();
  }

  function onStatus(st) {
    connected = !!(st && st.connected);
    const curVal = document.getElementById("sc") ? document.getElementById("sc").value.trim() : "";
    if (curVal !== lastScr) reset(curVal);
    else render();
  }

  return { reset, onMove, onStatus, render };
}
