import { TN } from "./scramble.js?v=80";
import { BLDFilter } from "./bld-filter.js?v=80";

const K = { all: "all", e: "edges", c: "corners" };
let curFlt = 0;

self.onmessage = (e) => {
  const d = e.data;
  if (typeof d === "string") {
    postMessage(["plain", d, TN.fmt(TN.generate(undefined, undefined, K[d]).moves)]);
    return;
  }
  if (d && d.cmd === "cancel") {
    curFlt = 0;
    return;
  }
  if (d && d.cmd === "filter") {
    const id = d.id;
    curFlt = id;
    const kind = K[d.type] || "all";
    const maxT = d.maxTries || 12000;
    const maxMs = d.timeoutMs || 8000;
    const t0 = Date.now();
    let tries = 0;
    const step = () => {
      if (curFlt !== id) return;
      for (let i = 0; i < 120; i++) {
        tries++;
        const fl = TN.randomFacelets(kind);
        const info = BLDFilter.analyze(fl, d.cfg);
        if (BLDFilter.matches(info, d.flt, d.type)) {
          const s = TN.solveFacelets(fl);
          if (s && s.moves) {
            curFlt = 0;
            postMessage(["flt-ok", id, TN.fmt(s.moves), tries]);
            return;
          }
        }
        if (tries >= maxT || Date.now() - t0 >= maxMs) {
          curFlt = 0;
          postMessage(["flt-err", id, "No matching scramble found in " + tries + " tries."]);
          return;
        }
      }
      postMessage(["flt-prog", id, tries]);
      setTimeout(step, 0);
    };
    step();
  }
};
