// ─────────────────────────────────────────────────────────────
//  Bulud sinxronu — fon prosesi, oyunu heç vaxt bloklamır.
//
//  • Hər cihaz users/{uid}.devices.{replicaId} sahəsinə YALNIZ öz replikasını
//    yazır (mergeFields) → yazmalar toqquşmur, itki olmur.
//  • Oxuyanda bütün replikalar sync-merge.js qaydaları ilə birləşdirilir.
//  • İnternet yoxdursa: dəyişiklik yerli yaddaşda qalır, bağlantı gələndə göndərilir.
//  • "epoch" yalnız arta bilər (Security Rules): sıfırlama/əvəzetmə zamanı köhnə
//    cihazların yazmaları rədd olunur və onlar yeni vəziyyəti qəbul edir.
// ─────────────────────────────────────────────────────────────
import { loadFirebase } from './firebase.js';
import { auth, AuthError } from './auth.js';
import { progress } from '../progress.js';
import { parseCloudDoc, aggregate, hasMeaningfulProgress, summary } from '../sync-merge.js';
import { defaultNameFrom } from '../names.js';
import { describeAuthError } from '../auth-errors.js';
import { leaderboard } from './leaderboard.js';

const PUSH_DELAY = 5000;
const PULL_EVERY = 5 * 60 * 1000;
const RETRY_MIN = 15000;
const RETRY_MAX = 5 * 60 * 1000;

function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function errCode(e) {
  return String((e && e.code) || '').replace('firestore/', '');
}

