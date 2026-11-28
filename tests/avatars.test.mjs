// Avatarlar: ID formatı (Firestore ≤ 8), köhnə ID-lər, kateqoriyalar, i18n, SVG düzgünlüyü
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AVATARS, AVATAR_IDS, AVATAR_CATS, LEGACY_AVATARS, resolveAvatar, avatarLevel, avatarSvg, avatarDefs, mirrorPath, DEFAULT_AVATAR } from '../www/js/avatars.js';
import { STRINGS, LANGS } from '../www/js/i18n.js';

test('avatar ID-ləri unikaldır, ≤ 8 simvol (Firestore qaydası), hər kateqoriyada ən azı 5', () => {
  assert.ok(AVATARS.length >= 30, `avatar sayı ${AVATARS.length}`);
  assert.equal(new Set(AVATAR_IDS).size, AVATAR_IDS.length);
  for (const id of AVATAR_IDS) {
    assert.match(id, /^[a-z0-9]{1,8}$/, id);
    assert.notEqual(id, 'g');
  }
  for (const c of AVATAR_CATS) assert.ok(AVATARS.filter((a) => a.cat === c).length >= 5, c);
  assert.ok(AVATARS.every((a) => AVATAR_CATS.includes(a.cat)));
});

test('köhnə avatarlar (a0..a11) yenilərinə çevrilir; naməlum ID — standart avatar', () => {
  for (let i = 0; i < 12; i++) {
    const r = resolveAvatar('a' + i);
    assert.ok(AVATAR_IDS.includes(r), `a${i} → ${r}`);
    assert.equal(avatarLevel('a' + i), 0, 'köhnə avatar bağlı olmamalıdır');
  }
  assert.equal(Object.keys(LEGACY_AVATARS).length, 12);
  assert.equal(resolveAvatar(null), DEFAULT_AVATAR);
  assert.equal(resolveAvatar('zzz'), DEFAULT_AVATAR);
  assert.equal(resolveAvatar('dragon'), 'dragon');
  assert.ok(avatarLevel('dragon') > 0);
  assert.equal(avatarLevel(DEFAULT_AVATAR), 0);
});

test('SVG: hər avatar düzgün qurulur, istinad edilən bütün qradiyentlər mövcuddur', () => {
  const defs = avatarDefs();
  const ids = new Set([...defs.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  for (const id of AVATAR_IDS) {
    const svg = avatarSvg(id);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), id);
    assert.ok(!/NaN|undefined/.test(svg), `${id}: NaN/undefined`);
    for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(m[1]), `${id}: ${m[1]} tapılmadı`);
    // açılan/bağlanan teqlər balansı
    const open = (svg.match(/<(g|svg)[\s>]/g) || []).length;
    const close = (svg.match(/<\/(g|svg)>/g) || []).length;
    assert.equal(open, close, `${id}: teq balansı`);
  }
});

test('yolun əks etdirilməsi (x → 48 − x)', () => {
  assert.equal(mirrorPath('M10 5L20 30H4V9C1 2 3 4 5 6Z'), 'M38 5L28 30H44V9C47 2 45 4 43 6Z');
});

test('avatar mətnləri 4 dildə', () => {
  for (const { id } of LANGS) {
    for (const c of [...AVATAR_CATS, 'photo']) assert.ok(STRINGS[id]['avc_' + c], `${id}: avc_${c}`);
    assert.ok(STRINGS[id].avLocked.includes('{n}'));
  }
});
