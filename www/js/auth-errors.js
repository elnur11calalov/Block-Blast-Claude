// Giriş xətalarının dəqiq təsviri: hansı mərhələdə, hansı kodla və nə etməli.
// Saf funksiyalar — DOM-dan asılı deyil, test olunur (tests/auth-errors.test.mjs).
//
// Mərhələlər (stage):
//   native        — Android: Credential Manager (Google hesab seçimi)
//   native-legacy — Android: klassik Google Sign-In (ehtiyat yol)
//   firebase      — Firebase Auth (JS SDK: signInWithCredential / popup)
//   firestore     — girişdən sonra bulud bazasına ilk qoşulma
//   init          — Firebase SDK yüklənməsi

// Google Play Services ApiException status kodları ("10: " formatında gəlir)
const API_STATUS = {
  4: 'SIGN_IN_REQUIRED',
  7: 'NETWORK_ERROR',
  8: 'INTERNAL_ERROR',
  10: 'DEVELOPER_ERROR',
  13: 'ERROR',
  15: 'TIMEOUT',
  16: 'CANCELED',
  17: 'API_NOT_CONNECTED',
  12500: 'SIGN_IN_FAILED',
  12501: 'SIGN_IN_CANCELLED',
  12502: 'SIGN_IN_CURRENTLY_IN_PROGRESS',
};

// Credential Manager / Identity xətaları ("[16] Account reauth failed." formatında gəlir)
const CM_STATUS = {
  10: 'DEVELOPER_ERROR',
  16: 'ACCOUNT_REAUTH_FAILED',
  28433: 'CALLER_NOT_WHITELISTED',
  28434: 'NO_AUTH_ACCOUNTS',
  28435: 'TOO_MANY_REQUESTS',
  28436: 'ONE_TAP_DISABLED',
  28441: 'NO_CREDENTIAL_ON_DEVICE',
  28444: 'DEVELOPER_CONSOLE_NOT_SET_UP',
};

const CONFIG_CODES = new Set([
  'DEVELOPER_ERROR',
  'ACCOUNT_REAUTH_FAILED',
  'CALLER_NOT_WHITELISTED',
  'DEVELOPER_CONSOLE_NOT_SET_UP',
  'SIGN_IN_FAILED',
  'MISSING_WEB_CLIENT_ID',
  'auth/invalid-credential',
  'auth/invalid-idp-response',
  'auth/app-not-authorized',
  'auth/invalid-app-credential',
]);

function str(v) {
  if (v === null || v === undefined) return '';
  return String(v);
}

/**
 * @param {any} raw     Tutulmuş xəta (Capacitor plagin, Firebase SDK və s.)
 * @param {string} stage
 * @returns {{ kind: 'cancelled'|'network'|'failed', stage: string, code: string, message: string, hint: string }}
 *   hint: config | apikey | provider | nocred | play | firestore | rules | network | unknown
 */
export function describeAuthError(raw, stage = 'firebase') {
  const message = str(raw && (raw.message || raw.errorMessage)) || str(raw);
  const rawCode = str(raw && raw.code);
  const msg = message.toLowerCase();
  let code = '';
  let kind = 'failed';
  let hint = 'unknown';

  if (/^auth\//.test(rawCode)) {
    // ── Firebase Auth (JS SDK) ──
    code = rawCode.slice(0, 120);
    if (/popup-closed-by-user|cancelled-popup-request|user-cancelled/.test(code)) kind = 'cancelled';
    else if (/network-request-failed|timeout/.test(code)) {
      kind = 'network';
      hint = 'network';
    } else if (/requests-from-referer|api-key|app-not-authorized-for-this-api|requests-to-this-api/.test(code) || /api key|referer|referrer/.test(msg)) hint = 'apikey';
    else if (/operation-not-allowed/.test(code)) hint = 'provider';
    else if (CONFIG_CODES.has(code) || /audience|client id/.test(msg)) hint = 'config';
    else if (/unauthorized-domain/.test(code)) hint = 'apikey';
  } else if (stage === 'firestore') {
    // ── Firestore ──
    code = 'firestore/' + (rawCode.replace(/^firestore\//, '') || 'unknown');
    if (/unavailable|deadline-exceeded/.test(code) || /network|fetch|offline/.test(msg)) {
      kind = 'network';
      hint = 'network';
    } else if (/permission-denied/.test(code)) hint = 'rules';
    else if (/not-found|failed-precondition/.test(code) || /does not exist|not been used|disabled/.test(msg)) hint = 'firestore';
    else if (/unauthenticated/.test(code)) hint = 'config';
  } else {
    // ── Android native (plagin mesajı) ──
    const api = message.match(/^\s*(\d{1,5}):/);
    const cm = message.match(/\[(\d{1,5})\]/);
    if (/cancel/.test(msg) && !/reauth/.test(msg)) {
      kind = 'cancelled';
      code = 'CANCELLED';
    } else if (cm) {
      const n = Number(cm[1]);
      code = `${CM_STATUS[n] || 'CREDENTIAL_ERROR'} [${n}]`;
      hint = CM_STATUS[n] === 'NO_AUTH_ACCOUNTS' || CM_STATUS[n] === 'NO_CREDENTIAL_ON_DEVICE' ? 'nocred' : 'config';
    } else if (api) {
      const n = Number(api[1]);
      const name = API_STATUS[n] || 'API_ERROR';
      code = `${name} (${n})`;
      if (n === 12501 || n === 16) kind = 'cancelled';
      else if (n === 7 || n === 15) {
        kind = 'network';
        hint = 'network';
      } else if (n === 4) hint = 'nocred';
      else hint = 'config';
    } else if (/no credentials available|no.?credential/.test(msg)) {
      code = 'NO_CREDENTIAL';
      hint = 'nocred';
    } else if (/default_web_client_id/.test(msg)) {
      code = 'MISSING_WEB_CLIENT_ID';
      hint = 'config';
    } else if (/developer console|not set up correctly|developer_error/.test(msg)) {
      code = 'DEVELOPER_CONSOLE_NOT_SET_UP';
      hint = 'config';
    } else if (/play services|service_version|api.?not.?available|service_missing|service_disabled/.test(msg)) {
      code = 'PLAY_SERVICES';
      hint = 'play';
    } else if (/network|timeout|unable to resolve|failed to connect/.test(msg)) {
      kind = 'network';
      code = 'NETWORK';
      hint = 'network';
    } else if (/no.?id.?token/.test(msg)) {
      code = 'NO_ID_TOKEN';
      hint = 'config';
    } else if (/not implemented|plugin is not implemented|unavailable/.test(msg)) {
      code = 'PLUGIN_UNAVAILABLE';
      hint = 'unknown';
    } else {
      code = 'NATIVE_ERROR';
    }
  }
  if (!code) code = rawCode || 'UNKNOWN';
  return { kind, stage, code, message: message.slice(0, 500), hint };
}

// Diaqnostika mətni (kopyalamaq / tərtibatçıya göndərmək üçün)
export function diagText(d, extra = {}) {
  const lines = [
    `code: ${d.code}`,
    `stage: ${d.stage}`,
    `message: ${d.message || '-'}`,
  ];
  if (d.prev) lines.push(`first attempt: ${d.prev.stage} · ${d.prev.code} · ${d.prev.message || '-'}`);
  for (const [k, v] of Object.entries(extra)) lines.push(`${k}: ${v}`);
  return lines.join('\n');
}
