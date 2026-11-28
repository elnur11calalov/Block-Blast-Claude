// Uğurlar xidməti: göstəriciləri izləyir, yeni açılanları bildirir, mükafatı rewards.js ilə verir
import { progress } from '../progress.js';
import { rewards } from './rewards.js';
import { evaluate, newlyReached, groupSummary } from '../achievements.js';

function metrics() {
  const st = progress.stats;
  const v = progress.m.view();
  return {
    games: st.games,
    best: progress.best,
    lines: st.lines,
    bestCombo: st.bestCombo,
    maxLines: st.maxLines,
    perfect: st.perfect,
    dailyDays: progress.dailyDays(),
    loginStreak: v.dl.streak,
    level: progress.level,
    themes: v.th.size,
    hours: Math.floor((st.time || 0) / 3600),
    friends: st.friends || 0,
    sounds: progress.soundCount(),
    decor: progress.ownedCount('board') - 1 + (progress.ownedCount('effect') - 1),
    weekly: st.weekly || 0,
    stars: progress.advTotalStars(),
  };
}

class Achievements {
  constructor() {
    this.listeners = new Set();
    this._t = 0;
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(type, data) {
    for (const fn of this.listeners) fn(type, data);
  }

  list() {
    const v = progress.m.view();
    return evaluate(metrics(), v.au, v.ac);
  }

  summary() {
    return groupSummary(this.list());
  }

  readyCount() {
    return this.list().filter((a) => a.unlocked && !a.claimed).length;
  }

  // Yeni çatılan hədəfləri "açılmış" kimi qeyd et (bir dəfə bildiriş)
  check() {
    const v = progress.m.view();
    const fresh = newlyReached(evaluate(metrics(), v.au, v.ac), v.au);
    for (const a of fresh) progress.unlockAch(a.id);
    if (fresh.length) this._emit('unlocked', fresh);
    return fresh;
  }

  schedule() {
    clearTimeout(this._t);
    this._t = setTimeout(() => this.check(), 600);
  }

  claim(id) {
    const a = this.list().find((x) => x.id === id);
    if (!a || !a.unlocked || a.claimed) return null;
    if (!progress.claimAch(id)) return null;
    rewards.grant('achievement:' + id, { coins: a.coins });
    if (a.xp) progress.addXp(a.xp);
    this._emit('claimed', a);
    return a;
  }

  init() {
    progress.on((type) => {
      if (type === 'changed' || type === 'cloud') this.schedule();
    });
    this.schedule();
  }
}

export const achievements = new Achievements();
