// Səyahət: xəritə ekranı, səviyyə girişi, oyun içi HUD, qələbə və məğlubiyyət pəncərələri
import { ICON, ACH_ICON } from './icons.js';
import { t, fmt } from './i18n.js';
import { progress } from './progress.js';
import { audio } from './audio.js';
import { haptics } from './haptics.js';
import { rewards } from './services/rewards.js';
import { THEME_BY_ID } from './config.js';
import { getLevel, WORLDS, LEVELS_PER_WORLD, TOTAL_LEVELS, WORLD_COINS, worldIndex } from './levels.js';
import { goalState, starThresholds, CHEST_STARS, chestReward } from './adventure.js';
import { EXTRA_MOVES } from './game-adv.js';
import { $, el, tap, esc } from './dom.js';

// ─── Hədəf ikonları ───
const S = (b) => `<svg viewBox="0 0 24 24" aria-hidden="true">${b}</svg>`;
function gemSvg(col) {
  return S(
    `<path d="M6.5 4h11l4 5.5L12 21 2.5 9.5z" fill="${col}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><path d="M2.5 9.5h19M8.8 9.5 12 21l3.2-11.5M6.5 4l2.3 5.5L12 4l3.2 5.5L17.5 4" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1" stroke-linejoin="round"/>`
  );
}
const GOAL_ICON = {
  ice: S('<rect x="3" y="3" width="18" height="18" rx="4" fill="#bfe9ff" stroke="#fff" stroke-width="1.8"/><path d="M6 13 13 6M8 17l9-9" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>'),
  stone: S('<path d="M4 8 8 3.5h8L20.5 8l.5 8-4.5 4.5h-9L3 16z" fill="#9aa0ad" stroke="#3b3f4a" stroke-width="1.4" stroke-linejoin="round"/><circle cx="9" cy="12" r="1.4" fill="#4a4e5a"/><circle cx="15" cy="9" r="1" fill="#4a4e5a"/><path d="M5 9h14" stroke="#fff" stroke-opacity=".35" stroke-width="1.6"/>'),
  bomb: S('<circle cx="11" cy="14" r="7" fill="#2a2b38" stroke="#0d0d14" stroke-width="1"/><path d="M15 8.5 17 6.5" stroke="#3a3b4a" stroke-width="2.6"/><path d="M17 6.5c1-1.6 2.6-1.8 3.5-.8" stroke="#c8a46a" stroke-width="1.6" fill="none"/><circle cx="21" cy="5" r="1.6" fill="#ffd23f"/><ellipse cx="8.5" cy="11" rx="2" ry="1.2" fill="#fff" opacity=".35" transform="rotate(-35 8.5 11)"/>'),
  lines: ACH_ICON.lines,
  score: ICON.star,
};
function goalIcon(g, colorOf) {
  if (g.t === 'gem') return gemSvg(colorOf(g.c));
  return GOAL_ICON[g.t] || ICON.star;
}
function goalText(g) {
  return t('g_' + g.t, { n: fmt(g.n) });
}
const STAR = ICON.star;
function starsHTML(n, cls = '') {
  return `<span class="stars3 ${cls}">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
}

const methods = {
  // ─── Ana menyuda rejim kartları: Səyahət + Gündəlik çağırış ───
  _homeJourney() {
    const cur = Math.min(TOTAL_LEVELS, progress.advCurrent());
    const stars = progress.advTotalStars();
    const ready = this._advChestsReady() + this._advWorldsReady().length;
    return `<button class="mode-card mc-journey" id="btnJourney">
      <span class="mc-ic">${ICON.flag}</span>
      <span class="mc-txt"><b>${t('journey')}</b><small>${t('levelShort', { n: cur })} · ★${fmt(stars)}</small></span>
      ${ready ? `<em class="dot">${ready}</em>` : ''}
    </button>`;
  },

  _colorOf(c) {
    return this.game && this.game.renderer && this.game.renderer.theme ? this.game.renderer.colorOf(c) : '#4fd9ff';
  },

  _advChestsReady() {
    const total = Math.floor(progress.advTotalStars() / CHEST_STARS);
    let n = 0;
    for (let k = 0; k < total; k++) if (!progress.advChestClaimed(k)) n++;
    return n;
  },

  _advWorldsReady() {
    const out = [];
    for (let w = 0; w < WORLDS.length; w++) {
      const last = (w + 1) * LEVELS_PER_WORLD;
      if (progress.advMaxLevel() >= last && !progress.advWorldClaimed(w + 1)) out.push(w);
    }
    return out;
  },

  // ─── Xəritə ───
  openJourney() {
    this.showScreen('journey');
  },

  renderJourney() {
    const root = $('#journey');
    const cur = Math.min(TOTAL_LEVELS, progress.advCurrent());
    const W = Math.min(window.innerWidth, 480);
    const STEP = 92;
    const BANNER = 150;
    const PAD = 30;
    // düyünlərin mövqeyi (aşağıdan yuxarı)
    const pos = [];
    let y = PAD;
    const bands = [];
    // hər dünya: əvvəlcə "qapı" (dünya kartı), sonra 15 səviyyə — xəritə aşağıdan yuxarı gedir
    for (let w = 0; w < WORLDS.length; w++) {
      const y0 = y - 20;
      const by = y + BANNER / 2 - 20;
      y += BANNER;
      for (let k = 0; k < LEVELS_PER_WORLD; k++) {
        const n = w * LEVELS_PER_WORLD + k + 1;
        const x = W / 2 + Math.sin(n * 0.72) * W * 0.27;
        pos.push({ n, x, y });
        y += STEP;
      }
      bands.push({ w, y0, y1: y - 20, by });
    }
    const H = y + 40;
    const top = (yy) => H - yy;
    // yol (SVG)
    let d = '';
    pos.forEach((p, i) => {
      const yy = top(p.y);
      if (!i) d += `M${p.x.toFixed(1)} ${yy.toFixed(1)}`;
      else {
        const q = pos[i - 1];
        const my = (top(q.y) + yy) / 2;
        d += ` C${q.x.toFixed(1)} ${my.toFixed(1)} ${p.x.toFixed(1)} ${my.toFixed(1)} ${p.x.toFixed(1)} ${yy.toFixed(1)}`;
      }
    });
    const curP = pos[cur - 1] || pos[pos.length - 1];
    const doneLen = Math.max(0, cur - 1);
    const bandsHTML = bands
      .map((b) => {
        const th = THEME_BY_ID[WORLDS[b.w].theme];
        return `<div class="jr-band" style="top:${top(b.y1)}px;height:${b.y1 - b.y0}px;--b1:${th.bg[0]};--b2:${th.bg[1]};--b3:${th.orbs[0]};--b4:${th.orbs[1]}"></div>`;
      })
      .join('');
    const worldsHTML = bands
      .map((b) => {
        const wd = WORLDS[b.w];
        const first = b.w * LEVELS_PER_WORLD + 1;
        let st = 0;
        for (let n = first; n < first + LEVELS_PER_WORLD; n++) st += progress.advStars(n);
        const open = cur >= first;
        const done = progress.advMaxLevel() >= first + LEVELS_PER_WORLD - 1;
        const claimed = progress.advWorldClaimed(wd.id);
        const [rk, rid] = wd.reward;
        const rname = t({ board: 'b_', effect: 'e_' }[rk] + rid);
        return `<div class="jr-world ${open ? '' : 'locked'}" style="top:${top(b.by) - 40}px">
          <div class="jw-head"><em>${t('worldN', { n: wd.id })}</em><b>${t('wn_' + wd.id)}</b></div>
          <div class="jw-row"><span class="jw-stars">★ ${st}/${LEVELS_PER_WORLD * 3}</span>
            ${
              done && !claimed
                ? `<button class="jw-claim" data-w="${b.w}">${ICON.gift}<span>${t('collect')}</span></button>`
                : `<span class="jw-reward ${claimed ? 'got' : ''}">${claimed ? ICON.check : ICON.gift}<span>${esc(rname)}</span></span>`
            }</div>
        </div>`;
      })
      .join('');
    const nodesHTML = pos
      .map((p) => {
        const lv = getLevel(p.n);
        const stars = progress.advStars(p.n);
        const state = p.n < cur || stars ? 'done' : p.n === cur ? 'cur' : 'lock';
        const kind = lv.boss ? 'boss' : lv.hard ? 'hard' : '';
        return `<button class="jn s-${state} ${kind}" data-n="${p.n}" style="left:${p.x}px;top:${top(p.y)}px">
          ${lv.boss ? `<i class="jn-crown">${ICON.crown}</i>` : ''}
          <b>${state === 'lock' ? ICON.lock : p.n}</b>
          ${state === 'done' ? starsHTML(stars, 'sm') : ''}
        </button>`;
      })
      .join('');
    const chests = this._advChestsReady();
    const total = progress.advTotalStars();
    const nextChest = (Math.floor(total / CHEST_STARS) + 1) * CHEST_STARS;
    root.innerHTML = `
      <div class="jr-top">
        <button class="icon-btn jr-back" aria-label="${esc(t('home'))}">${ICON.home}</button>
        <h2>${ICON.flag}<span>${t('journey')}</span></h2>
        <div class="jr-starchip">${STAR}<b>${fmt(total)}</b></div>
      </div>
      <div class="jr-scroll"><div class="jr-map" style="height:${H}px">
        ${bandsHTML}
        <svg class="jr-path" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${d}" class="p-all"/><path d="${d}" class="p-done" style="--len:${doneLen}"/></svg>
        ${worldsHTML}
        ${nodesHTML}
      </div></div>
      <div class="jr-bottom">
        <button class="jr-chest ${chests ? 'ready' : ''}">
          <span class="jc-ic">${ACH_ICON.weekly}</span>
          <span class="jc-txt"><b>${t('starChest')}</b><small>${chests ? t('chestReady') : t('starChestNext', { a: total, b: nextChest })}</small>
            <i class="jc-bar"><i style="width:${((total % CHEST_STARS) / CHEST_STARS) * 100}%"></i></i></span>
          ${chests ? `<em class="dot">${chests}</em>` : ''}
        </button>
        <button class="btn-play jr-play">${ICON.play}<span>${t('levelShort', { n: cur })}</span></button>
      </div>`;
    // tamamlanan yolun uzunluğu (SVG)
    const pd = $('.p-done', root);
    const pa = $('.p-all', root);
    if (pd && pa && pa.getTotalLength) {
      const total2 = pa.getTotalLength();
      // cari düyünə qədər olan hissə: aşağıdan yuxarı (yol 1-ci səviyyədən başlayır)
      const frac = Math.max(0, Math.min(1, (cur - 1) / (pos.length - 1)));
      pd.style.strokeDasharray = `${total2 * frac} ${total2}`;
    }
    tap($('.jr-back', root), () => this.handlers.home());
    tap($('.jr-play', root), () => this.openLevelIntro(cur));
    tap($('.jr-chest', root), () => this.openStarChest());
    root.querySelectorAll('.jn').forEach((b) =>
      tap(b, () => {
        const n = +b.dataset.n;
        if (n > cur) {
          this.toast(t('advLocked'));
          haptics.light();
          return;
        }
        this.openLevelIntro(n);
      })
    );
    root.querySelectorAll('.jw-claim').forEach((b) => tap(b, () => this.claimWorld(+b.dataset.w)));
    // cari səviyyəyə sürüşdür
    const sc = $('.jr-scroll', root);
    requestAnimationFrame(() => {
      sc.scrollTop = top(curP.y) - sc.clientHeight * 0.55;
    });
  },

  // Dünya mükafatı: kolleksiya elementi (artıq varsa — kristal) + kristal
  claimWorld(w) {
    const wd = WORLDS[w];
    if (!wd || !progress.claimAdvWorld(wd.id)) return;
    const [kind, id] = wd.reward;
    let text;
    if (!progress.owns(kind, id)) {
      progress.m.unlock(kind, id);
      progress.save();
      progress.emit(kind);
      progress.emit('changed');
      rewards.grant('adv_world', { coins: WORLD_COINS });
      text = t('unlockedItem', { name: t({ board: 'b_', effect: 'e_' }[kind] + id) });
    } else {
      rewards.grant('adv_world', { coins: WORLD_COINS * 2 });
      text = `+${WORLD_COINS * 2}`;
    }
    audio.record();
    haptics.success();
    this.toast(`${t('worldDone')} ${text}`, 'gift');
    this.renderJourney();
  },

  openStarChest() {
    const total = Math.floor(progress.advTotalStars() / CHEST_STARS);
    let k = -1;
    for (let i = 0; i < total; i++)
      if (!progress.advChestClaimed(i)) {
        k = i;
        break;
      }
    if (k < 0) {
      this.toast(t('starChestNext', { a: progress.advTotalStars(), b: (total + 1) * CHEST_STARS }));
      return;
    }
    const r = chestReward(k);
    if (!progress.claimAdvChest(k)) return;
    rewards.grant('adv_chest', r);
    audio.reward();
    haptics.success();
    const parts = [`${ICON.gem}${r.coins}`];
    for (const b of ['bomb', 'undo', 'refresh']) if (r[b]) parts.push(`${ICON[b]}×${r[b]}`);
    this.toast(`${t('chestOpened')} ${parts.join(' ')}`, 'gift');
    this.renderJourney();
    this.updateCoins();
  },

  // ─── Səviyyə girişi ───
  openLevelIntro(n) {
    // Açıq pəncərə varsa (məs. qələbə) — yeni pəncərə onun üstündə açılır, köhnəsi sonra götürülür
    if (this.hasModal()) return this.replaceModals(() => this._levelIntro(n), true);
    this._levelIntro(n);
  },

  _levelIntro(n) {
    const lv = getLevel(n);
    const stars = progress.advStars(n);
    const [s2, s3] = starThresholds(lv);
    const g = this.game;
    const saved = g && g.hasSave('adv') ? g.savedAdvLevel() : 0;
    const tag = lv.boss ? `<em class="li-tag boss">${ICON.crown}${t('boss')}</em>` : lv.hard ? `<em class="li-tag hard">${t('hard')}</em>` : '';
    const body = el(`<div class="li">
      <div class="li-head">${tag}${starsHTML(stars, 'lg')}</div>
      <div class="li-goals">${lv.goals
        .map((go) => `<div class="li-goal"><span class="lg-ic">${goalIcon(go, (c) => this._colorOf(c))}</span><b>${fmt(go.n)}</b><small>${goalText(go)}</small></div>`)
        .join('')}</div>
      <div class="li-moves">${ICON.motion}<b>${lv.moves}</b><span>${t('movesWord')}</span></div>
      <p class="li-rule">${starsHTML(3, 'xs')} ${t('starRule', { n: s3 })} · ${starsHTML(2, 'xs')} ${t('starRule', { n: s2 })}</p>
      ${lv.intro ? `<div class="li-tip"><span class="lt-ic">${GOAL_ICON[lv.intro] || ICON.star}</span><div><b>${t('tipNew')}</b><p>${t('tip_' + lv.intro)}</p></div></div>` : ''}
    </div>`);
    const buttons = [];
    if (saved === n) {
      buttons.push({ label: t('continue'), cls: 'primary big', icon: 'play', onClick: () => (this.handlers.playAdv(n, true), true) });
      buttons.push({ label: t('restart'), cls: 'secondary', icon: 'restart', onClick: () => (this.handlers.playAdv(n, false), true) });
    } else buttons.push({ label: t('play'), cls: 'primary big', icon: 'play', onClick: () => (this.handlers.playAdv(n, false), true) });
    buttons.push({ label: t('close'), cls: 'ghost' });
    this.modal({ title: t('levelN', { n }), body, cls: 'li-modal' + (lv.boss ? ' boss' : ''), buttons });
  },

  // ─── Oyun içi HUD ───
  updateAdvHud() {
    const g = this.game;
    const bar = $('#advBar');
    const lvEl = $('#advLevel');
    if (!g || g.mode !== 'adv' || !g.level) {
      if (bar) bar.hidden = true;
      if (lvEl) lvEl.hidden = true;
      return;
    }
    bar.hidden = false;
    lvEl.hidden = false;
    const lv = g.level;
    const lvTxt = t('levelN', { n: lv.n });
    if (lvEl.textContent !== lvTxt) lvEl.textContent = lvTxt;
    const mv = $('#advMoves');
    if (mv.textContent !== String(g.movesLeft)) {
      mv.textContent = g.movesLeft;
      mv.parentElement.classList.remove('tick');
      void mv.offsetWidth;
      mv.parentElement.classList.add('tick');
    }
    mv.parentElement.classList.toggle('low', g.movesLeft <= 3);
    $('#advMovesLbl').textContent = t('movesWord');
    const gs = goalState(lv, g.advC);
    const box = $('#advGoals');
    const key = gs.map((x) => `${x.t}${x.c || ''}`).join('|');
    if (box.dataset.k !== key) {
      box.dataset.k = key;
      box.innerHTML = gs
        .map((x, i) => `<span class="ag" data-i="${i}" data-t="${x.t}" data-c="${x.c || ''}"><i class="ag-ic">${goalIcon(x, (c) => this._colorOf(c))}</i><b></b></span>`)
        .join('');
    }
    gs.forEach((x, i) => {
      const chip = box.children[i];
      const b = $('b', chip);
      const txt = x.done ? '✓' : x.t === 'score' ? fmt(x.left) : String(x.left);
      if (b.textContent !== txt) b.textContent = txt;
      chip.classList.toggle('done', x.done);
    });
    const st = g.advStarsNow();
    $('#advStars')
      .querySelectorAll('i')
      .forEach((s, i) => {
        s.innerHTML = STAR;
        s.classList.toggle('on', i < st);
      });
  },

  // Toplanan element HUD-dakı hədəfə uçur
  advFly(kind, color, x, y) {
    const tmap = { 1: 'gem', 2: 'ice', 3: 'stone', 4: 'bomb' };
    const tt = tmap[kind];
    const chip = document.querySelector(`#advGoals .ag[data-t="${tt}"]${tt === 'gem' ? `[data-c="${color}"]` : ''}`);
    if (!chip) return;
    const b = chip.getBoundingClientRect();
    const ic = el(`<div class="adv-fly">${goalIcon({ t: tt, c: color }, (c) => this._colorOf(c))}</div>`);
    ic.style.transform = `translate(${x - 14}px, ${y - 14}px) scale(1)`;
    document.body.appendChild(ic);
    requestAnimationFrame(() => {
      ic.style.transform = `translate(${b.left + b.width / 2 - 14}px, ${b.top + b.height / 2 - 14}px) scale(0.7)`;
      ic.style.opacity = '0.4';
    });
    setTimeout(() => {
      ic.remove();
      chip.classList.remove('hit');
      void chip.offsetWidth;
      chip.classList.add('hit');
    }, 520);
  },

  // ─── Qələbə ───
  showAdvWin({ level, stars, prev, score, coins }) {
    const n = level.n;
    const worldDone = n % LEVELS_PER_WORLD === 0 && !progress.advWorldClaimed(WORLDS[worldIndex(n) % WORLDS.length].id);
    const body = el(`<div class="aw">
      <div class="aw-stars">${[1, 2, 3].map((i) => `<i class="${i <= stars ? 'on' : ''}" style="--d:${i * 0.35}s">${STAR}</i>`).join('')}</div>
      <div class="go-label">${t('score')}</div>
      <div class="go-score">${fmt(score)}</div>
      ${stars > prev && prev ? `<div class="aw-better">${t('advBetter')}</div>` : ''}
      ${coins > 0 ? `<div class="go-earned">${ICON.gem}<span>${t('earned', { n: coins })}</span></div>` : ''}
      ${worldDone ? `<div class="aw-world">${ICON.gift}<span>${t('worldDoneHint')}</span></div>` : ''}
      ${this._advChestsReady() ? `<div class="aw-world">${ACH_ICON.weekly}<span>${t('chestReady')}</span></div>` : ''}
    </div>`);
    const buttons = [];
    if (n < TOTAL_LEVELS) buttons.push({ label: t('nextLevel'), cls: 'primary big', icon: 'play', onClick: () => (this.betweenGames(() => this.openLevelIntro(n + 1)), false) });
    buttons.push({ label: t('map'), cls: n < TOTAL_LEVELS ? 'secondary' : 'primary big', icon: 'flag', onClick: () => (this.betweenGames(() => this.handlers.advMap()), true) });
    this.modal({ title: t('advComplete'), body, cls: 'aw-modal gameover record', buttons, dismissable: false });
    // ulduzlar bir-bir səslə
    for (let i = 1; i <= stars; i++) setTimeout(() => audio.coin(), 350 * i + 150);
    if (coins > 0) setTimeout(() => this.flyCoins($('.aw .go-earned'), 6), 900);
  },

  // ─── Məğlubiyyət ───
  showAdvFail({ reason, level }) {
    if (this.hasModal()) return;
    const g = this.game;
    const gs = goalState(level, g.advC);
    const price = g.advRescuePrice();
    const body = el(`<div class="af">
      <div class="af-ic r-${reason}">${reason === 'bomb' ? GOAL_ICON.bomb : reason === 'jam' ? ICON.lock : ICON.motion}</div>
      <p class="af-text">${t('advFailText_' + reason)}</p>
      <div class="af-goals">${gs
        .map((x) => `<span class="ag ${x.done ? 'done' : ''}"><i class="ag-ic">${goalIcon(x, (c) => this._colorOf(c))}</i><b>${x.done ? '✓' : fmt(x.left)}</b></span>`)
        .join('')}</div>
    </div>`);
    const rescueLabel = { moves: t('advPlusMoves', { n: EXTRA_MOVES }), jam: t('advNewPieces'), bomb: t('advDefuse') }[reason];
    const fwrap = this.modal({
      title: t('advFail_' + reason),
      body,
      cls: 'af-modal gameover',
      dismissable: false,
      buttons: [
        {
          label: rescueLabel,
          sub: `${price}`,
          cls: 'revive',
          icon: 'gem',
          onClick: () => {
            if (progress.coins < price) {
              this.toast(t('noCoins'));
              this.shakeCoins();
              return false;
            }
            return g.advRescue();
          },
        },
        ...(!g.advAdUsed && rewards.ads.isAvailable('adv_rescue')
          ? [
              {
                label: t('adRescue', { what: rescueLabel }),
                cls: 'revive ad',
                icon: 'ad',
                onClick: () => {
                  this._watchAd('adv_rescue', () => {
                    this.closeModal(fwrap);
                    g.advRescue(true);
                  });
                  return false;
                },
              },
            ]
          : []),
        { label: t('retry'), cls: 'primary', icon: 'restart', onClick: () => (g.advGiveUp(), this.handlers.playAdv(level.n, false), true) },
        { label: t('map'), cls: 'ghost', icon: 'flag', onClick: () => (g.advGiveUp(), this.handlers.advMap(), true) },
      ],
    });
  },
};

export function installJourneyUI(UI) {
  Object.assign(UI.prototype, methods);
}
