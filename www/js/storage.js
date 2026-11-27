// Təhlükəsiz yaddaş (localStorage əlçatan olmadıqda yaddaşda saxlayır)
const mem = new Map();
let ls = null;
try {
  const k = '__prizma_test__';
  window.localStorage.setItem(k, '1');
  window.localStorage.removeItem(k);
  ls = window.localStorage;
} catch {
  ls = null;
}

export const storage = {
  get(key, fallback = null) {
    try {
      const raw = ls ? ls.getItem(key) : mem.get(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    const raw = JSON.stringify(value);
    try {
      if (ls) ls.setItem(key, raw);
      else mem.set(key, raw);
    } catch {
      mem.set(key, raw);
    }
  },
  remove(key) {
    try {
      if (ls) ls.removeItem(key);
    } catch {
      /* boş */
    }
    mem.delete(key);
  },
};
