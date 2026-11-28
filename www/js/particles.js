// Yüksək performanslı hissəcik sistemi (struct-of-arrays, sıfır zibil yığımı)
export const P_BEAD = 0; // parlaq muncuq — cazibə + sıçrayış
export const P_SPARK = 1; // işıq qığılcımı — əlavə (additive) qarışdırma
export const P_SHARD = 2; // kiçik blok qırıntısı — fırlanır
export const P_STAR = 3; // ulduz parıltısı
export const P_CONFETTI = 4; // konfeti
export const P_HEART = 5; // ürək — yuxarı üzür, yırğalanır
export const P_FLAME = 6; // alov/köz — əlavə qarışdırma, kiçilir
export const P_BUBBLE = 7; // qabarcıq — yuxarı qalxır
export const P_PETAL = 8; // ləçək — fırlanaraq yırğalanır
export const P_PIXEL = 9; // piksel kvadrat (8-bit)
// Əlavə (parlayan) qarışdırma ilə çəkilən növlər
const ADDITIVE = new Uint8Array(16);
ADDITIVE[P_SPARK] = ADDITIVE[P_STAR] = ADDITIVE[P_FLAME] = 1;
// Fırlanan növlər
const ROTATE = new Uint8Array(16);
ROTATE[P_SHARD] = ROTATE[P_CONFETTI] = ROTATE[P_PETAL] = ROTATE[P_HEART] = 1;
// Yırğalanan (yan-yana üzən) növlər
const SWAY = new Float32Array(16);
SWAY[P_CONFETTI] = 30;
SWAY[P_PETAL] = 55;
SWAY[P_BUBBLE] = 40;
SWAY[P_HEART] = 45;

export class Particles {
  constructor(max = 900) {
    this.max = max;
    this.limit = max;
    this.n = 0;
    this.x = new Float32Array(max);
    this.y = new Float32Array(max);
    this.vx = new Float32Array(max);
    this.vy = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size = new Float32Array(max);
    this.rot = new Float32Array(max);
    this.vr = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.type = new Uint8Array(max);
    this.color = new Uint8Array(max);
    this.bounced = new Uint8Array(max);
  }

  get count() {
    return this.n;
  }

  clear() {
    this.n = 0;
  }

  spawn(type, x, y, vx, vy, life, size, color, grav = 0, drag = 0, vr = 0) {
    if (this.n >= this.limit) {
      // ən köhnəni əvəz et (ən qısa ömürlü qalanı)
      return;
    }
    const i = this.n++;
    this.type[i] = type;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size[i] = size;
    this.color[i] = color;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.rot[i] = Math.random() * Math.PI * 2;
    this.vr[i] = vr;
    this.bounced[i] = 0;
  }

  update(dt, floorY) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this._kill(i);
        continue;
      }
      const d = this.drag[i];
      if (d > 0) {
        const k = Math.max(0, 1 - d * dt);
        this.vx[i] *= k;
        this.vy[i] *= k;
      }
      this.vy[i] += this.grav[i] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.rot[i] += this.vr[i] * dt;
      if (this.type[i] === P_BEAD && this.y[i] > floorY && this.vy[i] > 0) {
        if (this.bounced[i] < 2) {
          this.y[i] = floorY;
          this.vy[i] *= -0.42;
          this.vx[i] *= 0.7;
          this.bounced[i]++;
        }
      }
      const sw = SWAY[this.type[i]];
      if (sw) this.vx[i] += Math.sin(this.life[i] * 6 + i) * sw * dt;
      i++;
    }
  }

  _kill(i) {
    const last = --this.n;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.size[i] = this.size[last];
    this.rot[i] = this.rot[last];
    this.vr[i] = this.vr[last];
    this.grav[i] = this.grav[last];
    this.drag[i] = this.drag[last];
    this.type[i] = this.type[last];
    this.color[i] = this.color[last];
    this.bounced[i] = this.bounced[last];
  }

  // spriteFn(type, color) → canvas
  draw(ctx, spriteFn, quality) {
    const n = this.n;
    if (!n) return;
    // 1) Normal qarışdırma: muncuqlar, qırıntılar, konfeti, ürək, qabarcıq, ləçək, piksel
    for (let i = 0; i < n; i++) {
      const tp = this.type[i];
      if (ADDITIVE[tp]) continue;
      const lf = this.life[i] / this.maxLife[i];
      const a = lf < 0.3 ? lf / 0.3 : 1;
      let s = this.size[i];
      // qabarcıq sonda bir az böyüyüb "partlayır"
      if (tp === P_BUBBLE && lf < 0.15) s *= 1 + (0.15 - lf) * 2;
      const img = spriteFn(tp, this.color[i]);
      ctx.globalAlpha = a;
      if (ROTATE[tp] && quality > 0.6) {
        const c = Math.cos(this.rot[i]);
        const sn = Math.sin(this.rot[i]);
        const sy = tp === P_CONFETTI || tp === P_PETAL ? Math.abs(Math.cos(this.rot[i] * 1.7)) * 0.8 + 0.2 : 1;
        ctx.save();
        ctx.translate(this.x[i], this.y[i]);
        ctx.transform(c, sn, -sn * sy, c * sy, 0, 0);
        ctx.drawImage(img, -s / 2, -s / 2, s, s);
        ctx.restore();
      } else {
        ctx.drawImage(img, this.x[i] - s / 2, this.y[i] - s / 2, s, s);
      }
    }
    // 2) Əlavə (additive) qarışdırma: qığılcım, ulduz, alov
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const tp = this.type[i];
      if (!ADDITIVE[tp]) continue;
      const lf = this.life[i] / this.maxLife[i];
      let s = this.size[i];
      let a = lf;
      if (tp === P_STAR) {
        const tw = 0.6 + 0.4 * Math.sin(this.rot[i] * 3);
        s *= (0.4 + 0.6 * Math.sin(lf * Math.PI)) * tw;
        a = Math.min(1, lf * 2);
      } else if (tp === P_FLAME) {
        s *= 0.35 + 0.65 * lf;
        a = Math.min(1, lf * 1.6);
      }
      ctx.globalAlpha = a;
      ctx.drawImage(spriteFn(tp, this.color[i]), this.x[i] - s / 2, this.y[i] - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
}
