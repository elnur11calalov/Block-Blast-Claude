// Giriş nöqtəsi: modulları birləşdirir, ayarları tətbiq edir, həyat dövrünü idarə edir
import { THEME_BY_ID } from './config.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { audio } from './audio.js';
import { haptics } from './haptics.js';
import { progress } from './progress.js';
import { setLang, detectLang, t } from './i18n.js';
import { cloud } from './services/cloud-sync.js';

const $ = (s) => document.querySelector(s);
const app = $('#app');
const canvas = $('#game');
const ui = new UI();
const game = new Game(canvas, ui);
window.__prizma = { game, ui, progress }; // sazlama üçün

// ─── Ayarlar ───
const S = progress.settings;
setLang(S.lang || detectLang());
audio.setSfx(S.sfx);
audio.musicOn = S.music;
haptics.setEnabled(S.vibration);

let appliedTheme = null;
function applyTheme(id, force = false) {
  const th = THEME_BY_ID[id] || THEME_BY_ID.prism;
  // Eyni tema təkrar tətbiq olunmur (sinxron hadisələri ekranı titrətməsin)
  if (!force && appliedTheme === th.id) return;
  appliedTheme = th.id;
  const r = document.documentElement.style;
  r.setProperty('--bg1', th.bg[0]);
  r.setProperty('--bg2', th.bg[1]);
  r.setProperty('--bg3', th.bg[2]);
  r.setProperty('--orb1', th.orbs[0]);
  r.setProperty('--orb2', th.orbs[1]);
  r.setProperty('--orb3', th.orbs[2]);
  r.setProperty('--accent', th.accent);
  document.documentElement.dataset.light = th.dark ? '0' : '1';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = th.bg[1];
  game.setTheme(th);
}

function applyMotion(v) {
  document.documentElement.classList.toggle('reduced', !!v);
  game.renderer.reducedMotion = !!v;
}

applyTheme(progress.theme);
applyMotion(S.reducedMotion);
progress.on((type) => {
  if (type === 'theme') applyTheme(progress.theme);
  // Profil/hesab dəyişəndə (və ya başqa cihazdan məlumat gələndə) ana menyunun yalnız dəyişən hissələri yenilənir
  if ((type === 'profile' || type === 'account' || type === 'cloud' || type === 'coins') && ui.screen === 'home') ui._updateHome();
  if (type === 'cloud') {
    ui.updateCoins();
    ui.updateBoosters();
    if (game.state === 'play') ui.updateBest(Math.max(progress.best, game.score));
  }
});

// ─── Yerləşmə ───
let layoutQueued = false;
function relayout() {
  layoutQueued = false;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const top = $('#hud').getBoundingClientRect().bottom;
  const bottom = $('#boosters').getBoundingClientRect().top;
  game.layout(W, H, top, bottom);
  if (game.tutorial) game._showTutorialHand();
}
function queueLayout() {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(relayout);
}
ui.relayout = queueLayout;
window.addEventListener('resize', queueLayout);
window.addEventListener('orientationchange', () => setTimeout(queueLayout, 120));
if (window.visualViewport) window.visualViewport.addEventListener('resize', queueLayout);

// ─── Ekranlar ───
function enterGame() {
  ui.showScreen('game');
  ui.updateBoosters();
  queueLayout();
}

