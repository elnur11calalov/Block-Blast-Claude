// Temalar: hər temanın öz blok üslubu (eyni görünən tema olmasın), oxunaqlı 7 rəng, i18n
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from '../www/js/config.js';
import { STYLE_FN } from '../www/js/renderer.js';
import { STRINGS, LANGS } from '../www/js/i18n.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const dist = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));

test('hər temanın öz blok üslubu var və üslub çəkilə bilir', () => {
  const styles = THEMES.map((t) => t.style);
  assert.equal(new Set(styles).size, THEMES.length, `təkrarlanan üslub: ${styles.join(', ')}`);
  for (const t of THEMES) assert.equal(typeof STYLE_FN[t.style], 'function', `${t.id}: ${t.style}`);
});

test('hər temada 7 bir-birindən seçilən rəng (Səyahətdə rəngə görə hədəflər var)', () => {
  for (const t of THEMES) {
    assert.equal(t.colors.length, 7, t.id);
    for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) assert.ok(dist(t.colors[i], t.colors[j]) > 45, `${t.id}: ${t.colors[i]} ~ ${t.colors[j]}`);
  }
});

test('temaların palitraları bir-birinin təkrarı deyil', () => {
  for (let a = 0; a < THEMES.length; a++)
    for (let b = a + 1; b < THEMES.length; b++) {
      const d = THEMES[a].colors.reduce((s, c, i) => s + dist(c, THEMES[b].colors[i]), 0) / 7;
      assert.ok(d > 12, `${THEMES[a].id} ~ ${THEMES[b].id} (${d.toFixed(1)})`);
    }
});

test('üslub adları 4 dildə', () => {
  for (const { id } of LANGS) for (const t of THEMES) assert.ok(STRINGS[id]['st_' + t.style], `${id}: st_${t.style}`);
});
