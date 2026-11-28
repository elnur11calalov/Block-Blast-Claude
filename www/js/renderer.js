// Canvas render mühərriki — əvvəlcədən hazırlanmış (keşlənmiş) spritlarla yüksək FPS
import { GRID } from './config.js';
import { Particles, P_BEAD, P_SPARK, P_SHARD, P_STAR, P_CONFETTI, P_HEART, P_FLAME, P_BUBBLE, P_PETAL, P_PIXEL } from './particles.js';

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
// İki rəngin qarışığı, şəffaflıqla
function mixA(hex, target, t, a) {
  const [r, g, b] = hexToRgb(hex);
  const [r2, g2, b2] = hexToRgb(target);
  return `rgba(${Math.round(r + (r2 - r) * t)},${Math.round(g + (g2 - g) * t)},${Math.round(b + (b2 - b) * t)},${a})`;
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

// ─── Hər temanın öz bloku (eyni görünən tema olmasın) ───
// Ümumi köməkçi: blokun daxili sahəsi (kənardan azca içəri)
const inner = (x, y, s, k = 0.035) => {
  const ins = s * k;
  return [x + ins, y + ins, s - ins * 2];
};

// Okean: su damcısı — şəffaf dərinlik, sınma işığı, dalğa əks-işığı
function drawDrop(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s, 0.04);
  const r = w * 0.4;
  let g = ctx.createRadialGradient(X + w * 0.35, Y + w * 0.3, w * 0.04, X + w * 0.5, Y + w * 0.55, w * 0.78);
  g.addColorStop(0, mix(c, 'w', 0.6));
  g.addColorStop(0.45, mix(c, 'w', 0.05));
  g.addColorStop(1, mix(c, 'k', 0.4));
  rr(ctx, X, Y, w, w, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, X, Y, w, w, r);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  ctx.arc(X + w * 0.5, Y + w * 0.5, w * 0.36, 0.12 * Math.PI, 0.62 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.moveTo(X + w * 0.14, Y + w * 0.6);
  ctx.bezierCurveTo(X + w * 0.36, Y + w * 0.47, X + w * 0.56, Y + w * 0.72, X + w * 0.86, Y + w * 0.58);
  ctx.stroke();
  ctx.restore();
  rr(ctx, X + 0.5, Y + 0.5, w - 1, w - 1, r);
  ctx.strokeStyle = mix(c, 'w', 0.55);
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.stroke();
  ctx.save();
  ctx.translate(X + w * 0.32, Y + w * 0.27);
  ctx.rotate(-0.7);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.17, w * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(X + w * 0.58, Y + w * 0.2, s * 0.03, 0, Math.PI * 2);
  ctx.fill();
}

// Gün batımı: retro günəş — yuxarı parlaq, aşağıda genişlənən zolaqlar
function drawStripe(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s);
  const r = w * 0.17;
  let g = ctx.createLinearGradient(0, Y, 0, Y + w);
  g.addColorStop(0, mix(c, '#fff2a8', 0.55));
  g.addColorStop(0.55, c);
  g.addColorStop(1, mix(c, 'k', 0.3));
  rr(ctx, X, Y, w, w, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, X, Y, w, w, r);
  ctx.clip();
  ctx.fillStyle = mixA(c, '#1a0626', 0.65, 0.6);
  const ys = [0.55, 0.67, 0.78, 0.885];
  const hs = [0.035, 0.05, 0.065, 0.08];
  ys.forEach((t, i) => ctx.fillRect(X, Y + w * t, w, w * hs[i]));
  g = ctx.createLinearGradient(0, Y, 0, Y + w * 0.42);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(X, Y, w, w * 0.42);
  ctx.restore();
  rr(ctx, X + 0.5, Y + 0.5, w - 1, w - 1, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.stroke();
}

// Kral: qızıl çərçivədə kəsilmiş qiymətli daş (fasetlər + ulduz parıltısı)
function drawJewel(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s, 0.02);
  let g = ctx.createLinearGradient(X, Y, X + w, Y + w);
  g.addColorStop(0, '#fff3b8');
  g.addColorStop(0.35, '#e0ad36');
  g.addColorStop(0.7, '#8f5f0c');
  g.addColorStop(1, '#f1cd68');
  rr(ctx, X, Y, w, w, w * 0.14);
  ctx.fillStyle = g;
  ctx.fill();
  const b = w * 0.13;
  const ix = X + b;
  const iy = Y + b;
  const iw = w - b * 2;
  const t = iw * 0.27;
  const P = [[ix, iy], [ix + iw, iy], [ix + iw, iy + iw], [ix, iy + iw]];
  const T = [[ix + t, iy + t], [ix + iw - t, iy + t], [ix + iw - t, iy + iw - t], [ix + t, iy + iw - t]];
  const shades = [mix(c, 'w', 0.45), mix(c, 'k', 0.12), mix(c, 'k', 0.45), mix(c, 'w', 0.15)];
  for (let k = 0; k < 4; k++) {
    const a = P[k];
    const b2 = P[(k + 1) % 4];
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b2[0], b2[1]);
    ctx.lineTo(T[(k + 1) % 4][0], T[(k + 1) % 4][1]);
    ctx.lineTo(T[k][0], T[k][1]);
    ctx.closePath();
    ctx.fillStyle = shades[k];
    ctx.fill();
  }
  g = ctx.createLinearGradient(T[0][0], T[0][1], T[2][0], T[2][1]);
  g.addColorStop(0, mix(c, 'w', 0.35));
  g.addColorStop(1, c);
  ctx.beginPath();
  T.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(0.8, s * 0.015);
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(P[k][0], P[k][1]);
    ctx.lineTo(T[k][0], T[k][1]);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,40,0,0.6)';
  ctx.lineWidth = Math.max(1, s * 0.022);
  ctx.strokeRect(ix, iy, iw, iw);
  const sx = T[0][0] + iw * 0.05;
  const sy = T[0][1] + iw * 0.05;
  const sr = s * 0.12;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(sx, sy - sr);
  ctx.quadraticCurveTo(sx, sy, sx + sr, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy + sr);
  ctx.quadraticCurveTo(sx, sy, sx - sr, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy - sr);
  ctx.fill();
}

