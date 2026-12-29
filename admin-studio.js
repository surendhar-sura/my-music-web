/* ==========================================================================
   MY MUSIC — ADMIN STUDIO (DISCOVERY + MANUAL FULL UPLOAD + PIPELINE +
   FIREBACE CATALOG MANAGER + REAL ANALYTICS)
   ========================================================================== */
(() => {
  'use strict';

  const CATEGORIES = [
    'Trending Songs',
    'Tamil Music',
    'English Music',
    'Hindi Music',
    'Romantic',
    'Melody',
    'Chill',
    'Party',
    'Instrumental',
    'Popular Ringtones',
    'Recently Added'
  ];

  let activeAdminTab = 'upload';
  let adminCatalog = [];
  let selectedAudioFile = null;
  let selectedArtFile = null;
  let measuredDuration = 0;
  let previewUrlLocal = null;
  let discoveryResults = [];

  const fmtDur = sec => {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const fmtBytes = b => {
    if (!b) return '0 KB';
    if (b >= 1024 * 1024) return (b / (1024 * 1024)).toFixed(2) + ' MB';
    return Math.round(b / 1024) + ' KB';
  };
  const statusLabel = st => ({
    draft: 'Draft',
    uploading: 'Uploading',
    processing: 'Processing',
    verification_failed: 'Verification Failed',
    ready_to_publish: 'Ready to Publish',
    published: 'Published'
  }[st] || 'Draft');

  /* ---------- Probe Audio File Duration & Playback Verification ---------- */
  function probeAudioDuration(file) {
    return new Promise(resolve => {
      const a = document.createElement('audio');
      a.preload = 'metadata';
      const u = URL.createObjectURL(file);
      const cleanup = () => { URL.revokeObjectURL(u); };
      a.onloadedmetadata = () => {
        const dur = Number.isFinite(a.duration) ? a.duration : 0;
        cleanup();
        resolve(dur);
      };
      a.onerror = () => { cleanup(); resolve(0); };
      a.src = u;
    });
  }

  /* ---------- Inject Admin Studio View & Nav Links ---------- */
  function injectAdminStudio() {
    const dTabs = $('desktop-tabs');
    if (dTabs && !dTabs.querySelector('[data-v3tab="admin"]')) {
      const cls = (dTabs.children[0]?.className || '').replace(/\bon\b/g, '').trim();
      const btn = document.createElement('button');
      btn.className = cls;
      btn.dataset.view = 'admin';
      btn.dataset.v3tab = 'admin';
      btn.textContent = 'Admin Studio';
      btn.onclick = () => { switchView('admin'); refreshAdminStudio(); };
      dTabs.appendChild(btn);
    }

    const qNav = $('v3-quick-nav');
    if (qNav && !qNav.querySelector('[data-v3view="admin"]')) {
      const b = document.createElement('button');
      b.className = 'chip';
      b.dataset.v3view = 'admin';
      b.textContent = 'Admin Studio';
      b.onclick = () => refreshAdminStudio();
      qNav.appendChild(b);
    }

    if ($('view-admin')) return;
    const sec = document.createElement('section');
    sec.className = 'view';
    sec.id = 'view-admin';
    sec.innerHTML = `
      <div class="adm-shell">
        <div class="v2-section-head">
          <h3 style="font-size:1.25rem;margin:0;">Admin Music Studio</h3>
          <span class="adm-role-badge off" id="adm-role-badge">Checking role...</span>
        </div>

        <div class="adm-role-bar">
          <div>
            <strong id="adm-user-label" style="font-size:0.88rem;">Not signed in</strong>
            <small id="adm-user-sub" style="display:block;color:var(--mu);font-size:0.76rem;">Sign in with your Google account to verify Admin privileges.</small>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-pill primary" id="adm-btn-signin">Sign in with Google</button>
            <button class="btn-pill" id="adm-btn-copyuid" hidden>Copy UID</button>
            <button class="btn-pill" id="adm-btn-refresh">Refresh</button>
          </div>
        </div>

        <div class="adm-tabs" id="adm-tabs">
          <button class="chip on" data-atab="upload">Upload Full Song</button>
          <button class="chip" data-atab="discover">Discover Sources</button>
          <button class="chip" data-atab="catalog">Catalog Manager</button>
          <button class="chip" data-atab="analytics">Analytics</button>
        </div>

        <!-- TAB: UPLOAD FULL SONG (METHOD B) -->
        <div id="adm-panel-upload">
          <div class="adm-card">
            <h4>Method B — Manual Full-Length Song Upload</h4>
            <p class="adm-sub">Select an authorized MP3, M4A, WAV, or OGG file from your computer. Files upload via Firebase Storage resumable upload to <code>music/{language}/{songId}/audio.{ext}</code>. Audio binaries are never stored inside Firestore.</p>
            <div class="adm-pipeline" id="adm-pipeline">
              <span class="adm-step" data-pstep="select">1. Select File</span>
              <span class="adm-step" data-pstep="verify">2. Verify Duration</span>
              <span class="adm-step" data-pstep="dup">3. Duplicate Check</span>
              <span class="adm-step" data-pstep="upload">4. Storage Upload</span>
              <span class="adm-step" data-pstep="meta">5. Save Firestore</span>
              <span class="adm-step" data-pstep="publish">6. Ready / Publish</span>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;">
              <label class="btn-pill primary" style="cursor:pointer;">Select Audio File <input id="adm-file-audio" type="file" accept="audio/*" hidden /></label>
              <label class="btn-pill" style="cursor:pointer;">Select Cover Art <input id="adm-file-art" type="file" accept="image/*" hidden /></label>
            </div>

            <div id="adm-file-info" class="adm-meta-box" hidden>
              <div><small>File Name</small><strong id="adm-fi-name">—</strong></div>
              <div><small>File Size</small><strong id="adm-fi-size">—</strong></div>
              <div><small>Actual Duration</small><strong id="adm-fi-dur">—</strong></div>
              <div><small>Format</small><strong id="adm-fi-type">—</strong></div>
            </div>

            <audio id="adm-preview-audio" class="adm-preview-audio" controls hidden></audio>
            <div id="adm-verify-msg"></div>

            <div class="v3-form-grid">
              <input id="adm-in-title" placeholder="Song title *" />
              <input id="adm-in-artist" placeholder="Artist name *" />
              <input id="adm-in-album" placeholder="Album (optional)" />
              <select id="adm-in-lang">
                <option value="Tamil">Tamil</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Regional">Regional</option>
              </select>
              <select id="adm-in-cat">
                ${CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}
              </select>
              <label style="display:flex;align-items:center;gap:6px;font-size:0.8rem;color:var(--mu);">
                <input id="adm-in-dl" type="checkbox" style="width:auto;" /> Allow offline download (authorized)
              </label>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
              <button class="btn-pill primary" id="adm-btn-upload-draft">Upload &amp; Verify (Ready to Publish)</button>
              <button class="btn-pill" id="adm-btn-upload-pub">Upload &amp; Publish Now</button>
            </div>
            <div class="v2-progress" id="adm-prog-wrap" hidden><i id="adm-prog-bar" style="width:0%"></i></div>
            <small id="adm-upload-status" style="display:block;margin-top:8px;color:var(--mu);"></small>
          </div>
        </div>

        <!-- TAB: DISCOVER SOURCES (METHOD A — AUTOMATED IMPORT PIPELINE) -->
        <div id="adm-panel-discover" hidden>
          <div class="adm-card">
            <h4>Method A — Automated Authorized Music Import</h4>
            <p class="adm-sub">Searches <b>Internet Archive (Creative Commons / Public Domain)</b> for downloadable full-length audio and <b>iTunes Search</b> for commercial metadata. Only explicitly licensed full-length tracks can auto-import; 30-second previews are strictly blocked and routed to manual upload.</p>
            <div class="v2-search-bar">
              <input id="adm-disc-q" type="search" placeholder="Search song title, artist, genre (e.g. piano, lofi, tamil)..." />
              <button class="btn-pill primary" id="adm-disc-btn">Search</button>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 12px;padding:10px;border-radius:12px;background:var(--bg);border:1px solid var(--line);">
              <input id="adm-auto-url" type="url" placeholder="Or paste an authorized direct full-length audio URL (.mp3/.m4a/.wav)..." style="flex:1;min-width:200px;padding:8px 12px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--tx);font-size:0.8rem;" />
              <button class="btn-pill primary" id="adm-auto-url-btn" style="font-size:0.78rem;">Auto-Import URL</button>
            </div>
            <div id="adm-auto-log" class="adm-meta-box" hidden style="display:block;font-size:0.78rem;line-height:1.5;"></div>
            <div class="v2-list" id="adm-disc-results"></div>
          </div>
        </div>

        <!-- TAB: CATALOG MANAGER -->
        <div id="adm-panel-catalog" hidden>
          <div class="adm-card">
            <div class="v2-section-head">
              <h4>Central Firestore Catalog</h4>
              <span id="adm-cat-count" style="font-size:0.78rem;color:var(--mu);">0 items</span>
            </div>
            <div class="v2-list" id="adm-cat-list"></div>
          </div>
        </div>

        <!-- TAB: ANALYTICS (REAL FIRESTORE COUNTS) -->
        <div id="adm-panel-analytics" hidden>
          <div class="v2-stats-grid">
            <div class="v2-stat-card"><small>Published Songs</small><strong id="adm-an-pub">0</strong></div>
            <div class="v2-stat-card"><small>Total Uploaded</small><strong id="adm-an-total">0</strong></div>
            <div class="v2-stat-card"><small>Pending / Draft</small><strong id="adm-an-pend">0</strong></div>
            <div class="v2-stat-card"><small>Failed</small><strong id="adm-an-fail">0</strong></div>
            <div class="v2-stat-card"><small>Ringtones</small><strong id="adm-an-rt">0</strong></div>
          </div>
          <div class="adm-card">
            <h4>Recently Added (Real Firestore Data)</h4>
            <div class="v2-list" id="adm-an-recent"></div>
          </div>
        </div>
      </div>
    `;
    $('view-local')?.after(sec);
  }

  function setPipelineStep(active, fail = false) {
    const order = ['select', 'verify', 'dup', 'upload', 'meta', 'publish'];
    const idx = order.indexOf(active);
    qsa('#adm-pipeline .adm-step').forEach((el, i) => {
      el.classList.remove('active', 'done', 'fail');
      if (i < idx) el.classList.add('done');
      else if (i === idx) el.classList.add(fail ? 'fail' : 'active');
    });
  }

  function updateAdminRoleUI(st) {
    const badge = $('adm-role-badge');
    const lbl = $('adm-user-label');
    const sub = $('adm-user-sub');
    if (!badge || !lbl) return;
    if (!st?.signedIn) {
      badge.className = 'adm-role-badge off';
      badge.textContent = 'Signed Out';
      lbl.textContent = 'Sign in required for Admin Studio';
      sub.textContent = 'No admin passwords are stored in code. Privileges are verified via Firebase Auth & Firestore /admins/{uid}.';
      $('adm-btn-signin').hidden = false;
      $('adm-btn-copyuid').hidden = true;
    } else if (st.isAdmin) {
      badge.className = 'adm-role-badge ok';
      badge.textContent = 'Admin Verified';
      lbl.textContent = st.displayName || st.email || 'Admin';
      sub.textContent = `Verified admin (${st.email}) · Upload, publish & delete enabled.`;
      $('adm-btn-signin').hidden = true;
      $('adm-btn-copyuid').hidden = false;
    } else {
      badge.className = 'adm-role-badge ro';
      badge.textContent = 'Read-Only User';
      lbl.textContent = st.displayName || st.email || 'User';
      sub.textContent = 'Restricted: only verified admin (surendhar21clever@gmail.com) can manage central music.';
      $('adm-btn-signin').hidden = true;
      $('adm-btn-copyuid').hidden = true;
    }
  }

  function renderAdminCatalog() {
    const list = $('adm-cat-list');
    if (!list) return;
    $('adm-cat-count').textContent = `${adminCatalog.length} items`;
    list.innerHTML = adminCatalog.length ? adminCatalog.map(item => `
      <div class="v2-item">
        <div class="v2-item-art" style="${getArtworkStyle({ name: item.title, thumb: item.artworkUrl })}">${item.artworkUrl ? '' : '♪'}</div>
        <div class="v2-item-info">
          <div class="v2-item-title">${esc(item.title || 'Untitled')}</div>
          <div class="v2-item-sub">${esc(item.artist || 'Unknown')} · ${esc(item.language || '')} · ${fmtDur(item.duration)} · ${esc(item.category || '')}</div>
          <span class="adm-status-pill ${item.publicationStatus || 'draft'}">${statusLabel(item.publicationStatus)}</span>
          ${item.downloadAllowed ? '<span class="v3-state-badge offline" style="margin-left:4px;">Download OK</span>' : ''}
        </div>
        <div class="v2-item-actions">
          ${item.publicationStatus !== 'published'
            ? `<button class="btn-pill primary" data-adm-pub="${esc(item.id)}" style="padding:6px 10px;font-size:0.72rem;">Publish</button>`
            : `<button class="btn-pill" data-adm-unpub="${esc(item.id)}" style="padding:6px 10px;font-size:0.72rem;">Unpublish</button>`}
          <button class="v2-ico-btn" data-adm-del="${esc(item.id)}" title="Delete">🗑</button>
        </div>
      </div>
    `).join('') : '<p style="color:var(--mu);font-size:0.84rem;">No songs in Firestore catalog yet (real database view — zero dummy entries).</p>';

    // Real Analytics
    const pub = adminCatalog.filter(x => x.publicationStatus === 'published').length;
    const pend = adminCatalog.filter(x => ['draft', 'uploading', 'processing', 'ready_to_publish'].includes(x.publicationStatus)).length;
    const fail = adminCatalog.filter(x => x.publicationStatus === 'verification_failed').length;
    const rt = adminCatalog.filter(x => x.category === 'Popular Ringtones').length;
    if ($('adm-an-pub')) $('adm-an-pub').textContent = pub;
    if ($('adm-an-total')) $('adm-an-total').textContent = adminCatalog.length;
    if ($('adm-an-pend')) $('adm-an-pend').textContent = pend;
    if ($('adm-an-fail')) $('adm-an-fail').textContent = fail;
    if ($('adm-an-rt')) $('adm-an-rt').textContent = rt;
    if ($('adm-an-recent')) {
      $('adm-an-recent').innerHTML = adminCatalog.slice(0, 6).map(x => `
        <div class="v2-item">
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(x.title)}</div>
            <div class="v2-item-sub">${esc(x.artist)} · ${fmtDur(x.duration)}</div>
          </div>
          <span class="adm-status-pill ${x.publicationStatus || 'draft'}">${statusLabel(x.publicationStatus)}</span>
        </div>
      `).join('') || '<p style="color:var(--mu);font-size:0.82rem;">No Firestore records yet.</p>';
    }
  }

  async function refreshAdminStudio() {
    if (window.MyMusicCloud) {
      updateAdminRoleUI(window.MyMusicCloud.getStatus());
      try {
        adminCatalog = await window.MyMusicCloud.listAdminCatalog();
      } catch {
        adminCatalog = [];
      }
      renderAdminCatalog();
    }
  }

  function logAuto(msg) {
    const box = $('adm-auto-log');
    if (!box) return;
    box.hidden = false;
    box.innerHTML += `<div>${esc(msg)}</div>`;
  }

  async function runAutoImportFromBlob({ url, title, artist, language, licenseUrl, sourceProvider }) {
    const box = $('adm-auto-log');
    if (box) { box.hidden = false; box.innerHTML = ''; }
    const st = window.MyMusicCloud?.getStatus?.();
    if (!st?.signedIn || !st?.isAdmin) {
      logAuto('⛔ Admin role required. Sign in with Google and verify /admins/{uid} first.');
      return;
    }

    try {
      logAuto(`1/6 Checking authorized source (${sourceProvider})...`);
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status} retrieving audio`);
      const blob = await resp.blob();
      if (!blob || blob.size < 20000) throw new Error('Audio file too small or invalid.');
      const mime = blob.type && blob.type.startsWith('audio/') ? blob.type : 'audio/mpeg';
      const ext = url.toLowerCase().includes('.wav') ? 'wav' : url.toLowerCase().includes('.m4a') ? 'm4a' : url.toLowerCase().includes('.ogg') ? 'ogg' : 'mp3';
      const file = new File([blob], `${title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}.${ext}`, { type: mime });

      logAuto(`2/6 Downloaded ${fmtBytes(file.size)}. Verifying actual audio duration...`);
      const dur = await probeAudioDuration(file);
      if (dur <= 0) throw new Error('Could not decode valid audio duration.');
      if (dur <= 35) throw new Error(`Blocked: audio is only ${fmtDur(dur)} (preview-length). Never publishing 30s previews as full songs.`);
      logAuto(`3/6 Full-length audio verified (${fmtDur(dur)}). Checking duplicates...`);

      const norm = s => (s || '').toLowerCase().trim();
      const dup = adminCatalog.find(x => norm(x.title) === norm(title) && norm(x.artist) === norm(artist));
      if (dup) throw new Error(`Duplicate detected: "${title}" already exists in catalog.`);

      logAuto(`4/6 Uploading complete audio to Firebase Storage...`);
      const rec = await window.MyMusicCloud.uploadCatalogSong({
        audioFile: file,
        artworkFile: null,
        meta: {
          title,
          artist,
          language: language || 'Tamil',
          category: 'Trending Songs',
          duration: dur,
          downloadAllowed: true,
          publicationStatus: 'published',
          sourceType: 'authorized_auto_import',
          licenseUrl: licenseUrl || ''
        },
        onProgress: p => {
          if (p % 25 === 0 || p === 100) logAuto(`   Upload progress: ${p}%`);
        }
      });

      logAuto(`5/6 Saved metadata to Firestore (${rec.storagePath}).`);
      adminCatalog.unshift(rec);
      renderAdminCatalog();
      logAuto(`6/6 Published "${rec.title}" (${fmtDur(rec.duration)}) to Firebase Music Library ✓`);
      toast(`Auto-imported & published "${rec.title}"!`);
    } catch (err) {
      logAuto(`❌ Pipeline stopped: ${err.message || err}`);
      toast(err.message || 'Auto-import failed');
    }
  }

  async function importFromInternetArchive(identifier, title, creator, licenseUrl) {
    const box = $('adm-auto-log');
    if (box) { box.hidden = false; box.innerHTML = ''; }
    logAuto(`Inspecting Internet Archive item "${identifier}"...`);
    try {
      const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
      const j = await r.json();
      const files = j.files || [];
      const audio = files.find(f => /\.(mp3|m4a|ogg|wav)$/i.test(f.name) && (Number(f.size) || 0) > 200000);
      if (!audio) throw new Error('No full-length downloadable MP3/M4A/OGG/WAV file found in this item.');
      const dlUrl = `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(audio.name)}`;
      await runAutoImportFromBlob({
        url: dlUrl,
        title: title || identifier,
        artist: creator || 'Archive Artist',
        language: /tamil/i.test(`${title} ${creator}`) ? 'Tamil' : 'English',
        licenseUrl: licenseUrl || '',
        sourceProvider: 'Internet Archive (CC/PD)'
      });
    } catch (err) {
      logAuto(`❌ ${err.message || err}`);
    }
  }

  async function runDiscoverySearch() {
    const q = $('adm-disc-q').value.trim();
    if (!q) return;
    const out = $('adm-disc-results');
    const logBox = $('adm-auto-log');
    if (logBox) { logBox.hidden = true; logBox.innerHTML = ''; }
    out.innerHTML = '<p style="color:var(--mu);font-size:0.82rem;">Searching Internet Archive (CC/PD full tracks) & iTunes Search (metadata)...</p>';

    const [iaRes, itRes] = await Promise.all([
      fetch(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(`mediatype:audio AND (licenseurl:*creativecommons* OR licenseurl:*publicdomain*) AND (${q})`)}&fl[]=identifier,title,creator,licenseurl&rows=6&output=json`)
        .then(r => r.json()).catch(() => null),
      fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&limit=6`)
        .then(r => r.json()).catch(() => null)
    ]);

    const iaDocs = iaRes?.response?.docs || [];
    const itDocs = itRes?.results || [];
    let html = '';

    if (iaDocs.length) {
      html += iaDocs.map(d => {
        const title = Array.isArray(d.title) ? d.title[0] : (d.title || d.identifier);
        const creator = Array.isArray(d.creator) ? d.creator[0] : (d.creator || 'Public Archive');
        const lic = d.licenseurl || '';
        return `
          <div class="v2-item">
            <div class="v2-item-art" style="background:linear-gradient(135deg,#22c55e,#0ea5e9);">CC</div>
            <div class="v2-item-info">
              <div class="v2-item-title">${esc(title)}</div>
              <div class="v2-item-sub">${esc(creator)} · Internet Archive (Licensed/PD)</div>
              <span class="adm-status-pill published">Authorized Full-Track Import</span>
            </div>
            <div class="v2-item-actions">
              <button class="btn-pill primary" data-adm-ia="${esc(d.identifier)}" data-ia-title="${esc(title)}" data-ia-artist="${esc(creator)}" data-ia-lic="${esc(lic)}" style="padding:6px 10px;font-size:0.72rem;">Auto-Import</button>
            </div>
          </div>
        `;
      }).join('');
    }

    if (itDocs.length) {
      html += itDocs.map(x => `
        <div class="v2-item">
          <div class="v2-item-art" style="background-image:url('${(x.artworkUrl100 || '').replace(/'/g, '%27')}');"></div>
          <div class="v2-item-info">
            <div class="v2-item-title">${esc(x.trackName)}</div>
            <div class="v2-item-sub">${esc(x.artistName)} · ${fmtDur((x.trackTimeMillis || 0) / 1000)} · iTunes Search</div>
            <span class="adm-status-pill preview_only">PREVIEW ONLY (30s) — Auto-import blocked</span>
          </div>
          <div class="v2-item-actions">
            <button class="btn-pill" data-adm-prefill="${esc(x.trackName)}" data-pf-artist="${esc(x.artistName)}" style="padding:6px 10px;font-size:0.72rem;">Upload Full →</button>
            <a class="btn-pill" href="${esc(x.trackViewUrl || '#')}" target="_blank" rel="noopener" style="padding:6px 10px;font-size:0.72rem;text-decoration:none;">Source ↗</a>
          </div>
        </div>
      `).join('');
    }

    out.innerHTML = html || '<p style="color:var(--mu);font-size:0.82rem;">No authorized full-track or metadata results found. Use Method B manual upload.</p>';
  }

  async function executeManualUpload(publishNow) {
    const status = $('adm-upload-status');
    const st = window.MyMusicCloud?.getStatus?.();
    if (!st?.signedIn || !st?.isAdmin) {
      status.innerHTML = '<span style="color:#fbbf24;">Admin role required. Sign in with Google and add your UID to Firestore /admins/{uid}.</span>';
      return;
    }
    const title = $('adm-in-title').value.trim();
    const artist = $('adm-in-artist').value.trim();
    if (!selectedAudioFile || !title || !artist) {
      status.innerHTML = '<span style="color:#f87171;">Select an audio file and enter Title & Artist.</span>';
      return;
    }
    if (measuredDuration <= 0) {
      setPipelineStep('verify', true);
      status.innerHTML = '<span style="color:#f87171;">Verification Failed: could not decode valid audio duration.</span>';
      return;
    }

    // Duplicate Check
    setPipelineStep('dup');
    const norm = s => (s || '').toLowerCase().trim();
    const dup = adminCatalog.find(x => norm(x.title) === norm(title) && norm(x.artist) === norm(artist));
    if (dup && !window.confirm(`"${title}" by ${artist} already exists in catalog. Upload a new copy anyway?`)) {
      status.textContent = 'Upload cancelled (duplicate detected).';
      return;
    }

    try {
      setPipelineStep('upload');
      $('adm-prog-wrap').hidden = false;
      status.textContent = 'Uploading complete audio file to Firebase Storage...';
      const rec = await window.MyMusicCloud.uploadCatalogSong({
        audioFile: selectedAudioFile,
        artworkFile: selectedArtFile,
        meta: {
          title,
          artist,
          album: $('adm-in-album').value.trim(),
          language: $('adm-in-lang').value,
          category: $('adm-in-cat').value,
          duration: measuredDuration,
          downloadAllowed: $('adm-in-dl').checked,
          publicationStatus: publishNow ? 'published' : 'ready_to_publish',
          sourceType: 'admin_upload'
        },
        onProgress: p => {
          $('adm-prog-bar').style.width = p + '%';
          status.textContent = `Uploading... ${p}%`;
        }
      });
      setPipelineStep('publish');
      adminCatalog.unshift(rec);
      renderAdminCatalog();
      status.textContent = publishNow
        ? `Verified & Published "${rec.title}" (${fmtDur(rec.duration)}) to Firebase! ✓`
        : `Uploaded "${rec.title}" as Ready to Publish! ✓`;
      toast(status.textContent);
    } catch (err) {
      setPipelineStep('upload', true);
      status.innerHTML = `<span style="color:#f87171;">Upload failed: ${esc(err.message || err)}</span>`;
    }
  }

  function bindAdminEvents() {
    qsa('#adm-tabs [data-atab]').forEach(btn => {
      btn.onclick = () => {
        activeAdminTab = btn.dataset.atab;
        qsa('#adm-tabs .chip').forEach(c => c.classList.toggle('on', c === btn));
        ['upload', 'discover', 'catalog', 'analytics'].forEach(t => {
          const p = $('adm-panel-' + t);
          if (p) p.hidden = t !== activeAdminTab;
        });
        if (activeAdminTab === 'catalog' || activeAdminTab === 'analytics') refreshAdminStudio();
      };
    });

    $('adm-btn-signin')?.addEventListener('click', async () => {
      try {
        await window.MyMusicCloud.signInGoogle();
        refreshAdminStudio();
      } catch { toast('Enable Google Sign-In in Firebase Console'); }
    });
    $('adm-btn-copyuid')?.addEventListener('click', async () => {
      const uid = window.MyMusicCloud?.getStatus?.().uid;
      if (uid) { await navigator.clipboard.writeText(uid); toast('UID copied!'); }
    });
    $('adm-btn-refresh')?.addEventListener('click', refreshAdminStudio);
    $('adm-disc-btn')?.addEventListener('click', runDiscoverySearch);
    $('adm-disc-q')?.addEventListener('keydown', e => { if (e.key === 'Enter') runDiscoverySearch(); });
    $('adm-auto-url-btn')?.addEventListener('click', () => {
      const url = $('adm-auto-url').value.trim();
      if (!url) return toast('Paste a valid authorized audio URL first');
      const guessName = (url.split('/').pop() || 'Imported Track').split('?')[0].replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      runAutoImportFromBlob({
        url,
        title: guessName,
        artist: 'Authorized Source',
        language: 'Tamil',
        licenseUrl: 'admin_declared_authorized',
        sourceProvider: 'Direct Authorized URL'
      });
    });
    $('adm-btn-upload-draft')?.addEventListener('click', () => executeManualUpload(false));
    $('adm-btn-upload-pub')?.addEventListener('click', () => executeManualUpload(true));

    $('adm-file-audio')?.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      selectedAudioFile = file;
      setPipelineStep('verify');
      $('adm-file-info').hidden = false;
      $('adm-fi-name').textContent = file.name;
      $('adm-fi-size').textContent = fmtBytes(file.size);
      $('adm-fi-type').textContent = file.type || 'audio';
      $('adm-fi-dur').textContent = 'Checking...';

      if (previewUrlLocal) URL.revokeObjectURL(previewUrlLocal);
      previewUrlLocal = URL.createObjectURL(file);
      const pv = $('adm-preview-audio');
      pv.src = previewUrlLocal;
      pv.hidden = false;

      measuredDuration = await probeAudioDuration(file);
      $('adm-fi-dur').textContent = measuredDuration > 0 ? fmtDur(measuredDuration) : 'Invalid';
      if (!$('adm-in-title').value) {
        $('adm-in-title').value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      }
      const msg = $('adm-verify-msg');
      if (measuredDuration <= 0) {
        msg.innerHTML = '<div class="adm-err">Could not read valid audio duration. Choose a supported MP3/M4A/WAV file.</div>';
        setPipelineStep('verify', true);
      } else if (measuredDuration <= 35) {
        msg.innerHTML = `<div class="adm-warn">Short audio detected (${fmtDur(measuredDuration)}). This looks like a preview/ringtone length rather than a full-length song.</div>`;
      } else {
        msg.innerHTML = `<div style="color:#22c55e;font-size:0.8rem;margin:6px 0;">✓ Full-length audio verified (${fmtDur(measuredDuration)}). Seeking & preview ready!</div>`;
      }
    });

    $('adm-file-art')?.addEventListener('change', e => {
      selectedArtFile = e.target.files?.[0] || null;
      if (selectedArtFile) toast(`Artwork selected: ${selectedArtFile.name}`);
    });

    document.addEventListener('click', async e => {
      const ia = e.target.closest('[data-adm-ia]');
      if (ia) {
        await importFromInternetArchive(ia.dataset.admIa, ia.dataset.iaTitle, ia.dataset.iaArtist, ia.dataset.iaLic);
        return;
      }
      const pf = e.target.closest('[data-adm-prefill]');
      if (pf) {
        $('adm-in-title').value = pf.dataset.admPrefill || '';
        $('adm-in-artist').value = pf.dataset.pfArtist || '';
        document.querySelector('#adm-tabs [data-atab="upload"]')?.click();
        toast('Pre-filled song info — select your full MP3/M4A/WAV file to upload!');
        return;
      }
      const pub = e.target.closest('[data-adm-pub]');
      if (pub) {
        try {
          await window.MyMusicCloud.updateCatalogStatus(pub.dataset.admPub, 'published');
          toast('Song published to Central Firebase Library!');
          refreshAdminStudio();
        } catch (err) { toast('Admin permission required to publish'); }
        return;
      }
      const unpub = e.target.closest('[data-adm-unpub]');
      if (unpub) {
        try {
          await window.MyMusicCloud.updateCatalogStatus(unpub.dataset.admUnpub, 'draft');
          toast('Song moved back to Draft');
          refreshAdminStudio();
        } catch { toast('Admin permission required'); }
        return;
      }
      const del = e.target.closest('[data-adm-del]');
      if (del) {
        const item = adminCatalog.find(x => x.id === del.dataset.admDel);
        if (!item || !window.confirm(`Delete "${item.title}" from Firebase catalog?`)) return;
        try {
          await window.MyMusicCloud.deleteCatalogSong(item.id, item.storagePath || item.audioStoragePath, item.artworkPath);
          toast('Deleted from Firebase catalog');
          refreshAdminStudio();
        } catch { toast('Admin permission required to delete'); }
      }
    });
  }

  function bootAdmin() {
    injectAdminStudio();
    bindAdminEvents();
    if (window.MyMusicCloud) {
      window.MyMusicCloud.onStatusChange(updateAdminRoleUI);
      updateAdminRoleUI(window.MyMusicCloud.getStatus());
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(bootAdmin, 220));
  } else {
    setTimeout(bootAdmin, 220);
  }
})();
