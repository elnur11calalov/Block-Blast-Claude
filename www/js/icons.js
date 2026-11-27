// SVG ikonlar (xarici fayl tələb etmir)
const S = (body, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  pause: S('<rect x="6" y="5" width="4" height="14" rx="1.4" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1.4" fill="currentColor" stroke="none"/>'),
  crown: S('<path d="M3 8.5l4.6 3.8L12 5l4.4 7.3L21 8.5 19.2 18H4.8z" fill="currentColor" stroke-width="1.6"/><path d="M5 20.5h14" />'),
  gem: `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="gg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9f6ff"/><stop offset=".5" stop-color="#3fd0ff"/><stop offset="1" stop-color="#5a5cff"/></linearGradient></defs><path d="M6.5 3.5h11l4 5.5L12 21 2.5 9z" fill="url(#gg)" stroke="#e9fbff" stroke-width="1.1" stroke-linejoin="round"/><path d="M2.5 9h19M8.8 9 12 21l3.2-12M6.5 3.5 8.8 9 12 3.5 15.2 9l2.3-5.5" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width=".9" stroke-linejoin="round"/></svg>`,
  undo: S('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  bomb: S('<circle cx="10.5" cy="14" r="6.5" fill="currentColor" fill-opacity=".18"/><path d="M15 9.5 17.5 7"/><path d="M17 4.5c1.2-.4 2.4.2 2.8 1.4"/><path d="M20.5 2.8l.6-1M22 5l1-.4M21.8 3.6l.9-.9"/><path d="M7.8 11.5a3 3 0 0 1 2.4-1.4" />'),
  refresh: S('<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/>'),
  settings: S('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  missions: S('<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8 9 1.6 1.6L12.5 7.7M8 15l1.6 1.6 2.9-2.9M15 9.5h2M15 15.5h2"/>'),
  themes: S('<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2.1-.5-1.3.4-2.4 1.8-2.4H18a3 3 0 0 0 3-3C21 7.3 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.3" fill="currentColor"/><circle cx="10" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7.2" r="1.3" fill="currentColor"/>'),
  stats: S('<path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/>'),
  home: S('<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>'),
  play: S('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  restart: S('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>'),
  close: S('<path d="M6 6l12 12M18 6 6 18"/>'),
  gift: S('<rect x="3.5" y="9" width="17" height="11.5" rx="2"/><path d="M2.5 9h19M12 9v11.5"/><path d="M12 9c-1.5-3.5-6-4.5-6-1.8C6 9 12 9 12 9zM12 9c1.5-3.5 6-4.5 6-1.8C18 9 12 9 12 9z"/>'),
  sound: S('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fill-opacity=".2"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'),
  music: S('<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  vibrate: S('<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4.5 8v8M19.5 8v8M2 10v4M22 10v4"/>'),
  check: S('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  lock: S('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  star: S('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor"/>'),
  globe: S('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>'),
  motion: S('<path d="M4 12h3l2-5 4 10 2-5h5"/>'),
  trash: S('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  fire: S('<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5.5.8 1.2 1.5 1.6 2.2 1.8C11.5 7 11.5 5 12 3z" fill="currentColor" fill-opacity=".25"/>'),
};
