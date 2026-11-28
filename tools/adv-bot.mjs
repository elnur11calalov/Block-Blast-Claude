// Səyahət rejimi üçün avtomatik oyunçu (acgöz evristika) — kalibrləmə və testlər üçün.
// Oyunla eyni qaydaları istifadə edir: Board, PieceGenerator, adventure.js.
import { Board } from '../www/js/board.js';
import { PieceGenerator, mulberry32 } from '../www/js/generator.js';
import { GRID, lineScore, comboMultiplier, PERFECT_BONUS, COMBO_LIFE } from '../www/js/config.js';
import { setupLevel, emptyCounters, resolveCleared, tickBombs, goalsDone, decorateTray, copyLayers, K_GEM, K_ICE, K_STONE, K_BOMB } from '../www/js/adventure.js';

function goalWeights(level, counters) {
  const w = { gem: {}, ice: 0, stone: 0, bomb: 0, lines: 0, score: 0 };
  for (const g of level.goals) {
    if (g.t === 'gem' && (counters.gems[g.c] || 0) < g.n) w.gem[g.c] = 45;
    if (g.t === 'ice' && counters.ice < g.n) w.ice = 32;
    if (g.t === 'stone' && counters.stone < g.n) w.stone = 28;
    if (g.t === 'bomb' && counters.bomb < g.n) w.bomb = 50;
    if (g.t === 'lines' && counters.lines < g.n) w.lines = 30;
    if (g.t === 'score' && counters.score < g.n) w.score = 0.06;
  }
  return w;
}

function holes(board) {
  let h = 0;
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++) {
      if (board.colors[y * GRID + x]) continue;
      let n = 0;
      if (x === 0 || board.colors[y * GRID + x - 1]) n++;
      if (x === GRID - 1 || board.colors[y * GRID + x + 1]) n++;
      if (y === 0 || board.colors[(y - 1) * GRID + x]) n++;
      if (y === GRID - 1 || board.colors[(y + 1) * GRID + x]) n++;
      if (n >= 3) h++;
    }
  return h;
}

// Bir gedişin dəyəri (lövhə və qatlar kopyada)
function evaluate(board, L, level, counters, piece, x, y, rest, combo) {
  const snap = board.snapshot();
  const lay = copyLayers(L);
  if (piece.gem !== undefined) {
    const [cx, cy] = piece.shape.cells[piece.gem];
    L.kind[(y + cy) * GRID + x + cx] = K_GEM;
  }
  const iceBefore = [];
  const res = board.place(piece.shape, x, y, piece.color);
  // buz zərbələri (çatlama da irəliləyişdir)
  let iceHits = 0;
  for (const c of res.cleared) if (L.kind[c.i] === K_ICE) iceHits++;
  const tmp = { score: 0, lines: 0, gems: {}, ice: 0, stone: 0, bomb: 0 };
  const r = resolveCleared(board, L, res.cleared, tmp);
  const w = goalWeights(level, counters);
  let v = 0;
  for (const c in r.got.gems) v += (w.gem[c] || 4) * r.got.gems[c];
  v += w.ice * (r.got.ice + iceHits * 0.6) + w.stone * r.got.stone + w.bomb * r.got.bomb * 1.5;
  v += res.lines * (8 + w.lines) * (1 + combo * 0.15);
  v += lineScore(res.lines) * w.score;
  // lövhənin sağlamlığı
  let empty = 0;
  for (let i = 0; i < GRID * GRID; i++) if (!board.colors[i]) empty++;
  v += empty * 0.9 - holes(board) * 3;
  // hədəf xanalarının sıra/sütununu doldurmaq (gələcək təmizləmə üçün)
  for (let i = 0; i < GRID * GRID; i++) {
    const k = L.kind[i];
    if (k === K_NONE_ || !k) continue;
    const want = (k === K_GEM && w.gem[board.colors[i]]) || (k === K_ICE && w.ice) || (k === K_STONE && w.stone) || (k === K_BOMB && w.bomb);
    if (!want) continue;
    const yy = (i / GRID) | 0;
    const xx = i % GRID;
    let rowN = 0;
    let colN = 0;
    for (let t = 0; t < GRID; t++) {
      if (board.colors[yy * GRID + t]) rowN++;
      if (board.colors[t * GRID + xx]) colN++;
    }
    const urg = k === K_BOMB ? 3 + 6 / Math.max(1, L.timer[i]) : 1;
    v += (Math.max(rowN, colN) ** 2 / 10) * urg;
  }
  // qalan fiqurlar sığmalıdır
  for (const q of rest) if (!board.anyFit(q.shape)) v -= 400;
  board.restore(snap);
  L.kind.set(lay.kind);
  L.hp.set(lay.hp);
  L.timer.set(lay.timer);
  return v;
}
const K_NONE_ = 0;

