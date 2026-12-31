import { Store } from "./storage.js?v=80";
import { TN } from "./scramble.js?v=80";
import { BLDFilter } from "./bld-filter.js?v=80";
import { createLetterPairs } from "./solver-pairs.js?v=80";
import { initStopwatch } from "./solver-stopwatch.js?v=80";
import { createScrambleTracker } from "./solver-scramble-track.js?v=80";
import { createGuidedPractice } from "./solver-guided.js?v=80";
import { createSolver3D } from "./solver-3d.js?v=80";
import { createTrainer } from "./solver-trainer.js?v=80";

export function initSolver(root = document.getElementById("appSolver") || document) {
  let SolverAPI = null;

const SolverScrambleTracker = createScrambleTracker({ isGuidedActive: () => !!(globalThis.GuidedPractice && globalThis.GuidedPractice.getState && globalThis.GuidedPractice.getState().active) });


try { if (window.top !== window.self) document.documentElement.classList.add("in-shell"); } catch { document.documentElement.classList.add("in-shell"); }

      const V = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] },
        S = [],
        IX = {},
        K = (p, n) => p + "|" + n,
        all = [-1, 0, 1];
      for (const x of all)
        for (const y of all)
          for (const z of all)
            for (const n of Object.values(V))
              if (x * n[0] + y * n[1] + z * n[2] == 1) {
                IX[K([x, y, z], n)] = S.length;
                S.push([[x, y, z], n]);
              }
      const rot = ([x, y, z], a) => (a == 0 ? [x, z, -y] : a == 1 ? [-z, y, x] : [y, -x, z]);
      const B = {
          R: [0, [1], 1],
          L: [0, [-1], -1],
          M: [0, [0], -1],
          x: [0, all, 1],
          r: [0, [0, 1], 1],
          l: [0, [-1, 0], -1],
          U: [1, [1], 1],
          D: [1, [-1], -1],
          E: [1, [0], -1],
          y: [1, all, 1],
          u: [1, [0, 1], 1],
          d: [1, [-1, 0], -1],
          F: [2, [1], 1],
          B: [2, [-1], -1],
          S: [2, [0], 1],
          z: [2, all, 1],
          f: [2, [0, 1], 1],
          b: [2, [-1, 0], -1],
        },
        MC = {};
      const mv = (c, n) => {
        const k = c + n;
        if (!MC[k]) {
          const [a, l, d] = B[c];
          MC[k] = S.map(([p, q]) => {
            if (l.includes(p[a]))
              for (let i = 0; i < (((d * n) % 4) + 4) % 4; i++) {
                p = rot(p, a);
                q = rot(q, a);
              }
            return IX[K(p, q)];
          });
        }
        return MC[k];
      };
      function toks(s) {
        const o = [],
          st = [];
        for (const m of String(s || "").replace(/’/g, "'").matchAll(/\(|\)\s*(?:[x×*]\s*(\d+))?|([RLUDFBMESxyzrludfb])(?!\s*[3-9])(w?)\s?(2?)('?)/g)) {
          if (m[0] == "(") st.push(o.length);
          else if (m[0][0] == ")") {
            if (!st.length) continue;
            const p = o.splice(st.pop());
            for (let i = 0; i < (+m[1] || 1); i++) o.push(...p);
          } else o.push([m[3] ? m[2].toLowerCase() : m[2], (m[4] ? 2 : 1) * (m[5] ? -1 : 1)]);
        }
        return o;
      }
      const fmt = (t) => t.map(([c, n]) => c + (Math.abs(n) == 2 ? "2" : n < 0 ? "'" : "")).join(" "),
        inv = (a) =>
          fmt(
            toks(a)
              .reverse()
              .map(([c, n]) => [c, -n]),
          ),
        len = (a) => toks(a).filter((t) => !"xyz".includes(t[0])).length,
        expandRepeats = (s) => {
          let out = String(s || ""), guard = 0;
          while (/\(([^()]+)\)\s*x\s*(\d+)/i.test(out) && guard++ < 10) {
            out = out.replace(/\(([^()]+)\)\s*x\s*(\d+)/gi, (_, inner, n) => {
              const k = Math.max(1, Math.min(20, +n || 1));
              return Array(k).fill(inner.trim().replace(/\s+/g, " ")).join(" ");
            });
          }
          return out.replace(/[ \t]{2,}/g, " ");
        };
      const app = (c, p) => {
          const r = [];
          for (let i = 0; i < 54; i++) r[p[i]] = c[i];
          return r;
        },
        run = (a, c) => toks(a).reduce((s, [m, n]) => app(s, mv(m, n)), c),
        ID = S.map((_, i) => i),
        perm = (c) => {
          const p = [];
          c.forEach((o, i) => (p[o] = i));
          return p;
        };
      const vec = (n) => [0, 1, 2].map((k) => [...n].reduce((a, f) => a + V[f][k], 0)),
        at = (n) => IX[K(vec(n), V[n[0]])],
        pc = (i) => "" + S[i][0];
      const COLN = { U: "White", D: "Yellow", F: "Green", B: "Blue", R: "Red", L: "Orange" },
        OPF = { U: "D", D: "U", F: "B", B: "F", R: "L", L: "R" },
        fnOf = (i) => Object.keys(V).find((k) => V[k] + "" == S[i][1] + "");
      const ROT = (() => {
        const seen = {},
          o = [];
        let q = [""];
        while (q.length) {
          const n = [];
          for (const r of q) {
            const s = run(r, ID),
              k = "" + s;
            if (seen[k]) continue;
            seen[k] = 1;
            o.push([r, s]);
            for (const m of ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"]) n.push((r + " " + m).trim());
          }
          q = n;
        }
        return o;
      })();
      const CTR = ["U", "D", "F", "B", "R", "L"].map((f) => at(f)),
        cKey = (st) => CTR.map((q) => st[q]).join();
      function frame(c0, v) {
        const [t, f] = (v || "U:F").split(":"),
          r = ROT.find(([rr]) => {
            const x = run(rr, c0);
            return fnOf(x[at("U")]) == t && fnOf(x[at("F")]) == f;
          });
        if (!r) throw Error("Could not work out the cube orientation after the scramble.");
        const col = run(r[0], c0),
          k = cKey(col),
          h = ROT.find(([, x]) => cKey(x) == k);
        if (!h) throw Error("The scramble moved the centres in an unsupported way.");
        const bk = perm(h[1]);
        return [col, col.map((x) => bk[x])];
      }
      const rotFor = (v) => {
          const [t, f] = (v || "U:F").split(":"),
            r = ROT.find(([, s]) => fnOf(s[at("U")]) == t && fnOf(s[at("F")]) == f);
          return r ? r[0] : "";
        },
        olab = (v) => {
          const [t, f] = (v || "U:F").split(":");
          return COLN[t] + " top, " + COLN[f] + " front";
        },
        odesc = (v) => {
          const s = run(rotFor(v), ID);
          return [
            ["Top", "U"],
            ["Front", "F"],
            ["Right", "R"],
            ["Back", "B"],
            ["Left", "L"],
            ["Bottom", "D"],
          ]
            .map(([n, f]) => n + " " + COLN[fnOf(s[at(f)])])
            .join(" · ");
        };
      function cw(n) {
        if (n.length < 3) return n;
        const [a, b, c] = [...n].map((f) => V[f]);
        return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) > 0
          ? n
          : n[0] + n[2] + n[1];
      }
      function sw(a, b) {
        a = cw(a);
        b = cw(b);
        const p = ID.slice();
        for (let k = 0; k < a.length; k++) {
          const i = at(a[k] + a.replace(a[k], "")),
            j = at(b[k] + b.replace(b[k], ""));
          p[i] = j;
          p[j] = i;
        }
        return p;
      }
      const mp = (s) => Object.fromEntries(s.split(" ").map((n, i) => ["ABCDEFGHIJKLMNOPQRSTUVWX"[i], n]));

      const E = mp("UB UR UF UL LU LF LD LB FU FR FD FL RU RB RD RF BU BL BD BR DF DR DB DL"),
        Q = mp("UBL UBR UFR UFL LUB LFU LDF LBD FUL FRU FDR FLD RUF RBU RDB RFD BUR BLU BDL BRD DFL DFR DBR DBL");
      const OPP = { C: "W", W: "C", I: "S", S: "I" },
        Yb = "R U' R' U' R U R' F' R U R' U' R' F R";
      const EDF =
        "A||M2;B|R U R' U'|M2;C||(U2 M') x2;D|L' U' L U|M2;E|x' U L' U'|M2;F|x' U L2 U'|M2;G|x' U L U'|M2;H|x' L' U L U'|M2;I||U' (R' F' R) S (R' F R) S' U (M2);J|U R U'|M2;L|U' L' U|M2;M|x' U' R U|M2;N|x' R U' R' U|M2;O|x' U' R' U|M2;P|x' U' R2 U|M2;Q||(U M') x3 (U M) (U M') x4;R|U' L U|M2;S||(M2) U' S (R' F' R) S' (R' F R) U;T|U R' U'|M2;V|U R2 U'|M2;W||(M U2) x2;X|U' L2 U|M2;PAR||D' L2 D M2 D' L2 D;PAR||(D' r2 U) M2 (U' r2 D)";
      const CDF =
        "B|R D';C|;D|F R';F|F2;G|D2 R;H|D2;I|F' D;J|F2 D;K|D R;L|D;M|R';N|R2;O|R;P|;Q|R' F;S|D' R;T|D';U|F';V|F' R';W|D2 F';X|D F'";
      /* OP edges: buffer UR; setup per target and swap perm (T: UR-UL, A: Ja UR-UB, B: Jb UR-UF) */
      const OPS = {
          A: { A: "", B: "M2 D2 M2", T: "M2 D' L2" },
          C: { B: "", T: "M2 D L2", A: "M D2 M" },
          D: { T: "", A: "L2 D M2", B: "L2 D' M2" },
          E: { B: "L2 D M'", A: "L2 D' M", T: "L U' F U" },
          F: { B: "L D M'", A: "L D' M", T: "U' F U" },
          G: { B: "D M'", A: "D' M", T: "D M D L2" },
          H: { A: "L' D' M", B: "L' D M'", T: "U B' U'" },
          I: { A: "M'", B: "M D2 M2", T: "M D' L2" },
          J: { T: "U2 R U2", A: "F' M' F", B: "F M F' M2" },
          K: { B: "M'", A: "D2 M", T: "M D L2" },
          L: { T: "L'", A: "L D M2", B: "L D' M2" },
          N: { T: "U B U'", B: "B' M2 B", A: "B M B' M'" },
          O: { A: "D M", B: "D' M'", T: "D M' D' L2" },
          P: { T: "U' F' U", A: "F M2 F'", B: "F' M2 F M2" },
          Q: { B: "M", A: "M2 D2 M", T: "M' D L2" },
          R: { T: "L", A: "L' D M2", B: "L' D' M2" },
          S: { A: "M", B: "D2 M'", T: "M' D' L2" },
          T: { T: "U2 R' U2", B: "B M B'", A: "B' M2 B M'" },
          U: { A: "M2", B: "D2 M2", T: "D' L2" },
          V: { B: "D M2", T: "D2 L2", A: "D' M2" },
          W: { B: "M2", T: "D L2", A: "D2 M2" },
          X: { T: "L2", A: "D M2", B: "D' M2" },
        },
        OPD = {
          A: "A",
          C: "B",
          D: "T",
          E: "B",
          F: "T",
          G: "B",
          H: "T",
          I: "A",
          J: "T",
          K: "B",
          L: "T",
          N: "T",
          O: "B",
          P: "T",
          Q: "B",
          R: "T",
          S: "B",
          T: "T",
          U: "T",
          V: "T",
          W: "B",
          X: "T",
        },
        OPM = { T: "R U R' U' R' F R2 U' R' U' R U R' F'", A: "R' U2 R U R' U2 L U' R U L'", B: "R U R' F' R U R' U' R' F R2 U' R' U'" },
        OPN = { T: "T", A: "Ja", B: "Jb" };
      const isEOP = () => ST.em == "op",
        isEOZ = () => ST.em == "oz",
        isCOZ = () => ST.cm == "oz",
        kOZ = (k) => (k == "e" ? isEOZ() : isCOZ()),
        opp = (t) => ST.em == "m2" && OPP[t];
      const opK = (t) => {
          const p = (ST.opp || {})[t];
          return p && p in OPS[t] ? p : OPD[t];
        },
        opE = (t) => OPS[t] && { t, s: OPS[t][opK(t)], m: OPM[opK(t)], b: "B" },
        opPar = { t: "PAR", s: "", m: "R U R' F' R U2 R' U2 R' F R U R U2 R' U'", b: "B" };
      /* Orozco: every target is a 3-cycle commutator, buffer -> target -> helper (edges UF/helper BU, corners UFR/helper UBR). Odd slot: table alg. Even slot: its inverse. Helper letter = no alg (skip) but it still counts as a slot. Each table alg is checked by verify(). Entry format: letter|setup|main */
      const OZE =
          "A||M' U M' U M' U M' U2 M' U M' U M' U M';B||M R' U' R U M' U' R' U R;D||M L U L' U' M' U L U' L';E||L' U' L U M' U' L' U L M;F||U' L' U M' U' L U M;G||U' L2 U M' U' L2 U M;H||U' L U M' U' L' U M;J||M U' R U M' U' R' U;K|D|U R2 U' M' U R2 U' M;L||M U L' U' M' U L U';M||R U R' U' M' U R U' R' M;N||U R' U' M' U R U' M;O||U R2 U' M' U R2 U' M;P||U R U' M' U R' U' M;Q||;R||M U L U' M' U L' U';S|D'|U R2 U' M' U R2 U' M;T||M U' R' U M' U' R U;U|D|M U' R2 U M' U' R2 U;V||M U' R2 U M' U' R2 U;W|D'|M U' R2 U M' U' R2 U;X||M U L2 U' M' U L2 U'",
        OZC =
          "A||l' U R' D2 R U' R' D2 R2 x';B||;D||U' l' U R' D2 R U' R' D2 R2 x' U;E||R2 D R' U R D' R' U' R';F||R' U' R' D' R U R' D R2;G||U R' D R U' R' D' R;H||R D' R' U' R D R' U;I||R2 D R' U2 R D' R' U2 R';K||U D' R' D R U' R' D' R D;L||R D2 R' U' R D2 R' U;N||U R' D R D' R' D R U' R' D' R D R' D' R;O||R D R' U' R D' R' U;P||U R' D' R U' R' D R;Q||R' D R D' R' D R U R' D' R D R' D' R U';R||R' U2 R' D' R U2 R' D R2;S||U R' D2 R U' R' D2 R;T||D R D' R' U' R D R' D' U;U|x'|R U R' D2 R U' R' D2;V|D' x'|R U R' D2 R U' R' D2;W|D x|D2 R' U' R D2 R' U R;X|x|D2 R' U' R D2 R' U R",
        OZP = "R U2 R' U2 R' F R U R U2 R' U' R U R' F'";
      const ozT = Object.fromEntries(
          [
            ["e", OZE],
            ["c", OZC],
          ].map(([k, s]) => [
            k,
            Object.fromEntries(
              s.split(";").map((x) => {
                const [t, a, m] = x.split("|");
                return [t, { t, s: a, m, b: "C", ...(m ? {} : { sk: 1 }) }];
              }),
            ),
          ]),
        ),
        ozPar = { t: "PAR", s: "", m: OZP, b: "C" };
/* Alternative Orozco algs (from the ottozing spreadsheet, written out in full, each checked on the cube model to do the same three-cycle as the main alg).
         They are shown in the Algorithms list when you tap a letter's row. The main algs above are not changed. */
      const OZALT = {
        e: {
        A: ["M' U' M' U' M' U' M' U2 M' U' M' U' M' U' M'"],
        B: ["r' U' R U M' U' R' U R"],
        D: ["U2 r U R' U' M U R U' R' U2", "l U L' U' M' U L U' L'"],
        E: ["L' U' L U M' U' r' F R"],
        K: ["U' S R' F' R S' R' F R U"],
        S: ["U' S R B R' S' R B' R' U"],
        U: ["U R' F' R S R' F R S' U'", "y' U M U' R2 U M' U' R2 y"],
        W: ["U R B R' S R B' R' S' U'"],
      },
        c: {
        A: ["x R' U R' D2 R U' R' D2 R2 x'"],
        D: ["U' x R' U R' D2 R U' R' D2 R2 x' U", "l D U R' D' R U' R' D R D' l'"],
        L: ["U D R' D' R U' R' D R D'"],
        N: ["R U2 R' U' R U' R' L' U2 L U L' U L"],
        O: ["R' U R' D' R U' R' D R2"],
        Q: ["L' U' L U' L' U2 L R U R' U R U2 R'", "U R' D' R D R' D' R U' R' D R D' R' D R"],
        S: ["D' R D R' U' R D' R' U D"],
        T: ["U D' R' D' R U' R' D R D", "y R' D' R U' R' D R U y'"],
        U: ["l U R' D2 R U' R' D2 x"],
        V: ["R2 D R2 U' R2 U R2 D' R2 U' R2 U", "U R' D R U' R D' R' U' R D R' U R' D' R"],
        W: ["U R2 U' R2 D' R2 U R2 U' R2 D R2", "R D' R' U R' D R U' R' D' R U' R D R' U"],
      },
      };
      const ozE = (k, t) => (t == "PAR" ? ozPar : ozT[k][t] || null);
      /* 2nd letter of a pair uses the inverse of the table alg (the edge flip A is its own inverse, so it is used as is) */
      const ozA = (e, k, i) => (kOZ(k) && i % 2 && !(k == "e" && e.t == "A") ? [e.s.trim(), inv(e.m), inv(e.s)] : alg(e));
      /* Parity. Which alg, and where it goes, depends on the edge method + corner method pair.
   m2/op edges + OP corners: alg between edges and corners.  Orozco edges + Orozco corners: ozPar at the end.
   Orozco edges + OP corners: edge three-cycle at the end.  M2 edges + Orozco corners: alg at the end.
   OP edges + Orozco corners: none (the corners are memorised after the edges' UFR/UBR swap). */
      const parKey = (m) => {
          m = m || ST.meth;
          if (m == "e") return ST.em;
          if (m == "c") return isCOZ() ? "oz" : null;
          const e = ST.em,
            c = ST.cm;
          return e == "oz" ? (c == "oz" ? "oz" : "zo") : c == "oz" ? (e == "m2" ? "mz" : null) : e;
        },
        parLast = () => {
          const q = parKey();
          return q == "oz" || q == "zo" || q == "mz";
        },
        parAlg = (q) => {
          q = q || parKey();
          return q == "m2" ? pa() : q == "op" ? opPar : q == "oz" ? ozPar : q == "zo" ? PZO : q == "mz" ? PMZ() : null;
        },
        parTbl = () => {
          const q = parKey("both");
          return q == "m2" ? DB.e.filter((x) => x.t == "PAR" && x.b == ST.eb) : q ? [parAlg(q)] : [];
        },
        needPar = (uE, uC, eOdd, cLen) => (uE && uC ? !!(eOdd && parKey("both")) : uE ? !!eOdd : !!(isCOZ() && cLen % 2)),
        ordR = (R) => (parLast() ? [...R.ex, ...R.c, ...(R.par ? [R.par] : [])] : [...R.ex, ...(R.par ? [R.par] : []), ...R.c]),
        PZO = { t: "PAR", s: "", m: "M' L' U' L U M U' L' U L", b: "C" },
        /* M2 edges + Orozco corners: the parity perm. p is the edge that is swapped with UR in the memo (and by the perm). */
        MZP = {
          jb: { n: "Jb-perm", p: "UF", m: OPM.B },
          ja: { n: "Ja-perm", p: "UB", m: OPM.A },
          t: { n: "T-perm", p: "UL", m: OPM.T },
          /* no swapped memo: memorize both normally, then an M2 parity alg + T-perm after the corners (23 moves) */
          nm: { n: "No swapped memo", p: null, none: 1, m: "U2 M' U2 M' U' M2 U2 M2 U' " + OPM.T },
        },
        mzI = () => MZP[ST.mzp] || MZP.jb,
        PMZ = () => ({ t: "PAR", s: "", m: mzI().m, b: "U" }),
        /* M2 edges + Orozco corners with odd parity: the edges are memorized as if UB and UR were swapped and the corners as if UFR and UBR were swapped.
           Both memos then have an even length, and what is left at the end is that edge swap + corner swap = a Jb-, Ja- or T-perm (the user's choice). */
        mzOn = () => ST.meth == "both" && ST.em == "m2" && isCOZ() && !mzI().none,
        /* swap the identities of two slots (not the pieces sitting in them), so the leftover at the end is always those two slots swapped */
        relab = (c, p) => c.map((v) => p[v]);
      const tbl = (k) => (kOZ(k) ? Object.values(ozT[k]) : k == "e" && isEOP() ? Object.keys(OPS).map(opE) : DB[k]);
      /* M2 alternate algs for the M-slice targets. Each is checked by verify(), so a wrong one can never be used. */
      const M2X = {
        I: [{ s: "", m: "D M' U R2 U' M U R2 U' D' M2" }],
        Q: [
          { s: "U B' R U' B", m: "M2" },
          { s: "B' U R' B U'", m: "M2" },
          { s: "F' D R' F D'", m: "M2" },
          { s: "U R' U' l U' R U", m: "M2" },
          { s: "", m: "(U' M') x3 (U' M) (U' M') x4" },
        ],
        S: [
          { s: "", m: "M2 D U R2 U' M' U R2 U' M D'" },
          { s: "", m: "M2 B' U' R' U M' U' R U M B" },
          { s: "", m: "D2 F2 U M' U' F2 D2 U' M' U" },
          { s: "", m: "M2 D R' U R' U' M' U R U' M R D'" },
        ],
      };
      const dflt = () => ({
        e: EDF.split(";").map((x) => {
          const [t, s, m] = x.split("|");
          return { t, s, m, b: "U" };
        }),
        c: CDF.split(";").map((x) => {
          const [t, s] = x.split("|");
          return t == "C" ? { t, s: "", m: "F " + Yb + " F'", b: "A" } : { t, s, m: Yb, b: "A" };
        }),
      });
      const load = (k) => {
          try {
            return JSON.parse(Store.get(k));
          } catch {
            return null;
          }
        },
        keep = (k, v) => {
          try {
            Store.set(k, JSON.stringify(v));
          } catch {}
        };

      let ST = {
          st: "all",
          meth: "both",
          eb: "U",
          cb: "A",
          sch: "",
          sco: "U:F",
          sol: "B:R",
          grp: "pair",
          swl: "y",
          th: "dark",
          d3: 0,
          d2: 1,
          x3: 1,
          lt: 0,
          mm: 1,
          ex: 1,
          sl: "25",
          mem: "both",
          fs: 17,
          cr: "first",
          ys: 1,
          es: 1,
          cx: 0,
          par: 0,
          pskip: 0,
          m2x: {},
          advx: {},
          adv: 0,
          sm: "m2",
          opp: {},
          flt: BLDFilter.defaultFilter(),
          ...((x) => {
            /* drop saved values of the wrong shape, so the defaults above apply */
            const o = x && typeof x === "object" ? { ...x } : {};
            for (const k of ["sco", "sol"]) if (!/^([UD]:[FBRL]|[FB]:[UDRL]|[RL]:[UDFB])$/.test(o[k])) delete o[k];
            if (typeof o.sch !== "string") delete o.sch;
            for (const k of ["m2x", "advx", "opp"]) if (!o[k] || typeof o[k] !== "object") delete o[k];
            return o;
          })(load("bld-st")),
        },
        DB = dflt();
      if (!["m2", "op", "oz"].includes(ST.em)) ST.em = ST.sm == "op" ? "op" : ST.sm == "oz" ? "oz" : "m2";
      if (!["op", "oz"].includes(ST.cm)) ST.cm = ST.sm == "oz" ? "oz" : "op";
      if (!["jb", "ja", "t", "nm"].includes(ST.mzp)) ST.mzp = "jb";
      ST.flt = BLDFilter.sanitizeFilter(ST.flt);
      const dp = (l) => (ST.sch && ST.sch.length == 24 && /^[A-X]$/.test(l) ? ST.sch[l.charCodeAt(0) - 65] : l),
        esc = (s) => String(s).replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
      const pa = () => {
          const a = DB.e.filter((x) => x.t == "PAR" && x.b == ST.eb);
          return a[Math.max(0, Math.min(+ST.par, a.length - 1))];
        },
        ent0 = (k, t) =>
          t == "PAR"
            ? parAlg()
            : kOZ(k)
              ? ozE(k, t)
              : k == "e" && isEOP()
                ? opE(t)
                : [...DB[k]].reverse().find((x) => x.t == t && x.b == (k == "e" ? ST.eb : ST.cb)),
        alg = (e) => [e.s.trim(), e.m.trim(), inv(e.s)];
      const m2s = (t) => {
          const a = M2X[t],
            i = +((ST.m2x || {})[t] || 0);
          return a && ST.em == "m2" && ST.eb == "U" && i > 0 && a[i - 1] ? { t, s: a[i - 1].s, m: a[i - 1].m, b: "U" } : null;
        },
        ent = (k, t) => (k == "e" ? m2s(t) || ent0(k, t) : ent0(k, t));
      function verify(k, e) {
        if (e.t == "PAR") return e === ozPar ? "" + run(alg(e).join(" "), ID) == "" + app(app(ID, sw(E.C, E.Q)), sw(Q.C, Q.B)) : null;
        if (kOZ(k)) {
          const M = k == "e" ? E : Q;
          const bf = k == "e" ? ST.eb : ST.cb,
            H = k == "e" ? "Q" : "B";
          if (!M[e.t] || e.t == bf) return false;
          return "" + run(alg(e).join(" "), ID) == "" + app(app(ID, sw(M[bf], M[e.t])), sw(M[bf], M[H]));
        }
        if (k == "e" && isEOP()) return "" + run(alg(e).join(" "), ID) == "" + app(app(ID, sw(E.B, E[e.t])), sw("UFR", "UBR"));
        try {
          const m = k == "e" ? E : Q,
            bf = k == "e" ? ST.eb : ST.cb;
          if (!m[e.t] || e.t == bf) return false;
          if (/[^RLUDFBMESxyzrludfbw2'’()\s\d]/.test(e.s + e.m)) return false;
          const a = run(alg(e).join(" "), ID),
            t = app(ID, sw(m[bf], m[e.t]));
          let x;
          if (k == "e") {
            const c1 = app(ID, sw("DF", "UB")),
              pm = perm(run("M2", ID));
            x = app(
              t,
              ID.map((_, i) => pm[c1[i]]),
            );
          } else x = app(t, sw("UB", "UL"));
          return "" + a == "" + x;
        } catch {
          return false;
        }
      }
      const cost = (m, l) => {
        const e = ent(m == E ? "e" : "c", l);
        return e ? len(alg(e).join(" ")) : 99;
      };
      /* Advanced M2 pairs: one combined alg for a pair of memo letters (1-2, 3-4, ...). Keyed by the displayed memo letters. Every combined alg is checked against std(1st)+std(OPP(2nd)) and falls back to the two standard algs if it differs. */
      const ADVT = Object.fromEntries(
          `A C|M' U2 M U2;A I|U S' r U r' S r U' r' U';A W|u2 M u2 M;A S|U r' U R U' M U R' U' r M' U';Q C|U' r U r' S' r U' r' S U;Q I|U' M (U' M U2 M' U') M' U;Q W|(U' M U M') U2 (M' U' M U');Q S|M U' M' (U' M' U2 M U') M U M';C A|U2 M' U2 M;C Q|U' S' r U r' S r U' r' U;C W|M u2 M u2;C S|D' R F R' S' R F' R' S D;I A|U r U r' S' r U' r' S U';I Q|U M (U' M U2 M' U') M' U';I W|(U' M U' M') U2 (M' U M U');I S|D S' R F R' S R F' R' D';W A|M' u2 M' u2;W Q|(U' M' U' M) U2 (M U M' U');W C|u2 M' u2 M';W I|(U' M' U M) U2 (M U' M' U');S A|U M2 R' U R U' M' U R' U' r U';S Q|M U M' (U' M' U2 M U') M U' M';S C|D' S' R F R' S R F' R' D;S I|D R F R' S' R F' R' S D';B C|U R2 f2 R2 U R2 f2 R2;B D|U' M' U2 M U';B E|S' L F L' S L F' L';B J|U' M2 U R U' M2 U R';B L|L' U' M' U2 M U' L;B R|L U' M' U2 M U' L';B T|U' M2 U R' U' M2 U R;B V|U' M2 U R2 U' M2 U R2;B W|u M u2 M u;B X|L2 U' M' U2 M U' L2;C B|R2 f2 R2 U' R2 f2 R2 U';C D|R2 f2 R2 U R2 f2 R2 U;D B|U M' U2 M U;D C|U' R2 f2 R2 U' R2 f2 R2;D J|R U M' U2 M U R';D L|U M2 U' L' U M2 U' L;D M|S R' F' R S' R' F R;D R|U M2 U' L U M2 U' L';D T|R' U M' U2 M U R;D V|R2 U M' U2 M U R2;D W|u' M u2 M u';D X|U M2 U' L2 U M2 U' L2;E B|L F L' S' L F' L' S;E F|U' M' U L' U' M U L;E G|U' M' U L2 U' M U L2;E H|U' M' U L U' M U L';F E|L' U' M' U L U' M U;F G|L' U' M' U L' U' M U L2;F H|L' U' M' U L2 U' M U L';G E|L2 U' M' U L2 U' M U;G F|L2 U' M' U L U' M U L;G H|L2 U' M' U L' U' M U L';H E|L U' M' U L' U' M U;H F|L U' M' U L2 U' M U L;H G|L U' M' U L U' M U L2;J B|R U' M2 U R' U' M2 U;J D|R U' M' U2 M U' R';J T|R U' M2 U R2 U' M2 U R;J V|R U' M2 U R U' M2 U R2;J W|R u M u2 M u R';L B|L' U M' U2 M U L;L D|L' U M2 U' L U M2 U';L R|L' U M2 U' L2 U M2 U' L';L W|L' u' M u2 M u' L;L X|L' U M2 U' L' U M2 U' L2;M D|R' F' R S R' F R S';M N|U M' U' R' U M U' R;M O|U M' U' R2 U M U' R2;M P|U M' U' R U M U' R';N M|R' U M' U' R U M U';N O|R' U M' U' R' U M U' R2;N P|R' U M' U' R2 U M U' R';O M|R2 U M' U' R2 U M U';O N|R2 U M' U' R U M U' R;O P|R2 U M' U' R' U M U' R';P M|R U M' U' R' U M U';P N|R U M' U' R2 U M U' R;P O|R U M' U' R U M U' R2;R B|L U M' U2 M U L';R D|L U M2 U' L' U M2 U';R L|L U M2 U' L2 U M2 U' L;R W|L u' M u2 M u' L';R X|L U M2 U' L U M2 U' L2;T B|R' U' M2 U R U' M2 U;T D|R' U' M' U2 M U' R;T J|R' U' M2 U R2 U' M2 U R';T V|R' U' M2 U R' U' M2 U R2;T W|R' u M u2 M u R;V B|R2 U' M2 U R2 U' M2 U;V D|R2 U' M' U2 M U' R2;V J|R2 U' M2 U R' U' M2 U R';V T|R2 U' M2 U R U' M2 U R;V W|R2 u M u2 M u R2;W B|u' M' u2 M' u';W D|u M' u2 M' u;W J|R u' M' u2 M' u' R';W L|L' u M' u2 M' u L;W R|L u M' u2 M' u L';W T|R' u' M' u2 M' u' R;W V|R2 u' M' u2 M' u' R2;W X|L2 u M' u2 M' u L2;X B|L2 U M' U2 M U L2;X D|L2 U M2 U' L2 U M2 U';X L|L2 U M2 U' L U M2 U' L;X R|L2 U M2 U' L' U M2 U' L';X W|L2 u' M u2 M u' L2`
            .split(";")
            .map((x) => {
              const [k, v] = x.split("|");
              return [k.replace(" ", ""), v];
            }),
        ),
        ADVX = {
          AW: [{ lab: "u2 (default)", alg: "u2 M u2 M" }, { lab: "D2", alg: "D2 M' D2 M" }],
          CW: [{ lab: "u2 (default)", alg: "M u2 M u2" }, { lab: "D2", alg: "M D2 M' D2" }],
          WA: [{ lab: "u2 (default)", alg: "M' u2 M' u2" }, { lab: "D2", alg: "M' D2 M D2" }],
          WC: [{ lab: "u2 (default)", alg: "u2 M' u2 M'" }, { lab: "D2", alg: "D2 M D2 M'" }],
        },
        ADVO = new Set(Object.keys(ADVT).filter((k) => /^[ACQWIS]{2}$/.test(k))),
        ADVC = {},
        advOn = () => !!ST.adv && ST.em == "m2" && ST.eb == "U";
      function advAlg(a, c) {
        if (ST.eb != "U") return null;
        const k = a + c;
        if (ADVX[k]) {
          const i = +((ST.advx || {})[k] || 0);
          return (ADVX[k][i] || ADVX[k][0]).alg;
        }
        if (k in ADVC) return ADVC[k];
        let f = ADVT[k] || null;
        if (!f) {
          const o = "BDEFGHJLMNOPRTVX",
            ia = "IS".includes(a),
            ic = "IS".includes(c);
          if ((ia && o.includes(c)) || (ic && o.includes(a))) {
            const x = ia ? c : a,
              e = ent0("e", x);
            if (e && e.s.trim()) {
              const s = e.s.trim(),
                u = inv(s);
              f = ia ? (a == "I" ? `M2 ${s} M ${u} M` : `M2 ${s} M' ${u} M'`) : c == "I" ? `M' ${s} M' ${u} M2` : `M ${s} M ${u} M2`;
            }
          }
        }
        return (ADVC[k] = f);
      }
      function exRows(rs) {
        if (!advOn()) return rs;
        const o = [],
          j = (r) => r.a.join(" ").replace(/\s+/g, " ").trim();
        for (let i = 0; i < rs.length; i += 2) {
          const r = rs[i],
            q = rs[i + 1],
            f = q && advAlg(r.t, q.t);
          let ok = false;
          if (f) {
            const std = j(r) + " " + j(q);
            try {
              ok = "" + run(f, ID) == "" + run(std, ID);
            } catch {}
          }
          if (ok) o.push({ t: r.t, u: r.t, br: r.br, sw: false, a: ["", f, ""], pos: r.pos, pn: r.pn, i: r.i, cm: [r, q] });
          else {
            o.push(r);
            if (q) o.push(q);
          }
        }
        return o;
      }

      function memo(c, m, buf) {
        const b = at(m[buf]),
          ks = Object.keys(m),
          L = ks.filter((l) => pc(at(m[l])) != pc(b)),
          o = [];
        for (let g = 0; g < 60; g++) {
          const h = c[b];
          let t,
            br = 0;
          if (pc(h) != pc(b)) t = ks.find((l) => at(m[l]) == h);
          else {
            const u = L.filter((l) => c[at(m[l])] != at(m[l]));
            t =
              ST.cr == "last"
                ? u[u.length - 1]
                : ST.cr == "easy"
                  ? u
                      .map((l) => [l, cost(m, l)])
                      .sort((a, b) => a[1] - b[1])
                      .map((x) => x[0])[0]
                  : u[0];
            if (!t) return o;
            br = 1;
          }
          o.push([t, br]);
          c = app(c, sw(m[buf], m[t]));
        }
        throw Error("Memo did not terminate");
      }
      const pn = (n) => [...n].sort((a, b) => "UDFBLR".indexOf(a) - "UDFBLR".indexOf(b)).join(""),
        TK = /^[RLUDFBMESxyzrludfb]w?2?['’]?$/,
        badTok = (s) =>
          s
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .find((t) => !TK.test(t));
      function rows(k, mm) {
        const m = k == "e" ? E : Q,
          bf = k == "e" ? ST.eb : ST.cb;
        return mm.map(([t, br], i) => {
          const u = k == "e" && i % 2 && opp(t) ? OPP[t] : t,
            e = ent(k, u);
          if (!e)
            throw Error(
              "No " +
                (kOZ(k) ? "Orozco" : k == "e" && !isEOP() ? "M2" : "Old Pochmann") +
                " algorithm exists for target " +
                dp(u) +
                " with buffer " +
                dp(bf) +
                ". This buffer is unsupported.",
            );
          if (verify(k, e) === false)
            throw Error("The stored algorithm for target " + dp(u) + " failed verification for this buffer, so no solution was produced.");
          return {
            t,
            u,
            br,
            sw: u != t,
            a: ozA(e, k, i),
            pos: m[t],
            pn: pn(m[t]),
            i,
            iv: kOZ(k) && i % 2 && !e.sk && !(k == "e" && e.t == "A") ? 1 : 0,
            sk: e.sk ? 1 : 0,
          };
        });
      }
      function cancelJoins(rs) {
        for (let i = 0; i + 1 < rs.length; i++) {
          const A = rs[i].a,
            B = rs[i + 1].a,
            u = toks(A[2]),
            t = toks(B[0]);
          while (u.length && t.length && u[u.length - 1][0] == t[0][0]) {
            const q = (((u[u.length - 1][1] + t[0][1]) % 4) + 4) % 4,
              c = t[0][0];
            u.pop();
            t.shift();
            if (q) {
              u.push([c, q == 3 ? -1 : q]);
              break;
            }
          }
          A[2] = fmt(u);
          B[0] = fmt(t);
        }
      }
      const skipC = (c) => {
          const g = sw("UB", "UL");
          return c.map((v) => g[v]);
        },
        skipOn = (c) => !!ST.pskip && !isCOZ() && ST.meth == "both" && memo(c, E, ST.eb).length % 2 == 1;
      function solveAll(text, o, st, pk) {
        try {
          return solve1(text, o, st, pk);
        } catch (e) {
          if (ST.pskip) {
            const p = ST.pskip;
            ST.pskip = 0;
            try {
              const r = solve1(text, o, st, pk && { ...pk, skip: 0 });
              r.skipFailed = 1;
              return r;
            } finally {
              ST.pskip = p;
            }
          }
          throw e;
        }
      }
      function solve1(text, o, st, pk) {
        let c, col;
        if (st) c = st.slice();
        else {
          if (!text.trim()) throw Error("Enter a scramble first.");
          const b = badTok(text);
          if (b) throw Error('Invalid move "' + b + "\". Use standard notation such as R U2 F' Rw x.");
          const rs = rotFor(ST.sco);
          [col, c] = frame(run(rs + " " + text + " " + inv(rs), ID), ST.sol);
        }
        const R = { custom: !!pk, start: c, col: col || c, e: [], ex: [], c: [], par: null, flip: 0, twist: 0 };
        ID.forEach((i) => {
          const n = S[i][0].filter((v) => v).length;
          if (n > 1 && pc(c[i]) == pc(i) && c[i] != i) n == 2 ? R.flip++ : R.twist++;
        });
        R.flip /= 2;
        R.twist /= 3;
        const c1 = c;
        let eOdd = 0;
        if (ST.meth != "c") {
          let m = pk && pk.e;
          if (m) {
            if (pk.skip) R.skip = 1;
            if (pk.mz) R.mz = 1;
          } else if (skipOn(c1)) {
            m = memo(skipC(c1), E, ST.eb);
            R.skip = 1;
          } else if (mzOn() && memo(c1, E, ST.eb).length % 2) {
            m = memo(relab(c1, sw("UR", mzI().p)), E, ST.eb);
            R.mz = 1;
          } else m = memo(c1, E, ST.eb);
          R.e = rows("e", m);
          R.ex = exRows(R.e);
          eOdd = m.length % 2;
        }
        let cs = c1;
        if (ST.meth != "e") {
          if (ST.meth == "both" && isEOP() && isCOZ() && eOdd) {
            cs = app(c1, sw("UFR", "UBR"));
            R.csw = 1;
          }
          if (R.mz) cs = relab(c1, sw("UFR", "UBR"));
          R.c = rows("c", (pk && pk.c) || memo(cs, Q, ST.cb));
        }
        if (R.mz || needPar(ST.meth != "c", ST.meth != "e", eOdd, R.c.length)) {
          const p = ent("e", "PAR");
          if (!p || !p.m) throw Error("No parity algorithm is stored for this buffer.");
          R.par = { t: "PAR", u: "PAR", a: alg(p) };
        }
        const m0 = ordR(R).reduce((n, r) => n + len(r.a.join(" ")), 0);
        if (ST.cx) cancelJoins(ordR(R));
        R.seq = ordR(R).map((r) => r.a.join(" ").replace(/\s+/g, " ").trim());
        const s = run(R.seq.join(" "), c);
        {
          const uE = ST.meth != "c",
            uC = ST.meth != "e";
          R.ok = ID.every((i) => {
            const n = S[i][0].filter((v) => v).length;
            if (n == 1) return s[i] == i;
            if (n == 2) {
              if (!uE) return 1;
              if (!uC && R.par && !isEOZ() && (pc(i) == pc(at("UB")) || pc(i) == pc(at("UL")))) return 1;
              return s[i] == i;
            }
            return !uC || s[i] == i;
          });
        }
        if (!R.ok)
          throw Error("Verification failed, so the solution was withheld. This cube state is not supported by the selected settings.");
        R.moves = R.seq.reduce((n, a) => n + len(a), 0);
        R.saved = ST.cx ? Math.max(0, m0 - R.moves) : 0;
        return R;
      }

      if (typeof window != "undefined") {
        const B_ID_MAP = { d2: "b_d2", mm: "b_mm", rn: "b_rn", svp: "b_svp", th: "b_th", scAutoStart: "b_scAutoStart", scBadge: "b_scBadge", scBadgeRow: "b_scBadgeRow", scCalBtn: "b_scCalBtn", scConnBtn: "b_scConnBtn", scCustomSvc: "b_scCustomSvc", scFreeStart: "b_scFreeStart", scGyro: "b_scGyro", scMac: "b_scMac", scMacWrap: "b_scMacWrap", scPause: "b_scPause", scProto: "b_scProto", scSec: "b_scSec", scStatus: "b_scStatus", scSum: "b_scSum", scSvcWrap: "b_scSvcWrap", scSyncQuick: "b_scSyncQuick" };
        const mapSel = (s) => (typeof s === "string" ? s.replace(/#([A-Za-z0-9_-]+)/g, (_, id) => "#" + (B_ID_MAP[id] || id)) : s);
        const $ = (s, e = root) => (e || root).querySelector(mapSel(s)),
          $$ = (s, e = root) => [...(e || root).querySelectorAll(mapSel(s))],
          COL = { U: "#f4f4f4", D: "#ffd500", F: "#00a651", B: "#0051ba", R: "#d6001c", L: "#ff7a00" },
          CELL = { U: [], D: [], F: [], B: [], R: [], L: [] },
          LET = [],
          FN = S.map(([, n]) => Object.keys(V).find((k) => V[k] + "" == n + ""));
        S.forEach(([[x, y, z], n], i) => {
          const f = FN[i],
            [r, c] = { U: [z + 1, x + 1], D: [1 - z, x + 1], F: [1 - y, x + 1], B: [1 - y, 1 - x], R: [1 - y, 1 - z], L: [1 - y, z + 1] }[
              f
            ];
          CELL[f][r * 3 + c] = i;
        });
        for (const m of [E, Q]) for (const l in m) LET[at(m[l])] = l;
        let CUR = null,
          HL = [],
          COPY = [],
          rx = -25,
          ry = -35;
        const CS =
          load("bld-cs") ||
          ((() => {
            try {
              return parent.innerWidth || innerWidth;
            } catch {
              return innerWidth;
            }
          })() >= 1100
            ? {}
            : { Execution: 1, "Watch it solve (3D)": 1 });
        const face = (f) =>
          '<div class="f ' +
          f +
          '">' +
          CELL[f]
            .map(
              (i) =>
                '<i style="background:' +
                COL[FN[CUR.col[i]]] +
                '" class="' +
                (HL.includes(i) ? "hl" : "") +
                '">' +
                (LET[i] ? esc(dp(LET[i])) : "") +
                "</i>",
            )
            .join("") +
          "</div>";
        function cubes() {
          if (!CUR) return;
          const fs = Object.keys(CELL).map(face).join("");
          $("#cu").innerHTML = fs;
          $("#n2").innerHTML = fs;
          {
            const cd = $("#cvD");
            if (cd) cd.open = !CS.Cube;
          }
          $("#sc3").hidden = !ST.d3;
          $("#cvh").hidden = !ST.d3;
          $("#n2").hidden = !ST.d2;
          updSw();
          $("#cu").style.transform = "rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
        }
        const rotAfter = () => {
            try {
              const t0 = $("#sc").value,
                rs = rotFor(ST.sco),
                c0 = run(rs + " " + t0 + " " + inv(rs), ID),
                [tp, fr] = (ST.sol || "U:F").split(":"),
                r = ROT.find(([rr]) => {
                  const x = run(rr, c0);
                  return fnOf(x[at("U")]) == tp && fnOf(x[at("F")]) == fr;
                });
              if (!r) return "";
              const q = ROT.find(([, s]) => "" + s == "" + run(inv(rs) + " " + r[0], ID));
              return q ? q[0] : r[0];
            } catch {
              return "";
            }
          },
          fullSeq = (sol) => {
            const s = cmb([$("#sc").value]),
              r = rotAfter();
            return expandRepeats([[s, r].filter(Boolean).join("\n"), sol].filter(Boolean).join("\n\n"));
          },
          cp = (t) => COPY.push(t) - 1,
          cmb = (a) => a.join(" ").replace(/\s+/g, " ").trim();
        const sn = (n, f) =>
            '<b class="sn" role="button" tabindex="0" aria-expanded="false" title="Tap to show the full alg" data-n="' +
            n +
            '" data-f="' +
            esc(f) +
            '">' +
            n +
            "</b>",
          shH = (m, k) => {
            if (k == "c") return ST.ys && m.includes(Yb) ? m.split(Yb).map(esc).join(sn("Y", Yb)) : esc(m);
            if (k == "e" && isEOP() && ST.es) {
              const p = Object.keys(OPM).find((x) => OPM[x] == m.trim());
              if (p) return sn(OPN[p], m);
              if (m.trim() == opPar.m) return sn("Ra", m);
            }
            return esc(m);
          },
          algH = (a, k) =>
            '<code class="alg">' +
            [
              ["s", a[0]],
              ["m", a[1]],
              ["u", a[2]],
            ]
              .filter((x) => x[1])
              .map(([c, x]) => '<span class="' + c + '">' + (c == "m" ? shH(x, k) : esc(x)) + "</span>")
              .join("<i>|</i>") +
            "</code>";
        const snT = (n) => {
          const o = n.getAttribute("aria-expanded") == "true";
          n.setAttribute("aria-expanded", String(!o));
          n.textContent = o ? n.dataset.n : n.dataset.f;
          n.classList.toggle("open", !o);
        };
        document.addEventListener("click", (e) => {
          const n = e.target.closest(".sn");
          if (n) snT(n);
        });
        document.addEventListener("keydown", (e) => {
          if (e.key != "Enter" && e.key != " ") return;
          const n = e.target.closest && e.target.closest(".sn");
          if (n) {
            e.preventDefault();
            snT(n);
          }
        });
        const WHYP = { A: "Ja-perm", B: "Jb-perm", T: "T-perm" },
          WHYT = { A: "UB", B: "UF", T: "UL" };

        function whyH(r, k) {
          const M = k == "e" ? E : Q,
            bf = k == "e" ? ST.eb : ST.cb,
            kind = k == "e" ? "edge" : "corner",
            h = (x) => esc(String(x)),
            /* letter (Speffz, or the user's own letters) of a named position */
            L = (m, pos) => h(dp(Object.keys(m).find((l) => m[l] == pos) || "?")),
            buf = h(dp(bf));
          if (r.t == "PAR") {
            const ED = L(E, "UL"),
              EA = L(E, "UB"),
              EC = L(E, "UF"),
              EQ = L(E, "BU"),
              CC = L(Q, "UFR"),
              CB = L(Q, "UBR");
            return (
              {
                m2: "An odd number of edge targets leaves one M2 behind. This alg undoes it (edges and centers) and leaves edges " + ED + " and " + EA + " swapped, which the corner Y-perms swap back.",
                op: "An odd number of edge targets leaves corners " + CC + " and " + CB + " swapped by the T/J-perms. This Ra-perm swaps them back and swaps edges " + ED + " and " + EA + ", which the corner Y-perms undo.",
                oz: "An odd number of targets leaves one helper swap behind. This alg swaps edges " + EC + " and " + EQ + " and corners " + CC + " and " + CB + " to cancel it.",
                zo: "Orozco edges leave one helper swap and the corner Y-perms swap edges " + ED + " and " + EA + ". Together that is a three-cycle of the edges " + EC + ", " + ED + " and " + EA + ", which this alg undoes.",
                mz: mzI().none
                  ? "An odd number of edge targets leaves the edges and the corners each with one swap left over after the normal memos. This alg (an M2 parity alg followed by a T-perm) undoes both. Do it once at the very end, after the corners."
                  : "The edges were memorized with " + L(E, "UR") + " and " + L(E, mzI().p) + " swapped and the corners with " + CC + " and " + CB + " swapped, so both memos had an even length. This " + mzI().n + " swaps those two edges and those two corners back.",
              }[parKey()] || ""
            );
          }
          if (r.cm)
            return (
              "Two targets (" +
              h(dp(r.cm[0].t)) +
              " then " +
              h(dp(r.cm[1].t)) +
              ") joined into one shorter alg. It does exactly what the two separate algs would do."
            );
          const tl = h(dp(r.t)),
            o = [];
          if (r.sk) return "Helper slot. In Orozco the helper (" + (k == "e" ? L(E, "BU") : L(Q, "UBR")) + ") is never a target, but it still counts as a slot so the pairs stay lined up. Nothing to do.";
          const e = ent(k, r.u);
          if (!e) return "";
          const su = (e.s || "").trim();
          if (r.br)
            o.push("Cycle break: the cycle through the buffer " + buf + " is finished, so " + tl + " is an unsolved " + kind + " chosen to start a new cycle.");
          if (kOZ(k)) {
            const hp = k == "e" ? L(E, "BU") : L(Q, "UBR");
            if (k == "e" && r.t == "A")
              o.push("Orozco edge " + tl + " flips the buffer edge " + buf + " together with " + hp + ". The same alg is used in both slots of a pair.");
            else
              o.push(
                "Orozco three-cycle of buffer " +
                  buf +
                  ", target " +
                  tl +
                  " and helper " +
                  hp +
                  ". " +
                  (r.iv
                    ? "2nd slot of a pair: the inverse is used, so the helper moves of the two algs cancel."
                    : "1st slot of a pair: the alg as stored. The next target uses its inverse so the helper moves cancel."),
              );
          } else if (k == "e" && isEOP()) {
            const q = opK(r.t),
              sp = L(E, WHYT[q]);
            o.push(
              (WHYP[q] || "Perm") +
                " swaps the buffer " +
                buf +
                " with " +
                sp +
                ". " +
                (su
                  ? "Setup " + h(su) + " moves target " + tl + " to " + sp + ", the perm swaps it with the buffer, then the setup is undone. "
                  : "No setup needed: " + tl + " is where the perm reaches. ") +
                "Every OP edge perm also swaps corners " + L(Q, "UFR") + " and " + L(Q, "UBR") + ".",
            );
          } else if (k == "e") {
            if (r.sw)
              o.push("Uses " + h(dp(r.u)) + " instead of " + tl + ": M2 already moved the M slice once, so this target's position is now at the opposite end of the slice.");
            if (/^\(?\s*M2\s*\)?$/.test((e.m || "").trim()))
              o.push(
                "M2 swaps the buffer " +
                  buf +
                  " with " +
                  L(E, "UB") +
                  ". " +
                  (su ? "Setup " + h(su) + " brings target " + tl + " to " + L(E, "UB") + ", " : "No setup needed: " + tl + " is " + L(E, "UB") + ". ") +
                  "M2 sends the buffer piece there" +
                  (su ? ", then the setup is undone so it lands on " + tl + "." : "."),
              );
            else o.push("This target lies in the M slice, so it has its own alg instead of setup + M2.");
          } else {
            const dfr = L(Q, "DFR");
            if (r.t == "C") o.push("This target is next to the buffer, so it uses a rotated Y-perm (F Y-perm F').");
            else
              o.push(
                "The Y-perm swaps the buffer " +
                  buf +
                  " with " +
                  dfr +
                  ". " +
                  (su ? "Setup " + h(su) + " moves target " + tl + " to " + dfr + ", " : tl + " is already " + dfr + ", ") +
                  "the Y-perm puts the buffer piece there" +
                  (su ? ", then the setup is undone." : ".") +
                  " Each Y-perm also swaps edges " + L(E, "UL") + " and " + L(E, "UB") + ", which is what the parity skip uses.",
              );
          }
          return o.join(" ");
        }
        const whyDiv = (r, k) => {
            let t = "";
            try {
              t = whyH(r, k);
            } catch {}
            return t;
          },
          whyBox = (r, k) => {
            const t = whyDiv(r, k);
            return t ? '<div class="why" hidden>' + t + "</div>" : "";
          };
        const cmpH = (rs, k) =>
          '<div class="cmp">' +
          rs
            .map(
              (r, i) =>
                '<div data-k="' +
                k +
                '" data-i="' +
                (r.i != null ? r.i : i) +
                '"' +
                (r.cm ? ' data-cm="1"' : "") +
                (whyDiv(r, k) ? ' class="wx" aria-expanded="false"' : "") +
                '><b class="L">' +
                sl(r, 1) +
                "</b>" +
                (r.sk ? '<code class="alg"><span class="s">skip · helper slot</span></code>' : algH(r.a, k)) +
                (r.iv ? '<small style="color:var(--gold);font-size:12px;white-space:nowrap">inverse</small>' : "") +
                (r.cm ? '<small style="color:var(--good);font-size:12px;white-space:nowrap">pair</small>' : "") +
                "</div>" +
                whyBox(r, k),
            )
            .join("") +
          "</div>";
        const sect = (rs, k) => (!rs.length ? '<p class="note">None.</p>' : cmpH(rs, k));
        const sl = (r, h, m) => {
            if (r.cm) return r.cm.map((x) => (x.br ? "*" : "") + dp(x.t)).join("");
            const sh = r.sw && !(m && ST.swl == "n"),
              l = (r.br ? "*" : "") + dp(sh ? r.u : r.t);
            return h ? (r.sw ? (r.br ? "*" : "") + '<b class="sw">' + esc(dp(sh ? r.u : r.t)) + "</b>" : esc(l)) : l;
          },
          pairs = (rs, n, h, k) => {
            const o = [],
              ad = h && k == "e" ? advRows(rs) : new Set();
            for (let i = 0; i < rs.length; i += n)
              o.push(
                rs
                  .slice(i, i + n)
                  .map((r, j) => (h && k ? '<span' + (ad.has(r) ? ' class="adv"' : "") + ' data-k="' + k + '" data-i="' + (i + j) + '">' + (ad.has(r) ? (r.br ? "*" : "") + esc(dp(r.t)) : sl(r, h, 1)) + "</span>" : sl(r, h, 1)))
                  .join(""),
              );
            return o.join(" ");
          },
          nG = () => (ST.grp == "one" ? 1 : 2),
          tg = (k) => '<span class="tag ' + k + '">' + (k == "e" ? "Edges" : "Corners") + "</span>";
        const advRows = (rs) => {
          const o = new Set();
          if (advOn()) for (const x of exRows(rs)) if (x.cm) x.cm.forEach((y) => o.add(y));
          return o;
        };
        function lettersH(rs, k) {
          const ad = k == "e" ? advRows(rs) : new Set(),
            m = k == "e" ? E : Q,
            bf = k == "e" ? ST.eb : ST.cb,
            n = nG(),
            ch = (r, x) =>
              '<b class="ch' +
              (ad.has(r) ? " adv" : "") +
              '" data-k="' +
              k +
              '" data-i="' +
              x +
              '" data-w="t">' +
              (ST.mem != "pos" ? "<em>" + (r.br ? "*" : "") + esc(dp(r.t)) + "</em>" : "") +
              (ST.mem != "letters" ? "<small>" + (ST.mem == "pos" && r.br ? "*" : "") + r.pos + "</small>" : "") +
              "</b>";
          let h = "";
          for (let i = 0; i < rs.length; i += n)
            h +=
              '<span class="pg">' +
              rs
                .slice(i, i + n)
                .map((r, j) => ch(r, i + j))
                .join("") +
              "</span>";
          return (
            '<div class="mm">' +
            tg(k) +
            (h || "nothing to solve") +
            '</div><div class="note">Buffer ' +
            esc(dp(bf)) +
            " · " +
            m[bf] +
            " (piece " +
            pn(m[bf]) +
            ")</div>"
          );
        }
        function memoLineH(rs, k) {
          return (
            '<div class="mt">' +
            tg(k) +
            (rs.length ? "<code>" + pairs(rs, nG(), 1, k) + "</code>" : '<span class="note">nothing to solve</span>') +
            "</div>"
          );
        }
        const red = (t, v) => '<div class="mt rd"><span class="tag r">' + t + "</span><code>" + v + "</code></div>";
        const { X3, X3H, plInit } = createSolver3D({ $, esc, fmt, toks, run, inv, rotFor, ordR, pairs, nG, COL, FN, ID, S, ROT, getST: () => ST, cmb, alg, ent, all, V, B, app, mv, sl });

        function show(R) {
          CUR = R;
          COPY = [];
          HL = [];
          const E_ = R.ex
              .map((r) => cmb(r.a))
              .filter(Boolean)
              .join("\n"),
            C_ = R.c
              .map((r) => cmb(r.a))
              .filter(Boolean)
              .join("\n"),
            P_ = R.par ? cmb(R.par.a) : "",
            ALL = (parLast() ? [E_, C_, P_] : [E_, P_, C_]).filter(Boolean).join("\n\n");
          $("#er").textContent = "";
          $("#sx").className = "ok";
          $("#sx").textContent = R.custom
            ? "✓ Custom memo from All memos · " + R.moves + " moves"
            : "✓ Verified: the sequence solves the cube · " + R.moves + " moves";
          const ov = (a, b) => "<div><b>" + a + "</b><span>" + b + "</span></div>",
            lab = (t, x, c) => {
              const id = t
                .replace(/<button.*?<\/button>/g, "")
                .replace(/<[^>]*>/g, "")
                .trim()
                .slice(0, 40);
              return (
                '<details class="col" data-id="' +
                esc(id) +
                '"' +
                (CS[id] ? "" : " open") +
                "><summary>" +
                (t.startsWith("<span>") ? t : "<span>" + t + "</span>") +
                '</summary><div class="cb">' +
                x +
                "</div></details>"
              );
            };
          const sub = (t, x) => lab(t, x).replace('class="col"', 'class="col sub"');
          const parH = R.par
            ? (R.mz
                ? '<p class="note">Edges were memorized with ' + esc(dp("B")) + " (UR) and " + esc(dp(Object.keys(E).find((l) => E[l] == mzI().p))) + " (" + mzI().p + ") swapped, and corners with " + esc(dp("C")) + " (UFR) and " + esc(dp("B")) + " (UBR) swapped. Do this " + mzI().n + " once at the very end.</p>"
                : mzI().none && parKey("both") == "mz"
                  ? '<p class="note">Edges and corners are memorized normally. Do this parity alg once at the very end, after the corners.</p>'
                  : "") + cmpH([R.par], "e")
            : R.csw
              ? '<p class="note">No parity alg. Old Pochmann edge perms swap UFR and UBR, and the edge count is odd, so the corners were memorized with UFR and UBR swapped.</p>'
              : R.skip
                ? '<p class="note">Parity skipped. The edges were memorized with UL and UB swapped, so after the edges those two are swapped. The corner Y-perms swap them back. Do nothing here.</p>'
                : '<p class="note">' +
                  (parLast() ? "No parity, so there is no parity alg." : "No parity: do nothing between edges and corners.") +
                  "</p>" +
                  (R.skipFailed
                    ? '<p class="note no">The parity skip could not be used for this cube, so the normal parity alg was used.</p>'
                    : "");
          const fl = (n, m, bf) => {
            const o = {},
              bp = pc(at(m[bf]));
            ID.forEach((i) => {
              if (S[i][0].filter((v) => v).length == n && pc(R.start[i]) == pc(i) && R.start[i] != i) {
                const q = pc(i);
                (o[q] = o[q] || []).push(dp(LET[i]));
              }
            });
            return Object.keys(o)
              .map((q) => o[q].join("") + (q == bp ? "(buffer)" : ""))
              .join(" ");
          };
          const MT = [
            ST.meth != "c" && "Edges: " + pairs(R.e, nG()),
            ST.meth != "e" && "Corners: " + pairs(R.c, nG()),
            R.par && "Parity: Yes",
            R.skip && "Parity: skipped (UL/UB swap)",
            R.mz && "Parity: edges memorized with UR/" + mzI().p + " swapped, corners with UFR/UBR swapped, " + mzI().n + " at the end",
            R.csw && "Parity: none (corners memorized with UFR/UBR swapped)",
            ST.meth != "c" && R.flip && "Flipped edges: " + R.flip + " · " + fl(2, E, ST.eb),
            ST.meth != "e" && R.twist && "Twisted corners: " + R.twist + " · " + fl(3, Q, ST.cb),
          ]
            .filter(Boolean)
            .join("\n");
          const comb = '<div class="seq"><code class="alg full">' + esc(ALL) + "</code></div>";
          const sep =
            (ST.ex
              ? lab(
                  "Execution",
                  sub(
                    "Edge execution (" + (isEOZ() ? "Orozco" : isEOP() ? "Old Pochmann" : "M2") + ")",
                    sect(R.ex, "e"),
                  ) +
                    (parLast() ? "" : sub("Parity", parH)) +
                    sub("Corner execution (" + (isCOZ() ? "Orozco" : "Old Pochmann") + ")", sect(R.c, "c")) +
                    (parLast() ? sub("Parity", parH) : "") +
                    sub(
                      '<span>Complete sequence <button class="mcp sm" data-cp="' + cp(fullSeq(ALL)) + '">Copy</button></span>',
                      '<p class="note">Order: ' +
                        (parLast() ? "edges → corners" + (R.par ? " → parity" : "") : "edges → " + (R.par ? "parity → " : "") + "corners") +
                        ". One algorithm per line, blank line between parts. Copy adds the scramble first, then the rotation if needed.</p>" +
                        comb,
                    ),
                )
              : "") +
            '<div id="gpCard" class="gp-card"></div>' +
            (ST.x3 || window._scReplayLog
              ? lab(
                  "Watch it solve (3D)",
                  '<p class="note">Starts on your scrambled cube. ⏮ shows the solved cube and Play replays the scramble first; Scr jumps back to the scrambled cube. Play from here runs the whole solution in order; tap any move to jump to it.</p>' +
                    X3H,
                )
              : "");

          $("#res").innerHTML =
            '<div class="ov">' +
            ov(R.e.length, "edges") +
            ov(R.c.length, "corners") +
            ov(R.e.length + R.c.length, "total") +
            (R.skip || (R.par && ST.meth == "both" && !isCOZ())
              ? '<div class="pko" data-psk role="button"><b>' + (R.skip ? "Skip" : "Yes") + "</b><span>parity</span></div>"
              : ov(R.csw ? "Swap" : R.par ? "Yes" : "No", "parity")) +
            ov(R.moves, R.saved ? "moves (−" + R.saved + ")" : "moves") +
            "</div>" +
            '<div class="note">Scrambled: ' +
            olab(ST.sco) +
            " · Solving: " +
            olab(ST.sol) +
            " · change in Settings</div>" +
            (ST.lt ? lab("Letters", (ST.meth != "c" ? lettersH(R.e, "e") : "") + (ST.meth != "e" ? lettersH(R.c, "c") : "")) : "") +
            (ST.mm
              ? lab(
                  '<span>Memo <button class="mcp" data-cp="' +
                    cp(MT) +
                    '">Copy</button><button class="mcp" data-cp="' +
                    cp([ST.meth != "c" && pairs(R.e, nG()), ST.meth != "e" && pairs(R.c, nG())].filter(Boolean).join(" · ")) +
                    '">Pairs</button></span><span>' +
                    (R.custom ? '<button class="mcp go" data-def="1">Default</button>' : "") +
                    '<button class="mcp go" data-go="a">All memos</button></span>',
                  (ST.meth != "c" ? memoLineH(R.e, "e") : "") +
                    (ST.meth != "e" ? memoLineH(R.c, "c") : "") +
                    (R.par ? red("Parity", "Yes") : "") +
                    (R.skip ? red("Parity", "Skipped · edges memorized with UL and UB swapped") : "") +
            (R.mz ? red("Parity", mzI().n + " at the end · edges memorized with UR and " + mzI().p + " swapped, corners with UFR and UBR swapped") : "") +
                    (R.csw ? red("Parity", "None · corners memorized with UFR and UBR swapped") : "") +
                    (ST.meth != "c" && R.flip ? red("Flipped edges", R.flip + " · " + esc(fl(2, E, ST.eb))) : "") +
                    (ST.meth != "e" && R.twist ? red("Twisted corners", R.twist + " · " + esc(fl(3, Q, ST.cb))) : "") +
                    (!!globalThis.LetterPairs
                      ? (() => {
                          const g = nG();
                          const cueIcon = (w, n) => {
                            const s = ((w || "") + " " + (n || "")).toLowerCase();
                            const rules = [
                              [/\b(ant|bee|fly|moth|worm|spider|web|hive)\b/, "🐝"],
                              [/\b(cat|lion|tiger)\b/, "🐯"],
                              [/\b(dog|wolf|fox)\b/, "🦊"],
                              [/\b(dragon|dino|trex)\b/, "🐉"],
                              [/\b(fish|shark|whale|orca|dolphin|octopus|crab|jellyfish|nemo)\b/, "🦈"],
                              [/\b(bird|eagle|owl|crow|duck|swan|goose|hawk|parrot|macaw|hen|quail)\b/, "🦅"],
                              [/\b(bear|panda|koala|monkey|gorilla|elephant|hippo|rhino|cow|goat|sheep|pig|deer|bull|ox|horse|donkey|rat|mouse|squirrel|sloth|giraffe|unicorn)\b/, "🦁"],
                              [/\b(snake|viper|cobra)\b/, "🐍"],
                              [/\b(apple|mango|banana|lemon|grape|melon|kiwi|pear|guava|fig|avocado|tomato|potato|onion|rice|naan|idli|cake|pie|taco|burger|fries|pizza|nacho|kebab|ramen|oreo|toffee|kitkat|muffin|fudge|jam|pea)\b/, "🍎"],
                              [/\b(tea|chai|coffee|espresso|milk|juice|cola|wine|vodka|tequila|liquor|mug)\b/, "☕"],
                              [/\b(car|taxi|bus|truck|lorry|van|jeep|uber|audi|volkswagen|racecar|scooter|rickshaw)\b/, "🚗"],
                              [/\b(plane|aeroplane|jet|ufo|rocket|drone|quadcopter)\b/, "✈️"],
                              [/\b(boat|ship|submarine|kayak|train|rail)\b/, "🚢"],
                              [/\b(fire|lava|volcano|sun|flame|bomb|nuke|laser|explosion)\b/, "🔥"],
                              [/\b(ice|snow|igloo|icicle|iceberg|ocean|wave|rain|water|lake|shower)\b/, "🌊"],
                              [/\b(sword|dagger|knife|knives|axe|gun|rifle|ak-47|revolver|shotgun|tank|arrow|bow|javelin|shuriken|khukri)\b/, "⚔️"],
                              [/\b(crown|king|queen|raja|pharaoh|gold|ruby|jewel|coin|award|trophy)\b/, "👑"],
                              [/\b(phone|iphone|laptop|pc|tv|television|camera|router|vr|nintendo|dj|mike|earphone|remote)\b/, "📱"],
                              [/\b(guitar|violin|drum|dhol|harp|banjo|ukulele|opera|music|k-pop)\b/, "🎸"],
                              [/\b(ghost|skull|vampire|zombie|witch|goblin|alien|joker|monster|kraken|shrek)\b/, "👻"],
                              [/\b(heart|kiss|rose|bouquet|flower|lotus|lily|tulip|tree|leaf|cactus|aloe)\b/, "🌹"],
                              [/\b(moon|star|galaxy|eclipse|jupiter|mars|uranus|earth|atom)\b/, "🌙"],
                              [/\b(book|notebook|pen|quill|envelope|newspaper|wallet|bag|backpack|suitcase|box|key|watch|glasses|hat|cap|shoe|jeans|jacket|hoodie|saree|gown|mask|umbrella)\b/, "🎒"],
                              [/\b(cube|wca|yuxin|one handed)\b/, "🧊"],
                              [/\b(castle|house|hut|tent|mosque|taj|eiffel|lighthouse|cave|island|everest|bridge|road|door|chair|table|bed|sofa|fridge|oven|lamp)\b/, "🏰"],
                            ];
                            for (const [rx, ic] of rules) if (rx.test(s)) return ic;
                            return "✦";
                          };
                          const buildWordRows = (rs, label, cls) => {
                            if (!rs || !rs.length) return "";
                            const rows = [];
                            for (let i = 0; i < rs.length; i += g) {
                              const ck = rs.slice(i, i + g).map((r) => r.t).join("");
                              const dk = globalThis.LetterPairs.dispKey ? globalThis.LetterPairs.dispKey(ck) : ck;
                              const en = globalThis.LetterPairs.VALID_SET.has(ck) ? globalThis.LetterPairs.getEntry(ck) : null;
                              const word = en && en.w ? en.w : "";
                              const note = en && en.n ? en.n : "";
                              const hasIdb = !!(en && en.img && en.img.startsWith("idb:"));
                              const ico = en && en.emoji ? esc(en.emoji) : word ? cueIcon(word, note) : "";
                              rows.push(
                                `<button type="button" class="lp-tl-row ${cls}${word ? "" : " unset"}" data-mw="${esc(ck)}"${hasIdb ? ` data-mwimg="${esc(ck)}"` : ""} title="${esc(note || word || "Tap to edit")}">` +
                                `<span class="lp-tl-k">${esc(dk)}</span>` +
                                `<span class="lp-tl-txt"><b>${esc(word || "(unset)")}</b>${note ? `<small>${esc(note)}</small>` : ""}</span>` +
                                `<span class="lp-tl-vis">${ico}</span>` +
                                `</button>`
                              );
                            }
                            return `<div class="lp-tl-sec"><div class="lp-tl-hd ${cls}"><i></i> ${label} (${rows.length})</div><div class="lp-tl-list">${rows.join("")}</div></div>`;
                          };
                          const eSec = ST.meth != "c" ? buildWordRows(R.e, "Edges", "e") : "";
                          const cSec = ST.meth != "e" ? buildWordRows(R.c, "Corners", "c") : "";
                          const eCnt = ST.meth != "c" && R.e.length ? Math.ceil(R.e.length / g) : 0;
                          const cCnt = ST.meth != "e" && R.c.length ? Math.ceil(R.c.length / g) : 0;
                          const sumParts = [];
                          if (eCnt) sumParts.push(`Edges ${eCnt}`);
                          if (cCnt) sumParts.push(`Corners ${cCnt}`);
                          const mwHtml = (eSec || cSec)
                            ? `<details class="lp-mw-box"><summary>Memo words <small>${sumParts.join(" · ")}</small></summary><div class="lp-mw-body">${eSec}${cSec}</div></details>`
                            : "";
                          return mwHtml;
                        })()
                      : "") +
                    '<div class="note">' +
                    (nG() == 2 ? "Letters are in pairs · " : "") +
                    "* = cycle break" +
                    (isEOZ() || isCOZ() ? " · 1st of a pair: table alg, 2nd: its inverse · helper letters are skipped" : "") +
                    (R.e.some((r) => r.sw) ? ' · <span class="sw">gold</span> = letter whose algorithm to use (2nd of a pair)' : "") +
                    (ST.meth != "c" && R.ex && R.ex.some((r) => r.cm) ? ' · <b style="color:var(--good)">green</b> = pair done with one combined alg (no swap needed)' : "") +
                    "</div>",
                  "mh",
                )
              : "") +
            sep;
          cubes();
          plInit(R);
          if (typeof GuidedPractice !== "undefined") GuidedPractice.bindSolution(R);
          if (!!globalThis.LetterPairs) {
            document.querySelectorAll("#res .lp-tl-row").forEach((btn) => {
              btn.onclick = () => {
                const ck = btn.dataset.mw;
                if (ck && globalThis.LetterPairs.VALID_SET.has(ck)) globalThis.LetterPairs.openPair(ck, "build");
              };
              const imgKey = btn.dataset.mwimg;
              if (imgKey && globalThis.LetterPairs.getImage) {
                globalThis.LetterPairs.getImage(imgKey).then((url) => {
                  const vis = url && btn.querySelector(".lp-tl-vis");
                  if (vis) vis.innerHTML = `<img src="${esc(url)}" alt="" />`;
                });
              }
            });
          }
        }
        function fail(e) {
          $("#er").textContent = e.message;
          $("#sx").textContent = "";
          $("#res").innerHTML = "";
          $("#cu").innerHTML = $("#n2").innerHTML = "";
        }
        const SH = [];
        let SHcur = "";
        const nrm = (s) => s.trim().replace(/\s+/g, " ");
        function updPrev() {
          const b = $("#pv");
          if (b) b.classList.toggle("off", !SH.length && (!SHcur || nrm($("#sc").value) === SHcur));
        }
        function noteScr(v) {
          v = nrm(v);
          if (!v || v === SHcur) {
            updPrev();
            return;
          }
          if (SHcur) {
            SH.push(SHcur);
            if (SH.length > 100) SH.shift();
          }
          SHcur = v;
          updPrev();
        }
        function prevScr() {
          const cur = nrm($("#sc").value);
          let p;
          if (SHcur && cur !== SHcur) p = SHcur;
          else if (SH.length) p = SH.pop();
          else {
            if (window.toast) window.toast("No previous scramble");
            return;
          }
          SHcur = p;
          $("#sc").value = p;
          $("#er").textContent = "";
          $("#nt").textContent = "";
          try {
            show(solveAll(p));
            keep("bld-sc", p);
          } catch (e) {
            fail(e);
          }
          updPrev();
        }
        function go() {
        if (typeof SolverScrambleTracker !== "undefined") { const scv = $("#sc") ? $("#sc").value.trim() : ""; SolverScrambleTracker.reset(scv); }
          const b = $("#go");
          b.disabled = true;
          b.classList.add("busy");
          setTimeout(() => {
            const t = $("#sc").value;
            try {
              show(solveAll(t));
              keep("bld-sc", t);
              noteScr(t);
            } catch (e) {
              fail(e);
            }
            b.disabled = false;
            b.classList.remove("busy");
          }, 20);
        }
        const STN = { all: "random-state", e: "edges-only", c: "corners-only" },
          STT = { all: "all", e: "edges", c: "corners" };
        function stp() {
          if (!STN[ST.st]) ST.st = "all";
          $("#stp").value = ST.st;
          $("#stpL").textContent = { all: "Type: Full", e: "Type: Edges", c: "Type: Corners" }[ST.st];
        }
        let fltCancelFn = null;
        async function rnd() {
          const b = $("#b_rn"),
            cb = $("#fltCancel"),
            ty = ST.st,
            useFlt = BLDFilter.isActive(ST.flt);
          if (fltCancelFn) { fltCancelFn(); fltCancelFn = null; }
          b.disabled = true;
          if (cb) cb.hidden = !useFlt;
          $("#er").textContent = "";
          $("#nt").textContent = useFlt
            ? "Searching for filtered " + STN[ty] + " scramble…"
            : "Generating a " + STN[ty] + " scramble… (the first one takes a few seconds)";
          try {
            await new Promise((r) => setTimeout(r, 20));
            let sc, tries = 1;
            const ul = !useFlt && ty == "all" && +ST.sl > 0;
            if (useFlt) {
              const job = BLDFilter.generateAsync(
                TN,
                ST.flt,
                ty,
                { sco: ST.sco, sol: ST.sol, eb: ST.eb, cb: ST.cb, sch: ST.sch, cr: ST.cr, em: ST.em, cm: ST.cm },
                {
                  maxTries: 12000,
                  timeoutMs: 8000,
                  onProgress: ({ tries: n }) => {
                    $("#nt").textContent = "Searching filtered scramble… (" + n + " states checked)";
                  },
                }
              );
              fltCancelFn = job.cancel;
              const r = await job.promise;
              fltCancelFn = null;
              sc = r.scramble;
              tries = r.tries;
            } else {
              sc = ul ? TN.rm(+ST.sl) : TN.fmt(TN.generate(undefined, undefined, STT[ty]).moves);
            }
            $("#sc").value = sc;
            noteScr(sc);
            try {
              show(solveAll(sc));
              keep("bld-sc", sc);
            } catch (e) {
              fail(e);
            }
            $("#nt").textContent = useFlt
              ? "Filtered scramble matched in " + tries + (tries === 1 ? " try" : " tries") + " (" + BLDFilter.describe(ST.flt) + ")."
              : ty == "all"
                ? ul
                  ? ST.sl + "-move random scramble (change in Settings)."
                  : "WCA-style random-state scramble (TNoodle min2phase port, 21 moves or fewer)."
                : ty == "e"
                  ? "Edges-only scramble (TNoodle min2phase port, 21 moves or fewer). All corners are solved."
                  : "Corners-only scramble (TNoodle min2phase port, 21 moves or fewer). All edges are solved.";
          } catch (e) {
            fltCancelFn = null;
            if (e && e.cancelled) $("#nt").textContent = "Filter search cancelled.";
            else $("#er").textContent = "Scramble generator failed: " + e.message;
          }
          if (cb) cb.hidden = true;
          b.disabled = false;
        }
        const METH = `<div class="gs"><h3>Quick start</h3><ol><li>Paste a scramble or tap <b>Scramble</b>, then <b>Solve</b>.</li><li>Under those two: <b>Previous</b> brings back the last scramble, <b>Clear</b> empties the box, <b>To Timer</b> sends the scramble to the Timer, and <b>Type</b> picks the scramble type (full cube, edges only or corners only).</li><li>Memorise the memo letters in order. <code>*</code> = cycle break.</li><li>Execute: edges → parity (if any) → corners with M2 or OP edges and OP corners. In every other mix parity goes last (edges → corners → parity), except OP edges with Orozco corners, which have no parity alg.</li><li>Green ✓ = checked on a simulated cube.</li></ol></div>
<div class="gs"><h3>Tabs</h3><ul><li><b>Bottom menu:</b> Timer, Solves and Stats | Solver and Guide | Settings. The mint line marks where you are.</li><li><b>Timer:</b> under the scramble, pick Full, Edges or Corners. The icons are <b>Previous</b> scramble, <b>New scramble</b> and <b>Solve</b> (opens it in the Solver).</li><li><b>Solver:</b> letters, memo, execution, 3D cube and player. Tap an algorithm row to highlight its sticker.</li><li><b>Sections:</b> tap a heading (Cube, Letters, Memo, Execution, Watch it solve) to collapse or expand it. Cube has a 3D / 2D / Both switch.</li><li><b>All memos:</b> every valid edge and corner memo. Pick one of each, sort by moves or A → X, search, then <b>See in Solver</b>.</li><li><b>Solve timer:</b> the small clock button (beside the scramble heading) opens a pop-up stopwatch for one solve. Hold the pad until it turns green, release to start, tap to stop. Double-tap to collapse it back to the clock button; it keeps running. Switch the button off in Settings.</li><li><b>Settings:</b> auto-saved, applied instantly.</li></ul></div>
<div class="gs"><h3>Method</h3><ul><li><b>M2 edges:</b> buffer DF. Setup | M2 | undo for each target.</li><li><b>Old Pochmann edges (optional):</b> buffer UR. Setup | T-perm, Ja or Jb | undo for each target. Turn it on in Settings under Edge method, and pick the perm per target under OP edge perms. Parity uses the Ra-perm.</li><li><b>M2 alternate algs (optional):</b> for the M-slice targets FU, BU and BD, pick another alg under Settings, M2 alternate algs.</li><li><b>Advanced M2 pairs (optional):</b> turn it on in Settings (M2 edges with buffer DF). Each pair of memo letters (1–2, 3–4, …) is solved with one combined alg when one exists. The pair shows as one row tagged “pair”, and both its memo letters are <b style="color:var(--good)">green</b> in Letters and Memo. A green pair needs no swap, so no gold shows on it. If no combined alg exists, the two normal algs are used and gold still applies. A leftover last letter uses its normal alg. Every combined alg is checked on a simulated cube and falls back to the normal algs if it fails. Pair types:
<ul><li><b>M-slice pairs:</b> two M-slice edges (A, C, Q, W, I, S), for example A C, W A, C W.</li><li><b>I or S with an outer-layer edge</b>, in either order.</li><li><b>Same face, same ring:</b> inner + inner (L face E F G H, R face M N O P) or outer + outer (L face D L R X, R face B J T V). Face turn, U-layer setup with M or M2, face turn, for example E F, D L, M N, B J.</li><li><b>Right face outer + left face outer (belt cases):</b> B with D, L, R or X, and J, T or V with D, in either order, for example B D, D B. The other J, T, V + L, R, X pairs use the normal algs.</li><li><b>W + a face outer edge</b> (B J T V D L R X) with u-layer turns, for example W B, D W.</li><li><b>C + B or D</b>, in either order, for example C B, D C. C with the other face edges uses the normal algs.</li><li><b>Easy cases:</b> M D, D M, E B, B E (like the I/S cases).</li></ul>
The Algorithms tab lists every pair alg in groups, and shows “All verified” when every one passes the cube check.</li>
<li><b>Old Pochmann corners:</b> buffer UBL (A). Setup | Y-perm | undo for each target.</li><li><b>Orozco (optional, edges and corners):</b> pick it in Settings under Edges and/or Corners. Edge buffer UF (C), helper BU (Q). Corner buffer UFR (C), helper UBR (B). Every target is a three-cycle commutator. The first letter of a pair uses the table alg, the second uses its inverse (tagged <i>inverse</i> in the execution list).</li><li><b>Mixing:</b> choose the edge method (M2, Old Pochmann or Orozco) and the corner method (Old Pochmann or Orozco) separately in Settings. Parity depends on the pair. Orozco edges with OP corners: an edge three-cycle at the end. M2 edges with Orozco corners: the edges and corners are memorized with a swap and one Jb-, Ja- or T-perm is done at the end, or choose “No swapped memo” in Settings for normal memos and a 23-move parity alg (M2 parity alg + T-perm) after the corners. OP edges with Orozco corners: none, the corners are memorized with UFR and UBR swapped after an odd edge count.</li><li>Algorithms are stored for these buffers only.</li><li><b>Tracing:</b> follow the buffer piece to its home letter, repeat until the buffer returns. Unsolved pieces left? Start a new cycle (<code>*</code>).</li><li><b>Alg format:</b> setup | main | undo. Undo = setup reversed and inverted.</li></ul></div>
<div class="gs"><h3>Rules to remember</h3><ul><li><b>M2 swap rule:</b> 2nd letter of a pair uses the opposite alg: C↔W, I↔S. Shown in <span class="sw">gold</span>. Not needed in an Advanced M2 pair (green).</li><li><b>Parity:</b> odd number of edge targets (cycle breaks count). Do the parity alg between edges and corners.</li><li><b>UL/UB parity skip (optional):</b> with parity, the edges are memorized with the UL and UB targets swapped (A and D, U and E in Speffz). That leaves an even number of edge targets and an odd number of corner targets. After the edges, UL and UB are swapped, and the corner Y-perms swap them back. Needs corners solved after edges.</li><li><b>Orozco skips:</b> the helper letter (edge Q, corner B) has no alg, but it still counts as a slot, so the next letter flips between table and inverse. Edge A is the UF + UB flip, corners N and Q are the twists. After an odd number of targets, do the parity alg once at the very end, after the corners.</li><li><b>Flips and twists:</b> solved by the memo targets. A flipped or twisted buffer piece already in place is not shot to.</li></ul></div>
<div class="gs"><h3>Settings</h3><ul><li><b>Solving setup:</b> edge method (M2, Old Pochmann or Orozco), corner method (Old Pochmann or Orozco), buffers (DF / UBL, or fixed for OP and Orozco), random scramble length.</li><li><b>Orientation:</b> scramble and solving top / front. Letters, algs and cubes follow solving orientation.</li><li><b>Lettering:</b> Speffz, or 24 different letters A–Z in Speffz order. Changes labels only.</li><li><b>Memo display:</b> pairs or single letters, show Memo / Letters / Execution, cycle break choice (first, last, shortest alg).</li><li><b>Execution:</b> short Y-perm, cancel moves (run rows in order), parity alg, text size.</li><li><b>Appearance:</b> theme, 3D cube, unfolded cube, solve player.</li><li><b>Solve timer:</b> button on/off and side, size, hold to start, vibration, reset on new scramble.</li><li><b>Reset all settings:</b> back to defaults.</li></ul></div>
<div class="gs"><h3>Tips</h3><ul><li>Set your solving orientation and lettering before practising.</li><li>Check gold letters carefully.</li><li>Advanced M2 pairs: learn the 4-movers first (A C, C A, W A, W C, A W, C W). Green letters in the memo show where a combined alg is used. Unknown pairs can still be solved with the two normal algs.</li><li>Practise tracing, memo and execution separately.</li><li>Orozco: set Cycle break choice to the shortest alg and an unsolved helper piece (edge BU, corner UBR) is broken into first. That costs no alg, only a skipped slot.</li></ul></div>`;
        function advH() {
          if (ST.em != "m2" || ST.eb != "U") return "";
          const ks = Object.keys(E),
            g1 = [],
            g2 = [],
            g3 = [],
            g4 = [],
            g5 = [],
            g6 = [];
          for (const a of ks)
            for (const c of ks) {
              if (a == c) continue;
              const f = advAlg(a, c);
              if (!f) continue;
              let ok = false,
                sn = 0;
              try {
                const r = rows("e", [
                    [a, 0],
                    [c, 0],
                  ]),
                  std = r.map((x) => x.a.join(" ").replace(/\s+/g, " ").trim()).join(" ");
                sn = len(std);
                ok = "" + run(f, ID) == "" + run(std, ID);
              } catch {}
              const fs_ = (x) => ("EFGH".includes(x) ? "li" : "DLRX".includes(x) ? "lo" : "MNOP".includes(x) ? "ri" : "BJTV".includes(x) ? "ro" : ""),
                A_ = fs_(a),
                C_ = fs_(c),
                it = { a, c, f, ok, sn, n: len(f) };
              if (ADVO.has(a + c)) g1.push(it);
              else if (A_ && A_ == C_) g4.push(it);
              else if (A_ + C_ == "rolo" || A_ + C_ == "loro") g5.push(it);
              else if ("IS".includes(a) || "IS".includes(c)) ("IS".includes(a) ? g2 : g3).push(it);
              else if (A_ || C_) g6.push(it);
              else g1.push(it);
            }
          const row = (x) => {
              const alts = (ADVX[x.a + x.c] || []).filter((v) => v.alg !== x.f);
              const lpE = !!globalThis.LetterPairs ? globalThis.LetterPairs.getEntry(x.a + x.c) : null;
              const cue = lpE && (lpE.emoji || lpE.w) ? `<span class="alg-cue">${lpE.emoji ? esc(lpE.emoji) + " " : ""}${esc(lpE.w || "")}</span>` : "";
              const cleanF = expandRepeats(x.f);
              const hay = (dp(x.a) + dp(x.c) + " " + dp(x.a) + " " + dp(x.c) + " " + E[x.a] + " " + E[x.c] + " " + cleanF + " " + (lpE && lpE.w ? lpE.w : "")).toLowerCase();
              return (
                '<div data-ahay="' + esc(hay) + '" data-acp="' + esc(cleanF) + '"' +
                (alts.length ? ' class="hasalt" role="button" tabindex="0" aria-expanded="false" title="Tap to show or hide alternatives"' : "") +
                '><b class="L" style="min-width:56px;white-space:nowrap">' +
                esc(dp(x.a)) +
                " " +
                esc(dp(x.c)) +
                "</b>" +
                algH(["", x.f, ""], "e") +
                "<small>" +
                E[x.a] +
                " → " +
                E[x.c] +
                " · " +
                x.n +
                " moves" +
                (!x.ok ? ' <span class="no">failed</span>' : "") +
                "</small>" + cue +
                (alts.length
                  ? '<i class="alti" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></i><div class="alts" hidden>' +
                    alts
                      .map((v) => {
                        let vok = false;
                        try {
                          const r = rows("e", [[x.a, 0], [x.c, 0]]),
                            std = r.map((z) => z.a.join(" ").replace(/\s+/g, " ").trim()).join(" ");
                          vok = "" + run(v.alg, ID) == "" + run(std, ID);
                        } catch {}
                        return '<div data-acp="' + esc(expandRepeats(v.alg)) + '"><b class="L">' + esc(v.lab) + "</b>" + algH(["", v.alg, ""], "e") + (!vok ? ' <small class="no">failed</small>' : "") + "</div>";
                      })
                      .join("") +
                    "</div>"
                  : "") +
                "</div>"
              );
            },
            grp = (t, a, o) =>
              a.length
                ? '<details class="advg"' +
                  (o ? " open" : "") +
                  "><summary>" +
                  t +
                  " <small>" +
                  a.length +
                  '</small></summary><div class="cmp rl">' +
                  a.map(row).join("") +
                  "</div></details>"
                : "",
            bad = [...g1, ...g2, ...g3, ...g4, ...g5, ...g6].filter((x) => !x.ok).length;
          return (
            '<h2 id="algSecAdv" class="alg-sh"><span>Advanced M2 pairs</span><button type="button" class="st-btn alg-drl" data-drl="adv-m2">Drill</button></h2><p class="note">One combined alg for a pair of memo letters: 1st letter, then 2nd. Turn it on in Settings under Advanced M2 pairs. ' +
            (bad
              ? '<span class="no">' + bad + " failed verification and are never used.</span>"
              : '<span class="ok">✓ All verified.</span>') +
            "</p>" +
            grp("M-slice pairs", g1, 1) +
            grp("I or S first, then an outer-layer edge", g2) +
            grp("Outer-layer edge first, then I or S", g3) +
            grp("Same face, same ring (inner + inner, outer + outer)", g4) +
            grp("Right face outer edge + left face outer edge", g5) +
            grp("W, C or an easy case with a face edge", g6)
          );
        }
        function parText() {
          const q = parKey("both");
          return (
            {
              m2: "With an odd number of edge targets, do the parity alg between the edges and the corners.",
              op: "With an odd number of edge targets, do the parity alg between the edges and the corners.",
              oz: "With an odd number of targets, do the parity alg once at the very end, after the corners.",
              zo: "With an odd number of edge targets, do the parity alg (an edge three-cycle) once at the very end, after the corners. UL/UB parity skip removes it.",
              mz: mzI().none
                ? "With an odd number of edge targets, memorize normally and do the parity alg (an M2 parity alg followed by a T-perm) once at the very end, after the corners."
                : "With an odd number of edge targets, memorize the edges as if UR and " + mzI().p + " were swapped and the corners as if UFR and UBR were swapped (the solver does this for you), then do the " + mzI().n + " once at the very end.",
            }[q] ||
            "No parity alg. With an odd number of edge targets the Old Pochmann edge perms leave UFR and UBR swapped, so the corners are memorized with those two swapped."
          );
        }
        /* alternatives shown inside an algorithm row (tap the row to show or hide them) */
        const altsOf = (k, e) => {
          if (e.t == "PAR") {
            if (parKey("both") == "mz")
              return Object.keys(MZP)
                .filter((q) => q != (MZP[ST.mzp] ? ST.mzp : "jb"))
                .map((q) => ({ e: { t: "PAR", s: "", m: MZP[q].m, b: "U" }, lab: MZP[q].n }));
            return parKey("both") == "m2" ? parTbl().filter((x) => x !== e).map((x) => ({ e: x, lab: "alt" })) : [];
          }
          if (kOZ(k)) return ((OZALT[k] || {})[e.t] || []).map((a, i) => ({ e: { t: e.t, s: "", m: a, b: "C" }, lab: "alt " + (i + 1) }));
          if (k == "e" && ST.em == "m2")
            return (M2X[e.t] || []).map((a, i) => ({ e: { t: e.t, s: a.s, m: a.m, b: "U" }, lab: "alt " + (i + 1) }));
          if (k == "e" && isEOP() && OPS[e.t]) {
            const cur = opK(e.t);
            return Object.keys(OPS[e.t])
              .filter((q) => q != cur)
              .map((q) => ({ e: { t: e.t, s: OPS[e.t][q], m: OPM[q], b: "B" }, lab: WHYP[q] || q }));
          }
          return [];
        };

        /* ===== Smart-Cube Guided Practice Mode ===== */
        const GuidedPractice = createGuidedPractice({ $, esc, ordR, expandRepeats, dp, isEOZ, isCOZ, toks, len, cKey, ID, ROT, run, getST: () => ST, ent, alg, ozA });
        if (typeof globalThis !== "undefined") globalThis.GuidedPractice = GuidedPractice;

        function refH() {
          const eb = ST.eb,
            cb = ST.cb,
            L = dp,
            g = (k, p) => tbl(k).filter((x) => x.b == (k == "e" ? eb : cb) && (x.t == "PAR") == !!p),
            bad = ["e", "c"].reduce((n, k) => n + g(k).filter((e) => verify(k, e) === false).length, 0),
            row = (k, e) => {
              const al = altsOf(k, e),
                p = e.t == "PAR",
                ps = p ? "" : (k == "e" ? E : Q)[e.t],
                h = p
                  ? e === parAlg(parKey("both"))
                    ? '<small class="ok">used</small>'
                    : ""
                  : k == "e" && opp(e.t)
                    ? '<small class="sw">2nd: ' + esc(L(OPP[e.t])) + "</small>"
                    : "";
              const fullMv = expandRepeats(alg(e).join(" ").replace(/\s+/g, " ").trim());
              const mvN = e.sk ? 0 : len(fullMv);
              const hay = ((p ? "parity" : L(e.t) + " " + e.t) + " " + ps + " " + fullMv).toLowerCase();
              return (
                '<div data-ahay="' + esc(hay) + '"' + (!e.sk && fullMv ? ' data-acp="' + esc(fullMv) + '"' : "") +
                (al.length ? ' class="hasalt" role="button" tabindex="0" aria-expanded="false" title="Tap to show or hide alternatives"' : "") +
                '><b class="L">' +
                (p ? "P" : esc(L(e.t))) +
                "</b>" +
                (e.sk
                  ? '<code class="alg"><span class="s">helper: skipped</span></code>'
                  : kOZ(k) && !p && !(k == "e" && e.t == "A")
                    ? '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">' +
                      algH(alg(e), k) +
                      '<small class="sw">inverse</small>' +
                      algH(ozA(e, k, 1), k) +
                      "</span>"
                    : algH(alg(e), k)) +
                (ps ? "<small>" + ps + (mvN ? " · " + mvN + "m" : "") + "</small>" : mvN ? "<small>" + mvN + "m</small>" : "") +
                h +
                (al.length
                  ? '<i class="alti" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></i><div class="alts" hidden>' +
                    al
                      .map(
                        (x) =>
                          '<div data-acp="' + esc(expandRepeats(alg(x.e).join(" ").replace(/\s+/g, " ").trim())) + '"><b class="L">' +
                          esc(x.lab) +
                          "</b>" +
                          (kOZ(k) && !(k == "e" && x.e.t == "A")
                            ? '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">' +
                              algH(alg(x.e), k) +
                              '<small class="sw">inverse</small>' +
                              algH(ozA(x.e, k, 1), k) +
                              "</span>"
                            : algH(alg(x.e), k)) +
                          (verify(k, x.e) === false ? ' <small class="no">failed</small>' : "") +
                          "</div>",
                      )
                      .join("") +
                    "</div>"
                  : "") +
                "</div>"
              );
            },
            list = (k, a) =>
              a.length
                ? '<div class="cmp rl">' + a.map((e) => row(k, e)).join("") + "</div>"
                : '<p class="note">No algorithms stored for this buffer. Only the defaults (edges DF, corners UBL) have them.</p>';
          return (
            '<div class="alg-bar"><input type="search" id="algSearch" placeholder="Search letter, pair (AW), sticker (UB), move (u2), or word…" autocomplete="off" /><span class="alg-cnt" id="algCnt"></span></div>' +
            '<div class="alg-jumps"><a href="#algSecE">Edges</a>' + (ST.em == "m2" && ST.eb == "U" ? '<a href="#algSecAdv">Adv M2</a>' : "") + '<a href="#algSecC">Corners</a><a href="#algSecP">Parity</a></div>' +
            '<h2 style="margin-top:6px">Algorithms</h2><p class="note">Setup | main | undo. Hold any alg to copy. Edge buffer ' +
            esc(L(eb)) +
            " (" +
            E[eb] +
            "), corner buffer " +
            esc(L(cb)) +
            " (" +
            Q[cb] +
            "). " +
            (bad ? '<span class="no">' + bad + " failed verification.</span>" : '<span class="ok">✓ All verified.</span>') +
            "</p><h2 id=\"algSecE\" class=\"alg-sh\"><span>Edges · " +
            (isEOZ() ? "Orozco" : isEOP() ? "Old Pochmann" : "M2") +
            '</span><button type="button" class="st-btn alg-drl" data-drl="' + (isEOZ() ? "orozco-e" : isEOP() ? "single-op-e" : "single-m2") + '">Drill</button></h2>' +
            list("e", g("e")) +
            (isEOZ()
              ? '<p class="note">Odd letters of the memo: alg as shown. Even letters: its inverse. Q is the helper, so it is skipped but still counts as a slot. A flips UF and UB. A small arrow means the letter has alternative algs: tap the row to show or hide them.</p>'
              : isEOP()
                ? '<p class="note">Setup | T, Ja or Jb | undo. Pick the perm for each target in Settings under OP edge perms. A small arrow means other perms also work for that letter: tap the row to show or hide them.</p>'
                : '<p class="note">2nd: the letter to use when this one is the 2nd of a pair. A small arrow means the letter has alternative algs: tap the row to show or hide them. Choose which one is used in Settings under M2 alternate algs.</p>') +
            advH() +
            '<h2 id="algSecC" class="alg-sh"><span>Corners · ' +
            (isCOZ() ? "Orozco" : "Old Pochmann") +
            '</span><button type="button" class="st-btn alg-drl" data-drl="' + (isCOZ() ? "orozco-c" : "single-op-c") + '">Drill</button></h2>' +
            list("c", g("c")) +
            (isCOZ()
              ? '<p class="note">Odd letters: alg as shown. Even letters: its inverse. B is the helper, so it is skipped but still counts as a slot. N and Q are the corner twists. A small arrow means the letter has alternative algs: tap the row to show or hide them.</p>'
              : "") +
            '<h2 id="algSecP">Parity</h2><p class="note">' +
            parText() +
            "</p>" +
            (parTbl().length ? list("e", parKey("both") == "m2" ? [parAlg("m2")] : parTbl()) : "")
          );
        }
        function rf() {
          $("#rf").innerHTML = refH();
          $("#guideMethod").innerHTML = METH;
          const inp = $("#algSearch");
          if (inp) {
            inp.oninput = () => {
              const q = inp.value.trim().toLowerCase();
              const rowsAll = [...$("#rf").querySelectorAll("[data-ahay]")];
              let shown = 0;
              for (const r of rowsAll) {
                const hit = !q || (r.dataset.ahay || "").includes(q);
                r.hidden = !hit;
                if (hit) shown++;
              }
              $("#rf").querySelectorAll("details.advg").forEach((d) => {
                const anyVis = !!d.querySelector("[data-ahay]:not([hidden])");
                d.hidden = !!q && !anyVis;
                if (q && anyVis) d.open = true;
              });
              if ($("#algCnt")) $("#algCnt").textContent = q ? `${shown} match${shown === 1 ? "" : "es"}` : "";
            };
          }
          const rfEl = $("#rf");
          if (!rfEl._lpBound) {
            rfEl._lpBound = true;
            let lpTimer = 0, lpRow = null, lpX = 0, lpY = 0, lpJustCopied = 0;
            const cancelLp = () => {
              clearTimeout(lpTimer);
              lpTimer = 0;
              if (lpRow) { lpRow.classList.remove("lp"); lpRow = null; }
            };
            rfEl.addEventListener("pointerdown", (ev) => {
              if (ev.button || ev.target.closest("button, input, a, summary")) return;
              const row = ev.target.closest("[data-acp]");
              if (!row) return;
              cancelLp();
              lpRow = row;
              lpX = ev.clientX;
              lpY = ev.clientY;
              row.classList.add("lp");
              lpTimer = setTimeout(async () => {
                const txt = row.dataset.acp || "";
                cancelLp();
                lpJustCopied = Date.now();
                if (!txt) return;
                let ok = false;
                try {
                  await navigator.clipboard.writeText(txt);
                  ok = true;
                } catch {}
                if (navigator.vibrate) { try { navigator.vibrate(25); } catch {} }
                if (!ok && typeof showCopy === "function") showCopy(txt);
                if (window.toast) window.toast(ok ? "Alg copied" : "Copy blocked");
              }, 450);
            });
            rfEl.addEventListener("pointermove", (ev) => {
              if (lpTimer && Math.hypot(ev.clientX - lpX, ev.clientY - lpY) > 10) cancelLp();
            });
            ["pointerup", "pointercancel", "pointerleave"].forEach((n) => rfEl.addEventListener(n, cancelLp));
            rfEl.addEventListener("contextmenu", (ev) => {
              if (ev.target.closest("[data-acp]")) ev.preventDefault();
            });
            rfEl.addEventListener("click", (ev) => {
              if (Date.now() - lpJustCopied < 400) {
                ev.stopPropagation();
                ev.preventDefault();
                return;
              }
            }, true);
          }
          rfEl.onclick = (ev) => {
            const drBtn = ev.target.closest("button.alg-drl");
            if (drBtn && typeof Trainer !== "undefined") {
              Trainer.openFocusDrill([], drBtn.dataset.drl);
            }
          };
        }
        /* heading above the scramble: the method in use, e.g. "M2 + OP", "OP + OP", "M2 + Orozco" */
        function methLabel() {
          const en = { m2: "M2", op: "OP", oz: "Orozco" }[ST.em] || "M2",
            cn = { op: "OP", oz: "Orozco" }[ST.cm] || "OP";
          return ST.meth == "e" ? en + " edges" : ST.meth == "c" ? cn + " corners" : en + " + " + cn;
        }

        function cfg() {
          ST.fs = +$("#fs").value;
          for (const k of ["meth", "em", "cm", "eb", "cb", "sco", "sol", "th", "mem", "grp", "swl", "cr", "par", "mzp", "sl"]) ST[k] = $("#" + k).value;
          ST.ebm = ST.eb;
          ST.cbm = ST.cb;
          if (isEOP()) ST.eb = "B";
          if (isEOZ()) ST.eb = "C";
          if (isCOZ()) ST.cb = "C";
          $("#scM").textContent = methLabel();
          $("#scM").title = "Scramble · " + methLabel();
          for (const k of ["d3", "d2", "ys", "es", "pskip", "cx", "x3", "lt", "mm", "ex", "adv"]) ST[k] = +$("#" + k).checked;
          const sv = $("#sch").value.trim().toUpperCase();
          let m = "";
          if (sv) {
            if (sv.length != 24) m = "Needs exactly 24 letters (you entered " + sv.length + ").";
            else if (/[^A-Z]/.test(sv)) m = "Use letters A–Z only.";
            else if (new Set(sv).size != 24)
              m = "Each letter must appear once. Repeated: " + [...new Set([...sv].filter((c, i) => sv.indexOf(c) != i))].join(" ") + ".";
          }
          if (!m) ST.sch = sv;
          $("#lm").className = "hint" + (m ? " no" : "");
          $("#lm").textContent =
            m ||
            (ST.sch
              ? "Custom lettering is on. Order is Speffz A–X."
              : "Speffz (default). Enter 24 different letters to use your own, in Speffz order.");
          $("#eb").disabled = isEOP() || isEOZ();
          $("#cb").disabled = isCOZ();
          keep("bld-st", ST);
          $("#bw").textContent =
            (ST.meth != "c" && ST.em == "m2" && ST.eb != "U") || (ST.meth != "e" && ST.cm == "op" && ST.cb != "A")
              ? "Algorithms exist only for edge buffer DF and corner buffer UBL. This buffer choice will show an error."
              : "";
          $("#scoH").textContent = odesc(ST.sco);
          $("#solH").textContent = odesc(ST.sol);
          document.documentElement.dataset.theme = ST.th;
          document.documentElement.style.setProperty("--fs", ST.fs + "px");
          $("#fsv").textContent = ST.fs + " px";
          rf();
          if (CUR) {
            try {
              show(solveAll($("#sc").value));
            } catch (e) {
              fail(e);
            }
          }
        }
        const opt = (m) =>
          Object.keys(m)
            .map((l) => '<option value="' + l + '">' + l + " · " + m[l] + "</option>")
            .join("");
        const orOpt = Object.keys(COLN)
          .map(
            (t) =>
              '<optgroup label="' +
              COLN[t] +
              ' on top">' +
              ["F", "R", "B", "L", "U", "D"]
                .filter((f) => f != t && f != OPF[t])
                .map((f) => '<option value="' + t + ":" + f + '">' + COLN[f] + " front</option>")
                .join("") +
              "</optgroup>",
          )
          .join("");
        $("#sco").innerHTML = orOpt;
        $("#sol").innerHTML = orOpt;
        $("#eb").innerHTML = opt(E);
        $("#cb").innerHTML = opt(Q);
        $("#mzp").innerHTML = Object.keys(MZP)
          .map((k) => '<option value="' + k + '">' + MZP[k].n + " · " + esc(cmb(alg({ t: "PAR", s: "", m: MZP[k].m }))) + "</option>")
          .join("");
        $("#par").innerHTML = DB.e
          .filter((x) => x.t == "PAR" && x.b == "U")
          .map((e, i) => '<option value="' + i + '">' + (i + 1) + " · " + esc(cmb(alg(e))) + "</option>")
          .join("");
        for (const k of ["meth", "em", "cm", "eb", "cb", "sco", "sol", "th", "mem", "grp", "swl", "cr", "par", "mzp", "sl"])
          $("#" + k).value = k == "eb" ? ST.ebm || ST.eb : k == "cb" ? ST.cbm || ST.cb : ST[k];
        $("#eb").disabled = isEOP() || isEOZ();
        $("#cb").disabled = isCOZ();
        for (const k of ["d3", "d2", "ys", "es", "pskip", "cx", "x3", "lt", "mm", "ex", "adv"]) $("#" + k).checked = !!ST[k];
        $("#sch").value = ST.sch;
        $("#fs").value = ST.fs;
        document.documentElement.dataset.theme = ST.th;
        $$("#g select,#g input").forEach((x) => { if (!x.closest("#b_scSec")) x.onchange = cfg; });
        const opDraw = () => {
          $("#opList").innerHTML = Object.keys(OPS)
            .map(
              (l) =>
                '<label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:3px 0"><span>' +
                esc(dp(l)) +
                " · " +
                E[l] +
                '</span><select data-op="' +
                l +
                '" style="width:auto;max-width:65%">' +
                ["T", "A", "B"]
                  .filter((p) => p in OPS[l])
                  .map(
                    (p) =>
                      '<option value="' +
                      p +
                      '"' +
                      (p == opK(l) ? " selected" : "") +
                      ">" +
                      OPN[p] +
                      " · " +
                      (OPS[l][p] || "no setup") +
                      "</option>",
                  )
                  .join("") +
                "</select></label>",
            )
            .join("");
        };
        const m2Alg = (a) => [a.s && a.s.trim(), a.m.trim()].filter(Boolean).join(" | ").replace(/\s+/g, " "),
          m2Draw = () => {
            const lab = (l, x) => '<label class="m2r"><span>' + l + "</span>" + x + "</label>";
            $("#m2List").innerHTML = Object.keys(M2X)
              .map((l) => {
                const cur = +((ST.m2x || {})[l] || 0),
                  def = ent0("e", l);
                return lab(
                  esc(dp(l)) + " · " + E[l],
                  '<select data-m2="' +
                    l +
                    '"><option value="0"' +
                    (cur ? "" : " selected") +
                    ">Standard · " +
                    esc(m2Alg({ s: def.s, m: def.m })) +
                    "</option>" +
                    M2X[l]
                      .map(
                        (a, i) =>
                          '<option value="' +
                          (i + 1) +
                          '"' +
                          (cur == i + 1 ? " selected" : "") +
                          ">Alt " +
                          (i + 1) +
                          " · " +
                          esc(m2Alg(a)) +
                          "</option>",
                      )
                      .join("") +
                    "</select>",
                );
              })
              .join("") +
              '<div class="note" style="margin-top:8px"><b>Advanced M2 pair variants (u2 vs D2)</b></div>' +
              Object.keys(ADVX)
                .map((k) => {
                  const cur = +((ST.advx || {})[k] || 0);
                  return lab(
                    esc(dp(k[0]) + " " + dp(k[1])) + " · " + E[k[0]] + "→" + E[k[1]],
                    '<select data-advx="' +
                      k +
                      '">' +
                      ADVX[k]
                        .map((v, i) => '<option value="' + i + '"' + (cur == i ? " selected" : "") + ">" + esc(v.lab + " · " + v.alg) + "</option>")
                        .join("") +
                      "</select>",
                  );
                })
                .join("");
          };
        $("#m2Set").ontoggle = m2Draw;
        $("#m2List").onchange = (e) => {
          if (e.target.dataset.advx) {
            const k = e.target.dataset.advx;
            ST.advx = { ...ST.advx, [k]: +e.target.value };
            cfg();
            return;
          }
          const l = e.target.dataset.m2;
          if (!l) return;
          ST.m2x = { ...ST.m2x, [l]: +e.target.value };
          cfg();
        };
        $("#m2Rst").onclick = () => {
          ST.m2x = {};
          ST.advx = {};
          m2Draw();
          cfg();
        };
        $("#opSet").ontoggle = opDraw;
        $("#opList").onchange = (e) => {
          const l = e.target.dataset.op;
          if (!l) return;
          ST.opp = { ...ST.opp, [l]: e.target.value };
          cfg();
        };
        $("#opRst").onclick = () => {
          ST.opp = {};
          opDraw();
          cfg();
        };
        $("#sch").oninput = cfg;


        /* ===== Scramble filter controls ===== */
        if ($("#fltPresets")) {
          $("#fltPresets").innerHTML = BLDFilter.PRESETS.map(
            (p) => `<button type="button" class="flt-chip" data-pr="${p.id}" title="${esc(p.tip)}">${esc(p.label)}</button>`,
          ).join("");
          $("#fltPresets").onclick = (e) => {
            const b = e.target.closest("button[data-pr]");
            if (!b) return;
            const id = b.dataset.pr;
            ST.flt = ST.flt && ST.flt.preset === id && ST.flt.on ? BLDFilter.defaultFilter() : BLDFilter.applyPreset(id);
            keep("bld-st", ST);
            syncFltUI();
            if (ST.flt.on) rnd();
          };
        }
        function syncFltUI() {
          const f = (ST.flt = BLDFilter.sanitizeFilter(ST.flt));
          if ($("#fltPresets")) {
            $("#fltPresets").querySelectorAll("button[data-pr]").forEach((b) => {
              const on = !!f.on && f.preset === b.dataset.pr;
              b.classList.toggle("on", on);
              b.setAttribute("aria-pressed", String(on));
            });
          }
          if (!$("#fltOn")) return;
          $("#fltOn").checked = !!f.on;
          $("#fltPar").value = f.parity;
          $("#fltTw").value = f.twists;
          $("#fltFl").value = f.flips;
          $("#fltEb").value = f.eBrk;
          $("#fltCb").value = f.cBrk;
          $("#fltScp").value = f.injectScope;
          $("#fltMin").value = f.minT;
          $("#fltMax").value = f.maxT;
          $("#fltInj").value = f.inject;
          const sum = $("#fltSum");
          if (sum) {
            sum.textContent = BLDFilter.describe(f);
            sum.classList.toggle("on", BLDFilter.isActive(f));
          }
        }
        function readFltUI(keepPreset) {
          ST.flt = BLDFilter.sanitizeFilter({
            on: $("#fltOn").checked,
            parity: $("#fltPar").value,
            twists: $("#fltTw").value,
            flips: $("#fltFl").value,
            eBrk: $("#fltEb").value,
            cBrk: $("#fltCb").value,
            injectScope: $("#fltScp").value,
            minT: $("#fltMin").value,
            maxT: $("#fltMax").value,
            inject: $("#fltInj").value,
            preset: keepPreset ? ((ST.flt && ST.flt.preset) || "") : "",
          });
          keep("bld-st", ST);
          syncFltUI();
        }
        if ($("#fltBox")) {
          syncFltUI();
          $("#fltBox").addEventListener("change", (e) => readFltUI(e.target && e.target.id === "fltOn"));
          $("#fltBox").addEventListener("input", (e) => {
            if (e.target.matches("#fltMin,#fltMax,#fltInj")) readFltUI(false);
          });
          $("#fltReset").onclick = () => {
            ST.flt = BLDFilter.defaultFilter();
            keep("bld-st", ST);
            syncFltUI();
          };
          $("#fltCancel").onclick = () => {
            if (fltCancelFn) fltCancelFn();
          };
        }

        /* ===== settings redesign ===== */
        (() => {
          const g = $("#g"),
            SPF = "ABCDEFGHIJKLMNOPQRSTUVWX",
            V3 = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
          const key = (v) => Object.keys(V3).find((k) => V3[k] + "" == v + ""),
            cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
          const orient = (v) => {
            const [t, f] = (v || "U:F").split(":"),
              r = key(cr(V3[t], V3[f]));
            return { U: t, F: f, R: r, B: OPF[f], L: OPF[r], D: OPF[t] };
          };
          const cubeSvg = (v) => {
            const o = orient(v);
            return (
              '<svg viewBox="0 0 60 62" width="64" height="66" aria-hidden="true" stroke="#07070a" stroke-width="2" stroke-linejoin="round"><polygon points="30,4 54,17 30,30 6,17" fill="' +
              COL[o.U] +
              '"/><polygon points="6,17 30,30 30,58 6,45" fill="' +
              COL[o.F] +
              '"/><polygon points="30,30 54,17 54,45 30,58" fill="' +
              COL[o.R] +
              '"/></svg>'
            );
          };
          const FACES = [
              ["U", 1, 0, 0],
              ["L", 0, 1, 4],
              ["F", 1, 1, 8],
              ["R", 2, 1, 12],
              ["B", 3, 1, 16],
              ["D", 1, 2, 20],
            ],
            PAT = [0, 0, 1, 3, -1, 1, 3, 2, 2];
          const net = () => {
            const sc = ST.sch || SPF,
              o = orient(ST.sol);
            return (
              '<div class="st-net">' +
              FACES.map(
                ([f, x, y, b]) =>
                  '<div class="st-nf" style="grid-column:' +
                  (x + 1) +
                  ";grid-row:" +
                  (y + 1) +
                  '">' +
                  PAT.map((p) => '<i style="background:' + COL[o[f]] + '">' + (p < 0 ? "" : sc[b + p]) + "</i>").join("") +
                  "</div>",
              ).join("") +
              "</div>"
            );
          };
          g.querySelectorAll("select[data-seg]").forEach((sel) => {
            const d = document.createElement("div");
            d.className = "seg";
            d.setAttribute("role", "group");
            d.setAttribute("aria-label", sel.dataset.label || sel.closest(".st-f").querySelector("b").textContent);
            sel.after(d);
            d.innerHTML = [...sel.options]
              .map((o) => '<button type="button" data-o="' + o.value + '">' + o.textContent + "</button>")
              .join("");
            d.onclick = (e) => {
              const b = e.target.closest("button");
              if (!b || sel.value == b.dataset.o) return;
              sel.value = b.dataset.o;
              sel.dispatchEvent(new Event("change", { bubbles: true }));
            };
            sel._seg = d;
          });
          for (const [id, m, def] of [
            ["eb", E, "U"],
            ["cb", Q, "A"],
          ]) {
            [...$("#" + id).options].forEach((o) => {
              if (o.value == def) o.textContent += " ✓";
            });
          }
          let tm;
          const flash = () => {
            const p = $("#b_svp");
            p.textContent = "Saved ✓";
            p.classList.add("on");
            clearTimeout(tm);
            tm = setTimeout(() => {
              p.textContent = "Auto-saved";
              p.classList.remove("on");
            }, 1400);
          };
          const grp = (s) => s.replace(/(.{4})(?=.)/g, "$1 ");
          function upd() {
            const s = ST;
            document.documentElement.style.setProperty("--fs", $("#fs").value + "px");
            $("#fsv").textContent = $("#fs").value + " px";
            g.querySelectorAll("select[data-seg]").forEach((x) =>
              [...x._seg.children].forEach((b) => {
                const on = b.dataset.o == x.value;
                b.classList.toggle("on", on);
                b.setAttribute("aria-pressed", on);
              }),
            );
            const st = (id, used, ok) => {
              const e = $("#" + id);
              e.className = !used ? "" : ok ? "ok" : "no";
              e.textContent = !used ? "Not used with this method." : ok ? "✓ Supported" : "⚠ No algorithms stored, will error.";
            };
            st("ebS", s.meth != "c", s.eb == "U" || s.em != "m2");
            st("cbS", s.meth != "e", s.cb == "A" || s.cm == "oz");
            $("#sum1").textContent =
              [
                s.meth != "c" && "Edges " + { m2: "M2", op: "OP", oz: "Orozco" }[s.em],
                s.meth != "e" && "Corners " + { op: "OP", oz: "Orozco" }[s.cm],
              ]
                .filter(Boolean)
                .join(" · ") +
              " · " +
              [s.meth != "c" && E[s.eb], s.meth != "e" && Q[s.cb]].filter(Boolean).join(" / ");
            const on = (v) => {
              const [t, f] = v.split(":");
              return COLN[t] + " / " + COLN[f];
            };
            $("#ocS").innerHTML = cubeSvg(s.sco);
            $("#ocV").innerHTML = cubeSvg(s.sol);
            $("#sum2").textContent = on(s.sol) + (s.sco == s.sol ? "" : " (scr " + on(s.sco) + ")");
            const v = $("#sch").value.trim().toUpperCase();
            $("#lCur").textContent = grp(s.sch || SPF);
            $("#sum3").textContent = s.sch ? "Custom" : "Speffz";
            $("#lRest").disabled = !s.sch && !v;
            $("#lCnt").textContent = v
              ? v.length + "/24 letters · " + new Set(v).size + " unique"
              : (s.sch ? "Custom" : "Speffz") + " · 24 unique letters";
            $("#lNet").innerHTML = net();
            $("#sum4").textContent =
              (s.grp == "pair" ? "Pairs" : "Single") + " · Letters " + (s.lt ? "on" : "off") + " · Memo " + (s.mm ? "on" : "off");
            $("#memW").classList.toggle("st-off", !s.lt);
            $("#cxw").hidden = !s.cx;
            $("#esw").classList.toggle("st-off", s.em != "op");
            $("#opSet").hidden = s.em != "op";
            $("#advW").classList.toggle("st-off", s.em != "m2");
            $("#m2Set").hidden = s.em != "m2";
            $("#pskW").classList.toggle("st-off", s.meth != "both" || s.cm == "oz");
            $("#par")
              .closest("label")
              .classList.toggle("st-off", !(s.em == "m2" && (s.cm == "op" || s.meth == "e")));
            $("#mzpW").classList.toggle("st-off", !(s.em == "m2" && s.cm == "oz" && s.meth == "both"));
            $("#ebN").textContent =
              s.em == "op"
                ? "Old Pochmann edges always use buffer UR."
                : s.em == "oz"
                  ? "Orozco always uses edge buffer UF (C)."
                  : "Algorithms stored for DF only.";
            $("#cbN").textContent = s.cm == "oz" ? "Orozco always uses corner buffer UFR (C)." : "Algorithms stored for UBL (A) only.";
            $("#emN").textContent = {
              m2: "Buffer DF. Setup | M2 | undo for each target.",
              op: "Buffer UR. Setup | T-perm, Ja or Jb | undo for each target.",
              oz: "Buffer UF, helper BU. Every target is a three-cycle commutator.",
            }[s.em];
            $("#cmN").textContent = {
              op: "Buffer UBL. Setup | Y-perm | undo for each target.",
              oz: "Buffer UFR, helper UBR. Every target is a three-cycle commutator.",
            }[s.cm];
            $("#parN").textContent = s.meth == "both" ? "Parity: " + parText() : "";
            $("#sum5").textContent = $("#fs").value + " px" + (s.cx ? " · cancel" : "") + (s.ex ? "" : " · hidden");
            $("#sum6").textContent =
              (s.th == "dark" ? "Dark" : "Light") + " · " + [s.d3 && "3D", s.d2 && "net", s.x3 && "player"].filter(Boolean).join(", ");
          }
          g.addEventListener("change", () => {
            upd();
            flash();
          });
          g.addEventListener("input", (e) => {
            upd();
            if (e.target.id == "sch") flash();
          });
          $("#sameO").onclick = () => {
            $("#sol").value = $("#sco").value;
            $("#sol").dispatchEvent(new Event("change", { bubbles: true }));
          };
          $("#lEdit").onclick = () => {
            const b = $("#lBox");
            b.hidden = !b.hidden;
            $("#lEdit").textContent = b.hidden ? "Edit" : "Done";
            if (!b.hidden) $("#sch").focus();
          };
          $("#lRest").onclick = () => {
            $("#sch").value = "";
            $("#sch").dispatchEvent(new Event("input", { bubbles: true }));
          };
          $("#rstAsk").onclick = () => {
            $("#rstAsk").hidden = true;
            $("#rstBox").hidden = false;
          };
          $("#rstNo").onclick = () => {
            $("#rstAsk").hidden = false;
            $("#rstBox").hidden = true;
          };
          upd();
        })();
        let CV = "s";
        const SP = {};
        function goV(v) {
          SP[CV] = root ? root.scrollTop : scrollY;
          if (v == "a" && !(AS && AS.key == aKey())) SP.a = 0;
          $$("nav button").forEach((x) => x.classList.toggle("on", x.dataset.v == v));
          ["s", "d", "g", "a"].forEach((k) => ($("#" + k).hidden = k != v));
          if (v == "d") rf();
          if (v == "a") aOpen();
          CV = v;
          if (root && root.scrollTo) root.scrollTo(0, SP[v] || 0); else scrollTo(0, SP[v] || 0);
        }
        $$("nav button").forEach((b) => (b.onclick = () => goV(b.dataset.v)));
        let GUIDE = "method";
        document.querySelectorAll("[data-guide]").forEach(
          (b) =>
            (b.onclick = () => {
              GUIDE = b.dataset.guide;
              document.querySelectorAll("[data-guide]").forEach((x) => x.classList.toggle("on", x === b));
              $("#guideMethod").hidden = GUIDE != "method";
              $("#guideAlg").hidden = GUIDE != "alg";
              if ($("#guideTrain")) $("#guideTrain").hidden = GUIDE != "train";
              if ($("#guidePairs")) $("#guidePairs").hidden = GUIDE != "pairs";
              if (GUIDE == "alg") rf();
              if (GUIDE == "train" && typeof Trainer !== "undefined") Trainer.render();
              if (GUIDE == "pairs" && !!globalThis.LetterPairs) globalThis.LetterPairs.render();
              if (root && root.scrollTo) root.scrollTo(0, 0);
            }),
        );
        function showCopy(t) {
          let d = $("#cpf");
          if (!d) {
            d = document.createElement("div");
            d.id = "cpf";
            d.style.cssText =
              "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:20;background:var(--panel);border:1.5px solid var(--border);border-radius:18px;padding:12px;display:grid;gap:8px";
            d.innerHTML =
              '<div class="note">Copy failed. Select the text below and copy it manually.</div><textarea readonly rows="6"></textarea><button>Close</button>';
            document.body.appendChild(d);
            d.querySelector("button").onclick = () => {
              d.style.display = "none";
            };
          }
          d.style.display = "grid";
          const a = d.querySelector("textarea");
          a.value = t;
          a.focus();
          a.select();
        }
        async function copy(b) {
          const t = COPY[b.dataset.cp];
          if (!b.hasAttribute("aria-label")) b.setAttribute("aria-label", b.textContent.trim() || "Copy");
          if (!b.title) b.title = b.getAttribute("aria-label");
          let ok = false;
          try {
            await navigator.clipboard.writeText(t);
            ok = true;
          } catch {}
          if (!ok) {
            try {
              const a = document.createElement("textarea");
              a.value = t;
              a.style.cssText = "position:fixed;top:0;left:0;opacity:0";
              document.body.appendChild(a);
              a.focus();
              a.select();
              ok = document.execCommand("copy");
              a.remove();
            } catch {}
          }
          if (!ok) showCopy(t);
          b.dataset.st = ok ? "ok" : "err";
          if (window.toast) window.toast(ok ? "Copied" : "Copy failed");
          if (ok && navigator.vibrate) navigator.vibrate(25);
          clearTimeout(b._t);
          b._t = setTimeout(() => b.removeAttribute("data-st"), 1400);
        }
        $("#go").onclick = go;
        $("#scCopy").onclick = (e) => {
          const b = e.currentTarget,
            t = $("#sc").value.trim();
          if (!t) {
            $("#er").textContent = "Enter a scramble first.";
            return;
          }
          COPY.push(t);
          b.dataset.cp = COPY.length - 1;
          copy(b);
        };
        $("#sc").onkeydown = (e) => {
          if (e.key == "Enter" && !e.shiftKey) {
            e.preventDefault();
            go();
          }
        };
        $("#rst").onclick = () => {
          try {
            Store.remove("bld-st");
            Store.remove("bld-cs");
            Store.remove("bld-pt");
          } catch {}
          location.reload();
        };
        $("#b_rn").onclick = rnd;
        $("#pv").onclick = prevScr;
        $("#sc").addEventListener("input", updPrev);
        $("#tm").onclick = () => {
          try {
            if (window.send) window.send("b");
            else if (window.toast) window.toast("Open the full app to use To Timer");
          } catch (e) {}
        };
        $("#stp").onchange = () => {
          ST.st = $("#stp").value;
          keep("bld-st", ST);
          stp();
        };
        stp();
        $("#cl").onclick = () => {
          $("#sc").value = "";
          if (typeof SolverScrambleTracker !== "undefined") SolverScrambleTracker.reset("");
          $("#sc").focus();
        };
        $("#res").onclick = (e) => {
          if (e.target.closest("summary button")) e.preventDefault();
          if (e.target.closest("[data-psk]")) {
            const on = !$("#pskip").checked;
            $("#pskip").checked = on;
            cfg();
            if (window.toast) window.toast("UL/UB parity skip " + (on ? "on" : "off"));
            return;
          }
          if (e.target.closest("button[data-def]")) {
            try {
              show(solveAll($("#sc").value));
            } catch (x) {
              fail(x);
            }
            return;
          }
          {
            const wb = e.target.closest(".cmp>div.why");
            if (wb) {
              wb.hidden = true;
              const pr = wb.previousElementSibling;
              if (pr) {
                pr.setAttribute("aria-expanded", "false");
                pr.classList.remove("wo");
              }
              return;
            }
            const row = e.target.closest(".cmp>div[data-k]");
            if (row && !e.target.closest("button")) {
              const w = row.nextElementSibling;
              if (w && w.classList.contains("why")) {
                w.hidden = !w.hidden;
                row.setAttribute("aria-expanded", String(!w.hidden));
                row.classList.toggle("wo", !w.hidden);
              }
            }
          }
          const g = e.target.closest("button[data-go]");
          if (g) return goV(g.dataset.go);
          const b = e.target.closest("button[data-cp]");
          if (b) return copy(b);
          const r = e.target.closest("[data-k]");
          if (r && CUR) {
            const k = r.dataset.k,
              i = +r.dataset.i,
              m = k == "e" ? E : Q,
              x = i < 0 ? null : (k == "e" ? CUR.e : CUR.c)[i];
            HL = x ? [at(m[r.dataset.w == "t" ? x.t : x.u]), at(m[k == "e" ? ST.eb : ST.cb])] : [];
            if (x && r.dataset.cm) {
              const y = (k == "e" ? CUR.e : CUR.c)[i + 1];
              if (y) HL = [at(m[x.t]), at(m[y.t]), at(m[k == "e" ? ST.eb : ST.cb])];
            }
            if (HL.length) {
              const T = { F: [-20, 0], R: [-20, -90], B: [-20, 180], L: [-20, 90], U: [-70, 0], D: [70, 0] }[FN[HL[0]]];
              if (T) {
                const n = (v, t) => v + (((((t - v) % 360) + 540) % 360) - 180);
                rx = n(rx, T[0]);
                ry = n(ry, T[1] - 25);
                const cu = $("#cu");
                cu.classList.add("spin");
                clearTimeout(window.spT);
                window.spT = setTimeout(() => cu.classList.remove("spin"), 700);
              }
            }
            cubes();
          }
        };
        document.addEventListener(
          "toggle",
          (e) => {
            const d = e.target;
            if (d.classList && d.classList.contains("col") && d.dataset.id) {
              CS[d.dataset.id] = d.open ? 0 : 1;
              keep("bld-cs", CS);
            }
          },
          true,
        );
        function updSw() {
          const m = ST.d3 && ST.d2 ? "b" : ST.d3 ? "3" : ST.d2 ? "2" : "";
          document.querySelectorAll("#cvSw button").forEach((b) => {
            const on = b.dataset.m == m;
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", on);
          });
        }
        $("#cvSw").onclick = (e) => {
          const b = e.target.closest("button");
          if (!b) return;
          e.preventDefault();
          const m = b.dataset.m;
          ST.d3 = m != "2" ? 1 : 0;
          ST.d2 = m != "3" ? 1 : 0;
          keep("bld-st", ST);
          $("#d3").checked = !!ST.d3;
          $("#b_d2").checked = !!ST.d2;
          $("#d3").dispatchEvent(new Event("input", { bubbles: true }));
          cubes();
        };
        $("#cvh").onclick = () => {
          rx = -25;
          ry = -35;
          $("#cu").style.transform = "rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
        };
        let dg = null;
        $("#sc3").onpointerdown = (e) => {
          dg = [e.clientX, e.clientY];
          e.target.setPointerCapture?.(e.pointerId);
        };
        $("#sc3").onpointermove = (e) => {
          if (!dg) return;
          ry += (e.clientX - dg[0]) * 0.6;
          rx -= (e.clientY - dg[1]) * 0.6;
          dg = [e.clientX, e.clientY];
          $("#cu").style.transform = "rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
        };
        $("#sc3").onpointerup = () => (dg = null);
        // Swipe left/right to move between Solver, Guide and Settings. In All memos, swipe right returns to Solver.
        const TABS = ["s", "d", "g"];
        let swipeStart = null;
        document.addEventListener(
          "touchstart",
          (e) => {
            if (e.touches.length !== 1 || e.target.closest("textarea,input,select,button,header,#sc3,.x3s,#x3m,.seg,pre,code")) {
              swipeStart = null;
              return;
            }
            swipeStart = [e.touches[0].clientX, e.touches[0].clientY];
          },
          { passive: true },
        );
        document.addEventListener(
          "touchend",
          (e) => {
            if (!swipeStart) return;
            const dx = e.changedTouches[0].clientX - swipeStart[0],
              dy = e.changedTouches[0].clientY - swipeStart[1];
            swipeStart = null;
            if (Math.abs(dx) < 75 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
            if (CV == "a") {
              if (dx > 0) goV("s");
              return;
            }
            const i = TABS.indexOf(CV) + (dx < 0 ? 1 : -1);
            if (i >= 0 && i < TABS.length) {
              goV(TABS[i]);
              scrollTo(0, 0);
            }
          },
          { passive: true },
        );

        const Trainer = createTrainer({ $, esc, getST: () => ST, getCUR: () => CUR, ADVO, COL, E, Q, ID, S, OPF, OPN, OPP, advAlg, alg, algH, at, dp, ent, expandRepeats, go, goV, inv, len, memo, olab, opK, opp, ozA, pairs, perm, rotFor, rows, run, show, verify });

        /* ===== All memos tab (added). Reuses the solver's own trace, algorithms and verifier. ===== */
        const CAP = 20000;
        let AS = null,
          AT = "e",
          AO = "mv",
          AN = { e: 25, c: 25 },
          LEN = {};
        const aKey = () =>
          [
            $("#sc").value,
            ST.sco,
            ST.sol,
            ST.sch,
            ST.eb,
            ST.cb,
            ST.grp,
            ST.meth,
            ST.em,
            ST.cm,
            ST.mzp,
            JSON.stringify(ST.opp),
            ST.pskip,
            JSON.stringify(ST.m2x),
            JSON.stringify(ST.advx),
            ST.adv,
          ].join("|");
        function aLen(k, u) {
          const q = k + u;
          if (!(q in LEN)) {
            const e = ent(k, u);
            LEN[q] = e ? len(alg(e).join(" ")) : 999;
          }
          return LEN[q];
        }
        function aGen(c0, m, buf, k) {
          const ks = Object.keys(m),
            b = at(m[buf]),
            pb = pc(b),
            pos = {},
            P2L = {},
            SWP = {},
            out = [];
          let over = 0;
          ks.forEach((l) => {
            pos[l] = at(m[l]);
            P2L[pos[l]] = l;
          });
          /* Pre-sort break candidates by ascending alg move cost so shortest/cheapest memos are explored first even when capped */
          const L = ks
              .filter((l) => pc(pos[l]) != pb)
              .sort((a, z) => (k ? aLen(k, a) - aLen(k, z) : 0) || (a < z ? -1 : 1)),
            sp = (l) => SWP[l] || (SWP[l] = sw(m[buf], m[l]));
          const rec = (c, q) => {
            if (over || q.length > 40) return;
            const h = c[b];
            if (pc(h) != pb) {
              const t = P2L[h];
              rec(app(c, sp(t)), q.concat([[t, 0]]));
              return;
            }
            const u = L.filter((l) => c[pos[l]] != pos[l]);
            if (!u.length) {
              if (out.length >= CAP) over = 1;
              else out.push(q);
              return;
            }
            for (const t of u) rec(app(c, sp(t)), q.concat([[t, 1]]));
          };
          rec(c0, []);
          return { out, over };
        }
        const aMv = (k, q) => {
          const L = q.map(([t], i) => aLen(k, k == "e" && i % 2 && opp(t) ? OPP[t] : t));
          if (k != "e" || !advOn()) return L.reduce((a, c) => a + c, 0);
          let n = 0;
          for (let i = 0; i < q.length; i += 2) {
            const s = L[i] + (L[i + 1] || 0),
              f = q[i + 1] && advAlg(q[i][0], q[i + 1][0]);
            n += f ? len(f) : s;
          }
          return n;
        };
        const aTxt = (q) => {
          const n = nG(),
            a = q.map(([t, br]) => (br ? "*" : "") + dp(t)),
            o = [];
          for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n).join(""));
          return o.join(" ");
        };
        const cs = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
        function aSortAll() {
          for (const k of ["e", "c"]) AS[k].L.sort((x, y) => (AO == "az" ? cs(x.az, y.az) : x.mv - y.mv || x.br - y.br || cs(x.az, y.az)));
        }
        function aBuild() {
          const st = $("#aSt");
          try {
            const t = $("#sc").value;
            if (!t.trim()) throw Error("Enter a scramble in the Solver tab first.");
            const bd = badTok(t);
            if (bd) throw Error('Invalid move "' + bd + '" in the scramble.');
            const rs = rotFor(ST.sco),
              c0 = frame(run(rs + " " + t + " " + inv(rs), ID), ST.sol)[1],
              uE = ST.meth != "c",
              uC = ST.meth != "e";
            LEN = {};
            const sk = uE && uC && skipOn(c0),
              cw = uE && uC && isEOP() && isCOZ() && memo(c0, E, ST.eb).length % 2 == 1,
              mz = uE && uC && mzOn() && memo(c0, E, ST.eb).length % 2 == 1,
              mk = (use, m, buf, k) => {
                if (!use) return { L: [{ q: [], mv: 0, br: 0, az: "" }], over: 0 };
                const g = aGen(
                  k == "e" && mz ? relab(c0, sw("UR", mzI().p)) : k == "e" && sk ? skipC(c0) : k == "c" && mz ? relab(c0, sw("UFR", "UBR")) : k == "c" && cw ? app(c0, sw("UFR", "UBR")) : c0,
                  m,
                  buf,
                  k,
                );
                return {
                  over: g.over,
                  L: g.out.map((q) => ({ q, mv: aMv(k, q), br: q.filter((x) => x[1]).length, az: q.map((x) => x[0]).join("") })),
                };
              };
            AS = { key: aKey(), c0, uE, uC, skip: sk, csw: cw, mz, e: mk(uE, E, ST.eb, "e"), c: mk(uC, Q, ST.cb, "c") };
            aSortAll();
            AS.sel = { e: AS.e.L[0], c: AS.c.L[0] };
            AN = { e: 25, c: 25 };
            return true;
          } catch (e) {
            AS = null;
            $("#aSc").textContent = "";
            st.className = "note no";
            st.textContent = e.message;
            $("#aSel").innerHTML = $("#aList").innerHTML = "";
            return false;
          }
        }
        function aPanel() {
          const A = AS,
            el = $("#aSel");
          try {
            const se = A.sel.e,
              sc = A.sel.c,
              er = A.uE ? rows("e", se.q) : [],
              ex = exRows(er),
              cr = A.uC ? rows("c", sc.q) : [];
            let par = null;
            if (A.mz || needPar(A.uE, A.uC, er.length % 2, cr.length)) {
              const p = ent("e", "PAR");
              if (!p || !p.m) throw Error("No parity algorithm for this buffer.");
              par = { t: "PAR", u: "PAR", a: alg(p) };
            }
            const sq = (parLast() ? [...ex, ...cr, ...(par ? [par] : [])] : [...ex, ...(par ? [par] : []), ...cr]).map((r) =>
                r.a.join(" ").replace(/\s+/g, " ").trim(),
              ),
              s = run(sq.join(" "), A.c0),
              mv = sq.reduce((n, a) => n + len(a), 0),
              ok = ID.every((i) => {
                const n = S[i][0].filter((v) => v).length;
                if (n == 1) return s[i] == i;
                if (n == 2) {
                  if (!A.uE) return 1;
                  if (!A.uC && par && !isEOZ() && (pc(i) == pc(at("UB")) || pc(i) == pc(at("UL")))) return 1;
                  return s[i] == i;
                }
                return !A.uC || s[i] == i;
              }),
              E_ = ex
                .map((r) => cmb(r.a))
                .filter(Boolean)
                .join("\n"),
              C_ = cr
                .map((r) => cmb(r.a))
                .filter(Boolean)
                .join("\n"),
              P_ = par ? cmb(par.a) : "",
              ALL = (parLast() ? [E_, C_, P_] : [E_, P_, C_]).filter(Boolean).join("\n\n"),
              MT = [A.uE && "Edges: " + pairs(er, nG()), A.uC && "Corners: " + pairs(cr, nG()), par && "Parity: Yes"]
                .filter(Boolean)
                .join("\n"),
              rk = (k) => A[k].L.indexOf(A.sel[k]) + 1;
            el.innerHTML =
              '<div class="seq"><div class="' +
              (ok ? "ok" : "no") +
              '" style="font-weight:700">' +
              (ok ? "✓ Verified: solves the cube" : "✗ Verification failed") +
              " · " +
              mv +
              " moves</div>" +
              '<div class="note">Selected: ' +
              (A.uE ? "edge #" + rk("e") : "") +
              (A.uE && A.uC ? " + " : "") +
              (A.uC ? "corner #" + rk("c") : "") +
              "</div>" +
              (A.uE ? memoLineH(er, "e") : "") +
              (A.uC ? memoLineH(cr, "c") : "") +
              (par ? red("Parity", "Yes") : "") +
              (A.skip ? red("Parity", "Skipped · edges memorized with UL and UB swapped") : "") +
              (A.mz ? red("Parity", mzI().n + " at the end · edges memorized with UR and " + mzI().p + " swapped, corners with UFR and UBR swapped") : "") +
              (A.csw ? red("Parity", "None · corners memorized with UFR and UBR swapped") : "") +
              '<div class="abar"><button data-cp="' +
              cp(MT) +
              '">Copy memo</button><button class="p" id="aSee">See in Solver</button></div>' +
              "<details><summary>Execution</summary>" +
              (A.uE ? "<h3>Edges</h3>" + sect(ex, "e") : "") +
              (parLast() ? "" : par ? "<h3>Parity</h3>" + cmpH([par], "e") : "") +
              (A.uC ? "<h3>Corners</h3>" + sect(cr, "c") : "") +
              (parLast() && par ? "<h3>Parity</h3>" + cmpH([par], "e") : "") +
              '<h3>Complete execution sequence <button class="mcp sm" data-cp="' +
              cp(fullSeq(ALL)) +
              '">Copy</button></h3><details class="ces"><summary>Show sequence</summary><p class="note">Order: ' +
              (parLast() ? "edges → corners" + (par ? " → parity" : "") : "edges → " + (par ? "parity → " : "") + "corners") +
              '. One algorithm per line, blank line between parts. Copy adds the scramble first, then the rotation if needed.</p><code class="alg full">' +
              esc(ALL) +
              "</code></details></details></div>";
          } catch (e) {
            el.innerHTML = '<p class="note no">' + esc(e.message) + "</p>";
          }
        }
        let AQ = "",
          AF = [];
        function aRender() {
          const A = AS;
          if (!A) return;
          if (AT == "e" && !A.uE && A.uC) AT = "c";
          else if (AT == "c" && !A.uC && A.uE) AT = "e";
          $("#aSc").textContent = "Scramble: " + $("#sc").value.trim().replace(/\s+/g, " ");
          const N = A.e.L.length,
            M = A.c.L.length,
            f = (n, o) => n.toLocaleString() + (o ? "+" : ""),
            cap = A.e.over || A.c.over;
          $("#aSt").className = "note";
          $("#aSt").innerHTML =
            (A.uE ? "Edges <b>" + f(N, A.e.over) + "</b>" : "") +
            (A.uE && A.uC ? " · " : "") +
            (A.uC ? "Corners <b>" + f(M, A.c.over) + "</b>" : "") +
            (A.uE && A.uC ? " · any pair <b>" + f(N * M, cap) + "</b>" : "") +
            (cap ? "<br>Capped at " + CAP.toLocaleString() + " per list." : "");
          document.querySelector("#aTab [data-t=e]").textContent = "Edges · " + f(N, A.e.over);
          document.querySelector("#aTab [data-t=c]").textContent = "Corners · " + f(M, A.c.over);
          document.querySelectorAll("#aTab button").forEach((b) => b.classList.toggle("on", b.dataset.t == AT));
          document.querySelectorAll("#aSort button").forEach((b) => b.classList.toggle("on", b.dataset.s == AO));
          const use = AT == "e" ? A.uE : A.uC,
            L = A[AT].L,
            qn = (z) => z.toUpperCase().replace(/[\s*]/g, ""),
            qq = qn(AQ),
            F = [];
          L.forEach((x, i) => {
            if (!qq || qn(aTxt(x.q)).includes(qq)) F.push([x, i]);
          });
          AF = F.map((z) => z[0]);
          $("#aQn").textContent = qq && use ? F.length.toLocaleString() + " of " + L.length.toLocaleString() + " memos match" : "";
          $("#aList").innerHTML = !use
            ? '<p class="note">Not used with the current method setting.</p>'
            : F.slice(0, AN[AT])
                .map(
                  ([x, r], i) =>
                    '<div class="vr' +
                    (A.sel[AT] === x ? " on" : "") +
                    '" data-i="' +
                    i +
                    '"><b>' +
                    (r + 1) +
                    "</b><code>" +
                    esc(aTxt(x.q) || "solved") +
                    "</code><span>" +
                    (x.mv >= 999 ? "no alg" : x.mv + " mv") +
                    " · " +
                    x.br +
                    " br</span></div>",
                )
                .join("") +
              (F.length > AN[AT] && use
                ? '<div class="bar"><button id="aMore">Show more (' + (F.length - AN[AT]).toLocaleString() + " left)</button></div>"
                : "") +
              (use && !F.length ? '<p class="note">No memo matches.</p>' : "");
          aPanel();
        }
        function aOpen() {
          if (!$("#sc").value.trim()) {
            AS = null;
            $("#aSc").textContent = "";
            $("#aSt").className = "note";
            $("#aSt").textContent = "No scramble yet. Return to Solver, enter or generate a scramble, then open All Memos.";
            $("#aSel").innerHTML = $("#aList").innerHTML = "";
            return;
          }
          if (AS && AS.key == aKey()) return aRender();
          $("#aSt").className = "note";
          $("#aSt").textContent = "Building memos…";
          setTimeout(() => {
            if (aBuild()) aRender();
          }, 20);
        }
        function aInit() {
          $("#aQ").oninput = (e) => {
            AQ = e.target.value;
            AN = { e: 25, c: 25 };
            if (AS) aRender();
          };
          $("#aTab").onclick = (e) => {
            const b = e.target.closest("button");
            if (b && AS) {
              AT = b.dataset.t;
              aRender();
            }
          };
          $("#aSort").onclick = (e) => {
            const b = e.target.closest("button");
            if (b && AS) {
              AO = b.dataset.s;
              aSortAll();
              AN = { e: 25, c: 25 };
              aRender();
            }
          };
          $("#aList").onclick = (e) => {
            if (!AS) return;
            if (e.target.closest("#aMore")) {
              AN[AT] += 50;
              return aRender();
            }
            const r = e.target.closest(".vr");
            if (r) {
              AS.sel[AT] = AF[+r.dataset.i];
              aRender();
            }
          };
          $("#aSel").onclick = (e) => {
            if (e.target.closest("#aSee")) {
              if (!AS || AS.key != aKey()) return;
              try {
                show(solveAll($("#sc").value, 0, 0, { e: AS.uE ? AS.sel.e.q : null, c: AS.uC ? AS.sel.c.q : null, skip: AS.skip, mz: AS.mz }));
                goV("s");
                scrollTo(0, 0);
              } catch (x) {
                $("#aSt").className = "note no";
                $("#aSt").textContent = x.message;
              }
              return;
            }
            const b = e.target.closest("button[data-cp]");
            if (b) copy(b);
          };
        }
        aInit();
        cfg();
        {
          let sc;
          try {
            sc = TN.rm(+ST.sl > 0 ? +ST.sl : 25);
          } catch {
            sc = "R2 D' F' U' L2 U R B2 R' F' D L' D' L D' R U' F2 L U2 L2 F R U' F";
          }
          $("#sc").value = sc;
        }
        go();
        initStopwatch();
        /* Everything the outer page may ask of the Solver. */
function syncSolverSmartUI() {
  const sec = document.getElementById("b_scSec");
  if (!sec) return;
  let data = null;
  try {
    if (window.getSmartCubeSettings) data = window.getSmartCubeSettings();
  } catch {}
  const stEl = document.getElementById("b_scStatus");
  const sum8 = document.getElementById("b_scSum");
  const connBtn = document.getElementById("b_scConnBtn");
  const calBtn = document.getElementById("b_scCalBtn");
  const protoEl = document.getElementById("b_scProto");
  const macEl = document.getElementById("b_scMac");
  const macWrap = document.getElementById("b_scMacWrap");
  const svcWrap = document.getElementById("b_scSvcWrap");
  const svcEl = document.getElementById("b_scCustomSvc");
  const autoEl = document.getElementById("b_scAutoStart");
  const freeEl = document.getElementById("b_scFreeStart");
  const gyroEl = document.getElementById("b_scGyro");
  const pauseEl = document.getElementById("b_scPause");
  if (!data || !data.status) {
    if (sum8) sum8.textContent = "Unavailable";
    if (stEl) { stEl.classList.remove("sc-on", "sc-err"); stEl.textContent = "Open CubeBLD from the main app to pair a Bluetooth smart cube."; }
    if (connBtn) connBtn.disabled = true;
    if (calBtn) calBtn.disabled = true;
    return;
  }
  const s = data.status;
  const protoTag = s.proto === "qiyi" ? "QiYi" : s.proto === "gan" ? "GAN" : s.proto === "moyu" ? "MoYu" : s.proto === "gocube" ? "GoCube" : s.proto === "giiker" ? "Giiker" : s.proto === "custom" ? "Custom BLE" : "BLE";
  const batTxt = s.battery != null ? ` · ${s.battery}%` : (s.proto === "qiyi" && s.connected ? " · Syncing…" : "");
  const stateTxt = s.connected ? (s.solved ? " · Solved" : " · Scrambled") : "";
  if (sum8) sum8.textContent = s.reconnecting ? "Reconnecting…" : (s.connected ? `${s.deviceName}${batTxt}` : "Disconnected");
  if (stEl) {
    stEl.classList.toggle("sc-on", !!s.connected && !s.reconnecting);
    stEl.classList.toggle("sc-err", !!data.error && !s.connected && !data.connecting);
    if (data.error && !s.connected && !data.connecting) {
      stEl.textContent = data.error;
    } else if (s.reconnecting) {
      stEl.textContent = `Connection dropped — reconnecting to ${s.deviceName || "smart cube"}…`;
    } else if (s.connected) {
      stEl.textContent = `Connected (${protoTag}): ${s.deviceName}${s.battery != null ? " · Battery " + s.battery + "%" : ""}${stateTxt}`;
    } else if (s.bleSupported) {
      stEl.textContent = "Ready to pair a Bluetooth smart cube (QiYi, GAN, MoYu, GoCube, Giiker, or Custom BLE).";
    } else {
      stEl.textContent = "Web Bluetooth is not supported here. Open over HTTPS in Chrome/Edge on Android or Desktop.";
    }
  }
  if (connBtn) {
    connBtn.textContent = data.connecting ? "Connecting…" : (s.connected && s.mode === "ble" ? "Disconnect BLE" : "Connect Bluetooth");
    connBtn.disabled = !!data.connecting || (!s.bleSupported && !(s.connected && s.mode === "ble"));
  }
  if (calBtn) calBtn.disabled = !s.connected;
  if (protoEl) protoEl.value = data.proto || "auto";
  if (macEl && document.activeElement !== macEl) macEl.value = data.mac || "CC:A3:00:00:0C:41";
  const curProto = data.proto || "auto";
  if (macWrap) macWrap.hidden = !["auto", "qiyi", "gan", "moyu"].includes(curProto);
  if (svcWrap) svcWrap.hidden = curProto !== "custom";
  if (svcEl && document.activeElement !== svcEl) svcEl.value = data.customService || "";
  if (autoEl) autoEl.checked = !!data.autoStart;
  if (freeEl) freeEl.checked = !!data.freeStart;
  if (gyroEl) gyroEl.checked = !!data.gyro;
  if (pauseEl) pauseEl.value = String(data.pause || 700);
  const bRow = document.getElementById("b_scBadgeRow");
  const bEl = document.getElementById("b_scBadge");
  if (bRow && bEl) {
    bRow.hidden = !s.connected;
    const bTag = s.proto === "qiyi" ? "QIYI" : s.proto === "gan" ? "GAN" : s.proto === "moyu" ? "MOYU" : s.proto === "gocube" ? "GOCUBE" : s.proto === "giiker" ? "GIIKER" : "BLE";
    bEl.textContent = s.connected ? `${bTag}${batTxt}` : "";
  }
  if (typeof SolverScrambleTracker !== "undefined") SolverScrambleTracker.onStatus(s);
}
(() => {
  const connBtn = document.getElementById("b_scConnBtn");
  const calBtn = document.getElementById("b_scCalBtn");
  const protoEl = document.getElementById("b_scProto");
  const macEl = document.getElementById("b_scMac");
  const svcEl = document.getElementById("b_scCustomSvc");
  const autoEl = document.getElementById("b_scAutoStart");
  const freeEl = document.getElementById("b_scFreeStart");
  const gyroEl = document.getElementById("b_scGyro");
  const pauseEl = document.getElementById("b_scPause");
  if (connBtn) connBtn.onclick = () => { try { if (window.toggleSmartCubeConnect) window.toggleSmartCubeConnect(); } catch {} };
  if (calBtn) calBtn.onclick = () => { try { if (window.calibrateSmartCube) window.calibrateSmartCube(); } catch {} };
  if (protoEl) protoEl.onchange = (e) => { try { if (window.setSmartCubeSetting) window.setSmartCubeSetting("proto", e.target.value); } catch {} };
  if (macEl) macEl.onchange = (e) => {
    try {
      if (window.setSmartCubeSetting) {
        const r = window.setSmartCubeSetting("mac", e.target.value);
        if (r && r.value) e.target.value = r.value;
      }
    } catch {}
  };
  if (svcEl) svcEl.onchange = (e) => {
    try {
      if (window.setSmartCubeSetting) {
        const r = window.setSmartCubeSetting("customService", e.target.value);
        if (r && r.value !== undefined) e.target.value = r.value;
      }
    } catch {}
  };
  if (autoEl) autoEl.onchange = (e) => { try { if (window.setSmartCubeSetting) window.setSmartCubeSetting("autoStart", e.target.checked); } catch {} };
  if (freeEl) freeEl.onchange = (e) => { try { if (window.setSmartCubeSetting) window.setSmartCubeSetting("freeStart", e.target.checked); } catch {} };
  if (gyroEl) gyroEl.onchange = (e) => { try { if (window.setSmartCubeSetting) window.setSmartCubeSetting("gyro", e.target.checked); } catch {} };
  if (pauseEl) pauseEl.onchange = (e) => { try { if (window.setSmartCubeSetting) window.setSmartCubeSetting("pause", e.target.value); } catch {} };
  syncSolverSmartUI();
})();

(() => {
  const bEl = document.getElementById("b_scBadge");
  const syncBtn = document.getElementById("b_scSyncQuick");
  const scInput = document.getElementById("sc");
  if (bEl) bEl.onclick = () => {
    if (typeof goV === "function") goV("g");
    const sec = document.getElementById("b_scSec");
    if (sec) { sec.open = true; sec.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  };
  if (syncBtn) syncBtn.onclick = () => {
    try { if (window.calibrateSmartCube) window.calibrateSmartCube(); } catch {}
    SolverScrambleTracker.reset();
  };
  if (scInput) scInput.addEventListener("input", () => SolverScrambleTracker.reset(scInput.value));
})();

SolverAPI = {
  showView: (v) => goV(v),
  setTheme: (th) => {
    ST.th = document.documentElement.dataset.theme = th;
    keep("bld-st", ST);
    if (document.querySelector("#b_th")) document.querySelector("#b_th").value = th;
  },
  setAccent: (ac) => {
    document.documentElement.dataset.accent = ac || "mint";
  },
  getScramble: () => document.querySelector("#sc").value.trim(),
  verifySolveRoundTrip: (scr) => { const r = solveAll(scr || TN.rm(20)); return { ok: !!r.ok, moves: r.moves || 0, edges: (r.e || []).length, corners: (r.c || []).length, parity: !!r.par, meth: methLabel() }; },
  solveScramble: (s) => { document.querySelector("#sc").value = s; window._scReplayLog = ""; go(); SolverScrambleTracker.reset(s); },
  replaySolve: (s, logStr, style, meta) => { if (typeof window.closeReplayWindow === "function") window.closeReplayWindow(false); document.querySelector("#sc").value = s; window._scReplayLog = logStr || ""; window._scReplayStyle = style || ""; window._scReplayMeta = meta || null; go(); if (typeof window.openReplayWindow === "function") window.openReplayWindow(style || "", meta || null); },
  openFocusDrill: (targets, mode) => { if (typeof Trainer !== "undefined") Trainer.openFocusDrill(targets, mode); },
  onSmartMove: (ev) => { if (typeof GuidedPractice !== "undefined") GuidedPractice.onMove(ev); SolverScrambleTracker.onMove(ev); },
  onSmartStatus: (st) => { if (typeof GuidedPractice !== "undefined") GuidedPractice.onStatus(st); syncSolverSmartUI(); },
  syncSmartSettings: () => syncSolverSmartUI(),
  back: () => {
    const rw = document.getElementById("scReplayWin");
    if (rw && !rw.hidden) { if (typeof window.closeReplayWindow === "function") window.closeReplayWindow(); return true; }
    const p = document.getElementById("bldTimerPopup");
    if (!p || p.hidden) return false;
    if (!p.classList.contains("running")) document.getElementById("bldTimerClose").click();
    return true;
  },
};

        try { window.dispatchEvent(new Event("cubeapi-ready")); } catch {}
      }
  window.SolverAPI = SolverAPI;
  return SolverAPI;
}
