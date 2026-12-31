const TN = (() => {
        "use strict";
        const N_MOVES = 18,
          N_MOVES2 = 10,
          N_SLICE = 495,
          N_TWIST = 2187,
          N_TWIST_SYM = 324,
          N_FLIP = 2048,
          N_FLIP_SYM = 336,
          N_PERM = 40320,
          N_PERM_SYM = 2768,
          N_MPERM = 24,
          N_COMB = 140,
          P2_PARITY_MOVE = 0xa5;
        const MAX_PRE_MOVES = 20,
          MIN_P1LENGTH_PRE = 7,
          MAX_DEPTH2 = 12,
          SYM_E2C_MAGIC = 0x00dddd00;
        const INVERSE_SOLUTION = 2;
        // ---------- Util ----------
        const FACE = "URFDLB";
        const P = (s) => FACE.indexOf(s[0]) * 9 + +s[1] - 1;
        const cornerFacelet = [
          ["U9", "R1", "F3"],
          ["U7", "F1", "L3"],
          ["U1", "L1", "B3"],
          ["U3", "B1", "R3"],
          ["D3", "F9", "R7"],
          ["D1", "L9", "F7"],
          ["D7", "B9", "L7"],
          ["D9", "R9", "B7"],
        ].map((r) => r.map(P));
        const edgeFacelet = [
          ["U6", "R2"],
          ["U8", "F2"],
          ["U4", "L2"],
          ["U2", "B2"],
          ["D6", "R8"],
          ["D2", "F8"],
          ["D4", "L8"],
          ["D8", "B8"],
          ["F6", "R4"],
          ["F4", "L6"],
          ["B6", "L4"],
          ["B4", "R6"],
        ].map((r) => r.map(P));
        const Cnk = Array.from({ length: 13 }, () => new Int32Array(13));
        for (let i = 0; i < 13; i++) {
          Cnk[i][0] = Cnk[i][i] = 1;
          for (let j = 1; j < i; j++) Cnk[i][j] = Cnk[i - 1][j - 1] + Cnk[i - 1][j];
        }
        const move2str = ["U", "U2", "U'", "R", "R2", "R'", "F", "F2", "F'", "D", "D2", "D'", "L", "L2", "L'", "B", "B2", "B'"];
        const ud2std = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16, 3, 5, 6, 8, 12, 14, 15, 17];
        const std2ud = new Int32Array(18);
        for (let i = 0; i < 18; i++) std2ud[ud2std[i]] = i;
        const ckmv2bit = new Int32Array(11);
        for (let i = 0; i < 10; i++) {
          const ix = (ud2std[i] / 3) | 0;
          for (let j = 0; j < 10; j++) {
            const jx = (ud2std[j] / 3) | 0;
            ckmv2bit[i] |= (ix === jx || (ix % 3 === jx % 3 && ix >= jx) ? 1 : 0) << j;
          }
        }
        function toCubieCube(f, cc) {
          for (let i = 0; i < 8; i++) cc.ca[i] = 0;
          for (let i = 0; i < 12; i++) cc.ea[i] = 0;
          for (let i = 0; i < 8; i++) {
            let ori;
            for (ori = 0; ori < 3; ori++) if (f[cornerFacelet[i][ori]] === 0 || f[cornerFacelet[i][ori]] === 3) break;
            const c1 = f[cornerFacelet[i][(ori + 1) % 3]],
              c2 = f[cornerFacelet[i][(ori + 2) % 3]];
            for (let j = 0; j < 8; j++)
              if (c1 === ((cornerFacelet[j][1] / 9) | 0) && c2 === ((cornerFacelet[j][2] / 9) | 0)) {
                cc.ca[i] = ((ori % 3) << 3) | j;
                break;
              }
          }
          for (let i = 0; i < 12; i++)
            for (let j = 0; j < 12; j++) {
              if (f[edgeFacelet[i][0]] === ((edgeFacelet[j][0] / 9) | 0) && f[edgeFacelet[i][1]] === ((edgeFacelet[j][1] / 9) | 0)) {
                cc.ea[i] = j << 1;
                break;
              }
              if (f[edgeFacelet[i][0]] === ((edgeFacelet[j][1] / 9) | 0) && f[edgeFacelet[i][1]] === ((edgeFacelet[j][0] / 9) | 0)) {
                cc.ea[i] = (j << 1) | 1;
                break;
              }
            }
        }
        function toFaceCube(cc) {
          const f = [];
          for (let i = 0; i < 54; i++) f[i] = FACE[(i / 9) | 0];
          for (let c = 0; c < 8; c++) {
            const j = cc.ca[c] & 7,
              ori = cc.ca[c] >> 3;
            for (let n = 0; n < 3; n++) f[cornerFacelet[c][(n + ori) % 3]] = FACE[(cornerFacelet[j][n] / 9) | 0];
          }
          for (let e = 0; e < 12; e++) {
            const j = cc.ea[e] >> 1,
              ori = cc.ea[e] & 1;
            for (let n = 0; n < 2; n++) f[edgeFacelet[e][(n + ori) % 2]] = FACE[(edgeFacelet[j][n] / 9) | 0];
          }
          return f.join("");
        }
        function getNParity(idx, n) {
          let p = 0;
          for (let i = n - 2; i >= 0; i--) {
            p ^= idx % (n - i);
            idx = (idx / (n - i)) | 0;
          }
          return p & 1;
        }
        const setVal = (v0, v, e) => (e ? (v << 1) | (v0 & 1) : v | (v0 & 0xf8));
        const getVal = (v0, e) => (e ? v0 >> 1 : v0 & 7);
        function setNPerm(arr, idx, n, isEdge) {
          const d = [];
          for (let p = 2; p <= n; p++) {
            d.push(idx % p);
            idx = (idx / p) | 0;
          }
          const av = [];
          for (let i = 0; i < n; i++) av.push(i);
          for (let i = 0; i < n - 1; i++) arr[i] = setVal(arr[i], av.splice(d[n - 2 - i], 1)[0], isEdge);
          arr[n - 1] = setVal(arr[n - 1], av[0], isEdge);
        }
        function getNPerm(arr, n, isEdge) {
          let idx = 0;
          for (let i = 0; i < n - 1; i++) {
            const vi = getVal(arr[i], isEdge);
            let c = 0;
            for (let j = i + 1; j < n; j++) if (getVal(arr[j], isEdge) < vi) c++;
            idx = (n - i) * idx + c;
          }
          return idx;
        }
        function getComb(arr, mask, isEdge) {
          const end = arr.length - 1;
          let idxC = 0,
            r = 4;
          for (let i = end; i >= 0; i--) {
            if ((getVal(arr[i], isEdge) & 0xc) === mask) idxC += Cnk[i][r--];
          }
          return idxC;
        }
        function setComb(arr, idxC, mask, isEdge) {
          const end = arr.length - 1;
          let r = 4,
            fill = end;
          for (let i = end; i >= 0; i--) {
            if (idxC >= Cnk[i][r]) {
              idxC -= Cnk[i][r--];
              arr[i] = setVal(arr[i], r | mask, isEdge);
            } else {
              if ((fill & 0xc) === mask) fill -= 4;
              arr[i] = setVal(arr[i], fill--, isEdge);
            }
          }
        }
        // ---------- CubieCube ----------
        const CubeSym = [],
          moveCube = [],
          moveCubeSym = new Int32Array(18),
          firstMoveSym = new Int32Array(48);
        const mk2 = (a, b, T = Int32Array) => Array.from({ length: a }, () => new T(b));
        const SymMult = mk2(16, 16),
          SymMultInv = mk2(16, 16),
          SymMove = mk2(16, 18),
          SymMoveUD = mk2(16, 18),
          Sym8Move = new Int32Array(144);
        const FlipS2R = new Uint16Array(N_FLIP_SYM),
          TwistS2R = new Uint16Array(N_TWIST_SYM),
          EPermS2R = new Uint16Array(N_PERM_SYM),
          Perm2CombP = new Int8Array(N_PERM_SYM),
          PermInvEdgeSym = new Uint16Array(N_PERM_SYM),
          MPermInv = new Int8Array(N_MPERM);
        const FlipR2S = new Uint16Array(N_FLIP),
          TwistR2S = new Uint16Array(N_TWIST),
          EPermR2S = new Uint16Array(N_PERM),
          FlipS2RF = new Uint16Array(N_FLIP_SYM * 8);
        let SymStateTwist, SymStateFlip, SymStatePerm;
        const ESym2CSym = (i) => i ^ ((SYM_E2C_MAGIC >> ((i & 0xf) << 1)) & 3);
        const urfMove = [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
          [6, 7, 8, 0, 1, 2, 3, 4, 5, 15, 16, 17, 9, 10, 11, 12, 13, 14],
          [3, 4, 5, 6, 7, 8, 0, 1, 2, 12, 13, 14, 15, 16, 17, 9, 10, 11],
          [2, 1, 0, 5, 4, 3, 8, 7, 6, 11, 10, 9, 14, 13, 12, 17, 16, 15],
          [8, 7, 6, 2, 1, 0, 5, 4, 3, 17, 16, 15, 11, 10, 9, 14, 13, 12],
          [5, 4, 3, 8, 7, 6, 2, 1, 0, 14, 13, 12, 17, 16, 15, 11, 10, 9],
        ];
        const eqA = (a, b) => {
          for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
          return true;
        };
        class CubieCube {
          constructor(a, b, c, d) {
            this.ca = Int8Array.of(0, 1, 2, 3, 4, 5, 6, 7);
            this.ea = Int8Array.of(0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22);
            this.temps = null;
            if (a instanceof CubieCube) this.copy(a);
            else if (a !== undefined) {
              this.setCPerm(a);
              this.setTwist(b);
              setNPerm(this.ea, c, 12, true);
              this.setFlip(d);
            }
          }
          copy(c) {
            for (let i = 0; i < 8; i++) this.ca[i] = c.ca[i];
            for (let i = 0; i < 12; i++) this.ea[i] = c.ea[i];
          }
          invCubieCube() {
            if (!this.temps) this.temps = new CubieCube();
            const t = this.temps,
              ea = this.ea,
              ca = this.ca;
            for (let e = 0; e < 12; e++) t.ea[ea[e] >> 1] = (e << 1) | (ea[e] & 1);
            for (let c = 0; c < 8; c++) t.ca[ca[c] & 7] = c | ((0x20 >> (ca[c] >> 3)) & 0x18);
            this.copy(t);
          }
          static CornMult(a, b, p) {
            for (let c = 0; c < 8; c++) {
              const oA = a.ca[b.ca[c] & 7] >> 3,
                oB = b.ca[c] >> 3;
              p.ca[c] = (a.ca[b.ca[c] & 7] & 7) | (((oA + oB) % 3) << 3);
            }
          }
          static CornMultFull(a, b, p) {
            for (let c = 0; c < 8; c++) {
              const oA = a.ca[b.ca[c] & 7] >> 3,
                oB = b.ca[c] >> 3;
              let ori = oA + (oA < 3 ? oB : 6 - oB);
              ori = (ori % 3) + (oA < 3 === oB < 3 ? 0 : 3);
              p.ca[c] = (a.ca[b.ca[c] & 7] & 7) | (ori << 3);
            }
          }
          static EdgeMult(a, b, p) {
            for (let e = 0; e < 12; e++) p.ea[e] = a.ea[b.ea[e] >> 1] ^ (b.ea[e] & 1);
          }
          static CornConjugate(a, idx, b) {
            const sinv = CubeSym[SymMultInv[0][idx]],
              s = CubeSym[idx];
            for (let c = 0; c < 8; c++) {
              const oA = sinv.ca[a.ca[s.ca[c] & 7] & 7] >> 3,
                oB = a.ca[s.ca[c] & 7] >> 3;
              const ori = oA < 3 ? oB : (3 - oB) % 3;
              b.ca[c] = (sinv.ca[a.ca[s.ca[c] & 7] & 7] & 7) | (ori << 3);
            }
          }
          static EdgeConjugate(a, idx, b) {
            const sinv = CubeSym[SymMultInv[0][idx]],
              s = CubeSym[idx];
            for (let e = 0; e < 12; e++) b.ea[e] = sinv.ea[a.ea[s.ea[e] >> 1] >> 1] ^ (a.ea[s.ea[e] >> 1] & 1) ^ (s.ea[e] & 1);
          }
          static getPermSymInv(idx, sym, isCorner) {
            let i = PermInvEdgeSym[idx];
            if (isCorner) i = ESym2CSym(i);
            return (i & 0xfff0) | SymMult[i & 0xf][sym];
          }
          static getSkipMoves(ssym) {
            let ret = 0;
            for (let i = 1; (ssym >>= 1) !== 0; i++) if ((ssym & 1) === 1) ret |= firstMoveSym[i];
            return ret;
          }
          URFConjugate() {
            if (!this.temps) this.temps = new CubieCube();
            const t = this.temps;
            CubieCube.CornMult(urf2, this, t);
            CubieCube.CornMult(t, urf1, this);
            CubieCube.EdgeMult(urf2, this, t);
            CubieCube.EdgeMult(t, urf1, this);
          }
          getFlip() {
            let idx = 0;
            for (let i = 0; i < 11; i++) idx = (idx << 1) | (this.ea[i] & 1);
            return idx;
          }
          setFlip(idx) {
            let parity = 0,
              val;
            for (let i = 10; i >= 0; i--, idx >>= 1) {
              parity ^= val = idx & 1;
              this.ea[i] = (this.ea[i] & 0xfe) | val;
            }
            this.ea[11] = (this.ea[11] & 0xfe) | parity;
          }
          getFlipSym() {
            return FlipR2S[this.getFlip()];
          }
          getTwist() {
            let idx = 0;
            for (let i = 0; i < 7; i++) idx += (idx << 1) + (this.ca[i] >> 3);
            return idx;
          }
          setTwist(idx) {
            let tw = 15,
              val;
            for (let i = 6; i >= 0; i--, idx = (idx / 3) | 0) {
              tw -= val = idx % 3;
              this.ca[i] = (this.ca[i] & 7) | (val << 3);
            }
            this.ca[7] = (this.ca[7] & 7) | ((tw % 3) << 3);
          }
          getTwistSym() {
            return TwistR2S[this.getTwist()];
          }
          getUDSlice() {
            return 494 - getComb(this.ea, 8, true);
          }
          setUDSlice(i) {
            setComb(this.ea, 494 - i, 8, true);
          }
          getCPerm() {
            return getNPerm(this.ca, 8, false);
          }
          setCPerm(i) {
            setNPerm(this.ca, i, 8, false);
          }
          getCPermSym() {
            return ESym2CSym(EPermR2S[this.getCPerm()]);
          }
          getEPerm() {
            return getNPerm(this.ea, 8, true);
          }
          setEPerm(i) {
            setNPerm(this.ea, i, 8, true);
          }
          getEPermSym() {
            return EPermR2S[this.getEPerm()];
          }
          getMPerm() {
            return getNPerm(this.ea, 12, true) % 24;
          }
          setMPerm(i) {
            setNPerm(this.ea, i, 12, true);
          }
          getCComb() {
            return getComb(this.ca, 0, false);
          }
          setCComb(i) {
            setComb(this.ca, i, 0, false);
          }
          verify() {
            let sum = 0,
              em = 0;
            for (let e = 0; e < 12; e++) {
              em |= 1 << (this.ea[e] >> 1);
              sum ^= this.ea[e] & 1;
            }
            if (em !== 0xfff) return -2;
            if (sum !== 0) return -3;
            let cm = 0;
            sum = 0;
            for (let c = 0; c < 8; c++) {
              cm |= 1 << (this.ca[c] & 7);
              sum += this.ca[c] >> 3;
            }
            if (cm !== 0xff) return -4;
            if (sum % 3 !== 0) return -5;
            if ((getNParity(getNPerm(this.ea, 12, true), 12) ^ getNParity(this.getCPerm(), 8)) !== 0) return -6;
            return 0;
          }
          selfSymmetry() {
            const c = new CubieCube(this),
              d = new CubieCube();
            let sym = 0n;
            for (let i = 0; i < 96; i++) {
              CubieCube.CornConjugate(c, SymMultInv[0][i % 16], d);
              if (eqA(d.ca, this.ca)) {
                CubieCube.EdgeConjugate(c, SymMultInv[0][i % 16], d);
                if (eqA(d.ea, this.ea)) sym |= 1n << BigInt(Math.min(i, 48));
              }
              if (i % 16 === 15) c.URFConjugate();
              if (i % 48 === 47) c.invCubieCube();
            }
            return sym;
          }
        }
        const urf1 = new CubieCube(2531, 1373, 67026819, 1367),
          urf2 = new CubieCube(2089, 1906, 322752913, 2040);
        function initMove() {
          moveCube[0] = new CubieCube(15120, 0, 119750400, 0);
          moveCube[3] = new CubieCube(21021, 1494, 323403417, 0);
          moveCube[6] = new CubieCube(8064, 1236, 29441808, 550);
          moveCube[9] = new CubieCube(9, 0, 5880, 0);
          moveCube[12] = new CubieCube(1230, 412, 2949660, 0);
          moveCube[15] = new CubieCube(224, 137, 328552, 137);
          for (let a = 0; a < 18; a += 3)
            for (let p = 0; p < 2; p++) {
              moveCube[a + p + 1] = new CubieCube();
              CubieCube.EdgeMult(moveCube[a + p], moveCube[a], moveCube[a + p + 1]);
              CubieCube.CornMult(moveCube[a + p], moveCube[a], moveCube[a + p + 1]);
            }
        }
        function initSym() {
          let c = new CubieCube(),
            d = new CubieCube(),
            t;
          const f2 = new CubieCube(28783, 0, 259268407, 0),
            u4 = new CubieCube(15138, 0, 119765538, 7),
            lr2 = new CubieCube(5167, 0, 83473207, 0);
          for (let i = 0; i < 8; i++) lr2.ca[i] |= 3 << 3;
          for (let i = 0; i < 16; i++) {
            CubeSym[i] = new CubieCube(c);
            CubieCube.CornMultFull(c, u4, d);
            CubieCube.EdgeMult(c, u4, d);
            t = d;
            d = c;
            c = t;
            if (i % 4 === 3) {
              CubieCube.CornMultFull(c, lr2, d);
              CubieCube.EdgeMult(c, lr2, d);
              t = d;
              d = c;
              c = t;
            }
            if (i % 8 === 7) {
              CubieCube.CornMultFull(c, f2, d);
              CubieCube.EdgeMult(c, f2, d);
              t = d;
              d = c;
              c = t;
            }
          }
          for (let i = 0; i < 16; i++)
            for (let j = 0; j < 16; j++) {
              CubieCube.CornMultFull(CubeSym[i], CubeSym[j], c);
              for (let k = 0; k < 16; k++)
                if (eqA(CubeSym[k].ca, c.ca)) {
                  SymMult[i][j] = k;
                  SymMultInv[k][j] = i;
                  break;
                }
            }
          for (let j = 0; j < 18; j++)
            for (let s = 0; s < 16; s++) {
              CubieCube.CornConjugate(moveCube[j], SymMultInv[0][s], c);
              for (let m = 0; m < 18; m++)
                if (eqA(moveCube[m].ca, c.ca)) {
                  SymMove[s][j] = m;
                  SymMoveUD[s][std2ud[j]] = std2ud[m];
                  break;
                }
              if (s % 2 === 0) Sym8Move[(j << 3) | (s >> 1)] = SymMove[s][j];
            }
          for (let i = 0; i < 18; i++) {
            moveCubeSym[i] = Number(BigInt.asIntN(32, moveCube[i].selfSymmetry()));
            let j = i;
            for (let s = 0; s < 48; s++) {
              if (SymMove[s % 16][j] < i) firstMoveSym[s] |= 1 << i;
              if (s % 16 === 15) j = urfMove[2][j];
            }
          }
        }
        function initSym2Raw(N_RAW, S2R, R2S, SymState, coord) {
          let c = new CubieCube(),
            d = new CubieCube(),
            count = 0,
            idx = 0;
          const inc = coord >= 2 ? 1 : 2,
            isEdge = coord !== 1;
          for (let i = 0; i < N_RAW; i++) {
            if (R2S[i] !== 0) continue;
            if (coord === 0) c.setFlip(i);
            else if (coord === 1) c.setTwist(i);
            else c.setEPerm(i);
            for (let s = 0; s < 16; s += inc) {
              if (isEdge) CubieCube.EdgeConjugate(c, s, d);
              else CubieCube.CornConjugate(c, s, d);
              idx = coord === 0 ? d.getFlip() : coord === 1 ? d.getTwist() : d.getEPerm();
              if (coord === 0) FlipS2RF[(count << 3) | (s >> 1)] = idx;
              if (idx === i) SymState[count] |= 1 << (s / inc);
              R2S[idx] = ((count << 4) | s) / inc;
            }
            S2R[count++] = i;
          }
          return count;
        }
        // ---------- CoordCube ----------
        const UDSliceMove = mk2(N_SLICE, 18, Uint16Array),
          TwistMove = mk2(N_TWIST_SYM, 18, Uint16Array),
          FlipMove = mk2(N_FLIP_SYM, 18, Uint16Array),
          UDSliceConj = mk2(N_SLICE, 8, Uint16Array);
        const UDSliceTwistPrun = new Int32Array(((N_SLICE * N_TWIST_SYM) / 8 + 1) | 0),
          UDSliceFlipPrun = new Int32Array(((N_SLICE * N_FLIP_SYM) / 8 + 1) | 0),
          TwistFlipPrun = new Int32Array(((N_FLIP * N_TWIST_SYM) / 8 + 1) | 0);
        const CPermMove = mk2(N_PERM_SYM, 10, Uint16Array),
          EPermMove = mk2(N_PERM_SYM, 10, Uint16Array),
          MPermMove = mk2(N_MPERM, 10, Uint16Array),
          MPermConj = mk2(N_MPERM, 16, Uint16Array),
          CCombPMove = mk2(N_COMB, 10, Uint16Array),
          CCombPConj = mk2(N_COMB, 16, Uint16Array);
        const MCPermPrun = new Int32Array(((N_MPERM * N_PERM_SYM) / 8 + 1) | 0),
          EPermCCombPPrun = new Int32Array(((N_COMB * N_PERM_SYM) / 8 + 1) | 0);
        const setPruning = (t, i, v) => {
            t[i >> 3] ^= v << (i << 2);
          },
          getPruning = (t, i) => (t[i >> 3] >> (i << 2)) & 0xf;
        const hasZero = (v) => ((v - 0x11111111) & ~v & 0x88888888) !== 0;
        function initRawSymPrun(Prun, RawMove, RawConj, SymMv, SymState, flag) {
          const SYM_SHIFT = flag & 0xf,
            E2C = ((flag >> 4) & 1) === 1 ? SYM_E2C_MAGIC : 0,
            IS_P2 = ((flag >> 5) & 1) === 1,
            INV_DEPTH = (flag >> 8) & 0xf,
            SEARCH_DEPTH = (flag >> 12) & 0xf,
            SYM_MASK = (1 << SYM_SHIFT) - 1,
            ISTFP = RawMove === null;
          const N_RAW = ISTFP ? N_FLIP : RawMove.length,
            N_SIZE = N_RAW * SymMv.length,
            NM = IS_P2 ? 10 : 18,
            NAM = NM === 10 ? 0x42 : 0x92492;
          let depth = getPruning(Prun, N_SIZE) - 1;
          if (depth === -1) {
            for (let i = 0; i < ((N_SIZE / 8) | 0) + 1; i++) Prun[i] = 0x11111111;
            setPruning(Prun, 0, 0 ^ 1);
            depth = 0;
          }
          while (depth < SEARCH_DEPTH) {
            const mask = ((depth + 1) * 0x11111111) ^ 0xffffffff;
            for (let i = 0; i < Prun.length; i++) {
              let v = Prun[i] ^ mask;
              v &= v >> 1;
              Prun[i] += v & (v >> 2) & 0x11111111;
            }
            const inv = depth > INV_DEPTH,
              select = inv ? depth + 2 : depth,
              selMask = select * 0x11111111,
              check = inv ? depth : depth + 2;
            depth++;
            const xorVal = depth ^ (depth + 1);
            let val = 0;
            for (let i = 0; i < N_SIZE; i++, val >>= 4) {
              if ((i & 7) === 0) {
                val = Prun[i >> 3];
                if (!hasZero(val ^ selMask)) {
                  i += 7;
                  continue;
                }
              }
              if ((val & 0xf) !== select) continue;
              const raw = i % N_RAW,
                sym = (i / N_RAW) | 0;
              let flip = 0,
                fsym = 0;
              if (ISTFP) {
                flip = FlipR2S[raw];
                fsym = flip & 7;
                flip >>= 3;
              }
              for (let m = 0; m < NM; m++) {
                let symx = SymMv[sym][m],
                  rawx;
                if (ISTFP) rawx = FlipS2RF[FlipMove[flip][Sym8Move[(m << 3) | fsym]] ^ fsym ^ (symx & SYM_MASK)];
                else rawx = RawConj[RawMove[raw][m]][symx & SYM_MASK];
                symx >>= SYM_SHIFT;
                const idx = symx * N_RAW + rawx,
                  prun = getPruning(Prun, idx);
                if (prun !== check) {
                  if (prun < depth - 1) m += (NAM >> m) & 3;
                  continue;
                }
                if (inv) {
                  setPruning(Prun, i, xorVal);
                  break;
                }
                setPruning(Prun, idx, xorVal);
                for (let j = 1, ss = SymState[symx]; (ss >>= 1) !== 0; j++) {
                  if ((ss & 1) !== 1) continue;
                  let ix = symx * N_RAW;
                  if (ISTFP) ix += FlipS2RF[FlipR2S[rawx] ^ j];
                  else ix += RawConj[rawx][j ^ ((E2C >> (j << 1)) & 3)];
                  if (getPruning(Prun, ix) === check) setPruning(Prun, ix, xorVal);
                }
              }
            }
          }
        }
        let inited = false;
        function initTables() {
          if (inited) return;
          inited = true;
          initMove();
          initSym();
          // perm sym
          initSym2Raw(N_PERM, EPermS2R, EPermR2S, (SymStatePerm = new Uint16Array(N_PERM_SYM)), 2);
          let cc = new CubieCube();
          for (let i = 0; i < N_PERM_SYM; i++) {
            cc.setEPerm(EPermS2R[i]);
            Perm2CombP[i] = getComb(cc.ea, 0, true) + getNParity(EPermS2R[i], 8) * 70;
            cc.invCubieCube();
            PermInvEdgeSym[i] = cc.getEPermSym();
          }
          for (let i = 0; i < N_MPERM; i++) {
            cc.setMPerm(i);
            cc.invCubieCube();
            MPermInv[i] = cc.getMPerm();
          }
          let c = new CubieCube(),
            d = new CubieCube();
          for (let i = 0; i < N_PERM_SYM; i++) {
            c.setCPerm(EPermS2R[i]);
            for (let j = 0; j < 10; j++) {
              CubieCube.CornMult(c, moveCube[ud2std[j]], d);
              CPermMove[i][j] = d.getCPermSym();
            }
          }
          for (let i = 0; i < N_PERM_SYM; i++) {
            c.setEPerm(EPermS2R[i]);
            for (let j = 0; j < 10; j++) {
              CubieCube.EdgeMult(c, moveCube[ud2std[j]], d);
              EPermMove[i][j] = d.getEPermSym();
            }
          }
          for (let i = 0; i < N_MPERM; i++) {
            c.setMPerm(i);
            for (let j = 0; j < 10; j++) {
              CubieCube.EdgeMult(c, moveCube[ud2std[j]], d);
              MPermMove[i][j] = d.getMPerm();
            }
            for (let j = 0; j < 16; j++) {
              CubieCube.EdgeConjugate(c, SymMultInv[0][j], d);
              MPermConj[i][j] = d.getMPerm();
            }
          }
          for (let i = 0; i < N_COMB; i++) {
            c.setCComb(i % 70);
            for (let j = 0; j < 10; j++) {
              CubieCube.CornMult(c, moveCube[ud2std[j]], d);
              CCombPMove[i][j] = d.getCComb() + 70 * (((P2_PARITY_MOVE >> j) & 1) ^ ((i / 70) | 0));
            }
            for (let j = 0; j < 16; j++) {
              CubieCube.CornConjugate(c, SymMultInv[0][j], d);
              CCombPConj[i][j] = d.getCComb() + 70 * ((i / 70) | 0);
            }
          }
          initSym2Raw(N_FLIP, FlipS2R, FlipR2S, (SymStateFlip = new Uint16Array(N_FLIP_SYM)), 0);
          initSym2Raw(N_TWIST, TwistS2R, TwistR2S, (SymStateTwist = new Uint16Array(N_TWIST_SYM)), 1);
          for (let i = 0; i < N_FLIP_SYM; i++) {
            c.setFlip(FlipS2R[i]);
            for (let j = 0; j < 18; j++) {
              CubieCube.EdgeMult(c, moveCube[j], d);
              FlipMove[i][j] = d.getFlipSym();
            }
          }
          for (let i = 0; i < N_TWIST_SYM; i++) {
            c.setTwist(TwistS2R[i]);
            for (let j = 0; j < 18; j++) {
              CubieCube.CornMult(c, moveCube[j], d);
              TwistMove[i][j] = d.getTwistSym();
            }
          }
          for (let i = 0; i < N_SLICE; i++) {
            c.setUDSlice(i);
            for (let j = 0; j < 18; j += 3) {
              CubieCube.EdgeMult(c, moveCube[j], d);
              UDSliceMove[i][j] = d.getUDSlice();
            }
            for (let j = 0; j < 16; j += 2) {
              CubieCube.EdgeConjugate(c, SymMultInv[0][j], d);
              UDSliceConj[i][j >> 1] = d.getUDSlice();
            }
          }
          for (let i = 0; i < N_SLICE; i++)
            for (let j = 0; j < 18; j += 3) {
              let u = UDSliceMove[i][j];
              for (let k = 1; k < 3; k++) {
                u = UDSliceMove[u][j];
                UDSliceMove[i][j + k] = u;
              }
            }
          initRawSymPrun(MCPermPrun, MPermMove, MPermConj, CPermMove, SymStatePerm, 0x8ea34);
          initRawSymPrun(EPermCCombPPrun, CCombPMove, CCombPConj, EPermMove, SymStatePerm, 0x7d824);
          initRawSymPrun(UDSliceTwistPrun, UDSliceMove, UDSliceConj, TwistMove, SymStateTwist, 0x69603);
          initRawSymPrun(UDSliceFlipPrun, UDSliceMove, UDSliceConj, FlipMove, SymStateFlip, 0x69603);
          initRawSymPrun(TwistFlipPrun, null, null, TwistMove, SymStateTwist, 0x19603);
        }
        class CoordCube {
          constructor() {
            this.twist = this.tsym = this.flip = this.fsym = this.slice = this.prun = this.twistc = this.flipc = 0;
          }
          setWithPrun(cc, depth) {
            let tw = cc.getTwistSym(),
              fl = cc.getFlipSym();
            this.tsym = tw & 7;
            this.twist = tw >> 3;
            this.prun = getPruning(TwistFlipPrun, (this.twist << 11) | FlipS2RF[fl ^ this.tsym]);
            if (this.prun > depth) return false;
            this.fsym = fl & 7;
            this.flip = fl >> 3;
            this.slice = cc.getUDSlice();
            this.prun = Math.max(
              this.prun,
              Math.max(
                getPruning(UDSliceTwistPrun, this.twist * N_SLICE + UDSliceConj[this.slice][this.tsym]),
                getPruning(UDSliceFlipPrun, this.flip * N_SLICE + UDSliceConj[this.slice][this.fsym]),
              ),
            );
            if (this.prun > depth) return false;
            const pc = new CubieCube();
            CubieCube.CornConjugate(cc, 1, pc);
            CubieCube.EdgeConjugate(cc, 1, pc);
            this.twistc = pc.getTwistSym();
            this.flipc = pc.getFlipSym();
            this.prun = Math.max(
              this.prun,
              getPruning(TwistFlipPrun, ((this.twistc >> 3) << 11) | FlipS2RF[this.flipc ^ (this.twistc & 7)]),
            );
            return this.prun <= depth;
          }
          doMovePrun(cc, m) {
            this.slice = UDSliceMove[cc.slice][m];
            this.flip = FlipMove[cc.flip][Sym8Move[(m << 3) | cc.fsym]];
            this.fsym = (this.flip & 7) ^ cc.fsym;
            this.flip >>= 3;
            this.twist = TwistMove[cc.twist][Sym8Move[(m << 3) | cc.tsym]];
            this.tsym = (this.twist & 7) ^ cc.tsym;
            this.twist >>= 3;
            this.prun = Math.max(
              Math.max(
                getPruning(UDSliceTwistPrun, this.twist * N_SLICE + UDSliceConj[this.slice][this.tsym]),
                getPruning(UDSliceFlipPrun, this.flip * N_SLICE + UDSliceConj[this.slice][this.fsym]),
              ),
              getPruning(TwistFlipPrun, (this.twist << 11) | FlipS2RF[(this.flip << 3) | (this.fsym ^ this.tsym)]),
            );
            return this.prun;
          }
          doMovePrunConj(cc, m) {
            m = SymMove[3][m];
            this.flipc = FlipMove[cc.flipc >> 3][Sym8Move[(m << 3) | (cc.flipc & 7)]] ^ (cc.flipc & 7);
            this.twistc = TwistMove[cc.twistc >> 3][Sym8Move[(m << 3) | (cc.twistc & 7)]] ^ (cc.twistc & 7);
            return getPruning(TwistFlipPrun, ((this.twistc >> 3) << 11) | FlipS2RF[this.flipc ^ (this.twistc & 7)]);
          }
        }
        // ---------- Search (SearchWCA behaviour, no axis restrictions, no optimal mode) ----------
        class SearchWCA {
          constructor() {
            this.move = new Int32Array(31);
            this.moveSol = new Int32Array(31);
            this.nodeUD = [];
            this.phase1Cubie = [];
            for (let i = 0; i < 21; i++) {
              this.nodeUD.push(new CoordCube());
              this.phase1Cubie.push(new CubieCube());
            }
            this.urfCubieCube = [];
            this.urfCoordCube = [];
            for (let i = 0; i < 6; i++) {
              this.urfCubieCube.push(new CubieCube());
              this.urfCoordCube.push(new CoordCube());
            }
            this.preMoveCubes = [null];
            for (let i = 0; i < MAX_PRE_MOVES; i++) this.preMoveCubes.push(new CubieCube());
            this.preMoves = new Int32Array(MAX_PRE_MOVES);
            this.cc = new CubieCube();
            this.preMoveLen = 0;
            this.maxPreMoves = 0;
            this.isRec = false;
            this.allowShorter = false;
            this.valid1 = 0;
            this.sols = null;
            this.sol = 0;
          }
          verify(fl) {
            let count = 0;
            const f = new Int8Array(54);
            try {
              const center = [fl[P("U5")], fl[P("R5")], fl[P("F5")], fl[P("D5")], fl[P("L5")], fl[P("B5")]].join("");
              for (let i = 0; i < 54; i++) {
                f[i] = center.indexOf(fl[i]);
                if (f[i] === -1) return -1;
                count += 1 << (f[i] << 2);
              }
            } catch (e) {
              return -1;
            }
            if (count !== 0x999999) return -1;
            toCubieCube(f, this.cc);
            return this.cc.verify();
          }
          solution(facelets, maxDepth, probeMax, probeMin, verbose) {
            initTables();
            const check = this.verify(facelets);
            if (check !== 0) return "Error " + Math.abs(check);
            this.startTime = Date.now();
            this.sol = maxDepth + 1;
            this.probeMax = probeMax;
            this.probeMin = Math.min(probeMin, probeMax);
            this.verbose = verbose;
            this.sols = null;
            this.isRec = false;
            this.initSearch();
            return this.search();
          }
          initSearch() {
            let cm = 0;
            const ss = this.cc.selfSymmetry();
            cm |= ((ss >> 16n) & 0xffffn) !== 0n ? 0x12 : 0;
            cm |= ((ss >> 32n) & 0xffffn) !== 0n ? 0x24 : 0;
            cm |= ((ss >> 48n) & 0xffffn) !== 0n ? 0x38 : 0;
            this.conjMask = cm;
            this.selfSym = Number(ss & 0xffffn);
            this.maxPreMoves = cm > 7 ? 0 : MAX_PRE_MOVES;
            for (let i = 0; i < 6; i++) {
              this.urfCubieCube[i].copy(this.cc);
              this.urfCoordCube[i].setWithPrun(this.urfCubieCube[i], 20);
              this.cc.URFConjugate();
              if (i % 3 === 2) this.cc.invCubieCube();
            }
          }
          phase1PreMoves(maxl, lm, cc, ssym) {
            this.preMoveLen = this.maxPreMoves - maxl;
            if (this.isRec ? this.depth1 === this.length1 - this.preMoveLen : this.preMoveLen === 0 || ((0x36fb7 >> lm) & 1) === 0) {
              this.depth1 = this.length1 - this.preMoveLen;
              this.phase1Cubie[0] = cc;
              this.allowShorter = this.depth1 === MIN_P1LENGTH_PRE && this.preMoveLen !== 0;
              if (
                this.nodeUD[this.depth1 + 1].setWithPrun(cc, this.depth1) &&
                this.phase1(this.nodeUD[this.depth1 + 1], ssym, this.depth1, -1) === 0
              )
                return 0;
            }
            if (maxl === 0 || this.preMoveLen + MIN_P1LENGTH_PRE >= this.length1) return 1;
            let skip = CubieCube.getSkipMoves(ssym);
            if (maxl === 1 || this.preMoveLen + 1 + MIN_P1LENGTH_PRE >= this.length1) skip |= 0x36fb7;
            lm = ((lm / 3) | 0) * 3;
            for (let m = 0; m < 18; m++) {
              if (m === lm || m === lm - 9 || m === lm + 9) {
                m += 2;
                continue;
              }
              if ((this.isRec && m !== this.preMoves[this.maxPreMoves - maxl]) || (skip & (1 << m)) !== 0) continue;
              CubieCube.CornMult(moveCube[m], cc, this.preMoveCubes[maxl]);
              CubieCube.EdgeMult(moveCube[m], cc, this.preMoveCubes[maxl]);
              this.preMoves[this.maxPreMoves - maxl] = m;
              if (this.phase1PreMoves(maxl - 1, m, this.preMoveCubes[maxl], ssym & moveCubeSym[m]) === 0) return 0;
            }
            return 1;
          }
          search() {
            for (this.length1 = this.isRec ? this.length1 : 0; this.length1 < this.sol; this.length1++) {
              this.maxDep2 = Math.min(MAX_DEPTH2, this.sol - this.length1 - 1);
              for (this.urfIdx = this.isRec ? this.urfIdx : 0; this.urfIdx < 6; this.urfIdx++) {
                if ((this.conjMask & (1 << this.urfIdx)) !== 0) continue;
                if (this.phase1PreMoves(this.maxPreMoves, -30, this.urfCubieCube[this.urfIdx], this.selfSym) === 0)
                  return this.sols === null ? "Error 8" : this.sols;
              }
            }
            return this.sols === null ? "Error 7" : this.sols;
          }
          initPhase2Pre() {
            this.isRec = false;
            if (Date.now() - this.startTime >= (this.sols === null ? this.probeMax : this.probeMin)) return 0;
            const d1 = this.depth1,
              mv = this.move,
              pc = this.phase1Cubie;
            for (let i = this.valid1; i < d1; i++) {
              CubieCube.CornMult(pc[i], moveCube[mv[i]], pc[i + 1]);
              CubieCube.EdgeMult(pc[i], moveCube[mv[i]], pc[i + 1]);
            }
            this.valid1 = d1;
            let p2corn = pc[d1].getCPermSym(),
              p2csym = p2corn & 0xf;
            p2corn >>= 4;
            let p2edge = pc[d1].getEPermSym(),
              p2esym = p2edge & 0xf;
            p2edge >>= 4;
            let p2mid = pc[d1].getMPerm(),
              edgei = CubieCube.getPermSymInv(p2edge, p2esym, false),
              corni = CubieCube.getPermSymInv(p2corn, p2csym, true);
            const lastMove = d1 === 0 ? -1 : mv[d1 - 1],
              lastPre = this.preMoveLen === 0 ? -1 : this.preMoves[this.preMoveLen - 1];
            let ret = 0;
            const p2switchMax = (this.preMoveLen === 0 ? 1 : 2) * (d1 === 0 ? 1 : 2);
            for (let p2switch = 0, mask = (1 << p2switchMax) - 1; p2switch < p2switchMax; p2switch++) {
              if (((mask >> p2switch) & 1) !== 0) {
                mask &= ~(1 << p2switch);
                ret = this.initPhase2(p2corn, p2csym, p2edge, p2esym, p2mid, edgei, corni);
                if (ret === 0 || ret > 2) break;
                else if (ret === 2) mask &= 0x4 << p2switch;
              }
              if (mask === 0) break;
              if ((p2switch & 1) === 0 && d1 > 0) {
                const m = std2ud[((lastMove / 3) | 0) * 3 + 1];
                mv[d1 - 1] = ud2std[m] * 2 - mv[d1 - 1];
                p2mid = MPermMove[p2mid][m];
                p2corn = CPermMove[p2corn][SymMoveUD[p2csym][m]];
                p2csym = SymMult[p2corn & 0xf][p2csym];
                p2corn >>= 4;
                p2edge = EPermMove[p2edge][SymMoveUD[p2esym][m]];
                p2esym = SymMult[p2edge & 0xf][p2esym];
                p2edge >>= 4;
                corni = CubieCube.getPermSymInv(p2corn, p2csym, true);
                edgei = CubieCube.getPermSymInv(p2edge, p2esym, false);
              } else if (this.preMoveLen > 0) {
                const m = std2ud[((lastPre / 3) | 0) * 3 + 1];
                this.preMoves[this.preMoveLen - 1] = ud2std[m] * 2 - this.preMoves[this.preMoveLen - 1];
                p2mid = MPermInv[MPermMove[MPermInv[p2mid]][m]];
                p2corn = CPermMove[corni >> 4][SymMoveUD[corni & 0xf][m]];
                corni = (p2corn & ~0xf) | SymMult[p2corn & 0xf][corni & 0xf];
                p2corn = CubieCube.getPermSymInv(corni >> 4, corni & 0xf, true);
                p2csym = p2corn & 0xf;
                p2corn >>= 4;
                p2edge = EPermMove[edgei >> 4][SymMoveUD[edgei & 0xf][m]];
                edgei = (p2edge & ~0xf) | SymMult[p2edge & 0xf][edgei & 0xf];
                p2edge = CubieCube.getPermSymInv(edgei >> 4, edgei & 0xf, false);
                p2esym = p2edge & 0xf;
                p2edge >>= 4;
              }
            }
            if (d1 > 0) mv[d1 - 1] = lastMove;
            if (this.preMoveLen > 0) this.preMoves[this.preMoveLen - 1] = lastPre;
            return ret === 0 ? 0 : 2;
          }
          initPhase2(p2corn, p2csym, p2edge, p2esym, p2mid, edgei, corni) {
            const prun = Math.max(
              getPruning(
                EPermCCombPPrun,
                (edgei >> 4) * N_COMB + CCombPConj[Perm2CombP[corni >> 4] & 0xff][SymMultInv[edgei & 0xf][corni & 0xf]],
              ),
              Math.max(
                getPruning(EPermCCombPPrun, p2edge * N_COMB + CCombPConj[Perm2CombP[p2corn] & 0xff][SymMultInv[p2esym][p2csym]]),
                getPruning(MCPermPrun, p2corn * N_MPERM + MPermConj[p2mid][p2csym]),
              ),
            );
            if (prun > this.maxDep2) return prun - this.maxDep2;
            let depth2;
            for (depth2 = this.maxDep2; depth2 >= prun; depth2--) {
              const ret = this.phase2(p2edge, p2esym, p2corn, p2csym, p2mid, depth2, this.depth1, 10);
              if (ret < 0) break;
              depth2 -= ret;
              this.sol = 0;
              for (let i = 0; i < this.depth1 + depth2; i++) this.appendSolMove(this.move[i]);
              for (let i = this.preMoveLen - 1; i >= 0; i--) this.appendSolMove(this.preMoves[i]);
              this.sols = this.solutionToString();
            }
            if (depth2 !== this.maxDep2) {
              this.maxDep2 = Math.min(MAX_DEPTH2, this.sol - this.length1 - 1);
              return Date.now() - this.startTime >= this.probeMin ? 0 : 1;
            }
            return 1;
          }
          phase1(node, ssym, maxl, lm) {
            if (node.prun === 0 && maxl < 5) {
              if (this.allowShorter || maxl === 0) {
                this.depth1 -= maxl;
                const r = this.initPhase2Pre();
                this.depth1 += maxl;
                return r;
              } else return 1;
            }
            const skip = CubieCube.getSkipMoves(ssym);
            for (let axis = 0; axis < 18; axis += 3) {
              if (axis === lm || axis === lm - 9) continue;
              for (let power = 0; power < 3; power++) {
                const m = axis + power;
                if ((this.isRec && m !== this.move[this.depth1 - maxl]) || (skip !== 0 && (skip & (1 << m)) !== 0)) continue;
                let prun = this.nodeUD[maxl].doMovePrun(node, m);
                if (prun > maxl) break;
                else if (prun === maxl) continue;
                prun = this.nodeUD[maxl].doMovePrunConj(node, m);
                if (prun > maxl) break;
                else if (prun === maxl) continue;
                this.move[this.depth1 - maxl] = m;
                this.valid1 = Math.min(this.valid1, this.depth1 - maxl);
                const ret = this.phase1(this.nodeUD[maxl], ssym & moveCubeSym[m], maxl - 1, axis);
                if (ret === 0) return 0;
                else if (ret >= 2) break;
              }
            }
            return 1;
          }
          appendSolMove(cur) {
            const ms = this.moveSol;
            if (this.sol === 0) {
              ms[this.sol++] = cur;
              return;
            }
            const aC = (cur / 3) | 0,
              aL = (ms[this.sol - 1] / 3) | 0;
            if (aC === aL) {
              const pw = ((cur % 3) + (ms[this.sol - 1] % 3) + 1) % 4;
              if (pw === 3) this.sol--;
              else ms[this.sol - 1] = aC * 3 + pw;
              return;
            }
            if (this.sol > 1 && aC % 3 === aL % 3 && aC === ((ms[this.sol - 2] / 3) | 0)) {
              const pw = ((cur % 3) + (ms[this.sol - 2] % 3) + 1) % 4;
              if (pw === 3) {
                ms[this.sol - 2] = ms[this.sol - 1];
                this.sol--;
              } else ms[this.sol - 2] = aC * 3 + pw;
              return;
            }
            ms[this.sol++] = cur;
          }
          phase2(edge, esym, corn, csym, mid, maxl, depth, lm) {
            if (edge === 0 && corn === 0 && mid === 0) return maxl;
            const moveMask = ckmv2bit[lm];
            for (let m = 0; m < 10; m++) {
              if (((moveMask >> m) & 1) !== 0) {
                m += (0x42 >> m) & 3;
                continue;
              }
              const midx = MPermMove[mid][m];
              let cornx = CPermMove[corn][SymMoveUD[csym][m]];
              const csymx = SymMult[cornx & 0xf][csym];
              cornx >>= 4;
              let edgex = EPermMove[edge][SymMoveUD[esym][m]];
              const esymx = SymMult[edgex & 0xf][esym];
              edgex >>= 4;
              const edgei = CubieCube.getPermSymInv(edgex, esymx, false),
                corni = CubieCube.getPermSymInv(cornx, csymx, true);
              let prun = getPruning(
                EPermCCombPPrun,
                (edgei >> 4) * N_COMB + CCombPConj[Perm2CombP[corni >> 4] & 0xff][SymMultInv[edgei & 0xf][corni & 0xf]],
              );
              if (prun > maxl + 1) return maxl - prun + 1;
              else if (prun >= maxl) {
                m += (0x42 >> m) & 3 & (maxl - prun);
                continue;
              }
              prun = Math.max(
                getPruning(MCPermPrun, cornx * N_MPERM + MPermConj[midx][csymx]),
                getPruning(EPermCCombPPrun, edgex * N_COMB + CCombPConj[Perm2CombP[cornx] & 0xff][SymMultInv[esymx][csymx]]),
              );
              if (prun >= maxl) {
                m += (0x42 >> m) & 3 & (maxl - prun);
                continue;
              }
              const ret = this.phase2(edgex, esymx, cornx, csymx, midx, maxl - 1, depth + 1, m);
              if (ret >= 0) {
                this.move[depth] = ud2std[m];
                return ret;
              }
            }
            return -1;
          }
          solutionToString() {
            const out = [];
            const urf = (this.verbose & INVERSE_SOLUTION) !== 0 ? (this.urfIdx + 3) % 6 : this.urfIdx;
            if (urf < 3) {
              for (let s = 0; s < this.sol; s++) out.push(move2str[urfMove[urf][this.moveSol[s]]]);
            } else {
              for (let s = this.sol - 1; s >= 0; s--) out.push(move2str[urfMove[urf][this.moveSol[s]]]);
            }
            return out.join(" ") + " ";
          }
        }
        // ---------- java.util.Random compatible sources ----------
        class JRandom {
          nextInt(n) {
            if ((n & -n) === n) return Number((BigInt(n) * BigInt(this.next(31))) >> 31n);
            let bits, val;
            do {
              bits = this.next(31);
              val = bits % n;
            } while (bits - val + (n - 1) > 2147483647);
            return val;
          }
        }
        class SecureRand extends JRandom {
          next(b) {
            const u = new Uint32Array(1);
            crypto.getRandomValues(u);
            return b === 32 ? u[0] | 0 : u[0] >>> (32 - b);
          }
        }
        function randomCube(g, type = "all") {
          // Tools.randomCube(Random) for 'all'; 'edges'/'corners' keep the other piece type solved (cp/ep index 0 = identity, so the random one must be an even permutation)
          const rp = (n, N, par) => {
            let x;
            do {
              x = g.nextInt(N);
            } while (getNParity(x, n) !== par);
            return x;
          };
          let cp, ep, co, eo;
          if (type === "edges") {
            cp = 0;
            co = 0;
            ep = rp(12, 479001600, 0);
            eo = g.nextInt(2048);
          } else if (type === "corners") {
            ep = 0;
            eo = 0;
            cp = rp(8, 40320, 0);
            co = g.nextInt(2187);
          } else {
            cp = g.nextInt(40320);
            const parity = getNParity(cp, 8);
            ep = rp(12, 479001600, parity);
            co = g.nextInt(2187);
            eo = g.nextInt(2048);
          }
          return toFaceCube(new CubieCube(cp, co, ep, eo));
        }
        // ---------- TNoodle 3x3 scrambler ----------
        const MAX_LEN = 21,
          TIMEOUT = 60000,
          TIMEMIN = 200,
          searcher = new SearchWCA();
        const SOLVED = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
        const solveIn1 = (fl) => {
          if (fl === SOLVED) return "";
          const s = searcher.solution(fl, 1, TIMEOUT, 0, 0).trim();
          return s === "Error 7" ? null : s;
        };
        function generate(rnd = new SecureRand(), probeMin = TIMEMIN, type = "all") {
          // ThreeByThreeCubePuzzle.generateRandomMoves + Puzzle.generateWcaScramble loop (min distance 2)
          for (;;) {
            const fl = randomCube(rnd, type);
            const s = searcher.solution(fl, MAX_LEN, TIMEOUT, probeMin, INVERSE_SOLUTION).trim();
            if (s.startsWith("Error")) throw new Error(s + " for " + fl);
            if (solveIn1(fl) !== null) continue;
            return { moves: parse(s), facelets: fl, type };
          }
        }
        const name = (m) => FACE[(m / 3) | 0] + ["", "2", "'"][m % 3];
        const parse = (s) =>
          s
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((t) => FACE.indexOf(t[0]) * 3 + (t[1] === "2" ? 1 : t[1] === "'" ? 2 : 0));
        const fmt = (a) => a.map(name).join(" ");
        const rm = (n, g = new SecureRand()) => {
          const o = [];
          let a = -1;
          for (let i = 0; i < n; i++) {
            let f;
            do {
              f = g.nextInt(6);
            } while (f % 3 === a);
            a = f % 3;
            o.push(f * 3 + g.nextInt(3));
          }
          return fmt(o);
        };
        const randomFacelets = (type = "all", rnd = new SecureRand()) => randomCube(rnd, type);
        const solveFacelets = (fl, probeMin = TIMEMIN) => {
          if (solveIn1(fl) !== null) return null;
          const s = searcher.solution(fl, MAX_LEN, TIMEOUT, probeMin, INVERSE_SOLUTION).trim();
          return s.startsWith("Error") ? null : { moves: parse(s), facelets: fl };
        };
        return { generate, parse, fmt, rm, randomFacelets, solveFacelets };
      })();
if (typeof globalThis !== 'undefined') globalThis.TN = TN;
export { TN };
