// Canvas render mühərriki — əvvəlcədən hazırlanmış (keşlənmiş) spritlarla yüksək FPS
import { GRID } from './config.js';
import { Particles, P_BEAD, P_SPARK, P_SHARD, P_STAR, P_CONFETTI } from './particles.js';

export const GRAY = 8;
export const WHITE = 9;

// ─── Rəng köməkçiləri ───
const rgbCache = new Map();
function hexToRgb(hex) {
  let v = rgbCache.get(hex);
  if (v) return v;
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  rgbCache.set(hex, v);
  return v;
}
function mix(hex, target, t) {
  const [r, g, b] = hexToRgb(hex);
  const [r2, g2, b2] = target === 'w' ? [255, 255, 255] : target === 'k' ? [0, 0, 0] : hexToRgb(target);
  return `rgb(${Math.round(r + (r2 - r) * t)},${Math.round(g + (g2 - g) * t)},${Math.round(b + (b2 - b) * t)})`;
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function rr(ctx, x, y, w, h, r) {
  w = Math.max(0.01, w);
  h = Math.max(0.01, h);
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) => (t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};

// ─── Blok çəkmə üslubları ───
function drawGem(ctx, x, y, s, c) {
  const r = s * 0.17;
  // əsas gövdə
  let g = ctx.createLinearGradient(0, y, 0, y + s);
  g.addColorStop(0, mix(c, 'w', 0.28));
  g.addColorStop(0.5, c);
  g.addColorStop(1, mix(c, 'k', 0.3));
  rr(ctx, x, y, s, s, r);
  ctx.fillStyle = g;
  ctx.fill();
  // daxili faset
  const ins = s * 0.13;
  g = ctx.createLinearGradient(x, y + ins, x + s, y + s - ins);
  g.addColorStop(0, mix(c, 'w', 0.42));
  g.addColorStop(0.55, mix(c, 'w', 0.08));
  g.addColorStop(1, mix(c, 'k', 0.12));
  rr(ctx, x + ins, y + ins, s - ins * 2, s - ins * 2, r * 0.6);
  ctx.fillStyle = g;
  ctx.fill();
  // yuxarı parıltı
  ctx.save();
  rr(ctx, x, y, s, s, r);
  ctx.clip();
  g = ctx.createLinearGradient(0, y, 0, y + s * 0.5);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x + s * 0.42, y + s * 0.05, s * 0.62, s * 0.38, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // kənar xətti
  rr(ctx, x + 0.5, y + 0.5, s - 1, s - 1, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.stroke();
  // alt kölgə xətti
  ctx.save();
  rr(ctx, x, y, s, s, r);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x, y + s * 0.9, s, s * 0.1);
  ctx.restore();
  // parıltı nöqtəsi
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + s * 0.27, y + s * 0.25, s * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function drawBead(ctx, x, y, s, c) {
  const cx = x + s / 2;
  const cy = y + s / 2;
  const rad = s * 0.45;
  // kölgə
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + rad * 0.12, rad * 0.98, rad * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  // kürə
  const g = ctx.createRadialGradient(cx - rad * 0.35, cy - rad * 0.4, rad * 0.05, cx, cy, rad * 1.1);
  g.addColorStop(0, mix(c, 'w', 0.65));
  g.addColorStop(0.35, mix(c, 'w', 0.08));
  g.addColorStop(0.8, mix(c, 'k', 0.25));
  g.addColorStop(1, mix(c, 'k', 0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fill();
  // mərkəzi deşik (muncuq)
  const hr = rad * 0.2;
  const hg = ctx.createRadialGradient(cx, cy + hr * 0.2, hr * 0.1, cx, cy, hr * 1.3);
  hg.addColorStop(0, mix(c, 'k', 0.75));
  hg.addColorStop(0.7, mix(c, 'k', 0.45));
  hg.addColorStop(1, mix(c, 'w', 0.25));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(cx, cy, hr * 1.25, 0, Math.PI * 2);
  ctx.fill();
  // aşağı əks işıq
  ctx.strokeStyle = rgba('#ffffff', 0.22);
  ctx.lineWidth = s * 0.04;
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.8, 0.35, Math.PI - 0.35);
  ctx.stroke();
  // spekulyar parıltı
  ctx.save();
  ctx.translate(cx - rad * 0.38, cy - rad * 0.42);
  ctx.rotate(-0.6);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rad * 0.26, rad * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNeon(ctx, x, y, s, c) {
  const r = s * 0.2;
  const ins = s * 0.1;
  ctx.save();
  ctx.shadowColor = c;
  ctx.shadowBlur = s * 0.35;
  rr(ctx, x + ins, y + ins, s - ins * 2, s - ins * 2, r);
  ctx.fillStyle = rgba(c, 0.22);
  ctx.fill();
  ctx.lineWidth = s * 0.085;
  ctx.strokeStyle = c;
  ctx.stroke();
  ctx.restore();
  rr(ctx, x + ins, y + ins, s - ins * 2, s - ins * 2, r);
  ctx.lineWidth = s * 0.03;
  ctx.strokeStyle = mix(c, 'w', 0.75);
  ctx.stroke();
  const g = ctx.createRadialGradient(x + s / 2, y + s / 2, 0, x + s / 2, y + s / 2, s * 0.4);
  g.addColorStop(0, rgba(c, 0.45));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, s, s);
}

function drawCandy(ctx, x, y, s, c) {
  const r = s * 0.28;
  const ins = s * 0.03;
  let g = ctx.createLinearGradient(0, y, 0, y + s);
  g.addColorStop(0, mix(c, 'w', 0.25));
  g.addColorStop(1, mix(c, 'k', 0.08));
  rr(ctx, x + ins, y + ins, s - ins * 2, s - ins * 2, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, x + ins, y + ins, s - ins * 2, s - ins * 2, r);
  ctx.clip();
  ctx.fillStyle = mix(c, 'k', 0.18);
  ctx.fillRect(x, y + s * 0.8, s, s * 0.2);
  ctx.restore();
  // parlaq zolaq
  g = ctx.createLinearGradient(0, y + s * 0.1, 0, y + s * 0.45);
  g.addColorStop(0, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0.1)');
  rr(ctx, x + s * 0.16, y + s * 0.1, s * 0.68, s * 0.3, s * 0.15);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(x + s * 0.74, y + s * 0.62, s * 0.05, 0, Math.PI * 2);
  ctx.fill();
}

// Şüşə: şəffaf, buzlu blok — parlaq kənar, diaqonal əks işıq
function drawGlass(ctx, x, y, s, c) {
  const r = s * 0.2;
  const ins = s * 0.04;
  const w = s - ins * 2;
  let g = ctx.createLinearGradient(x, y, x + s * 0.4, y + s);
  g.addColorStop(0, rgba(c, 0.85));
  g.addColorStop(0.5, rgba(c, 0.5));
  g.addColorStop(1, rgba(c, 0.7));
  rr(ctx, x + ins, y + ins, w, w, r);
  ctx.fillStyle = g;
  ctx.fill();
  // daxili işıq
  g = ctx.createRadialGradient(x + s * 0.3, y + s * 0.25, s * 0.02, x + s * 0.4, y + s * 0.4, s * 0.75);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fill();
  // diaqonal əks işıq zolağı
  ctx.save();
  rr(ctx, x + ins, y + ins, w, w, r);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.beginPath();
  ctx.moveTo(x + s * 0.12, y + s);
  ctx.lineTo(x + s * 0.42, y + s);
  ctx.lineTo(x + s, y + s * 0.42);
  ctx.lineTo(x + s, y + s * 0.12);
  ctx.closePath();
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(x, y + s * 0.86, s, s * 0.14);
  ctx.restore();
  // parlaq kənar
  rr(ctx, x + ins + 0.75, y + ins + 0.75, w - 1.5, w - 1.5, r);
  ctx.lineWidth = Math.max(1.2, s * 0.06);
  ctx.strokeStyle = mix(c, 'w', 0.7);
  ctx.stroke();
  rr(ctx, x + ins + s * 0.1, y + ins + s * 0.1, w - s * 0.2, w - s * 0.2, r * 0.6);
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(x + s * 0.26, y + s * 0.24, s * 0.05, 0, Math.PI * 2);
  ctx.fill();
}

// Piksel (8-bit): kəskin kənarlar, pilləli işıq və kölgə
function drawPixel(ctx, x, y, s, c) {
  const p = Math.max(1, s / 8);
  const X = x + p * 0.25;
  const Y = y + p * 0.25;
  const S = s - p * 0.5;
  ctx.fillStyle = mix(c, 'k', 0.45);
  ctx.fillRect(X, Y, S, S);
  ctx.fillStyle = c;
  ctx.fillRect(X + p * 0.6, Y + p * 0.6, S - p * 1.2, S - p * 1.2);
  // yuxarı/sol işıq
  ctx.fillStyle = mix(c, 'w', 0.5);
  ctx.fillRect(X + p * 0.6, Y + p * 0.6, S - p * 1.2, p);
  ctx.fillRect(X + p * 0.6, Y + p * 0.6, p, S - p * 1.2);
  // aşağı/sağ kölgə
  ctx.fillStyle = mix(c, 'k', 0.25);
  ctx.fillRect(X + p * 0.6, Y + S - p * 1.6, S - p * 1.2, p);
  ctx.fillRect(X + S - p * 1.6, Y + p * 0.6, p, S - p * 1.2);
  // parıltı pikselləri
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(X + p * 1.6, Y + p * 1.6, p, p);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(X + p * 2.6, Y + p * 1.6, p, p);
  ctx.fillRect(X + p * 1.6, Y + p * 2.6, p, p);
}

const STYLE_FN = { gem: drawGem, bead: drawBead, neon: drawNeon, candy: drawCandy, glass: drawGlass, pixel: drawPixel };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true, desynchronized: false });
    this.dpr = 1;
    this.W = 0;
    this.H = 0;
    this.cache = new Map();
    this.theme = null;
    this.L = null;
    this.particles = new Particles(900);
    this.quality = 1;
    this.reducedMotion = false;
    this._spriteFn = (type, ci) => this.particleSprite(type, ci);
  }

  setTheme(theme) {
    this.theme = theme;
    this.cache.clear();
    this.boardImg = null;
  }

  colorOf(ci) {
    if (ci === GRAY) return this.theme.dark ? '#555a6e' : '#a9a3b8';
    if (ci === WHITE) return '#ffffff';
    return this.theme.colors[(ci - 1) % this.theme.colors.length];
  }

  resize(W, H, top, bottom) {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.quality < 1 ? 1.5 : 2);
    this.W = W;
    this.H = H;
    this.canvas.width = Math.round(W * this.dpr);
    this.canvas.height = Math.round(H * this.dpr);
    this.canvas.style.width = W + 'px';
    this.canvas.style.height = H + 'px';

    const sidePad = W < 400 ? 10 : 18;
    const availTop = top + 4;
    const availBottom = bottom - 4;
    const availH = Math.max(200, availBottom - availTop);
    const landscape = W > H * 1.15 && W > 600;
    let L;
    if (landscape) {
      // Üfüqi ekran: taxta solda, səbət sağda (şaquli)
      let B = Math.min(availH * 0.92, (W - sidePad * 3) / 1.5, 640);
      const cell = Math.floor(B / GRID);
      B = cell * GRID;
      const gap = Math.max(16, B * 0.06);
      const trayW = B * 0.42;
      const trayH = B;
      const boardX = Math.round((W - (B + gap + trayW)) / 2);
      const boardY = Math.round(availTop + Math.max(0, availH - B) / 2);
      const trayX = boardX + B + gap;
      const trayY = boardY;
      const slotH = trayH / 3;
      const trayCell = Math.min(cell * 0.6, (slotH - 12) / 5, (trayW - 12) / 5);
      const slots = [0, 1, 2].map((i) => ({ cx: trayX + trayW / 2, cy: trayY + slotH * (i + 0.5), x: trayX, y: trayY + slotH * i, w: trayW, h: slotH }));
      L = { W, H, B, cell, boardX, boardY, trayX, trayY, trayW, trayH, slotW: trayW, trayCell, slots, landscape };
    } else {
      const trayRatio = 0.4;
      const gapRatio = 0.05;
      let B = Math.min(W - sidePad * 2, availH / (1 + gapRatio + trayRatio), 620);
      const cell = Math.floor(B / GRID);
      B = cell * GRID;
      const trayH = B * trayRatio;
      const gap = B * gapRatio;
      const total = B + gap + trayH;
      const boardX = Math.round((W - B) / 2);
      const boardY = Math.round(availTop + Math.max(0, availH - total) * 0.42);
      const trayY = boardY + B + gap;
      const trayW = Math.min(W - 6, B * 1.12);
      const trayX = (W - trayW) / 2;
      const slotW = trayW / 3;
      const trayCell = Math.min(cell * 0.56, (slotW - 10) / 5, trayH / 5.3);
      const slots = [0, 1, 2].map((i) => ({ cx: trayX + slotW * (i + 0.5), cy: trayY + trayH / 2, x: trayX + slotW * i, y: trayY, w: slotW, h: trayH }));
      L = { W, H, B, cell, boardX, boardY, trayX, trayY, trayW, trayH, slotW, trayCell, slots, landscape: false };
    }
    L.pad = Math.max(6, Math.round(L.cell * 0.14));
    this.L = L;
    this.cache.clear();
    this.boardImg = null;
  }

  // ─── Sprit keşləri ───
  stylePad(s) {
    return this.theme.style === 'neon' ? Math.ceil(s * 0.3) : Math.ceil(s * 0.04);
  }

  // İxtiyari ölçünü iki keşlənmiş ölçüdən birinə uyğunlaşdır (yeni sprit yaratmır)
  baseSize(s) {
    const L = this.L;
    if (!L) return s;
    return s > (L.cell + L.trayCell) / 2 ? L.cell : L.trayCell;
  }

  block(ci, s) {
    const key = 'b' + ci + '_' + Math.round(s * 4);
    let sp = this.cache.get(key);
    if (sp) return sp;
    const pad = this.stylePad(s);
    const d = this.dpr;
    const c = makeCanvas((s + pad * 2) * d, (s + pad * 2) * d);
    const ctx = c.getContext('2d');
    ctx.scale(d, d);
    let style = this.theme.style;
    if (ci === WHITE) style = style === 'bead' ? 'bead' : 'gem';
    STYLE_FN[style](ctx, pad, pad, s, this.colorOf(ci));
    sp = { img: c, pad };
    this.cache.set(key, sp);
    return sp;
  }

  // Bütöv bir ağ maska (təmizləmə zamanı işıq üçün)
  flash(s) {
    s = this.baseSize(s);
    const key = 'f_' + Math.round(s * 4);
    let sp = this.cache.get(key);
    if (sp) return sp;
    const d = this.dpr;
    const c = makeCanvas(s * d, s * d);
    const ctx = c.getContext('2d');
    ctx.scale(d, d);
    if (this.theme.style === 'bead') {
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, s * 0.45, 0, Math.PI * 2);
    } else rr(ctx, 0, 0, s, s, s * 0.18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    sp = { img: c, pad: 0 };
    this.cache.set(key, sp);
    return sp;
  }

  glow(ci) {
    const key = 'g' + ci;
    let c = this.cache.get(key);
    if (c) return c;
    const S = 96;
    c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    const col = this.colorOf(ci);
    g.addColorStop(0, rgba(col, 0.9));
    g.addColorStop(0.35, rgba(col, 0.35));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    this.cache.set(key, c);
    return c;
  }

  particleSprite(type, ci) {
    const key = 'p' + type + '_' + ci;
    let c = this.cache.get(key);
    if (c) return c;
    const S = Math.ceil(40 * this.dpr);
    c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const col = this.colorOf(ci);
    const h = S / 2;
    if (type === P_BEAD) {
      const g = ctx.createRadialGradient(h * 0.7, h * 0.65, S * 0.02, h, h, h);
      g.addColorStop(0, mix(col, 'w', 0.85));
      g.addColorStop(0.3, mix(col, 'w', 0.2));
      g.addColorStop(0.85, mix(col, 'k', 0.3));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(h, h, h * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(h * 0.68, h * 0.6, h * 0.22, h * 0.13, -0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === P_SPARK) {
      const g = ctx.createRadialGradient(h, h, 0, h, h, h);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      const [r, gg, b] = hexToRgb(col);
      g.addColorStop(0.18, `rgba(${(r + 255) >> 1},${(gg + 255) >> 1},${(b + 255) >> 1},0.92)`);
      g.addColorStop(0.45, rgba(col, 0.35));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    } else if (type === P_STAR) {
      ctx.translate(h, h);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, rgba(col, 0.8));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? h : h * 0.16;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else if (type === P_SHARD) {
      const s = S * 0.8;
      const style = this.theme.style;
      ctx.scale(1, 1);
      STYLE_FN[style === 'bead' ? 'gem' : style](ctx, (S - s) / 2, (S - s) / 2, s, col);
    } else if (type === P_CONFETTI) {
      ctx.fillStyle = col;
      rr(ctx, S * 0.2, S * 0.32, S * 0.6, S * 0.36, S * 0.06);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(S * 0.22, S * 0.34, S * 0.56, S * 0.08);
    }
    this.cache.set(key, c);
    return c;
  }

  beam(ci) {
    const key = 'beam' + ci;
    let c = this.cache.get(key);
    if (c) return c;
    c = makeCanvas(8, 64);
    const ctx = c.getContext('2d');
    const col = this.colorOf(ci);
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.3, rgba(col, 0.55));
    g.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.7, rgba(col, 0.55));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 64);
    this.cache.set(key, c);
    return c;
  }

  boardImage() {
    if (this.boardImg) return this.boardImg;
    const { B, cell, pad } = this.L;
    const th = this.theme;
    const d = this.dpr;
    const m = 24; // kölgə üçün kənar
    const size = B + pad * 2 + m * 2;
    const c = makeCanvas(size * d, size * d);
    const ctx = c.getContext('2d');
    ctx.scale(d, d);
    const x0 = m;
    const y0 = m;
    const R = Math.max(10, cell * 0.32);
    // kölgə
    ctx.save();
    ctx.shadowColor = th.dark ? 'rgba(0,0,0,0.55)' : 'rgba(90,40,140,0.25)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    rr(ctx, x0, y0, B + pad * 2, B + pad * 2, R);
    ctx.fillStyle = th.board.panel;
    ctx.fill();
    ctx.restore();
    rr(ctx, x0, y0, B + pad * 2, B + pad * 2, R);
    ctx.fillStyle = th.board.panel;
    ctx.fill();
    // yuxarıdan yumşaq işıq
    const g = ctx.createLinearGradient(0, y0, 0, y0 + B);
    g.addColorStop(0, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = th.board.border;
    ctx.stroke();
    // yuvalar
    const ins = Math.max(1.5, cell * 0.06);
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const cx = x0 + pad + x * cell;
        const cy = y0 + pad + y * cell;
        // Xana: aydın görünən dolğu + nazik kənar xətti + daxili kölgə/işıq
        rr(ctx, cx + ins, cy + ins, cell - ins * 2, cell - ins * 2, cell * 0.16);
        ctx.fillStyle = th.board.cell || th.board.socket;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = th.dark ? 'rgba(0,0,0,0.22)' : 'rgba(80,40,120,0.07)';
        ctx.fillRect(cx, cy, cell, cell * 0.2);
        ctx.fillStyle = th.board.socketHi;
        ctx.fillRect(cx, cy + cell * 0.82, cell, cell * 0.18);
        ctx.restore();
        if (th.board.line) {
          rr(ctx, cx + ins + 0.5, cy + ins + 0.5, cell - ins * 2 - 1, cell - ins * 2 - 1, cell * 0.16);
          ctx.lineWidth = 1;
          ctx.strokeStyle = th.board.line;
          ctx.stroke();
        }
      }
    }
    this.boardImg = { img: c, x: -pad - m, y: -pad - m, size };
    return this.boardImg;
  }

  // Mətn spritı (bir dəfə yaradılır, sonra ucuz drawImage)
  makeText(text, size, colorTop, colorBottom, stroke = 'rgba(20,6,50,0.85)') {
    const font = `900 ${size}px Nunito, "Nunito Variable", system-ui, sans-serif`;
    const d = this.dpr;
    if (!this._meas) this._meas = makeCanvas(4, 4).getContext('2d');
    const meas = this._meas;
    meas.font = font;
    const w = Math.ceil(meas.measureText(text).width + size * 0.8);
    const h = Math.ceil(size * 1.7);
    const c = makeCanvas(w * d, h * d);
    const ctx = c.getContext('2d');
    ctx.scale(d, d);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const cx = w / 2;
    const cy = h / 2 + size * 0.04;
    ctx.save();
    ctx.shadowColor = colorBottom;
    ctx.shadowBlur = size * 0.45;
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, cx, cy);
    ctx.restore();
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, cx, cy);
    const g = ctx.createLinearGradient(0, cy - size / 2, 0, cy + size / 2);
    g.addColorStop(0, colorTop);
    g.addColorStop(1, colorBottom);
    ctx.fillStyle = g;
    ctx.fillText(text, cx, cy);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, cy - size * 0.05);
    ctx.clip();
    ctx.fillText(text, cx, cy);
    ctx.restore();
    return { img: c, w, h };
  }

  // ─── Köməkçi çəkmə ───
  drawBlock(ci, x, y, s, scale = 1, alpha = 1) {
    const base = this.baseSize(s);
    const sp = this.block(ci, base);
    const ctx = this.ctx;
    const ss = s * scale;
    if (ss < 0.5) return;
    const pad = (sp.pad * ss) / base;
    const ox = x + (s - ss) / 2 - pad;
    const oy = y + (s - ss) / 2 - pad;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    ctx.drawImage(sp.img, ox, oy, ss + pad * 2, ss + pad * 2);
    if (alpha !== 1) ctx.globalAlpha = 1;
  }

  drawPiece(shape, ci, x, y, s, scale = 1, alpha = 1) {
    // x,y = fiqurun sol-yuxarı küncü; s = xana ölçüsü
    for (const [cx, cy] of shape.cells) {
      this.drawBlock(ci, x + cx * s, y + cy * s, s, scale, alpha);
    }
  }

  cellToXY(i) {
    const { boardX, boardY, cell } = this.L;
    return [boardX + (i % GRID) * cell, boardY + ((i / GRID) | 0) * cell];
  }

  // ─── Əsas kadr ───
  draw(g, now) {
    const ctx = this.ctx;
    const L = this.L;
    if (!L || !this.theme) return;
    const { boardX, boardY, cell, B } = L;
    const fx = g.fx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, L.W, L.H);

    // Ekran silkələnməsi
    if (fx.shakeUntil > now && !this.reducedMotion) {
      const k = (fx.shakeUntil - now) / fx.shakeDur;
      const m = fx.shakeMag * k * k;
      ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    }

    // Taxta
    const bi = this.boardImage();
    ctx.drawImage(bi.img, boardX + bi.x, boardY + bi.y, bi.size, bi.size);

    // Seriya parıltısı (taxta kənarında)
    if (g.combo >= 2 && g.state === 'play') {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.004);
      const a = Math.min(0.9, 0.25 + g.combo * 0.07) * (0.6 + 0.4 * pulse);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.strokeStyle = this.theme.accent;
      ctx.lineWidth = 2.5;
      rr(ctx, boardX - L.pad + 1, boardY - L.pad + 1, B + L.pad * 2 - 2, B + L.pad * 2 - 2, Math.max(10, cell * 0.32));
      ctx.stroke();
      ctx.restore();
    }

    const pv = g.preview;
    const hlColor = pv && pv.valid && pv.lines > 0 ? pv.color : 0;
    const hlRows = pv ? pv.rows : null;
    const hlCols = pv ? pv.cols : null;
    const overT = g.overStart ? (now - g.overStart) / 1000 : -1;

    // Bloklar
    const colors = g.board.colors;
    for (let i = 0; i < 64; i++) {
      let ci = colors[i];
      if (!ci) continue;
      const x = i % GRID;
      const y = (i / GRID) | 0;
      const px = boardX + x * cell;
      const py = boardY + y * cell;
      let scale = 1;
      const pt = fx.pop[i];
      if (pt > 0) {
        const p = (now - pt) / 260;
        if (p >= 1) fx.pop[i] = 0;
        else if (p >= 0) scale = 1 + 0.16 * Math.sin(p * Math.PI) * (1 - p);
      }
      let hl = false;
      if (hlColor && (hlRows.includes(y) || hlCols.includes(x))) {
        ci = hlColor;
        hl = true;
      }
      if (overT >= 0 && overT > (x + y) * 0.035) ci = GRAY;
      this.drawBlock(ci, px, py, cell, scale);
      if (hl) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.18 + 0.14 * Math.sin(now * 0.012);
        const f = this.flash(cell);
        ctx.drawImage(f.img, px, py, cell, cell);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // Ghost (yerləşdirmə önizləməsi)
    if (pv && pv.valid && g.drag) {
      const gx = boardX + pv.x * cell;
      const gy = boardY + pv.y * cell;
      const ci = pv.lines > 0 ? pv.color : pv.color;
      this.drawPiece(pv.shape, ci, gx, gy, cell, 1, pv.lines > 0 ? 0.85 : 0.42);
      if (pv.lines > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.2 + 0.14 * Math.sin(now * 0.012);
        const f = this.flash(cell);
        for (const [cx, cy] of pv.shape.cells) ctx.drawImage(f.img, gx + cx * cell, gy + cy * cell, cell, cell);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // Təmizlənən hüceyrələr
    this.drawClearing(fx, now, cell);

    // Şüalar və dalğalar
    this.drawBeams(fx, now);
    this.drawRings(fx, now);

    // Bomba hədəfi
    if (g.bombMode && g.bombTarget) this.drawBombTarget(g.bombTarget, now);

    // Səbət (tray)
    this.drawTray(g, now);

    // Hissəciklər
    this.particles.draw(ctx, this._spriteFn, this.quality);

    // Sürüklənən fiqur
    if (g.drag) this.drawDrag(g, now);

    // Uçan yazılar
    this.drawTexts(fx, now);
  }

  drawClearing(fx, now, cell) {
    const ctx = this.ctx;
    const list = fx.clearing;
    for (let k = 0; k < list.length; k++) {
      const c = list[k];
      const p = (now - c.t0) / c.dur;
      if (p >= 1) continue;
      const [x, y] = this.cellToXY(c.i);
      if (p < 0) {
        // partlamadan əvvəl: rəngini dəyiş və işıqlan
        const pre = Math.max(0, 1 + p * (c.dur / 140));
        this.drawBlock(c.color, x, y, cell);
        if (pre > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = pre * 0.55;
          const f = this.flash(cell);
          ctx.drawImage(f.img, x, y, cell, cell);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
        continue;
      }
      const e = ease.outCubic(p);
      const scale = 1 + 0.22 * Math.sin(Math.min(1, p * 2.2) * Math.PI) - 0.85 * e * e;
      const a = 1 - e;
      if (scale > 0.02) {
        this.drawBlock(c.color, x, y, cell, scale, a);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.9;
        const f = this.flash(cell);
        const ss = cell * scale;
        ctx.drawImage(f.img, x + (cell - ss) / 2, y + (cell - ss) / 2, ss, ss);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }

  drawBeams(fx, now) {
    const ctx = this.ctx;
    const { boardX, boardY, cell, B } = this.L;
    if (!fx.beams.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const b of fx.beams) {
      const p = (now - b.t0) / b.dur;
      if (p < 0 || p >= 1) continue;
      const img = this.beam(b.color);
      const thick = cell * (1.1 + p * 1.4);
      const a = (1 - p) * (1 - p);
      const ext = cell * 0.6 * (1 - p);
      ctx.globalAlpha = a;
      if (b.kind === 'row') {
        const cy = boardY + (b.idx + 0.5) * cell;
        ctx.drawImage(img, boardX - ext, cy - thick / 2, B + ext * 2, thick);
      } else {
        const cx = boardX + (b.idx + 0.5) * cell;
        ctx.save();
        ctx.translate(cx, boardY + B / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, -B / 2 - ext, -thick / 2, B + ext * 2, thick);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  drawRings(fx, now) {
    const ctx = this.ctx;
    if (!fx.rings.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const r of fx.rings) {
      const p = (now - r.t0) / r.dur;
      if (p < 0 || p >= 1) continue;
      const e = ease.outCubic(p);
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = this.colorOf(r.color);
      ctx.lineWidth = Math.max(1, r.w * (1 - p));
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * e, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  drawBombTarget(t, now) {
    const ctx = this.ctx;
    const { boardX, boardY, cell } = this.L;
    const x0 = Math.max(0, t.x - 1);
    const y0 = Math.max(0, t.y - 1);
    const x1 = Math.min(GRID - 1, t.x + 1);
    const y1 = Math.min(GRID - 1, t.y + 1);
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.014);
    ctx.save();
    rr(ctx, boardX + x0 * cell + 2, boardY + y0 * cell + 2, (x1 - x0 + 1) * cell - 4, (y1 - y0 + 1) * cell - 4, cell * 0.25);
    ctx.fillStyle = `rgba(255,70,90,${0.18 + pulse * 0.16})`;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.setLineDash([cell * 0.22, cell * 0.14]);
    ctx.lineDashOffset = -now * 0.03;
    ctx.strokeStyle = `rgba(255,220,220,${0.7 + pulse * 0.3})`;
    ctx.stroke();
    ctx.restore();
  }

  trayPieceRect(slot, shape, s) {
    const sl = this.L.slots[slot];
    return { x: sl.cx - (shape.w * s) / 2, y: sl.cy - (shape.h * s) / 2 };
  }

  drawTray(g, now) {
    const { trayCell } = this.L;
    for (let i = 0; i < 3; i++) {
      const p = g.tray[i];
      if (!p || p.used) continue;
      if (g.drag && g.drag.slot === i) continue;
      let scale = 1;
      const ap = g.fx.trayAppear[i];
      if (ap > 0) {
        const t = (now - ap) / 380;
        if (t < 0) continue;
        if (t >= 1) g.fx.trayAppear[i] = 0;
        else scale = ease.outBack(t);
      }
      // Geri qayıtma animasiyası
      const rt = g.fx.trayReturn[i];
      if (rt) {
        const t = (now - rt.t0) / rt.dur;
        if (t >= 1) {
          g.fx.trayReturn[i] = null;
        } else {
          const e = ease.outCubic(t);
          const s = rt.s0 + (trayCell - rt.s0) * e;
          const tr = this.trayPieceRect(i, p.shape, trayCell);
          const x = rt.x0 + (tr.x - rt.x0) * e;
          const y = rt.y0 + (tr.y - rt.y0) * e;
          this.drawPiece(p.shape, p.color, x, y, s);
          continue;
        }
      }
      const alpha = p.fits === false || g.bombMode ? 0.35 : 1;
      const s = trayCell * scale;
      const r = this.trayPieceRect(i, p.shape, trayCell);
      const cx = r.x + (p.shape.w * trayCell) / 2;
      const cy = r.y + (p.shape.h * trayCell) / 2;
      this.drawPiece(p.shape, p.fits === false ? GRAY : p.color, cx - (p.shape.w * s) / 2, cy - (p.shape.h * s) / 2, s, 1, alpha);
    }
  }

  drawDrag(g, now) {
    const d = g.drag;
    const p = g.tray[d.slot];
    if (!p) return;
    const { cell, trayCell } = this.L;
    const t = Math.min(1, (now - d.t0) / 110);
    const s = trayCell + (cell * d.scaleTarget - trayCell) * ease.outCubic(t);
    const ctx = this.ctx;
    const w = p.shape.w * s;
    const h = p.shape.h * s;
    const x = d.x - w / 2;
    const y = d.y - h / 2;
    // kölgə
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#000';
    for (const [cx, cy] of p.shape.cells) {
      rr(ctx, x + cx * s + s * 0.1, y + cy * s + s * 0.22, s * 0.9, s * 0.9, s * 0.18);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.drawPiece(p.shape, p.color, x, y, s);
  }

  drawTexts(fx, now) {
    const ctx = this.ctx;
    for (const tx of fx.texts) {
      const p = (now - tx.t0) / tx.dur;
      if (p < 0 || p >= 1) continue;
      const pin = Math.min(1, p / 0.18);
      let sc = ease.outBack(pin) * tx.scale;
      let a = 1;
      let dy = 0;
      if (p > 0.6) {
        const q = (p - 0.6) / 0.4;
        a = 1 - q;
        dy = -q * tx.rise;
        sc *= 1 + q * 0.08;
      } else {
        dy = -p * tx.rise * 0.25;
      }
      const w = tx.sp.w * sc;
      const h = tx.sp.h * sc;
      ctx.globalAlpha = a;
      ctx.drawImage(tx.sp.img, tx.x - w / 2, tx.y + dy - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }
}

// Tema seçimi üçün kiçik önizləmə
export function drawThemePreview(canvas, theme) {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || 140;
  const H = canvas.clientHeight || 90;
  canvas.width = Math.round(W * d);
  canvas.height = Math.round(H * d);
  const ctx = canvas.getContext('2d');
  ctx.scale(d, d);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, theme.bg[0]);
  g.addColorStop(0.55, theme.bg[1]);
  g.addColorStop(1, theme.bg[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const s = Math.floor(Math.min(W / 6.2, H / 3.6));
  const ox = (W - s * 5) / 2;
  const oy = (H - s * 3) / 2;
  rr(ctx, ox - 4, oy - 4, s * 5 + 8, s * 3 + 8, s * 0.3);
  ctx.fillStyle = theme.board.panel;
  ctx.fill();
  const pattern = ['11.33', '.1233', '45556'];
  const map = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 6 };
  const fn = STYLE_FN[theme.style];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 5; x++) {
      const ch = pattern[y][x];
      if (ch === '.') {
        rr(ctx, ox + x * s + 2, oy + y * s + 2, s - 4, s - 4, s * 0.16);
        ctx.fillStyle = theme.board.socket;
        ctx.fill();
        continue;
      }
      fn(ctx, ox + x * s, oy + y * s, s, theme.colors[map[ch]]);
    }
  }
}
