/* ==========================================================================
   MY MUSIC v3 — REFRESH STATE PERSISTENCE, DRAG-AND-DROP QUEUE,
   SMART PLAYLIST AI SUGGESTIONS, FIREBASE & LOCAL SEPARATED LIBRARIES
   ========================================================================== */
(() => {
  'use strict';

  const STATE_KEY = 'my_music_playback_state_v3';
  let shuffleMode = false;
  let queueIndex = 0;
  let lastSaveTs = 0;
  let activeSmartTrack = null;
  let smartSelected = new Set();
  let firebaseCatalog = [];
  let v3DownloadMap = new Map();
  let dragSrcIdx = -1;

  const SMART_CATEGORIES = [
    'Chill Vibes',
    'Romantic Melodies',
    'Sad Songs',
    'Energetic Beats',
    'Party Mix',
    'Focus Music',
    'Travel Vibes',
    'Tamil Melody',
    'English Hits',
    'Instrumental'
  ];

  /* ---------- 3-State Source Classification ---------- */
  function getSongState(t) {
    if (!t) return { code: 'local', label: 'Local Upload' };
    if (v3DownloadMap.has(t.id)) return { code: 'offline', label: 'Downloaded Offline' };
    if (t.blob && !t.id.startsWith('trend_') && !t.id.startsWith('rt_') && t.source !== 'firebase') {
      return { code: 'local', label: 'Local Upload' };
    }
    if (t.source === 'firebase' || t.audioUrl || t.fullAudioUrl) {
      return { code: 'online', label: 'Online Available' };
    }
    return { code: 'preview', label: 'Online Preview (30s)' };
  }

  function getTrackSourceKey(t) {
    if (!t) return 'local';
    if (v3DownloadMap.has(t.id)) return 'offline';
    if (t.source === 'firebase') return 'firebase';
    if (t.id.startsWith('trend_')) return 'catalog';
    return 'local';
  }

  function resolveTrackById(id) {
    if (!id) return null;
    if (v3DownloadMap.has(id)) {
      const rec = v3DownloadMap.get(id);
      return {
        id: rec.id,
        name: rec.name,
        artist: rec.artist || 'Downloaded Track',
        genre: rec.genre || 'Music',
        thumb: rec.thumb || '',
        blob: rec.blob,
        source: 'offline',
        lyrics: rec.lyrics || [],
        lyricsTa: rec.lyricsTa || [],
        lyricsEn: rec.lyricsEn || []
      };
    }
    return firebaseCatalog.find(s => s.id === id) || songs.find(s => s.id === id) || null;
  }

  /* ---------- Playback State Persistence (fixes refresh bug!) ---------- */
  function savePlaybackState(force = false) {
    if (!currentTrack) return;
    const now = Date.now();
    if (!force && now - lastSaveTs < 1500) return;
    lastSaveTs = now;
    try {
      const payload = {
        trackId: currentTrack?.id || null,
        source: getTrackSourceKey(currentTrack),
        playlistId: typeof activePlaylist !== 'undefined' ? activePlaylist : 'all',
        queue: Array.isArray(queue) ? [...queue] : [],
        queueIndex: currentTrack ? Math.max(0, queue.indexOf(currentTrack.id)) : 0,
        currentTime: mVideo && Number.isFinite(mVideo.currentTime) ? mVideo.currentTime : 0,
        repeatMode: typeof repeatMode === 'number' ? repeatMode : 0,
        shuffleMode: !!shuffleMode,
        volume: mVideo ? mVideo.volume : (S.volume ?? 0.8),
        wasPlaying: mVideo ? !mVideo.paused : false,
        savedAt: now
      };
      localStorage.setItem(STATE_KEY, JSON.stringify(payload));
    } catch {}
  }

  function restorePlaybackState() {
    let raw = null;
    try { raw = localStorage.getItem(STATE_KEY); } catch {}
    if (!raw) return false;
    let st = null;
    try { st = JSON.parse(raw); } catch {}
    if (!st || !st.trackId) return false;

    if (typeof st.repeatMode === 'number') {
      repeatMode = st.repeatMode;
      const badge = $('repeat-badge');
      $('btn-repeat')?.classList.toggle('active-state', repeatMode > 0);
      if (badge) {
        badge.hidden = repeatMode === 0;
        badge.textContent = repeatMode === 2 ? '1' : 'All';
      }
    }
    if (typeof st.shuffleMode === 'boolean') shuffleMode = st.shuffleMode;
    if (typeof st.volume === 'number' && mVideo) {
      mVideo.volume = Math.max(0, Math.min(1, st.volume));
      const vs = $('vol-slider');
      if (vs) vs.value = Math.round(mVideo.volume * 100);
      if ($('vol-label')) $('vol-label').textContent = Math.round(mVideo.volume * 100) + '%';
    }
    if (Array.isArray(st.queue) && st.queue.length) {
      queue = st.queue.filter(id => !!resolveTrackById(id));
    }

    const restored = resolveTrackById(st.trackId);
    if (!restored) return false;

    currentTrack = restored;
    queueIndex = Math.max(0, queue.indexOf(restored.id));
    if (!queue.includes(restored.id)) queue.unshift(restored.id);

    // Prepare audio source without forcing autoplay (browser safe!)
    if (restored.blob) {
      mVideo.removeAttribute('crossorigin');
      if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = URL.createObjectURL(restored.blob);
      mVideo.src = currentObjectUrl;
    } else if (restored.audioUrl || restored.fullAudioUrl) {
      mVideo.crossOrigin = 'anonymous';
      mVideo.src = restored.audioUrl || restored.fullAudioUrl;
    } else if (restored.previewUrl) {
      mVideo.crossOrigin = 'anonymous';
      mVideo.src = restored.previewUrl;
    }

    const targetTime = Number(st.currentTime) || 0;
    if (targetTime > 0) {
      const seekOnce = () => {
        try {
          if (Number.isFinite(mVideo.duration) && targetTime < mVideo.duration) {
            mVideo.currentTime = targetTime;
          }
        } catch {}
        mVideo.removeEventListener('loadedmetadata', seekOnce);
      };
      mVideo.addEventListener('loadedmetadata', seekOnce);
    }

    syncActiveLyricsFromTrack?.(currentTrack);
    updateStageUI?.(currentTrack);
    updateMiniPlayer?.(currentTrack);
    updateHeroBanner?.();
    setPlayerStatus(`Restored "${restored.name}" (${getSongState(restored).label})`);
    return true;
  }

  /* ---------- Loading / Error Status inside Player ---------- */
  function setPlayerStatus(text, isErr = false) {
    const el = $('v3-player-status');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('err', !!isErr);
  }

  /* ---------- Smart Playlist AI Classifier ---------- */
  function suggestSmartPlaylists(track) {
    if (!track) return ['Chill Vibes'];
    const txt = `${track.name || ''} ${track.artist || ''} ${track.genre || ''} ${track.language || ''} ${track.pl || ''}`.toLowerCase();
    const out = [];
    const add = c => { if (!out.includes(c)) out.push(c); };

    if (/minnale|uyirey|rathamaarey|rathinamo|munbe|vazhithunaiye|vennilavu|mazhai|love|romance|kaadhal/.test(txt)) {
      add('Romantic Melodies');
      add('Chill Vibes');
    }
    if (/sad|pain|alone|breakup|missing|uyire/.test(txt)) add('Sad Songs');
    if (/hukum|kaavaalaa|hunter|manasilaayo|matta|whistle|badass|chikitu|powerhouse|monica|kanimaa|jujubee|jinguchaa|mass|beat|dj/.test(txt)) {
      add('Energetic Beats');
      add('Party Mix');
    }
    if (/lofi|rain|ocean|piano|focus|study|calm|om sivoham/.test(txt)) add('Focus Music');
    if (/tamil|anirudh|rahman|yuvan|sai abhyankkar|ilayaraja|jailer|amaran|coolie/.test(txt)) add('Tamil Melody');
    if (/english|pop|synth|ed sheeran|weeknd|bruno|billie/.test(txt)) add('English Hits');
    if (/instrumental|flute|veena|bgm|ringtone/.test(txt)) add('Instrumental');
    if (/travel|drive|road|breeze|golden/.test(txt)) add('Travel Vibes');
    if (!out.length) add('Chill Vibes');
    return out.slice(0, 3);
  }

  function openSmartPlaylistModal(track) {
    if (!track) return toast('Select a song first');
    activeSmartTrack = track;
    const suggested = suggestSmartPlaylists(track);
    smartSelected = new Set(suggested);
    const allChoices = [...new Set([...playlists, ...suggested, ...SMART_CATEGORIES])];

    $('v3-smart-title').textContent = `Add "${track.name}" to which playlist?`;
    $('v3-smart-sub').textContent = `AI suggested: ${suggested.join(', ')}`;
    $('v3-smart-grid').innerHTML = allChoices.map(name => `
      <button class="v3-pl-choice ${smartSelected.has(name) ? 'on' : ''} ${suggested.includes(name) ? 'ai-pick' : ''}" data-smart-pl="${esc(name)}">
        <span>${smartSelected.has(name) ? '✓' : '+'}</span>
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(name)}</span>
      </button>
    `).join('');
    $('v3-modal-smart-pl').classList.add('on');
  }

  /* ---------- Exact-Order Queue Operations + Drag & Drop ---------- */
  function addToQueue(id, playNext = false) {
    if (!id) return;
    queue = queue.filter(x => x !== id);
    if (playNext && currentTrack) {
      const idx = queue.indexOf(currentTrack.id);
      queue.splice(idx >= 0 ? idx + 1 : 0, 0, id);
      toast('Will play next in queue');
    } else {
      queue.push(id);
      toast('Added to queue');
    }
    savePlaybackState(true);
    renderV3Queue();
  }

  function removeFromQueue(id) {
    queue = queue.filter(x => x !== id);
    savePlaybackState(true);
    renderV3Queue();
  }

  function clearQueue() {
    queue = currentTrack ? [currentTrack.id] : [];
    savePlaybackState(true);
    renderV3Queue();
    toast('Queue cleared');
  }

  function renderV3Queue() {
    const el = $('v2-queue-list');
    if (!el) return;
    el.innerHTML = queue.length ? queue.map((id, i) => {
      const t = resolveTrackById(id);
      if (!t) return '';
      const cur = currentTrack && currentTrack.id === t.id;
      const st = getSongState(t);
      return `
        <div class="v2-item v3-q-item" draggable="true" data-q-idx="${i}" data-q-id="${esc(id)}" style="${cur ? 'border-color:var(--accent-a);' : ''}">
          <span class="v3-q-handle" title="Drag to reorder">⋮⋮</span>
          <span style="width:18px;font-size:0.72rem;color:var(--mu);text-align:center;">${i + 1}</span>
          <div class="v2-item-art" style="${getArtworkStyle(t)};width:38px;height:38px;">${t.thumb ? '' : '♪'}</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(t.name)}</div>
            <div class="v2-item-sub">${esc(t.artist || 'Music')} · ${st.label}</div>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn" data-v3-qplay="${esc(id)}" title="Play">▶</button>
            <button class="v2-ico-btn" data-v3-qrm="${esc(id)}" title="Remove">✕</button>
          </div>
        </div>
      `;
    }).join('') : '<p style="color:var(--mu);font-size:0.84rem;">Queue is empty. Tap "+ Queue" on any song!</p>';

    // Bind HTML5 drag-and-drop reorder
    qsa('.v3-q-item', el).forEach(row => {
      row.ondragstart = e => {
        dragSrcIdx = Number(row.dataset.qIdx);
        row.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      };
      row.ondragend = () => {
        row.classList.remove('dragging');
        qsa('.v3-q-item', el).forEach(r => r.classList.remove('drag-over'));
      };
      row.ondragover = e => {
        e.preventDefault();
        row.classList.add('drag-over');
      };
      row.ondragleave = () => row.classList.remove('drag-over');
      row.ondrop = e => {
        e.preventDefault();
        const dstIdx = Number(row.dataset.qIdx);
        if (dragSrcIdx < 0 || dragSrcIdx === dstIdx) return;
        const [moved] = queue.splice(dragSrcIdx, 1);
        queue.splice(dstIdx, 0, moved);
        savePlaybackState(true);
        renderV3Queue();
        toast('Queue order updated');
      };
    });
  }

  /* ---------- Render Firebase & Local Separated Views ---------- */
  function renderFirebaseLibrary() {
    const el = $('v3-fb-list');
    if (!el) return;
    if (!firebaseCatalog.length) {
      el.innerHTML = `<div class="v3-admin-card" style="text-align:center;">
        <p style="margin:0 0 6px;font-weight:700;">No central Firebase songs uploaded yet</p>
        <p style="margin:0;font-size:0.82rem;color:var(--mu);">Upload your authorized full-length MP3/M4A/WAV songs using the Admin uploader below to stream them from Firebase Storage.</p>
      </div>`;
      return;
    }
    el.innerHTML = firebaseCatalog.map(s => {
      const st = getSongState(s);
      const canDl = s.allowDownload === true;
      return `
        <div class="v2-item">
          <div class="v2-item-art" style="${getArtworkStyle(s)}">${s.thumb ? '' : '♪'}</div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(s.name)}</div>
            <div class="v2-item-sub">${esc(s.artist || 'Unknown')} · ${esc(s.language || 'Tamil')}</div>
            <span class="v3-state-badge ${st.code}">${st.label}</span>
          </div>
          <div class="v2-item-actions">
            <button class="v2-ico-btn" data-v3-play="${esc(s.id)}" title="Play">▶</button>
            <button class="v2-ico-btn" data-v3-qnext="${esc(s.id)}" title="Play next">↳</button>
            <button class="v2-ico-btn" data-v3-pl="${esc(s.id)}" title="Add to playlist">+</button>
            ${canDl ? `<button class="v2-ico-btn" data-v3-fbdl="${esc(s.id)}" title="Download offline">↓</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function renderLocalLibrary() {
    const el = $('v3-local-list');
    if (!el) return;
    const locals = songs.filter(t => !t.id.startsWith('trend_') && !t.id.startsWith('rt_') && t.source !== 'firebase');
    el.innerHTML = locals.length ? locals.map(s => `
      <div class="v2-item">
        <div class="v2-item-art" style="${getArtworkStyle(s)}">${s.thumb ? '' : '♪'}</div>
        <div class="v2-item-info">
          <div class="v2-item-title">${esc(s.name)}</div>
          <div class="v2-item-sub">${esc(s.artist || 'Personal Upload')} ${s.pl ? '· ' + esc(s.pl) : ''}</div>
          <span class="v3-state-badge local">Local Upload</span>
        </div>
        <div class="v2-item-actions">
          <button class="v2-ico-btn" data-v3-play="${esc(s.id)}" title="Play">▶</button>
          <button class="v2-ico-btn" data-v3-qnext="${esc(s.id)}" title="Play next">↳</button>
          <button class="v2-ico-btn" data-v3-pl="${esc(s.id)}" title="Add to playlist">+</button>
        </div>
      </div>
    `).join('') : `<div class="v3-admin-card" style="text-align:center;">
      <p style="margin:0 0 8px;font-weight:700;">Your Local Library is empty</p>
      <p style="margin:0 0 12px;font-size:0.82rem;color:var(--mu);">Upload your personal full-length MP3/M4A/WAV or video files — stored privately on your device with auto Tamil/English lyrics.</p>
      <button class="btn-pill primary" id="v3-local-add-btn">+ Upload Personal Song</button>
    </div>`;
    $('v3-local-add-btn')?.addEventListener('click', () => $('modal-add')?.classList.add('on'));
  }

  /* ---------- Inject Upgraded DOM Views, Smart Modal, Logo & Nav ---------- */
  function upgradeBrandLogo() {
    const av = $('brand-avatar');
    if (av && !av.dataset.v3logo) {
      av.dataset.v3logo = '1';
      av.innerHTML = `<img class="v3-brand-logo-img" src="./favicon.svg" alt="My Music Logo" />`;
      av.style.padding = '0';
      av.style.overflow = 'hidden';
    }
    const sv = $('settings-avatar');
    if (sv && !sv.dataset.v3logo) {
      sv.dataset.v3logo = '1';
      sv.innerHTML = `<img class="v3-brand-logo-img" src="./favicon.svg" alt="My Music Logo" />`;
      sv.style.padding = '0';
      sv.style.overflow = 'hidden';
    }
  }

  function injectV3Views() {
    // Player status line + Add-to-Playlist button
    const meta = document.querySelector('.track-meta-row');
    if (meta && !$('v3-player-status')) {
      const st = document.createElement('div');
      st.id = 'v3-player-status';
      st.className = 'v3-player-status';
      meta.after(st);
    }
    const qBtn = $('v2-btn-queue-open');
    if (qBtn && !$('v3-btn-smart-pl')) {
      const plBtn = document.createElement('button');
      plBtn.id = 'v3-btn-smart-pl';
      plBtn.className = 'v2-ico-btn';
      plBtn.title = 'Add to Playlist (AI Suggestion)';
      plBtn.textContent = '+';
      qBtn.parentNode.insertBefore(plBtn, qBtn);
    }

    // Queue modal header actions: Clear Queue
    const qBody = $('v2-queue-list')?.parentNode;
    if (qBody && !$('v3-q-toolbar')) {
      const bar = document.createElement('div');
      bar.id = 'v3-q-toolbar';
      bar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
      bar.innerHTML = `<small style="color:var(--mu);">Drag ⋮⋮ to reorder playback queue</small><button class="chip" id="v3-btn-clear-q">Clear Queue</button>`;
      qBody.prepend(bar);
    }

    // Quick Navigation strip on Home for instant access to Firebase Music / Local Music / Downloads / Playlists
    const home = $('view-home');
    if (home && !$('v3-quick-nav')) {
      const nav = document.createElement('div');
      nav.id = 'v3-quick-nav';
      nav.className = 'v3-quick-nav';
      nav.innerHTML = `
        <button class="chip" data-v3view="firebase">Firebase Music</button>
        <button class="chip" data-v3view="local">Local Music</button>
        <button class="chip" data-v3view="discover">Discover</button>
        <button class="chip" data-v3view="library">My Playlists</button>
        <button class="chip" data-v3view="ai">AI Assistant</button>
      `;
      const greet = $('v2-home-greeting');
      if (greet) greet.after(nav);
      else home.prepend(nav);
    }

    // Add Firebase Music & Local Music desktop tabs
    const dTabs = $('desktop-tabs');
    if (dTabs && !dTabs.querySelector('[data-v3tab="firebase"]')) {
      const cls = (dTabs.children[0]?.className || '').replace(/\bon\b/g, '').trim();
      for (const [id, label] of [['firebase', 'Firebase Music'], ['local', 'Local Music']]) {
        const b = document.createElement('button');
        b.className = cls;
        b.dataset.view = id;
        b.dataset.v3tab = id;
        b.textContent = label;
        b.onclick = () => switchView(id);
        dTabs.appendChild(b);
      }
    }

    // Dedicated Firebase Music Library View
    if (!$('view-firebase')) {
      const sec = document.createElement('section');
      sec.className = 'view';
      sec.id = 'view-firebase';
      sec.innerHTML = `
        <div class="v2-section-head">
          <h3 style="font-size:1.25rem;">Firebase Music Library</h3>
          <span class="v3-state-badge online">Central Cloud</span>
        </div>
        <p style="margin:0 0 12px;font-size:0.82rem;color:var(--mu);">
          Full-length authorized songs streamed directly from Firebase Storage & Firestore (<code>music-player-685b2</code>). Strictly separated from your personal uploads.
        </p>
        <div class="v2-list" id="v3-fb-list"></div>
        <div class="v3-admin-card">
          <div class="v2-section-head" style="margin-bottom:4px;">
            <h3 style="font-size:0.95rem;">Admin: Upload Authorized Song to Firebase</h3>
          </div>
          <small style="color:var(--mu);">Audio & artwork upload to Firebase Storage; only metadata is stored in Firestore.</small>
          <div class="v3-form-grid">
            <input id="v3-adm-title" placeholder="Song title *" />
            <input id="v3-adm-artist" placeholder="Artist name *" />
            <input id="v3-adm-album" placeholder="Album (optional)" />
            <select id="v3-adm-lang">
              <option value="Tamil">Tamil</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Regional">Regional</option>
            </select>
            <input id="v3-adm-genre" placeholder="Genre (Melody, Mass, Pop...)" />
            <label style="display:flex;align-items:center;gap:6px;font-size:0.8rem;color:var(--mu);">
              <input id="v3-adm-dl" type="checkbox" style="width:auto;" /> Allow offline download
            </label>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;align-items:center;">
            <label class="chip">Audio File <input id="v3-adm-audio" type="file" accept="audio/*" hidden /></label>
            <label class="chip">Artwork <input id="v3-adm-art" type="file" accept="image/*" hidden /></label>
            <button class="btn-pill primary" id="v3-adm-upload">Upload to Firebase</button>
          </div>
          <div class="v2-progress" id="v3-adm-prog-wrap" hidden><i id="v3-adm-prog" style="width:0%"></i></div>
          <small id="v3-adm-status" style="display:block;margin-top:6px;color:var(--mu);"></small>
        </div>
      `;
      $('view-discover')?.after(sec);
    }

    // Dedicated Local Music Library View
    if (!$('view-local')) {
      const sec = document.createElement('section');
      sec.className = 'view';
      sec.id = 'view-local';
      sec.innerHTML = `
        <div class="v2-section-head">
          <h3 style="font-size:1.25rem;">Local Music Library</h3>
          <span class="v3-state-badge local">Private Device Files</span>
        </div>
        <p style="margin:0 0 12px;font-size:0.82rem;color:var(--mu);">
          Personal songs & videos you uploaded from your device. Stored privately in IndexedDB with existing customization & bilingual lyrics.
        </p>
        <div style="margin-bottom:12px;">
          <button class="btn-pill primary" id="v3-local-upload-top">+ Upload Song / Video</button>
        </div>
        <div class="v2-list" id="v3-local-list"></div>
      `;
      $('view-firebase')?.after(sec);
    }

    // Smart Playlist AI Suggestion Modal
    if (!$('v3-modal-smart-pl')) {
      const m = document.createElement('div');
      m.id = 'v3-modal-smart-pl';
      m.className = 'overlay';
      m.innerHTML = `
        <div class="sheet">
          <div class="sheet-head">
            <h3 id="v3-smart-title">Add to which playlist?</h3>
            <button class="btn-icon" id="v3-smart-close" aria-label="Close">✕</button>
          </div>
          <div class="sheet-body">
            <p id="v3-smart-sub" style="margin:0;font-size:0.82rem;color:var(--accent-a);"></p>
            <div class="v3-pl-grid" id="v3-smart-grid"></div>
            <div style="display:flex;gap:8px;margin-bottom:12px;">
              <input id="v3-smart-new" placeholder="Create new playlist..." style="flex:1;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--tx);" />
              <button class="btn-pill" id="v3-smart-addnew">Create</button>
            </div>
            <button class="btn-pill primary" id="v3-smart-save" style="width:100%;">Save to Selected Playlists</button>
          </div>
        </div>
      `;
      document.body.appendChild(m);
    }
  }

  /* ---------- Event Wiring ---------- */
  document.addEventListener('click', async e => {
    const vBtn = e.target.closest('[data-v3view]');
    if (vBtn) { switchView(vBtn.dataset.v3view); return; }

    const pBtn = e.target.closest('[data-v3-play]');
    if (pBtn) {
      const t = resolveTrackById(pBtn.dataset.v3Play);
      if (t) {
        const list = t.source === 'firebase' ? firebaseCatalog.map(x => x.id) : songs.map(x => x.id);
        playTrack(t.id, list, t.source === 'firebase' ? t : null);
        savePlaybackState(true);
        if (window.innerWidth < 960) $('mobile-player-sheet')?.classList.add('on');
      }
      return;
    }

    const qNext = e.target.closest('[data-v3-qnext]');
    if (qNext) { addToQueue(qNext.dataset.v3Qnext, true); return; }

    const qPlay = e.target.closest('[data-v3-qplay]');
    if (qPlay) {
      const t = resolveTrackById(qPlay.dataset.v3Qplay);
      if (t) playTrack(t.id, queue, t.source === 'firebase' ? t : null);
      return;
    }

    const qRm = e.target.closest('[data-v3-qrm]');
    if (qRm) { removeFromQueue(qRm.dataset.v3Qrm); return; }

    const plBtn = e.target.closest('[data-v3-pl]');
    if (plBtn) {
      openSmartPlaylistModal(resolveTrackById(plBtn.dataset.v3Pl));
      return;
    }

    const smartChoice = e.target.closest('[data-smart-pl]');
    if (smartChoice) {
      const name = smartChoice.dataset.smartPl;
      if (smartSelected.has(name)) smartSelected.delete(name);
      else smartSelected.add(name);
      smartChoice.classList.toggle('on', smartSelected.has(name));
      smartChoice.querySelector('span').textContent = smartSelected.has(name) ? '✓' : '+';
      return;
    }
  });

  function bindV3Controls() {
    $('v3-btn-smart-pl')?.addEventListener('click', () => openSmartPlaylistModal(currentTrack));
    $('v3-smart-close')?.addEventListener('click', () => $('v3-modal-smart-pl').classList.remove('on'));
    $('v3-btn-clear-q')?.addEventListener('click', clearQueue);
    $('v3-local-upload-top')?.addEventListener('click', () => $('modal-add')?.classList.add('on'));
    $('v2-btn-queue-open')?.addEventListener('click', () => renderV3Queue());

    $('v3-smart-addnew')?.addEventListener('click', () => {
      const n = $('v3-smart-new').value.trim();
      if (!n) return;
      if (!playlists.includes(n)) { playlists.push(n); savePlaylists(); }
      smartSelected.add(n);
      $('v3-smart-new').value = '';
      openSmartPlaylistModal(activeSmartTrack);
    });

    $('v3-smart-save')?.addEventListener('click', async () => {
      if (!activeSmartTrack) return;
      const chosen = [...smartSelected];
      if (!chosen.length) return toast('Select at least one playlist');
      for (const n of chosen) {
        if (!playlists.includes(n)) playlists.push(n);
      }
      savePlaylists();
      activeSmartTrack.pl = chosen[0];
      activeSmartTrack.playlists = chosen;
      if (!activeSmartTrack.isExternal && activeSmartTrack.source !== 'firebase') {
        await dbPut(activeSmartTrack);
      }
      $('v3-modal-smart-pl').classList.remove('on');
      renderAllViews?.();
      toast(`Saved "${activeSmartTrack.name}" to ${chosen.join(', ')}`);
    });

    // Admin Firebase Uploader
    $('v3-adm-upload')?.addEventListener('click', async () => {
      const title = $('v3-adm-title').value.trim();
      const artist = $('v3-adm-artist').value.trim();
      const audioFile = $('v3-adm-audio').files?.[0];
      const artworkFile = $('v3-adm-art').files?.[0] || null;
      const status = $('v3-adm-status');
      if (!title || !artist || !audioFile) {
        status.textContent = 'Please provide Title, Artist, and an authorized Audio file.';
        return;
      }
      try {
        $('v3-adm-prog-wrap').hidden = false;
        status.textContent = 'Uploading to Firebase Storage...';
        const rec = await window.MyMusicCloud.uploadCatalogSong({
          audioFile,
          artworkFile,
          meta: {
            title,
            artist,
            album: $('v3-adm-album').value.trim(),
            genre: $('v3-adm-genre').value.trim() || 'Music',
            language: $('v3-adm-lang').value,
            allowDownload: $('v3-adm-dl').checked
          },
          onProgress: p => {
            $('v3-adm-prog').style.width = p + '%';
            status.textContent = `Uploading... ${p}%`;
          }
        });
        firebaseCatalog.unshift(rec);
        renderFirebaseLibrary();
        status.textContent = `Uploaded "${rec.title}" to Firebase catalog ✓`;
        toast(`Added "${rec.title}" to Firebase Music!`);
      } catch (err) {
        status.textContent = `Upload requires Firebase Storage & admin rules enabled (${err.message || err}).`;
      }
    });

    // Persist playback position & loading/error states
    if (mVideo) {
      mVideo.addEventListener('timeupdate', () => savePlaybackState(false));
      mVideo.addEventListener('pause', () => savePlaybackState(true));
      mVideo.addEventListener('waiting', () => setPlayerStatus('Buffering audio...'));
      mVideo.addEventListener('canplay', () => setPlayerStatus(currentTrack ? `${getSongState(currentTrack).label}` : ''));
      mVideo.addEventListener('error', () => setPlayerStatus('Unable to play this source right now. Check connection or try another track.', true));
    }
    window.addEventListener('beforeunload', () => savePlaybackState(true));
  }

  /* ---------- Hook playTrack so state persists accurately ---------- */
  if (typeof playTrack === 'function') {
    const origPlayTrack = playTrack;
    window.playTrack = function () {
      const r = origPlayTrack.apply(this, arguments);
      setTimeout(() => savePlaybackState(true), 80);
      return r;
    };
  }
  if (typeof renderAllViews === 'function') {
    const origRender = renderAllViews;
    window.renderAllViews = function () {
      origRender.apply(this, arguments);
      renderFirebaseLibrary();
      renderLocalLibrary();
    };
  }

  let didRestore = false;
  function tryRestoreWhenReady() {
    if (didRestore) return;
    if (!songs || !songs.length) return;
    didRestore = true;
    restorePlaybackState();
  }

  async function bootV3() {
    upgradeBrandLogo();
    injectV3Views();
    bindV3Controls();
    renderFirebaseLibrary();
    renderLocalLibrary();

    // Restore exact saved song & queue as soon as IndexedDB songs are loaded
    for (let i = 0; i < 40; i++) {
      if (songs && songs.length) break;
      await new Promise(r => setTimeout(r, 100));
    }
    tryRestoreWhenReady();

    if (window.MyMusicCloud?.fetchCentralCatalog) {
      try {
        const cat = await window.MyMusicCloud.fetchCentralCatalog();
        if (cat?.songs?.length) {
          firebaseCatalog = cat.songs;
          renderFirebaseLibrary();
          // Re-attempt restore if the saved song lived in Firebase catalog
          if (!currentTrack) restorePlaybackState();
        }
      } catch {}
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(bootV3, 140));
  } else {
    setTimeout(bootV3, 140);
  }
})();
