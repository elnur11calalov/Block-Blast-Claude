// İstifadəçi interfeysi (DOM): ana menyu, HUD, modallar, bildirişlər
import { ICON } from './icons.js';
import { t, fmt, LANGS, getLang } from './i18n.js';
import { progress } from './progress.js';
import { THEMES, THEME_BY_ID, BOOSTERS, REVIVE_PRICE, DAILY_REWARDS, VERSION } from './config.js';
import { audio } from './audio.js';
import { haptics } from './haptics.js';
import { drawThemePreview } from './renderer.js';
import { rewards } from './services/rewards.js';

import { $, el, tap, esc } from './dom.js';
import { dailyKey } from './generator.js';
import { achievements } from './services/achievements.js';

const DAILY_BONUS_SHOWN = 60;

export class UI {
  constructor() {
    this.game = null;
    this.modalStack = [];
    this.handlers = {};
    this.screen = 'home';
  }

  attach(game, handlers) {
    this.game = game;
    this.handlers = handlers;
    this.hud = {
      score: $('#score'),
      best: $('#bestVal'),
      coins: $('#coinVal'),
      combo: $('#combo'),
      comboText: $('#comboText'),
      comboDots: $('#comboDots'),
    };
    $('#btnPause').innerHTML = ICON.pause;
    $('.hud-best .crown').innerHTML = ICON.crown;
    $('#coinBox .gem').innerHTML = ICON.gem;
    document.querySelectorAll('#boosters .booster').forEach((b) => {
      $('.ic', b).innerHTML = ICON[b.dataset.b];
      $('.lbl', b).textContent = t(b.dataset.b);
    });
    tap($('#btnPause'), () => this.openPause());
    $('#coinBox').addEventListener('click', () => {
      audio.click();
      this.openShop();
    });
    document.querySelectorAll('#boosters .booster').forEach((b) => tap(b, () => this.onBooster(b.dataset.b)));
    progress.on((type, data) => {
      if (type === 'coins') this.updateCoins();
      if (type === 'boosters') this.updateBoosters();
      if (type === 'levelup') this.levelUp(data);
      if (type === 'mission') this.missionDone(data);
    });
    this.updateCoins();
    this.updateBoosters();
    this.renderHome();
  }

  // ─── Mətnləri yenilə (dil dəyişəndə) ───
  refreshTexts() {
    this.renderHome(true);
    document.querySelectorAll('#boosters .booster').forEach((b) => {
      $('.lbl', b).textContent = t(b.dataset.b);
    });
    $('#bombHint').textContent = t('bombHint');
  }

  // ─── HUD ───
  updateScore(v) {
    this.hud.score.textContent = fmt(v);
  }

  bump() {
    const s = this.hud.score;
    s.classList.remove('bump');
    void s.offsetWidth;
    s.classList.add('bump');
  }

  updateBest(v) {
    this.hud.best.textContent = fmt(v);
  }

  updateCoins() {
    const v = fmt(progress.coins);
    this.hud.coins.textContent = v;
    const hc = $('#homeCoins');
    if (hc) hc.textContent = v;
  }

  updateCombo(combo, life) {
    const c = this.hud.combo;
    if (combo >= 2) {
      this.hud.comboText.textContent = `${t('combo')} x${combo}`;
      let dots = '';
      for (let i = 0; i < 3; i++) dots += `<i class="${i < life ? 'on' : ''}"></i>`;
      this.hud.comboDots.innerHTML = dots;
      c.classList.add('show');
      c.style.setProperty('--heat', Math.min(1, (combo - 2) / 8).toFixed(2));
      document.documentElement.style.setProperty('--heat', Math.min(1, (combo - 1) / 10).toFixed(2));
    } else {
      c.classList.remove('show');
      document.documentElement.style.setProperty('--heat', '0');
    }
  }

