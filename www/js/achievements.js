// Uğurlar: göstəricilərə görə açılır, mükafatı (kristal + XP) əllə alınır.
// Açılan (au) və alınan (ac) uğurlar cihazlar arasında sinxronlaşır (sync-merge.js).
import { ACHIEVEMENT_GROUPS } from './config.js';

export function achId(group, tierIndex) {
  return `${group}_${tierIndex + 1}`;
}

// Saf funksiya: göstəricilər + vəziyyət → uğurlar siyahısı
export function evaluate(metrics, unlocked, claimed, groups = ACHIEVEMENT_GROUPS) {
  const out = [];
  for (const g of groups) {
    const value = Number(metrics[g.metric]) || 0;
    g.tiers.forEach(([goal, coins, xp], i) => {
      const id = achId(g.id, i);
      const isUnlocked = unlocked.has(id) || value >= goal;
      out.push({ id, group: g.id, icon: g.icon, color: g.color || '#9a78ff', tier: i + 1, tiers: g.tiers.length, goal, coins, xp, value, reached: value >= goal, unlocked: isUnlocked, claimed: claimed.has(id) });
    });
  }
  return out;
}

// Yeni açılmalı olanlar (göstərici hədəfə çatıb, amma hələ "açılmış" qeyd olunmayıb)
export function newlyReached(list, unlocked) {
  return list.filter((a) => a.reached && !unlocked.has(a.id));
}

// Qrup üzrə xülasə: hansı səviyyədədir, növbəti hədəf
export function groupSummary(list) {
  const groups = new Map();
  for (const a of list) {
    if (!groups.has(a.group)) groups.set(a.group, []);
    groups.get(a.group).push(a);
  }
  return [...groups.entries()].map(([id, items]) => {
    const claimable = items.filter((a) => a.unlocked && !a.claimed);
    const next = items.find((a) => !a.unlocked) || null;
    const done = items.filter((a) => a.unlocked).length;
    return { id, icon: items[0].icon, color: items[0].color, items, claimable, next, done, total: items.length, value: items[0].value };
  });
}