const handlers = {
  play(forceNew = false, fromGameOver = false) {
    if (forceNew && !fromGameOver && game.hasSave()) {
      ui.confirm(t('restartConfirm'), () => {
        game.abandon();
        game.newGame();
        enterGame();
      });
      return;
    }
    if (!fromGameOver) game.abandon();
    game.newGame();
    enterGame();
  },
  resume() {
    game.resumeSaved();
    enterGame();
  },
  restart() {
    game.abandon();
    game.newGame();
    enterGame();
  },
  revive() {
    game.revive();
  },
  home() {
    game.quitToMenu();
    ui.showScreen('home');
  },
  setting(key, value) {
    progress.settings[key] = value;
    progress.save();
    if (key === 'sfx') audio.setSfx(value);
    if (key === 'music') audio.setMusic(value);
    if (key === 'vibration') {
      haptics.setEnabled(value);
      if (value) haptics.medium();
    }
    if (key === 'reducedMotion') applyMotion(value);
    if (key === 'lang') {
      setLang(value);
      ui.refreshTexts();
      game.renderer.cache.clear();
    }
  },
  resetAll() {
    game.abandon();
    progress.reset();
    applyTheme(progress.theme);
    ui.updateCoins();
    ui.updateBoosters();
    ui.showScreen('home');
  },
};

ui.attach(game, handlers);

// Bulud sinxronu: fon prosesi — oyun heç vaxt onu gözləmir
cloud.on(() => ui.updateSyncStatus());
cloud.init({ askConflict: (local, remote) => ui.askConflict(local, remote) });
ui.refreshTexts();

// ─── Həyat dövrü: arxa plana keçəndə yadda saxla, səsi dayandır ───
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.save();
    progress.save(true);
    audio.suspend();
  } else {
    audio.resume();
    game.kick();
  }
});
window.addEventListener('pagehide', () => {
  game.save();
  progress.save(true);
});

// İlk toxunuşda səsi aç
window.addEventListener('pointerdown', () => audio.unlock(), { capture: true, passive: true });

// iOS-da iki barmaqla böyütmə / uzun basma menyusunu blokla
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

// ─── Capacitor (mobil tətbiq) ───
const Cap = window.Capacitor;
if (Cap && Cap.isNativePlatform && Cap.isNativePlatform()) {
  document.documentElement.classList.add('native');
  try {
    const App = (Cap.Plugins && Cap.Plugins.App) || Cap.registerPlugin('App');
    App.addListener('backButton', () => {
      if (!ui.back()) App.minimizeApp ? App.minimizeApp() : App.exitApp();
    });
    App.addListener('pause', () => {
      game.save();
      progress.save(true);
      audio.suspend();
    });
    App.addListener('resume', () => audio.resume());
  } catch {
    /* plugin yoxdur */
  }
  try {
    const SB = (Cap.Plugins && Cap.Plugins.StatusBar) || Cap.registerPlugin('StatusBar');
    SB.setStyle({ style: 'DARK' }).catch(() => {});
    SB.hide().catch(() => {});
  } catch {
    /* plugin yoxdur */
  }
  try {
    const SS = (Cap.Plugins && Cap.Plugins.SplashScreen) || Cap.registerPlugin('SplashScreen');
    setTimeout(() => SS.hide().catch(() => {}), 300);
  } catch {
    /* plugin yoxdur */
  }
} else {
  // Oflayn rejim (PWA) — sandbox/iframe mühitində icazə olmaya bilər
  window.addEventListener('load', () => {
    try {
      if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    } catch {
      /* dəstəklənmir */
    }
  });
}

// ─── Başlanğıc ───
async function boot() {
  try {
    await Promise.race([document.fonts.load('900 20px Nunito'), new Promise((r) => setTimeout(r, 1200))]);
  } catch {
    /* şrift yüklənmədi — sistem şrifti */
  }
  ui.showScreen('home');
  relayout();
  app.classList.remove('booting');
  setTimeout(() => $('#splash') && $('#splash').remove(), 700);
  // Dost dəvəti linki (veb): ?friend=KOD → Liderbord → Dostlar, kod hazır yazılmış
  try {
    const fc = new URLSearchParams(location.search).get('friend');
    if (fc) setTimeout(() => ui.openLeaderboard('friends', fc), 900);
  } catch {
    /* sandbox */
  }
  // Gündəlik hədiyyə avtomatik açılır
  if (progress.dailyStatus().available && progress.stats.games > 0) setTimeout(() => ui.openDaily(true), 700);
}
boot();