  updateBoosters() {
    document.querySelectorAll('#boosters .booster').forEach((b) => {
      const id = b.dataset.b;
      const n = progress.booster(id);
      const badge = $('.count', b);
      badge.textContent = n > 0 ? n : '+';
      badge.classList.toggle('buy', n <= 0);
      let disabled = false;
      if (this.game && id === 'undo') disabled = !this.game.canUndo();
      if (this.game && this.game.isDaily) disabled = true;
      b.classList.toggle('disabled', disabled);
      b.classList.toggle('active', id === 'bomb' && this.game && this.game.bombMode);
    });
  }

  liveRecord() {
    const lr = $('#liveRecord');
    lr.textContent = t('newRecord');
    lr.classList.remove('show');
    void lr.offsetWidth;
    lr.classList.add('show');
    $('#hud').classList.add('record');
  }

  tutorial(show, from, to, textY) {
    const h = $('#tutorialHand');
    if (!show) {
      h.classList.remove('show');
      $('#tutorialText').classList.remove('show');
      return;
    }
    h.style.setProperty('--fx', from.x + 'px');
    h.style.setProperty('--fy', from.y + 'px');
    h.style.setProperty('--tx', to.x + 'px');
    h.style.setProperty('--ty', to.y + 'px');
    h.classList.add('show');
    const tt = $('#tutorialText');
    if (textY) tt.style.setProperty('--hy', textY + 'px');
    tt.innerHTML = `<b>${t('tutorial1')}</b><span>${t('tutorial2')}</span>`;
    tt.classList.add('show');
  }

  bombHint(show) {
    const b = $('#bombHint');
    b.textContent = t('bombHint');
    b.classList.toggle('show', show);
    this.updateBoosters();
  }

  // ─── Gücləndiricilər ───
  onBooster(id) {
    const g = this.game;
    if (!g || g.state !== 'play') return;
    if (g.isDaily) {
      this.toast(t('dailyNoBoosters'));
      return;
    }
    if (id === 'bomb' && g.bombMode) {
      g.cancelBomb(true);
      return;
    }
    if (progress.booster(id) <= 0) {
      this.openBuyBooster(id);
      return;
    }
    if (id === 'undo') {
      if (!g.canUndo()) {
        this.toast(t('noUndo'));
        return;
      }
      if (progress.useBooster('undo')) g.undo();
    } else if (id === 'refresh') {
      if (progress.useBooster('refresh')) g.refresh();
    } else if (id === 'bomb') {
      g.startBomb();
    }
    this.updateBoosters();
  }

  openBuyBooster(id) {
    const price = BOOSTERS[id].price;
    const body = el(`<div class="buy">
      <div class="buy-icon b-${id}">${ICON[id]}</div>
      <div class="buy-price">${ICON.gem}<span>${price}</span></div>
      <div class="buy-have">${ICON.gem} ${fmt(progress.coins)}</div>
    </div>`);
    this.modal({
      title: t('buyTitle', { name: t(id) }),
      body,
      buttons: [
        {
          label: t('buy'),
          cls: 'primary',
          onClick: () => {
            if (!rewards.buyBooster(id)) {
              this.toast(t('noCoins'));
              this.shakeCoins();
              return false;
            }
            audio.coin();
            return true;
          },
        },
        { label: t('cancel'), cls: 'ghost' },
      ],
    });
  }

  openShop() {
    // Kristal qutusuna toxunanda — gücləndiricilər mağazası
    const body = el(`<div class="shop">${['undo', 'bomb', 'refresh']
      .map(
        (id) => `<button class="shop-item" data-id="${id}">
          <span class="buy-icon b-${id}">${ICON[id]}</span>
          <span class="si-name">${t(id)}<small>× ${progress.booster(id)}</small></span>
          <span class="si-price">${ICON.gem}${BOOSTERS[id].price}</span>
        </button>`
      )
      .join('')}</div>`);
    body.querySelectorAll('.shop-item').forEach((b) =>
      tap(b, () => {
        const id = b.dataset.id;
        if (!rewards.buyBooster(id)) {
          this.toast(t('noCoins'));
          this.shakeCoins();
          return;
        }
        audio.coin();
        $('small', b).textContent = '× ' + progress.booster(id);
        b.classList.remove('pop');
        void b.offsetWidth;
        b.classList.add('pop');
      })
    );
    const off = progress.on((type) => {
      const tl = $('#shopTitle');
      if (type === 'coins' && tl) tl.innerHTML = `${ICON.gem} ${fmt(progress.coins)}`;
    });
    this.modal({ title: `${ICON.gem} ${fmt(progress.coins)}`, titleId: 'shopTitle', body, buttons: [{ label: t('close'), cls: 'ghost' }], onClose: off });
  }