// Meşə: yumşaq daş üzərində qabarıq yarpaq naxışı (damarlarla)
function drawLeaf(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s);
  const r = w * 0.3;
  let g = ctx.createLinearGradient(0, Y, 0, Y + w);
  g.addColorStop(0, mix(c, 'w', 0.18));
  g.addColorStop(1, mix(c, 'k', 0.32));
  rr(ctx, X, Y, w, w, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.translate(X + w / 2, Y + w / 2);
  ctx.rotate(-Math.PI / 4);
  const L = w * 0.37;
  const H = w * 0.2;
  ctx.beginPath();
  ctx.moveTo(-L, 0);
  ctx.quadraticCurveTo(0, -H * 1.6, L, 0);
  ctx.quadraticCurveTo(0, H * 1.6, -L, 0);
  ctx.fillStyle = mix(c, 'w', 0.32);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-L, 0);
  ctx.quadraticCurveTo(0, H * 1.6, L, 0);
  ctx.fillStyle = mix(c, 'w', 0.12);
  ctx.fill();
  ctx.strokeStyle = mix(c, 'k', 0.3);
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.8, s * 0.026);
  ctx.beginPath();
  ctx.moveTo(-L * 0.9, 0);
  ctx.lineTo(L * 0.82, 0);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.6, s * 0.017);
  for (const k of [-0.45, -0.05, 0.35]) {
    ctx.beginPath();
    ctx.moveTo(k * L, 0);
    ctx.lineTo(k * L + L * 0.24, -H * 0.75);
    ctx.moveTo(k * L, 0);
    ctx.lineTo(k * L + L * 0.24, H * 0.75);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  rr(ctx, X, Y, w, w, r);
  ctx.clip();
  g = ctx.createLinearGradient(0, Y, 0, Y + w * 0.4);
  g.addColorStop(0, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(X, Y, w, w * 0.4);
  ctx.restore();
  rr(ctx, X + 0.5, Y + 0.5, w - 1, w - 1, r);
  ctx.strokeStyle = mix(c, 'k', 0.4);
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.stroke();
}

// Lava: tünd vulkan daşı lövhələri, aralarındakı çatlardan rəngli işıq
const MAGMA_PLATES = [
  [[-0.05, -0.05], [0.52, -0.05], [0.47, 0.28], [0.1, 0.4], [-0.05, 0.36]],
  [[0.58, -0.05], [1.05, -0.05], [1.05, 0.42], [0.63, 0.47], [0.53, 0.32]],
  [[-0.05, 0.43], [0.13, 0.46], [0.47, 0.35], [0.55, 0.53], [0.4, 1.05], [-0.05, 1.05]],
  [[0.6, 0.54], [1.05, 0.49], [1.05, 1.05], [0.46, 1.05]],
];
function drawMagma(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s, 0.03);
  const r = w * 0.13;
  let g = ctx.createRadialGradient(X + w / 2, Y + w / 2, 0, X + w / 2, Y + w / 2, w * 0.7);
  g.addColorStop(0, mix(c, '#fff3b0', 0.6));
  g.addColorStop(1, c);
  rr(ctx, X, Y, w, w, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, X, Y, w, w, r);
  ctx.clip();
  g = ctx.createLinearGradient(0, Y, 0, Y + w);
  g.addColorStop(0, mix(c, '#2a1612', 0.5));
  g.addColorStop(1, mix(c, '#0c0605', 0.72));
  for (const pl of MAGMA_PLATES) {
    ctx.beginPath();
    pl.forEach(([a, b], i) => (i ? ctx.lineTo(X + a * w, Y + b * w) : ctx.moveTo(X + a * w, Y + b * w)));
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = mix(c, '#fff3b0', 0.35);
    ctx.lineWidth = Math.max(0.8, s * 0.028);
    ctx.stroke();
  }
  // lövhələrin yuxarı kənarında zəif işıq
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(X, Y, w, w * 0.12);
  ctx.restore();
  ctx.fillStyle = mix(c, '#fff3b0', 0.7);
  ctx.beginPath();
  ctx.arc(X + w * 0.22, Y + w * 0.2, s * 0.03, 0, Math.PI * 2);
  ctx.fill();
  rr(ctx, X + 0.5, Y + 0.5, w - 1, w - 1, r);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.stroke();
}

// Sakura: yumşaq pastel kafel, ortasında beşləçəkli çiçək
function drawPetal(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s);
  const r = w * 0.27;
  let g = ctx.createLinearGradient(0, Y, 0, Y + w);
  g.addColorStop(0, mix(c, 'w', 0.42));
  g.addColorStop(1, mix(c, 'k', 0.05));
  rr(ctx, X, Y, w, w, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, X, Y, w, w, r);
  ctx.clip();
  ctx.fillStyle = mix(c, 'k', 0.16);
  ctx.fillRect(X, Y + w * 0.84, w, w * 0.16);
  ctx.restore();
  const cx = X + w / 2;
  const cy = Y + w * 0.5;
  const pr = w * 0.17;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr, pr * 0.62, pr * 0.46, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = mix(c, '#ffcf4a', 0.6);
  ctx.beginPath();
  ctx.arc(cx, cy, pr * 0.42, 0, Math.PI * 2);
  ctx.fill();
  rr(ctx, X + 0.5, Y + 0.5, w - 1, w - 1, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.stroke();
}

// Şaxta: buz kubu — açıq fasetlər, ağ çatlar, yuxarıda qar qatı
function drawIce(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s);
  const r = w * 0.1;
  let g = ctx.createLinearGradient(X, Y, X + w, Y + w);
  g.addColorStop(0, mix(c, 'w', 0.72));
  g.addColorStop(0.5, mix(c, 'w', 0.32));
  g.addColorStop(1, mix(c, 'k', 0.12));
  rr(ctx, X, Y, w, w, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, X, Y, w, w, r);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.beginPath();
  ctx.moveTo(X, Y);
  ctx.lineTo(X + w * 0.62, Y);
  ctx.lineTo(X, Y + w * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,30,70,0.16)';
  ctx.beginPath();
  ctx.moveTo(X + w, Y + w * 0.38);
  ctx.lineTo(X + w, Y + w);
  ctx.lineTo(X + w * 0.38, Y + w);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(0.7, s * 0.02);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(X + w * 0.64, Y + w * 0.16);
  ctx.lineTo(X + w * 0.52, Y + w * 0.4);
  ctx.lineTo(X + w * 0.72, Y + w * 0.56);
  ctx.lineTo(X + w * 0.63, Y + w * 0.88);
  ctx.moveTo(X + w * 0.52, Y + w * 0.4);
  ctx.lineTo(X + w * 0.24, Y + w * 0.52);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.moveTo(X, Y);
  ctx.lineTo(X + w, Y);
  ctx.lineTo(X + w, Y + w * 0.1);
  ctx.bezierCurveTo(X + w * 0.82, Y + w * 0.2, X + w * 0.7, Y + w * 0.08, X + w * 0.55, Y + w * 0.15);
  ctx.bezierCurveTo(X + w * 0.4, Y + w * 0.22, X + w * 0.28, Y + w * 0.1, X + w * 0.14, Y + w * 0.17);
  ctx.bezierCurveTo(X + w * 0.07, Y + w * 0.2, X, Y + w * 0.15, X, Y + w * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  rr(ctx, X + 0.75, Y + 0.75, w - 1.5, w - 1.5, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.1, s * 0.04);
  ctx.stroke();
}

