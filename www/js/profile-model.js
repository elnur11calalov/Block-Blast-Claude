// Profil modeli (v2): bu cihazın replikası + digər cihazların buluddan gələn replikaları.
// Saf JS — yaddaş və DOM-dan asılı deyil (progress.js onu localStorage ilə əhatə edir).
import { THEMES, MISSION_TEMPLATES, DAILY_REWARDS } from './config.js';
import { mulberry32 } from './generator.js';
import {
  BASE,
  BOOSTER_IDS,
  ADD_STATS,
  MAX_STATS,
  emptyReplica,
  newReplicaId,
  aggregate,
  combineAgg,
  coinsOf,
  boosterOf,
  levelFromXp,
  totalXpFor,
  mergeMissions,
  MAX_MISSIONS,
  sanitizeReplica,
  mergeRecent,
  RECENT_MAX,
} from './sync-merge.js';

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayDiff(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
}

export function defaultSettings() {
  return { sfx: true, music: true, vibration: true, lang: null, reducedMotion: false };
}

export function freshState(settings = defaultSettings(), now = Date.now()) {
  return {
    v: 2,
    rid: newReplicaId(),
    owner: null, // daxil olmuş hesabın uid-i (qonaqda null)
    account: null, // { uid, email, name, photo }
    epoch: 0,
    me: emptyReplica(0, now),
    others: {},
    settings,
    meta: { created: now, promptShown: false, lastSync: 0, dirty: false },
  };
}

// Köhnə (v1) profili yeni modelə köçür
export function migrateV1(p1, now = Date.now()) {
  const s = freshState({ ...defaultSettings(), ...(p1.settings || {}) }, now);
  const me = s.me;
  const coins = Number(p1.coins) || 0;
  me.c = { e: Math.max(0, coins - BASE.coins), s: Math.max(0, BASE.coins - coins) };
  for (const id of BOOSTER_IDS) {
    const n = Number(p1.boosters && p1.boosters[id]) || 0;
    const base = BASE.boosters[id];
    me.b[id] = { e: Math.max(0, n - base), s: Math.max(0, base - n) };
  }
  const level = Math.max(1, Number(p1.level) || 1);
  me.xp = totalXpFor(level, Number(p1.xp) || 0);
  me.lr = level;
  const st = p1.stats || {};
  for (const k of ADD_STATS) me.st[k] = Number(st[k]) || 0;
  me.mx = { best: Number(p1.best) || 0, bestCombo: Number(st.bestCombo) || 0, maxLines: Number(st.maxLines) || 0 };
  if (Array.isArray(p1.themes)) me.th = Array.from(new Set(['prism', ...p1.themes]));
  if (p1.theme) me.lw.theme = [p1.theme, now];
  if (p1.daily) me.dl = { last: p1.daily.claimedToday || p1.daily.last || null, streak: Number(p1.daily.streak) || 0 };
  if (p1.missions && p1.missions.day) {
    me.ms = { day: p1.missions.day, g: now, list: [], p: {}, cl: {} };
    for (const m of p1.missions.list || []) {
      me.ms.list.push({ type: m.type, goal: m.goal, reward: m.reward });
      me.ms.p[m.type] = m.progress || 0;
      if (m.claimed) me.ms.cl[m.type] = true;
    }
  }
  me.rv = p1.freeReviveDay || null;
  me.tu = !!p1.tutorialDone;
  s.meta.created = p1.created || now;
  return s;
}

// localStorage-dan oxunan v2 vəziyyətini yoxla
export function sanitizeState(raw) {
  if (!raw || raw.v !== 2) return null;
  const s = freshState({ ...defaultSettings(), ...(raw.settings || {}) });
  if (typeof raw.rid === 'string' && /^r[a-z0-9]{6,20}$/.test(raw.rid)) s.rid = raw.rid;
  s.owner = typeof raw.owner === 'string' ? raw.owner : null;
  s.account = raw.account && typeof raw.account === 'object' ? raw.account : null;
  s.epoch = Number.isInteger(raw.epoch) ? raw.epoch : 0;
  s.me = sanitizeReplica(raw.me);
  s.me.ep = s.epoch;
  if (raw.others && typeof raw.others === 'object') {
    for (const rid of Object.keys(raw.others)) if (rid !== s.rid) s.others[rid] = sanitizeReplica(raw.others[rid]);
  }
  s.meta = { ...s.meta, ...(raw.meta || {}) };
  return s;
}

export class ProfileModel {
  constructor(state) {
    this.s = state;
    this._othersAgg = null;
    this._view = null;
  }

  // ─── Daxili ───
  get me() {
    return this.s.me;
  }

  othersAgg() {
    if (!this._othersAgg) this._othersAgg = aggregate(Object.values(this.s.others), this.s.epoch);
    return this._othersAgg;
  }