  shakeCoins() {
    document.querySelectorAll('.coin-box').forEach((c) => {
      c.classList.remove('shake');
      void c.offsetWidth;
      c.classList.add('shake');
    });
  }

  // ─── Ana menyu ───
  // Ana menyu: skelet (loqo, düymələr) yalnız dil/vəziyyət dəyişəndə qurulur,
  // dinamik hissələr isə yerində yenilənir — animasiyalar sıfırlanmır, şəkil yenidən yüklənmir.
  renderHome(force = false) {
    const home = $('#home');
    const hasSave = !!(this.game && this.game.hasSave('classic'));
    const key = `${getLang()}|${hasSave}`;
    if (force || this._homeKey !== key || !$('.home-play', home)) {
      this._homeKey = key;
      this._homeParts = {};
      home.innerHTML = `
      <div class="home-top">
        <div class="slot slot-chip"></div>
        <div class="coin-box home-coins">${ICON.gem}<span id="homeCoins"></span></div>
      </div>
      <div class="slot slot-gift"></div>
      <div class="logo">
        <div class="logo-gems"><i></i><i></i><i></i><i></i></div>
        <h1 class="logo-title">PRİZMA</h1>
        <p class="logo-sub">${t('subtitle')}</p>
      </div>
      <div class="home-best">${ICON.crown}<span>${t('best')}</span><b id="homeBest"></b></div>
      <div class="slot slot-missions"></div>
      <div class="home-play">
        <button class="btn-play" id="btnPlay">${ICON.play}<span>${hasSave ? t('continue') : t('play')}</span></button>
        ${hasSave ? `<button class="btn-link" id="btnNew">${ICON.restart}<span>${t('newGame')}</span></button>` : ''}
        <div class="slot slot-daily"></div>
      </div>
      <nav class="home-nav">
        <button data-act="missions">${ICON.missions}<span>${t('missions')}</span><em class="dot" hidden></em></button>
        <button data-act="themes">${ICON.themes}<span>${t('themes')}</span></button>
        <button data-act="leaderboard">${ICON.trophy}<span>${t('leaderboard')}</span></button>
        <button data-act="profile">${ICON.user}<span>${t('profile')}</span><em class="dot" hidden></em></button>
      </nav>`;
      tap($('#btnPlay', home), () => (this.game.hasSave('classic') ? this.handlers.resume() : this.handlers.play()));
      const bn = $('#btnNew', home);
      if (bn) tap(bn, () => this.handlers.play(true));
      home.querySelectorAll('.home-nav button').forEach((b) =>
        tap(b, () => {
          const a = b.dataset.act;
          if (a === 'missions') this.openMissions();
          else if (a === 'themes') this.openThemes();
          else if (a === 'leaderboard') this.openLeaderboard();
          else if (a === 'profile') this.openProfile();
        })
      );
      $('.home-coins', home).addEventListener('click', () => this.openShop());
    }
    this._updateHome();
  }

  // Yalnız dəyişən hissələri yenilə
  _setHomePart(sel, html, bind) {
    const node = $(sel, $('#home'));
    if (!node || this._homeParts[sel] === html) return;
    this._homeParts[sel] = html;
    node.innerHTML = html;
    if (bind && html) bind(node);
  }

