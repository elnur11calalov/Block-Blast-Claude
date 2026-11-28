// ─────────────────────────────────────────────────────────────
//  PRİZMA — oyun konfiqurasiyası (fiqurlar, temalar, xal cədvəli)
// ─────────────────────────────────────────────────────────────

export const GRID = 8;
export const SAVE_KEY = 'prizma.save.v1';
export const VERSION = '1.3.0';

// Fiqurlar: [ad, nümunə, çəki, səviyyə(tier)]
// tier 0 = çox kiçik, 3 = böyük/çətin
const SHAPE_DEFS = [
  ['dot', ['#'], 2.5, 0],
  ['i2h', ['##'], 5, 0],
  ['i2v', ['#', '#'], 5, 0],
  ['i3h', ['###'], 6, 1],
  ['i3v', ['#', '#', '#'], 6, 1],
  ['i4h', ['####'], 4.5, 2],
  ['i4v', ['#', '#', '#', '#'], 4.5, 2],
  ['i5h', ['#####'], 2.6, 3],
  ['i5v', ['#', '#', '#', '#', '#'], 2.6, 3],
  ['o2', ['##', '##'], 6.5, 1],
  ['o3', ['###', '###', '###'], 1.8, 3],
  ['r23', ['###', '###'], 2.8, 2],
  ['r32', ['##', '##', '##'], 2.8, 2],
  ['l3a', ['#.', '##'], 4, 1],
  ['l3b', ['.#', '##'], 4, 1],
  ['l3c', ['##', '#.'], 4, 1],
  ['l3d', ['##', '.#'], 4, 1],
  ['l4a', ['#.', '#.', '##'], 2.4, 2],
  ['l4b', ['.#', '.#', '##'], 2.4, 2],
  ['l4c', ['##', '#.', '#.'], 2.4, 2],
  ['l4d', ['##', '.#', '.#'], 2.4, 2],
  ['l4e', ['###', '#..'], 2.4, 2],
  ['l4f', ['###', '..#'], 2.4, 2],
  ['l4g', ['#..', '###'], 2.4, 2],
  ['l4h', ['..#', '###'], 2.4, 2],
  ['t1', ['###', '.#.'], 2.6, 2],
  ['t2', ['.#.', '###'], 2.6, 2],
  ['t3', ['#.', '##', '#.'], 2.6, 2],
  ['t4', ['.#', '##', '.#'], 2.6, 2],
  ['s1', ['.##', '##.'], 1.9, 2],
  ['s2', ['##.', '.##'], 1.9, 2],
  ['s3', ['#.', '##', '.#'], 1.9, 2],
  ['s4', ['.#', '##', '#.'], 1.9, 2],
  ['L5a', ['#..', '#..', '###'], 1.6, 3],
  ['L5b', ['..#', '..#', '###'], 1.6, 3],
  ['L5c', ['###', '#..', '#..'], 1.6, 3],
  ['L5d', ['###', '..#', '..#'], 1.6, 3],
  ['d2a', ['#.', '.#'], 1.2, 1],
  ['d2b', ['.#', '#.'], 1.2, 1],
];

function buildShape([id, pattern, weight, tier], index) {
  const h = pattern.length;
  const w = Math.max(...pattern.map((r) => r.length));
  const cells = [];
  const rows = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pattern[y][x] === '#') {
        cells.push([x, y]);
        rows[y] |= 1 << x;
      }
    }
  }
  return { id, index, w, h, cells, rows, size: cells.length, weight, tier };
}

export const SHAPES = SHAPE_DEFS.map(buildShape);
export const SHAPE_BY_ID = Object.fromEntries(SHAPES.map((s) => [s.id, s]));

// ─── Xal sistemi ───
export const LINE_SCORE = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200];
export const PERFECT_BONUS = 1500;
export const COMBO_LIFE = 3; // seriya neçə boş gedişə dözür

export function lineScore(lines) {
  if (lines < LINE_SCORE.length) return LINE_SCORE[lines];
  return LINE_SCORE[LINE_SCORE.length - 1] + (lines - LINE_SCORE.length + 1) * 500;
}
// Seriya vurğusu x5-də dayanır (seriya 9+): liderbordda xalların ağlabatan həddi olsun
export const MAX_COMBO_MULT = 5;
export function comboMultiplier(combo) {
  return combo <= 1 ? 1 : Math.min(MAX_COMBO_MULT, 1 + (combo - 1) * 0.5);
}

// ─── Gücləndiricilər ───
export const BOOSTERS = {
  undo: { price: 60 },
  bomb: { price: 120 },
  refresh: { price: 80 },
};
export const REVIVE_PRICE = 150;