// Qalaktika: tünd dumanlıq, rəngli bulud, ulduzlar, parlaq kənar
const COSMIC_STARS = [[0.22, 0.26, 0.032], [0.74, 0.2, 0.024], [0.62, 0.64, 0.028], [0.3, 0.76, 0.02], [0.82, 0.8, 0.02], [0.86, 0.46, 0.016]];
function drawCosmic(ctx, x, y, s, c) {
  const [X, Y, w] = inner(x, y, s, 0.04);
  const r = w * 0.22;
  rr(ctx, X, Y, w, w, r);
  ctx.fillStyle = mix(c, '#05021a', 0.8);
  ctx.fill();
  ctx.save();
  rr(ctx, X, Y, w, w, r);
  ctx.clip();
  let g = ctx.createRadialGradient(X + w * 0.38, Y + w * 0.42, 0, X + w * 0.38, Y + w * 0.42, w * 0.62);
  g.addColorStop(0, rgba(c, 0.95));
  g.addColorStop(0.5, rgba(c, 0.35));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(X, Y, w, w);
  g = ctx.createRadialGradient(X + w * 0.72, Y + w * 0.7, 0, X + w * 0.72, Y + w * 0.7, w * 0.4);
  g.addColorStop(0, mixA(c, '#ffffff', 0.35, 0.55));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(X, Y, w, w);
  ctx.strokeStyle = mixA(c, '#ffffff', 0.5, 0.45);
  ctx.lineWidth = Math.max(0.8, s * 0.03);
  ctx.beginPath();
  ctx.ellipse(X + w * 0.48, Y + w * 0.52, w * 0.36, w * 0.12, -0.5, 0.3, Math.PI * 1.3);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  for (const [a, b, rad] of COSMIC_STARS) {
    ctx.beginPath();
    ctx.arc(X + a * w, Y + b * w, s * rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const sx = X + w * 0.42;
  const sy = Y + w * 0.4;
  const sr = s * 0.1;
  ctx.beginPath();
  ctx.moveTo(sx, sy - sr);
  ctx.quadraticCurveTo(sx, sy, sx + sr, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy + sr);
  ctx.quadraticCurveTo(sx, sy, sx - sr, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy - sr);
  ctx.fill();
  ctx.restore();
  rr(ctx, X + 0.75, Y + 0.75, w - 1.5, w - 1.5, r);
  ctx.strokeStyle = c;
  ctx.lineWidth = Math.max(1.2, s * 0.05);
  ctx.stroke();
  rr(ctx, X + s * 0.05, Y + s * 0.05, w - s * 0.1, w - s * 0.1, r * 0.8);
  ctx.strokeStyle = mixA(c, '#ffffff', 0.6, 0.5);
  ctx.lineWidth = Math.max(0.6, s * 0.015);
  ctx.stroke();
}

export const STYLE_FN = {
  gem: drawGem,
  bead: drawBead,
  neon: drawNeon,
  candy: drawCandy,
  glass: drawGlass,
  pixel: drawPixel,
  drop: drawDrop,
  stripe: drawStripe,
  jewel: drawJewel,
  leaf: drawLeaf,
  magma: drawMagma,
  petal: drawPetal,
  ice: drawIce,
  cosmic: drawCosmic,
};

// Mərhələ 4 effektlərinin hissəcik spritları
function drawParticleExtra(ctx, type, S, col) {
  const h = S / 2;
  if (type === P_HEART) {
    ctx.translate(h, h * 1.05);
    const k = S * 0.034;
    ctx.beginPath();
    ctx.moveTo(0, 6 * k);
    ctx.bezierCurveTo(-9 * k, 0, -11 * k, -7 * k, -5.5 * k, -9 * k);
    ctx.bezierCurveTo(-2.5 * k, -10 * k, -0.5 * k, -8 * k, 0, -6 * k);
    ctx.bezierCurveTo(0.5 * k, -8 * k, 2.5 * k, -10 * k, 5.5 * k, -9 * k);
    ctx.bezierCurveTo(11 * k, -7 * k, 9 * k, 0, 0, 6 * k);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -10 * k, 0, 6 * k);
    g.addColorStop(0, mix(col, 'w', 0.45));
    g.addColorStop(1, mix(col, 'k', 0.15));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = S * 0.03;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(-5 * k, -5.5 * k, 2 * k, 1.2 * k, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === P_FLAME) {
    const g = ctx.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.2, 'rgba(255,220,120,0.95)');
    g.addColorStop(0.45, mixA(col, '#ff7a1a', 0.5, 0.55));
    g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  } else if (type === P_BUBBLE) {
    const r = h * 0.9;
    const g = ctx.createRadialGradient(h, h, r * 0.55, h, h, r);
    g.addColorStop(0, rgba(col, 0.05));
    g.addColorStop(0.85, rgba(col, 0.35));
    g.addColorStop(1, rgba(col, 0.6));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h, h, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = S * 0.035;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = S * 0.05;
    ctx.beginPath();
    ctx.arc(h, h, r * 0.68, Math.PI * 1.1, Math.PI * 1.45);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(h + r * 0.35, h - r * 0.4, S * 0.04, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === P_PETAL) {
    ctx.translate(h, h);
    const L = h * 0.85;
    ctx.beginPath();
    ctx.moveTo(0, -L);
    ctx.quadraticCurveTo(L * 0.85, -L * 0.2, 0, L);
    ctx.quadraticCurveTo(-L * 0.85, -L * 0.2, 0, -L);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -L, 0, L);
    g.addColorStop(0, mix(col, 'w', 0.7));
    g.addColorStop(0.6, mix(col, 'w', 0.25));
    g.addColorStop(1, col);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.5);
    ctx.lineWidth = S * 0.02;
    ctx.beginPath();
    ctx.moveTo(0, -L * 0.7);
    ctx.lineTo(0, L * 0.8);
    ctx.stroke();
  } else if (type === P_PIXEL) {
    const q = S * 0.7;
    const o = (S - q) / 2;
    const p = q / 4;
    ctx.fillStyle = mix(col, 'k', 0.35);
    ctx.fillRect(o, o, q, q);
    ctx.fillStyle = col;
    ctx.fillRect(o + p * 0.5, o + p * 0.5, q - p, q - p);
    ctx.fillStyle = mix(col, 'w', 0.55);
    ctx.fillRect(o + p * 0.5, o + p * 0.5, q - p, p * 0.8);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(o + p, o + p * 1.3, p * 0.8, p * 0.8);
  }
}