  _updateHome() {
    const home = $('#home');
    if (!$('.home-play', home)) return;
    this._setHomePart('.slot-chip', this.profileChipHTML(), (n) => tap($('#btnProfile', n), () => this.openProfile()));
    const daily = progress.dailyStatus();
    this._setHomePart('.slot-gift', daily.available ? `<button class="gift-fab" id="btnGift">${ICON.gift}<em class="dot">!</em></button>` : '', (n) =>
      tap($('#btnGift', n), () => this.openDaily())
    );
    this._setHomePart('.slot-missions', this._homeMissions(), (n) => tap($('.home-missions', n), () => this.openMissions()));
    this._setHomePart('.slot-daily', this._homeDaily(), (n) => tap($('#btnDaily', n), () => this.handlers.playDaily()));
    const coins = $('#homeCoins', home);
    const c = fmt(progress.coins);
    if (coins.textContent !== c) coins.textContent = c;
    const best = $('#homeBest', home);
    const b = fmt(progress.best);
    if (best.textContent !== b) best.textContent = b;
    const ready = progress.missionsReady();
    const dot = $('.home-nav [data-act="missions"] .dot', home);
    dot.hidden = !ready;
    dot.textContent = ready || '';
    const achReady = achievements.readyCount();
    const pdot = $('.home-nav [data-act="profile"] .dot', home);
    pdot.hidden = !achReady;
    pdot.textContent = achReady || '';
    this.updateSyncStatus();
  }

  _homeDaily() {
    const key = dailyKey();
    const best = progress.dailyBest(key);
    const played = progress.dailyPlayed(key);
    const inProgress = this.game && this.game.hasSave('daily');
    const sub = inProgress ? t('dailyContinue') : best ? t('dailyYourBest', { n: fmt(best) }) : t('dailySame');
    return `<button class="btn-daily" id="btnDaily">${ICON.calendar}<span class="bd-txt"><b>${t('dailyChallenge')}</b><small>${sub}</small></span>${
      played ? `<i class="bd-ok">${ICON.check}</i>` : `<em class="bd-bonus">${ICON.gem}+${DAILY_BONUS_SHOWN}</em>`
    }</button>`;
  }

  // Oyun zamanı rejim nişanı (gündəlik çağırış)
  updateModeBadge() {
    const b = $('#modeBadge');
    if (!b) return;
    if (this.game && this.game.isDaily) {
      const [y, m, d] = this.game.dailyKey.split('-');
      b.textContent = t('dailyBadge', { d: `${d}.${m}` });
      b.hidden = false;
    } else b.hidden = true;
  }

  _homeMissions() {
    progress.ensureMissions();
    const list = progress.missions().list;
    const done = list.filter((m) => m.progress >= m.goal).length;
    const rows = list
      .map((m) => {
        const pct = Math.min(100, (m.progress / m.goal) * 100);
        const st = m.claimed ? 'claimed' : m.progress >= m.goal ? 'done' : '';
        return `<div class="hm-row ${st}"><span>${t('m_' + m.type, { n: fmt(m.goal) })}</span><div class="hm-bar"><i style="width:${pct}%"></i></div>${
          m.claimed ? `<em class="hm-ok">${ICON.check}</em>` : `<em class="hm-rw">${ICON.gem}${m.reward}</em>`
        }</div>`;
      })
      .join('');
    return `<button class="home-missions"><div class="hm-head">${ICON.missions}<b>${t('dailyMissions')}</b><span>${done}/${list.length}</span></div>${rows}</button>`;
  }

  showScreen(name) {
    this.screen = name;
    const app = $('#app');
    app.dataset.screen = name;
    if (name === 'home') {
      this.renderHome();
      setTimeout(() => this.screen === 'home' && this.maybePromptSignIn(), 900);
    }
    $('#hud').classList.remove('record');
  }

