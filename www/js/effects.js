// Xətt təmizləmə effektləri: hər təmizlənən xana üçün hissəcik "resepti".
// Oyun (game.js) və mağazadakı canlı önizləmə (ui.js) eyni funksiyanı istifadə edir.
import { P_BEAD, P_SPARK, P_SHARD, P_STAR, P_CONFETTI, P_HEART, P_FLAME, P_BUBBLE, P_PETAL, P_PIXEL } from './particles.js';

const rand = (a, b) => a + Math.random() * (b - a);
const n = (base, q, power) => Math.max(1, Math.round(base * (q >= 1 ? 1 : 0.5) * power));

function sparks(P, cx, cy, cell, color, k, sp = [80, 320], life = [0.35, 0.7]) {
  for (let i = 0; i < k; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(sp[0], sp[1]);
    P.spawn(P_SPARK, cx, cy, Math.cos(a) * v, Math.sin(a) * v, rand(life[0], life[1]), cell * rand(0.5, 0.95), color, 0, 3.2);
  }
}

const RECIPES = {
  // Muncuqlar sıçrayır, qırıntılar, qığılcımlar (ilkin effekt)
  classic(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(2, q, power); k++) {
      P.spawn(P_BEAD, cx + rand(-cell, cell) * 0.3, cy + rand(-cell, cell) * 0.3, rand(-170, 170), rand(-520, -140), rand(1.0, 1.6), cell * rand(0.26, 0.42), color, 1250, 0.2);
    }
    sparks(P, cx, cy, cell, color, n(3, q, power));
    if (q >= 1 || Math.random() < 0.5) {
      P.spawn(P_SHARD, cx, cy, rand(-240, 240), rand(-420, -100), rand(0.7, 1.0), cell * rand(0.28, 0.4), color, 1400, 0.3, rand(-14, 14));
    }
    if (Math.random() < 0.35 * power) {
      P.spawn(P_STAR, cx + rand(-cell, cell) * 0.5, cy + rand(-cell, cell) * 0.5, rand(-20, 20), rand(-60, -20), rand(0.6, 1.0), cell * rand(0.7, 1.2), color, 0, 0.5);
    }
  },
  // Konfeti partlayışı — rəngarəng kağız parçaları
  confetti(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(4, q, power); k++) {
      const c = Math.random() < 0.6 ? color : 1 + Math.floor(Math.random() * 7);
      P.spawn(P_CONFETTI, cx, cy, rand(-240, 240), rand(-560, -220), rand(1.1, 1.7), cell * rand(0.42, 0.6), c, 950, 1.1, rand(-12, 12));
    }
    sparks(P, cx, cy, cell, color, n(1, q, power));
  },
  // Sabun qabarcıqları yuxarı üzür
  bubbles(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(3, q, power); k++) {
      P.spawn(P_BUBBLE, cx + rand(-cell, cell) * 0.3, cy + rand(-cell, cell) * 0.3, rand(-50, 50), rand(-190, -60), rand(1.2, 2.0), cell * rand(0.32, 0.62), color, -70, 0.7);
    }
    if (Math.random() < 0.5) P.spawn(P_STAR, cx, cy, rand(-20, 20), rand(-50, -20), rand(0.5, 0.9), cell * rand(0.6, 0.9), 9, 0, 0.5);
  },
  // Gül ləçəkləri — havaya atılıb yavaşca düşür
  petals(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(3, q, power); k++) {
      P.spawn(P_PETAL, cx + rand(-cell, cell) * 0.3, cy, rand(-140, 140), rand(-280, -90), rand(1.7, 2.5), cell * rand(0.4, 0.58), color, 250, 1.5, rand(-5, 5));
    }
    sparks(P, cx, cy, cell, color, n(1, q, power), [40, 160]);
  },
  // 8-bit piksellər — kəskin kvadratlar səpələnir
  pixels(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(6, q, power); k++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(150, 430);
      P.spawn(P_PIXEL, cx + rand(-cell, cell) * 0.25, cy + rand(-cell, cell) * 0.25, Math.cos(a) * v, Math.sin(a) * v - 220, rand(0.7, 1.15), cell * rand(0.26, 0.4), color, 1300, 0.4);
    }
  },
  // Ürəklər yırğalanaraq yuxarı qalxır
  hearts(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(2, q, power); k++) {
      P.spawn(P_HEART, cx + rand(-cell, cell) * 0.3, cy, rand(-90, 90), rand(-280, -120), rand(1.2, 1.8), cell * rand(0.5, 0.72), color, -50, 0.6, rand(-1.5, 1.5));
    }
    sparks(P, cx, cy, cell, color, n(2, q, power), [60, 220]);
  },
  // Alov və közlər — parlayan, yuxarı qalxan
  flames(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(4, q, power); k++) {
      P.spawn(P_FLAME, cx + rand(-cell, cell) * 0.35, cy + rand(-cell, cell) * 0.2, rand(-60, 60), rand(-340, -140), rand(0.5, 0.9), cell * rand(0.8, 1.3), color, -220, 1.2);
    }
    for (let k = 0; k < n(2, q, power); k++) {
      P.spawn(P_SPARK, cx, cy, rand(-120, 120), rand(-420, -200), rand(0.6, 1.1), cell * rand(0.25, 0.4), color, 260, 0.8);
    }
  },
  // Ulduz tozu — yavaş fırlanan, sayrışan ulduzlar
  stardust(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(4, q, power); k++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(40, 170);
      P.spawn(P_STAR, cx, cy, Math.cos(a) * v, Math.sin(a) * v - 30, rand(1.0, 1.7), cell * rand(0.55, 1.0), k % 3 ? color : 9, -20, 1.4);
    }
    sparks(P, cx, cy, cell, color, n(3, q, power), [20, 120], [0.8, 1.4]);
  },
  // Fişəng — sürətli qığılcım çələngləri aşağı əyilir, bəzən böyük "mərmi" partlayışı
  fireworks(P, cx, cy, cell, color, power, q) {
    for (let k = 0; k < n(6, q, power); k++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(220, 540);
      P.spawn(P_SPARK, cx, cy, Math.cos(a) * v, Math.sin(a) * v, rand(0.8, 1.25), cell * rand(0.45, 0.8), color, 420, 1.7);
    }
    if (Math.random() < 0.6) P.spawn(P_STAR, cx, cy, rand(-60, 60), rand(-120, -40), rand(0.7, 1.1), cell * rand(0.8, 1.2), 9, 200, 1.2);
    if (Math.random() < 0.12 * power) {
      const c = 1 + Math.floor(Math.random() * 7);
      for (let k = 0; k < (q >= 1 ? 18 : 9); k++) {
        const a = (k / (q >= 1 ? 18 : 9)) * Math.PI * 2;
        P.spawn(P_SPARK, cx, cy - cell, Math.cos(a) * 380, Math.sin(a) * 380, rand(0.9, 1.2), cell * 0.6, c, 300, 1.5);
      }
    }
  },
};

export const EFFECT_IDS = Object.keys(RECIPES);

// Kiçik önizləmələr üçün sürət/cazibə miqyası (oyunda k = 1): təkrar istifadə olunan obyekt — zibil yaratmır
const scaled = {
  P: null,
  k: 1,
  spawn(type, x, y, vx, vy, life, size, color, grav = 0, drag = 0, vr = 0) {
    const k = this.k;
    this.P.spawn(type, x, y, vx * k, vy * k, life, size, color, grav * k, drag, vr);
  },
};

export function burst(effect, P, cx, cy, cell, color, power = 1, q = 1, scale = 1) {
  const fn = RECIPES[effect] || RECIPES.classic;
  if (scale === 1) return fn(P, cx, cy, cell, color, power, q);
  scaled.P = P;
  scaled.k = scale;
  fn(scaled, cx, cy, cell, color, power, q);
}