// ─────────────────────────────────────────────────────────────
//  Lövhə görünüşləri — hamısı prosedural (fayl yoxdur), bir dəfə keşlənir
// ─────────────────────────────────────────────────────────────
// Deterministik təsadüf (lövhə hər dəfə eyni görünsün)
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hər xana üçün ümumi forma
function eachCell(x0, y0, cell, pad, fn) {
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) fn(x0 + pad + x * cell, y0 + pad + y * cell, x, y);
}

// Oyuq (çuxur) xana: daxili kölgə + aşağı işıq
function wellCell(ctx, cx, cy, cell, ins, r, fill, shadow, light, line) {
  rr(ctx, cx + ins, cy + ins, cell - ins * 2, cell - ins * 2, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shadow;
  ctx.fillRect(cx, cy, cell, cell * 0.22);
  ctx.fillStyle = light;
  ctx.fillRect(cx, cy + cell * 0.82, cell, cell * 0.18);
  ctx.restore();
  if (line) {
    rr(ctx, cx + ins + 0.5, cy + ins + 0.5, cell - ins * 2 - 1, cell - ins * 2 - 1, r);
    ctx.lineWidth = 1;
    ctx.strokeStyle = line;
    ctx.stroke();
  }
}

function panelShadow(ctx, x0, y0, W, R, fill, shadow = 'rgba(0,0,0,0.55)') {
  ctx.save();
  ctx.shadowColor = shadow;
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  rr(ctx, x0, y0, W, W, R);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

export const BOARD_SKINS = {
  // Temanın öz lövhəsi
  theme(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(10, cell * 0.32);
    panelShadow(ctx, x0, y0, W, R, th.board.panel, th.dark ? 'rgba(0,0,0,0.55)' : 'rgba(90,40,140,0.25)');
    rr(ctx, x0, y0, W, W, R);
    ctx.fillStyle = th.board.panel;
    ctx.fill();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + B);
    g.addColorStop(0, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = th.board.border;
    ctx.stroke();
    const ins = Math.max(1.5, cell * 0.06);
    eachCell(x0, y0, cell, pad, (cx, cy) =>
      wellCell(ctx, cx, cy, cell, ins, cell * 0.16, th.board.cell || th.board.socket, th.dark ? 'rgba(0,0,0,0.22)' : 'rgba(80,40,120,0.07)', th.board.socketHi, th.board.line)
    );
  },

  // Şüşə: buzlu şəffaf panel, diaqonal əks işıq, parlaq kənar
  glass(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(12, cell * 0.36);
    panelShadow(ctx, x0, y0, W, R, 'rgba(10,10,30,0.35)', 'rgba(0,0,0,0.45)');
    rr(ctx, x0, y0, W, W, R);
    let g = ctx.createLinearGradient(x0, y0, x0 + W, y0 + W);
    g.addColorStop(0, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(255,255,255,0.14)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    ctx.moveTo(x0 + W * 0.15, y0);
    ctx.lineTo(x0 + W * 0.42, y0);
    ctx.lineTo(x0, y0 + W * 0.42);
    ctx.lineTo(x0, y0 + W * 0.15);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0 + W * 0.52, y0);
    ctx.lineTo(x0 + W * 0.58, y0);
    ctx.lineTo(x0, y0 + W * 0.58);
    ctx.lineTo(x0, y0 + W * 0.52);
    ctx.fill();
    ctx.restore();
    rr(ctx, x0 + 1, y0 + 1, W - 2, W - 2, R);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
    rr(ctx, x0 + 4, y0 + 4, W - 8, W - 8, R - 3);
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(th.accent, 0.35);
    ctx.stroke();
    const ins = Math.max(1.5, cell * 0.06);
    eachCell(x0, y0, cell, pad, (cx, cy) => {
      rr(ctx, cx + ins, cy + ins, cell - ins * 2, cell - ins * 2, cell * 0.2);
      g = ctx.createLinearGradient(0, cy, 0, cy + cell);
      g.addColorStop(0, 'rgba(0,0,0,0.16)');
      g.addColorStop(1, 'rgba(255,255,255,0.08)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.stroke();
    });
  },

  // Taxta: isti rəngli taxta, damarlar, oyulmuş xanalar
  wood(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(10, cell * 0.28);
    const rnd = seeded(7);
    panelShadow(ctx, x0, y0, W, R, '#5a3417');
    rr(ctx, x0, y0, W, W, R);
    let g = ctx.createLinearGradient(x0, y0, x0 + W, y0 + W);
    g.addColorStop(0, '#9a6232');
    g.addColorStop(0.5, '#7a4a22');
    g.addColorStop(1, '#5c3416');
    ctx.fillStyle = g;
    ctx.fill();
    // iç taxta
    const ix = x0 + pad * 0.55;
    const iw = W - pad * 1.1;
    rr(ctx, ix, ix - x0 + y0, iw, iw, R * 0.7);
    g = ctx.createLinearGradient(0, y0, 0, y0 + W);
    g.addColorStop(0, '#c48a52');
    g.addColorStop(1, '#a06a38');
    ctx.fillStyle = g;
    ctx.fill();
    // damarlar
    ctx.save();
    rr(ctx, x0, y0, W, W, R);
    ctx.clip();
    for (let k = 0; k < 46; k++) {
      const yy = y0 + rnd() * W;
      ctx.beginPath();
      ctx.moveTo(x0 - 5, yy);
      const amp = 2 + rnd() * 6;
      for (let xx = 0; xx <= W + 10; xx += 12) ctx.lineTo(x0 + xx, yy + Math.sin(xx * 0.03 + k) * amp + Math.sin(xx * 0.11 + k * 2) * 1.2);
      ctx.lineWidth = 0.6 + rnd() * 1.4;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(70,35,10,0.22)' : 'rgba(255,220,170,0.1)';
      ctx.stroke();
    }
    // düyünlər
    for (let k = 0; k < 3; k++) {
      const kx = x0 + rnd() * W;
      const ky = y0 + rnd() * W;
      const rg = ctx.createRadialGradient(kx, ky, 0, kx, ky, 10 + rnd() * 8);
      rg.addColorStop(0, 'rgba(60,28,8,0.45)');
      rg.addColorStop(1, 'rgba(60,28,8,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(kx - 20, ky - 20, 40, 40);
    }
    ctx.restore();
    rr(ctx, x0 + 0.75, y0 + 0.75, W - 1.5, W - 1.5, R);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,210,150,0.35)';
    ctx.stroke();
    const ins = Math.max(1.5, cell * 0.07);
    eachCell(x0, y0, cell, pad, (cx, cy) => wellCell(ctx, cx, cy, cell, ins, cell * 0.14, 'rgba(70,35,12,0.38)', 'rgba(40,18,4,0.35)', 'rgba(255,220,170,0.16)', 'rgba(50,22,6,0.35)'));
  },

  // Neon şəbəkə: qara panel, parlayan xətlər (temanın rəngi)
  neon(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(10, cell * 0.3);
    const ac = th.accent;
    panelShadow(ctx, x0, y0, W, R, 'rgba(3,2,10,0.92)');
    rr(ctx, x0, y0, W, W, R);
    ctx.fillStyle = 'rgba(3,2,12,0.92)';
    ctx.fill();
    ctx.save();
    ctx.shadowColor = ac;
    ctx.shadowBlur = 18;
    rr(ctx, x0 + 1.5, y0 + 1.5, W - 3, W - 3, R);
    ctx.lineWidth = 3;
    ctx.strokeStyle = ac;
    ctx.stroke();
    ctx.restore();
    rr(ctx, x0 + 1.5, y0 + 1.5, W - 3, W - 3, R);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.stroke();
    const ins = Math.max(2, cell * 0.08);
    ctx.save();
    ctx.shadowColor = ac;
    ctx.shadowBlur = 6;
    eachCell(x0, y0, cell, pad, (cx, cy) => {
      rr(ctx, cx + ins, cy + ins, cell - ins * 2, cell - ins * 2, cell * 0.18);
      ctx.fillStyle = rgba(ac, 0.05);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(ac, 0.5);
      ctx.stroke();
    });
    ctx.restore();
  },

  // Mərmər: açıq daş, boz damarlar
  marble(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(10, cell * 0.3);
    const rnd = seeded(11);
    panelShadow(ctx, x0, y0, W, R, '#d9d5e2', 'rgba(0,0,0,0.45)');
    rr(ctx, x0, y0, W, W, R);
    let g = ctx.createLinearGradient(x0, y0, x0 + W, y0 + W);
    g.addColorStop(0, '#f7f5fa');
    g.addColorStop(0.6, '#e3dfeb');
    g.addColorStop(1, '#cfc9da');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let k = 0; k < 9; k++) {
      let px = x0 + rnd() * W;
      let py = y0 - 10;
      ctx.beginPath();
      ctx.moveTo(px, py);
      while (py < y0 + W + 10) {
        px += (rnd() - 0.5) * 34;
        py += 8 + rnd() * 18;
        ctx.lineTo(px, py);
      }
      ctx.lineWidth = 0.6 + rnd() * 1.8;
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(160,130,60,0.35)' : 'rgba(90,85,110,0.28)';
      ctx.stroke();
    }
    ctx.restore();
    rr(ctx, x0 + 1, y0 + 1, W - 2, W - 2, R);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(190,160,90,0.75)';
    ctx.stroke();
    const ins = Math.max(1.5, cell * 0.06);
    eachCell(x0, y0, cell, pad, (cx, cy) => wellCell(ctx, cx, cy, cell, ins, cell * 0.16, 'rgba(90,80,120,0.13)', 'rgba(60,50,90,0.14)', 'rgba(255,255,255,0.5)', 'rgba(110,100,140,0.22)'));
  },

  // Buz: soyuq mavi, şaxta çatları
  ice(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(12, cell * 0.34);
    const rnd = seeded(23);
    panelShadow(ctx, x0, y0, W, R, 'rgba(40,110,170,0.6)', 'rgba(0,20,60,0.5)');
    rr(ctx, x0, y0, W, W, R);
    let g = ctx.createLinearGradient(x0, y0, x0 + W * 0.3, y0 + W);
    g.addColorStop(0, 'rgba(200,240,255,0.55)');
    g.addColorStop(0.5, 'rgba(110,190,240,0.42)');
    g.addColorStop(1, 'rgba(60,140,210,0.5)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let k = 0; k < 7; k++) {
      let px = x0 + rnd() * W;
      let py = y0 + rnd() * W;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let j = 0; j < 6; j++) {
        px += (rnd() - 0.5) * 60;
        py += (rnd() - 0.5) * 60;
        ctx.lineTo(px, py);
      }
      ctx.lineWidth = 0.7 + rnd();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.stroke();
    }
    for (let k = 0; k < 30; k++) {
      ctx.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.5})`;
      ctx.beginPath();
      ctx.arc(x0 + rnd() * W, y0 + rnd() * W, 0.6 + rnd() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    rr(ctx, x0 + 1, y0 + 1, W - 2, W - 2, R);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(235,250,255,0.85)';
    ctx.stroke();
    const ins = Math.max(1.5, cell * 0.06);
    eachCell(x0, y0, cell, pad, (cx, cy) => wellCell(ctx, cx, cy, cell, ins, cell * 0.2, 'rgba(255,255,255,0.12)', 'rgba(20,70,130,0.2)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0.35)'));
  },

  // Polad: fırçalanmış metal, pərçimlər, bərk kənar
  metal(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(8, cell * 0.22);
    const rnd = seeded(5);
    panelShadow(ctx, x0, y0, W, R, '#4a515c');
    rr(ctx, x0, y0, W, W, R);
    let g = ctx.createLinearGradient(0, y0, 0, y0 + W);
    g.addColorStop(0, '#a3abb8');
    g.addColorStop(0.45, '#6d7482');
    g.addColorStop(0.55, '#7d8592');
    g.addColorStop(1, '#4f5562');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let k = 0; k < 140; k++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x0, y0 + rnd() * W, W, 0.6 + rnd());
    }
    ctx.restore();
    ctx.lineWidth = 1.5;
    rr(ctx, x0 + 0.75, y0 + 0.75, W - 1.5, W - 1.5, R);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke();
    // pərçimlər
    const rv = Math.max(2.5, pad * 0.28);
    for (const [px, py] of [[x0 + pad * 0.5, y0 + pad * 0.5], [x0 + W - pad * 0.5, y0 + pad * 0.5], [x0 + pad * 0.5, y0 + W - pad * 0.5], [x0 + W - pad * 0.5, y0 + W - pad * 0.5]]) {
      const rg = ctx.createRadialGradient(px - rv * 0.3, py - rv * 0.3, 0, px, py, rv);
      rg.addColorStop(0, '#f2f4f8');
      rg.addColorStop(0.6, '#8a919e');
      rg.addColorStop(1, '#3c424c');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(px, py, rv, 0, Math.PI * 2);
      ctx.fill();
    }
    const ins = Math.max(1.5, cell * 0.06);
    eachCell(x0, y0, cell, pad, (cx, cy) => wellCell(ctx, cx, cy, cell, ins, cell * 0.1, '#2b3039', 'rgba(0,0,0,0.4)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.14)'));
  },

  // Kosmos: dumanlıq, ulduzlar
  space(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(10, cell * 0.32);
    const rnd = seeded(3);
    panelShadow(ctx, x0, y0, W, R, '#0b0820');
    rr(ctx, x0, y0, W, W, R);
    let g = ctx.createRadialGradient(x0 + W * 0.5, y0 + W * 0.4, 0, x0 + W * 0.5, y0 + W * 0.5, W * 0.75);
    g.addColorStop(0, '#24154f');
    g.addColorStop(1, '#06041a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const neb = [[0.25, 0.3, '#ff4fd8'], [0.75, 0.65, th.accent], [0.55, 0.15, '#3d7bff']];
    for (const [nx, ny, nc] of neb) {
      const rg = ctx.createRadialGradient(x0 + W * nx, y0 + W * ny, 0, x0 + W * nx, y0 + W * ny, W * 0.42);
      rg.addColorStop(0, rgba(nc, 0.28));
      rg.addColorStop(1, rgba(nc, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(x0, y0, W, W);
    }
    for (let k = 0; k < 90; k++) {
      const r0 = rnd() < 0.08 ? 1.6 : 0.4 + rnd() * 0.9;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.6})`;
      ctx.beginPath();
      ctx.arc(x0 + rnd() * W, y0 + rnd() * W, r0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    rr(ctx, x0 + 1, y0 + 1, W - 2, W - 2, R);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(190,170,255,0.55)';
    ctx.stroke();
    const ins = Math.max(1.5, cell * 0.06);
    eachCell(x0, y0, cell, pad, (cx, cy) => {
      rr(ctx, cx + ins, cy + ins, cell - ins * 2, cell - ins * 2, cell * 0.18);
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(200,190,255,0.16)';
      ctx.stroke();
    });
  },

  // Qızıl: tünd məxmər, naxışlı qızıl çərçivə
  gold(ctx, x0, y0, B, cell, pad, th) {
    const W = B + pad * 2;
    const R = Math.max(10, cell * 0.26);
    panelShadow(ctx, x0, y0, W, R, '#2a0a16');
    rr(ctx, x0, y0, W, W, R);
    let g = ctx.createRadialGradient(x0 + W / 2, y0 + W / 2, 0, x0 + W / 2, y0 + W / 2, W * 0.72);
    g.addColorStop(0, '#4a1428');
    g.addColorStop(1, '#1a0610');
    ctx.fillStyle = g;
    ctx.fill();
    const fw = Math.max(3, pad * 0.62);
    const gg = ctx.createLinearGradient(x0, y0, x0 + W, y0 + W);
    gg.addColorStop(0, '#fff3b0');
    gg.addColorStop(0.3, '#e0aa22');
    gg.addColorStop(0.55, '#fff0a0');
    gg.addColorStop(0.8, '#b07c00');
    gg.addColorStop(1, '#ffe27a');
    rr(ctx, x0 + fw / 2, y0 + fw / 2, W - fw, W - fw, R - fw / 2);
    ctx.lineWidth = fw;
    ctx.strokeStyle = gg;
    ctx.stroke();
    rr(ctx, x0 + fw + 1.5, y0 + fw + 1.5, W - fw * 2 - 3, W - fw * 2 - 3, Math.max(4, R - fw));
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,220,120,0.6)';
    ctx.stroke();
    // künc naxışları (romb)
    const k = fw * 1.4;
    for (const [px, py] of [[x0 + fw, y0 + fw], [x0 + W - fw, y0 + fw], [x0 + fw, y0 + W - fw], [x0 + W - fw, y0 + W - fw]]) {
      ctx.beginPath();
      ctx.moveTo(px, py - k);
      ctx.lineTo(px + k, py);
      ctx.lineTo(px, py + k);
      ctx.lineTo(px - k, py);
      ctx.closePath();
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,70,0,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const ins = Math.max(1.5, cell * 0.06);
    eachCell(x0, y0, cell, pad, (cx, cy) => wellCell(ctx, cx, cy, cell, ins, cell * 0.14, 'rgba(0,0,0,0.32)', 'rgba(0,0,0,0.3)', 'rgba(255,210,120,0.1)', 'rgba(255,205,100,0.32)'));
  },
};

export function drawBoard(ctx, x0, y0, B, cell, pad, theme, skin = 'theme') {
  (BOARD_SKINS[skin] || BOARD_SKINS.theme)(ctx, x0, y0, B, cell, pad, theme);
}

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
    (STYLE_FN[style] || drawGem)(ctx, pad, pad, s, this.colorOf(ci));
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
      (STYLE_FN[style === 'bead' ? 'gem' : style] || drawGem)(ctx, (S - s) / 2, (S - s) / 2, s, col);
    } else if (type === P_CONFETTI) {
      ctx.fillStyle = col;
      rr(ctx, S * 0.2, S * 0.32, S * 0.6, S * 0.36, S * 0.06);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(S * 0.22, S * 0.34, S * 0.56, S * 0.08);
    } else drawParticleExtra(ctx, type, S, col);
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

  setBoardSkin(id) {
    if (this.boardSkin === id) return;
    this.boardSkin = id;
    this.boardImg = null;
  }

  boardImage() {
    if (this.boardImg) return this.boardImg;
    const { B, cell, pad } = this.L;
    const d = this.dpr;
    const m = 24; // kölgə üçün kənar
    const size = B + pad * 2 + m * 2;
    const c = makeCanvas(size * d, size * d);
    const ctx = c.getContext('2d');
    ctx.scale(d, d);
    drawBoard(ctx, m, m, B, cell, pad, this.theme, this.boardSkin || 'theme');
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

  drawPiece(shape, ci, x, y, s, scale = 1, alpha = 1, gem = -1) {
    // x,y = fiqurun sol-yuxarı küncü; s = xana ölçüsü
    for (const [cx, cy] of shape.cells) {
      this.drawBlock(ci, x + cx * s, y + cy * s, s, scale, alpha);
    }
    // Səyahət: fiqurla gələn kristal
    if (gem >= 0 && shape.cells[gem]) {
      const [cx, cy] = shape.cells[gem];
      const ss = s * scale;
      this.drawGemOverlay(ci, x + cx * s + (s - ss) / 2, y + cy * s + (s - ss) / 2, ss, alpha);
    }
  }

  // ─── Səyahət maneələri (sprit keşi ilə) ───
  _sp(key, s, draw) {
    const k = key + '_' + Math.round(s * 4);
    let c = this.cache.get(k);
    if (c) return c;
    const d = this.dpr;
    c = makeCanvas(s * d, s * d);
    const ctx = c.getContext('2d');
    ctx.scale(d, d);
    draw(ctx, s);
    this.cache.set(k, c);
    return c;
  }

  drawGemOverlay(ci, x, y, s, alpha = 1) {
    const col = this.colorOf(ci);
    const img = this._sp('gm' + ci, this.baseSize(s), (ctx, S) => {
      const p = (fx, fy) => [S * fx, S * fy];
      const pts = [p(0.22, 0.36), p(0.36, 0.2), p(0.64, 0.2), p(0.78, 0.36), p(0.5, 0.82)];
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = S * 0.08;
      ctx.shadowOffsetY = S * 0.03;
      ctx.beginPath();
      pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
      ctx.closePath();
      const g = ctx.createLinearGradient(0, S * 0.2, 0, S * 0.82);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, mix(col, 'w', 0.55));
      g.addColorStop(1, mix(col, 'k', 0.15));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = Math.max(1, S * 0.035);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(S * 0.22, S * 0.36);
      ctx.lineTo(S * 0.78, S * 0.36);
      ctx.moveTo(S * 0.4, S * 0.36);
      ctx.lineTo(S * 0.5, S * 0.82);
      ctx.lineTo(S * 0.6, S * 0.36);
      ctx.moveTo(S * 0.36, S * 0.2);
      ctx.lineTo(S * 0.4, S * 0.36);
      ctx.moveTo(S * 0.64, S * 0.2);
      ctx.lineTo(S * 0.6, S * 0.36);
      ctx.lineWidth = Math.max(0.8, S * 0.02);
      ctx.strokeStyle = mixA(col, '#000000', 0.4, 0.55);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(S * 0.37, S * 0.29, S * 0.035, 0, Math.PI * 2);
      ctx.fill();
    });
    if (alpha !== 1) this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(img, x, y, s, s);
    if (alpha !== 1) this.ctx.globalAlpha = 1;
  }

  drawIceOverlay(hp, x, y, s) {
    const img = this._sp('ice' + hp, this.baseSize(s), (ctx, S) => {
      const r = S * 0.18;
      rr(ctx, S * 0.03, S * 0.03, S * 0.94, S * 0.94, r);
      const g = ctx.createLinearGradient(0, 0, S, S);
      g.addColorStop(0, 'rgba(235,250,255,0.78)');
      g.addColorStop(0.5, 'rgba(170,225,255,0.5)');
      g.addColorStop(1, 'rgba(120,200,255,0.65)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = S * 0.07;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(S * 0.1, S * 0.55);
      ctx.lineTo(S * 0.55, S * 0.1);
      ctx.lineTo(S * 0.72, S * 0.1);
      ctx.lineTo(S * 0.1, S * 0.72);
      ctx.fill();
      ctx.restore();
      if (hp <= 1) {
        ctx.strokeStyle = 'rgba(30,80,140,0.75)';
        ctx.lineWidth = Math.max(1, S * 0.035);
        ctx.beginPath();
        ctx.moveTo(S * 0.5, S * 0.06);
        ctx.lineTo(S * 0.44, S * 0.32);
        ctx.lineTo(S * 0.6, S * 0.5);
        ctx.lineTo(S * 0.38, S * 0.7);
        ctx.lineTo(S * 0.46, S * 0.94);
        ctx.moveTo(S * 0.6, S * 0.5);
        ctx.lineTo(S * 0.92, S * 0.58);
        ctx.moveTo(S * 0.44, S * 0.32);
        ctx.lineTo(S * 0.1, S * 0.24);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = Math.max(0.7, S * 0.015);
        ctx.stroke();
      }
    });
    this.ctx.drawImage(img, x, y, s, s);
  }

  drawStone(x, y, s, scale = 1) {
    const img = this._sp('stone', this.baseSize(s), (ctx, S) => {
      ctx.beginPath();
      const pts = [[0.1, 0.24], [0.3, 0.06], [0.7, 0.05], [0.93, 0.22], [0.95, 0.72], [0.74, 0.95], [0.26, 0.94], [0.06, 0.7]];
      pts.forEach(([a, b], i) => (i ? ctx.lineTo(S * a, S * b) : ctx.moveTo(S * a, S * b)));
      ctx.closePath();
      const g = ctx.createRadialGradient(S * 0.35, S * 0.3, S * 0.05, S * 0.5, S * 0.5, S * 0.7);
      g.addColorStop(0, '#c3c8d2');
      g.addColorStop(0.55, '#8a909e');
      g.addColorStop(1, '#565b67');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1, S * 0.04);
      ctx.strokeStyle = 'rgba(30,32,40,0.55)';
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 0, S, S * 0.22);
      for (const [a, b, r] of [[0.3, 0.55, 0.06], [0.66, 0.36, 0.05], [0.6, 0.74, 0.07], [0.42, 0.32, 0.035]]) {
        ctx.fillStyle = 'rgba(40,42,52,0.35)';
        ctx.beginPath();
        ctx.arc(S * a, S * b, S * r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(30,32,40,0.6)';
      ctx.lineWidth = Math.max(0.8, S * 0.025);
      ctx.beginPath();
      ctx.moveTo(S * 0.18, S * 0.4);
      ctx.lineTo(S * 0.34, S * 0.46);
      ctx.lineTo(S * 0.42, S * 0.62);
      ctx.stroke();
    });
    const ss = s * scale;
    this.ctx.drawImage(img, x + (s - ss) / 2, y + (s - ss) / 2, ss, ss);
  }

  drawBomb(x, y, s, timer, now, scale = 1) {
    const img = this._sp('bomb', this.baseSize(s), (ctx, S) => {
      const cx = S * 0.48;
      const cy = S * 0.56;
      const R = S * 0.36;
      const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
      g.addColorStop(0, '#6f7086');
      g.addColorStop(0.5, '#2c2d3a');
      g.addColorStop(1, '#0d0d14');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3b4a';
      rr(ctx, cx + R * 0.35, cy - R * 1.15, R * 0.45, R * 0.4, R * 0.08);
      ctx.fill();
      ctx.strokeStyle = '#c8a46a';
      ctx.lineWidth = Math.max(1, S * 0.045);
      ctx.beginPath();
      ctx.moveTo(cx + R * 0.6, cy - R * 1.1);
      ctx.quadraticCurveTo(cx + R * 1.0, cy - R * 1.6, cx + R * 1.2, cy - R * 1.2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx - R * 0.38, cy - R * 0.42, R * 0.22, R * 0.13, -0.6, 0, Math.PI * 2);
      ctx.fill();
    });
    const ctx = this.ctx;
    const ss = s * scale;
    const urgent = timer <= 3;
    if (urgent) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.012);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + 0.4 * pulse;
      const gl = this.glow(1);
      ctx.drawImage(gl, x - s * 0.35, y - s * 0.35, s * 1.7, s * 1.7);
      ctx.restore();
    }
    ctx.drawImage(img, x + (s - ss) / 2, y + (s - ss) / 2, ss, ss);
    // fitil qığılcımı
    const sp = 0.6 + 0.4 * Math.sin(now * 0.03);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = sp;
    const st = this.particleSprite(3, 3);
    ctx.drawImage(st, x + s * 0.78 - s * 0.22, y + s * 0.12 - s * 0.22, s * 0.44, s * 0.44);
    ctx.restore();
    // geri sayım
    ctx.font = `900 ${Math.round(s * 0.42)}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(String(timer), x + s * 0.48, y + s * 0.59);
    ctx.fillStyle = urgent ? '#ff5a5a' : '#ffffff';
    ctx.fillText(String(timer), x + s * 0.48, y + s * 0.59);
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
    const adv = g.mode === 'adv' ? g.advL : null;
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
      const kind = adv ? adv.kind[i] : 0;
      if (kind === 3) {
        this.drawStone(px, py, cell, scale);
        continue;
      }
      if (kind === 4) {
        this.drawBomb(px, py, cell, adv.timer[i], now, scale);
        continue;
      }
      this.drawBlock(ci, px, py, cell, scale);
      if (kind === 1) this.drawGemOverlay(ci, px, py, cell);
      else if (kind === 2) this.drawIceOverlay(adv.hp[i], px, py, cell);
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
          this.drawPiece(p.shape, p.color, x, y, s, 1, 1, p.gem ?? -1);
          continue;
        }
      }
      const alpha = p.fits === false || g.bombMode ? 0.35 : 1;
      const s = trayCell * scale;
      const r = this.trayPieceRect(i, p.shape, trayCell);
      const cx = r.x + (p.shape.w * trayCell) / 2;
      const cy = r.y + (p.shape.h * trayCell) / 2;
      this.drawPiece(p.shape, p.fits === false ? GRAY : p.color, cx - (p.shape.w * s) / 2, cy - (p.shape.h * s) / 2, s, 1, alpha, p.gem ?? -1);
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
    this.drawPiece(p.shape, p.color, x, y, s, 1, 1, p.gem ?? -1);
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
  const fn = STYLE_FN[theme.style] || drawGem;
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

// ─── Mağaza önizləməsi: fon + lövhə (görünüşü ilə) + nümunə bloklar ───
const SCENE = ['........', '.11.....', '.1...33.', '....233.', '45617234', '.5..66..', '.55.6...', '........'];
export function drawScene(ctx, W, H, theme, board = 'theme', opts = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, theme.bg[0]);
  g.addColorStop(0.55, theme.bg[1]);
  g.addColorStop(1, theme.bg[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // fon parıltıları
  for (const [ox, oy, oc] of [[0.15, 0.2, theme.orbs[0]], [0.85, 0.75, theme.orbs[1]]]) {
    const rg = ctx.createRadialGradient(W * ox, H * oy, 0, W * ox, H * oy, Math.max(W, H) * 0.55);
    rg.addColorStop(0, rgba(oc, 0.28));
    rg.addColorStop(1, rgba(oc, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
  const avail = Math.min(W, H) * (opts.fill || 0.86);
  const cell = Math.floor(avail / (GRID + 0.4));
  const B = cell * GRID;
  const pad = Math.max(4, Math.round(cell * 0.2));
  const x0 = Math.round((W - B - pad * 2) / 2);
  const y0 = Math.round((H - B - pad * 2) / 2);
  drawBoard(ctx, x0, y0, B, cell, pad, theme, board);
  const fn = STYLE_FN[theme.style] || drawGem;
  const hide = opts.hideRow ?? -1;
  for (let y = 0; y < GRID; y++) {
    if (y === hide) continue;
    for (let x = 0; x < GRID; x++) {
      const ch = SCENE[y][x];
      if (ch === '.') continue;
      fn(ctx, x0 + pad + x * cell, y0 + pad + y * cell, cell, theme.colors[(+ch - 1) % theme.colors.length]);
    }
  }
  return { x0: x0 + pad, y0: y0 + pad, cell, row: 4, rowColors: [...SCENE[4]].map((c) => +c) };
}
