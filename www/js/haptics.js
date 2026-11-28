// Titrəşim (haptik) — mobil tətbiqdə Capacitor Haptics, brauzerdə navigator.vibrate
let enabled = true;
let plugin = null;
let lastAt = 0;

function cap() {
  return typeof window !== 'undefined' ? window.Capacitor : null;
}

function getPlugin() {
  if (plugin !== null) return plugin;
  const C = cap();
  plugin = false;
  try {
    if (C && C.isNativePlatform && C.isNativePlatform()) {
      plugin = (C.Plugins && C.Plugins.Haptics) || (C.registerPlugin ? C.registerPlugin('Haptics') : false);
    }
  } catch {
    plugin = false;
  }
  return plugin;
}

function vib(pattern) {
  try {
    // Brauzer istifadəçi toxunmadan titrəməyə icazə vermir (konsolda xəta yazmasın)
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* dəstəklənmir */
  }
}

function impact(style, ms) {
  if (!enabled) return;
  const now = performance.now();
  if (now - lastAt < 18) return;
  lastAt = now;
  const p = getPlugin();
  if (p) {
    p.impact({ style }).catch(() => vib(ms));
  } else {
    vib(ms);
  }
}

function sequence(steps) {
  // steps: [[style, delayMs], ...]
  if (!enabled) return;
  const p = getPlugin();
  if (p) {
    steps.forEach(([style, at]) => setTimeout(() => p.impact({ style }).catch(() => {}), at));
  } else {
    const pattern = [];
    let t = 0;
    steps.forEach(([style, at], i) => {
      const len = style === 'HEAVY' ? 28 : style === 'MEDIUM' ? 16 : 8;
      if (i > 0) pattern.push(Math.max(10, at - t));
      pattern.push(len);
      t = at + len;
    });
    vib(pattern);
  }
}

export const haptics = {
  setEnabled(v) {
    enabled = v;
  },
  light: () => impact('LIGHT', 6),
  select: () => impact('LIGHT', 4),
  medium: () => impact('MEDIUM', 14),
  heavy: () => impact('HEAVY', 26),
  clear(lines) {
    if (lines >= 3) sequence([['HEAVY', 0], ['MEDIUM', 70], ['HEAVY', 150]]);
    else if (lines === 2) sequence([['HEAVY', 0], ['MEDIUM', 80]]);
    else impact('HEAVY', 22);
  },
  combo(n) {
    const s = [];
    const k = Math.min(4, 1 + Math.floor(n / 2));
    for (let i = 0; i < k; i++) s.push([i === k - 1 ? 'HEAVY' : 'LIGHT', 200 + i * 60]);
    sequence(s);
  },
  success: () => sequence([['MEDIUM', 0], ['HEAVY', 90], ['MEDIUM', 180]]),
  bomb: () => sequence([['HEAVY', 0], ['HEAVY', 60], ['MEDIUM', 140], ['LIGHT', 220]]),
  gameOver: () => sequence([['MEDIUM', 0], ['MEDIUM', 160], ['HEAVY', 330]]),
};
