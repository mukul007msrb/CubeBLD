/* Timer Storage Meter & IndexedDB Letter-Pair Image Backup I/O */
import { Store } from "./storage.js?v=79";

export const SAFE_IMG_URI = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function updateStorageMeter() {
  const el = document.getElementById("storeMeter");
  if (!el) return;
  try {
    let bytes = 0;
    for (const k of Store.keys()) {
      const v = Store.get(k) || "";
      bytes += (k.length + v.length) * 2;
    }
    const kb = Math.max(1, Math.round(bytes / 1024));
    const pct = Math.min(100, Math.round((kb / 5120) * 100));
    el.textContent = `Storage used: ${kb.toLocaleString()} KB / ~5,120 KB (${pct}%)`;
    el.classList.toggle("warn", pct >= 75);
  } catch {
    el.textContent = "";
  }
}

export function readLpImages() {
  if (typeof indexedDB === "undefined") return Promise.resolve({});
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open("cubebld-lp-img", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("imgs")) req.result.createObjectStore("imgs");
      };
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("imgs")) { db.close(); return resolve({}); }
        const out = {};
        const tx = db.transaction("imgs", "readonly");
        const cur = tx.objectStore("imgs").openCursor();
        cur.onsuccess = () => {
          const c = cur.result;
          if (c) {
            if (typeof c.value === "string") out[c.key] = c.value;
            c.continue();
          } else { db.close(); resolve(out); }
        };
        cur.onerror = () => { db.close(); resolve(out); };
      };
      req.onerror = () => resolve({});
    } catch { resolve({}); }
  });
}

export function writeLpImages(map) {
  if (typeof indexedDB === "undefined" || !map || typeof map !== "object") return Promise.resolve(0);
  const entries = Object.entries(map).filter(([k, v]) => typeof k === "string" && typeof v === "string" && SAFE_IMG_URI.test(v));
  if (!entries.length) return Promise.resolve(0);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open("cubebld-lp-img", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("imgs")) req.result.createObjectStore("imgs");
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("imgs", "readwrite");
        const st = tx.objectStore("imgs");
        for (const [k, v] of entries) st.put(v, k);
        tx.oncomplete = () => { db.close(); resolve(entries.length); };
        tx.onerror = () => { db.close(); resolve(0); };
      };
      req.onerror = () => resolve(0);
    } catch { resolve(0); }
  });
}
