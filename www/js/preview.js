// Mağaza önizləmələri: statik səhnə (tema + lövhə + bloklar) və effektlərin canlı nümayişi
import { drawScene, Renderer } from './renderer.js';
import { Particles } from './particles.js';
import { burst } from './effects.js';

function fit(canvas) {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || 160;
  const H = canvas.clientHeight || 110;
  canvas.width = Math.round(W * d);
  canvas.height = Math.round(H * d);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, W, H, d };
}

// Statik önizləmə
export function drawPreview(canvas, theme, board) {
  const { ctx, W, H } = fit(canvas);
  return drawScene(ctx, W, H, theme, board);
}

// Effektin canlı nümayişi: 4-cü sıra "partlayır", seçilmiş effektin hissəcikləri uçur.
// loop=true — pəncərə açıq olduqca hər ~2 saniyədən bir təkrarlanır.
export class EffectDemo {
  constructor(canvas, theme, board, effect, { loop = false, fill = 0.86 } = {}) {
    this.fill = fill;
    this.canvas = canvas;
    this.theme = theme;
    this.board = board;
    this.effect = effect;
    this.loop = loop;
    this.P = new Particles(500);
    // Hissəcik spritları üçün kiçik renderer (yalnız keş)
    this.r = new Renderer(document.createElement('canvas'));
    this.r.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.r.setTheme(theme);
    this.sprite = (type, ci) => this.r.particleSprite(type, ci);
    this.raf = 0;
    this.alive = true;
    this._static();
  }

  _static(hide = -1) {
    const { ctx, W, H, d } = fit(this.canvas);
    // statik hissə ayrıca keşlənir, kadrlarda yalnız üstünə hissəciklər çəkilir
    const off = document.createElement('canvas');
    off.width = this.canvas.width;
    off.height = this.canvas.height;
    const octx = off.getContext('2d');
    octx.setTransform(d, 0, 0, d, 0, 0);
    this.L = drawScene(octx, W, H, this.theme, this.board, { hideRow: hide, fill: this.fill });
    this.bg = off;
    this.W = W;
    this.H = H;
    this.ctx = ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(off, 0, 0);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    this.d = d;
  }

  play() {
    if (!this.alive) return;
    cancelAnimationFrame(this.raf);
    this._static(4);
    const L = this.L;
    const t0 = performance.now();
    const pending = L.rowColors.map((c, x) => ({ x, c, at: t0 + Math.abs(x - 3.5) * 45 }));
    let last = t0;
    const step = (now) => {
      if (!this.alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const p of pending) {
        if (!p.done && now >= p.at) {
          p.done = true;
          burst(this.effect, this.P, L.x0 + (p.x + 0.5) * L.cell, L.y0 + (L.row + 0.5) * L.cell, L.cell, p.c, 1, 1, L.cell / 44);
        }
      }
      this.P.update(dt, this.H + 40);
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.bg, 0, 0);
      ctx.setTransform(this.d, 0, 0, this.d, 0, 0);
      // sıra hələ partlamayan xanalar
      this.P.draw(ctx, this.sprite, 1);
      const busy = this.P.count > 0 || pending.some((p) => !p.done);
      if (busy && now - t0 < 4000) this.raf = requestAnimationFrame(step);
      else {
        this.P.clear();
        this._static();
        if (this.loop) this._loopT = setTimeout(() => this.play(), 700);
      }
    };
    this.raf = requestAnimationFrame(step);
  }

  stop() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    clearTimeout(this._loopT);
    this.P.clear();
  }
}

// Effekt kartı üçün "an şəkli": partlayışdan ~0.3 s sonrakı görünüş (hər effekt fərqli görünür)
export function drawEffectSnapshot(canvas, theme, board, effect) {
  const { ctx, W, H } = fit(canvas);
  // kartda lövhənin mərkəzi böyüdülür — hissəciklər aydın görünsün
  const L = drawScene(ctx, W, H, theme, board, { hideRow: 4, fill: 1.7 });
  const P = new Particles(400);
  const r = new Renderer(document.createElement('canvas'));
  r.dpr = Math.min(window.devicePixelRatio || 1, 2);
  r.setTheme(theme);
  L.rowColors.forEach((c, x) => burst(effect, P, L.x0 + (x + 0.5) * L.cell, L.y0 + (L.row + 0.5) * L.cell, L.cell, c, 1, 1, L.cell / 44));
  for (let k = 0; k < 6; k++) P.update(1 / 30, H + 40);
  P.draw(ctx, (type, ci) => r.particleSprite(type, ci), 1);
}
