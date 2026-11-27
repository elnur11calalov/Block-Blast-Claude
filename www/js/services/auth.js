// Giriş xidməti: Google ilə giriş (native plagin və ya veb popup), çıxış, hesabın silinməsi.
// Qonaq rejimi üçün Firebase heç vaxt yüklənmir.
import { loadFirebase, isNative, nativePlugin } from './firebase.js';

const REDIRECT_FLAG = 'prizma.authRedirect';

export class AuthError extends Error {
  constructor(kind, cause) {
    super(kind);
    this.kind = kind; // 'cancelled' | 'network' | 'unavailable' | 'failed'
    this.cause = cause;
  }
}

function classify(e) {
  const code = String((e && (e.code || e.errorMessage || e.message)) || '').toLowerCase();
  if (/cancel|closed-by-user|popup-closed|12501|user.?denied|aborted/.test(code)) return new AuthError('cancelled', e);
  if (/network|offline|unavailable|timeout|failed to fetch/.test(code)) return new AuthError('network', e);
  if (/developer|10:|api.?not.?available|operation-not-supported|not.?implemented|default_web_client_id/.test(code)) return new AuthError('unavailable', e);
  return new AuthError('failed', e);
}

function toAccount(u) {
  return { uid: u.uid, email: u.email || '', name: u.displayName || '', photo: u.photoURL || '' };
}

class AuthService {
  constructor() {
    this.user = null;
    this.ready = false;
    this.listeners = new Set();
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    for (const fn of this.listeners) fn(this.user);
  }

  // Tətbiq açılanda: əvvəllər daxil olunubsa, sessiyanı bərpa et
  async restore() {
    const { fb, auth } = await loadFirebase();
    let pending = false;
    try {
      pending = sessionStorage.getItem(REDIRECT_FLAG) === '1';
      sessionStorage.removeItem(REDIRECT_FLAG);
    } catch {
      /* sandbox */
    }
    let redirectUser = null;
    if (pending) {
      try {
        const res = await fb.getRedirectResult(auth);
        if (res && res.user) redirectUser = res.user;
      } catch (e) {
        console.warn('redirect', e);
      }
    }
    await this._listen(fb, auth);
    return redirectUser ? toAccount(redirectUser) : null;
  }

  // Firebase sessiya vəziyyətini izlə (token ləğvi, başqa yerdə çıxış və s.)
  _listen(fb, auth) {
    if (this._off) return Promise.resolve();
    return new Promise((resolve) => {
      this._off = fb.onAuthStateChanged(auth, (u) => {
        this.user = u ? toAccount(u) : null;
        this.ready = true;
        this._emit();
        resolve();
      });
    });
  }

  _signedIn(fb, auth, u) {
    this.user = toAccount(u);
    this._listen(fb, auth);
    this._emit();
    return this.user;
  }

  async signInWithGoogle() {
    let fbx;
    try {
      fbx = await loadFirebase();
    } catch (e) {
      throw new AuthError('unavailable', e);
    }
    const { fb, auth } = fbx;
    try {
      if (isNative()) {
        const FA = nativePlugin('FirebaseAuthentication');
        if (!FA) throw new AuthError('unavailable');
        const res = await FA.signInWithGoogle();
        const idToken = res && res.credential && res.credential.idToken;
        if (!idToken) throw new AuthError('failed');
        const r = await fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(idToken));
        return this._signedIn(fb, auth, r.user);
      }
      const provider = new fb.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        const r = await fb.signInWithPopup(auth, provider);
        return this._signedIn(fb, auth, r.user);
      } catch (e) {
        const c = String(e && e.code);
        if (c === 'auth/popup-blocked' || c === 'auth/operation-not-supported-in-this-environment') {
          try {
            sessionStorage.setItem(REDIRECT_FLAG, '1');
          } catch {
            /* sandbox */
          }
          await fb.signInWithRedirect(auth, provider);
          return null; // səhifə yönləndirilir
        }
        throw e;
      }
    } catch (e) {
      throw e instanceof AuthError ? e : classify(e);
    }
  }

  async signOut() {
    const { fb, auth } = await loadFirebase();
    if (isNative()) {
      const FA = nativePlugin('FirebaseAuthentication');
      if (FA) await FA.signOut().catch(() => {});
    }
    await fb.signOut(auth);
    this.user = null;
    this._emit();
  }

  // Həssas əməliyyatlardan əvvəl (hesabın silinməsi) yenidən təsdiq
  async reauthenticate() {
    const { fb, auth } = await loadFirebase();
    const u = auth.currentUser;
    if (!u) throw new AuthError('failed');
    try {
      if (isNative()) {
        const FA = nativePlugin('FirebaseAuthentication');
        const res = await FA.signInWithGoogle();
        const idToken = res && res.credential && res.credential.idToken;
        if (!idToken) throw new AuthError('failed');
        await fb.reauthenticateWithCredential(u, fb.GoogleAuthProvider.credential(idToken));
      } else {
        const provider = new fb.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await fb.reauthenticateWithPopup(u, provider);
      }
    } catch (e) {
      throw e instanceof AuthError ? e : classify(e);
    }
  }

  async deleteUser() {
    const { fb, auth } = await loadFirebase();
    const u = auth.currentUser;
    if (!u) return;
    try {
      await fb.deleteUser(u);
    } catch (e) {
      throw classify(e);
    }
    if (isNative()) {
      const FA = nativePlugin('FirebaseAuthentication');
      if (FA) await FA.signOut().catch(() => {});
    }
    this.user = null;
    this._emit();
  }

  redirectPending() {
    try {
      return sessionStorage.getItem(REDIRECT_FLAG) === '1';
    } catch {
      return false;
    }
  }

  currentUid() {
    return this.user ? this.user.uid : null;
  }
}

export const auth = new AuthService();