  // ─── Modal sistemi ───
  modal({ title, titleId, body, buttons = [], cls = '', dismissable = true, onClose }) {
    const root = $('#modalRoot');
    const wrap = el(`<div class="modal-wrap ${cls}">
      <div class="modal-backdrop"></div>
      <div class="modal" role="dialog" aria-modal="true">
        ${dismissable ? `<button class="modal-x" aria-label="${t('close')}">${ICON.close}</button>` : ''}
        ${title ? `<h2 class="modal-title" ${titleId ? `id="${titleId}"` : ''}>${title}</h2>` : ''}
        <div class="modal-body"></div>
        <div class="modal-btns"></div>
      </div>
    </div>`);
    if (body) $('.modal-body', wrap).appendChild(typeof body === 'string' ? el(`<div>${body}</div>`) : body);
    const close = () => this.closeModal(wrap);
    wrap._onClose = onClose;
    wrap._dismissable = dismissable;
    const btns = $('.modal-btns', wrap);
    for (const b of buttons) {
      const node = el(`<button class="btn ${b.cls || ''}">${b.icon ? ICON[b.icon] : ''}<span>${b.label}</span>${b.sub ? `<small>${b.sub}</small>` : ''}</button>`);
      tap(node, () => {
        const r = b.onClick ? b.onClick() : true;
        if (r !== false) close();
      });
      btns.appendChild(node);
    }
    if (!buttons.length) btns.remove();
    if (dismissable) {
      tap($('.modal-x', wrap), close);
      $('.modal-backdrop', wrap).addEventListener('click', close);
    }
    root.appendChild(wrap);
    this.modalStack.push(wrap);
    requestAnimationFrame(() => wrap.classList.add('open'));
    return wrap;
  }

  closeModal(wrap) {
    wrap = wrap || this.modalStack[this.modalStack.length - 1];
    if (!wrap || wrap._closing) return;
    wrap._closing = true;
    this.modalStack = this.modalStack.filter((w) => w !== wrap);
    wrap.classList.remove('open');
    wrap.classList.add('closing');
    setTimeout(() => wrap.remove(), 220);
    if (wrap._onClose) wrap._onClose();
  }

  hasModal() {
    return this.modalStack.length > 0;
  }

  // Android "geri" düyməsi
  back() {
    const top = this.modalStack[this.modalStack.length - 1];
    if (top) {
      if (top._dismissable) this.closeModal(top);
      return true;
    }
    if (this.game && this.game.bombMode) {
      this.game.cancelBomb(true);
      return true;
    }
    if (this.screen === 'game') {
      this.openPause();
      return true;
    }
    return false;
  }

  // ─── Fasilə ───
  openPause() {
    if (this.hasModal()) return;
    const g = this.game;
    g.cancelBomb(true);
    const body = el(`<div class="pause-toggles"></div>`);
    body.appendChild(this._toggleRow('sound', t('soundFx'), 'sfx'));
    body.appendChild(this._toggleRow('music', t('music'), 'music'));
    body.appendChild(this._toggleRow('vibrate', t('vibration'), 'vibration'));
    this.modal({
      title: t('pause'),
      body,
      cls: 'pause',
      buttons: [
        { label: t('resume'), cls: 'primary big', icon: 'play' },
        // Qrafika: oyunun görünüşünü (temanı) fasilədən dəyişmək
        { label: t('graphics'), cls: 'secondary', icon: 'themes', onClick: () => (this.openThemes(), false) },
        {
          label: t('restart'),
          cls: 'secondary',
          icon: 'restart',
          onClick: () => {
            setTimeout(() => this.confirm(t('restartConfirm'), () => this.handlers.restart()), 230);
            return true;
          },
        },
        { label: t('home'), cls: 'ghost', icon: 'home', onClick: () => (this.handlers.home(), true) },
      ],
    });
  }

  confirm(text, onYes) {
    this.modal({
      title: '',
      body: `<p class="confirm-text">${text}</p>`,
      cls: 'small',
      buttons: [
        { label: t('yes'), cls: 'danger', onClick: () => (onYes(), true) },
        { label: t('no'), cls: 'ghost' },
      ],
    });
  }

