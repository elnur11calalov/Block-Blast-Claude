// Firebase-in tənbəl (lazy) yüklənməsi: SDK yalnız lazım olanda yüklənir,
// oyunun açılışına və FPS-ə təsir etmir. Uğursuz olsa — oyun oflayn davam edir.
import { FIREBASE_CONFIG } from '../firebase-config.js';

export function isNative() {
  const C = typeof window !== 'undefined' ? window.Capacitor : null;
  return !!(C && C.isNativePlatform && C.isNativePlatform());
}

export function nativePlugin(name) {
  const C = window.Capacitor;
  if (!C) return null;
  return (C.Plugins && C.Plugins[name]) || (C.registerPlugin ? C.registerPlugin(name) : null);
}

// Lokal test üçün emulyator: http://localhost:8765/?emu=1
function emulatorEnabled() {
  try {
    const h = location.hostname;
    return (h === 'localhost' || h === '127.0.0.1') && new URLSearchParams(location.search).has('emu');
  } catch {
    return false;
  }
}

let ready = null;

export function loadFirebase() {
  if (!ready) {
    ready = (async () => {
      const fb = await import('../../vendor/firebase.js');
      const app = fb.getApps()[0] || fb.initializeApp(FIREBASE_CONFIG);
      // Yaddaş: IndexedDB → localStorage → yaddaşda (sandbox mühitləri üçün)
      const persistence = [fb.indexedDBLocalPersistence, fb.browserLocalPersistence, fb.inMemoryPersistence];
      const auth = fb.initializeAuth(app, isNative() ? { persistence } : { persistence, popupRedirectResolver: fb.browserPopupRedirectResolver });
      const db = fb.getFirestore(app);
      if (emulatorEnabled()) {
        fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
      }
      return { fb, app, auth, db };
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

export function isLoaded() {
  return !!ready;
}
