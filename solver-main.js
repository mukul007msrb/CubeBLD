import { Store } from "./storage.js";
import { TN } from "./scramble.js";
import { BLDFilter } from "./bld-filter.js";
import { PRELOAD_580 } from "./solver-lp-data.js";
import { initStopwatch } from "./solver-stopwatch.js";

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
        const $ = (s) => document.querySelector(s),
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
        const X3 = { tok: 0 },
          X3H =
            '<div class="x3s" id="x3s"><div id="x3n"></div><div class="x3z"><button id="x3i" aria-label="Zoom in">+</button><button id="x3o" aria-label="Zoom out">−</button><button id="x3h" aria-label="Reset view" title="Reset view">⌂</button></div></div><div class="x3sc-wrap"><input type="range" id="x3sc" min="0" max="0" value="0" aria-label="Replay progress" /></div><div class="x3r"><button id="x3a" aria-label="Solved cube, start of scramble">⏮</button><button id="x3b" aria-label="Step back">◀</button><button id="x3p" class="p" style="min-width:92px">Play</button><button id="x3c" aria-label="Step forward">▶</button><button id="x3e" aria-label="Jump to solved">⏭</button><select id="x3v" aria-label="Speed"><option value="rt">Real-time</option><option value="520">Slow</option><option value="300" selected>Normal</option><option value="120">Fast</option></select><button id="x3q" aria-label="Scrambled cube">Scr</button></div><p class="note" id="x3t"></p><div id="x3m"></div>';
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
              const rs = rotFor(ST.sco),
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
          let pd = 0;
          bx.onpointerdown = (e) => {
            if (e.target.closest(".x3z")) return;
            bx.setPointerCapture(e.pointerId);
            pt.set(e.pointerId, [e.clientX, e.clientY]);
            pd = 0;
          };
          bx.onpointermove = (e) => {
            const p = pt.get(e.pointerId);
            if (!p) return;
            if (pt.size == 2) {
              const o = [...pt.entries()].find((a) => a[0] != e.pointerId)[1];
              pt.set(e.pointerId, [e.clientX, e.clientY]);
              const d = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
              if (pd) zm = Math.min(3, Math.max(0.6, (zm * d) / pd));
              pd = d;
            } else {
              const dx = (e.clientX - p[0]) * 0.01;
              const dy = (e.clientY - p[1]) * 0.01;
              camM = mm3(rc3(0, -dy), mm3(rc3(1, -dx), camM));
              pt.set(e.pointerId, [e.clientX, e.clientY]);
            }
            cam();
          };
          bx.onpointerup = bx.onpointercancel = (e) => {
            pt.delete(e.pointerId);
            pd = 0;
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
          if (backToSolves && parent !== window && typeof parent.returnToSolves === "function") {
            parent.returnToSolves();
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
                    (typeof LetterPairs !== "undefined"
                      ? (() => {
                          const g = nG();
                          const buildWordRows = (rs, label, cls) => {
                            if (!rs || !rs.length) return "";
                            const items = [];
                            for (let i = 0; i < rs.length; i += g) {
                              const ck = rs.slice(i, i + g).map((r) => r.t).join("");
                              const dk = LetterPairs.dispKey ? LetterPairs.dispKey(ck) : ck;
                              const en = LetterPairs.VALID_SET.has(ck) ? LetterPairs.getEntry(ck) : null;
                              const word = en && en.w ? en.w : "";
                              const note = en && en.n ? en.n : "";
                              items.push({ ck, dk, word, note, valid: LetterPairs.VALID_SET.has(ck) });
                            }
                            const story = items.map((x) => x.word || x.dk).join(" → ");
                            const chips = items
                              .map((x) =>
                                `<button type="button" class="lp-mw-chip${x.word ? "" : " unset"}" data-mw="${esc(x.ck)}" title="${esc(x.note || x.word || "Tap to set word")}">` +
                                `<b>${esc(x.dk)}</b><span>${esc(x.word || "—")}</span>` +
                                (x.note ? `<small>${esc(x.note)}</small>` : "") +
                                `</button>`
                              )
                              .join("");
                            return `<div class="lp-mw-sec"><div class="lp-mw-hd"><span class="tag ${cls}">${label}</span><span class="lp-mw-story">${esc(story)}</span></div><div class="lp-mw-grid">${chips}</div></div>`;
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
                          return (
                            mwHtml +
                            '<div class="lp-memo-bar"><label><input type="checkbox" id="lpHintChk"' +
                            (LetterPairs.getDB().cfg.showHints ? " checked" : "") +
                            '/> Show pair hints (tap memo pairs)</label><div id="lpMemoPop" class="lp-mpop" hidden></div></div>'
                          );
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
          if (typeof LetterPairs !== "undefined" && $("#lpHintChk")) {
            const syncMemoHints = () => {
              const on = !!LetterPairs.getDB().cfg.showHints;
              document.querySelectorAll("#res .ml").forEach((el) => el.classList.toggle("lp-on", on));
              if (!on && $("#lpMemoPop")) $("#lpMemoPop").hidden = true;
            };
            $("#lpHintChk").onchange = (ev) => {
              LetterPairs.getDB().cfg.showHints = ev.target.checked;
              LetterPairs.saveDB();
              syncMemoHints();
            };
            document.querySelectorAll("#res .ml").forEach((el) => {
              el.onclick = async (ev) => {
                if (!LetterPairs.getDB().cfg.showHints) return;
                const tok = ev.target.closest("span, b, i");
                const rawTxt = (tok ? tok.textContent : el.textContent || "").replace(/[^A-Za-z]/g, "").slice(0, 2);
                const ck = LetterPairs.toCanonKey(rawTxt);
                if (!LetterPairs.VALID_SET.has(ck)) return;
                const pop = $("#lpMemoPop");
                if (!pop) return;
                const en = LetterPairs.getEntry(ck);
                const imgUrl = en && en.img && en.img.startsWith("idb:") ? await LetterPairs.getImage(ck) : null;
                pop.hidden = false;
                pop.innerHTML = en && (en.w || LetterPairs.hasVisual(en))
                  ? `<b>${esc(LetterPairs.dispKey(ck))}</b>` +
                    (imgUrl ? `<img src="${esc(imgUrl)}" alt="" />` : en.emoji ? `<span>${esc(en.emoji)}</span>` : "") +
                    `<span>${esc(en.w || "(visual)")}${en.n ? " · " + esc(en.n) : ""}</span>` +
                    `<button type="button" class="st-btn" id="lpPopEdit">Edit</button>`
                  : `<b>${esc(LetterPairs.dispKey(ck))}</b><span>No word/image yet</span><button type="button" class="p" id="lpPopEdit">+ Add word/image</button>`;
                if ($("#lpPopEdit")) $("#lpPopEdit").onclick = () => LetterPairs.openPair(ck, "build");
              };
            });
            document.querySelectorAll("#res .lp-mw-chip").forEach((btn) => {
              btn.onclick = () => {
                const ck = btn.dataset.mw;
                if (ck && LetterPairs.VALID_SET.has(ck)) LetterPairs.openPair(ck, "build");
              };
            });
            syncMemoHints();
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
          const b = $("#rn"),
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
              const lpE = typeof LetterPairs !== "undefined" ? LetterPairs.getEntry(x.a + x.c) : null;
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
        const GuidedPractice = (() => {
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
              if (parent !== window && parent.getSmartCubeStatus) {
                const st = parent.getSmartCubeStatus();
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
            if (st.isEdge && r.sw && ST.em === "m2") {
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
              if (parent !== window && parent.document && parent.document.getElementById("t")) {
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
              (!connected ? `<button type="button" class="st-btn" id="gpMock">Connect Mock Cube</button>` : "") +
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
                : `<p class="note" style="margin:0">Connect a Bluetooth or Mock Smart Cube to verify each target/pair live and catch M2 swap or Orozco inverse mistakes immediately.</p>`);

            if ($("#gpMock")) {
              $("#gpMock").onclick = () => {
                try {
                  if (parent !== window && parent.connectMockSmartCube) {
                    parent.connectMockSmartCube();
                    connected = true;
                    deviceName = "Mock Smart Cube";
                    start();
                  }
                } catch {}
              };
            }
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
        })();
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
        document.querySelectorAll("#g select,#g input").forEach((x) => (x.onchange = cfg));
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
            const p = $("#svp");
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
          SP[CV] = scrollY;
          if (v == "a" && !(AS && AS.key == aKey())) SP.a = 0;
          document.querySelectorAll("nav button").forEach((x) => x.classList.toggle("on", x.dataset.v == v));
          ["s", "d", "g", "a"].forEach((k) => ($("#" + k).hidden = k != v));
          if (v == "d") rf();
          if (v == "a") aOpen();
          CV = v;
          scrollTo(0, SP[v] || 0);
        }
        document.querySelectorAll("nav button").forEach((b) => (b.onclick = () => goV(b.dataset.v)));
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
              if (GUIDE == "pairs" && typeof LetterPairs !== "undefined") LetterPairs.render();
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
        $("#rn").onclick = rnd;
        $("#pv").onclick = prevScr;
        $("#sc").addEventListener("input", updPrev);
        $("#tm").onclick = () => {
          try {
            if (parent !== window && parent.send) parent.send("b");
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
          $("#d2").checked = !!ST.d2;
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
            const prevEm = ST.em, prevCm = ST.cm, prevEb = ST.eb, prevCb = ST.cb;

            const withMode = (em, cm, eb, cb, fn) => {
              ST.em = em; ST.cm = cm; ST.eb = eb; ST.cb = cb;
              try { fn(); } finally { ST.em = prevEm; ST.cm = prevCm; ST.eb = prevEb; ST.cb = prevCb; }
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
          let drillMode = ""; // auto from ST on first open
          let advGrp = "all";
          let hideAlg = true;
          let revealed = false;
          let curCard = null;
          let focusTargets = null;
          let dRun = false, dT0 = 0, dMs = 0, dRaf = 0;

          function defaultMode() {
            if (ST.em === "m2" && ST.adv) return "adv-m2";
            if (ST.em === "oz") return "orozco-e";
            if (ST.cm === "oz") return "orozco-c";
            if (ST.em === "op") return "single-op-e";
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
                const rs = rotFor(ST.sco), rv = rotFor(ST.sol);
                const oriented = ST.sco === ST.sol ? c.setupScr : [inv(rs), rv, c.setupScr, inv(rv), rs].filter(Boolean).join(" ").trim();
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
            const [t, f] = (ST.sol || "U:F").split(":");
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
            if (ST.em === "m2") kinds.push("m2swap", "advm2grp");
            if (ST.em === "oz" || ST.cm === "oz") kinds.push("ozslot", "ozhelp");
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
              const isE = ST.em === "oz" || Math.random() < 0.5;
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
              const isE = ST.em === "oz" || Math.random() < 0.5;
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
            const letters = [...(ST.sch && ST.sch.length === 24 ? ST.sch : SPF)];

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
                `<p class="note" style="margin:4px 0">Solving orientation: ${esc(olab(ST.sol))}. Tap or type the letter for the highlighted ${qCur.kind} sticker:</p>` +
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
            const buf = new Set([ST.eb, ST.cb]);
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

        /* ===== Personal Letter-Pair Dictionary (Word + Image, 580 entries) ===== */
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
            if (!ST.sch || ST.sch.length !== 24 || LPDB.cfg.keyMode === "disp") return s;
            let out = "";
            for (const ch of s) {
              const idx = ST.sch.indexOf(ch);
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
          let freqCache = null, freqAt = 0;
          function getSolveFrequency() {
            if (freqCache && Date.now() - freqAt < 15000) return freqCache;
            const counts = {};
            try {
              const raw = Store.get("cube3-sessions");
              const d = raw ? JSON.parse(raw) : null;
              if (d && d.data) {
                const solves = Object.values(d.data).flat().slice(-150);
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
            if (CUR) {
              for (const arr of [CUR.e || [], CUR.c || []]) {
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
            if (typeof Trainer !== "undefined") {
              for (const w of Trainer.getWeakest(20)) add(w.lab.replace(/\s*\(.*?\)/g, ""));
            }
            return out;
          }

          /* ===== Smart Queue for Quick Fill ===== */
          let subTab = "build"; // build | revise | check | stats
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
              `<label class="st-f"><b>Jump to pair</b><input type="text" id="lpJump" maxlength="2" placeholder="e.g. AB" autocapitalize="characters" autocomplete="off" /></label>` +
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
              `<div class="lp-emj-row"><input type="text" id="lpCustomEmj" value="${esc(e.emoji || "")}" maxlength="12" placeholder="Type/paste any emoji (e.g. 🏏 🥭)…" aria-label="Custom emoji" /><button type="button" class="st-btn" id="lpSetEmj">Set</button><button type="button" class="st-btn" id="lpMoreEmj">${moreEmojis ? "Less" : "More"}</button></div>` +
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
          let revStat = { ok: 0, tot: 0, streak: 0, sumMs: 0, fb: "" };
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

          function buildRevDeck() {
            const nowT = Date.now();
            const filled = ALL_KEYS.all.filter((k) => LPDB.entries[k] && (LPDB.entries[k].w || hasVisual(LPDB.entries[k])));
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
            if (hit) { revStat.ok++; revStat.streak++; } else { revStat.streak = 0; }
            spLog.push({ k: revCur, w: cur.w || "(visual)", n: cur.n || "", dt, ok: hit, onPace });
            spFlash = {
              ok: hit,
              text: hit ? `✓ ${dispKey(revCur)} = ${cur.w || "(visual)"} · ${(dt / 1000).toFixed(2)}s` : `✗ ${dispKey(revCur)} = ${cur.w || "(visual)"}${timedOut ? " (time up)" : ""}`,
              sub: !hit && cur.n ? cur.n : "",
            };
            if (spLen > 0 && spLog.length >= spLen) {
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
            const modeHint =
              revMode === "fwd"
                ? "Picture the word & scene for the pair, tap the card to flip, then mark Forgot / Slow / Instant."
                : revMode === "rev"
                  ? "See the word/visual and type the 2-letter pair to check reverse recall and catch collisions."
                  : "Timed 3BLD reflex sprint: beat the countdown bar with one tap (Space = Got it, X = Miss).";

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
                  ? `<div class="lp-flip-cue">Tap card to reveal word &amp; scene</div>` +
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
              `<div class="seg" id="lpRevMode" style="margin-bottom:6px">` +
              `<button type="button" data-rm="fwd" class="${revMode === "fwd" ? "on" : ""}">Pair → Word</button>` +
              `<button type="button" data-rm="rev" class="${revMode === "rev" ? "on" : ""}">Word/Img → Pair</button>` +
              `<button type="button" data-rm="speed" class="${revMode === "speed" ? "on" : ""}">Speed Drill</button>` +
              `</div>` +
              `<div class="note" style="margin:0 0 8px;font-size:12px">${modeHint}</div>` +
              `<div class="lp-qbar">` +
              `<label class="st-f"><b>Deck (${deck.length})</b><select id="lpRevDeck">` +
              [
                ["row", "By 1st letter (A–X · 23 pairs)"],
                ["batch15", "Daily 15 (focused batch)"],
                ["last", "Pairs from last scramble"],
                ["learning", "Learning only"],
                ["due", "All due / unseen"],
                ["m2dbl", "M2 doubles (CC/WW/II/SS)"],
                ["singles", "24 single letters"],
                ["fluent", "Fluent only"],
                ["all", "All filled entries"],
              ].map(([v, l]) => `<option value="${v}"${revDeck === v ? " selected" : ""}>${l}</option>`).join("") +
              `</select></label>` +
              `<div class="st-f"><b>Streak</b><div style="padding:8px 0;font-weight:800">${revStat.streak} · ${avgMs ? (avgMs / 1000).toFixed(2) + "s" : "–"}</div></div>` +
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
                if (q >= 3) { revStat.ok++; revStat.streak++; revStat.fb = `<span class="ok">✓ ${esc(dispKey(revCur))} · ${(dt / 1000).toFixed(2)}s</span>`; }
                else { revStat.streak = 0; revStat.fb = `<span class="no">✗ ${esc(dispKey(revCur))} queued again soon</span>`; }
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
              if (x.e.w && !hasVisual(x.e)) addWarn("noimg:" + x.k, "comp", "low", [x.k], `Missing image/emoji (${dispKey(x.k)})`, `"${x.e.w}" has no visual cue yet.`);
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
            const freq = mxMode === "freq" ? getSolveFrequency() : {};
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
              `<div class="lp-mx-wrap"><table class="lp-mx" id="lpMxTbl">${headRow}${bodyRows}</table></div>` +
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

            $("#lpMxMode").onclick = (ev) => { const b = ev.target.closest("button[data-mm]"); if (b) { mxMode = b.dataset.mm; renderStats(); } };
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
                `<button type="button" data-lt="build" class="on">Quick Fill</button>` +
                `<button type="button" data-lt="revise">Revise</button>` +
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
      }

initStopwatch();
/* Everything the outer page may ask of the Solver. */
window.CubeAPI = {
  showView: (v) => goV(v),
  setTheme: (th) => {
    ST.th = document.documentElement.dataset.theme = th;
    keep("bld-st", ST);
    if (document.querySelector("#th")) document.querySelector("#th").value = th;
  },
  setAccent: (ac) => {
    document.documentElement.dataset.accent = ac || "mint";
  },
  getScramble: () => document.querySelector("#sc").value.trim(),
  solveScramble: (s) => { document.querySelector("#sc").value = s; window._scReplayLog = ""; go(); },
  replaySolve: (s, logStr, style, meta) => { if (typeof window.closeReplayWindow === "function") window.closeReplayWindow(false); document.querySelector("#sc").value = s; window._scReplayLog = logStr || ""; window._scReplayStyle = style || ""; window._scReplayMeta = meta || null; go(); if (typeof window.openReplayWindow === "function") window.openReplayWindow(style || "", meta || null); },
  openFocusDrill: (targets, mode) => { if (typeof Trainer !== "undefined") Trainer.openFocusDrill(targets, mode); },
  onSmartMove: (ev) => { if (typeof GuidedPractice !== "undefined") GuidedPractice.onMove(ev); },
  onSmartStatus: (st) => { if (typeof GuidedPractice !== "undefined") GuidedPractice.onStatus(st); },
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