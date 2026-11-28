// Liderbord (bu ay / hər zaman / dostlar) və geniş statistika ekranı
import { ICON, avatarHTML, GOOGLE_G } from './icons.js';
import { t, fmt } from './i18n.js';
import { progress } from './progress.js';
import { audio } from './audio.js';
import { haptics } from './haptics.js';
import { leaderboard, SocialError } from './services/leaderboard.js';
import { achievements } from './services/achievements.js';
import { monthBoard, dayBoard, CODE_LEN } from './social.js';
import { dailyKey } from './generator.js';
import { $, el, tap, esc } from './dom.js';

const BAR = '#9a78ff'; // validasiyadan keçib: tünd fonda parlaqlıq zolağı + 3:1 kontrast
const BEST = '#ffcf4a';

function compact(v) {
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (v >= 1e4) return Math.round(v / 1e3) + 'K';
  return fmt(v);
}
function niceCeil(v) {
  if (v <= 10) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
function mmss(sec) {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
function ago(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 3600) return t('minAgo', { n: Math.max(1, Math.floor(s / 60)) });
  if (s < 86400) return t('hourAgo', { n: Math.floor(s / 3600) });
  return t('dayAgo', { n: Math.floor(s / 86400) });
}

// ─── Son oyunlar qrafiki (sütunlar + rekord xətti), SVG ───
function drawRecentChart(wrap, games, best) {
  const svgBox = $('.rc-svg', wrap);
  const tip = $('.rc-tip', wrap);
  const W = Math.max(240, svgBox.clientWidth || 320);
  const H = 140;
  const padL = 34;
  const padR = 8;
  const padT = 22;
  const padB = 8;
  const n = games.length;
  const maxV = Math.max(best, ...games.map((g) => g.s), 1);
  const yMax = niceCeil(maxV);
  const plotH = H - padT - padB;
  const y = (v) => padT + plotH * (1 - v / yMax);
  const slot = (W - padL - padR) / n;
  const bw = Math.min(24, Math.max(3, slot - 2));
  const base = y(0);
  let bars = '';
  let hits = '';
  games.forEach((g, i) => {
    const x = padL + slot * i + (slot - bw) / 2;
    const top = y(g.s);
    const h = base - top;
    const r = Math.min(4, bw / 2, h);
    if (h > 0.5) bars += `<path d="M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${base}Z" fill="${BAR}" data-i="${i}"/>`;
    hits += `<rect x="${padL + slot * i}" y="${padT - 6}" width="${slot}" height="${plotH + 6}" fill="transparent" data-i="${i}"/>`;
  });
  const by = y(best);
  const last = games[n - 1];
  const lx = padL + slot * (n - 1) + slot / 2;
  const showLast = last && Math.abs(y(last.s) - by) > 12;
  svgBox.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('st_recent', { n }))}">
    <line x1="${padL}" x2="${W - padR}" y1="${base}" y2="${base}" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
    <text x="${padL - 6}" y="${base}" text-anchor="end" dominant-baseline="middle" class="rc-tick">0</text>
    <text x="${padL - 6}" y="${padT}" text-anchor="end" dominant-baseline="middle" class="rc-tick">${compact(yMax)}</text>
    <g class="rc-bars">${bars}</g>
    ${best > 0 ? `<line x1="${padL}" x2="${W - padR}" y1="${by}" y2="${by}" stroke="${BEST}" stroke-width="1.5"/>
    <text x="${W - padR}" y="${by - 6}" text-anchor="end" class="rc-label">${esc(t('chart_best'))} ${fmt(best)}</text>` : ''}
    ${showLast ? `<text x="${Math.min(W - padR, Math.max(padL, lx))}" y="${y(last.s) - 6}" text-anchor="${lx > W - 40 ? 'end' : 'middle'}" class="rc-label">${compact(last.s)}</text>` : ''}
    <g class="rc-hits">${hits}</g>
  </svg>`;
  const svg = $('svg', svgBox);
  let hovered = -1;
  const show = (i) => {
    if (i === hovered) return;
    hovered = i;
    svg.querySelectorAll('.rc-bars path').forEach((p) => p.classList.toggle('on', +p.dataset.i === i));
    if (i < 0) {
      tip.hidden = true;
      return;
    }
    const g = games[i];
    tip.innerHTML = '';
    const v = document.createElement('b');
    v.textContent = fmt(g.s);
    const d = document.createElement('span');
    d.textContent = `${t('st_linesN', { n: g.l })} · ${mmss(g.d)} · ${ago(g.t)}`;
    tip.append(v, d);
    tip.hidden = false;
    const x = padL + slot * i + slot / 2;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(W - tw, x - tw / 2)) + 'px';
  };
  const pick = (e) => {
    const r = svg.getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - padL) / slot);
    show(i >= 0 && i < n ? i : -1);
  };
  svg.addEventListener('pointerdown', pick);
  svg.addEventListener('pointermove', (e) => e.pointerType === 'mouse' || e.buttons ? pick(e) : 0);
  svg.addEventListener('pointerleave', () => show(-1));
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const TIER_CLS = ['t1', 't2', 't3', 't4', 't4'];

function achName(a) {
  return `${t('ach_' + a.group)} ${ROMAN[a.tier - 1]}`;
}

const methods = {
  // ─── Uğurlar: kolleksiya + qruplar ───
  openAchievements() {
    const body = el(`<div class="ach"></div>`);
    const render = () => {
      const list = achievements.list();
      const groups = achievements.summary();
      const unlocked = list.filter((a) => a.unlocked).length;
      body.innerHTML = `
        <div class="ach-head"><b>${t('achProgress', { a: unlocked, b: list.length })}</b>
          <div class="xp"><i style="width:${(unlocked / list.length) * 100}%"></i></div></div>
        <h3>${t('achCollection')}</h3>
        <div class="ach-medals">${list
          .map((a) => `<span class="medal ${TIER_CLS[a.tier - 1]}${a.unlocked ? '' : ' locked'}" title="${esc(achName(a))}">${ICON[a.icon] || ICON.star}</span>`)
          .join('')}</div>
        <div class="ach-groups">${groups
          .map((g) => {
            const cur = g.claimable[0] || g.next || g.items[g.items.length - 1];
            // Alına bilən uğurda zolaq həmin uğurun hədəfini göstərir (dolu)
            const target = g.claimable.length ? cur : g.next;
            const pct = target ? Math.min(100, (g.value / target.goal) * 100) : 100;
            const pips = g.items.map((a) => `<i class="${a.unlocked ? 'on ' + TIER_CLS[a.tier - 1] : ''}"></i>`).join('');
            const action = g.claimable.length
              ? `<button class="m-claim" data-id="${cur.id}">${ICON.gem}<span>${cur.coins}</span></button>`
              : g.next
                ? `<span class="ach-reward">${ICON.gem}${g.next.coins}</span>`
                : `<span class="ach-done">${ICON.check}</span>`;
            return `<div class="ach-row${g.claimable.length ? ' ready' : ''}">
              <span class="medal ${TIER_CLS[cur.tier - 1]}${cur.unlocked ? '' : ' locked'}">${ICON[g.icon] || ICON.star}</span>
              <div class="ach-main"><b>${esc(achName(cur))}</b><small>${t('achd_' + g.id, { n: fmt(cur.goal) })}</small>
                <div class="ach-bar"><i style="width:${pct}%"></i><span>${target ? `${fmt(Math.min(g.value, target.goal))} / ${fmt(target.goal)}` : t('achAllDone')}</span></div>
                <div class="ach-pips">${pips}</div></div>
              ${action}
            </div>`;
          })
          .join('')}</div>`;
      body.querySelectorAll('.m-claim').forEach((b) =>
        tap(b, () => {
          const a = achievements.claim(b.dataset.id);
          if (!a) return;
          audio.reward();
          haptics.success();
          this.flyCoins(b, 6);
          render();
          this._updateHome && this._updateHome();
          if (this._profileBody) this._renderProfile();
        })
      );
    };
    render();
    this.modal({ title: t('achievements'), body, cls: 'ach-modal' });
  },

  // Yeni açılan uğurlar üçün bildiriş
  achievementToast(list) {
    if (!list || !list.length) return;
    if (list.length > 2) this.toast(t('achUnlockedN', { n: list.length }), 'trophy');
    else list.forEach((a, i) => setTimeout(() => this.toast(t('achUnlocked', { name: esc(achName(a)) }), 'trophy'), i * 900));
    audio.levelUp();
    haptics.success();
    this._updateHome && this._updateHome();
  },

  // ─── Geniş statistika ───
  openStats() {
    const s = progress.stats;
    const games = progress.recentGames();
    const avg = s.games ? Math.round(s.totalScore / s.games) : 0;
    const h = Math.floor(s.time / 3600);
    const m = Math.floor((s.time % 3600) / 60);
    const clearRate = s.moves ? Math.round((s.clears / s.moves) * 100) : 0;
    const avgLines = s.games ? (s.lines / s.games).toFixed(1) : '0';
    const avgTime = s.games ? mmss(s.time / s.games) : '0:00';
    const tile = (k, v, cls = '') => `<div class="st ${cls}"><span>${t(k)}</span><b>${v}</b></div>`;
    const body = el(`<div class="stats2">
      <div class="st hero"><span>${t('st_best')}</span><b>${fmt(progress.best)}</b></div>
      <section class="rc">
        <h3>${t('st_recent', { n: games.length || 30 })}</h3>
        ${
          games.length
            ? `<div class="rc-chart"><div class="rc-svg"></div><div class="rc-tip" hidden></div></div>
               <details class="rc-table"><summary>${t('st_table')}</summary><table><thead><tr><th>${t('st_when')}</th><th>${t('score')}</th><th>${t('st_maxLinesGameShort')}</th><th>${t('st_timeShort')}</th></tr></thead><tbody>
               ${games
                 .slice()
                 .reverse()
                 .map((g) => `<tr><td>${ago(g.t)}</td><td>${fmt(g.s)}</td><td>${g.l}</td><td>${mmss(g.d)}</td></tr>`)
                 .join('')}</tbody></table></details>`
            : `<p class="rc-empty">${t('st_recentEmpty')}</p>`
        }
      </section>
      <h3>${t('st_general')}</h3>
      <div class="st-grid">
        ${tile('st_games', fmt(s.games))}
        ${tile('st_total', compact(s.totalScore))}
        ${tile('st_avg', fmt(avg))}
        ${tile('st_time', h ? `${h}h ${m}m` : `${m}m`)}
      </div>
      <h3>${t('st_records')}</h3>
      <div class="st-grid">
        ${tile('st_combo', 'x' + (s.bestCombo || 0))}
        ${tile('st_maxLines', s.maxLines || 0)}
        ${tile('st_maxLinesGame', fmt(s.maxLinesGame || 0))}
        ${tile('st_longest', fmt(s.longestGame || 0))}
      </div>
      <h3>${t('st_style')}</h3>
      <div class="st-grid">
        ${tile('st_lines', fmt(s.lines))}
        ${tile('st_avgLines', avgLines)}
        ${tile('st_clearRate', clearRate + '%')}
        ${tile('st_avgTime', avgTime)}
        ${tile('st_perfect', fmt(s.perfect))}
        ${tile('st_blocks', compact(s.blocks))}
      </div>
    </div>`);
    this.modal({ title: t('stats'), body, cls: 'stats-modal' });
    if (games.length) requestAnimationFrame(() => drawRecentChart($('.rc-chart', body), games, progress.best));
  },

  // ─── Liderbord ───
  openLeaderboard(tab = 'month', prefillCode = '') {
    const body = el(`<div class="lb">
      <div class="seg lb-tabs" role="tablist">
        <button data-tab="day">${t('lb_day')}</button>
        <button data-tab="month">${t('lb_month')}</button>
        <button data-tab="all">${t('lb_all')}</button>
        <button data-tab="friends">${t('lb_friends')}</button>
      </div>
      <div class="lb-body"></div>
    </div>`);
    const content = $('.lb-body', body);
    this._lb = { tab, content, prefillCode, token: 0 };
    body.querySelectorAll('.lb-tabs button').forEach((b) =>
      tap(b, () => {
        this._lb.tab = b.dataset.tab;
        this._lbLoad();
      })
    );
    this.modal({ title: t('leaderboard'), body, cls: 'lb-modal', onClose: () => (this._lb = null) });
    this._lbLoad();
  },

  async _lbLoad() {
    const st = this._lb;
    if (!st) return;
    const token = ++st.token;
    const tab = st.tab;
    st.content.closest('.lb').querySelectorAll('.lb-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const board = tab === 'day' ? dayBoard(dailyKey()) : tab === 'month' ? monthBoard() : 'all';
    const cached = tab === 'friends' ? leaderboard.cached('friends:' + progress.owner) : leaderboard.cached(board);
    if (tab === 'friends' && !leaderboard.canWrite) {
      st.content.innerHTML = this._lbGuest(t('fr_signin'));
      this._bindLbGuest(st.content);
      return;
    }
    st.content.innerHTML = cached ? this._lbHtml(tab, cached, true) : `<div class="lb-loading"><i class="spin"></i></div>`;
    if (cached) this._bindLb(st.content, tab, cached);
    try {
      const data = tab === 'friends' ? await leaderboard.friendsBoard() : await leaderboard.top(board);
      if (!this._lb || token !== st.token) return;
      st.content.innerHTML = this._lbHtml(tab, data, false);
      this._bindLb(st.content, tab, data);
    } catch (e) {
      if (!this._lb || token !== st.token) return;
      if (!cached) {
        st.content.innerHTML = `<div class="lb-msg"><p>${e instanceof SocialError && e.kind === 'network' ? t('netError') : t('lb_error')}</p>
          <button class="btn secondary" data-act="retry">${ICON.restart}<span>${t('lb_retry')}</span></button></div>`;
        tap($('[data-act="retry"]', st.content), () => this._lbLoad());
      }
    }
  },

  _lbGuest(text) {
    return `<div class="lb-cta"><p>${text}</p><button class="btn-google" data-act="signin">${GOOGLE_G}<span>${t('signInGoogle')}</span></button></div>`;
  },

  _bindLbGuest(root) {
    const b = $('[data-act="signin"]', root);
    if (b)
      tap(b, async (e) => {
        await this.doSignIn(e.currentTarget);
        if (!progress.isGuest) this._lbLoad();
      });
  },

  _lbRow(r, i, meUid, removable) {
    const rank = i + 1;
    const medal = rank <= 3 ? ` m${rank}` : '';
    const me = r.uid === meUid;
    return `<li class="lb-row${me ? ' me' : ''}" data-uid="${esc(r.uid)}">
      <span class="lb-rank${medal}">${rank}</span>
      ${avatarHTML(r.avatar, r.photo, 'sm')}
      <span class="lb-name">${esc(r.name)}${me ? ` <em>${t('lb_you')}</em>` : ''}</span>
      <b class="lb-score">${fmt(r.score)}</b>
      ${removable && !me ? `<button class="lb-x" data-rm="${esc(r.uid)}" data-name="${esc(r.name)}" aria-label="${esc(t('fr_remove'))}">${ICON.close}</button>` : ''}
    </li>`;
  },

  _lbHtml(tab, data, loading) {
    const meUid = leaderboard.uid;
    const rows = data.rows || [];
    let html = '';
    if (data.offline) html += `<p class="lb-note">${t('lb_offline')}</p>`;
    if (tab !== 'friends' && !leaderboard.canWrite) html += this._lbGuest(t('lb_guestCta'));
    if (tab === 'friends') {
      html += `<div class="fr-card">
        <div class="fr-code"><span>${t('fr_code')}</span><b class="fr-code-val">…</b></div>
        <div class="fr-actions">
          <button class="btn secondary" data-act="copy">${ICON.copy}<span>${t('dg_copy')}</span></button>
          <button class="btn secondary" data-act="share">${ICON.share}<span>${t('fr_share')}</span></button>
        </div>
        <div class="fr-add"><input class="fr-input" maxlength="${CODE_LEN + 2}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(t('fr_addPh'))}">
          <button class="btn primary" data-act="add">${ICON.plus}<span>${t('fr_add')}</span></button></div>
      </div>`;
      if (rows.length <= 1) html += `<p class="lb-note">${t('fr_empty')}</p>`;
    }
    if (!rows.length) html += tab === 'friends' ? '' : `<p class="lb-empty">${t('lb_empty')}</p>`;
    else html += `<ol class="lb-list${loading ? ' loading' : ''}">${rows.map((r, i) => this._lbRow(r, i, meUid, tab === 'friends')).join('')}</ol>`;
    if (tab !== 'friends' && leaderboard.canWrite) {
      if (data.me && data.me.rank > rows.length) html += `<div class="lb-mine"><span>${t('lb_yourRank')}</span>${this._lbRow(data.me.row, data.me.rank - 1, meUid, false).replace('<li', '<div').replace('</li>', '</div>')}</div>`;
      else if (!data.me) html += `<p class="lb-note">${t('lb_notRanked')}</p>`;
    }
    return html;
  },

  _bindLb(root, tab, data) {
    this._bindLbGuest(root);
    if (tab !== 'friends') return;
    const codeEl = $('.fr-code-val', root);
    let code = null;
    leaderboard
      .myCode()
      .then((c) => {
        code = c;
        if (codeEl.isConnected) codeEl.textContent = c;
      })
      .catch(() => {
        if (codeEl.isConnected) codeEl.textContent = '—';
      });
    const shareText = () => t('fr_shareText', { code });
    tap($('[data-act="copy"]', root), async () => {
      if (!code) return;
      await copyText(code);
      this.toast(t('dg_copied'), 'check');
    });
    tap($('[data-act="share"]', root), async () => {
      if (!code) return;
      const text = shareText();
      const C = window.Capacitor;
      try {
        const Share = C && C.isNativePlatform && C.isNativePlatform() && ((C.Plugins && C.Plugins.Share) || (C.registerPlugin && C.registerPlugin('Share')));
        if (Share) return void (await Share.share({ text, dialogTitle: t('fr_share') }));
        if (navigator.share) return void (await navigator.share({ text }));
      } catch {
        /* ləğv edildi və ya dəstəklənmir */
      }
      await copyText(text);
      this.toast(t('dg_copied'), 'check');
    });
    const input = $('.fr-input', root);
    if (this._lb && this._lb.prefillCode) {
      input.value = this._lb.prefillCode;
      this._lb.prefillCode = '';
    }
    const add = async () => {
      const btn = $('[data-act="add"]', root);
      btn.disabled = true;
      try {
        const name = await leaderboard.addFriend(input.value);
        progress.stat('friends', 1);
        audio.reward();
        haptics.success();
        this.toast(t('fr_added', { name: esc(name) }), 'check');
        this._lbLoad();
      } catch (e) {
        const kind = e instanceof SocialError ? e.kind : 'failed';
        const key = { invalid: 'fr_invalid', notfound: 'fr_notfound', self: 'fr_self', exists: 'fr_exists', limit: 'fr_limit', network: 'netError' }[kind] || 'lb_error';
        this.toast(t(key));
        input.classList.remove('shake');
        void input.offsetWidth;
        input.classList.add('shake');
        haptics.light();
      } finally {
        btn.disabled = false;
      }
    };
    tap($('[data-act="add"]', root), add);
    input.addEventListener('keydown', (e) => e.key === 'Enter' && add());
    root.querySelectorAll('.lb-x').forEach((b) =>
      tap(b, () =>
        this.confirm(t('fr_removeConfirm', { name: esc(b.dataset.name) }), async () => {
          try {
            await leaderboard.removeFriend(b.dataset.rm);
            this._lbLoad();
          } catch {
            this.toast(t('netError'));
          }
        })
      )
    );
  },
};

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* dəstəklənmir */
    }
    ta.remove();
  }
}

export function installSocialUI(UI) {
  Object.assign(UI.prototype, methods);
}