// ─── Temalar ───
// style: gem | bead | neon | candy
export const THEMES = [
  {
    id: 'prism',
    price: 0,
    style: 'gem',
    dark: true,
    bg: ['#2b1466', '#130a3a', '#07051a'],
    orbs: ['#7b3cff', '#ff3d9a', '#22c7ff'],
    board: { panel: 'rgba(12,8,40,0.72)', border: 'rgba(170,140,255,0.28)', socket: 'rgba(255,255,255,0.045)', socketHi: 'rgba(255,255,255,0.06)', cell: 'rgba(150,130,255,0.11)', line: 'rgba(190,170,255,0.24)' },
    colors: ['#ff3d6e', '#ff8a2b', '#ffd23f', '#2fe39a', '#27d3f5', '#4f7bff', '#b65cff'],
    accent: '#b77bff',
  },
  {
    id: 'bead',
    price: 400,
    style: 'bead',
    dark: true,
    bg: ['#0f4c5c', '#0a2a3a', '#041219'],
    orbs: ['#1fd1b5', '#ffb347', '#3a8bff'],
    board: { panel: 'rgba(2,20,28,0.7)', border: 'rgba(120,230,220,0.25)', socket: 'rgba(255,255,255,0.05)', socketHi: 'rgba(255,255,255,0.05)', cell: 'rgba(120,230,220,0.10)', line: 'rgba(140,240,230,0.22)' },
    colors: ['#ff4f5e', '#ff9b3d', '#ffe14d', '#4ee38a', '#3fd6ff', '#5b8cff', '#d16bff'],
    accent: '#3fe0c5',
  },
  {
    id: 'neon',
    price: 800,
    style: 'neon',
    dark: true,
    bg: ['#140a2a', '#07060f', '#000000'],
    orbs: ['#ff00d4', '#00e5ff', '#7c4dff'],
    board: { panel: 'rgba(5,4,14,0.85)', border: 'rgba(0,229,255,0.35)', socket: 'rgba(124,77,255,0.08)', socketHi: 'rgba(0,229,255,0.05)', cell: 'rgba(124,77,255,0.14)', line: 'rgba(0,229,255,0.28)' },
    colors: ['#ff2e7e', '#ff8c1a', '#f8ff2e', '#2bff88', '#00e5ff', '#3d7bff', '#d433ff'],
    accent: '#00e5ff',
  },
  {
    id: 'candy',
    price: 1200,
    style: 'candy',
    dark: false,
    bg: ['#ffc4e1', '#d9c2ff', '#a9c8ff'],
    orbs: ['#ffffff', '#ff8fc8', '#8fd8ff'],
    board: { panel: 'rgba(255,255,255,0.42)', border: 'rgba(255,255,255,0.8)', socket: 'rgba(120,80,170,0.10)', socketHi: 'rgba(255,255,255,0.35)', cell: 'rgba(120,80,170,0.13)', line: 'rgba(255,255,255,0.8)' },
    colors: ['#ff5f8f', '#ff9f5a', '#ffcf3f', '#4fd98b', '#45c8f0', '#7f8cff', '#c27bff'],
    accent: '#ff5fa2',
  },
  {
    id: 'ocean',
    price: 1600,
    style: 'gem',
    dark: true,
    bg: ['#0b5ea8', '#063766', '#021327'],
    orbs: ['#00c2ff', '#00ffc3', '#3b5bff'],
    board: { panel: 'rgba(2,18,40,0.66)', border: 'rgba(110,210,255,0.3)', socket: 'rgba(255,255,255,0.05)', socketHi: 'rgba(160,230,255,0.06)', cell: 'rgba(120,200,255,0.11)', line: 'rgba(140,215,255,0.24)' },
    colors: ['#ff6b8b', '#ffa94d', '#ffe066', '#38f2b0', '#33d9ff', '#5c8dff', '#a983ff'],
    accent: '#33d9ff',
  },
  {
    id: 'sunset',
    price: 2200,
    style: 'bead',
    dark: true,
    bg: ['#ff7a59', '#a3305f', '#2a0d3a'],
    orbs: ['#ffd166', '#ff4f8b', '#8a4dff'],
    board: { panel: 'rgba(40,8,40,0.62)', border: 'rgba(255,200,160,0.35)', socket: 'rgba(255,255,255,0.06)', socketHi: 'rgba(255,220,200,0.06)', cell: 'rgba(255,200,180,0.11)', line: 'rgba(255,210,190,0.24)' },
    colors: ['#ff3b5c', '#ff8f3a', '#ffd84a', '#5fe08f', '#45d0ff', '#6f7dff', '#e26bff'],
    accent: '#ffb36b',
  },
  {
    id: 'royal',
    price: 3500,
    style: 'gem',
    dark: true,
    bg: ['#3a2a10', '#16110a', '#050403'],
    orbs: ['#ffcf4a', '#ff9a3c', '#fff2b0'],
    board: { panel: 'rgba(18,13,6,0.78)', border: 'rgba(255,207,74,0.45)', socket: 'rgba(255,214,120,0.06)', socketHi: 'rgba(255,230,160,0.06)', cell: 'rgba(255,214,120,0.10)', line: 'rgba(255,214,120,0.26)' },
    colors: ['#ff4d6a', '#ffa53a', '#ffd84d', '#3fe6a4', '#4cd6ff', '#7a8cff', '#c47bff'],
    accent: '#ffcf4a',
  },
];
export const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));