  view() {
    if (!this._view) this._view = combineAgg(this.othersAgg(), aggregate([this.s.me], this.s.epoch));
    return this._view;
  }

  changed(now = Date.now()) {
    this.s.me.t = now;
    this.s.meta.dirty = true;
    this._view = null;
  }

  setOthers(replicas) {
    const o = {};
    for (const rid of Object.keys(replicas)) if (rid !== this.s.rid) o[rid] = replicas[rid];
    this.s.others = o;
    this._othersAgg = null;
    this._view = null;
  }

  // ─── Kristallar və gücləndiricilər ───
  get coins() {
    return coinsOf(this.view());
  }
  addCoins(n) {
    if (n > 0) {
      this.me.c.e += Math.round(n);
      this.changed();
    }
  }
  spend(n) {
    n = Math.round(n);
    if (n <= 0) return true;
    if (this.coins < n) return false;
    this.me.c.s += n;
    this.changed();
    return true;
  }
  booster(id) {
    return boosterOf(this.view(), id);
  }
  addBooster(id, n = 1) {
    if (!this.me.b[id] || n <= 0) return;
    this.me.b[id].e += n;
    this.changed();
  }
  useBooster(id) {
    if (this.booster(id) <= 0) return false;
    this.me.b[id].s += 1;
    this.changed();
    return true;
  }

  // ─── XP və səviyyə ───
  levelInfo() {
    return levelFromXp(this.view().xp);
  }
  // Səviyyə artımlarını qaytarır; mükafatı (kristal) yalnız əvvəl verilməmiş səviyyələr üçün verir
  addXp(n) {
    n = Math.round(n);
    if (n <= 0) return [];
    const before = this.levelInfo().level;
    const rewarded = this.view().lr;
    this.me.xp += n;
    this.changed();
    const after = this.levelInfo().level;
    const ups = [];
    for (let L = before + 1; L <= after; L++) {
      if (L <= rewarded) continue;
      const reward = 50 + L * 10;
      ups.push({ level: L, reward });
      this.me.lr = Math.max(this.me.lr, L);
    }
    return ups;
  }

  // ─── Rekord və statistika ───
  get best() {
    return this.view().mx.best;
  }
  setBest(v) {
    if (v > this.best) {
      this.me.mx.best = v;
      this.changed();
      return true;
    }
    return false;
  }
  stats() {
    const v = this.view();
    return { ...v.st, ...v.mx };
  }
  recentGames() {
    return mergeRecent(this.view().rgLists);
  }
  // Oyun nəticəsini qeyd et (başlama vaxtı açardır: dirçəlişdən sonra eyni oyun yenilənir)
  recordGame({ start, score, lines, duration, moves }) {
    const me = this.me;
    const entry = { t: start, s: Math.floor(score), l: Math.floor(lines), d: Math.round(duration), m: Math.floor(moves) };
    const i = me.rg.findIndex((g) => g.t === start);
    if (i >= 0) me.rg[i] = entry;
    else me.rg.push(entry);
    if (me.rg.length > RECENT_MAX) me.rg.splice(0, me.rg.length - RECENT_MAX);
    if (lines > me.mx.maxLinesGame) me.mx.maxLinesGame = lines;
    if (moves > me.mx.longestGame) me.mx.longestGame = moves;
    this.changed();
  }
  stat(k, v, mode = 'add') {
    if (MAX_STATS.includes(k) || mode === 'max') {
      if (v > (this.me.mx[k] || 0)) {
        this.me.mx[k] = v;
        this.changed();
      }
    } else if (ADD_STATS.includes(k)) {
      this.me.st[k] += v;
      this.changed();
    }
  }

  // ─── Temalar, ad, avatar ───
  ownsTheme(id) {
    return this.view().th.has(id);
  }
  unlockTheme(id) {
    if (this.me.th.includes(id)) return;
    this.me.th.push(id);
    this.changed();
  }
  get theme() {
    const id = this.view().lw.theme[0];
    return this.ownsTheme(id) && THEMES.some((t) => t.id === id) ? id : 'prism';
  }
  setLww(key, value) {
    const now = Date.now();
    // vaxt möhürü həmişə artan olsun (saat geri çəkilsə belə)
    const t = Math.max(now, this.view().lw[key][1] + 1);
    this.me.lw[key] = [value, t];
    this.changed(t);
  }
  get name() {
    return this.view().lw.name[0];
  }
  get avatar() {
    return this.view().lw.avatar[0];
  }

