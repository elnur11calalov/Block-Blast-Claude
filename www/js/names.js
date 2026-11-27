// Oyunçu adının yoxlanması (liderbordda başqaları görəcək) — saf funksiyalar, test olunur
export const NAME_MIN = 2;
export const NAME_MAX = 16;

// Sadə filtr: kök sözlər (kiçik hərflə, normallaşdırılmış). Tam moderasiya deyil.
const BAD_ROOTS = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'whore', 'orospu', 'pezevenk', 'yarrak', 'qəhbə', 'gəhbə', 'peysər', 'хуй', 'хуе', 'пизд', 'бляд', 'ебат', 'ебал', 'сука', 'пидор', 'admin', 'moderator'];
const BAD_WORDS = new Set(['amk', 'aq', 'sik', 'sikim', 'göt', 'got', 'blyat', 'suka', 'xuy', 'pidar']);

function normalize(s) {
  return s
    .toLocaleLowerCase('tr')
    .replace(/[0@]/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/\$/g, 's');
}

// Görünməz/idarəedici simvolları sil, boşluqları sıxışdır
export function cleanName(raw) {
  return String(raw ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '')
    .replace(/[<>"'`\\{}[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** @returns {{ ok: boolean, value: string, reason?: 'length'|'chars'|'bad' }} */
export function validateName(raw) {
  const value = cleanName(raw);
  const len = [...value].length;
  if (len < NAME_MIN || len > NAME_MAX) return { ok: false, value, reason: 'length' };
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _.\-]*$/u.test(value)) return { ok: false, value, reason: 'chars' };
  const n = normalize(value);
  if (BAD_ROOTS.some((r) => n.includes(r))) return { ok: false, value, reason: 'bad' };
  if (n.split(/[\s_.\-]+/).some((w) => BAD_WORDS.has(w))) return { ok: false, value, reason: 'bad' };
  return { ok: true, value };
}

// Google adından ilkin oyun adı
export function defaultNameFrom(displayName) {
  const first = cleanName(displayName).split(' ')[0] || '';
  const v = [...first].slice(0, NAME_MAX).join('');
  return validateName(v).ok ? v : null;
}
