// Proqres: kristallar, səviyyə, gündəlik hədiyyələr, tapşırıqlar, statistika, ayarlar
import { storage } from './storage.js';
import { DAILY_REWARDS, MISSION_TEMPLATES, xpForLevel, THEMES } from './config.js';
import { mulberry32 } from './generator.js';

const KEY = 'prizma.profile.v1';

function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayDiff(a, b) {
  const pa = new Date(a + 'T00:00:00');
  const pb = new Date(b + 'T00:00:00');
  return Math.round((pb - pa) / 86400000);
}

function defaults() {
  return {
    coins: 150,
    xp: 0,
    level: 1,
    best: 0,
    boosters: { undo: 2, bomb: 1, refresh: 2 },
    themes: ['prism'],
    theme: 'prism',
    settings: { sfx: true, music: true, vibration: true, lang: null, reducedMotion: false },
    stats: { games: 0, totalScore: 0, lines: 0, bestCombo: 0, perfect: 0, blocks: 0, time: 0, maxLines: 0 },
    daily: { last: null, streak: 0, claimedToday: null },
    missions: { day: null, list: [] },
    tutorialDone: false,
    freeReviveDay: null,
    created: Date.now(),
  };
}

function merge(base, saved) {
  if (!saved || typeof saved !== 'object') return base;
  for (const k of Object.keys(base)) {
    if (saved[k] === undefined) continue;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = merge(base[k], saved[k]);
    else base[k] = saved[k];
  }
  return base;
}

class Progress {
  constructor() {
    this.p = merge(defaults(), storage.get(KEY));
    this.listeners = new Set();
    this._saveT = 0;
    this.ensureMissions();
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type, data) {
    for (const fn of this.listeners) fn(type, data);
  }

  save(now = false) {
    clearTimeout(this._saveT);
    if (now) storage.set(KEY, this.p);
    else this._saveT = setTimeout(() => storage.set(KEY, this.p), 250);
  }

  reset() {
    const lang = this.p.settings.lang;
    this.p = defaults();
    this.p.settings.lang = lang;
    this.ensureMissions();
    this.save(true);
    this.emit('coins');
  }

  get settings() {
    return this.p.settings;
  }

  // ─── Kristallar ───
  get coins() {
    return this.p.coins;
  }
  addCoins(n) {
    this.p.coins = Math.max(0, this.p.coins + Math.round(n));
    this.save();
    this.emit('coins', n);
  }
  spend(n) {
    if (this.p.coins < n) return false;
    this.p.coins -= n;
    this.save();
    this.emit('coins', -n);
    return true;
  }

  // ─── Gücləndiricilər ───
  booster(id) {
    return this.p.boosters[id] || 0;
  }
  addBooster(id, n = 1) {
    this.p.boosters[id] = (this.p.boosters[id] || 0) + n;
    this.save();
    this.emit('boosters');
  }
  useBooster(id) {
    if (!this.p.boosters[id]) return false;
    this.p.boosters[id]--;
    this.save();
    this.emit('boosters');
    return true;
  }

  // ─── Səviyyə ───
  get level() {
    return this.p.level;
  }
  get xp() {
    return this.p.xp;
  }
  get xpNeed() {
    return xpForLevel(this.p.level);
  }
  addXp(n) {
    this.p.xp += Math.round(n);
    const ups = [];
    while (this.p.xp >= xpForLevel(this.p.level)) {
      this.p.xp -= xpForLevel(this.p.level);
      this.p.level++;
      const reward = 50 + this.p.level * 10;
      this.p.coins += reward;
      ups.push({ level: this.p.level, reward });
    }
    this.save();
    if (ups.length) {
      this.emit('coins');
      ups.forEach((u) => this.emit('levelup', u));
    }
  }

  // ─── Rekord ───
  get best() {
    return this.p.best;
  }
  setBest(v) {
    if (v > this.p.best) {
      this.p.best = v;
      this.save();
      return true;
    }
    return false;
  }

