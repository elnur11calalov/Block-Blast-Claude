// Reklam qaydaları: tam ekran reklamın tezliyi, mükafatlı reklamın gündəlik limiti, test ID-ləri
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldShowInterstitial, underDailyLimit } from '../www/js/services/ads.js';
import { ADS } from '../www/js/ads-config.js';
import { rewards } from '../www/js/services/rewards.js';

const cfg = { graceGames: 5, everyGames: 3, minGapSec: 180, afterRewardSec: 90 };
const T = 10_000_000;

test('tam ekran reklam: yeni oyunçuya yox, hər 3 oyundan biri, aralarında ən azı 3 dəq', () => {
  assert.equal(shouldShowInterstitial({ games: 4, sinceLast: 4 }, T, cfg), false, 'ilk oyunlar');
  assert.equal(shouldShowInterstitial({ games: 6, sinceLast: 2 }, T, cfg), false, 'hər 3 oyundan biri');
  assert.equal(shouldShowInterstitial({ games: 6, sinceLast: 3 }, T, cfg), true);
  assert.equal(shouldShowInterstitial({ games: 9, sinceLast: 3, lastAt: T - 60_000 }, T, cfg), false, '3 dəqiqə keçməyib');
  assert.equal(shouldShowInterstitial({ games: 9, sinceLast: 3, lastAt: T - 200_000 }, T, cfg), true);
  assert.equal(shouldShowInterstitial({ games: 9, sinceLast: 3, lastRewardAt: T - 30_000 }, T, cfg), false, 'mükafatlı reklamdan dərhal sonra yox');
});

test('mükafatlı reklamın gündəlik limiti; yeni gün sıfırlanır', () => {
  const lim = { free_booster: 2 };
  assert.equal(underDailyLimit({ day: '2026-01-01', counts: { free_booster: 1 } }, 'free_booster', '2026-01-01', lim), true);
  assert.equal(underDailyLimit({ day: '2026-01-01', counts: { free_booster: 2 } }, 'free_booster', '2026-01-01', lim), false);
  assert.equal(underDailyLimit({ day: '2026-01-01', counts: { free_booster: 2 } }, 'free_booster', '2026-01-02', lim), true);
  assert.equal(underDailyLimit({ day: '2026-01-01', counts: {} }, 'revive', '2026-01-01', lim), true, 'limitsiz yer');
});

test('reklam ID-ləri düzgün formatdadır; vebdə reklam yoxdur', () => {
  for (const p of ['android', 'ios']) for (const k of ['rewarded', 'interstitial']) assert.match(ADS[p][k], /^ca-app-pub-\d{16}\/\d{10}$/, `${p}.${k}`);
  assert.equal(rewards.ads.isAvailable('revive'), false);
});

test('Google-un TEST ID-ləri işlənirsə testing rejimi açıqdır (real reklama klik riski olmasın)', () => {
  const usesTest = Object.values(ADS.android).concat(Object.values(ADS.ios)).some((id) => id.startsWith('ca-app-pub-3940256099942544/'));
  if (usesTest) assert.equal(ADS.testing, true);
});