// ─── Səviyyə sistemi ───
export function xpForLevel(level) {
  // level → növbəti səviyyəyə qədər lazım olan XP
  return Math.round(120 * Math.pow(level, 1.35));
}

// ─── Gündəlik giriş mükafatları (7 gün) ───
export const DAILY_REWARDS = [
  { coins: 50 },
  { coins: 80 },
  { bomb: 1 },
  { coins: 120 },
  { undo: 1, refresh: 1 },
  { coins: 180 },
  { coins: 300, bomb: 1, undo: 1, refresh: 1 },
];

// ─── Gündəlik missiya şablonları ───
export const MISSION_TEMPLATES = [
  { type: 'lines', goals: [15, 25, 40], reward: [40, 70, 110] },
  { type: 'combo', goals: [3, 5, 7], reward: [40, 80, 130] },
  { type: 'score', goals: [2500, 5000, 9000], reward: [40, 80, 140] },
  { type: 'multi', goals: [1, 3, 5], reward: [50, 90, 140] },
  { type: 'blocks', goals: [120, 250, 400], reward: [35, 60, 100] },
  { type: 'games', goals: [2, 3, 5], reward: [30, 50, 80] },
  { type: 'perfect', goals: [1, 1, 2], reward: [80, 80, 160] },
];

// ─── Uğurlar (achievements) — data-driven ───
// Hər qrup bir göstəricini (metric) izləyir; səviyyələr: [hədəf, kristal, XP].
// Uğurun id-si: "<qrup>_<səviyyə>" (məs. "combo_2"). Adlar i18n-də: ach_<qrup>, achd_<qrup>.
export const ACHIEVEMENT_GROUPS = [
  { id: 'games', metric: 'games', icon: 'play', tiers: [[1, 20, 50], [25, 60, 150], [100, 150, 400], [500, 400, 1000]] },
  { id: 'score', metric: 'best', icon: 'crown', tiers: [[2000, 30, 80], [10000, 80, 200], [30000, 200, 500], [75000, 500, 1200]] },
  { id: 'lines', metric: 'lines', icon: 'stats', tiers: [[50, 25, 60], [500, 80, 200], [2500, 200, 500], [10000, 500, 1200]] },
  { id: 'combo', metric: 'bestCombo', icon: 'fire', tiers: [[3, 25, 60], [6, 70, 180], [10, 180, 450], [15, 400, 1000]] },
  { id: 'multi', metric: 'maxLines', icon: 'star', tiers: [[2, 20, 50], [3, 50, 120], [4, 120, 300], [5, 300, 800]] },
  { id: 'perfect', metric: 'perfect', icon: 'gem', tiers: [[1, 50, 120], [10, 150, 400], [50, 400, 1000]] },
  { id: 'daily', metric: 'dailyDays', icon: 'calendar', tiers: [[1, 30, 80], [7, 100, 250], [30, 300, 800], [100, 800, 2000]] },
  { id: 'streak', metric: 'loginStreak', icon: 'gift', tiers: [[3, 40, 100], [7, 120, 300], [30, 500, 1200]] },
  { id: 'level', metric: 'level', icon: 'star', tiers: [[5, 50, 0], [10, 120, 0], [25, 300, 0], [50, 800, 0]] },
  { id: 'themes', metric: 'themes', icon: 'themes', tiers: [[2, 40, 100], [4, 120, 300], [7, 400, 1000]] },
  { id: 'time', metric: 'hours', icon: 'motion', tiers: [[1, 40, 100], [10, 150, 400], [50, 500, 1200]] },
  { id: 'social', metric: 'friends', icon: 'user', tiers: [[1, 50, 120], [5, 150, 350]] },
];
