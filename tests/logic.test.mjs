// Oyun məntiqi testləri: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, SHAPE_BY_ID, GRID, lineScore, comboMultiplier } from '../www/js/config.js';
import { Board, canPlaceRows, placeRows, anyFitRows, popcount8 } from '../www/js/board.js';
import { PieceGenerator, mulberry32 } from '../www/js/generator.js';

test('fiqurların bit-maskaları hüceyrələrə uyğundur', () => {
  for (const s of SHAPES) {
    let n = 0;
    for (const r of s.rows) n += popcount8(r);
    assert.equal(n, s.size, s.id);
    assert.ok(s.w >= 1 && s.w <= 5 && s.h >= 1 && s.h <= 5, s.id);
  }
});

test('sıra təmizlənməsi və mükəmməl təmizlik', () => {
  const b = new Board();
  const i4 = SHAPE_BY_ID.i4h;
  b.place(i4, 0, 7, 1);
  const r = b.place(i4, 4, 7, 2);
  assert.equal(r.lines, 1);
  assert.deepEqual(r.rows, [7]);
  assert.equal(r.cleared.length, 8);
  assert.ok(r.perfect);
  assert.ok(b.isEmpty());
});

test('sıra və sütun eyni anda təmizlənir (kəsişmə bir dəfə sayılır)', () => {
  const b = new Board();
  for (let x = 0; x < 7; x++) b.place(SHAPE_BY_ID.dot, x, 0, 1);
  for (let y = 1; y < 8; y++) b.place(SHAPE_BY_ID.dot, 7, y, 2);
  const r = b.place(SHAPE_BY_ID.dot, 7, 0, 3);
  assert.equal(r.lines, 2);
  assert.equal(r.cleared.length, 15);
});

test('placeRows Board.place ilə eyni nəticəni verir', () => {
  const rnd = mulberry32(42);
  for (let k = 0; k < 2000; k++) {
    const b = new Board();
    for (let i = 0; i < 64; i++) if (rnd() < 0.45) { b.rows[(i / 8) | 0] |= 1 << i % 8; b.colors[i] = 1; }
    const s = SHAPES[Math.floor(rnd() * SHAPES.length)];
    const x = Math.floor(rnd() * (GRID - s.w + 1));
    const y = Math.floor(rnd() * (GRID - s.h + 1));
    if (!canPlaceRows(b.rows, s, x, y)) continue;
    const out = new Uint8Array(GRID);
    const lines = placeRows(b.rows, s, x, y, out);
    const res = b.place(s, x, y, 1);
    assert.equal(lines, res.lines);
    assert.deepEqual(Array.from(out), Array.from(b.rows));
  }
});

test('generator həmişə ən azı bir sığan fiqur verir', () => {
  const gen = new PieceGenerator(7);
  const rnd = mulberry32(9);
  for (let k = 0; k < 400; k++) {
    const b = new Board();
    const fill = rnd() * 0.75;
    for (let i = 0; i < 64; i++) if (rnd() < fill) { b.rows[(i / 8) | 0] |= 1 << i % 8; b.colors[i] = 1; }
    // tam dolu sıraları boşalt (real oyunda belə vəziyyət olmur)
    for (let r = 0; r < 8; r++) if (b.rows[r] === 255) b.rows[r] = 0;
    if (!SHAPES.some((s) => anyFitRows(b.rows, s))) continue;
    const set = gen.generate(b.rows, { score: k * 50, movesSinceClear: k % 6 });
    assert.equal(set.length, 3);
    assert.ok(set.some((p) => anyFitRows(b.rows, p.shape)), 'heç bir fiqur sığmır');
    for (const p of set) assert.ok(p.color >= 1 && p.color <= 7);
  }
});

test('xal funksiyaları monoton artır', () => {
  for (let l = 1; l < 12; l++) assert.ok(lineScore(l) > lineScore(l - 1));
  assert.equal(comboMultiplier(1), 1);
  assert.ok(comboMultiplier(5) > comboMultiplier(2));
});

test('serializasiya geri yüklənir', () => {
  const b = new Board();
  b.place(SHAPE_BY_ID.L5a, 2, 3, 4);
  b.place(SHAPE_BY_ID.o2, 6, 0, 7);
  const s = b.serialize();
  const c = new Board();
  c.load(s);
  assert.deepEqual(Array.from(c.rows), Array.from(b.rows));
  assert.deepEqual(Array.from(c.colors), Array.from(b.colors));
});
