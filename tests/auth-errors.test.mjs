// Giriş xətalarının təsnifatı: real Android / Firebase mesaj formatları
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeAuthError, diagText } from '../www/js/auth-errors.js';

const cases = [
  // [xəta obyekti, mərhələ, gözlənilən kod, kind, hint]
  [{ message: '[16] Account reauth failed.' }, 'native', 'ACCOUNT_REAUTH_FAILED [16]', 'failed', 'config'],
  [{ message: '[28444] Developer console is not set up correctly.' }, 'native', 'DEVELOPER_CONSOLE_NOT_SET_UP [28444]', 'failed', 'config'],
  [{ message: '10: ' }, 'native-legacy', 'DEVELOPER_ERROR (10)', 'failed', 'config'],
  [{ message: '12500: ' }, 'native-legacy', 'SIGN_IN_FAILED (12500)', 'failed', 'config'],
  [{ message: '12501: ' }, 'native-legacy', 'SIGN_IN_CANCELLED (12501)', 'cancelled', 'unknown'],
  [{ message: '7: ' }, 'native-legacy', 'NETWORK_ERROR (7)', 'network', 'network'],
  [{ message: 'No credentials available' }, 'native', 'NO_CREDENTIAL', 'failed', 'nocred'],
  [{ message: 'activity is cancelled by the user.' }, 'native', 'CANCELLED', 'cancelled', 'unknown'],
  [{ message: 'Authorization canceled.' }, 'native', 'CANCELLED', 'cancelled', 'unknown'],
  [{ message: 'String resource ID #0x0 default_web_client_id not found' }, 'native', 'MISSING_WEB_CLIENT_ID', 'failed', 'config'],
  [{ message: 'Google Play services SERVICE_VERSION_UPDATE_REQUIRED' }, 'native', 'PLAY_SERVICES', 'failed', 'play'],
  [{ message: null }, 'native', 'NATIVE_ERROR', 'failed', 'unknown'],
  [{ code: 'auth/requests-from-referer-https://localhost-are-blocked.', message: 'Firebase: Error (auth/requests-from-referer-https://localhost-are-blocked.).' }, 'firebase', 'auth/requests-from-referer-https://localhost-are-blocked.', 'failed', 'apikey'],
  [{ code: 'auth/api-key-not-valid.-please-pass-a-valid-api-key.', message: '' }, 'firebase', 'auth/api-key-not-valid.-please-pass-a-valid-api-key.', 'failed', 'apikey'],
  [{ code: 'auth/operation-not-allowed', message: '' }, 'firebase', 'auth/operation-not-allowed', 'failed', 'provider'],
  [{ code: 'auth/invalid-credential', message: 'audience mismatch' }, 'firebase', 'auth/invalid-credential', 'failed', 'config'],
  [{ code: 'auth/network-request-failed', message: '' }, 'firebase', 'auth/network-request-failed', 'network', 'network'],
  [{ code: 'auth/popup-closed-by-user', message: '' }, 'firebase', 'auth/popup-closed-by-user', 'cancelled', 'unknown'],
  [{ code: 'permission-denied', message: 'Missing or insufficient permissions.' }, 'firestore', 'firestore/permission-denied', 'failed', 'rules'],
  [{ code: 'not-found', message: 'The database (default) does not exist for project x' }, 'firestore', 'firestore/not-found', 'failed', 'firestore'],
  [{ code: 'unavailable', message: 'offline' }, 'firestore', 'firestore/unavailable', 'network', 'network'],
];

for (const [err, stage, code, kind, hint] of cases) {
  test(`${stage}: ${code}`, () => {
    const d = describeAuthError(err, stage);
    assert.equal(d.code, code);
    assert.equal(d.kind, kind);
    assert.equal(d.hint, hint);
    assert.equal(d.stage, stage);
  });
}

test('diaqnostika mətni bütün sahələri və ilk cəhdi göstərir', () => {
  const d = describeAuthError({ message: '10: ' }, 'native-legacy');
  d.prev = describeAuthError({ message: '[16] Account reauth failed.' }, 'native');
  const txt = diagText(d, { app: '1.1.0' });
  assert.match(txt, /code: DEVELOPER_ERROR \(10\)/);
  assert.match(txt, /first attempt: native · ACCOUNT_REAUTH_FAILED \[16\]/);
  assert.match(txt, /app: 1\.1\.0/);
});
