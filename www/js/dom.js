// Kiçik DOM köməkçiləri (ui.js və ui-profile.js üçün ortaq)
import { audio } from './audio.js';
import { haptics } from './haptics.js';

export const $ = (sel, root = document) => root.querySelector(sel);

export function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

export function tap(node, fn) {
  node.addEventListener('click', (e) => {
    audio.unlock();
    audio.click();
    haptics.light();
    fn(e);
  });
}

// İstifadəçi/buluddan gələn mətni HTML-ə yerləşdirməzdən əvvəl
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
