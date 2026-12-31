import { BLDFilter } from "./bld-filter.js?v=74";

/* ===== Bluetooth Smart-Cube Telemetry ===== */
      const SmartCube = (() => {
        const QIYI_SVC = "0000fff0-0000-1000-8000-00805f9b34fb";
        const QIYI_CHR = "0000fff6-0000-1000-8000-00805f9b34fb";
        const QIYI_DEFAULT_MAC = "CC:A3:00:00:0C:41";
        const QIYI_KEY = new Uint8Array([87, 177, 249, 171, 205, 90, 232, 167, 156, 185, 140, 231, 87, 140, 81, 8]);
        const QIYI_HELLO_PREFIX = [0x00, 0x6b, 0x01, 0x00, 0x00, 0x22, 0x06, 0x00, 0x02, 0x08, 0x00];
        const QIYI_FACE_MAP = "LRDUFB";
        const QIYI_MOVES = {
          1: "L'", 2: "L", 3: "R'", 4: "R", 5: "D'", 6: "D",
          7: "U'", 8: "U", 9: "F'", 10: "F", 11: "B'", 12: "B",
        };
        const QIYI_PREFIXES = ["QY-QYSC", "XMD-TornadoV4-i"];

        const GOCUBE_SVC = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
        const GIIKER_SVC = "0000aadb-0000-1000-8000-00805f9b34fb";
        const GIIKER_CHR = "0000aadc-0000-1000-8000-00805f9b34fb";
        const GIIKER_KEY = [
          176, 81, 104, 224, 86, 137, 237, 119, 38, 26, 193, 161, 210, 126, 150, 81, 93, 13,
          236, 249, 89, 235, 88, 24, 113, 81, 214, 131, 130, 199, 2, 169, 39, 165, 171, 41,
        ];
        const GIIKER_FACES = ["", "B", "D", "L", "U", "R", "F"];
        const GIIKER_TURNS = { 1: "", 2: "2", 3: "'" };
        const GOCUBE_MOVES = ["B", "B'", "F", "F'", "U", "U'", "D", "D'", "R", "R'", "L", "L'"];

        const GAN_SVC = "6e400001-b5a3-f393-e0a9-e50e24dc4179";
        const GAN_NOTIFY = "28be4cb6-cd67-11e9-a32f-2a2ae2dbcce4";
        const GAN_WRITE = "28be4a4a-cd67-11e9-a32f-2a2ae2dbcce4";
        const GAN_KEY = [0x01, 0x02, 0x42, 0x28, 0x31, 0x91, 0x16, 0x07, 0x20, 0x05, 0x18, 0x54, 0x42, 0x11, 0x12, 0x53];
        const GAN_IV = [0x11, 0x03, 0x32, 0x28, 0x21, 0x01, 0x76, 0x27, 0x20, 0x95, 0x78, 0x14, 0x32, 0x12, 0x02, 0x43];
        const GAN_MOVES = ["U", "U'", "R", "R'", "F", "F'", "D", "D'", "L", "L'", "B", "B'"];
        const GAN_PREFIXES = ["GAN", "MG", "AiCube"];
        const GAN_GEN3_SVC = "8653000a-43e6-47b7-9cb0-5fc21d4ae340";
        const GAN_GEN3_NOTIFY = "8653000b-43e6-47b7-9cb0-5fc21d4ae340";
        const GAN_GEN3_WRITE = "8653000c-43e6-47b7-9cb0-5fc21d4ae340";
        const GAN_GEN4_SVC = "00000010-0000-fff7-fff6-fff5fff4fff0";
        const GAN_GEN4_NOTIFY = "0000fff6-0000-1000-8000-00805f9b34fb";
        const GAN_GEN4_WRITE = "0000fff5-0000-1000-8000-00805f9b34fb";
        const GAN_GEN4_WRITE_ALT = "0000fff7-0000-1000-8000-00805f9b34fb";
        const GAN_ONEHOT_FACES = { 2: "U", 32: "R", 8: "F", 1: "D", 16: "L", 4: "B" };
        function decodeGanOneHotMove(faceBits, dirBits) {
          const face = GAN_ONEHOT_FACES[faceBits];
          if (!face) return null;
          return dirBits === 1 ? face + "'" : face;
        }

        const MOYU_SVC = "0783b03e-7735-b5a0-1760-a305d2795cb0";
        const MOYU_NOTIFY = "0783b03e-7735-b5a0-1760-a305d2795cb1";
        const MOYU_WRITE = "0783b03e-7735-b5a0-1760-a305d2795cb2";
        const MOYU_KEY = [0x15, 0x77, 0x3a, 0x5c, 0x67, 0x0e, 0x2d, 0x1f, 0x17, 0x67, 0x2a, 0x13, 0x9b, 0x67, 0x52, 0x57];
        const MOYU_IV = [0x11, 0x23, 0x26, 0x25, 0x86, 0x2a, 0x2c, 0x3b, 0x55, 0x06, 0x7f, 0x31, 0x7e, 0x67, 0x21, 0x57];
        const MOYU_MOVES = ["F", "F'", "B", "B'", "U", "U'", "D", "D'", "L", "L'", "R", "R'"];
        const MOYU_PREFIXES = ["WCU_MY", "MY", "Moyu", "MoYu"];

        const PROTOS = {
          qiyi: {
            name: "QiYi / X-Man",
            services: [QIYI_SVC],
            namePrefixes: QIYI_PREFIXES,
          },
          gan: {
            name: "GAN Gen2 / Gen3 / Gen4 / Monster Go",
            services: [GAN_SVC, GAN_GEN3_SVC, GAN_GEN4_SVC],
            namePrefixes: GAN_PREFIXES,
          },
          moyu: {
            name: "MoYu WeiLong AI",
            services: [MOYU_SVC],
            namePrefixes: MOYU_PREFIXES,
          },
          gocube: {
            name: "GoCube / Rubik's Connected",
            services: [GOCUBE_SVC],
            namePrefixes: ["GoCube", "Rubiks"],
          },
          giiker: {
            name: "Giiker / Xiaomi Mi",
            services: [GIIKER_SVC],
            namePrefixes: ["GiC", "GiS", "Mi Smart"],
          },
          custom: {
            name: "Other / Custom BLE",
            services: [GOCUBE_SVC, GIIKER_SVC, QIYI_SVC, GAN_SVC, MOYU_SVC, "0000ffe0-0000-1000-8000-00805f9b34fb"],
            namePrefixes: [],
          },
        };
        const CUSTOM_PROTOS = new Map();
        function normalizeUuid(raw) {
          const t = String(raw || "").trim().toLowerCase();
          if (!t) return null;
          const hex16 = t.replace(/^0x/, "");
          if (/^[0-9a-f]{4}$/.test(hex16)) return `0000${hex16}-0000-1000-8000-00805f9b34fb`;
          if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(t)) return t;
          return null;
        }
        function registerProtocol(id, spec) {
          const key = String(id || "").trim().toLowerCase();
          if (!key || !spec || typeof spec !== "object") throw new Error("Invalid protocol registration");
          const svcs = (spec.services || []).map(normalizeUuid).filter(Boolean);
          CUSTOM_PROTOS.set(key, {
            id: key,
            name: spec.name || key,
            services: svcs,
            namePrefixes: Array.isArray(spec.namePrefixes) ? spec.namePrefixes : [],
            match: typeof spec.match === "function" ? spec.match : null,
            attach: typeof spec.attach === "function" ? spec.attach : null,
            decode: typeof spec.decode === "function" ? spec.decode : null,
          });
          return listProtocols();
        }

        /* ===== Optional Gyroscope Quaternion & 24-Orientation Engine ===== */
        const qNorm = (q) => {
          const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
          return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
        };
        const qConj = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
        const qMul = (a, b) => ({
          x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
          y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
          z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
          w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
        });
        const qRotVec = (q, v) => {
          const u = { x: q.x, y: q.y, z: q.z };
          const s = q.w;
          const dotUV = u.x * v[0] + u.y * v[1] + u.z * v[2];
          const dotUU = u.x * u.x + u.y * u.y + u.z * u.z;
          const cx = u.y * v[2] - u.z * v[1];
          const cy = u.z * v[0] - u.x * v[2];
          const cz = u.x * v[1] - u.y * v[0];
          return [
            2 * dotUV * u.x + (s * s - dotUU) * v[0] + 2 * s * cx,
            2 * dotUV * u.y + (s * s - dotUU) * v[1] + 2 * s * cy,
            2 * dotUV * u.z + (s * s - dotUU) * v[2] + 2 * s * cz,
          ];
        };
        const FACE_AXES = [
          ["W", [0, 1, 0]], ["Y", [0, -1, 0]],
          ["G", [0, 0, 1]], ["B", [0, 0, -1]],
          ["R", [1, 0, 0]], ["O", [-1, 0, 0]],
        ];
        function snapFacingFromQuat(qRel) {
          const invQ = qConj(qRel);
          const upLocal = qRotVec(invQ, [0, 1, 0]);
          const frLocal = qRotVec(invQ, [0, 0, 1]);
          let bestU = null, bestUDot = 0.85;
          let bestF = null, bestFDot = 0.85;
          for (const [col, ax] of FACE_AXES) {
            const du = upLocal[0] * ax[0] + upLocal[1] * ax[1] + upLocal[2] * ax[2];
            if (du > bestUDot) { bestUDot = du; bestU = col; }
            const df = frLocal[0] * ax[0] + frLocal[1] * ax[1] + frLocal[2] * ax[2];
            if (df > bestFDot) { bestFDot = df; bestF = col; }
          }
          return bestU && bestF && bestU !== bestF ? bestU + bestF : null;
        }
        function handleGyroQuat(rawQ) {
          if (!gyroEnabled || !rawQ) return;
          const q = qNorm(rawQ);
          gyroLastQ = q;
          if (!gyroHome) gyroHome = q;
          const qRel = qNorm(qMul(qConj(gyroHome), q));
          const nextFacing = snapFacingFromQuat(qRel);
          let rotated = false;
          if (nextFacing && nextFacing !== gyroFacing) {
            gyroFacing = nextFacing;
            gyroRotations++;
            rotated = true;
          }
          const ev = { q: qRel, facing: gyroFacing, rotated, rotations: gyroRotations, t: Date.now() };
          orientListeners.forEach((fn) => { try { fn(ev); } catch {} });
          if (rotated) emitStatus();
        }
        function calibrateGyro() {
          gyroHome = gyroLastQ ? { ...gyroLastQ } : null;
          gyroFacing = "WG";
          gyroRotations = 0;
          emitStatus();
        }
        function setGyroEnabled(flag) {
          gyroEnabled = !!flag;
          if (!gyroEnabled) { gyroHome = null; gyroFacing = "WG"; gyroRotations = 0; }
          if (moyuWriteFn) {
            try {
              const cmd = new Uint8Array(20);
              cmd[0] = 0xac;
              cmd[2] = gyroEnabled ? 1 : 0;
              moyuWriteFn(cmd);
            } catch {}
          }
          emitStatus();
          return gyroEnabled;
        }
        function onOrientation(fn) {
          orientListeners.add(fn);
          return () => orientListeners.delete(fn);
        }

        function listProtocols() {
          const builtIn = Object.entries(PROTOS).map(([id, p]) => ({ id, name: p.name, services: p.services.slice(), builtIn: true }));
          const ext = [...CUSTOM_PROTOS.values()].map((p) => ({ id: p.id, name: p.name, services: p.services.slice(), builtIn: false }));
          return [...builtIn, ...ext];
        }

        /* ===== Pure-JS AES-128-ECB & CRC-16/MODBUS (zero external dependencies) ===== */
        const AES = (() => {
          const SBOX = new Uint8Array([
            0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
            0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
            0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
            0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
            0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
            0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
            0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
            0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
            0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
            0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
            0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
            0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
            0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
            0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
            0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
            0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16,
          ]);
          const INV_SBOX = new Uint8Array(256);
          for (let i = 0; i < 256; i++) INV_SBOX[SBOX[i]] = i;
          const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];
          const xtime = (a) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;
          const mul = (a, b) => {
            let r = 0;
            for (let i = 0; i < 8; i++) {
              if (b & 1) r ^= a;
              a = xtime(a);
              b >>= 1;
            }
            return r;
          };
          function expandKey(key) {
            const rk = new Uint8Array(176);
            rk.set(key);
            for (let i = 16, r = 0; i < 176; i += 4) {
              let t0 = rk[i - 4], t1 = rk[i - 3], t2 = rk[i - 2], t3 = rk[i - 1];
              if ((i & 15) === 0) {
                const tmp = t0;
                t0 = SBOX[t1] ^ RCON[r++];
                t1 = SBOX[t2];
                t2 = SBOX[t3];
                t3 = SBOX[tmp];
              }
              rk[i] = rk[i - 16] ^ t0;
              rk[i + 1] = rk[i - 15] ^ t1;
              rk[i + 2] = rk[i - 14] ^ t2;
              rk[i + 3] = rk[i - 13] ^ t3;
            }
            return rk;
          }
          function encBlock(inp, off, out, rk) {
            const s = new Uint8Array(16);
            for (let i = 0; i < 16; i++) s[i] = inp[off + i] ^ rk[i];
            for (let r = 1; r <= 10; r++) {
              const t = new Uint8Array(16);
              t[0] = SBOX[s[0]];   t[1] = SBOX[s[5]];   t[2] = SBOX[s[10]];  t[3] = SBOX[s[15]];
              t[4] = SBOX[s[4]];   t[5] = SBOX[s[9]];   t[6] = SBOX[s[14]];  t[7] = SBOX[s[3]];
              t[8] = SBOX[s[8]];   t[9] = SBOX[s[13]];  t[10] = SBOX[s[2]];  t[11] = SBOX[s[7]];
              t[12] = SBOX[s[12]]; t[13] = SBOX[s[1]];  t[14] = SBOX[s[6]];  t[15] = SBOX[s[11]];
              const ro = r * 16;
              if (r < 10) {
                for (let c = 0; c < 16; c += 4) {
                  const a0 = t[c], a1 = t[c + 1], a2 = t[c + 2], a3 = t[c + 3];
                  const xr = a0 ^ a1 ^ a2 ^ a3;
                  s[c]     = a0 ^ xr ^ xtime(a0 ^ a1) ^ rk[ro + c];
                  s[c + 1] = a1 ^ xr ^ xtime(a1 ^ a2) ^ rk[ro + c + 1];
                  s[c + 2] = a2 ^ xr ^ xtime(a2 ^ a3) ^ rk[ro + c + 2];
                  s[c + 3] = a3 ^ xr ^ xtime(a3 ^ a0) ^ rk[ro + c + 3];
                }
              } else {
                for (let i = 0; i < 16; i++) out[off + i] = t[i] ^ rk[ro + i];
              }
            }
          }
          function decBlock(inp, off, out, rk) {
            const s = new Uint8Array(16);
            for (let i = 0; i < 16; i++) s[i] = inp[off + i] ^ rk[160 + i];
            for (let r = 9; r >= 0; r--) {
              const t = new Uint8Array(16);
              t[0] = INV_SBOX[s[0]];   t[1] = INV_SBOX[s[13]];  t[2] = INV_SBOX[s[10]];  t[3] = INV_SBOX[s[7]];
              t[4] = INV_SBOX[s[4]];   t[5] = INV_SBOX[s[1]];   t[6] = INV_SBOX[s[14]];  t[7] = INV_SBOX[s[11]];
              t[8] = INV_SBOX[s[8]];   t[9] = INV_SBOX[s[5]];   t[10] = INV_SBOX[s[2]];  t[11] = INV_SBOX[s[15]];
              t[12] = INV_SBOX[s[12]]; t[13] = INV_SBOX[s[9]];  t[14] = INV_SBOX[s[6]];  t[15] = INV_SBOX[s[3]];
              const ro = r * 16;
              for (let i = 0; i < 16; i++) t[i] ^= rk[ro + i];
              if (r > 0) {
                for (let c = 0; c < 16; c += 4) {
                  const a0 = t[c], a1 = t[c + 1], a2 = t[c + 2], a3 = t[c + 3];
                  s[c]     = mul(a0, 14) ^ mul(a1, 11) ^ mul(a2, 13) ^ mul(a3, 9);
                  s[c + 1] = mul(a0, 9)  ^ mul(a1, 14) ^ mul(a2, 11) ^ mul(a3, 13);
                  s[c + 2] = mul(a0, 13) ^ mul(a1, 9)  ^ mul(a2, 14) ^ mul(a3, 11);
                  s[c + 3] = mul(a0, 11) ^ mul(a1, 13) ^ mul(a2, 9)  ^ mul(a3, 14);
                }
              } else {
                for (let i = 0; i < 16; i++) out[off + i] = t[i];
              }
            }
          }
          const QIYI_RK = expandKey(QIYI_KEY);
          function ecbEncrypt(data, key = null) {
            const rk = key ? expandKey(key) : QIYI_RK;
            const padLen = Math.max(16, Math.ceil(data.length / 16) * 16);
            const padded = new Uint8Array(padLen);
            padded.set(data);
            const out = new Uint8Array(padLen);
            for (let off = 0; off < padLen; off += 16) encBlock(padded, off, out, rk);
            return out;
          }
          function ecbDecrypt(data, key = null) {
            const rk = key ? expandKey(key) : QIYI_RK;
            const n = data.length - (data.length % 16);
            const out = new Uint8Array(n);
            for (let off = 0; off < n; off += 16) decBlock(data, off, out, rk);
            return out;
          }
          return { ecbEncrypt, ecbDecrypt, expandKey, encBlock, decBlock };
        })();

        /* ===== Salted AES-128-CBC-variant (GAN Gen2 & MoYu WeiLong AI) ===== */
        function extractBits(buf, startBit, numBits) {
          let byteNum = Math.floor(startBit / 8);
          const start = startBit % 8;
          let val = (buf[byteNum++] & 0xff) & (0xff >> start);
          let rem = 8 - start;
          while (numBits > rem) {
            val = (val << 8) | (buf[byteNum++] & 0xff);
            numBits -= rem;
            rem = 8;
          }
          return val >> (rem - numBits);
        }
        function makeSaltedCipher(rootKey, rootIv, macStr) {
          const salt = parseMacReversed(macStr || QIYI_DEFAULT_MAC);
          const key = new Uint8Array(rootKey);
          const iv = new Uint8Array(rootIv);
          for (let i = 0; i < 6; i++) {
            key[i] = (key[i] + salt[i]) % 255;
            iv[i] = (iv[i] + salt[i]) % 255;
          }
          const rk = AES.expandKey(key);
          return {
            decrypt(data) {
              const copy = new Uint8Array(data);
              if (copy.length < 16) return copy;
              const off = copy.length - 16;
              if (off > 0) {
                AES.decBlock(copy, off, copy, rk);
                for (let i = 0; i < 16; i++) copy[off + i] ^= iv[i];
              }
              AES.decBlock(copy, 0, copy, rk);
              for (let i = 0; i < 16; i++) copy[i] ^= iv[i];
              return copy;
            },
            encrypt(data) {
              const copy = new Uint8Array(data);
              if (copy.length < 16) return copy;
              for (let i = 0; i < 16; i++) copy[i] ^= iv[i];
              AES.encBlock(copy, 0, copy, rk);
              const off = copy.length - 16;
              if (off > 0) {
                for (let i = 0; i < 16; i++) copy[off + i] ^= iv[i];
                AES.encBlock(copy, off, copy, rk);
              }
              return copy;
            },
          };
        }

        function crc16Modbus(data, len = data.length) {
          let crc = 0xffff;
          for (let i = 0; i < len; i++) {
            crc ^= data[i];
            for (let b = 0; b < 8; b++) crc = (crc & 1) ? ((crc >>> 1) ^ 0xa001) : (crc >>> 1);
          }
          return crc & 0xffff;
        }
        function parseMacReversed(macStr) {
          const hex = String(macStr || QIYI_DEFAULT_MAC).replace(/[^0-9a-fA-F]/g, "");
          const clean = hex.length === 12 ? hex : "CCA300000C41";
          const out = new Uint8Array(6);
          for (let i = 0; i < 6; i++) out[i] = parseInt(clean.slice((5 - i) * 2, (5 - i) * 2 + 2), 16);
          // Safety guard: guarantee coalesced sequence matches raw state modulo cube orientation
          try {
            const rawStr = rawEntries.map((e) => e.m).join(" ");
            const outStr = out.map((e) => e.m).join(" ");
            const sRaw = "" + BLDFilter.frame(BLDFilter.run(rawStr, BLDFilter.ID), "U:F");
            const sOut = "" + BLDFilter.frame(BLDFilter.run(outStr, BLDFilter.ID), "U:F");
            if (sRaw !== sOut) return rawEntries;
          } catch {}
          return out;
        }
        function buildQiyiHelloPayload(macStr) {
          const rev = parseMacReversed(macStr);
          const payload = new Uint8Array(QIYI_HELLO_PREFIX.length + 6);
          payload.set(QIYI_HELLO_PREFIX, 0);
          payload.set(rev, QIYI_HELLO_PREFIX.length);
          return payload;
        }
        function buildQiyiFrame(payload) {
          const totalLen = payload.length + 4;
          const frame = new Uint8Array(totalLen);
          frame[0] = 0xfe;
          frame[1] = totalLen;
          frame.set(payload, 2);
          const crc = crc16Modbus(frame, totalLen - 2);
          frame[totalLen - 2] = crc & 0xff;
          frame[totalLen - 1] = (crc >> 8) & 0xff;
          return AES.ecbEncrypt(frame);
        }
        function decodeQiyiFacelets(dec) {
          if (!dec || dec.length < 34) return null;
          let fl = "";
          for (let i = 0; i < 54; i++) {
            const byte = dec[7 + (i >> 1)];
            const nib = (byte >> ((i % 2) * 4)) & 0x0f;
            const ch = QIYI_FACE_MAP[nib];
            if (!ch) return null;
            fl += ch;
          }
          return fl;
        }
        function parseQiyiPacket(rawBytes) {
          if (!rawBytes || rawBytes.length < 16 || rawBytes.length % 16 !== 0) return null;
          const dec = AES.ecbDecrypt(rawBytes);
          if (dec[0] !== 0xfe) return null;
          const len = dec[1];
          if (len < 7 || len > dec.length) return null;
          const crcGot = dec[len - 2] | (dec[len - 1] << 8);
          if (crc16Modbus(dec, len - 2) !== crcGot) return null;
          const opcode = dec[2];
          const ts = (((dec[3] << 24) | (dec[4] << 16) | (dec[5] << 8) | dec[6]) >>> 0);
          const ackPayload = (opcode === 0x02 || opcode === 0x03) ? dec.slice(2, 7) : null;
          if (opcode === 0x02) {
            const facelets = len >= 36 ? decodeQiyiFacelets(dec) : null;
            const bat = len >= 38 && dec.length > 35 ? Math.min(100, Math.max(0, dec[35])) : null;
            return { opcode, ts, ackPayload, facelets, battery: bat };
          }
          if (opcode === 0x03) {
            const facelets = len >= 37 ? decodeQiyiFacelets(dec) : null;
            const moveCode = dec.length > 34 ? dec[34] : 0;
            const move = QIYI_MOVES[moveCode] || null;
            return { opcode, ts, ackPayload, facelets, moveCode, move };
          }
          return { opcode, ts, ackPayload };
        }

        let connected = false,
          mode = "none", // "none" | "ble"
          activeProto = null,
          deviceName = "",
          battery = null,
          device = null,
          qiyiChar = null,
          qiyiWriteQueue = Promise.resolve(),
          qiyiHelloTimer = null,
          lastQiyiTs = null,
          hwStateSynced = false,
          reconnecting = false,
          manualDisconnect = false,
          lastBleOpts = null,
          cubeState = BLDFilter.ID.slice(),
          listeners = new Set(),
          statusListeners = new Set(),
          orientListeners = new Set(),
          gyroEnabled = false,
          gyroHome = null,
          gyroLastQ = null,
          gyroFacing = "WG",
          gyroRotations = 0,
          moyuWriteFn = null;

        const getBluetooth = () => {
          try {
            if (typeof window !== "undefined" && window.top && window.top !== window && window.top.navigator && window.top.navigator.bluetooth) {
              return window.top.navigator.bluetooth;
            }
          } catch {}
          return typeof navigator !== "undefined" ? navigator.bluetooth : null;
        };
        const bleSupported = () => !!getBluetooth();
        const isSolved = (st) => st.every((v, i) => v === i);
        const emitStatus = () => {
          const info = getStatus();
          statusListeners.forEach((fn) => { try { fn(info); } catch {} });
        };
        /* Precomputed piece indices for color-neutral 6-face CFOP & parity-aware 3BLD milestone detection */
        const EDGE_PIECES = [], CORN_PIECES = [];
        (() => {
          const byPc = {};
          for (let i = 0; i < 54; i++) {
            const k = BLDFilter.pc(i);
            (byPc[k] = byPc[k] || []).push(i);
          }
          for (const grp of Object.values(byPc)) {
            if (grp.length === 2) EDGE_PIECES.push(grp);
            else if (grp.length === 3) CORN_PIECES.push(grp);
          }
        })();
        const FACE_AX = {
          U: [1, 1, "D"], D: [1, -1, "U"],
          F: [2, 1, "B"], B: [2, -1, "F"],
          R: [0, 1, "L"], L: [0, -1, "R"],
        };
        const CROSS_BY_FACE = {}, F2L_BY_FACE = {}, F2L_SLOTS_BY_FACE = {}, LL_BY_FACE = {};
        for (const f of ["U", "D", "F", "B", "R", "L"]) {
          const [ax, sgn, opp] = FACE_AX[f];
          const oAx = [0, 1, 2].filter((a) => a !== ax);
          CROSS_BY_FACE[f] = EDGE_PIECES.filter((grp) => BLDFilter.S[grp[0]][0][ax] === sgn).flat();
          const eqEdges = EDGE_PIECES.filter((grp) => BLDFilter.S[grp[0]][0][ax] === 0);
          const flCorners = CORN_PIECES.filter((grp) => BLDFilter.S[grp[0]][0][ax] === sgn);
          F2L_SLOTS_BY_FACE[f] = flCorners.map((cGrp) => {
            const cp = BLDFilter.S[cGrp[0]][0];
            const eGrp = eqEdges.find((eg) => {
              const ep = BLDFilter.S[eg[0]][0];
              return ep[oAx[0]] === cp[oAx[0]] && ep[oAx[1]] === cp[oAx[1]];
            }) || [];
            return [...cGrp, ...eGrp];
          });
          F2L_BY_FACE[f] = [...CROSS_BY_FACE[f], ...F2L_SLOTS_BY_FACE[f].flat()];
          LL_BY_FACE[f] = { opp, cells: BLDFilter.CELL[opp].slice() };
        }

        function inspectMilestones(st) {
          let solvedEdges = 0, solvedCorners = 0;
          for (const grp of EDGE_PIECES) if (grp.every((i) => st[i] === i)) solvedEdges++;
          for (const grp of CORN_PIECES) if (grp.every((i) => st[i] === i)) solvedCorners++;
          const edgesSolved = solvedEdges === 12;
          const cornersSolved = solvedCorners === 8;
          const bldEdgesDone = (solvedEdges === 12 && solvedCorners <= 6) || (solvedEdges === 10 && solvedCorners <= 4);
          const bldCornersDone = (solvedCorners === 8 && solvedEdges <= 10) || (solvedCorners === 6 && solvedEdges <= 8);
          const byFace = {};
          let crossSolved = false, f2lSolved = false, ollSolved = false, crossFace = null;
          for (const f of ["U", "D", "F", "B", "R", "L"]) {
            const cross = CROSS_BY_FACE[f].every((i) => st[i] === i);
            const slots = F2L_SLOTS_BY_FACE[f].map((sl) => sl.every((i) => st[i] === i));
            const slotCount = slots.reduce((n, ok) => n + (ok ? 1 : 0), 0);
            const f2l = cross && slotCount === 4;
            const oll = f2l && LL_BY_FACE[f].cells.every((i) => BLDFilter.FN[st[i]] === LL_BY_FACE[f].opp);
            byFace[f] = { cross, slots, slotCount, f2l, oll };
            if (f2l && !f2lSolved) { f2lSolved = true; crossSolved = true; crossFace = f; if (oll) ollSolved = true; }
            else if (cross && !crossSolved) { crossSolved = true; if (!crossFace) crossFace = f; }
          }
          return {
            solvedEdges, solvedCorners, edgesSolved, cornersSolved,
            bldEdgesDone, bldCornersDone,
            crossSolved, f2lSolved, ollSolved, crossFace, byFace,
          };
        }

        /* Color-neutral 57-OLL + 21-PLL recognizer (canonicalized over 4 U-rotations) */
        const OLL_DB = {"67003":"OLL 2 · Zamboni","67031":"OLL 1 · Runway","70875":"OLL 3 · Anti-Squeeze","72886":"OLL 4 · Pinwheel","87226":"OLL 18 · Crown","87254":"OLL 19 · Bunny","106811":"OLL 49 · Right Back Squeezy","106839":"OLL 53 · Frying Pan","107063":"OLL 50 · Right Front Squeezy","108890":"OLL 48 · Breakneck","109114":"OLL 54 · Anti-Frying Pan","109142":"OLL 47 · Anti-Breakneck","110683":"OLL 5 · Righty Square","112694":"OLL 6 · Lefty Square","123190":"OLL 8 · Left Wide Sune","123482":"OLL 11 · Downstairs","127034":"OLL 43 · Anti-P","127062":"OLL 31 · Couch","209113":"OLL 7 · Wide Sune","211124":"OLL 12 · Upstairs","225464":"OLL 44 · P-OLL","225492":"OLL 32 · Anti-Couch","230713":"OLL 52 · Rice Cooker","230741":"OLL 56 · Streetlights","230965":"OLL 51 · Bottlecap","233016":"OLL 55 · Highway","234585":"OLL 15 · Squeegee","236596":"OLL 14 · Anti-Gun","247092":"OLL 16 · Anti-Squeegee","247384":"OLL 13 · Gun","250936":"OLL 46 · Seein' Headlights","250964":"OLL 34 · City","345498":"OLL 17 · Slash","385306":"OLL 36 · Sea Mew","385558":"OLL 38 · Mario","467609":"OLL 10 · Anti-Kite","469396":"OLL 9 · Kite","471189":"OLL 41 · Awkward Fish","473240":"OLL 30 · Anti-Spotted","483736":"OLL 37 · Mounted Fish","483988":"OLL 35 · Fish Salad","496661":"OLL 45 · Suit Up","498712":"OLL 33 · T-OLL","509208":"OLL 39 · Fung","644138":"OLL 42 · Left Awkward","644166":"OLL 29 · Spotted Chameleon","762153":"OLL 22 · Pi","762181":"OLL 21 · H-OLL","766025":"OLL 27 · Sune","768036":"OLL 26 · Antisune","782376":"OLL 23 · Headlights","782404":"OLL 24 · Chameleon","876938":"OLL 40 · Anti-Fung","1040648":"OLL 25 · Bowtie","1397906":"OLL 20 · X-OLL","1437714":"OLL 28 · Stealth","1561616":"OLL 57 · Mummy","2093056":"OLL Skip"};
        const PLL_DB = {"000111222333":"PLL Skip","000121232313":"Ua-perm","000131212323":"Ub-perm","020131202313":"H-perm","010101232323":"Z-perm","002310121233":"Aa-perm","001212320133":"Ab-perm","012321230103":"E-perm","001230122313":"T-perm","000132321213":"F-perm","000112331223":"Ja-perm","000122311233":"Jb-perm","001210132323":"Ra-perm","010102321233":"Rb-perm","002321210133":"V-perm","002311230123":"Y-perm","022311200133":"Na-perm","002331220113":"Nb-perm","011230102323":"Ga-perm","020132311203":"Gb-perm","001232310123":"Gc-perm","002320131213":"Gd-perm"};
        const LL_RING = { F: 0, R: 1, B: 2, L: 3 };
        const LL_U_CELLS = BLDFilter.CELL.U;
        const LL_SIDE_TOP = [
          BLDFilter.CELL.F[0], BLDFilter.CELL.F[1], BLDFilter.CELL.F[2],
          BLDFilter.CELL.R[0], BLDFilter.CELL.R[1], BLDFilter.CELL.R[2],
          BLDFilter.CELL.B[0], BLDFilter.CELL.B[1], BLDFilter.CELL.B[2],
          BLDFilter.CELL.L[0], BLDFilter.CELL.L[1], BLDFilter.CELL.L[2],
        ];
        const LL_FRONT_FOR = { U: "F", D: "F", F: "D", B: "D", R: "F", L: "F" };
        function toLastLayerUp(st, crossFace) {
          const opp = (FACE_AX[crossFace] && FACE_AX[crossFace][2]) || "U";
          const fr = LL_FRONT_FOR[opp] || "F";
          return BLDFilter.frame(st, opp + ":" + fr);
        }
        function identifyOll(st, crossFace = "D") {
          if (!st || st.length !== 54) return null;
          let cur = toLastLayerUp(st, crossFace);
          let best = Infinity;
          for (let r = 0; r < 4; r++) {
            let bits = 0;
            for (let i = 0; i < 9; i++) bits = (bits << 1) | (BLDFilter.FN[cur[LL_U_CELLS[i]]] === "U" ? 1 : 0);
            for (let i = 0; i < 12; i++) bits = (bits << 1) | (BLDFilter.FN[cur[LL_SIDE_TOP[i]]] === "U" ? 1 : 0);
            if (bits < best) best = bits;
            cur = BLDFilter.run("y", cur);
          }
          return OLL_DB[best] || null;
        }
        function identifyPll(st, crossFace = "D") {
          if (!st || st.length !== 54) return null;
          let cur = toLastLayerUp(st, crossFace);
          if (!LL_U_CELLS.every((i) => BLDFilter.FN[cur[i]] === "U")) return null;
          let best = "";
          for (let r = 0; r < 4; r++) {
            const c0 = LL_RING[BLDFilter.FN[cur[LL_SIDE_TOP[0]]]];
            if (c0 === undefined) return null;
            let sig = "";
            for (let i = 0; i < 12; i++) {
              const c = LL_RING[BLDFilter.FN[cur[LL_SIDE_TOP[i]]]];
              if (c === undefined) return null;
              sig += String((c - c0 + 4) % 4);
            }
            if (!best || sig < best) best = sig;
            cur = BLDFilter.run("y", cur);
          }
          return PLL_DB[best] || null;
        }

        function buildF2lBreakdown(crossAt, f2lPairs, memoOff = 0) {
          if (crossAt == null || !Array.isArray(f2lPairs) || !f2lPairs.length) return null;
          const cT = Math.max(0, crossAt - memoOff);
          const times = f2lPairs.map((t) => Math.max(cT, t - memoOff)).sort((a, b) => a - b);
          const xCount = times.filter((t) => t - cT <= 150).length;
          const xLabels = ["Cross", "X-Cross", "XX-Cross", "XXX-Cross", "XXXX-Cross"];
          const crossLabel = xLabels[Math.min(4, xCount)];
          const steps = [{ kind: "cross", label: crossLabel, start: 0, end: cT, count: xCount }];
          const rem = times.slice(xCount);
          let pNum = xCount + 1;
          let prevEnd = cT;
          let multislots = 0;
          for (let i = 0; i < rem.length; ) {
            let j = i + 1;
            while (j < rem.length && rem[j] - rem[i] <= 250) j++;
            const cnt = j - i;
            const endT = rem[j - 1];
            if (cnt > 1) {
              multislots++;
              const nums = Array.from({ length: cnt }, (_, k) => pNum + k).join("+");
              steps.push({ kind: "pair", label: `F2L #${nums} (${cnt}×)`, start: prevEnd, end: endT, count: cnt, multi: true });
            } else {
              steps.push({ kind: "pair", label: `F2L #${pNum}`, start: prevEnd, end: endT, count: 1, multi: false });
            }
            pNum += cnt;
            prevEnd = endT;
            i = j;
          }
          return { xCount, crossLabel, multislots, steps };
        }

        function classifySolve({ memoMs, milestones, moves, optSplit, stType }) {
          const ms = milestones || {};
          const hasBldSplit = ms.edgesOnlyAt != null || ms.cornersOnlyAt != null;
          const hasCfop = ms.crossAt != null && ms.f2lAt != null;
          const cfLabel = ms.crossFace ? ` (${ms.crossFace}-cross)` : "";
          const isBldSetup = memoMs >= 2500 || optSplit === "bld2" || optSplit === "bld4" || (stType && stType !== "all");
          const bldBeforeCross =
            (ms.edgesOnlyAt != null && (ms.crossAt == null || ms.edgesOnlyAt <= ms.crossAt)) ||
            (ms.cornersOnlyAt != null && (ms.crossAt == null || ms.cornersOnlyAt <= ms.crossAt));
          if (hasBldSplit && (!hasCfop || isBldSetup || bldBeforeCross)) {
            const reason = ms.edgesOnlyAt != null ? "Edges solved before Corners (3BLD)" : "Corners solved before Edges (3BLD)";
            return { style: "3BLD", reason, sp: memoMs > 0 ? [memoMs] : undefined, spK: memoMs > 0 ? "bld2" : undefined };
          }
          if (hasCfop) {
            const sp = [ms.crossAt, ms.f2lAt, ms.ollAt != null ? ms.ollAt : ms.f2lAt].map((v) => Math.floor(v / 10) * 10);
            const bd = buildF2lBreakdown(ms.crossAt, ms.f2lPairs, memoMs || 0);
            const cName = bd ? bd.crossLabel : "Cross";
            const mNote = bd && bd.multislots ? " · Multislot" : "";
            return { style: "CFOP", reason: `Detected ${cName} → F2L → OLL → PLL${mNote}${cfLabel}`, sp, spK: 4 };
          }
          if (memoMs >= 2500 || optSplit === "bld2" || optSplit === "bld4" || (stType && stType !== "all")) {
            const reason = memoMs >= 2500 ? "Memo pause detected before execution (3BLD)" : "BLD timer setup";
            return { style: "3BLD", reason, sp: memoMs > 0 ? [memoMs] : undefined, spK: memoMs > 0 ? "bld2" : undefined };
          }
          return { style: "CFOP", reason: "Speedsolve execution (CFOP)", sp: undefined, spK: undefined };
        }

        const emitMove = (mv, syncedState = null) => {
          if (!mv) return;
          if (Array.isArray(syncedState) && syncedState.length === 54) cubeState = syncedState.slice();
          else cubeState = BLDFilter.run(mv, cubeState);
          const solved = isSolved(cubeState);
          const ms = inspectMilestones(cubeState);
          const ev = { move: mv, t: performance.now(), solved, state: cubeState.slice(), ms };
          listeners.forEach((fn) => { try { fn(ev); } catch {} });
        };

        function queueQiyiWrite(ch, encryptedFrame) {
          if (!ch) return Promise.resolve();
          qiyiWriteQueue = qiyiWriteQueue.then(async () => {
            if (!qiyiChar || qiyiChar !== ch) return;
            if (ch.properties && ch.properties.writeWithoutResponse && typeof ch.writeValueWithoutResponse === "function") {
              try {
                return await ch.writeValueWithoutResponse(encryptedFrame);
              } catch {}
            }
            if (typeof ch.writeValueWithResponse === "function") return await ch.writeValueWithResponse(encryptedFrame);
            return await ch.writeValue(encryptedFrame);
          }).catch(() => {});
          return qiyiWriteQueue;
        }

        const Q_ALL_MOVES = ["U", "U'", "D", "D'", "R", "R'", "L", "L'", "F", "F'", "B", "B'"];
        const Q_OPP_AXIS = { U: ["U", "U'", "D", "D'"], D: ["U", "U'", "D", "D'"], R: ["R", "R'", "L", "L'"], L: ["R", "R'", "L", "L'"], F: ["F", "F'", "B", "B'"], B: ["F", "F'", "B", "B'"] };
        const statesEq = (a, b) => {
          for (let i = 0; i < 54; i++) if (a[i] !== b[i]) return false;
          return true;
        };
        function recoverMoves(prevSt, nextSt, reported) {
          if (!prevSt || !nextSt) return reported ? [reported] : [];
          if (reported && statesEq(BLDFilter.run(reported, prevSt), nextSt)) return [reported];
          // 1. Check any single quarter turn
          for (const m1 of Q_ALL_MOVES) {
            if (m1 !== reported && statesEq(BLDFilter.run(m1, prevSt), nextSt)) return [m1];
          }
          // 2. Check 2-move sequences ending in reported (most common: 1 dropped move before reported during fast flick)
          if (reported) {
            for (const m1 of Q_ALL_MOVES) {
              const s1 = BLDFilter.run(m1, prevSt);
              if (statesEq(BLDFilter.run(reported, s1), nextSt)) return [m1, reported];
            }
            const sRep = BLDFilter.run(reported, prevSt);
            for (const m2 of Q_ALL_MOVES) {
              if (statesEq(BLDFilter.run(m2, sRep), nextSt)) return [reported, m2];
            }
          }
          // 3. Check general 2-quarter-turn sequences (144 fast checks)
          for (const m1 of Q_ALL_MOVES) {
            const s1 = BLDFilter.run(m1, prevSt);
            for (const m2 of Q_ALL_MOVES) {
              if (statesEq(BLDFilter.run(m2, s1), nextSt)) return [m1, m2];
            }
          }
          // 4. Check 3-move same/opposite-axis flick (e.g., 2 dropped turns in an M2/S2/E2 flick)
          if (reported && Q_OPP_AXIS[reported[0]]) {
            const ax = Q_OPP_AXIS[reported[0]];
            for (const m1 of ax) {
              const s1 = BLDFilter.run(m1, prevSt);
              for (const m2 of ax) {
                const s2 = BLDFilter.run(m2, s1);
                if (statesEq(BLDFilter.run(reported, s2), nextSt)) return [m1, m2, reported];
              }
            }
          }
          return reported ? [reported] : [];
        }

        function handleQiyiPacket(rawBytes, ch) {
          const pkt = parseQiyiPacket(rawBytes);
          if (!pkt) return false;
          if (pkt.ackPayload && ch) queueQiyiWrite(ch, buildQiyiFrame(pkt.ackPayload));
          if (pkt.opcode === 0x02) {
            if (pkt.facelets) {
              cubeState = BLDFilter.fromFacelets(pkt.facelets);
              hwStateSynced = true;
            }
            if (pkt.battery != null) battery = pkt.battery;
            emitStatus();
            return true;
          }
          if (pkt.opcode === 0x03) {
            if (lastQiyiTs === pkt.ts) return true; // ignore duplicate timestamp after ACK
            lastQiyiTs = pkt.ts;
            const prevSt = cubeState.slice();
            const wasSynced = hwStateSynced;
            const synced = pkt.facelets ? BLDFilter.fromFacelets(pkt.facelets) : null;
            if (synced) hwStateSynced = true;
            if (pkt.move) {
              const seq = synced && wasSynced ? recoverMoves(prevSt, synced, pkt.move) : [pkt.move];
              seq.forEach((mv, idx) => {
                emitMove(mv, idx === seq.length - 1 ? synced : null);
              });
            } else if (synced) {
              cubeState = synced;
              emitStatus();
            }
            return true;
          }
          return true;
        }

        function getStatus() {
          return { connected, reconnecting, mode, proto: activeProto, deviceName, battery, bleSupported: bleSupported(), solved: isSolved(cubeState), hwStateSynced, gyroEnabled, facing: gyroFacing, gyroRotations };
        }
        function resetToScramble(scr) {
          cubeState = scr ? BLDFilter.run(scr, BLDFilter.ID) : BLDFilter.ID.slice();
          emitStatus();
        }
        function calibrateSolved() {
          cubeState = BLDFilter.ID.slice();
          if (gyroEnabled) calibrateGyro();
          emitStatus();
        }
        function disconnect(userInitiated = true) {
          if (userInitiated) manualDisconnect = true;
          reconnecting = false;
          if (qiyiHelloTimer) { clearTimeout(qiyiHelloTimer); qiyiHelloTimer = null; }
          qiyiChar = null;
          moyuWriteFn = null;
          gyroHome = null;
          qiyiWriteQueue = Promise.resolve();
          lastQiyiTs = null;
          hwStateSynced = false;
          activeProto = null;
          if (device && device.gatt && device.gatt.connected) {
            try { device.gatt.disconnect(); } catch {}
          }
          device = null;
          connected = false;
          mode = "none";
          deviceName = "";
          battery = null;
          emitStatus();
        }
        function decodeGiikerPacket(bytes) {
          if (bytes.length < 20) return [];
          const data = new Uint8Array(bytes);
          if (data[18] === 0xa7) {
            const k1 = data[19] >> 4;
            const k2 = data[19] & 0x0f;
            for (let i = 0; i < 18; i++) {
              data[i] = (data[i] + GIIKER_KEY[i + k1] + GIIKER_KEY[i + k2]) & 0xff;
            }
          }
          const mvByte = data[16];
          const face = GIIKER_FACES[mvByte >> 4];
          const turn = GIIKER_TURNS[mvByte & 0x0f];
          if (face && turn !== undefined) return [face + turn];
          return [];
        }
        function decodeBlePacket(proto, dataView) {
          const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
          if (!bytes.length) return [];
          const customDriver = CUSTOM_PROTOS.get(proto);
          if (customDriver && customDriver.decode) {
            try {
              const res = customDriver.decode(dataView, { bytes, emitBattery: (b) => { battery = Math.min(100, Math.max(0, b)); emitStatus(); } });
              if (Array.isArray(res) && res.length) return res;
            } catch {}
          }
          // GoCube / Rubik's Connected framing: 0x2A <len> <type=0x01> (<moveByte> <orientByte>)+ <chk> 0x0D 0x0A
          if (bytes[0] === 0x2a && bytes.length >= 4) {
            if (bytes[2] === 0x01) {
              const out = [];
              if (bytes.length >= 7) {
                for (let i = 3; i + 1 < bytes.length - 3; i += 2) {
                  const mv = GOCUBE_MOVES[bytes[i]];
                  if (mv) out.push(mv);
                }
              }
              if (!out.length) {
                const mv = GOCUBE_MOVES[bytes[3]];
                if (mv) out.push(mv);
              }
              return out;
            }
            if (bytes[2] === 0x05 && bytes.length >= 4) {
              battery = Math.min(100, Math.max(0, bytes[3]));
              emitStatus();
            }
            if (bytes[2] === 0x03 && gyroEnabled && bytes.length > 6) {
              try {
                const txt = new TextDecoder().decode(bytes.slice(3, bytes.length - 3));
                const parts = txt.split("#").map(Number);
                if (parts.length === 4 && parts.every(Number.isFinite)) {
                  handleGyroQuat({ x: parts[0] / 16384, y: parts[1] / 16384, z: parts[2] / 16384, w: parts[3] / 16384 });
                }
              } catch {}
            }
            return [];
          }
          // Giiker / Xiaomi Mi 20-byte state + recent-move packet
          if (proto === "giiker" || (bytes.length === 20 && (bytes[18] === 0xa7 || activeProto === "giiker"))) {
            const gm = decodeGiikerPacket(bytes);
            if (gm.length) return gm;
          }
          // Generic UTF-8 move string fallback for other/custom/DIY BLE smart cubes
          try {
            const txt = new TextDecoder().decode(bytes).trim();
            if (/^([URFDLB][2']?\s*)+$/.test(txt)) return txt.split(/\s+/);
          } catch {}
          return [];
        }
        async function connectBLE(proto = "auto", opts = {}) {
          if (!bleSupported()) {
            throw new Error("Web Bluetooth is not supported on this browser. Use Chrome/Edge on Android/Desktop.");
          }
          const customSvc = normalizeUuid(opts.customService);
          const allRegisteredSvcs = [
            ...Object.values(PROTOS).flatMap((p) => p.services),
            ...[...CUSTOM_PROTOS.values()].flatMap((p) => p.services),
            ...(customSvc ? [customSvc] : []),
          ];
          const customDriver = CUSTOM_PROTOS.get(proto);
          const svcList = proto === "auto"
            ? [...new Set(allRegisteredSvcs)]
            : proto === "custom"
              ? [...new Set([...(customSvc ? [customSvc] : []), ...PROTOS.custom.services, ...allRegisteredSvcs])]
              : customDriver
                ? [...new Set([...customDriver.services, ...(customSvc ? [customSvc] : [])])]
                : (PROTOS[proto] ? PROTOS[proto].services : [...new Set(allRegisteredSvcs)]);
          const reqOpts = proto === "qiyi"
            ? { filters: QIYI_PREFIXES.map((namePrefix) => ({ namePrefix })), optionalServices: [QIYI_SVC] }
            : { acceptAllDevices: true, optionalServices: svcList };
          const bt = getBluetooth();
          const dev = await bt.requestDevice(reqOpts);
          async function attachGatt(targetDev, pName, pOpts) {
            const server = await targetDev.gatt.connect();
            const nameIsQiyi = QIYI_PREFIXES.some((p) => deviceName.startsWith(p));
            let subscribedQiyi = false;
            let subscribedAny = false;

            if (pName === "qiyi" || nameIsQiyi || pName === "auto") {
              try {
                const svc = await server.getPrimaryService(QIYI_SVC);
                const ch = await svc.getCharacteristic(QIYI_CHR);
                if (pName === "qiyi" || nameIsQiyi || (pName === "auto" && ch)) {
                  qiyiChar = ch;
                  activeProto = "qiyi";
                  await ch.startNotifications();
                  if (ch._cbQiyiHandler) {
                    try { ch.removeEventListener("characteristicvaluechanged", ch._cbQiyiHandler); } catch {}
                  }
                  ch._cbQiyiHandler = (e) => {
                    if (qiyiChar !== ch) return;
                    const dv = e.target.value;
                    const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
                    handleQiyiPacket(bytes, ch);
                  };
                  ch.addEventListener("characteristicvaluechanged", ch._cbQiyiHandler);
                  const helloFrame = buildQiyiFrame(buildQiyiHelloPayload(pOpts.mac || QIYI_DEFAULT_MAC));
                  qiyiHelloTimer = setTimeout(() => {
                    qiyiHelloTimer = null;
                    queueQiyiWrite(ch, helloFrame);
                  }, 150);
                  subscribedQiyi = true;
                  subscribedAny = true;
                }
              } catch {}
            }

            const nameIsGan = GAN_PREFIXES.some((p) => deviceName.startsWith(p));
            const nameIsMoyu = MOYU_PREFIXES.some((p) => deviceName.startsWith(p));

            if (!subscribedQiyi && (pName === "gan" || nameIsGan || pName === "auto")) {
              try {
                const svc = await server.getPrimaryService(GAN_SVC);
                const nCh = await svc.getCharacteristic(GAN_NOTIFY);
                let wCh = null;
                try { wCh = await svc.getCharacteristic(GAN_WRITE); } catch {}
                const cipher = makeSaltedCipher(GAN_KEY, GAN_IV, pOpts.mac || QIYI_DEFAULT_MAC);
                let ganLastCnt = -1;
                activeProto = "gan";
                await nCh.startNotifications();
                if (nCh._cbGanHandler) { try { nCh.removeEventListener("characteristicvaluechanged", nCh._cbGanHandler); } catch {} }
                nCh._cbGanHandler = (e) => {
                  if (device !== targetDev) return;
                  const dv = e.target.value;
                  const raw = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
                  if (raw.length < 16) return;
                  const dec = cipher.decrypt(raw);
                  const msgType = extractBits(dec, 0, 4);
                  if (msgType === 4) {
                    if (ganLastCnt === -1) ganLastCnt = extractBits(dec, 4, 8);
                  } else if (msgType === 9) {
                    const bat = extractBits(dec, 8, 8);
                    if (bat >= 0 && bat <= 100) { battery = bat; emitStatus(); }
                  } else if (msgType === 2) {
                    const curCnt = extractBits(dec, 4, 8);
                    if (ganLastCnt === -1) ganLastCnt = (curCnt + 255) & 0xff;
                    const diff = (curCnt - ganLastCnt + 256) & 0xff;
                    if (diff > 0) {
                      const n = Math.min(diff, 6);
                      for (let i = n - 1; i >= 0; i--) {
                        const code = extractBits(dec, 12 + i * 5, 5);
                        const mv = GAN_MOVES[code];
                        if (mv) emitMove(mv);
                      }
                      ganLastCnt = curCnt;
                    }
                  }
                };
                nCh.addEventListener("characteristicvaluechanged", nCh._cbGanHandler);
                if (wCh) {
                  const safeWrite = (ch, buf) => (ch.properties && ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse ? ch.writeValueWithoutResponse(buf) : ch.writeValue(buf));
                  let gq = Promise.resolve();
                  const qWrite = (buf) => { gq = gq.then(() => safeWrite(wCh, buf)).catch(() => {}); return gq; };
                  const reqState = new Uint8Array(20); reqState[0] = 4;
                  const reqBat = new Uint8Array(20); reqBat[0] = 9;
                  qWrite(cipher.encrypt(reqState));
                  qWrite(cipher.encrypt(reqBat));
                }
                subscribedAny = true;
              } catch {}
            }

            if (!subscribedQiyi && !subscribedAny && (pName === "gan" || nameIsGan || pName === "auto")) {
              try {
                const svc = await server.getPrimaryService(GAN_GEN3_SVC);
                const nCh = await svc.getCharacteristic(GAN_GEN3_NOTIFY);
                let wCh = null;
                try { wCh = await svc.getCharacteristic(GAN_GEN3_WRITE); } catch {}
                const cipher = makeSaltedCipher(GAN_KEY, GAN_IV, pOpts.mac || QIYI_DEFAULT_MAC);
                let g3LastSerial = -1;
                activeProto = "gan";
                await nCh.startNotifications();
                if (nCh._cbGan3Handler) { try { nCh.removeEventListener("characteristicvaluechanged", nCh._cbGan3Handler); } catch {} }
                nCh._cbGan3Handler = (e) => {
                  if (device !== targetDev) return;
                  const dv = e.target.value;
                  const raw = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
                  if (raw.length < 16) return;
                  const dec = cipher.decrypt(raw);
                  if (dec[0] !== 0x55) return;
                  const evType = dec[1];
                  if (evType === 0x02) {
                    const ser = dec[4] | (dec[5] << 8);
                    if (g3LastSerial === -1) g3LastSerial = ser;
                  } else if (evType === 0xef) {
                    const bat = dec[3] <= 100 ? dec[3] : dec[dec.length - 1];
                    if (bat >= 0 && bat <= 100) { battery = bat; emitStatus(); }
                  } else if (evType === 0x01) {
                    const ser = dec[4] | (dec[5] << 8);
                    if (g3LastSerial !== -1 && ser === g3LastSerial) return;
                    g3LastSerial = ser;
                    const dir = extractBits(dec, 64, 2);
                    const faceBits = extractBits(dec, 66, 6);
                    const mv = decodeGanOneHotMove(faceBits, dir);
                    if (mv) emitMove(mv);
                  }
                };
                nCh.addEventListener("characteristicvaluechanged", nCh._cbGan3Handler);
                if (wCh) {
                  const safeWrite = (ch, buf) => (ch.properties && ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse ? ch.writeValueWithoutResponse(buf) : ch.writeValue(buf));
                  let g3q = Promise.resolve();
                  const qWrite = (buf) => { g3q = g3q.then(() => safeWrite(wCh, buf)).catch(() => {}); return g3q; };
                  const reqFacelets = new Uint8Array(20); reqFacelets[0] = 0x68; reqFacelets[1] = 0x01;
                  const reqBat = new Uint8Array(20); reqBat[0] = 0x68; reqBat[1] = 0x07;
                  qWrite(cipher.encrypt(reqFacelets));
                  qWrite(cipher.encrypt(reqBat));
                }
                subscribedAny = true;
              } catch {}
            }

            if (!subscribedQiyi && !subscribedAny && (pName === "gan" || nameIsGan || pName === "auto")) {
              try {
                const svc = await server.getPrimaryService(GAN_GEN4_SVC);
                const nCh = await svc.getCharacteristic(GAN_GEN4_NOTIFY);
                let wCh = null;
                try { wCh = await svc.getCharacteristic(GAN_GEN4_WRITE); } catch {}
                if (!wCh) { try { wCh = await svc.getCharacteristic(GAN_GEN4_WRITE_ALT); } catch {} }
                const cipher = makeSaltedCipher(GAN_KEY, GAN_IV, pOpts.mac || QIYI_DEFAULT_MAC);
                let g4LastSerial = -1;
                activeProto = "gan";
                await nCh.startNotifications();
                if (nCh._cbGan4Handler) { try { nCh.removeEventListener("characteristicvaluechanged", nCh._cbGan4Handler); } catch {} }
                nCh._cbGan4Handler = (e) => {
                  if (device !== targetDev) return;
                  const dv = e.target.value;
                  const raw = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
                  if (raw.length < 16) return;
                  const dec = cipher.decrypt(raw);
                  const evType = dec[0];
                  if (evType === 0xed) {
                    const ser = dec[1] | (dec[2] << 8);
                    if (g4LastSerial === -1) g4LastSerial = ser;
                  } else if (evType === 0xef) {
                    const bat = dec[3];
                    if (bat >= 0 && bat <= 100) { battery = bat; emitStatus(); }
                  } else if (evType === 0x01) {
                    const ser = dec[5] | (dec[6] << 8);
                    if (g4LastSerial !== -1 && ser === g4LastSerial) return;
                    g4LastSerial = ser;
                    const dir = extractBits(dec, 56, 2);
                    const faceBits = extractBits(dec, 58, 6);
                    const mv = decodeGanOneHotMove(faceBits, dir);
                    if (mv) emitMove(mv);
                  }
                };
                nCh.addEventListener("characteristicvaluechanged", nCh._cbGan4Handler);
                if (wCh) {
                  const safeWrite = (ch, buf) => (ch.properties && ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse ? ch.writeValueWithoutResponse(buf) : ch.writeValue(buf));
                  let g4q = Promise.resolve();
                  const qWrite = (buf) => { g4q = g4q.then(() => safeWrite(wCh, buf)).catch(() => {}); return g4q; };
                  const reqFacelets = new Uint8Array(20); reqFacelets.set([0xdd, 0x04, 0x00, 0xed]);
                  const reqBat = new Uint8Array(20); reqBat.set([0xdd, 0x04, 0x00, 0xef]);
                  qWrite(cipher.encrypt(reqFacelets));
                  qWrite(cipher.encrypt(reqBat));
                }
                subscribedAny = true;
              } catch {}
            }

            if (!subscribedQiyi && !subscribedAny && (pName === "moyu" || nameIsMoyu || pName === "auto")) {
              try {
                const svc = await server.getPrimaryService(MOYU_SVC);
                const nCh = await svc.getCharacteristic(MOYU_NOTIFY);
                let wCh = null;
                try { wCh = await svc.getCharacteristic(MOYU_WRITE); } catch {}
                const cipher = makeSaltedCipher(MOYU_KEY, MOYU_IV, pOpts.mac || QIYI_DEFAULT_MAC);
                let moyuLastCnt = -1;
                activeProto = "moyu";
                await nCh.startNotifications();
                if (nCh._cbMoyuHandler) { try { nCh.removeEventListener("characteristicvaluechanged", nCh._cbMoyuHandler); } catch {} }
                nCh._cbMoyuHandler = (e) => {
                  if (device !== targetDev) return;
                  const dv = e.target.value;
                  const raw = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
                  if (raw.length < 16) return;
                  const dec = cipher.decrypt(raw);
                  const msgType = dec[0];
                  if (msgType === 0xa1) {
                    if (moyuLastCnt === -1) moyuLastCnt = extractBits(dec, 109, 8);
                  } else if (msgType === 0xa4) {
                    const bat = dec[1];
                    if (bat >= 0 && bat <= 100) { battery = bat; emitStatus(); }
                  } else if (msgType === 0xab && gyroEnabled && dec.length >= 17) {
                    const dvQ = new DataView(dec.buffer, dec.byteOffset, dec.byteLength);
                    const s30 = 1073741824;
                    const w = dvQ.getInt32(1, true) / s30;
                    const x = dvQ.getInt32(5, true) / s30;
                    const z = -dvQ.getInt32(9, true) / s30;
                    const y = dvQ.getInt32(13, true) / s30;
                    handleGyroQuat({ x, y, z, w });
                  } else if (msgType === 0xa5) {
                    const curCnt = dec[11];
                    if (moyuLastCnt === -1) moyuLastCnt = (curCnt + 255) & 0xff;
                    const diff = (curCnt - moyuLastCnt + 256) & 0xff;
                    if (diff > 0) {
                      const n = Math.min(diff, 5);
                      for (let i = n - 1; i >= 0; i--) {
                        const code = extractBits(dec, 96 + i * 5, 5);
                        const mv = MOYU_MOVES[code];
                        if (mv) emitMove(mv);
                      }
                      moyuLastCnt = curCnt;
                    }
                  }
                };
                nCh.addEventListener("characteristicvaluechanged", nCh._cbMoyuHandler);
                if (wCh) {
                  const safeWrite = (ch, buf) => (ch.properties && ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse ? ch.writeValueWithoutResponse(buf) : ch.writeValue(buf));
                  let mq = Promise.resolve();
                  const qWrite = (buf) => { mq = mq.then(() => safeWrite(wCh, buf)).catch(() => {}); return mq; };
                  const reqInfo = new Uint8Array(20); reqInfo[0] = 0xa1;
                  const reqBat = new Uint8Array(20); reqBat[0] = 0xa4;
                  moyuWriteFn = (plain) => qWrite(cipher.encrypt(plain));
                  const gyroCmd = new Uint8Array(20); gyroCmd[0] = 0xac; gyroCmd[2] = gyroEnabled ? 1 : 0;
                  qWrite(cipher.encrypt(reqInfo));
                  qWrite(cipher.encrypt(reqBat));
                  qWrite(cipher.encrypt(gyroCmd));
                }
                subscribedAny = true;
              } catch {}
            }

            if (!subscribedQiyi && !subscribedAny && pName !== "qiyi" && pName !== "gan" && pName !== "moyu") {
              // 1. Try any registered external protocol plugin first if matched
              for (const [cid, drv] of CUSTOM_PROTOS.entries()) {
                if ((pName === cid || (pName === "auto" && drv.match && drv.match(targetDev))) && drv.attach) {
                  try {
                    const ok = await drv.attach(server, targetDev, pOpts, {
                      emitMove,
                      emitBattery: (b) => { battery = Math.min(100, Math.max(0, b)); emitStatus(); },
                    });
                    if (ok) { activeProto = cid; subscribedAny = true; break; }
                  } catch {}
                }
              }
            }

            if (!subscribedQiyi && !subscribedAny && pName !== "qiyi" && pName !== "gan" && pName !== "moyu") {
              for (const uuid of svcList) {
                try {
                  const svc = await server.getPrimaryService(uuid);
                  const chars = await svc.getCharacteristics();
                  const detectedProto = uuid === GOCUBE_SVC ? "gocube" : uuid === GIIKER_SVC ? "giiker" : pName;
                  let gotNotify = false;
                  for (const ch of chars) {
                    if (ch.properties.notify) {
                      await ch.startNotifications();
                      if (ch._cbGenHandler) {
                        try { ch.removeEventListener("characteristicvaluechanged", ch._cbGenHandler); } catch {}
                      }
                      ch._cbGenHandler = (e) => {
                        if (device !== targetDev) return;
                        const mvs = decodeBlePacket(detectedProto, e.target.value);
                        mvs.forEach((m) => emitMove(m));
                      };
                      ch.addEventListener("characteristicvaluechanged", ch._cbGenHandler);
                      gotNotify = true;
                    }
                  }
                  if (gotNotify) { activeProto = detectedProto; subscribedAny = true; break; }
                } catch {}
              }
            }

            if (!subscribedAny) {
              throw new Error(
                pName === "qiyi"
                  ? "Connected, but QiYi GATT service 0xFFF0 / 0xFFF6 was not found on this device."
                  : "Connected, but no compatible smart cube service was found. Try Other / Custom BLE with your cube's Service UUID."
              );
            }
            return subscribedQiyi;
          }

          disconnect(true);
          manualDisconnect = false;
          lastBleOpts = { proto, opts };
          device = dev;
          deviceName = dev.name || "Bluetooth Cube";
          if (dev._cbDiscHandler) {
            try { dev.removeEventListener("gattserverdisconnected", dev._cbDiscHandler); } catch {}
          }
          dev._cbDiscHandler = async () => {
            if (device !== dev) return;
            if (manualDisconnect || reconnecting || !lastBleOpts) {
              disconnect(false);
              return;
            }
            reconnecting = true;
            connected = false;
            qiyiChar = null;
            hwStateSynced = false;
            lastQiyiTs = null;
            if (qiyiHelloTimer) { clearTimeout(qiyiHelloTimer); qiyiHelloTimer = null; }
            emitStatus();
            try {
              await new Promise((r) => setTimeout(r, 350));
              if (device !== dev || manualDisconnect) return;
              const subQ = await attachGatt(dev, lastBleOpts.proto, lastBleOpts.opts);
              reconnecting = false;
              connected = true;
              mode = "ble";
              battery = battery ?? (subQ ? null : 100);
              emitStatus();
            } catch {
              disconnect(false);
            }
          };
          dev.addEventListener("gattserverdisconnected", dev._cbDiscHandler);
          try {
            const subscribedQiyi = await attachGatt(dev, proto, opts);
            connected = true;
            mode = "ble";
            battery = battery ?? (subscribedQiyi ? null : 100);
            emitStatus();
            return getStatus();
          } catch (err) {
            disconnect(true);
            throw err;
          }
        }
        function pushMove(mv) {
          if (!connected) return;
          emitMove(mv);
        }

        function parseLog(logStr) {
          if (!logStr || typeof logStr !== "string") return [];
          return logStr.trim().split(/\s+/).filter(Boolean).map((tok) => {
            const [m, ts] = tok.split(":");
            return { m, t: Math.max(0, Math.round(Number(ts) || 0)) };
          }).filter((x) => x.m);
        }
        function encodeLog(entries) {
          return entries.map((e) => e.m + ":" + Math.round(e.t)).join(" ");
        }
        const SLICE_ROT_MAP = {
          x:  { U: "F", D: "B", R: "R", L: "L", F: "D", B: "U" },
          "x'": { U: "B", D: "F", R: "R", L: "L", F: "U", B: "D" },
          x2: { U: "D", D: "U", R: "R", L: "L", F: "B", B: "F" },
          y:  { U: "U", D: "D", R: "B", L: "F", F: "R", B: "L" },
          "y'": { U: "U", D: "D", R: "F", L: "B", F: "L", B: "R" },
          y2: { U: "U", D: "D", R: "L", L: "R", F: "B", B: "F" },
          z:  { U: "L", D: "R", R: "U", L: "D", F: "F", B: "B" },
          "z'": { U: "R", D: "L", R: "D", L: "U", F: "F", B: "B" },
          z2: { U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" },
        };
        const SLICE_PAIRS = {
          "R|L'": ["M", "x"],   "L'|R": ["M", "x"],
          "R'|L": ["M'", "x'"], "L|R'": ["M'", "x'"],
          "R2|L2": ["M2", "x2"], "L2|R2": ["M2", "x2"],
          "U|D'": ["E", "y"],   "D'|U": ["E", "y"],
          "U'|D": ["E'", "y'"], "D|U'": ["E'", "y'"],
          "U2|D2": ["E2", "y2"], "D2|U2": ["E2", "y2"],
          "F'|B": ["S", "z'"],  "B|F'": ["S", "z'"],
          "F|B'": ["S'", "z"],  "B'|F": ["S'", "z"],
          "F2|B2": ["S2", "z2"], "B2|F2": ["S2", "z2"],
        };
        function coalesceSlices(rawEntries, winMs = 150) {
          if (!Array.isArray(rawEntries) || rawEntries.length < 2) return rawEntries || [];
          // Pass 1: merge consecutive identical quarter turns on the same face within winMs (e.g. R' R' -> R2)
          const p1 = [];
          for (let i = 0; i < rawEntries.length; i++) {
            const cur = rawEntries[i], nxt = rawEntries[i + 1];
            if (nxt && cur.m === nxt.m && !cur.m.endsWith("2") && /^[URFDLB]'?$/.test(cur.m) && Math.abs(nxt.t - cur.t) <= winMs) {
              p1.push({ m: cur.m[0] + "2", t: cur.t });
              i++;
            } else {
              p1.push({ m: cur.m, t: cur.t });
            }
          }
          // Pass 2: coalesce opposite-face pairs into M/E/S with exact frame conjugation
          const fmap = { U: "U", D: "D", R: "R", L: "L", F: "F", B: "B" };
          const mapMv = (mv) => (fmap[mv[0]] ? fmap[mv[0]] + mv.slice(1) : mv);
          const p2 = [];
          for (let i = 0; i < p1.length; i++) {
            const m1 = mapMv(p1[i].m);
            const nxt = p1[i + 1];
            if (nxt && Math.abs(nxt.t - p1[i].t) <= winMs) {
              const m2 = mapMv(nxt.m);
              const rule = SLICE_PAIRS[m1 + "|" + m2];
              if (rule) {
                p2.push({ m: rule[0], t: p1[i].t });
                const rm = SLICE_ROT_MAP[rule[1]];
                for (const k of ["U", "D", "R", "L", "F", "B"]) fmap[k] = rm[fmap[k]];
                i++;
                continue;
              }
            }
            p2.push({ m: m1, t: p1[i].t });
          }
          // Pass 3: merge consecutive identical slice quarter turns within winMs + 40 (e.g. M' M' -> M2)
          const out = [];
          for (let i = 0; i < p2.length; i++) {
            const cur = p2[i], nxt = p2[i + 1];
            if (nxt && cur.m === nxt.m && /^[MES]'?$/.test(cur.m) && Math.abs(nxt.t - cur.t) <= winMs + 40) {
              out.push({ m: cur.m[0] + "2", t: cur.t });
              i++;
            } else {
              out.push(cur);
            }
          }
          return out;
        }
        function summarize(entries, memoMs, execMs, pauseThresh = 700) {
          const clean = coalesceSlices(entries);
          const stm = clean.length;
          const qtm = clean.reduce((n, e) => n + (e.m.endsWith("2") ? 2 : 1), 0);
          const exec = Math.max(10, Math.round(execMs || 0));
          const memo = Math.max(0, Math.round(memoMs || 0));
          const tps = +(stm / (exec / 1000)).toFixed(2);
          const pauses = [];
          for (let i = 1; i < clean.length; i++) {
            const gap = clean[i].t - clean[i - 1].t;
            if (gap >= pauseThresh) {
              pauses.push({ at: clean[i - 1].t, dur: Math.round(gap), afterMove: i });
            }
          }
          return {
            memo,
            exec,
            stm,
            qtm,
            tps,
            pauses,
            log: encodeLog(clean),
          };
        }

        return {
          bleSupported,
          isConnected: () => connected,
          hasHardwareState: () => hwStateSynced,
          getStatus,
          getState: () => cubeState.slice(),
          inspectMilestones,
          identifyOll,
          identifyPll,
          buildF2lBreakdown,
          classifySolve,
          connectBLE,
          registerProtocol,
          listProtocols,
          normalizeUuid,
          makeSaltedCipher,
          extractBits,
          gan: { SERVICE: GAN_SVC, GEN3_SERVICE: GAN_GEN3_SVC, GEN4_SERVICE: GAN_GEN4_SVC, KEY: GAN_KEY, IV: GAN_IV, MOVES: GAN_MOVES, decodeOneHotMove: decodeGanOneHotMove },
          moyu: { SERVICE: MOYU_SVC, KEY: MOYU_KEY, IV: MOYU_IV, MOVES: MOYU_MOVES },
          disconnect,
          resetToScramble,
          calibrateSolved,
          pushMove,
          onMove: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
          onStatus: (fn) => { statusListeners.add(fn); return () => statusListeners.delete(fn); },
          onOrientation,
          setGyroEnabled,
          calibrateGyro,
          handleGyroQuat,
          snapFacingFromQuat,
          parseLog,
          encodeLog,
          recoverMoves,
          coalesceSlices,
          summarize,
          qiyi: {
            DEFAULT_MAC: QIYI_DEFAULT_MAC,
            SERVICE_UUID: QIYI_SVC,
            CHAR_UUID: QIYI_CHR,
            aesEncrypt: AES.ecbEncrypt,
            aesDecrypt: AES.ecbDecrypt,
            crc16Modbus,
            parseMacReversed,
            buildHelloPayload: buildQiyiHelloPayload,
            buildFrame: buildQiyiFrame,
            decodeFacelets: decodeQiyiFacelets,
            parsePacket: parseQiyiPacket,
            handlePacket: handleQiyiPacket,
          },
        };
      })();
      if (typeof globalThis !== "undefined") globalThis.SmartCube = SmartCube;
export { SmartCube };
