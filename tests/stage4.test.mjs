// Mərhələ 4: gündəlik çağırışda gündə 1 cəhd, səs paketləri, həftəlik tapşırıqlar
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProfileModel, freshState, weekKey, sanitizeState } from '../www/js/profile-model.js';
import { sanitizeReplica, parseCloudDoc } from '../www/js/sync-merge.js';
import { SOUND_PACKS, WEEKLY_TEMPLATES, WEEKLY_COUNT, WEEKLY_CHEST, THEMES } from '../www/js/config.js';
import { STRINGS, LANGS } from '../www/js/i18n.js';

function twoDevices() {
  const a = new ProfileModel(freshState());
  const b = new ProfileModel(freshState());
  a.s.owner = b.s.owner = 'uid1';
  return { a, b };
}
function sync(...models) {
  const cloud = {};
  for (const m of models) cloud[m.s.rid] = JSON.parse(JSON.stringify(m.s.me));
  for (const m of models) m.setOthers(cloud);
}

// ─── Gündəlik çağırış: gündə 1 cəhd ───
test('gündəlik cəhd başlayan kimi qeyd olunur və ikinci dəfə qeyd olunmur', () => {
  const m = new ProfileModel(freshState());
  assert.equal(m.dailyAttempted('2026-11-28'), false);
  assert.equal(m.markDailyAttempt('2026-11-28'), true);
  assert.equal(m.markDailyAttempt('2026-11-28'), false);
  assert.equal(m.dailyAttempted('2026-11-28'), true);
  assert.equal(m.dailyAttempted('2026-11-29'), false, 'növbəti gün yenidən 1 cəhd');
});

test('gündəlik cəhd başqa cihaza sinxronlaşır (hesab üzrə 1 cəhd)', () => {
  const { a, b } = twoDevices();
  a.markDailyAttempt('2026-11-28');
  assert.equal(b.dailyAttempted('2026-11-28'), false);
  sync(a, b);
  assert.equal(b.dailyAttempted('2026-11-28'), true);
});

test('köhnə versiya: oyun bitibsə (dd) cəhd də istifadə olunmuş sayılır', () => {
  const m = new ProfileModel(freshState());
  m.markDailyPlayed('2026-11-28');
  assert.equal(m.dailyAttempted('2026-11-28'), true);
});