  _toggleRow(icon, label, key) {
    const s = progress.settings;
    const row = el(`<label class="toggle-row"><span class="tr-ic">${ICON[icon]}</span><span class="tr-lbl">${label}</span>
      <input type="checkbox" ${s[key] ? 'checked' : ''}><i class="switch"></i></label>`);
    $('input', row).addEventListener('change', (e) => {
      audio.unlock();
      this.handlers.setting(key, e.target.checked);
      audio.click();
      haptics.light();
    });
    return row;
  }

  // ─── Oyun sonu ───
  showGameOver(info) {
    const { score, best, isRecord, earned, canRevive, reviveFree, toRecord, daily, dailyBonus } = info;
    const body = el(`<div class="go">
      ${daily ? `<div class="go-daily">${ICON.calendar}<span>${t('dailyChallenge')}</span></div>` : ''}
      ${isRecord ? `<div class="go-ribbon">${ICON.crown}<span>${t('newRecord')}</span></div>` : ''}
      <div class="go-label">${t('score')}</div>
      <div class="go-score" id="goScore">0</div>
      <div class="go-best">${ICON.crown}<span>${daily ? t('dailyBest') : t('best')}</span><b>${fmt(best)}</b></div>
      ${dailyBonus ? `<div class="go-earned bonus">${ICON.gift}<span>${t('dailyBonus', { n: dailyBonus })}</span></div>` : ''}
      ${!isRecord && toRecord > 0 && toRecord < Math.max(1500, best * 0.35) ? `<div class="go-near">${t('toRecord', { n: fmt(toRecord) })}</div>` : ''}
      ${earned > 0 ? `<div class="go-earned">${ICON.gem}<span>${t('earned', { n: earned })}</span></div>` : ''}
    </div>`);
    const buttons = [];
    if (canRevive) {
      buttons.push({
        label: t('revive'),
        sub: reviveFree ? t('reviveFree') : `${REVIVE_PRICE}`,
        cls: 'revive' + (reviveFree ? ' free' : ''),
        icon: reviveFree ? 'play' : 'gem',
        onClick: () => {
          if (!rewards.payRevive(reviveFree)) {
            this.toast(t('noCoins'));
            this.shakeCoins();
            return false;
          }
          this.handlers.revive();
          return true;
        },
      });
    }
    buttons.push({ label: t('playAgain'), cls: 'primary big', icon: 'restart', onClick: () => (this.handlers.playAgain(), true) });
    if (daily) buttons.push({ label: t('leaderboard'), cls: 'secondary', icon: 'trophy', onClick: () => (setTimeout(() => this.openLeaderboard('day'), 230), true) });
    buttons.push({ label: t('home'), cls: 'ghost', icon: 'home', onClick: () => (this.handlers.home(), true) });
    this.modal({ title: t('gameOver'), body, buttons, cls: 'gameover' + (isRecord ? ' record' : ''), dismissable: false });
    // xal sayğacı
    const node = $('#goScore');
    const t0 = performance.now();
    const dur = Math.min(1400, 400 + score / 20);
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(score * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (earned > 0) setTimeout(() => this.flyCoins($('.go-earned'), Math.min(10, 3 + Math.floor(earned / 5))), 500);
  }

  // ─── Kristal uçuşu ───
  flyCoins(fromNode, n = 6) {
    if (!fromNode) return;
    const target = document.querySelector('[data-screen="home"] .home-coins') || $('#coinBox');
    const a = fromNode.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const c = el(`<div class="fly-gem">${ICON.gem}</div>`);
      const sx = a.left + a.width / 2 + (Math.random() - 0.5) * 60;
      const sy = a.top + a.height / 2 + (Math.random() - 0.5) * 20;
      c.style.transform = `translate(${sx}px, ${sy}px) scale(0.4)`;
      document.body.appendChild(c);
      setTimeout(() => {
        c.style.transform = `translate(${b.left + 12}px, ${b.top + b.height / 2}px) scale(0.9)`;
        c.style.opacity = '0.2';
      }, 30 + i * 60);
      setTimeout(() => {
        c.remove();
        if (i % 2 === 0) audio.coin();
        target.classList.remove('pulse');
        void target.offsetWidth;
        target.classList.add('pulse');
      }, 680 + i * 60);
    }
  }

