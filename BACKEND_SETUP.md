# Firebase Setup for My Music (`music-player-685b2`)

The web app is already connected to your Firebase project (`music-player-685b2`) via [`firebase-sync.js`](./firebase-sync.js) with graceful offline fallback to IndexedDB & `localStorage`.

To enable live cloud sync and centralized catalog storage:

1. **Authentication**
   - Open Firebase Console → **Build → Authentication → Get started**
   - Enable **Anonymous** (for instant device sync) and **Google** (for cross-device account login).

2. **Cloud Firestore Database**
   - Open **Build → Firestore Database → Create database** (Production mode, nearest region e.g. `asia-south1`).
   - Go to the **Rules** tab, paste the contents of [`firestore.rules`](./firestore.rules), and click **Publish**.

3. **Collections**
   - `catalog_songs` — Central trending & popular music catalog (public read, admin write).
   - `ringtones` — Central ringtone & notification library (public read, admin write).
   - `users/{uid}/profile/main` — Private user profile.
   - `users/{uid}/preferences/main` — Private theme & design preferences.
   - `users/{uid}/playlists/main` — Private playlists & favourites.
   - `users/{uid}/history/main` — Private listening history & AI analytics.
   - `users/{uid}/downloads/main` — Private authorized download records.

4. **Authorized Domains (for Google Sign-In)**
   - In **Authentication → Settings → Authorized domains**, ensure `surendhar-sura.github.io` is listed.