test('cəhd siyahısı buluddan təmizlənir: yalnız tarixlər, ən çox 60', () => {
  const days = Array.from({ length: 80 }, (_, i) => `2026-0${1 + Math.floor(i / 28)}-${String((i % 28) + 1).padStart(2, '0')}`);
  const r = sanitizeReplica({ da: [...days, 'pis', 5, null] });
  assert.equal(r.da.length, 60);
  assert.ok(r.da.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
});

// ─── Səs paketləri ───
test('səs paketi: alış kristal xərcləyir, seçim LWW ilə sinxronlaşır', () => {
  const { a, b } = twoDevices();
  a.addCoins(5000);
  const pk = SOUND_PACKS.find((p) => p.id === 'arcade');
  const before = a.coins;
  assert.equal(a.ownsSound('arcade'), false);
  assert.equal(a.spend(pk.price), true);
  a.unlockSound('arcade');
  a.setLww('sound', 'arcade');
  assert.equal(a.coins, before - pk.price);
  assert.equal(a.sound, 'arcade');
  sync(a, b);
  assert.equal(b.ownsSound('arcade'), true);
  assert.equal(b.sound, 'arcade');
  assert.equal(b.soundCount(), 2);
});

test('səs paketi: alınmamış və ya naməlum paket seçilə bilməz — standart "prism"', () => {
  const m = new ProfileModel(freshState());
  m.setLww('sound', 'zen');
  assert.equal(m.sound, 'prism');
  const r = sanitizeReplica({ sp: ['nope', 'zen'], lw: { sound: ['nope', 5] } });
  const m2 = new ProfileModel({ ...freshState(), me: r });
  assert.equal(m2.sound, 'prism');
  assert.ok(m2.ownsSound('zen'));
  assert.equal(m2.soundCount(), 2, 'naməlum paket sayılmır');
});

test('köhnə replika (səs paketləri yoxdur) itkisiz oxunur', () => {
  const r = sanitizeReplica({ th: ['prism', 'neon'], lw: { theme: ['neon', 9] } });
  assert.deepEqual(r.sp, ['prism']);
  assert.deepEqual(r.lw.sound, ['prism', 0]);
  assert.deepEqual(r.th, ['prism', 'neon']);
});

// ─── Həftəlik tapşırıqlar ───
test('həftənin açarı bazar ertəsidir (yerli vaxt)', () => {
  assert.equal(weekKey(new Date(2026, 10, 28)), '2026-11-23'); // şənbə
  assert.equal(weekKey(new Date(2026, 10, 29)), '2026-11-23'); // bazar
  assert.equal(weekKey(new Date(2026, 10, 30)), '2026-11-30'); // bazar ertəsi
  assert.equal(weekKey(new Date(2027, 0, 1)), '2026-12-28'); // il keçidi
});

test('həftəlik siyahı deterministikdir: eyni həftə — eyni tapşırıqlar, fərqli növlər', () => {
  const a = new ProfileModel(freshState());
  const b = new ProfileModel(freshState());
  a.ensureWeekly('2026-11-23');
  b.ensureWeekly('2026-11-23');
  const la = a.weekly().list;
  assert.equal(la.length, WEEKLY_COUNT);
  assert.deepEqual(la, b.weekly().list);
  assert.equal(new Set(la.map((m) => m.type)).size, WEEKLY_COUNT);
  for (const m of la) assert.ok(WEEKLY_TEMPLATES.some((t) => t.type === m.type && t.goals.includes(m.goal)));
  const c = new ProfileModel(freshState());
  c.ensureWeekly('2026-11-30');
  assert.equal(c.weekly().day, '2026-11-30');
});

test('həftəlik irəliləyiş iki cihazda cəmlənir, "score" maksimumla', () => {
  const { a, b } = twoDevices();
  a.ensureWeekly('2026-11-23');
  sync(a, b);
  b.ensureWeekly('2026-11-23');
  const types = a.weekly().list.map((m) => m.type);
  const addType = types.find((t) => !['score', 'combo'].includes(t));
  a.weeklyEvent(addType, 3);
  b.weeklyEvent(addType, 4);
  sync(a, b);
  const p = a.weekly().list.find((m) => m.type === addType).progress;
  assert.equal(p, Math.min(7, a.weekly().list.find((m) => m.type === addType).goal));
  assert.deepEqual(a.weekly(), b.weekly());
});

test('həftəlik: mükafat bir dəfə alınır, sandıq yalnız hamısı alınanda və bir dəfə açılır', () => {
  const { a, b } = twoDevices();
  a.ensureWeekly('2026-11-23');
  const list = a.weekly().list;
  assert.equal(a.weeklyChestReady(), false);
  for (const m of list) a.weeklyEvent(m.type, m.goal * 2, 'max');
  // hər tapşırığı tamamla
  for (const m of a.weekly().list) assert.equal(m.progress, m.goal);
  assert.equal(a.weeklyReady(), WEEKLY_COUNT);
  let coins = 0;
  list.forEach((_, i) => (coins += a.markWeeklyClaimed(i)));
  assert.equal(coins, list.reduce((n, m) => n + m.reward, 0));
  assert.equal(a.markWeeklyClaimed(0), 0, 'ikinci dəfə yox');
  assert.equal(a.stats().weekly, WEEKLY_COUNT);
  assert.equal(a.weeklyChestReady(), true);
  assert.deepEqual(a.openWeeklyChest(), WEEKLY_CHEST);
  assert.equal(a.openWeeklyChest(), null);
  // başqa cihaz da sandığı açılmış görür
  sync(a, b);
  assert.equal(b.weeklyChestReady(), false);
  assert.equal(b.weekly().chest, true);
});

test('həftəlik və gündəlik tapşırıqlar bir-birinə qarışmır', () => {
  const m = new ProfileModel(freshState());
  m.ensureMissions('2026-11-28');
  m.ensureWeekly('2026-11-23');
  assert.equal(m.missions().list.length, 3);
  assert.equal(m.weekly().list.length, WEEKLY_COUNT);
  const before = JSON.stringify(m.missions());
  m.weeklyEvent('dmiss', 1);
  m.weeklyEvent('dailyc', 1);
  assert.equal(JSON.stringify(m.missions()), before, 'həftəlik növlər gündəliyə təsir etmir');
});

test('həftəlik qeyd buluddan təmizlənir və localStorage-dan bərpa olunur', () => {
  const m = new ProfileModel(freshState());
  m.ensureWeekly('2026-11-23');
  m.weeklyEvent(m.weekly().list[0].type, 2);
  const restored = new ProfileModel(sanitizeState(JSON.parse(JSON.stringify(m.s))));
  assert.deepEqual(restored.weekly(), m.weekly());
  const doc = parseCloudDoc({ epoch: 0, devices: { rabc1234567: { ep: 0, wk: { day: 'x', list: 'pis', ch: 'yes' } } } });
  assert.deepEqual(doc.replicas.rabc1234567.wk, { day: null, g: 0, list: [], p: {}, cl: {}, ch: false });
});

// ─── Məzmun konfiqurasiyası ───
test('temalar və səs paketləri: id unikal, qiymətlər, adlar 4 dildə', () => {
  const tids = new Set(THEMES.map((t) => t.id));
  assert.equal(tids.size, THEMES.length);
  assert.ok(THEMES.length >= 14);
  for (const th of THEMES) {
    assert.ok(['gem', 'bead', 'neon', 'candy', 'glass', 'pixel', 'drop', 'stripe', 'jewel', 'leaf', 'magma', 'petal', 'ice', 'cosmic'].includes(th.style), th.id);
    assert.equal(th.colors.length, 7, th.id);
    for (const { id } of LANGS) assert.ok(STRINGS[id]['t_' + th.id], `${id}: t_${th.id}`);
  }
  const pids = new Set(SOUND_PACKS.map((p) => p.id));
  assert.equal(pids.size, SOUND_PACKS.length);
  assert.equal(SOUND_PACKS[0].price, 0);
  for (const p of SOUND_PACKS) for (const { id } of LANGS) assert.ok(STRINGS[id]['sp_' + p.id] && STRINGS[id]['spd_' + p.id], `${id}: ${p.id}`);
  for (const tpl of WEEKLY_TEMPLATES) for (const { id } of LANGS) assert.ok(STRINGS[id]['m_' + tpl.type], `${id}: m_${tpl.type}`);
});

// ─── Lövhə görünüşləri və effektlər (kolleksiya) ───
import { BOARDS, EFFECTS } from '../www/js/config.js';
import { Particles } from '../www/js/particles.js';
import { burst, EFFECT_IDS } from '../www/js/effects.js';

test('lövhə və effekt: alış, seçim, iki cihazda sinxron', () => {
  const { a, b } = twoDevices();
  a.addCoins(10000);
  assert.equal(a.selected('board'), 'theme');
  assert.equal(a.selected('effect'), 'classic');
  for (const [kind, id] of [['board', 'wood'], ['effect', 'fireworks']]) {
    const price = (kind === 'board' ? BOARDS : EFFECTS).find((x) => x.id === id).price;
    const before = a.coins;
    assert.equal(a.owns(kind, id), false);
    assert.ok(a.spend(price));
    a.unlock(kind, id);
    a.setLww(kind, id);
    assert.equal(a.coins, before - price);
    assert.equal(a.selected(kind), id);
  }
  sync(a, b);
  assert.equal(b.selected('board'), 'wood');
  assert.equal(b.selected('effect'), 'fireworks');
  assert.equal(b.ownedCount('board'), 2);
  assert.equal(b.ownedCount('effect'), 2);
});

test('alınmamış və ya naməlum lövhə/effekt seçilə bilməz; köhnə replika itkisiz', () => {
  const m = new ProfileModel(freshState());
  m.setLww('board', 'gold');
  m.setLww('effect', 'nope');
  assert.equal(m.selected('board'), 'theme');
  assert.equal(m.selected('effect'), 'classic');
  const r = sanitizeReplica({ bs: ['gold', 'nope'], lw: { board: ['gold', 3] } });
  assert.deepEqual(r.bs, ['theme', 'gold', 'nope']);
  assert.deepEqual(r.ef, ['classic']);
  const m2 = new ProfileModel({ ...freshState(), me: r });
  assert.equal(m2.selected('board'), 'gold');
  assert.equal(m2.ownedCount('board'), 2, 'naməlum sayılmır');
});

test('hər effekt hissəcik yaradır, 3 saniyəlik simulyasiyada dəyərlər sonludur və hamısı sönür', () => {
  assert.deepEqual([...EFFECT_IDS].sort(), EFFECTS.map((e) => e.id).sort());
  for (const id of EFFECT_IDS) {
    const P = new Particles(900);
    for (let x = 0; x < 8; x++) burst(id, P, 40 + x * 44, 200, 44, 1 + (x % 7), 1, 1);
    assert.ok(P.count > 0, id);
    for (let k = 0; k < 120; k++) {
      P.update(1 / 40, 800);
      for (let i = 0; i < P.count; i++) assert.ok(Number.isFinite(P.x[i]) && Number.isFinite(P.y[i]), id);
    }
    assert.equal(P.count, 0, `${id}: 3 saniyədən sonra hissəcik qalmamalıdır`);
    // kiçik önizləmə miqyası
    const Q = new Particles(400);
    burst(id, Q, 50, 50, 20, 2, 1, 1, 0.45);
    assert.ok(Q.count > 0, id + ' (miqyas)');
  }
});

test('lövhə, effekt, səs paketi adları və təsvirləri 4 dildə', () => {
  for (const { id } of LANGS) {
    for (const b of BOARDS) assert.ok(STRINGS[id]['b_' + b.id] && STRINGS[id]['bd_' + b.id], `${id}: ${b.id}`);
    for (const e of EFFECTS) assert.ok(STRINGS[id]['e_' + e.id] && STRINGS[id]['ed_' + e.id], `${id}: ${e.id}`);
  }
  assert.equal(new Set(BOARDS.map((b) => b.id)).size, BOARDS.length);
  assert.equal(BOARDS[0].price, 0);
  assert.equal(EFFECTS[0].price, 0);
});
