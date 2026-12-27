// 健康日誌 — the account contract (js/lib/account.js) on Firebase: Authentication (Google, Email) and Firestore.
// Loaded only on the self-hosted copy with js/firebase-config.js filled in (js/boot.js imports it on demand),
// from the copies in js/vendor/firebase/ (scripts/vendor-firebase.mjs), so nothing comes from other sites.
// Records: users/{uid}/days/{id}, guarded by firestore.rules.
import { initializeApp } from "../vendor/firebase/firebase-app.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, signInWithCredential, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, deleteUser,
  browserLocalPersistence, setPersistence,
} from "../vendor/firebase/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, memoryLocalCache, collection, doc, getDoc, setDoc, deleteDoc,
  query, orderBy, limit, getDocs, onSnapshot,
} from "../vendor/firebase/firebase-firestore.js";

// Inside the Android app (Capacitor): Google's sign-in window can't open in the app's WebView, so Android's own
// account picker signs in (@capacitor-firebase/authentication, skipNativeAuth in capacitor.config.json) and its
// token signs in this SDK. window.Capacitor is put there by the app itself; no bundler needed for the plugin.
const nativeApp = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
async function nativeGoogleToken() {
  const plugin = window.Capacitor.registerPlugin("FirebaseAuthentication");
  let r;
  try { r = await plugin.signInWithGoogle(); }
  catch (e) {
    const cancelled = /cancel/i.test(String((e && (e.code || e.message)) || ""));
    throw Object.assign(new Error(e && e.message), { code: cancelled ? "auth/native-cancelled" : "auth/native-google-failed" });
  }
  const token = r && r.credential && r.credential.idToken;
  if (!token) throw Object.assign(new Error("no idToken"), { code: "auth/native-google-failed" });
  return token;
}

const toUser = (u) => u ? { uid: u.uid, email: u.email || "" } : null;
const snapOf = (s) => ({ metadata: { fromCache: s.metadata.fromCache }, docs: s.docs.map((d) => ({ id: d.id, exists: d.exists(), data: () => d.data() })) });

export function firebaseAccount(config) {
  const app = initializeApp(config), auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => { /* default persistence */ });
  // Offline cache in IndexedDB where it works (the app opens offline); memory otherwise (private mode…).
  let db; try { db = initializeFirestore(app, { localCache: persistentLocalCache() }); } catch (e) { db = initializeFirestore(app, { localCache: memoryLocalCache() }); }
  getRedirectResult(auth).catch(() => { /* no redirect sign-in pending */ });
  const records = (uid) => {
    const base = collection(db, "users", uid, "days");
    const q = (dir, n) => {
      const build = () => { const parts = [orderBy("date", dir || "asc")]; if (n != null) parts.push(limit(n)); return query(base, ...parts); };
      return {
        orderBy: (f, d) => q(d || "asc", n),
        limit: (m) => q(dir, m),
        get: async () => snapOf(await getDocs(build())),
        // includeMetadataChanges: the cached first answer, then the server's (fromCache false) as the app expects
        onSnapshot: (cb, onError) => onSnapshot(build(), { includeMetadataChanges: true }, (s) => cb(snapOf(s)), onError),
      };
    };
    return {
      ...q("asc", null),
      doc: (id) => {
        const ref = doc(base, id);
        return {
          get: async () => { const d = await getDoc(ref); return { exists: d.exists(), data: () => d.data() }; },
          set: (v) => setDoc(ref, JSON.parse(JSON.stringify(v))), // plain JSON: no undefined fields
          delete: () => deleteDoc(ref),
        };
      },
    };
  };
  return {
    onChange: (cb) => onAuthStateChanged(auth, (u) => cb(toUser(u))),
    async signInGoogle() {
      if (nativeApp()) return toUser((await signInWithCredential(auth, GoogleAuthProvider.credential(await nativeGoogleToken()))).user);
      const provider = new GoogleAuthProvider();
      try { return toUser((await signInWithPopup(auth, provider)).user); }
      catch (e) {
        // Popups blocked (in-app browsers, home-screen apps on iOS): the same sign-in by leaving and coming back.
        if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) { await signInWithRedirect(auth, provider); return null; }
        throw e;
      }
    },
    signInEmail: async (email, pw) => toUser((await signInWithEmailAndPassword(auth, email, pw)).user),
    signUpEmail: async (email, pw) => toUser((await createUserWithEmailAndPassword(auth, email, pw)).user),
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    signOut: () => signOut(auth),
    deleteAccount: () => { if (!auth.currentUser) return Promise.reject(Object.assign(new Error("no user"), { code: "auth/no-current-user" })); return deleteUser(auth.currentUser); },
    // Firebase asks for a fresh sign-in (about 5 minutes) before deleting the account: checked first, so the records
    // aren't deleted while the account stays.
    signedInRecently: () => { const t = auth.currentUser && Date.parse(auth.currentUser.metadata.lastSignInTime); return !!t && Date.now() - t < 4 * 60 * 1000; },
    collection: records,
  };
}
