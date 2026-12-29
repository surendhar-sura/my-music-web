/* ==========================================================================
   MY MUSIC — ADMIN-ONLY BULK UPLOAD & AUTOMATED BULK IMPORT
   Strictly gated to verified Firebase user surendhar21clever@gmail.com
   ========================================================================== */
(() => {
  'use strict';

  const ADMIN_EMAIL = 'surendhar21clever@gmail.com';
  let bulkItems = [];
  let artFiles = [];
  let activeTask = null;
  let cancelRequested = false;
  let bulkUploading = false;
  let bulkDiscSelected = new Map();

  const fmtDur = sec => {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const fmtBytes = b => b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : Math.round((b || 0) / 1024) + ' KB';

  const isStrictAdmin = st =>
    !!st?.signedIn &&
    !!st?.isAdmin &&
    (st.email || '').toLowerCase() === ADMIN_EMAIL;

  function probeDuration(file) {
    return new Promise(resolve => {
      const a = document.createElement('audio');
      a.preload = 'metadata';
      const u = URL.createObjectURL(file);
      a.onloadedmetadata = () => { const d = Number.isFinite(a.duration) ? a.duration : 0; URL.revokeObjectURL(u); resolve(d); };
      a.onerror = () => { URL.revokeObjectURL(u); resolve(0); };
      a.src = u;
    });
  }

  /* ---------- Strict UI Visibility Gate for Non-Admin Users ---------- */
  function enforceAdminVisibility(st) {
    const allowed = isStrictAdmin(st);
    const tab = document.querySelector('#desktop-tabs [data-v3tab="admin"]');
    const chip = document.querySelector('#v3-quick-nav [data-v3view="admin"]');
    const fbAdminCard = document.querySelector('#view-firebase .v3-admin-card');

    if (tab) tab.classList.toggle('blk-hidden-admin', !allowed);
    if (chip) chip.classList.toggle('blk-hidden-admin', !allowed);
    if (fbAdminCard) fbAdminCard.classList.toggle('blk-hidden-admin', !allowed);

    const roleLbl = $('adm-user-sub');
    if (roleLbl && st?.signedIn && !allowed) {
      roleLbl.textContent = `Access restricted: only verified admin (${ADMIN_EMAIL}) can upload, publish, or delete central songs.`;
    }
    const adminPanels = ['adm-tabs', 'adm-panel-upload', 'adm-panel-discover', 'adm-panel-catalog', 'adm-panel-analytics', 'blk-manual-card'];
    adminPanels.forEach(id => {
      const el = $(id);
      if (el && !allowed && id === 'blk-manual-card') el.hidden = true;
      else if (el && allowed && id === 'blk-manual-card') el.hidden = false;
    });

    if (!allowed && $('view-admin')?.classList.contains('on')) {
      if ($('adm-panel-upload')) $('adm-panel-upload').hidden = true;
      if ($('adm-panel-discover')) $('adm-panel-discover').hidden = true;
      if ($('adm-panel-catalog')) $('adm-panel-catalog').hidden = true;
      if ($('adm-panel-analytics')) $('adm-panel-analytics').hidden = true;
    }
  }

  /* ---------- Inject Bulk Upload Card into Admin Studio ---------- */
  function injectBulkSection() {
    const uploadPanel = $('adm-panel-upload');
    if (!uploadPanel || $('blk-manual-card')) return;

    const card = document.createElement('div');
    card.id = 'blk-manual-card';
    card.className = 'adm-card';
    card.style.marginTop = '12px';
    card.innerHTML = `
      <h4>A. Bulk Multiple-Song Upload</h4>
      <p class="adm-sub">Select or drag-and-drop multiple MP3, M4A, WAV, or OGG files together. Edit metadata before uploading, track individual & overall progress, cancel anytime, or retry failed uploads only.</p>
      <div class="blk-dropzone" id="blk-dropzone">
        <b>Drag &amp; Drop multiple audio files here</b><br/>or click buttons below to choose audio &amp; artwork files
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0;">
        <label class="btn-pill primary" style="cursor:pointer;">Select Multiple Audio <input id="blk-in-audio" type="file" accept="audio/*" multiple hidden /></label>
        <label class="btn-pill" style="cursor:pointer;">Select Artwork Files <input id="blk-in-art" type="file" accept="image/*" multiple hidden /></label>
        <button class="btn-pill primary" id="blk-btn-upload-all">Upload All to Firebase</button>
        <button class="btn-pill" id="blk-btn-cancel" hidden>Cancel Upload</button>
        <button class="btn-pill" id="blk-btn-retry" hidden>Retry Failed</button>
      </div>
      <div class="blk-summary">
        <div class="blk-kpi">Selected<strong id="blk-k-sel">0</strong></div>
        <div class="blk-kpi">Succeeded<strong id="blk-k-ok" style="color:#22c55e;">0</strong></div>
        <div class="blk-kpi">Failed<strong id="blk-k-fail" style="color:#f87171;">0</strong></div>
        <div class="blk-kpi">Overall<strong id="blk-k-pct">0%</strong></div>
      </div>
      <div class="v2-progress" id="blk-overall-wrap" hidden><i id="blk-overall-bar" style="width:0%"></i></div>
      <div id="blk-queue-list" style="margin-top:10px;"></div>
      <div id="blk-results-ok" style="margin-top:8px;"></div>
      <div id="blk-results-fail" style="margin-top:8px;"></div>
    `;
    uploadPanel.prepend(card);

    // Inject bulk select bar into Discover Sources
    const discPanel = $('adm-panel-discover');
    if (discPanel && !$('blk-disc-bar')) {
      const bar = document.createElement('div');
      bar.id = 'blk-disc-bar';
      bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin:8px 0;';
      bar.innerHTML = `
        <small style="color:var(--mu);" id="blk-disc-sel-count">0 authorized tracks selected</small>
        <button class="btn-pill primary" id="blk-btn-import-sel" style="font-size:0.78rem;">Download &amp; Upload Selected</button>
      `;
      const resEl = $('adm-disc-results');
      if (resEl) resEl.before(bar);
    }
  }

  function matchArtwork(audioName) {
    const base = audioName.replace(/\.[^.]+$/, '').toLowerCase();
    return artFiles.find(f => f.name.replace(/\.[^.]+$/, '').toLowerCase() === base) || null;
  }

  async function addAudioFiles(fileList) {
    const files = Array.from(fileList || []).filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|webm|flac)$/i.test(f.name));
    if (!files.length) return toast('No supported audio files selected');
    for (const file of files) {
      const dur = await probeDuration(file);
      bulkItems.push({
        uid: 'b_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        file,
        artFile: matchArtwork(file.name),
        title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(),
        artist: '',
        album: '',
        language: 'Tamil',
        duration: dur,
        progress: 0,
        status: dur > 0 ? 'queued' : 'failed',
        error: dur > 0 ? '' : 'Invalid or unreadable audio file'
      });
    }
    renderBulkQueue();
  }

  function renderBulkQueue() {
    const el = $('blk-queue-list');
    if (!el) return;
    const okList = bulkItems.filter(x => x.status === 'done');
    const failList = bulkItems.filter(x => x.status === 'failed');
    if ($('blk-k-sel')) $('blk-k-sel').textContent = bulkItems.length;
    if ($('blk-k-ok')) $('blk-k-ok').textContent = okList.length;
    if ($('blk-k-fail')) $('blk-k-fail').textContent = failList.length;
    if ($('blk-btn-retry')) $('blk-btn-retry').hidden = failList.length === 0 || bulkUploading;
    if ($('blk-btn-cancel')) $('blk-btn-cancel').hidden = !bulkUploading;

    el.innerHTML = bulkItems.map((it, idx) => `
      <div class="blk-row" data-buid="${it.uid}">
        <div class="blk-row-grid">
          <input value="${esc(it.title)}" data-bf="title" data-bidx="${idx}" placeholder="Title *" ${bulkUploading ? 'disabled' : ''} />
          <input value="${esc(it.artist)}" data-bf="artist" data-bidx="${idx}" placeholder="Artist *" ${bulkUploading ? 'disabled' : ''} />
          <input value="${esc(it.album)}" data-bf="album" data-bidx="${idx}" placeholder="Album" ${bulkUploading ? 'disabled' : ''} />
          <select data-bf="language" data-bidx="${idx}" ${bulkUploading ? 'disabled' : ''}>
            <option value="Tamil" ${it.language === 'Tamil' ? 'selected' : ''}>Tamil</option>
            <option value="English" ${it.language === 'English' ? 'selected' : ''}>English</option>
            <option value="Hindi" ${it.language === 'Hindi' ? 'selected' : ''}>Hindi</option>
            <option value="Regional" ${it.language === 'Regional' ? 'selected' : ''}>Regional</option>
          </select>
        </div>
        <div class="blk-row-meta">
          <span>${fmtBytes(it.file.size)} · ${fmtDur(it.duration)} ${it.artFile ? '· 🖼 Art matched' : ''}</span>
          <span class="adm-status-pill ${it.status === 'done' ? 'published' : it.status === 'failed' ? 'verification_failed' : it.status === 'uploading' ? 'uploading' : 'draft'}">
            ${it.status === 'done' ? 'Published' : it.status === 'failed' ? 'Failed' : it.status === 'uploading' ? `Uploading ${it.progress}%` : 'Ready'}
          </span>
        </div>
        ${it.status === 'uploading' ? `<div class="v2-progress"><i style="width:${it.progress}%"></i></div>` : ''}
        ${it.error ? `<div style="color:#f87171;font-size:0.72rem;margin-top:4px;">${esc(it.error)}</div>` : ''}
      </div>
    `).join('');

    if ($('blk-results-ok')) {
      $('blk-results-ok').innerHTML = okList.length
        ? `<div style="font-size:0.76rem;color:#22c55e;"><b>Uploaded &amp; Published (${okList.length}):</b> ${okList.map(x => esc(x.title)).join(', ')}</div>` : '';
    }
    if ($('blk-results-fail')) {
      $('blk-results-fail').innerHTML = failList.length
        ? `<div style="font-size:0.76rem;color:#f87171;"><b>Failed (${failList.length}):</b> ${failList.map(x => esc(x.title)).join(', ')}</div>` : '';
    }
  }

  async function runBulkUpload(onlyFailed = false) {
    const st = window.MyMusicCloud?.getStatus?.();
    if (!isStrictAdmin(st)) return toast(`Admin only: sign in as ${ADMIN_EMAIL}`);
    const targets = bulkItems.filter(x => onlyFailed ? x.status === 'failed' : x.status !== 'done');
    if (!targets.length) return toast('No songs pending upload');

    bulkUploading = true;
    cancelRequested = false;
    $('blk-overall-wrap').hidden = false;
    renderBulkQueue();

    for (let i = 0; i < targets.length; i++) {
      if (cancelRequested) break;
      const it = targets[i];
      if (!it.title.trim()) { it.status = 'failed'; it.error = 'Title is required'; renderBulkQueue(); continue; }
      if (!it.artist.trim()) it.artist = 'Unknown Artist';
      if (it.duration <= 0) { it.status = 'failed'; it.error = 'Invalid audio duration'; renderBulkQueue(); continue; }

      it.status = 'uploading';
      it.progress = 0;
      it.error = '';
      renderBulkQueue();

      try {
        await window.MyMusicCloud.uploadCatalogSong({
          audioFile: it.file,
          artworkFile: it.artFile || matchArtwork(it.file.name),
          meta: {
            title: it.title.trim(),
            artist: it.artist.trim(),
            album: it.album.trim(),
            language: it.language,
            category: 'Trending Songs',
            duration: it.duration,
            downloadAllowed: true,
            publicationStatus: 'published',
            sourceType: 'admin_bulk_upload'
          },
          onTask: t => { activeTask = t; },
          onProgress: p => {
            it.progress = p;
            const overall = Math.round(((i + p / 100) / targets.length) * 100);
            $('blk-overall-bar').style.width = overall + '%';
            $('blk-k-pct').textContent = overall + '%';
            renderBulkQueue();
          }
        });
        it.status = 'done';
        it.progress = 100;
      } catch (err) {
        it.status = 'failed';
        it.error = cancelRequested ? 'Cancelled by admin' : (err.message || 'Upload failed');
      } finally {
        activeTask = null;
        renderBulkQueue();
      }
    }

    bulkUploading = false;
    renderBulkQueue();
    toast(cancelRequested ? 'Bulk upload cancelled' : 'Bulk upload batch finished!');
  }

  function enhanceDiscoveryCheckboxes() {
    const out = $('adm-disc-results');
    if (!out) return;
    qsa('[data-adm-ia]', out).forEach(btn => {
      const row = btn.closest('.v2-item');
      if (!row || row.querySelector('.blk-ia-chk')) return;
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.className = 'blk-ia-chk';
      chk.style.cssText = 'width:18px;height:18px;flex-shrink:0;cursor:pointer;';
      chk.dataset.iaId = btn.dataset.admIa;
      chk.dataset.iaTitle = btn.dataset.iaTitle;
      chk.dataset.iaArtist = btn.dataset.iaArtist;
      chk.dataset.iaLic = btn.dataset.iaLic;
      chk.onchange = () => {
        if (chk.checked) bulkDiscSelected.set(chk.dataset.iaId, { ...chk.dataset });
        else bulkDiscSelected.delete(chk.dataset.iaId);
        if ($('blk-disc-sel-count')) $('blk-disc-sel-count').textContent = `${bulkDiscSelected.size} authorized tracks selected`;
      };
      row.prepend(chk);
    });
  }

  function bindBulkEvents() {
    $('blk-in-audio')?.addEventListener('change', e => addAudioFiles(e.target.files));
    $('blk-in-art')?.addEventListener('change', e => {
      artFiles = Array.from(e.target.files || []);
      bulkItems.forEach(it => { if (!it.artFile) it.artFile = matchArtwork(it.file.name); });
      renderBulkQueue();
      toast(`${artFiles.length} artwork file(s) ready`);
    });

    const dz = $('blk-dropzone');
    if (dz) {
      dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
      dz.ondragleave = () => dz.classList.remove('over');
      dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); addAudioFiles(e.dataTransfer?.files); };
      dz.onclick = () => $('blk-in-audio')?.click();
    }

    $('blk-queue-list')?.addEventListener('input', e => {
      const idx = Number(e.target.dataset.bidx);
      const field = e.target.dataset.bf;
      if (bulkItems[idx] && field) bulkItems[idx][field] = e.target.value;
    });

    $('blk-btn-upload-all')?.addEventListener('click', () => runBulkUpload(false));
    $('blk-btn-retry')?.addEventListener('click', () => runBulkUpload(true));
    $('blk-btn-cancel')?.addEventListener('click', () => {
      cancelRequested = true;
      if (activeTask && typeof activeTask.cancel === 'function') {
        try { activeTask.cancel(); } catch {}
      }
    });

    $('blk-btn-import-sel')?.addEventListener('click', async () => {
      const st = window.MyMusicCloud?.getStatus?.();
      if (!isStrictAdmin(st)) return toast(`Admin only: sign in as ${ADMIN_EMAIL}`);
      if (!bulkDiscSelected.size) return toast('Check one or more authorized CC/PD tracks first');
      for (const [, info] of bulkDiscSelected) {
        const btn = document.querySelector(`[data-adm-ia="${CSS.escape(info.iaId)}"]`);
        if (btn) btn.click();
        await new Promise(r => setTimeout(r, 800));
      }
      bulkDiscSelected.clear();
      if ($('blk-disc-sel-count')) $('blk-disc-sel-count').textContent = '0 authorized tracks selected';
    });

    const discObserver = new MutationObserver(enhanceDiscoveryCheckboxes);
    const discEl = $('adm-disc-results');
    if (discEl) discObserver.observe(discEl, { childList: true });
  }

  function bootBulk() {
    injectBulkSection();
    bindBulkEvents();
    if (window.MyMusicCloud) {
      window.MyMusicCloud.onStatusChange(enforceAdminVisibility);
      enforceAdminVisibility(window.MyMusicCloud.getStatus());
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(bootBulk, 320));
  } else {
    setTimeout(bootBulk, 320);
  }
})();
