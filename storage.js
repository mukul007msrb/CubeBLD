/* The only code that touches browser storage. Calls throw when storage is blocked or full. */
const Store = {
  get: (key) => localStorage.getItem(key),
  set: (key, text) => localStorage.setItem(key, text),
  remove: (key) => localStorage.removeItem(key),
  keys: () => Object.keys(localStorage),
};

/* Version of the saved solve data. To change the format: raise it and add one step here. */
const DATA_VERSION = 4;
const UPGRADES = [
  (d) => d, // 0 -> 1: same shape, version number added
  (d) => d, // 1 -> 2: optional DNF forensics (q.dnf) on solves
  (d) => d, // 2 -> 3: optional smart-cube telemetry (q.sc) on solves
  (d) => d, // 3 -> 4: optional split preset key (q.spK) on solves
];
function upgradeData(d, raw) {
  if (!d || typeof d !== "object") return d;
  const from = Number(d.v) || 0;
  /* saved by a newer app: keep an untouched copy, and leave its version number alone */
  if (from > DATA_VERSION) {
    if (raw) Store.set("cube3-sessions-newer-" + Date.now(), raw);
    return d;
  }
  for (let v = from; v < DATA_VERSION; v++) d = UPGRADES[v](d);
  d.v = DATA_VERSION;
  return d;
}
export { Store, DATA_VERSION, upgradeData };
