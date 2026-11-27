// Bütün dillərdə eyni açarlar olmalıdır (yeni mətnlər 4 dilə əlavə olunsun)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, LANGS } from '../www/js/i18n.js';

test('4 dildə açarlar eynidir və boş mətn yoxdur', () => {
  const base = Object.keys(STRINGS.az).sort();
  for (const { id } of LANGS) {
    assert.deepEqual(Object.keys(STRINGS[id]).sort(), base, `dil: ${id}`);
    for (const k of base) assert.ok(String(STRINGS[id][k]).length > 0, `${id}.${k} boşdur`);
  }
});

test('parametr yer tutucuları ({n}, {name}...) bütün dillərdə eynidir', () => {
  for (const k of Object.keys(STRINGS.az)) {
    const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
    for (const { id } of LANGS) assert.equal(ph(STRINGS[id][k]), ph(STRINGS.az[k]), `${id}.${k}`);
  }
});
