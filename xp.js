/* xp.js: one XP total for the whole app.
   Mind Lab, focus rewards, Big days, steps, and quests all add to the same total.
   Old Mind Lab XP is moved into the total once, then cleared. */
(() => {
  'use strict';

  const LAB_KEY = 'hive-lab';
  const MOVED_KEY = 'hive-xp-merged';

  const state = () => window.hiveLatest || null;
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);

  function total() {
    const s = state();
    return s ? Math.max(0, Math.round(num(s.xp))) : 0;
  }

  function level(xp) {
    return Math.floor((xp ?? total()) / 100) + 1;
  }

  function writeState(s) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('hive', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(s, 'state');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }

  let timer = null;
  function persist() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const s = state();
      if (!s) return;
      writeState(s).catch((e) => console.warn('[hive xp] save failed', e));
    }, 150);
  }

  function add(n, reason) {
    const s = state();
    const amount = Math.round(num(n));
    if (!s || !amount) return 0;
    s.xp = Math.max(0, num(s.xp) + amount);
    persist();
    window.dispatchEvent(new CustomEvent('hive:xp', { detail: { amount, reason: reason || '', total: s.xp } }));
    return amount;
  }

  function migrateLab() {
    if (localStorage.getItem(MOVED_KEY)) return;
    let lab = null;
    try { lab = JSON.parse(localStorage.getItem(LAB_KEY)); } catch (e) { lab = null; }
    const old = lab ? Math.round(num(lab.xp)) : 0;
    if (old > 0) {
      add(old, 'Mind Lab (moved)');
      lab.xp = 0;
      localStorage.setItem(LAB_KEY, JSON.stringify(lab));
    }
    localStorage.setItem(MOVED_KEY, '1');
  }

  // Waits until the saved ideas have loaded, then moves old Mind Lab XP once.
  function start(tries = 0) {
    const s = state();
    if (s && s.samplesRemoved) return migrateLab();
    if (tries < 200) setTimeout(() => start(tries + 1), 300);
  }

  window.hiveXP = { add, total, level };
  start();
})();