  // ─── Gündəlik hədiyyə ───
  openDaily(auto = false) {
    const st = progress.dailyStatus();
    if (!st.available) return;
    const cur = st.dayIdx;
    const cards = DAILY_REWARDS.map((r, i) => {
      const parts = [];
      if (r.coins) parts.push(`<span class="rw">${ICON.gem}${r.coins}</span>`);
      for (const b of ['bomb', 'undo', 'refresh']) if (r[b]) parts.push(`<span class="rw b-${b}">${ICON[b]}×${r[b]}</span>`);
      const state = i < cur ? 'done' : i === cur ? 'today' : '';
      return `<div class="day ${state} ${i === 6 ? 'big' : ''}"><b>${t('day', { n: i + 1 })}</b><div class="rws">${parts.join('')}</div>${i < cur ? `<i class="ok">${ICON.check}</i>` : ''}</div>`;
    }).join('');
    const body = el(`<div class="daily"><div class="days">${cards}</div><p class="daily-note">${t('comeBack')}</p></div>`);
    this.modal({
      title: t('dailyReward'),
      body,
      cls: 'daily-modal',
      buttons: [
        {
          label: t('collect'),
          cls: 'primary big glow',
          icon: 'gift',
          onClick: () => {
            const r = rewards.claimDaily();
            if (r) {
              audio.reward();
              haptics.success();
              if (r.coins) this.flyCoins($('.day.today') || $('#home'), 8);
              this.renderHome();
            }
            return true;
          },
        },
      ],
    });
  }

  // ─── Tapşırıqlar ───
  openMissions() {
    const body = el(`<div class="missions"></div>`);
    const render = () => {
      const list = progress.missions().list;
      body.innerHTML = list
        .map((m, i) => {
          const pct = Math.min(100, (m.progress / m.goal) * 100);
          const done = m.progress >= m.goal;
          return `<div class="mission ${done ? 'done' : ''} ${m.claimed ? 'claimed' : ''}">
            <div class="m-main"><div class="m-text">${t('m_' + m.type, { n: fmt(m.goal) })}</div>
              <div class="m-bar"><i style="width:${pct}%"></i><span>${fmt(m.progress)} / ${fmt(m.goal)}</span></div></div>
            <button class="m-claim" data-i="${i}" ${!done || m.claimed ? 'disabled' : ''}>${m.claimed ? ICON.check + `<span>${t('claimed')}</span>` : `${ICON.gem}<span>${m.reward}</span>`}</button>
          </div>`;
        })
        .join('') + `<p class="m-reset">${t('resetsIn', { t: this._timeToMidnight() })}</p>`;
      body.querySelectorAll('.m-claim').forEach((b) =>
        tap(b, () => {
          const r = rewards.claimMission(+b.dataset.i);
          if (r) {
            audio.reward();
            haptics.success();
            this.flyCoins(b, 6);
            render();
            this.renderHome();
          }
        })
      );
    };
    render();
    this.modal({ title: t('dailyMissions'), body, cls: 'missions-modal' });
  }

  _timeToMidnight() {
    const now = new Date();
    const m = new Date(now);
    m.setHours(24, 0, 0, 0);
    const s = Math.max(0, Math.floor((m - now) / 1000));
    const h = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    return `${h}:${String(mm).padStart(2, '0')}`;
  }

