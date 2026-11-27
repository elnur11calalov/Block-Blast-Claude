// Taxta məntiqi — sürətli bit-maska əməliyyatları ilə
import { GRID } from './config.js';

export const FULL_ROW = (1 << GRID) - 1;

export function popcount8(v) {
  v = v - ((v >> 1) & 0x55);
  v = (v & 0x33) + ((v >> 2) & 0x33);
  return (v + (v >> 4)) & 0x0f;
}

export function canPlaceRows(rows, shape, x, y) {
  if (x < 0 || y < 0 || x + shape.w > GRID || y + shape.h > GRID) return false;
  const sr = shape.rows;
  for (let r = 0; r < shape.h; r++) {
    if (rows[y + r] & (sr[r] << x)) return false;
  }
  return true;
}

// Fiquru qoy, dolu xətləri təmizlə; nəticəni `out`-a yaz. Təmizlənən xətt sayını qaytarır.
export function placeRows(rows, shape, x, y, out) {
  for (let r = 0; r < GRID; r++) out[r] = rows[r];
  const sr = shape.rows;
  for (let r = 0; r < shape.h; r++) out[y + r] |= sr[r] << x;
  let colsFull = FULL_ROW;
  let rowsFullCount = 0;
  for (let r = 0; r < GRID; r++) {
    colsFull &= out[r];
    if (out[r] === FULL_ROW) rowsFullCount++;
  }
  if (colsFull === 0 && rowsFullCount === 0) return 0;
  const keep = ~colsFull & FULL_ROW;
  for (let r = 0; r < GRID; r++) {
    out[r] = out[r] === FULL_ROW ? 0 : out[r] & keep;
  }
  return rowsFullCount + popcount8(colsFull);
}

export function anyFitRows(rows, shape) {
  const maxX = GRID - shape.w;
  const maxY = GRID - shape.h;
  for (let y = 0; y <= maxY; y++) {
    for (let x = 0; x <= maxX; x++) {
      if (canPlaceRows(rows, shape, x, y)) return true;
    }
  }
  return false;
}

const tmpRows = new Uint8Array(GRID);
// Fiqurun bu taxtada təmizləyə biləcəyi maksimum xətt sayı (-1 = heç yerə sığmır)
export function bestClearRows(rows, shape) {
  let best = -1;
  const maxX = GRID - shape.w;
  const maxY = GRID - shape.h;
  for (let y = 0; y <= maxY; y++) {
    for (let x = 0; x <= maxX; x++) {
      if (!canPlaceRows(rows, shape, x, y)) continue;
      const l = placeRows(rows, shape, x, y, tmpRows);
      if (l > best) best = l;
    }
  }
  return best;
}

export class Board {
  constructor() {
    this.rows = new Uint8Array(GRID);
    this.colors = new Uint8Array(GRID * GRID); // 0 = boş, 1..7 = rəng
  }

  reset() {
    this.rows.fill(0);
    this.colors.fill(0);
  }

  get(x, y) {
    return this.colors[y * GRID + x];
  }

  canPlace(shape, x, y) {
    return canPlaceRows(this.rows, shape, x, y);
  }

  anyFit(shape) {
    return anyFitRows(this.rows, shape);
  }

  isEmpty() {
    for (let r = 0; r < GRID; r++) if (this.rows[r]) return false;
    return true;
  }

  filledCount() {
    let n = 0;
    for (let r = 0; r < GRID; r++) n += popcount8(this.rows[r]);
    return n;
  }

  // Qoyulsa hansı sıra/sütunlar dolacaq? (önizləmə üçün)
  previewLines(shape, x, y, outRows, outCols) {
    outRows.length = 0;
    outCols.length = 0;
    let colsFull = FULL_ROW;
    for (let r = 0; r < GRID; r++) {
      let v = this.rows[r];
      const pr = r - y;
      if (pr >= 0 && pr < shape.h) v |= shape.rows[pr] << x;
      colsFull &= v;
      if (v === FULL_ROW) outRows.push(r);
    }
    for (let c = 0; c < GRID; c++) if (colsFull & (1 << c)) outCols.push(c);
    return outRows.length + outCols.length;
  }

  place(shape, x, y, color) {
    const placed = [];
    for (const [cx, cy] of shape.cells) {
      const gx = x + cx;
      const gy = y + cy;
      this.rows[gy] |= 1 << gx;
      this.colors[gy * GRID + gx] = color;
      placed.push(gy * GRID + gx);
    }
    const rowsFull = [];
    const colsFull = [];
    let colMask = FULL_ROW;
    for (let r = 0; r < GRID; r++) {
      colMask &= this.rows[r];
      if (this.rows[r] === FULL_ROW) rowsFull.push(r);
    }
    for (let c = 0; c < GRID; c++) if (colMask & (1 << c)) colsFull.push(c);

    const cleared = [];
    if (rowsFull.length || colsFull.length) {
      const mark = new Uint8Array(GRID * GRID);
      for (const r of rowsFull) for (let c = 0; c < GRID; c++) mark[r * GRID + c] = 1;
      for (const c of colsFull) for (let r = 0; r < GRID; r++) mark[r * GRID + c] = 1;
      for (let i = 0; i < GRID * GRID; i++) {
        if (mark[i]) {
          cleared.push({ i, color: this.colors[i] });
          this.colors[i] = 0;
          this.rows[(i / GRID) | 0] &= ~(1 << i % GRID);
        }
      }
    }
    return {
      placed,
      rows: rowsFull,
      cols: colsFull,
      lines: rowsFull.length + colsFull.length,
      cleared,
      perfect: cleared.length > 0 && this.isEmpty(),
    };
  }

  // Bomba: 3x3 sahəni təmizlə
  blast(cx, cy, radius = 1) {
    const cleared = [];
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (x < 0 || y < 0 || x >= GRID || y >= GRID) continue;
        const i = y * GRID + x;
        if (this.colors[i]) {
          cleared.push({ i, color: this.colors[i] });
          this.colors[i] = 0;
          this.rows[y] &= ~(1 << x);
        }
      }
    }
    return cleared;
  }

  clearLines(rowList, colList) {
    const cleared = [];
    const mark = new Uint8Array(GRID * GRID);
    for (const r of rowList) for (let c = 0; c < GRID; c++) mark[r * GRID + c] = 1;
    for (const c of colList) for (let r = 0; r < GRID; r++) mark[r * GRID + c] = 1;
    for (let i = 0; i < GRID * GRID; i++) {
      if (mark[i] && this.colors[i]) {
        cleared.push({ i, color: this.colors[i] });
        this.colors[i] = 0;
        this.rows[(i / GRID) | 0] &= ~(1 << i % GRID);
      }
    }
    return cleared;
  }

  serialize() {
    return Array.from(this.colors).join('');
  }

  load(str) {
    this.reset();
    if (!str || str.length !== GRID * GRID) return;
    for (let i = 0; i < GRID * GRID; i++) {
      const v = str.charCodeAt(i) - 48;
      if (v > 0 && v < 10) {
        this.colors[i] = v;
        this.rows[(i / GRID) | 0] |= 1 << i % GRID;
      }
    }
  }

  snapshot() {
    return { rows: this.rows.slice(), colors: this.colors.slice() };
  }

  restore(s) {
    this.rows.set(s.rows);
    this.colors.set(s.colors);
  }
}
