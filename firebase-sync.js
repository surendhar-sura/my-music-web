/**
 * Firebase Cloud Integration for My Music (music-player-685b2)
 * Supports Auth, Analytics, Firestore (central catalog + private user data), and Storage (authorized audio & artwork).
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAnalytics, isSupported as analyticsSupported } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInAnonymously,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';

const firebaseConfig = {
  apiKey: 'AIzaSyC54gGEFwHgssUPxRnQx_8CtwZWXnk31ts',
  authDomain: 'music-player-685b2.firebaseapp.com',
  projectId: 'music-player-685b2',
  storageBucket: 'music-player-685b2.firebasestorage.app',
  messagingSenderId: '580922797752',
  appId: '1:580922797752:web:720b2174e3c01ca54f0e4d',
  measurementId: 'G-JHQH433FF7'
};

let app = null;
let auth = null;
let db = null;
let storage = null;
let currentUser = null;
let listeners = [];

const notify = () => {
  for (const fn of listeners) {
    try { fn(getStatus()); } catch {}
  }
};

export function getStatus() {
  return {
    ready: !!app,
    hasStorage: !!storage,
    projectId: firebaseConfig.projectId,
    signedIn: !!currentUser,
    isAnonymous: !!currentUser?.isAnonymous,
    uid: currentUser?.uid || null,
    displayName: currentUser?.displayName || (currentUser?.isAnonymous ? 'Guest Sync' : ''),
    email: currentUser?.email || '',
    photoURL: currentUser?.photoURL || ''
  };
}

export function onStatusChange(fn) {
  if (typeof fn === 'function') listeners.push(fn);
}

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
  analyticsSupported().then(ok => { if (ok) getAnalytics(app); }).catch(() => {});
  onAuthStateChanged(auth, user => {
    currentUser = user;
    notify();
  });
} catch (err) {
  console.warn('[Firebase] Running in local-only mode:', err?.message || err);
}

export async function signInGoogle() {
  if (!auth) throw new Error('Firebase Auth unavailable');
  const res = await signInWithPopup(auth, new GoogleAuthProvider());
  currentUser = res.user;
  notify();
  return getStatus();
}

export async function signInGuest() {
  if (!auth) throw new Error('Firebase Auth unavailable');
  const res = await signInAnonymously(auth);
  currentUser = res.user;
  notify();
  return getStatus();
}

export async function logout() {
  if (!auth) return;
  await signOut(auth);
  currentUser = null;
  notify();
}

export async function fetchCentralCatalog() {
  if (!db) return { songs: [], ringtones: [] };
  const songs = [];
  const ringtones = [];
  try {
    const sSnap = await getDocs(collection(db, 'catalog_songs'));
    for (const d of sSnap.docs) {
      const data = d.data();
      let audioUrl = data.audioUrl || data.fullAudioUrl || '';
      if (!audioUrl && data.audioStoragePath && storage) {
        try { audioUrl = await getDownloadURL(storageRef(storage, data.audioStoragePath)); } catch {}
      }
      songs.push({
        id: d.id,
        ...data,
        name: data.title || data.name || 'Untitled',
        artist: data.artist || 'Unknown Artist',
        thumb: data.artworkUrl || data.thumb || '',
        audioUrl,
        allowDownload: data.allowDownload === true,
        source: 'firebase',
        availability: data.availability || 'online'
      });
    }
  } catch {}
  try {
    const rSnap = await getDocs(collection(db, 'ringtones'));
    rSnap.forEach(d => ringtones.push({ id: d.id, ...d.data(), source: 'firebase_ringtone' }));
  } catch {}
  return { songs, ringtones };
}

/**
 * Admin-friendly uploader: stores authorized audio + artwork in Firebase Storage
 * and metadata inside Firestore catalog_songs (never stores audio blobs inside Firestore).
 */