class CloudSync {
  constructor() {
    // off | syncing | synced | offline | error | expired
    this.status = 'off';
    this.listeners = new Set();
    this.hooks = { askConflict: async () => 'account' };
    this._pushT = 0;
    this._retryT = 0;
    this._retryMs = 0;
    this._busy = false;
    this._again = false;
    this._lastPull = 0;
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _set(status) {
    if (this.status === status) return;
    this.status = status;
    for (const fn of this.listeners) fn(status);
  }

  get lastSync() {
    return progress.meta.lastSync || 0;
  }

  // Hesab aktivdirmi? (giriş edilib və profil həmin hesaba bağlıdır)
  get active() {
    return !progress.isGuest && !!auth.user && auth.user.uid === progress.owner;
  }

  init(hooks) {
    this.hooks = { ...this.hooks, ...hooks };
    progress.on((type) => {
      if (type === 'changed') this.schedule();
      else if (type === 'reset') this.schedule(300);
    });
    window.addEventListener('online', () => {
      this._retryMs = 0;
      this.pull().then(() => this.flush());
      leaderboard.flushPending();
    });
    // Ad/avatar dəyişəndə açıq profil və liderbord qeydləri yenilənir
    progress.on((type) => {
      if (type === 'profile') leaderboard.scheduleProfile();
    });
    window.addEventListener('offline', () => this.active && this._set('offline'));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.flush();
      else if (Date.now() - this._lastPull > 60000) this.pull();
    });
    setInterval(() => {
      if (!document.hidden) this.pull();
    }, PULL_EVERY);
    // Əvvəllər daxil olunubsa — sessiyanı fonda bərpa et (oyun gözləmir)
    if (!progress.isGuest) setTimeout(() => this._restore(), 800);
    else if (auth.redirectPending()) setTimeout(() => this.completeRedirect(), 300);
  }

  async _restore() {
    this._set('syncing');
    try {
      await auth.restore();
      const u = auth.user;
      if (!u) {
        this._set('expired');
        return;
      }
      if (u.uid !== progress.owner) {
        await this._attach(u);
        return;
      }
      progress.updateAccount({ email: u.email, name: u.name, photo: u.photo });
      await this.pull();
      await this.flush();
      leaderboard.flushPending();
      leaderboard.syncProfile();
      if (this.status === 'syncing') this._set('synced');
    } catch (e) {
      this._fail(e);
    }
  }

  schedule(delay = PUSH_DELAY) {
    if (!this.active) return;
    clearTimeout(this._pushT);
    this._pushT = setTimeout(() => this.flush(), delay);
  }

  // Bu cihazın replikasını buluda yaz
  async flush() {
    clearTimeout(this._pushT);
    if (!this.active) return false;
    const meta = progress.meta;
    if (!meta.dirty && !meta.needsOverwrite) {
      if (this.status === 'syncing' || this.status === 'offline') this._set('synced');
      return true;
    }
    if (this._busy) {
      this._again = true;
      return false;
    }
    if (isOffline()) {
      this._set('offline');
      return false;
    }
    this._busy = true;
    this._set('syncing');
    try {
      const { fb, db } = await loadFirebase();
      const rep = progress.exportReplica();
      const ref = fb.doc(db, 'users', progress.owner);
      const payload = { v: 2, epoch: rep.epoch, devices: { [rep.rid]: rep.data }, updatedAt: fb.serverTimestamp() };
      if (meta.needsOverwrite) await fb.setDoc(ref, payload);
      else await fb.setDoc(ref, payload, { mergeFields: ['v', 'epoch', 'updatedAt', `devices.${rep.rid}`] });
      progress.markSynced(rep.data.t);
      this._retryMs = 0;
      this._set(progress.meta.dirty ? 'syncing' : 'synced');
      return true;
    } catch (e) {
      // Köhnə epoxa → buluddakı yeni vəziyyəti götür və bir dəfə yenidən cəhd et
      if (errCode(e) === 'permission-denied' && !this._staleRetry) {
        this._staleRetry = true;
        this._busy = false;
        await this.pull();
        const ok = await this.flush();
        this._staleRetry = false;
        return ok;
      }
      this._fail(e);
      return false;
    } finally {
      this._busy = false;
      if (this._again) {
        this._again = false;
        this.schedule(1000);
      } else if (progress.meta.dirty && this.status === 'syncing') {
        this.schedule();
      }
    }
  }

  // Buluddan oxu və digər cihazların replikalarını birləşdir
  async pull() {
    if (!this.active || isOffline()) return false;
    try {
      const { fb, db } = await loadFirebase();
      const snap = await fb.getDoc(fb.doc(db, 'users', progress.owner));
      this._lastPull = Date.now();
      if (snap.exists()) {
        progress.applyCloud(parseCloudDoc(snap.data()));
      } else {
        // sənəd yoxdur (məs. silinib) — bu cihazın məlumatını yenidən yaz
        progress.m.changed();
        this.schedule(500);
      }
      if (!progress.meta.dirty) this._set('synced');
      return true;
    } catch (e) {
      this._fail(e);
      return false;
    }
  }

  _fail(e) {
    const code = errCode(e);
    if (e instanceof AuthError && e.kind === 'network') this._set('offline');
    else if (code === 'unauthenticated') this._set('expired');
    else if (isOffline() || code === 'unavailable' || code === 'deadline-exceeded' || /network|fetch/i.test(String(e && e.message))) this._set('offline');
    else {
      console.warn('sync', e);
      this._set('error');
    }
    if (this.status === 'offline' || this.status === 'error') {
      clearTimeout(this._retryT);
      this._retryMs = Math.min(RETRY_MAX, Math.max(RETRY_MIN, this._retryMs * 2));
      this._retryT = setTimeout(() => this.pull().then(() => this.flush()), this._retryMs);
    }
  }

  // ─── Hesab əməliyyatları ───

  // Google ilə giriş + qonaq irəliləyişinin köçürülməsi. Ləğv edilsə null qaytarır.
  async signIn() {
    const acc = await auth.signInWithGoogle();
    if (!acc) return null; // veb: yönləndirmə gedir
    return this._attach(acc);
  }

  // Yönləndirmə ilə qayıdanda (veb) çağırılır
  async completeRedirect() {
    try {
      const acc = await auth.restore();
      if (acc && acc.uid !== progress.owner) return this._attach(acc);
    } catch (e) {
      this._fail(e);
    }
    return null;
  }

  async _attach(acc) {
    this._set('syncing');
    let cloud;
    try {
      const { fb, db } = await loadFirebase();
      const snap = await fb.getDoc(fb.doc(db, 'users', acc.uid));
      cloud = snap.exists() ? parseCloudDoc(snap.data()) : { epoch: 0, replicas: {} };
    } catch (e) {
      // Bulud oxunmadan qərar vermək olmaz — girişi geri al (dəqiq Firestore kodu ilə)
      await auth.signOut().catch(() => {});
      this._set('off');
      throw new AuthError(describeAuthError(e, 'firestore'), e);
    }
    const cloudAgg = aggregate(Object.values(cloud.replicas), cloud.epoch);
    const localAgg = progress.localSummary();
    let mode;
    if (progress.owner === acc.uid) mode = 'same';
    else if (progress.owner) mode = 'account'; // başqa hesabın keşi başqa hesaba köçürülmür
    else if (!hasMeaningfulProgress(cloudAgg)) mode = 'upload';
    else if (!hasMeaningfulProgress(localAgg)) mode = 'account';
    else {
      mode = await this.hooks.askConflict(summary(localAgg), summary(cloudAgg));
      if (!mode) {
        await auth.signOut().catch(() => {});
        this._set('off');
        return null;
      }
    }
    progress.attachAccount(acc, mode, cloud);
    if (!progress.name) {
      const n = defaultNameFrom(acc.name);
      if (n) progress.setName(n);
    }
    if (!progress.avatar) progress.setAvatar(acc.photo ? 'g' : 'a0');
    await this.flush();
    leaderboard.syncProfile();
    leaderboard.flushPending();
    return { mode };
  }

  // Çıxış. Göndərilməmiş dəyişiklik varsa və force deyilsə — xəbərdarlıq üçün qaytarır.
  async signOut({ force = false } = {}) {
    if (this.active) await this.flush();
    if (progress.meta.dirty && this.active && !force) return { unsynced: true };
    clearTimeout(this._pushT);
    clearTimeout(this._retryT);
    await auth.signOut().catch(() => {});
    leaderboard.reset();
    progress.detachAccount();
    this._set('off');
    return { ok: true };
  }

  // Hesabın və buluddakı bütün məlumatın silinməsi (GDPR / Google Play tələbi)
  async deleteAccount() {
    if (!this.active) throw new AuthError({ kind: 'failed', stage: 'app', code: 'NOT_SIGNED_IN', message: '', hint: 'unknown' });
    if (isOffline()) throw new AuthError({ kind: 'network', stage: 'app', code: 'OFFLINE', message: '', hint: 'network' });
    await auth.reauthenticate();
    const { fb, db } = await loadFirebase();
    const uid = progress.owner;
    clearTimeout(this._pushT);
    clearTimeout(this._retryT);
    try {
      // Açıq izlər: liderbord qeydləri, profil, dost kodu, dostlar
      await leaderboard.deleteAll(uid);
      await fb.deleteDoc(fb.doc(db, 'users', uid));
    } catch (e) {
      throw new AuthError(describeAuthError(e, 'firestore'), e);
    }
    await auth.deleteUser();
    progress.detachAccount();
    this._set('off');
  }
}

export const cloud = new CloudSync();
