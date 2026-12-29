/* ==========================================================================
   MY MUSIC v2 — PWA, DISCOVER HUB, RINGTONES, DOWNLOADS, AI ANALYTICS,
   10 THEMES, SHARING & FIREBASE CLOUD SYNC
   (Preserves all existing index.html functionality and default theme colors)
   ========================================================================== */
(() => {
  'use strict';

  const SHARE_URL = 'https://surendhar-sura.github.io/my-music-web/';
  const SHARE_MSG = `Hey! 🎧

Have you tried My Music?

It's a cool music application where you can explore trending songs, discover ringtones, create your own playlists and get AI-powered music recommendations.

Install My Music and enjoy listening!

🎵 Try it here:
${SHARE_URL}`;

  /* ---------- Extra Optional Themes (preserves original default) ---------- */
  const EXTRA_THEMES = {
    pureblack:    { name: 'Pure Black',    a: '#1fc7a0', b: '#7c5cff', bg: '#000000' },
    purewhite:    { name: 'Pure White',    a: '#0ea5e9', b: '#6366f1', bg: '#ffffff' },
    midnightblue: { name: 'Midnight Blue', a: '#38bdf8', b: '#6366f1', bg: '#070d1f' },
    galaxy:       { name: 'Purple Galaxy', a: '#c084fc', b: '#ec4899', bg: '#110722' }
  };
  if (typeof THEMES === 'object' && THEMES) {
    Object.assign(THEMES, EXTRA_THEMES);
  }

  const THEME_SHOWCASE = [
    { id: 'midnight',     label: 'Original My Music', grad: 'linear-gradient(135deg,#1fc7a0,#7c5cff)' },
    { id: 'pureblack',    label: 'Pure Black',        grad: 'linear-gradient(135deg,#000000,#27272a)' },
    { id: 'purewhite',    label: 'Pure White',        grad: 'linear-gradient(135deg,#ffffff,#cbd5e1)' },
    { id: 'midnightblue', label: 'Midnight Blue',     grad: 'linear-gradient(135deg,#070d1f,#38bdf8)' },
    { id: 'galaxy',       label: 'Purple Galaxy',     grad: 'linear-gradient(135deg,#110722,#c084fc)' },
    { id: 'ocean',        label: 'Ocean Blue',        grad: 'linear-gradient(135deg,#00d2ff,#3a7bd5)' },
    { id: 'forest',       label: 'Emerald Green',     grad: 'linear-gradient(135deg,#2ecc71,#059669)' },
    { id: 'sunset',       label: 'Sunset Orange',     grad: 'linear-gradient(135deg,#ff6b4a,#f59e0b)' },
    { id: 'rose',         label: 'Rose Pink',         grad: 'linear-gradient(135deg,#ff4d8d,#ff9068)' },
    { id: 'cyberpunk',    label: 'Cyber Neon',        grad: 'linear-gradient(135deg,#ff0055,#00f0ff)' }
  ];

  /* ---------- Extended Local State (persisted safely in existing S) ---------- */
  const ensureV2State = () => {
    if (!Array.isArray(S.favorites)) S.favorites = [];
    if (!S.skipCounts || typeof S.skipCounts !== 'object') S.skipCounts = {};
    if (!S.selectedMood) S.selectedMood = 'All';
    if (!S.colorMode) S.colorMode = 'dark';
    if (!Array.isArray(S.downloadHistory)) S.downloadHistory = [];
  };

  /* ---------- Royalty-Free Synthesized Ringtone Library ---------- */
  const RINGTONES = [
    { id: 'rt_tamil_flute',   title: 'Morning Flute Breeze',   artist: 'My Music Studio', cat: 'Tamil',        dur: '0:08', kind: 'flute',   hue: 165 },
    { id: 'rt_tamil_veena',   title: 'Temple Veena Echo',      artist: 'My Music Studio', cat: 'Tamil',        dur: '0:09', kind: 'veena',   hue: 32 },
    { id: 'rt_trend_pulse',   title: 'Neon Beat Drop',         artist: 'My Music Studio', cat: 'Trending',     dur: '0:08', kind: 'pulse',   hue: 265 },
    { id: 'rt_trend_retro',   title: 'Retro Synth Ring',       artist: 'My Music Studio', cat: 'Trending',     dur: '0:08', kind: 'synth',   hue: 320 },
    { id: 'rt_eng_chime',     title: 'Crystal Pop Chime',      artist: 'My Music Studio', cat: 'English',      dur: '0:06', kind: 'chime',   hue: 205 },
    { id: 'rt_eng_guitar',    title: 'Sunset Acoustic Strum',  artist: 'My Music Studio', cat: 'English',      dur: '0:08', kind: 'guitar',  hue: 18 },
    { id: 'rt_notif_ping',    title: 'Soft Glass Ping',        artist: 'My Music Studio', cat: 'Notification', dur: '0:02', kind: 'ping',    hue: 190 },
    { id: 'rt_notif_spark',   title: 'Sparkle Alert',          artist: 'My Music Studio', cat: 'Notification', dur: '0:02', kind: 'spark',   hue: 280 },
    { id: 'rt_inst_piano',    title: 'Midnight Piano Drift',   artist: 'My Music Studio', cat: 'Instrumental', dur: '0:09', kind: 'piano',   hue: 230 },
    { id: 'rt_inst_lofi',     title: 'Warm Lofi Chord',        artist: 'My Music Studio', cat: 'Instrumental', dur: '0:09', kind: 'lofi',    hue: 150 },
    { id: 'rt_nat_rain',      title: 'Soft Monsoon Rain',      artist: 'My Music Studio', cat: 'Nature',       dur: '0:09', kind: 'rain',    hue: 195 },
    { id: 'rt_nat_ocean',     title: 'Calm Ocean Waves',       artist: 'My Music Studio', cat: 'Nature',       dur: '0:09', kind: 'ocean',   hue: 215 }
  ];

  function generateRingtoneWav(item) {
    const sr = 22050;
    const secs = item.cat === 'Notification' ? 1.8 : 8.0;
    const len = Math.floor(sr * secs);
    const buf = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF'); view.setUint32(4, 36 + len * 2, true);
    writeStr(8, 'WAVE'); writeStr(12, 'fmt '); view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sr, true); view.setUint32(28, sr * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    writeStr(36, 'data'); view.setUint32(40, len * 2, true);

    const scales = {
      flute:  [293.66, 329.63, 392.00, 440.00, 523.25, 440.00],
      veena:  [261.63, 329.63, 392.00, 440.00, 523.25, 392.00],
      pulse:  [220.00, 220.00, 261.63, 329.63, 293.66, 261.63],
      synth:  [349.23, 440.00, 523.25, 659.25, 523.25, 440.00],
      chime:  [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25],
      guitar: [196.00, 246.94, 293.66, 392.00, 329.63, 246.94],
      ping:   [880.00, 1318.5],
      spark:  [659.25, 987.77, 1318.5],
      piano:  [261.63, 329.63, 392.00, 493.88, 392.00, 329.63],
      lofi:   [220.00, 261.63, 329.63, 392.00, 329.63, 261.63]
    };

    const notes = scales[item.kind] || scales.chime;
    let seed = 1337;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
    let lp = 0;

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      let sample = 0;
      if (item.kind === 'rain' || item.kind === 'ocean') {
        const n = rand();
        lp = lp * 0.92 + n * 0.08;
        const swell = item.kind === 'ocean' ? (0.35 + 0.65 * Math.pow((Math.sin(t * 0.85) + 1) / 2, 1.8)) : 0.72;
        sample = lp * 0.48 * swell;
      } else {
        const stepDur = secs / notes.length;
        const idx = Math.min(notes.length - 1, Math.floor(t / stepDur));
        const localT = t - idx * stepDur;
        const f = notes[idx];
        const env = Math.min(1, localT / 0.03) * Math.exp(-localT * (item.cat === 'Notification' ? 4.2 : 2.1));
        sample = (Math.sin(2 * Math.PI * f * t) * 0.7 + Math.sin(2 * Math.PI * f * 2 * t) * 0.18) * env * 0.55;
        if (item.kind === 'pulse') {
          const beat = Math.exp(-((t % 0.5) * 14));
          sample += Math.sin(2 * Math.PI * 65 * t) * beat * 0.35;
        }
      }
      // Smooth fade in/out
      const fade = Math.min(1, t / 0.04, (secs - t) / 0.12);
      const val = Math.max(-1, Math.min(1, sample * fade));
      view.setInt16(44 + i * 2, val * 32767, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  /* ---------- Dedicated Offline Downloads IndexedDB ---------- */
  let dlDB = null;
  const openDownloadDB = () => new Promise(resolve => {
    try {
      const req = indexedDB.open('MyMusicDownloadsDB', 1);
      req.onupgradeneeded = e => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' });
      };
      req.onsuccess = e => { dlDB = e.target.result; resolve(dlDB); };
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  const dlPut = rec => new Promise(resolve => {
    if (!dlDB) return resolve();
    try {
      const tx = dlDB.transaction('files', 'readwrite');
      tx.objectStore('files').put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
  const dlDelete = id => new Promise(resolve => {
    if (!dlDB) return resolve();
    try {
      const tx = dlDB.transaction('files', 'readwrite');
      tx.objectStore('files').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
  const dlGetAll = () => new Promise(resolve => {
    if (!dlDB) return resolve([]);
    try {
      const tx = dlDB.transaction('files', 'readonly');
      const r = tx.objectStore('files').getAll();
      r.onsuccess = () => resolve(r.result || []);
      r.onerror = () => resolve([]);
    } catch { resolve([]); }
  });

  let offlineFiles = [];
  let discoverLang = 'All';
  let discoverSort = 'trending';
  let discoverQuery = '';
  let discoverRemoteCache = [];
  let ringtoneCat = 'All';
  let deferredInstallPrompt = null;
  let activeCloudTracks = [];

  /* ---------- Helpers ---------- */
  const timeGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 21) return 'Good evening';
    return 'Late night vibes';
  };
  const isFav = id => S.favorites.includes(id);
  const toggleFav = id => {
    if (!id) return;
    if (isFav(id)) {
      S.favorites = S.favorites.filter(x => x !== id);
      toast('Removed from Favourites');
    } else {
      S.favorites.unshift(id);
      toast('Saved to Favourites ❤️');
    }
    saveSettings();
    updateFavButton();
    renderAllV2Sections();
    scheduleCloudSync();
  };
  const isUserUpload = t => !!t && !t.id.startsWith('trend_') && !t.id.startsWith('rt_') && !t.id.startsWith('demo_') && t.source !== 'cloud_catalog';

  let syncTimer = null;
  const scheduleCloudSync = () => {
    if (!window.MyMusicCloud?.getStatus?.().signedIn) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      window.MyMusicCloud.syncUserDataUp({
        name: S.name,
        about: S.about,
        theme: S.theme,
        mode: S.colorMode,
        frame: S.frame,
        visMode: S.visMode,
        playlists,
        favorites: S.favorites,
        recentHistory: S.recentHistory,
        aiStats: { skipCounts: S.skipCounts, selectedMood: S.selectedMood },
        downloadRecords: S.downloadHistory
      });
    }, 1500);
  };

  /* ---------- Theme Mode & Extended Theme Application ---------- */
  const applyV2Theme = () => {
    document.documentElement.dataset.theme = S.theme || 'midnight';
    document.documentElement.dataset.mode = S.colorMode || 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    const tObj = THEMES[S.theme];
    if (meta && tObj) meta.setAttribute('content', tObj.bg || (S.colorMode === 'light' ? '#f4f7fb' : '#13171f'));
  };

  const origApplyDesign = typeof applyDesign === 'function' ? applyDesign : null;
  if (origApplyDesign) {
    window.applyDesign = function () {
      origApplyDesign.apply(this, arguments);
      applyV2Theme();
      renderThemeGallery();
    };
  }

  /* ---------- Inject DOM Shell Cleanly ---------- */
  function injectWelcomeAndBanner() {
    if (!$('v2-welcome')) {
      const w = document.createElement('div');
      w.id = 'v2-welcome';
      w.className = 'v2-welcome';
      w.hidden = !!localStorage.getItem('my_music_welcomed_v2');
      w.innerHTML = `
        <div class="v2-welcome-card">
          <img class="v2-welcome-logo" src="./icon-192.png" alt="My Music Logo" />
          <h1>Welcome to My Music 🎵</h1>
          <p>Your music, your mood, your world.</p>
          <div class="v2-welcome-btns">
            <button class="v2-btn-primary" id="v2-w-explore">Explore Music</button>
            <button class="v2-btn-ghost" id="v2-w-install">Install My Music</button>
            <button class="v2-btn-ghost" id="v2-w-share">Share with Friends</button>
          </div>
        </div>
      `;
      document.body.appendChild(w);
    }

    const homeView = $('view-home');
    if (homeView && !$('v2-install-banner')) {
      const banner = document.createElement('div');
      banner.id = 'v2-install-banner';
      banner.className = 'v2-install-banner';
      banner.hidden = true;
      banner.innerHTML = `
        <div>
          <strong>Install My Music on your phone</strong>
          <small>Fast full-screen app experience + offline support</small>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button class="btn-pill primary" id="v2-banner-install" style="padding:7px 14px;font-size:0.78rem;">Install</button>
          <button class="v2-ico-btn" id="v2-banner-close" aria-label="Dismiss">✕</button>
        </div>
      `;
      homeView.prepend(banner);
    }

    if (homeView && !$('v2-home-extra')) {
      const greet = document.createElement('div');
      greet.id = 'v2-home-greeting';
      greet.className = 'v2-home-greeting';
      greet.innerHTML = `
        <div>
          <h2 id="v2-greet-title">${timeGreeting()}</h2>
          <small>Discover trending songs, ringtones & AI picks</small>
        </div>
        <button class="btn-pill" id="v2-btn-open-discover" style="padding:7px 14px;font-size:0.78rem;">Discover</button>
      `;
      const banner = $('v2-install-banner');
      if (banner) banner.after(greet);
      else homeView.prepend(greet);

      const extra = document.createElement('div');
      extra.id = 'v2-home-extra';
      extra.innerHTML = `
        <div class="v2-section">
          <div class="v2-section-head">
            <h3>Popular Ringtones</h3>
            <button class="chip" id="v2-home-all-rt">See all</button>
          </div>
          <div class="v2-list" id="v2-home-ringtones"></div>
        </div>
        <div class="v2-section">
          <div class="v2-section-head">
            <h3>Recommended For You</h3>
            <button class="chip" id="v2-home-all-ai">AI Assistant</button>
          </div>
          <div class="v2-list" id="v2-home-ai-recs"></div>
        </div>
        <div class="v2-section">
          <div class="v2-section-head"><h3>Your Favourite Artists</h3></div>
          <div class="v2-chip-row" id="v2-home-artists"></div>
        </div>
      `;
      homeView.appendChild(extra);
    }
  }

  function injectDiscoverAndNav() {
    // Add Discover tab to desktop nav
    const dTabs = $('desktop-tabs');
    if (dTabs && !dTabs.querySelector('[data-view="discover"]')) {
      const btn = document.createElement('button');
      btn.dataset.view = 'discover';
      btn.textContent = 'Discover';
      btn.className = (dTabs.children[0]?.className || '').replace(/\bon\b/g, '').trim();
      btn.addEventListener('click', () => switchView('discover'));
      dTabs.insertBefore(btn, dTabs.children[1] || null);
    }

    // Add Discover View right after Home
    if (!$('view-discover')) {
      const sec = document.createElement('section');
      sec.className = 'view';
      sec.id = 'view-discover';
      sec.innerHTML = `
        <div class="v2-section-head" style="margin-top:4px;">
          <h3 style="font-size:1.3rem;">Discover Music</h3>
          <span class="v2-badge stream">Central Catalog</span>
        </div>
        <div class="v2-search-bar">
          <input id="v2-disc-search" type="search" placeholder="Search trending Tamil, English, Hindi, regional..." />
          <select id="v2-disc-sort" aria-label="Sort">
            <option value="trending">Trending</option>
            <option value="popular">Most Played</option>
            <option value="az">A–Z</option>
          </select>
        </div>
        <div class="v2-chip-row" id="v2-disc-langs">
          <button class="chip on" data-lang="All">All</button>
          <button class="chip" data-lang="Tamil">Tamil</button>
          <button class="chip" data-lang="English">English</button>
          <button class="chip" data-lang="Hindi">Hindi</button>
          <button class="chip" data-lang="Regional">Regional</button>
        </div>
        <div class="v2-section">
          <div class="v2-section-head">
            <h3 id="v2-disc-list-title">Trending Songs</h3>
            <span id="v2-disc-count" style="font-size:0.78rem;color:var(--mu);"></span>
          </div>
          <div class="v2-list" id="v2-disc-list"></div>
        </div>
        <div class="v2-section">
          <div class="v2-section-head">
            <h3>Ringtone Library</h3>
            <span class="v2-badge offline">Authorized Download</span>
          </div>
          <div class="v2-chip-row" id="v2-rt-cats">
            <button class="chip on" data-rtcat="All">All</button>
            <button class="chip" data-rtcat="Trending">Trending</button>
            <button class="chip" data-rtcat="Tamil">Tamil</button>
            <button class="chip" data-rtcat="English">English</button>
            <button class="chip" data-rtcat="Notification">Notifications</button>
            <button class="chip" data-rtcat="Instrumental">Instrumental</button>
            <button class="chip" data-rtcat="Nature">Nature</button>
          </div>
          <div class="v2-list" id="v2-rt-list" style="margin-top:8px;"></div>
        </div>
      `;
      $('view-home').after(sec);
    }

    // Upgrade mobile bottom nav: Home | Discover | Library | AI | Profile
    const mNav = $('mobile-nav');
    if (mNav && !mNav.dataset.v2) {
      mNav.dataset.v2 = '1';
      mNav.innerHTML = `
        <button data-v2nav="home" class="on" aria-label="Home">
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
          <span>Home</span>
        </button>
        <button data-v2nav="discover" aria-label="Discover">
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
          <span>Discover</span>
        </button>
        <button data-v2nav="library" aria-label="My Library">
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
          <span>Library</span>
        </button>
        <button data-v2nav="ai" aria-label="AI Assistant">
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>
          <span>AI</span>
        </button>
        <button data-v2nav="settings" aria-label="Profile">
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
          <span>Profile</span>
        </button>
      `;
    }
  }

  function injectLibrarySeparation() {
    const libView = $('view-library');
    if (!libView || $('v2-lib-extras')) return;
    const extras = document.createElement('div');
    extras.id = 'v2-lib-extras';
    extras.innerHTML = `
      <div class="v2-section">
        <div class="v2-section-head">
          <h3>Favourites ❤️</h3>
          <span id="v2-fav-count" style="font-size:0.78rem;color:var(--mu);"></span>
        </div>
        <div class="v2-list" id="v2-fav-list"></div>
      </div>
      <div class="v2-section">
        <div class="v2-section-head">
          <h3>My Uploads (Private Local Files)</h3>
          <button class="btn-pill primary" id="v2-btn-upload-personal" style="padding:6px 12px;font-size:0.76rem;">+ Upload Song</button>
        </div>
        <div class="v2-list" id="v2-uploads-list"></div>
      </div>
      <div class="v2-section">
        <div class="v2-section-head">
          <h3>Offline Downloads</h3>
          <span class="v2-badge offline" id="v2-dl-count">0 files</span>
        </div>
        <div class="v2-list" id="v2-downloads-list"></div>
      </div>
    `;
    libView.appendChild(extras);
  }

  function injectAIAnalytics() {
    const aiView = $('view-ai');
    if (!aiView || $('v2-ai-analytics')) return;
    const box = document.createElement('div');
    box.id = 'v2-ai-analytics';
    box.className = 'v2-section';
    box.innerHTML = `
      <div class="v2-stats-grid">
        <div class="v2-stat-card"><small>Total Plays</small><strong id="v2-stat-plays">0</strong></div>
        <div class="v2-stat-card"><small>Favourites</small><strong id="v2-stat-favs">0</strong></div>
        <div class="v2-stat-card"><small>Top Artist</small><strong id="v2-stat-artist" style="font-size:0.9rem;">—</strong></div>
        <div class="v2-stat-card"><small>Skipped</small><strong id="v2-stat-skips">0</strong></div>
      </div>
      <div class="v2-insight-box" id="v2-ai-insight">Play a few songs and I'll analyze your mood, favourite artists, and listening patterns!</div>
      <div class="v2-section-head"><h3>Mood Recommendations</h3></div>
      <div class="v2-chip-row" id="v2-mood-chips">
        <button class="chip on" data-mood="All">All</button>
        <button class="chip" data-mood="Melody">Melody</button>
        <button class="chip" data-mood="Energetic">Energetic</button>
        <button class="chip" data-mood="Chill">Chill</button>
        <button class="chip" data-mood="Devotional">Devotional</button>
        <button class="chip" data-mood="Focus">Focus</button>
      </div>
    `;
    aiView.prepend(box);
  }

  function injectProfileExtras() {
    const setView = $('view-settings');
    if (!setView || $('v2-profile-extras')) return;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(SHARE_URL)}`;
    const wrap = document.createElement('div');
    wrap.id = 'v2-profile-extras';
    wrap.innerHTML = `
      <div class="v2-section">
        <div class="v2-section-head">
          <h3>Cloud Sync (Firebase)</h3>
          <span class="v2-cloud-status"><i class="v2-cloud-dot" id="v2-cloud-dot"></i><span id="v2-cloud-label">Local mode</span></span>
        </div>
        <div class="v2-cloud-card">
          <p style="margin:0 0 10px;font-size:0.82rem;color:var(--mu);" id="v2-cloud-desc">
            Connected to project <code>music-player-685b2</code>. Sign in to sync favourites, playlists, preferences, and history privately.
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn-pill primary" id="v2-btn-google">Sign in with Google</button>
            <button class="btn-pill" id="v2-btn-guest">Guest Cloud Sync</button>
            <button class="btn-pill" id="v2-btn-sync-now" hidden>Sync Now</button>
            <button class="btn-pill" id="v2-btn-logout" hidden>Sign Out</button>
          </div>
        </div>
      </div>

      <div class="v2-section">
        <div class="v2-section-head">
          <h3>Optional Themes (10)</h3>
          <div style="display:flex;gap:6px;">
            <button class="chip" id="v2-mode-dark">Dark</button>
            <button class="chip" id="v2-mode-light">Light</button>
          </div>
        </div>
        <div class="v2-theme-grid" id="v2-theme-gallery"></div>
      </div>

      <div class="v2-section">
        <div class="v2-section-head">
          <h3>Share My Music</h3>
          <button class="chip" id="v2-open-welcome">Welcome Screen</button>
        </div>
        <div class="v2-share-card">
          <div class="v2-share-grid">
            <div class="v2-qr-box">
              <img src="${qrUrl}" alt="My Music QR Code" onerror="this.outerHTML='<span style=&quot;color:#111;font-size:0.75rem;text-align:center;&quot;>QR offline</span>'" />
            </div>
            <div style="flex:1;min-width:200px;">
              <strong style="font-size:0.95rem;">Invite friends to My Music 🎧</strong>
              <p style="margin:6px 0 0;font-size:0.8rem;color:var(--mu);line-height:1.45;">
                Share trending songs, ringtones, playlists, and AI recommendations with your friends!
              </p>
              <div class="v2-share-actions">
                <button class="btn-pill primary" id="v2-share-native">Share App</button>
                <button class="btn-pill" id="v2-share-wa">WhatsApp</button>
                <button class="btn-pill" id="v2-share-copy">Copy Link</button>
                <button class="btn-pill" id="v2-btn-install-prof">Install App</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="v2-section">
        <div class="v2-section-head"><h3>Install on Android / Mobile</h3></div>
        <div class="v2-cloud-card" style="font-size:0.82rem;color:var(--mu);line-height:1.55;">
          • <b>Android (Chrome):</b> Tap the <b>Install</b> button above or menu <b>⋮ → Add to Home screen / Install app</b>.<br/>
          • <b>iPhone (Safari):</b> Tap <b>Share → Add to Home Screen</b>.<br/>
          • Works full-screen like a native app with offline shell caching!
        </div>
      </div>
    `;
    setView.appendChild(wrap);
  }

  function injectPlayerButtons() {
    const moreBtn = $('btn-player-more');
    if (moreBtn && !$('v2-btn-fav-player')) {
      const fav = document.createElement('button');
      fav.id = 'v2-btn-fav-player';
      fav.className = 'v2-ico-btn fav';
      fav.title = 'Add to Favourites';
      fav.setAttribute('aria-label', 'Favourite');
      fav.textContent = '♡';
      moreBtn.parentNode.insertBefore(fav, moreBtn);

      const qBtn = document.createElement('button');
      qBtn.id = 'v2-btn-queue-open';
      qBtn.className = 'v2-ico-btn';
      qBtn.title = 'Playing Queue';
      qBtn.setAttribute('aria-label', 'Queue');
      qBtn.textContent = '☰';
      moreBtn.parentNode.insertBefore(qBtn, moreBtn);
    }

    if (!$('v2-modal-queue')) {
      const m = document.createElement('div');
      m.id = 'v2-modal-queue';
      m.className = 'overlay';
      m.innerHTML = `
        <div class="sheet">
          <div class="sheet-head">
            <h3>Playing Queue</h3>
            <button class="btn-icon" id="v2-queue-close" aria-label="Close">✕</button>
          </div>
          <div class="sheet-body"><div class="v2-list" id="v2-queue-list"></div></div>
        </div>
      `;
      document.body.appendChild(m);
    }
  }

  function updateFavButton() {
    const btn = $('v2-btn-fav-player');
    if (!btn || !currentTrack) return;
    const on = isFav(currentTrack.id);
    btn.classList.toggle('on', on);
    btn.textContent = on ? '♥' : '♡';
  }

  /* ---------- Render Functions ---------- */
  function renderThemeGallery() {
    const el = $('v2-theme-gallery');
    if (!el) return;
    el.innerHTML = THEME_SHOWCASE.map(t => `
      <button class="v2-theme-tile ${S.theme === t.id ? 'on' : ''}" data-v2theme="${t.id}">
        <div class="v2-theme-swatch" style="background:${t.grad};"></div>
        ${esc(t.label)}
      </button>
    `).join('');
    $('v2-mode-dark')?.classList.toggle('on', S.colorMode !== 'light');
    $('v2-mode-light')?.classList.toggle('on', S.colorMode === 'light');
  }

  function renderRingtoneList(targetId, limit = 99) {
    const el = $(targetId);
    if (!el) return;
    const list = RINGTONES.filter(r => targetId === 'v2-home-ringtones' || ringtoneCat === 'All' || r.cat === ringtoneCat).slice(0, limit);
    el.innerHTML = list.map(r => {
      const saved = offlineFiles.some(f => f.id === r.id);
      return `
        <div class="v2-item">
          <div class="v2-item-art" style="background:linear-gradient(135deg,hsl(${r.hue} 70% 48%),hsl(${(r.hue + 45) % 360} 65% 28%));">🔔</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(r.title)}</div>
            <div class="v2-item-sub">${esc(r.cat)} · ${r.dur} · Royalty-Free</div>
            <span class="v2-badge ${saved ? 'offline' : ''}">${saved ? '✓ Downloaded Offline' : 'Free Download'}</span>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn" data-rt-play="${r.id}" title="Play">▶</button>
            <button class="v2-ico-btn" data-rt-dl="${r.id}" title="${saved ? 'Already downloaded' : 'Download WAV'}">${saved ? '✓' : '↓'}</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderDiscoverList() {
    const el = $('v2-disc-list');
    if (!el) return;
    let pool = [...songs, ...activeCloudTracks, ...discoverRemoteCache];
    const seen = new Set();
    pool = pool.filter(s => {
      const k = (s.name || '').toLowerCase() + '|' + (s.artist || '').toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    if (discoverLang !== 'All') {
      pool = pool.filter(s => {
        const txt = `${s.lang || ''} ${s.genre || ''} ${s.pl || ''}`.toLowerCase();
        if (discoverLang === 'Tamil') return txt.includes('tamil') || txt.includes('jailer') || s.id.startsWith('trend_');
        if (discoverLang === 'English') return txt.includes('english') || txt.includes('pop') || txt.includes('hip-hop') || txt.includes('alternative');
        if (discoverLang === 'Hindi') return txt.includes('hindi') || txt.includes('bollywood');
        return txt.includes('telugu') || txt.includes('malayalam') || txt.includes('regional') || txt.includes('kannada');
      });
    }
    if (discoverQuery.trim()) {
      const q = discoverQuery.trim().toLowerCase();
      pool = pool.filter(s => `${s.name} ${s.artist || ''} ${s.pl || ''}`.toLowerCase().includes(q));
    }
    if (discoverSort === 'popular') pool.sort((a, b) => (b.plays || 0) - (a.plays || 0));
    else if (discoverSort === 'az') pool.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    $('v2-disc-count').textContent = `${pool.length} tracks`;
    el.innerHTML = pool.length ? pool.slice(0, 40).map(s => {
      const downloadable = !!s.blob;
      return `
        <div class="v2-item">
          <div class="v2-item-art" style="${getArtworkStyle(s)}">${s.thumb ? '' : esc((s.name[0] || '♪').toUpperCase())}</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(s.name)}</div>
            <div class="v2-item-sub">${esc(s.artist || 'Music')} ${s.pl ? '· ' + esc(s.pl) : ''}</div>
            <span class="v2-badge ${downloadable ? 'offline' : 'stream'}">${downloadable ? 'Local File' : '30s Stream Preview'}</span>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn fav ${isFav(s.id) ? 'on' : ''}" data-v2-fav="${esc(s.id)}">${isFav(s.id) ? '♥' : '♡'}</button>
            <button class="v2-ico-btn" data-v2-play="${esc(s.id)}">▶</button>
          </div>
        </div>
      `;
    }).join('') : '<p style="color:var(--mu);font-size:0.84rem;">No songs match. Try another language tab or search term!</p>';
  }

  function renderLibraryExtras() {
    // Favourites
    const favSongs = S.favorites.map(id => songs.find(s => s.id === id)).filter(Boolean);
    if ($('v2-fav-count')) $('v2-fav-count').textContent = `${favSongs.length} liked`;
    if ($('v2-fav-list')) {
      $('v2-fav-list').innerHTML = favSongs.length ? favSongs.map(s => `
        <div class="v2-item">
          <div class="v2-item-art" style="${getArtworkStyle(s)}">${s.thumb ? '' : '♪'}</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(s.name)}</div>
            <div class="v2-item-sub">${esc(s.artist || 'Music')}</div>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn fav on" data-v2-fav="${esc(s.id)}">♥</button>
            <button class="v2-ico-btn" data-v2-play="${esc(s.id)}">▶</button>
          </div>
        </div>
      `).join('') : '<p style="color:var(--mu);font-size:0.82rem;">Tap ♡ on any song to save it to Favourites.</p>';
    }

    // Personal Uploads (strictly separated from central trending catalog)
    const uploads = songs.filter(isUserUpload);
    if ($('v2-uploads-list')) {
      $('v2-uploads-list').innerHTML = uploads.length ? uploads.map(s => `
        <div class="v2-item">
          <div class="v2-item-art" style="${getArtworkStyle(s)}">${s.thumb ? '' : '♪'}</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(s.name)}</div>
            <div class="v2-item-sub">${esc(s.artist || 'Personal Upload')}</div>
            <span class="v2-badge offline">Personal Full Song</span>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn" data-v2-play="${esc(s.id)}">▶</button>
          </div>
        </div>
      `).join('') : '<p style="color:var(--mu);font-size:0.82rem;">No personal songs uploaded yet. Tap "+ Upload Song" to add your own full-length MP3/video!</p>';
    }

    // Offline Downloads
    if ($('v2-dl-count')) $('v2-dl-count').textContent = `${offlineFiles.length} files`;
    if ($('v2-downloads-list')) {
      $('v2-downloads-list').innerHTML = offlineFiles.length ? offlineFiles.map(d => `
        <div class="v2-item">
          <div class="v2-item-art" style="background:linear-gradient(135deg,#22c55e,#0f766e);">↓</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(d.name)}</div>
            <div class="v2-item-sub">${esc(d.category || 'Offline Audio')} · ${((d.size || 0) / 1024).toFixed(0)} KB</div>
            <span class="v2-badge offline">Offline Ready</span>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn" data-dl-play="${esc(d.id)}" title="Play offline">▶</button>
            <button class="v2-ico-btn" data-dl-rm="${esc(d.id)}" title="Remove">🗑</button>
          </div>
        </div>
      `).join('') : '<p style="color:var(--mu);font-size:0.82rem;">No offline downloads yet. Download royalty-free ringtones from Discover → Ringtone Library!</p>';
    }
  }

  function renderAIInsights() {
    const totalPlays = songs.reduce((sum, s) => sum + (s.plays || 0), 0);
    const totalSkips = Object.values(S.skipCounts).reduce((a, b) => a + b, 0);
    const artistCounts = {};
    songs.forEach(s => {
      if (!s.plays || !s.artist) return;
      const a = s.artist.split(/[,&]/)[0].trim();
      artistCounts[a] = (artistCounts[a] || 0) + s.plays;
    });
    const topArtist = Object.entries(artistCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

    if ($('v2-stat-plays')) $('v2-stat-plays').textContent = totalPlays;
    if ($('v2-stat-favs')) $('v2-stat-favs').textContent = S.favorites.length;
    if ($('v2-stat-artist')) $('v2-stat-artist').textContent = topArtist;
    if ($('v2-stat-skips')) $('v2-stat-skips').textContent = totalSkips;

    if ($('v2-ai-insight')) {
      const recents = typeof getRecentTracks === 'function' ? getRecentTracks(3) : [];
      if (topArtist !== '—') {
        $('v2-ai-insight').innerHTML = `Your most played artist is <b>${esc(topArtist)}</b>! ${recents.length ? `Because you recently listened to <b>${esc(recents[0].name)}</b>, I picked similar tracks below.` : ''} Select a mood pill to tailor your recommendations.`;
      } else {
        $('v2-ai-insight').innerHTML = `Discover something new today! Play a few Tamil melodies, mass beats, or ringtones and I'll learn your exact taste.`;
      }
    }

    // Home AI Recs & Favourite Artists
    const moodFilter = s => {
      const m = S.selectedMood || 'All';
      const txt = `${s.name} ${s.pl || ''} ${s.genre || ''}`.toLowerCase();
      if (m === 'Melody') return txt.includes('melod') || /minnale|uyirey|rathamaarey|rathinamo|mazhai|vazhithunaiye|munbe|vennilavu/.test(txt);
      if (m === 'Energetic') return /hukum|kaavaalaa|hunter|manasilaayo|matta|whistle|badass|chikitu|powerhouse|monica|kanimaa|jujubee|jinguchaa/.test(txt);
      if (m === 'Devotional') return /om sivoham|shiva|temple|veena/.test(txt);
      if (m === 'Chill' || m === 'Focus') return /aasa|katchi|sithira|golden|vazhithunaiye|vennilavu|hey minnale/.test(txt);
      return true;
    };
    const recs = songs.filter(moodFilter).slice(0, 4);
    if ($('v2-home-ai-recs')) {
      $('v2-home-ai-recs').innerHTML = recs.map(s => `
        <div class="v2-item">
          <div class="v2-item-art" style="${getArtworkStyle(s)}">${s.thumb ? '' : '♪'}</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(s.name)}</div>
            <div class="v2-item-sub">${esc(s.artist || 'Music')}</div>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn fav ${isFav(s.id) ? 'on' : ''}" data-v2-fav="${esc(s.id)}">${isFav(s.id) ? '♥' : '♡'}</button>
            <button class="v2-ico-btn" data-v2-play="${esc(s.id)}">▶</button>
          </div>
        </div>
      `).join('');
    }

    const artists = [...new Set(songs.map(s => (s.artist || '').split(/[,&]/)[0].trim()).filter(Boolean))].slice(0, 10);
    if ($('v2-home-artists')) {
      $('v2-home-artists').innerHTML = artists.map(a => `<button class="chip" data-artist-jump="${esc(a)}">${esc(a)}</button>`).join('');
    }
  }

  function renderQueueModal() {
    const el = $('v2-queue-list');
    if (!el) return;
    el.innerHTML = queue.length ? queue.map((id, i) => {
      const s = songs.find(x => x.id === id);
      if (!s) return '';
      const cur = currentTrack && currentTrack.id === s.id;
      return `
        <div class="v2-item" style="${cur ? 'border-color:var(--accent-a);' : ''}">
          <span style="width:20px;font-size:0.75rem;color:var(--mu);text-align:center;">${i + 1}</span>
          <div class="v2-item-art" style="${getArtworkStyle(s)};width:38px;height:38px;">${s.thumb ? '' : '♪'}</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(s.name)}</div>
            <div class="v2-item-sub">${esc(s.artist || 'Music')}</div>
          </div>
          <button class="v2-ico-btn" data-v2-play="${esc(s.id)}">▶</button>
        </div>
      `;
    }).join('') : '<p style="color:var(--mu);font-size:0.84rem;">Queue is empty.</p>';
  }

  function renderAllV2Sections() {
    if ($('v2-greet-title')) $('v2-greet-title').textContent = timeGreeting();
    renderRingtoneList('v2-home-ringtones', 4);
    renderRingtoneList('v2-rt-list', 20);
    renderDiscoverList();
    renderLibraryExtras();
    renderAIInsights();
    renderThemeGallery();
    updateFavButton();
  }

  /* ---------- Download Flow (with Permission Confirmation & Progress) ---------- */
  async function downloadRingtoneWithPermission(rtId) {
    const rt = RINGTONES.find(x => x.id === rtId);
    if (!rt) return;
    if (offlineFiles.some(f => f.id === rt.id)) {
      toast(`"${rt.title}" is already downloaded offline`);
      return;
    }
    const ok = window.confirm(`Download "${rt.title}" (royalty-free WAV, offline ready) to My Music?`);
    if (!ok) return;

    toast(`Downloading "${rt.title}" (0%)...`);
    await new Promise(r => setTimeout(r, 120));
    const blob = generateRingtoneWav(rt);
    toast(`Downloading "${rt.title}" (65%)...`);
    await new Promise(r => setTimeout(r, 150));

    const rec = {
      id: rt.id,
      name: rt.title,
      artist: rt.artist,
      category: `Ringtone · ${rt.cat}`,
      size: blob.size,
      blob,
      downloadedAt: Date.now()
    };
    await dlPut(rec);
    offlineFiles.unshift(rec);
    S.downloadHistory.unshift({ id: rt.id, name: rt.title, at: rec.downloadedAt });
    S.downloadHistory = S.downloadHistory.slice(0, 50);
    saveSettings();
    scheduleCloudSync();
    renderAllV2Sections();
    toast(`Download complete: "${rt.title}" saved offline ✓`);
  }

  function playRingtoneById(rtId) {
    const offline = offlineFiles.find(f => f.id === rtId);
    const rt = RINGTONES.find(x => x.id === rtId);
    if (!offline && !rt) return;
    const blob = offline ? offline.blob : generateRingtoneWav(rt);
    const track = {
      id: rtId,
      name: rt ? rt.title : offline.name,
      artist: rt ? `${rt.artist} · ${rt.cat}` : offline.category,
      genre: 'Ringtone',
      video: false,
      blob,
      lyrics: [],
      lyricsTa: [],
      lyricsEn: [],
      isExternal: true
    };
    playTrack(track.id, null, track);
    if (window.innerWidth < 960) $('mobile-player-sheet')?.classList.add('on');
  }

  /* ---------- Fetch Authorized Preview Search for English/Hindi/Regional ---------- */
  async function loadDiscoverLanguage(lang) {
    discoverLang = lang;
    if (lang !== 'All' && lang !== 'Tamil') {
      const q = lang === 'English' ? 'Top English Pop Hits 2025' : lang === 'Hindi' ? 'Trending Hindi Bollywood Hits' : 'Trending Telugu Malayalam Hits';
      try {
        const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&limit=10`);
        const j = await res.json();
        discoverRemoteCache = (j.results || []).filter(x => x.previewUrl).map(x => ({
          id: 'cat_' + x.trackId,
          name: x.trackName,
          artist: x.artistName,
          genre: lang,
          lang,
          pl: `${lang} Trending`,
          thumb: (x.artworkUrl100 || '').replace('100x100bb', '300x300bb'),
          previewUrl: x.previewUrl,
          plays: 0,
          isExternal: true
        }));
      } catch {
        discoverRemoteCache = [];
      }
    } else {
      discoverRemoteCache = [];
    }
    renderDiscoverList();
  }

  /* ---------- Casual Conversational AI Wrapper ---------- */
  const origHandleAIChat = typeof handleAIChat === 'function' ? handleAIChat : null;
  if (origHandleAIChat) {
    window.handleAIChat = async function (promptText) {
      const q = (promptText || '').trim();
      if (!q) return;
      const lower = q.toLowerCase();

      if (/^(hi|hey|hello|vanakkam|yo|hii+)\b[!.\s]*$/i.test(lower)) {
        $('ai-chat-input').value = '';
        addChatBubble('user', q);
        addChatBubble('bot', 'Hey! 🎵 What are you listening to today? Want some Tamil melodies, trending hits, or calm ringtones?', [
          { label: 'Tamil Melodies', attr: 'data-ai-prompt="Suggest some Tamil melody songs"' },
          { label: 'I\'m Bored', attr: 'data-ai-prompt="I\'m bored"' },
          { label: 'Recent Plays', attr: 'data-ai-prompt="What did I listen to recently?"' }
        ]);
        return;
      }

      if (/bored|bore|mood off|sad|change mood/i.test(lower)) {
        $('ai-chat-input').value = '';
        addChatBubble('user', q);
        addChatBubble('bot', "Let's change your mood! Want some energetic mass beats or peaceful melodies?", [
          { label: '⚡ Energetic Beats', attr: 'data-ai-prompt="energetic tamil hits"' },
          { label: '🌙 Peaceful Melodies', attr: 'data-ai-prompt="peaceful tamil melody"' }
        ]);
        return;
      }

      if (/playlist|suggest.*list/i.test(lower)) {
        $('ai-chat-input').value = '';
        addChatBubble('user', q);
        addChatBubble('bot', 'Try mixing these vibes: "Jailer & Mass Hits" for high energy, "Tamil Melodies" for calm nights, or build your own in My Library → Playlists!');
        return;
      }

      if (/what.*genre|explain.*genre|lofi|synthwave|melody/i.test(lower)) {
        $('ai-chat-input').value = '';
        addChatBubble('user', q);
        addChatBubble('bot', 'Quick vibe guide: Melody focuses on smooth vocals & emotional harmonies (like Amaran / A.R. Rahman). Mass/Kuthu brings heavy percussion & energy (like Jailer / Anirudh). Lofi blends warm chords for chill focus.');
        return;
      }

      if (/help|how.*use|install|ringtone/i.test(lower)) {
        $('ai-chat-input').value = '';
        addChatBubble('user', q);
        addChatBubble('bot', 'You can explore trending tracks & downloadable ringtones in Discover, manage Favourites / Uploads / Offline Downloads in My Library, customize 10 themes in Profile, and install My Music to your phone from Profile → Install App!');
        return;
      }

      if (/melody|energetic|peaceful/i.test(lower)) {
        S.selectedMood = /energetic/i.test(lower) ? 'Energetic' : 'Melody';
        saveSettings();
        renderAIInsights();
        $('ai-chat-input').value = '';
        addChatBubble('user', q);
        const picks = songs.filter(s =>
          S.selectedMood === 'Energetic'
            ? /hukum|kaavaalaa|hunter|manasilaayo|matta|badass|chikitu|powerhouse|monica|kanimaa/i.test(s.name)
            : /minnale|uyirey|rathamaarey|rathinamo|mazhai|vazhithunaiye|vennilavu/i.test(s.name)
        ).slice(0, 4);
        const chips = picks.map(p => ({ label: `▶ ${p.name}`, attr: `data-v2-play="${esc(p.id)}"` }));
        addChatBubble('bot', `Sure! Here are some ${S.selectedMood.toLowerCase()} Tamil picks you might love:`, chips);
        return;
      }

      return origHandleAIChat.apply(this, arguments);
    };
  }

  /* ---------- Sharing & PWA Install ---------- */
  async function shareApp() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Music', text: SHARE_MSG, url: SHARE_URL });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(SHARE_MSG);
      toast('Invitation message & link copied! 📋');
    } catch {
      window.prompt('Copy this invite message:', SHARE_MSG);
    }
  }

  async function triggerInstall() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const res = await deferredInstallPrompt.userChoice;
      if (res?.outcome === 'accepted') toast('Installing My Music to your device!');
      deferredInstallPrompt = null;
      if ($('v2-install-banner')) $('v2-install-banner').hidden = true;
    } else {
      toast('On Android Chrome: tap ⋮ → Install app / Add to Home screen');
    }
  }

  /* ---------- Firebase Cloud UI Bindings ---------- */
  function bindCloudUI() {
    const updateUI = st => {
      const dot = $('v2-cloud-dot');
      const lbl = $('v2-cloud-label');
      const desc = $('v2-cloud-desc');
      if (!dot || !lbl) return;
      dot.classList.toggle('on', st.signedIn);
      lbl.textContent = st.signedIn ? (st.displayName || 'Signed in') : 'Local mode';
      if (desc && st.signedIn) {
        desc.innerHTML = `Synced with <b>music-player-685b2</b> as <b>${esc(st.email || st.displayName)}</b>. Your personal uploads stay private on your device.`;
      }
      if ($('v2-btn-sync-now')) $('v2-btn-sync-now').hidden = !st.signedIn;
      if ($('v2-btn-logout')) $('v2-btn-logout').hidden = !st.signedIn;
      if ($('v2-btn-google')) $('v2-btn-google').hidden = st.signedIn;
      if ($('v2-btn-guest')) $('v2-btn-guest').hidden = st.signedIn;
    };

    if (window.MyMusicCloud) {
      window.MyMusicCloud.onStatusChange(updateUI);
      updateUI(window.MyMusicCloud.getStatus());
      window.MyMusicCloud.fetchCentralCatalog().then(cat => {
        if (cat?.songs?.length) {
          activeCloudTracks = cat.songs;
          renderDiscoverList();
        }
      }).catch(() => {});
    }
  }

  /* ---------- Global Delegated Event Wiring ---------- */
  document.addEventListener('click', async e => {
    const navBtn = e.target.closest('[data-v2nav]');
    if (navBtn) {
      const v = navBtn.dataset.v2nav;
      switchView(v);
      qsa('#mobile-nav button').forEach(b => b.classList.toggle('on', b.dataset.v2nav === v));
      return;
    }

    const favBtn = e.target.closest('[data-v2-fav]');
    if (favBtn) { toggleFav(favBtn.dataset.v2Fav); return; }

    const playBtn = e.target.closest('[data-v2-play]');
    if (playBtn) {
      const id = playBtn.dataset.v2Play;
      const local = songs.find(s => s.id === id);
      const ext = discoverRemoteCache.find(s => s.id === id) || activeCloudTracks.find(s => s.id === id);
      if (local) playTrack(id, songs.map(s => s.id));
      else if (ext) playTrack(ext.id, null, ext);
      if (window.innerWidth < 960) $('mobile-player-sheet')?.classList.add('on');
      return;
    }

    const rtPlay = e.target.closest('[data-rt-play]');
    if (rtPlay) { playRingtoneById(rtPlay.dataset.rtPlay); return; }

    const rtDl = e.target.closest('[data-rt-dl]');
    if (rtDl) { await downloadRingtoneWithPermission(rtDl.dataset.rtDl); return; }

    const dlPlay = e.target.closest('[data-dl-play]');
    if (dlPlay) { playRingtoneById(dlPlay.dataset.dlPlay); return; }

    const dlRm = e.target.closest('[data-dl-rm]');
    if (dlRm) {
      const id = dlRm.dataset.dlRm;
      await dlDelete(id);
      offlineFiles = offlineFiles.filter(x => x.id !== id);
      renderAllV2Sections();
      toast('Removed offline file');
      return;
    }

    const langChip = e.target.closest('#v2-disc-langs [data-lang]');
    if (langChip) {
      qsa('#v2-disc-langs .chip').forEach(c => c.classList.toggle('on', c === langChip));
      await loadDiscoverLanguage(langChip.dataset.lang);
      return;
    }

    const rtChip = e.target.closest('#v2-rt-cats [data-rtcat]');
    if (rtChip) {
      ringtoneCat = rtChip.dataset.rtcat;
      qsa('#v2-rt-cats .chip').forEach(c => c.classList.toggle('on', c === rtChip));
      renderRingtoneList('v2-rt-list', 20);
      return;
    }

    const moodChip = e.target.closest('#v2-mood-chips [data-mood]');
    if (moodChip) {
      S.selectedMood = moodChip.dataset.mood;
      saveSettings();
      qsa('#v2-mood-chips .chip').forEach(c => c.classList.toggle('on', c === moodChip));
      renderAIInsights();
      return;
    }

    const artistJump = e.target.closest('[data-artist-jump]');
    if (artistJump) {
      discoverQuery = artistJump.dataset.artistJump;
      if ($('v2-disc-search')) $('v2-disc-search').value = discoverQuery;
      switchView('discover');
      renderDiscoverList();
      return;
    }

    const themeTile = e.target.closest('[data-v2theme]');
    if (themeTile) {
      S.theme = themeTile.dataset.v2theme;
      S.customTheme = null;
      if (S.theme === 'purewhite') S.colorMode = 'light';
      else if (S.theme === 'pureblack' || S.theme === 'midnight') S.colorMode = 'dark';
      saveSettings();
      applyDesign();
      scheduleCloudSync();
      toast(`Theme: ${themeTile.textContent.trim()}`);
      return;
    }
  });

  function wireStaticButtons() {
    $('v2-w-explore')?.addEventListener('click', () => {
      localStorage.setItem('my_music_welcomed_v2', '1');
      $('v2-welcome').hidden = true;
    });
    $('v2-w-install')?.addEventListener('click', triggerInstall);
    $('v2-w-share')?.addEventListener('click', shareApp);
    $('v2-banner-install')?.addEventListener('click', triggerInstall);
    $('v2-banner-close')?.addEventListener('click', () => { $('v2-install-banner').hidden = true; });
    $('v2-btn-open-discover')?.addEventListener('click', () => switchView('discover'));
    $('v2-home-all-rt')?.addEventListener('click', () => switchView('discover'));
    $('v2-home-all-ai')?.addEventListener('click', () => switchView('ai'));
    $('v2-btn-upload-personal')?.addEventListener('click', () => $('modal-add')?.classList.add('on'));
    $('v2-btn-fav-player')?.addEventListener('click', () => { if (currentTrack) toggleFav(currentTrack.id); });
    $('v2-btn-queue-open')?.addEventListener('click', () => { renderQueueModal(); $('v2-modal-queue').classList.add('on'); });
    $('v2-queue-close')?.addEventListener('click', () => $('v2-modal-queue').classList.remove('on'));
    $('v2-share-native')?.addEventListener('click', shareApp);
    $('v2-share-wa')?.addEventListener('click', () => window.open(`https://wa.me/?text=${encodeURIComponent(SHARE_MSG)}`, '_blank', 'noopener'));
    $('v2-share-copy')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(SHARE_URL); toast('Link copied!'); } catch { window.prompt('Copy link:', SHARE_URL); }
    });
    $('v2-btn-install-prof')?.addEventListener('click', triggerInstall);
    $('v2-open-welcome')?.addEventListener('click', () => { $('v2-welcome').hidden = false; });
    $('v2-mode-dark')?.addEventListener('click', () => { S.colorMode = 'dark'; saveSettings(); applyV2Theme(); renderThemeGallery(); scheduleCloudSync(); });
    $('v2-mode-light')?.addEventListener('click', () => { S.colorMode = 'light'; saveSettings(); applyV2Theme(); renderThemeGallery(); scheduleCloudSync(); });
    $('v2-disc-search')?.addEventListener('input', e => { discoverQuery = e.target.value; renderDiscoverList(); });
    $('v2-disc-sort')?.addEventListener('change', e => { discoverSort = e.target.value; renderDiscoverList(); });

    // Firebase Auth buttons
    $('v2-btn-google')?.addEventListener('click', async () => {
      try {
        await window.MyMusicCloud.signInGoogle();
        toast('Signed in with Google! Syncing...');
        scheduleCloudSync();
      } catch (err) {
        toast('Enable Google Sign-In in Firebase Console first');
      }
    });
    $('v2-btn-guest')?.addEventListener('click', async () => {
      try {
        await window.MyMusicCloud.signInGuest();
        toast('Guest Cloud Sync connected!');
        scheduleCloudSync();
      } catch (err) {
        toast('Enable Anonymous Auth in Firebase Console first');
      }
    });
    $('v2-btn-sync-now')?.addEventListener('click', async () => {
      const ok = await window.MyMusicCloud.syncUserDataUp({
        name: S.name, about: S.about, theme: S.theme, mode: S.colorMode,
        frame: S.frame, visMode: S.visMode, playlists, favorites: S.favorites,
        recentHistory: S.recentHistory, aiStats: { skipCounts: S.skipCounts }, downloadRecords: S.downloadHistory
      });
      toast(ok ? 'Cloud synced ✓' : 'Publish firestore.rules in Firebase Console to sync');
    });
    $('v2-btn-logout')?.addEventListener('click', async () => {
      await window.MyMusicCloud.logout();
      toast('Signed out');
    });

    // Track skips when clicking Next early
    $('btn-next')?.addEventListener('click', () => {
      if (currentTrack && mVideo && mVideo.currentTime < 10) {
        S.skipCounts[currentTrack.id] = (S.skipCounts[currentTrack.id] || 0) + 1;
        saveSettings();
        renderAIInsights();
      }
    });
  }

  /* ---------- PWA Service Worker & Install Event ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if ($('v2-install-banner')) $('v2-install-banner').hidden = false;
  });

  /* ---------- Hook existing renderAllViews & updateStageUI ---------- */
  if (typeof renderAllViews === 'function') {
    const origRender = renderAllViews;
    window.renderAllViews = function () {
      origRender.apply(this, arguments);
      renderAllV2Sections();
    };
  }
  if (typeof updateStageUI === 'function') {
    const origStage = updateStageUI;
    window.updateStageUI = function () {
      origStage.apply(this, arguments);
      updateFavButton();
    };
  }

  /* ---------- Boot ---------- */
  async function bootV2() {
    ensureV2State();
    applyV2Theme();
    injectWelcomeAndBanner();
    injectDiscoverAndNav();
    injectLibrarySeparation();
    injectAIAnalytics();
    injectProfileExtras();
    injectPlayerButtons();
    wireStaticButtons();
    await openDownloadDB();
    offlineFiles = await dlGetAll();
    renderAllV2Sections();
    bindCloudUI();
    if (location.hash === '#discover') switchView('discover');
    else if (location.hash === '#ai') switchView('ai');
    else if (location.hash === '#library') switchView('library');
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(bootV2, 60));
  } else {
    setTimeout(bootV2, 60);
  }
})();