  // ─── Temalar ───
  openThemes() {
    const body = el(`<div class="themes"></div>`);
    const render = () => {
      body.innerHTML = THEMES.map((th) => {
        const owned = progress.ownsTheme(th.id);
        const sel = progress.theme === th.id;
        return `<button class="theme-card ${sel ? 'sel' : ''} ${owned ? 'owned' : 'locked'}" data-id="${th.id}">
          <canvas></canvas>
          <div class="tc-foot"><b>${t('t_' + th.id)}</b>
          <span class="tc-state">${sel ? ICON.check + t('selected') : owned ? t('select') : `${ICON.gem}${fmt(th.price)}`}</span></div>
        </button>`;
      }).join('');
      body.querySelectorAll('.theme-card').forEach((card) => {
        const th = THEME_BY_ID[card.dataset.id];
        requestAnimationFrame(() => drawThemePreview($('canvas', card), th));
        tap(card, () => {
          if (!progress.ownsTheme(th.id)) {
            if (progress.coins < th.price) {
              this.toast(t('noCoins'));
              this.shakeCoins();
              return;
            }
            this.confirm(`${t('t_' + th.id)} — ${fmt(th.price)} ${t('coins')}?`, () => {
              if (rewards.buyTheme(th.id)) {
                audio.reward();
                haptics.success();
                this.toast(t('themeUnlocked'));
                progress.setTheme(th.id);
                render();
              }
            });
            return;
          }
          progress.setTheme(th.id);
          render();
        });
      });
    };
    render();
    this.modal({ title: t('themes'), titleId: 'themesTitle', body, cls: 'themes-modal' });
  }

  // ─── Ayarlar ───
  openSettings() {
    const body = el(`<div class="settings"></div>`);
    body.appendChild(this._toggleRow('sound', t('soundFx'), 'sfx'));
    body.appendChild(this._toggleRow('music', t('music'), 'music'));
    body.appendChild(this._toggleRow('vibrate', t('vibration'), 'vibration'));
    body.appendChild(this._toggleRow('motion', t('reducedMotion'), 'reducedMotion'));
    const langRow = el(`<div class="lang-row"><span class="tr-ic">${ICON.globe}</span><span class="tr-lbl">${t('language')}</span>
      <div class="seg">${LANGS.map((l) => `<button data-l="${l.id}" class="${getLang() === l.id ? 'on' : ''}">${l.id.toUpperCase()}</button>`).join('')}</div></div>`);
    langRow.querySelectorAll('button').forEach((b) =>
      tap(b, () => {
        this.handlers.setting('lang', b.dataset.l);
        this.closeModal();
        setTimeout(() => this.openSettings(), 240);
      })
    );
    body.appendChild(langRow);
    const reset = el(`<button class="btn danger-ghost">${ICON.trash}<span>${t('resetProgress')}</span></button>`);
    tap(reset, () =>
      this.confirm(t('resetConfirm'), () => {
        this.handlers.resetAll();
      })
    );
    body.appendChild(reset);
    body.appendChild(el(`<p class="version">PRİZMA · ${t('version')} ${VERSION}</p>`));
    this.modal({ title: t('settings'), body, cls: 'settings-modal' });
  }

  // ─── Bildirişlər ───
  toast(msg, icon = '') {
    const root = $('#toasts');
    const n = el(`<div class="toast">${icon ? ICON[icon] : ''}<span>${msg}</span></div>`);
    root.appendChild(n);
    while (root.children.length > 3) root.firstElementChild.remove();
    requestAnimationFrame(() => n.classList.add('show'));
    setTimeout(() => {
      n.classList.remove('show');
      setTimeout(() => n.remove(), 300);
    }, 2200);
  }

  levelUp({ level, reward }) {
    audio.levelUp();
    haptics.success();
    this.toast(`${t('levelUp', { n: level })} +${reward}`, 'star');
  }

  missionDone() {
    this.toast(t('missionDone'), 'check');
    audio.coin();
  }
}

// Profil, giriş və hesab pəncərələri (ui-profile.js)
import { installProfileUI } from './ui-profile.js';
installProfileUI(UI);

// Liderbord və geniş statistika (ui-social.js)
import { installSocialUI } from './ui-social.js';
installSocialUI(UI);
