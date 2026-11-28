import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENT_GROUPS } from '../www/js/config.js';
import { evaluate, newlyReached, groupSummary, achId } from '../www/js/achievements.js';
import { STRINGS, LANGS } from '../www/js/i18n.js';
import { ProfileModel, freshState } from '../www/js/profile-model.js';
import { aggregate } from '../www/js/sync-merge.js';

const zero = Object.fromEntries(ACHIEVEMENT_GROUPS.map((g) => [g.metric, 0]));

test('konfiqurasiya düzgündür: hədəflər artan, mükafatlar müsbət, id unikal', () => {
  const ids = new Set();
  for (const g of ACHIEVEMENT_GROUPS) {
    assert.ok(g.tiers.length >= 2, g.id);
    for (let i = 0; i < g.tiers.length; i++) {
      const [goal, coins, xp] = g.tiers[i];
      assert.ok(goal > 0 && coins > 0 && xp >= 0, g.id);
      if (i) assert.ok(goal > g.tiers[i - 1][0], g.id + ' hədəflər artmalıdır');
      const id = achId(g.id, i);
      assert.ok(!ids.has(id));
      ids.add(id);
      assert.match(id, /^[a-z0-9_]{1,32}$/);
    }
  }
});

test('hər qrupun adı və təsviri 4 dildə var', () => {
  for (const g of ACHIEVEMENT_GROUPS) for (const { id } of LANGS) {
    assert.ok(STRINGS[id]['ach_' + g.id], `${id}: ach_${g.id}`);
    assert.ok(/\{n\}/.test(STRINGS[id]['achd_' + g.id]), `${id}: achd_${g.id}`);
  }
});

test('göstərici hədəfə çatanda açılır; açılmış uğur göstərici azalsa da qalır', () => {
  const m = { ...zero, bestCombo: 6, loginStreak: 7 };
  const list = evaluate(m, new Set(), new Set());
  const fresh = newlyReached(list, new Set()).map((a) => a.id);
  assert.ok(fresh.includes('combo_1') && fresh.includes('combo_2') && !fresh.includes('combo_3'));
  assert.ok(fresh.includes('streak_2'));
  // seriya qırıldı (streak 0), amma streak_2 artıq açılıb
  const later = evaluate({ ...zero, loginStreak: 0 }, new Set(fresh), new Set());
  assert.ok(later.find((a) => a.id === 'streak_2').unlocked);
  assert.equal(newlyReached(later, new Set(fresh)).length, 0);
});

test('qrup xülasəsi: alına bilənlər və növbəti hədəf', () => {
  const list = evaluate({ ...zero, games: 30 }, new Set(['games_1', 'games_2']), new Set(['games_1']));
  const g = groupSummary(list).find((x) => x.id === 'games');
  assert.deepEqual(g.claimable.map((a) => a.id), ['games_2']);
  assert.equal(g.next.id, 'games_3');
  assert.equal(g.done, 2);
});

test('açılan/alınan uğurlar cihazlar arasında birləşir (təkrar mükafat yoxdur)', () => {
  const a = new ProfileModel(freshState());
  const b = new ProfileModel(freshState());
  a.unlockAch('games_1');
  assert.ok(a.claimAch('games_1'));
  const cloud = { [a.s.rid]: JSON.parse(JSON.stringify(a.s.me)), [b.s.rid]: JSON.parse(JSON.stringify(b.s.me)) };
  b.setOthers(cloud);
  assert.ok(b.achClaimed('games_1'));
  assert.equal(b.claimAch('games_1'), false);
  const agg = aggregate([a.s.me, b.s.me], 0);
  assert.ok(agg.ac.has('games_1'));
});

test('gündəlik: oynanılan günlər birləşir, bugünkü rekord maksimum', () => {
  const a = new ProfileModel(freshState());
  const b = new ProfileModel(freshState());
  assert.ok(a.markDailyPlayed('2026-11-28'));
  assert.equal(a.markDailyPlayed('2026-11-28'), false);
  a.setDailyBest('2026-11-28', 900);
  b.setDailyBest('2026-11-28', 1500);
  b.markDailyPlayed('2026-11-27');
  const cloud = { [a.s.rid]: JSON.parse(JSON.stringify(a.s.me)), [b.s.rid]: JSON.parse(JSON.stringify(b.s.me)) };
  a.setOthers(cloud);
  assert.equal(a.dailyBest('2026-11-28'), 1500);
  assert.equal(a.dailyDays(), 2);
  assert.equal(a.dailyBest('2026-11-29'), 0);
});