/**
 * Səviyyəni bir dəfə oyna.
 * @returns { result: 'win'|'jam'|'bomb'|'moves', moves }
 */
export function playLevel(level, { seed = 1, maxMoves = 160 } = {}) {
  const board = new Board();
  const L = setupLevel(board, level);
  const counters = emptyCounters();
  const gen = new PieceGenerator(seed);
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  let moves = 0;
  let combo = 0;
  let comboLife = 0;
  let since = 0;
  while (moves < maxMoves) {
    const tray = decorateTray(gen.generate(board.rows, { score: counters.score, movesSinceClear: since }).map((p) => ({ ...p })), level, counters, board, L, rnd);
    const left = tray.slice();
    while (left.length) {
      let best = null;
      for (let pi = 0; pi < left.length; pi++) {
        const p = left[pi];
        const rest = left.filter((_, j) => j !== pi);
        for (let y = 0; y <= GRID - p.shape.h; y++)
          for (let x = 0; x <= GRID - p.shape.w; x++) {
            if (!board.canPlace(p.shape, x, y)) continue;
            const v = evaluate(board, L, level, counters, p, x, y, rest, combo);
            if (!best || v > best.v) best = { v, pi, x, y };
          }
      }
      if (!best) return { result: 'jam', moves, counters };
      const p = left.splice(best.pi, 1)[0];
      if (p.gem !== undefined) {
        const [cx, cy] = p.shape.cells[p.gem];
        L.kind[(best.y + cy) * GRID + best.x + cx] = K_GEM;
      }
      const res = board.place(p.shape, best.x, best.y, p.color);
      resolveCleared(board, L, res.cleared, counters);
      counters.score += p.shape.size;
      if (res.lines > 0) {
        combo++;
        comboLife = COMBO_LIFE;
        since = 0;
        counters.score += Math.round((lineScore(res.lines) + (board.isEmpty() ? PERFECT_BONUS : 0)) * comboMultiplier(combo));
        counters.lines += res.lines;
      } else {
        since++;
        if (combo > 0 && --comboLife <= 0) combo = 0;
      }
      moves++;
      if (goalsDone(level, counters)) return { result: 'win', moves, counters };
      if (tickBombs(L) >= 0) return { result: 'bomb', moves, counters };
      if (moves >= maxMoves) break;
    }
  }
  return { result: 'moves', moves, counters };
}

// Səviyyəni N dəfə oyna: qələbə faizi, gediş paylanması
export function stats(level, runs = 24, maxMoves = 160) {
  const wins = [];
  const fails = { jam: 0, bomb: 0, moves: 0 };
  for (let r = 0; r < runs; r++) {
    const out = playLevel(level, { seed: 1000 + r * 7919 + level.n * 31, maxMoves });
    if (out.result === 'win') wins.push(out.moves);
    else fails[out.result]++;
  }
  wins.sort((a, b) => a - b);
  const q = (f) => (wins.length ? wins[Math.min(wins.length - 1, Math.floor(wins.length * f))] : maxMoves);
  return { winRate: wins.length / runs, median: q(0.5), p75: q(0.75), p90: q(0.9), fails, wins };
}