export async function uploadCatalogSong({ audioFile, artworkFile, meta, onProgress }) {
  if (!storage || !db) throw new Error('Firebase Storage/Firestore not initialized');
  const songId = 'fb_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  const safeName = (audioFile.name || 'track.mp3').replace(/[^a-zA-Z0-9._-]/g, '_');
  const audioPath = `catalog/audio/${songId}_${safeName}`;

  const audioUrl = await new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef(storage, audioPath), audioFile);
    task.on('state_changed',
      snap => onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      async () => resolve(await getDownloadURL(task.snapshot.ref))
    );
  });

  let artworkUrl = '';
  let artworkPath = '';
  if (artworkFile) {
    const safeArt = (artworkFile.name || 'cover.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    artworkPath = `catalog/artwork/${songId}_${safeArt}`;
    const artRef = storageRef(storage, artworkPath);
    await new Promise((resolve, reject) => {
      const t = uploadBytesResumable(artRef, artworkFile);
      t.on('state_changed', null, reject, resolve);
    });
    artworkUrl = await getDownloadURL(artRef);
  }

  const record = {
    title: meta.title || safeName,
    artist: meta.artist || 'Unknown Artist',
    album: meta.album || '',
    genre: meta.genre || 'Music',
    language: meta.language || 'Tamil',
    duration: Number(meta.duration) || 0,
    audioStoragePath: audioPath,
    audioUrl,
    artworkPath,
    artworkUrl,
    allowDownload: !!meta.allowDownload,
    playlists: Array.isArray(meta.playlists) ? meta.playlists : [],
    releaseDate: meta.releaseDate || new Date().toISOString().slice(0, 10),
    availability: 'online',
    createdAt: Date.now()
  };

  await setDoc(doc(db, 'catalog_songs', songId), record);
  return { id: songId, ...record, name: record.title, thumb: artworkUrl, source: 'firebase' };
}

export async function syncUserDataUp(payload) {
  if (!db || !currentUser) return false;
  const uid = currentUser.uid;
  const ts = Date.now();
  try {
    await Promise.all([
      setDoc(doc(db, 'users', uid, 'profile', 'main'), {
        name: payload.name || '',
        about: payload.about || '',
        updatedAt: ts
      }, { merge: true }),
      setDoc(doc(db, 'users', uid, 'preferences', 'main'), {
        theme: payload.theme || 'midnight',
        mode: payload.mode || 'dark',
        frame: payload.frame || 'round',
        visMode: payload.visMode || 'bars',
        updatedAt: ts
      }, { merge: true }),
      setDoc(doc(db, 'users', uid, 'playlists', 'main'), {
        playlists: payload.playlists || [],
        favorites: payload.favorites || [],
        updatedAt: ts
      }, { merge: true }),
      setDoc(doc(db, 'users', uid, 'history', 'main'), {
        recentHistory: (payload.recentHistory || []).slice(0, 30),
        aiStats: payload.aiStats || {},
        updatedAt: ts
      }, { merge: true }),
      setDoc(doc(db, 'users', uid, 'downloads', 'main'), {
        records: (payload.downloadRecords || []).slice(0, 50),
        updatedAt: ts
      }, { merge: true })
    ]);
    return true;
  } catch (err) {
    console.warn('[Firebase] Sync up failed:', err?.message || err);
    return false;
  }
}

export async function syncUserDataDown() {
  if (!db || !currentUser) return null;
  const uid = currentUser.uid;
  try {
    const [prof, pref, pl, hist, dl] = await Promise.all([
      getDoc(doc(db, 'users', uid, 'profile', 'main')),
      getDoc(doc(db, 'users', uid, 'preferences', 'main')),
      getDoc(doc(db, 'users', uid, 'playlists', 'main')),
      getDoc(doc(db, 'users', uid, 'history', 'main')),
      getDoc(doc(db, 'users', uid, 'downloads', 'main'))
    ]);
    return {
      profile: prof.exists() ? prof.data() : null,
      preferences: pref.exists() ? pref.data() : null,
      playlists: pl.exists() ? pl.data() : null,
      history: hist.exists() ? hist.data() : null,
      downloads: dl.exists() ? dl.data() : null
    };
  } catch (err) {
    console.warn('[Firebase] Sync down failed:', err?.message || err);
    return null;
  }
}

window.MyMusicCloud = {
  getStatus,
  onStatusChange,
  signInGoogle,
  signInGuest,
  logout,
  fetchCentralCatalog,
  uploadCatalogSong,
  syncUserDataUp,
  syncUserDataDown
};