  // ─── Temalar ───
  get theme() {
    return this.p.theme;
  }
  ownsTheme(id) {
    return this.p.themes.includes(id);
  }
  buyTheme(id) {
    const th = THEMES.find((t) => t.id === id);
    if (!th || this.ownsTheme(id)) return true;
    if (!this.spend(th.price)) return false;
    this.p.themes.push(id);
    this.save();
    return true;
  }
  setTheme(id) {
    if (!this.ownsTheme(id)) return;
    this.p.theme = id;
    this.save();
    this.emit('theme', id);
  }

  // ─── Gündəlik hədiyyə ───
  dailyStatus() {
    const today = todayKey();
    const d = this.p.daily;
    if (d.claimedToday === today) return { available: false, day: d.streak };
    let streak = d.streak;
    if (d.last && dayDiff(d.last, today) > 1) streak = 0; // fasilə → sıfırlanır
    const dayIdx = streak % DAILY_REWARDS.length;
    return { available: true, dayIdx, streak };
  }
  claimDaily() {
    const st = this.dailyStatus();
    if (!st.available) return null;
    const reward = DAILY_REWARDS[st.dayIdx];
    const today = todayKey();
    this.p.daily = { last: today, streak: st.streak + 1, claimedToday: today };
    if (reward.coins) this.p.coins += reward.coins;
    for (const b of ['undo', 'bomb', 'refresh']) if (reward[b]) this.p.boosters[b] = (this.p.boosters[b] || 0) + reward[b];
    this.save(true);
    this.emit('coins');
    this.emit('boosters');
    return reward;
  }

  // ─── Pulsuz dirçəliş (gündə 1) ───
  freeReviveAvailable() {
    return this.p.freeReviveDay !== todayKey();
  }
  useFreeRevive() {
    this.p.freeReviveDay = todayKey();
    this.save();
  }

  // ─── Tapşırıqlar ───
  ensureMissions() {
    const today = todayKey();
    if (this.p.missions.day === today && this.p.missions.list.length) return;
    const seed = today.split('-').reduce((a, v) => a * 31 + parseInt(v, 10), 7) >>> 0;
    const rnd = mulberry32(seed);
    const pool = MISSION_TEMPLATES.slice();
    const list = [];
    const tierBase = Math.min(2, Math.floor((this.p.level - 1) / 4));
    for (let k = 0; k < 3 && pool.length; k++) {
      const idx = Math.floor(rnd() * pool.length);
      const tpl = pool.splice(idx, 1)[0];
      const tier = Math.min(2, tierBase + (k === 2 ? 1 : 0));
      list.push({ type: tpl.type, goal: tpl.goals[tier], reward: tpl.reward[tier], progress: 0, claimed: false });
    }
    this.p.missions = { day: today, list };
    this.save();
  }

  missionEvent(type, value, mode = 'add') {
    this.ensureMissions();
    let changed = false;
    for (const m of this.p.missions.list) {
      if (m.type !== type || m.claimed) continue;
      const before = m.progress;
      if (before >= m.goal) continue;
      if (mode === 'max') m.progress = Math.max(m.progress, value);
      else m.progress += value;
      m.progress = Math.min(m.goal, m.progress);
      if (m.progress !== before) changed = true;
      if (before < m.goal && m.progress >= m.goal) this.emit('mission', m);
    }
    if (changed) this.save();
  }

  claimMission(i) {
    const m = this.p.missions.list[i];
    if (!m || m.claimed || m.progress < m.goal) return 0;
    m.claimed = true;
    this.p.coins += m.reward;
    this.save(true);
    this.emit('coins');
    return m.reward;
  }

  missionsReady() {
    this.ensureMissions();
    return this.p.missions.list.filter((m) => !m.claimed && m.progress >= m.goal).length;
  }

  // ─── Statistika ───
  get stats() {
    return this.p.stats;
  }
  stat(k, v, mode = 'add') {
    const s = this.p.stats;
    if (mode === 'max') s[k] = Math.max(s[k] || 0, v);
    else s[k] = (s[k] || 0) + v;
    this.save();
  }

  get tutorialDone() {
    return this.p.tutorialDone;
  }
  setTutorialDone() {
    this.p.tutorialDone = true;
    this.save();
  }
}

export const progress = new Progress();
export { todayKey };
