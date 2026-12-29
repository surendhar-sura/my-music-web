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
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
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
let isAdminVerified = false;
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
    isAdmin: !!isAdminVerified,
    uid: currentUser?.uid || null,
    displayName: currentUser?.displayName || (currentUser?.isAnonymous ? 'Guest Sync' : ''),
    email: currentUser?.email || '',
    photoURL: currentUser?.photoURL || ''
  };
}

const ADMIN_EMAIL = 'surendhar21clever@gmail.com';

export async function checkAdminRole(user = currentUser) {
  if (!user) { isAdminVerified = false; notify(); return false; }
  const emailMatch = (user.email || '').toLowerCase() === ADMIN_EMAIL && user.emailVerified === true;
  if (!emailMatch) {
    isAdminVerified = false;
    notify();
    return false;
  }
  isAdminVerified = true;
  notify();
  return true;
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
  onAuthStateChanged(auth, async user => {
    currentUser = user;
    await checkAdminRole(user);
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
    const qPub = query(collection(db, 'catalog_songs'), where('publicationStatus', '==', 'published'));
    const sSnap = await getDocs(qPub);
    for (const d of sSnap.docs) {
      const data = d.data();
      let audioUrl = data.audioUrl || data.fullAudioUrl || '';
      const path = data.storagePath || data.audioStoragePath || '';
      if (!audioUrl && path && storage) {
        try { audioUrl = await getDownloadURL(storageRef(storage, path)); } catch {}
      }
      songs.push({
        id: d.id,
        ...data,
        name: data.title || data.name || 'Untitled',
        artist: data.artist || 'Unknown Artist',
        thumb: data.artworkUrl || data.thumb || '',
        audioUrl,
        storagePath: path,
        allowDownload: data.downloadAllowed === true || data.allowDownload === true,
        source: 'firebase',
        availability: 'online'
      });
    }
  } catch {}
  try {
    const rSnap = await getDocs(collection(db, 'ringtones'));
    rSnap.forEach(d => ringtones.push({ id: d.id, ...d.data(), source: 'firebase_ringtone' }));
  } catch {}
  return { songs, ringtones };
}

export async function listAdminCatalog() {
  if (!db) return [];
  const snap = await getDocs(collection(db, 'catalog_songs'));
  const items = [];
  snap.forEach(d => items.push({ id: d.id, ...d.data() }));
  return items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function updateCatalogStatus(songId, publicationStatus) {
  if (!db) throw new Error('Firestore unavailable');
  if (!isAdminVerified) throw new Error('Admin access required');
  await updateDoc(doc(db, 'catalog_songs', songId), { publicationStatus, updatedAt: Date.now() });
}

export async function deleteCatalogSong(songId, storagePath, artworkPath) {
  if (!db) throw new Error('Firestore unavailable');
  if (!isAdminVerified) throw new Error('Admin access required');
  await deleteDoc(doc(db, 'catalog_songs', songId));
  if (storage && storagePath) {
    try { await deleteObject(storageRef(storage, storagePath)); } catch {}
  }
  if (storage && artworkPath) {
    try { await deleteObject(storageRef(storage, artworkPath)); } catch {}
  }
}

export async function saveCatalogMetadata(songId, record) {
  if (!db) throw new Error('Firestore unavailable');
  if (!isAdminVerified) throw new Error('Admin access required');
  await setDoc(doc(db, 'catalog_songs', songId), { ...record, updatedAt: Date.now() }, { merge: true });
}

/**
 * Unified Admin Uploader: stores authorized full-length audio & artwork in Firebase Storage
 * under music/{lang}/{songId}/audio.{ext} (or ringtones/{songId}/audio.{ext}) and artwork/{songId}/cover.{ext}.
 * Saves ONLY metadata inside Firestore catalog_songs (never audio binaries).
 */
export async function uploadCatalogSong({ audioFile, artworkFile, meta, onProgress, onTask }) {
  if (!storage || !db) throw new Error('Firebase Storage/Firestore not initialized');
  if (!isAdminVerified) throw new Error('Unauthorized: only the verified admin account can upload to the central library.');
  const songId = meta.songId || ('song_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  const rawExt = ((audioFile.name || 'audio.mp3').split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '');
  const langSlug = (meta.language || 'tamil').toLowerCase().replace(/[^a-z0-9]/g, '') || 'tamil';
  const isRingtone = meta.category === 'Popular Ringtones' || meta.isRingtone === true;
  const audioPath = isRingtone
    ? `ringtones/${songId}/audio.${rawExt}`
    : `music/${langSlug}/${songId}/audio.${rawExt}`;

  const audioUrl = await new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef(storage, audioPath), audioFile, {
      contentType: audioFile.type || 'audio/mpeg'
    });
    if (typeof onTask === 'function') onTask(task);
    task.on('state_changed',
      snap => onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      async () => resolve(await getDownloadURL(task.snapshot.ref))
    );
  });

  let artworkUrl = meta.artworkUrl || '';
  let artworkPath = '';
  if (artworkFile) {
    const artExt = ((artworkFile.name || 'cover.jpg').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    artworkPath = `artwork/${songId}/cover.${artExt}`;
    await new Promise((resolve, reject) => {
      const t = uploadBytesResumable(storageRef(storage, artworkPath), artworkFile, {
        contentType: artworkFile.type || 'image/jpeg'
      });
      t.on('state_changed', null, reject, resolve);
    });
    artworkUrl = await getDownloadURL(storageRef(storage, artworkPath));
  }

  const record = {
    songId,
    title: meta.title || audioFile.name,
    artist: meta.artist || 'Unknown Artist',
    album: meta.album || '',
    language: meta.language || 'Tamil',
    category: meta.category || 'Trending Songs',
    genre: meta.genre || meta.category || 'Music',
    duration: Math.round(Number(meta.duration) || 0),
    storagePath: audioPath,
    audioStoragePath: audioPath,
    audioUrl,
    artworkPath,
    artworkUrl,
    fileName: audioFile.name || '',
    fileSize: audioFile.size || 0,
    downloadAllowed: !!meta.downloadAllowed,
    allowDownload: !!meta.downloadAllowed,
    publicationStatus: meta.publicationStatus || 'ready_to_publish',
    sourceType: meta.sourceType || 'admin_upload',
    releaseDate: meta.releaseDate || new Date().toISOString().slice(0, 10),
    plays: 0,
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
  checkAdminRole,
  signInGoogle,
  signInGuest,
  logout,
  fetchCentralCatalog,
  listAdminCatalog,
  updateCatalogStatus,
  deleteCatalogSong,
  saveCatalogMetadata,
  uploadCatalogSong,
  syncUserDataUp,
  syncUserDataDown
};