  // ─── Gündəlik hədiyyə ───
  dailyStatus(today = todayKey()) {
    const d = this.view().dl;
    if (d.last === today) return { available: false, day: d.streak };
    let streak = d.streak;
    if (d.last && dayDiff(d.last, today) > 1) streak = 0;
    return { available: true, dayIdx: streak % DAILY_REWARDS.length, streak };
  }
  // Hədiyyəni "alındı" kimi qeyd edir və mükafatın təyinatını qaytarır (tətbiqi rewards.js edir)
  markDailyClaimed(today = todayKey()) {
    const st = this.dailyStatus(today);
    if (!st.available) return null;
    this.me.dl = { last: today, streak: st.streak + 1 };
    this.changed();
    return DAILY_REWARDS[st.dayIdx];
  }

  // ─── Pulsuz dirçəliş ───
  freeReviveAvailable(today = todayKey()) {
    return this.view().rv !== today;
  }
  useFreeRevive(today = todayKey()) {
    this.me.rv = today;
    this.changed();
  }

  // ─── Tapşırıqlar ───
  missions() {
    return mergeMissions(this.view().msRecs);
  }
  ensureMissions(today = todayKey()) {
    const m = this.missions();
    if (m.day === today && m.list.length) return false;
    if (this.me.ms.day === today && this.me.ms.list.length) return false;
    const seed = today.split('-').reduce((a, v) => a * 31 + parseInt(v, 10), 7) >>> 0;
    const rnd = mulberry32(seed);
    const pool = MISSION_TEMPLATES.slice();
    const list = [];
    const tierBase = Math.min(2, Math.floor((this.levelInfo().level - 1) / 4));
    for (let k = 0; k < 3 && pool.length; k++) {
      const tpl = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const tier = Math.min(2, tierBase + (k === 2 ? 1 : 0));
      list.push({ type: tpl.type, goal: tpl.goals[tier], reward: tpl.reward[tier] });
    }
    this.me.ms = { day: today, g: Date.now(), list, p: {}, cl: {} };
    this.changed();
    return true;
  }
  // Tamamlanan tapşırıqları qaytarır (bildiriş üçün)
  missionEvent(type, value, mode = 'add') {
    const before = this.missions();
    if (!before.list.some((m) => m.type === type)) return [];
    const ms = this.me.ms;
    if (ms.day !== before.day) {
      // başqa cihazın bugünkü siyahısı var, bu cihazın qeydini həmin günə uyğunlaşdır
      this.me.ms = { day: before.day, g: Number.MAX_SAFE_INTEGER, list: [], p: {}, cl: {} };
    }
    const p = this.me.ms.p;
    const cur = p[type] || 0;
    const next = mode === 'max' || MAX_MISSIONS.has(type) ? Math.max(cur, value) : cur + value;
    if (next === cur) return [];
    p[type] = next;
    this.changed();
    const after = this.missions();
    const done = [];
    after.list.forEach((m, i) => {
      const b = before.list[i];
      if (m.type === type && !m.claimed && m.progress >= m.goal && b && b.progress < b.goal) done.push(m);
    });
    return done;
  }
  // "Alındı" kimi qeyd edir, mükafat miqdarını qaytarır
  markMissionClaimed(i) {
    const m = this.missions().list[i];
    if (!m || m.claimed || m.progress < m.goal) return 0;
    this.me.ms.cl[m.type] = true;
    this.changed();
    return m.reward;
  }
  missionsReady() {
    return this.missions().list.filter((m) => !m.claimed && m.progress >= m.goal).length;
  }

  // ─── Gündəlik çağırış ───
  dailyBest(key) {
    const dy = this.view().dy;
    return dy.d === key ? dy.b : 0;
  }
  setDailyBest(key, score) {
    if (score <= this.dailyBest(key)) return false;
    this.me.dy = { d: key, b: Math.floor(score) };
    this.changed();
    return true;
  }
  dailyPlayed(key) {
    return this.view().dd.has(key);
  }
  // Bu gün ilk dəfədirsə true (gündəlik bonus üçün)
  markDailyPlayed(key) {
    if (this.dailyPlayed(key)) return false;
    this.me.dd.push(key);
    if (this.me.dd.length > 400) this.me.dd.splice(0, this.me.dd.length - 400);
    this.changed();
    return true;
  }
  dailyDays() {
    return this.view().dd.size;
  }

  // ─── Uğurlar ───
  achUnlocked(id) {
    return this.view().au.has(id);
  }
  achClaimed(id) {
    return this.view().ac.has(id);
  }
  unlockAch(id) {
    if (this.achUnlocked(id)) return false;
    this.me.au.push(id);
    this.changed();
    return true;
  }
  claimAch(id) {
    if (!this.achUnlocked(id) || this.achClaimed(id)) return false;
    this.me.ac.push(id);
    this.changed();
    return true;
  }

  // ─── Təlimat ───
  get tutorialDone() {
    return this.view().tu;
  }
  setTutorialDone() {
    if (!this.me.tu) {
      this.me.tu = true;
      this.changed();
    }
  }
}
