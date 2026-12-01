'use strict';

// ==================== STORAGE & DEFAULT DATA ====================
    const STORAGE_KEY = 'hikami_cashflow_v2';

    const DEFAULT_STATE = {
      theme: 'light',
      lang: 'id',
      onboarded: false,
      privacyMode: false,
      pinEnabled: false,
      pinHash: '',
      pinSalt: '',
      activeTab: 'dashboard',
      accounts: [
        { id: 'acc-cash', name: 'Dompet Tunai', type: 'Cash', balance: 0, color: '#0ea5e9' }
      ],
      transactions: [],
      budgets: [],
      bills: [],
      assets: [],
      investments: [],
      debts: [],
      fxRates: { IDR: 1, USD: 15800, SGD: 11800 },
      appsScriptUrl: '',
      supabaseUrl: 'https://mbnsyntslcyqfppiqzrp.supabase.co',
      supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ibnN5bnRzbGN5cWZwcGlxenJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMTc0MjUsImV4cCI6MjExMTU5MzQyNX0.ThQKmTL3nAJNWcNzes1S3o6mkYM719GLTv3kM1L_fhQ',
      workspaceId: '',
      cloudEmail: '',
      businessEntries: [],
      familyMembers: [],
      activityLogs: [],
      deletedIds: []
    };

    const CATEGORIES_EXPENSE = [
      'Makanan & Minuman', 'Transportasi', 'Tagihan & Utilitas', 'Belanja & Kebutuhan',
      'Hiburan & Langganan', 'Kesehatan', 'Investasi', 'Cicilan & Hutang', 'Perawatan Aset', 'Lainnya'
    ];
    const CATEGORIES_INCOME = ['Gaji & Honor', 'Usaha Sampingan', 'Dividen & Bunga', 'Bonus', 'Piutang Masuk', 'Lainnya'];

    const PIN_LOCK_KEY = 'hikami_pin_lock_v1';
    let state = loadState();
    let charts = {};
    let pinBuffer = '';
    let isUnlocked = !state.pinEnabled;

    function isGuestMode() {
      try { return sessionStorage.getItem('hc_guest') === '1'; } catch (e) { return false; }
    }

    function activeStorageKey() {
      if (typeof sbUser !== 'undefined' && sbUser && sbUser.id) return 'hikami_cashflow_u_' + sbUser.id;
      if (isGuestMode()) return 'hikami_cashflow_guest';
      return null;
    }

    function resetInMemoryState() {
      const keepTheme = state?.theme || 'light';
      state = structuredClone(DEFAULT_STATE);
      state.theme = keepTheme;
      unreadNotifs = 0;
      if (typeof updateNotifBadge === 'function') updateNotifBadge();
    }

    function loadStateForKey(key) {
      try {
        if (!key) return structuredClone(DEFAULT_STATE);
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          return { ...structuredClone(DEFAULT_STATE), ...parsed };
        }
      } catch (e) { console.warn('[HikamiCashflow]', e); }
      return structuredClone(DEFAULT_STATE);
    }

    function loadState() {
      return loadStateForKey(isGuestMode() ? 'hikami_cashflow_guest' : null);
    }

    function generateSalt() {
      const arr = new Uint8Array(16);
      crypto.getRandomValues(arr);
      return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
    }

    async function hashPin(pin, salt) {
      const data = new TextEncoder().encode(String(salt) + ':' + String(pin));
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
      }
      let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
      for (let i = 0; i < data.length; i++) {
        h1 ^= data[i]; h1 = Math.imul(h1, 0x01000193);
        h2 ^= data[i]; h2 = Math.imul(h2, 0x85ebca6b);
      }
      return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
    }

    function constantTimeEqual(a, b) {
      if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) return false;
      let diff = 0;
      for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
      return diff === 0;
    }

    async function setNewPin(pin) {
      const salt = generateSalt();
      state.pinSalt = salt;
      state.pinHash = await hashPin(pin, salt);
      state.pinLength = String(pin).length;
      delete state.pinCode;
      saveState();
    }

    async function verifyPin(pin) {
      if (state.pinCode && !state.pinHash) {
        if (constantTimeEqual(String(pin), String(state.pinCode))) {
          await setNewPin(pin);
          return true;
        }
        return false;
      }
      if (!state.pinHash || !state.pinSalt) return false;
      const candidate = await hashPin(pin, state.pinSalt);
      return constantTimeEqual(candidate, state.pinHash);
    }

    function getLockState() {
      try {
        const raw = localStorage.getItem(PIN_LOCK_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) { console.warn('[HikamiCashflow]', e); }
      return { fails: 0, lockedUntil: 0 };
    }

    function setLockState(obj) {
      try { localStorage.setItem(PIN_LOCK_KEY, JSON.stringify(obj)); } catch (e) { console.warn('[HikamiCashflow]', e); }
    }

    function getRemainingLockSeconds() {
      const lock = getLockState();
      const rem = (lock.lockedUntil || 0) - Date.now();
      return rem > 0 ? Math.ceil(rem / 1000) : 0;
    }

    function recordPinFailure() {
      const lock = getLockState();
      const fails = (lock.fails || 0) + 1;
      const lockedUntil = fails >= 5 ? Date.now() + 30000 : 0;
      setLockState({ fails: fails >= 5 ? 0 : fails, lockedUntil });
      return lockedUntil > 0 ? 30 : 0;
    }

    function resetPinFailures() {
      setLockState({ fails: 0, lockedUntil: 0 });
    }

    function csvCell(val) {
      let s = String(val ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    }

    function saveState(skipCloud = false) {
      try {
        const key = activeStorageKey();
        if (key) localStorage.setItem(key, JSON.stringify(state));
      } catch (e) { console.warn('[HikamiCashflow]', e); }
      if (!skipCloud) scheduleCloudPush();
    }

    // ==================== SUPABASE CLOUD SYNC & RLS ====================
    let sbClient = null;
    let sbUser = null;
    let sbChannel = null;
    let sbPushTimer = null;
    let sbRole = 'Penuh';
    let unreadNotifs = 0;
    let syncStatus = navigator.onLine ? 'synced' : 'offline';
    let myWorkspaces = [];
    let currentWorkspaceName = 'Kas Hikami Cashflow';
    let lastRemoteUpdatedAt = null;

    function isReadOnly() {
      return Boolean(sbUser && sbRole === 'Hanya Lihat');
    }

    function setSyncStatus(status, customText) {
      syncStatus = status;
      if (customText) lastCloudSyncText = customText;
      updateCloudBadge();
    }

    window.addEventListener('online', () => {
      if (sbUser) {
        setSyncStatus('syncing', 'Menghubungkan kembali...');
        syncWorkspaceFromCloud();
      } else {
        setSyncStatus('synced');
      }
    });
    window.addEventListener('offline', () => {
      setSyncStatus('offline', 'Offline — perubahan disimpan lokal');
    });

    function updateNotifBadge() {
      const b = document.getElementById('header-notif-badge');
      if (!b) return;
      b.textContent = unreadNotifs > 9 ? '9+' : String(unreadNotifs);
      b.classList.toggle('hidden', unreadNotifs <= 0);
    }

    function logActivity(category, summary) {
      if (!Array.isArray(state.activityLogs)) state.activityLogs = [];
      const actor = sbUser?.user_metadata?.full_name || sbUser?.email?.split('@')[0] || 'Anda';
      state.activityLogs.unshift({
        id: 'act-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        actor,
        actorEmail: sbUser?.email || '',
        category,
        summary,
        time: new Date().toISOString()
      });
      if (state.activityLogs.length > 60) state.activityLogs = state.activityLogs.slice(0, 60);
    }

    function openNotificationsModal() {
      unreadNotifs = 0;
      updateNotifBadge();
      const logs = Array.isArray(state.activityLogs) ? state.activityLogs : [];
      const canBrowserNotif = ('Notification' in window) && Notification.permission === 'default';
      openModal(`
        <div class="flex items-center justify-between mb-3">
          <div>
            <h3 class="text-base font-bold text-navy-900 dark:text-white">Aktivitas &amp; Notifikasi Tim</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Riwayat perubahan transaksi, saldo, tabungan, investasi &amp; hutang</p>
          </div>
          <button type="button" id="nf-close-x" class="text-slate-400 hover:text-navy-900 dark:hover:text-white text-lg leading-none">&times;</button>
        </div>
        ${canBrowserNotif ? `
          <div class="mb-3 p-2.5 rounded-xl bg-skybrand-50/70 dark:bg-skybrand-900/25 border border-skybrand-200/60 dark:border-skybrand-700/40 flex items-center justify-between gap-2">
            <span class="text-[11px] text-navy-900 dark:text-slate-200">Aktifkan notifikasi popup browser saat anggota lain update data?</span>
            <button type="button" id="nf-enable-browser" class="px-2.5 py-1 rounded-lg bg-skybrand-500 text-white text-[11px] font-semibold shrink-0">Aktifkan</button>
          </div>
        ` : ''}
        <div class="space-y-2 max-h-[58vh] overflow-y-auto pr-1">
          ${logs.length === 0 ? `<p class="text-xs text-slate-500 dark:text-slate-400 text-center py-6">Belum ada aktivitas tercatat.</p>` : logs.map(it => {
            const dt = it.time ? new Date(it.time).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
            return `
              <div class="p-3 rounded-xl bg-white/60 dark:bg-navy-800/70 border border-slate-200/60 dark:border-white/10 text-xs">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="font-bold text-navy-900 dark:text-white">${escapeHtml(it.actor || 'Anggota')}</span>
                  <span class="px-2 py-0.5 rounded-md bg-skybrand-500/15 text-skybrand-700 dark:text-skybrand-300 text-[10px] font-semibold">${escapeHtml(it.category || 'Info')}</span>
                </div>
                <p class="text-slate-600 dark:text-slate-300 leading-snug">${escapeHtml(it.summary || '')}</p>
                <p class="text-[10px] text-slate-400 mt-1">${escapeHtml(dt)}</p>
              </div>
            `;
          }).join('')}
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" id="nf-ok" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Tutup</button>
        </div>
      `);
      document.getElementById('nf-close-x').onclick = closeModal;
      document.getElementById('nf-ok').onclick = closeModal;
      if (document.getElementById('nf-enable-browser')) {
        document.getElementById('nf-enable-browser').onclick = async () => {
          const perm = await Notification.requestPermission();
          showToast(perm === 'granted' ? 'Notifikasi browser diaktifkan!' : 'Izin notifikasi ditolak');
          openNotificationsModal();
        };
      }
    }

    function updateCloudBadge() {
      const dot = document.getElementById('header-cloud-dot');
      const lbl = document.getElementById('header-cloud-label');
      const btn = document.getElementById('header-cloud-btn');
      if (dot) {
        dot.classList.toggle('hidden', !sbUser && navigator.onLine);
        dot.classList.remove('bg-emerald-500', 'bg-amber-400', 'bg-rose-500', 'animate-pulse');
        if (!navigator.onLine || syncStatus === 'offline' || syncStatus === 'error') {
          dot.classList.add('bg-rose-500');
        } else if (syncStatus === 'syncing') {
          dot.classList.add('bg-amber-400', 'animate-pulse');
        } else {
          dot.classList.add('bg-emerald-500');
        }
      }
      if (btn) {
        const statusHint = !navigator.onLine || syncStatus === 'offline'
          ? 'Offline'
          : syncStatus === 'error'
            ? 'Gagal Sync'
            : syncStatus === 'syncing'
              ? 'Sedang Sync...'
              : 'Tersinkron';
        btn.title = sbUser ? `Akun (${statusHint}) · ${currentWorkspaceName}` : 'Akun & Keamanan';
      }
      const firstName = sbUser?.user_metadata?.full_name ? String(sbUser.user_metadata.full_name).split(' ')[0] : '';
      if (lbl) lbl.textContent = sbUser ? (firstName || 'Akun') : 'Masuk';
      const avWrap = document.getElementById('header-cloud-avatar');
      if (avWrap) {
        if (sbUser && typeof render3DAvatarSvg === 'function') {
          const avId = sbUser.user_metadata?.avatar_id || 'm-01';
          avWrap.innerHTML = render3DAvatarSvg(avId, 'w-5 h-5');
        } else {
          avWrap.innerHTML = '<i data-lucide="user-check" class="w-4 h-4 text-skybrand-500"></i>';
          if (window.lucide) lucide.createIcons();
        }
      }
      // Also update Sidebar Profile Card
      const sbName = document.getElementById('sidebar-profile-name');
      const sbRoleEl = document.getElementById('sidebar-profile-role');
      const sbAv = document.getElementById('sidebar-profile-avatar');
      if (sbName) sbName.textContent = sbUser ? (sbUser.user_metadata?.full_name || firstName || 'Akun') : 'Masuk Akun';
      if (sbRoleEl) sbRoleEl.textContent = sbUser ? `${currentWorkspaceName} · ${sbRole}` : 'Klik untuk masuk / daftar';
      if (sbAv) {
        const dotHtml = `<span id="sidebar-cloud-dot" class="${!sbUser && navigator.onLine ? 'hidden ' : ''}-bottom-0.5 -right-0.5 absolute w-2.5 h-2.5 rounded-full ${!navigator.onLine || syncStatus === 'offline' || syncStatus === 'error' ? 'bg-rose-500' : syncStatus === 'syncing' ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'} ring-2 ring-white dark:ring-navy-900"></span>`;
        if (sbUser && typeof render3DAvatarSvg === 'function') {
          sbAv.innerHTML = render3DAvatarSvg(sbUser.user_metadata?.avatar_id || 'm-01', 'w-8 h-8') + dotHtml;
        } else {
          sbAv.innerHTML = '<i data-lucide="user-check" class="w-5 h-5 text-skybrand-500"></i>' + dotHtml;
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    function validateFullName(name) {
      const clean = String(name || '').trim().replace(/\s+/g, ' ');
      if (clean.length < 3 || clean.length > 50) return { ok: false, msg: 'Nama lengkap harus 3–50 karakter.' };
      if (!/^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]+$/.test(clean)) return { ok: false, msg: 'Nama hanya boleh berisi huruf, spasi, titik, atau tanda hubung.' };
      if (/(.)\1{3,}/i.test(clean.replace(/\s/g, ''))) return { ok: false, msg: 'Nama tidak valid (terlalu banyak huruf berulang).' };
      if (/^(asdf|qwer|zxcv|test|testing|user|admin|anonim)$/i.test(clean)) return { ok: false, msg: 'Masukkan nama asli Anda.' };
      return { ok: true, value: clean };
    }

    function validateIndoPhone(raw) {
      const digits = String(raw || '').replace(/[^\d+]/g, '');
      let norm = '';
      if (/^08\d{8,12}$/.test(digits)) norm = '+62' + digits.slice(1);
      else if (/^628\d{8,12}$/.test(digits)) norm = '+' + digits;
      else if (/^\+628\d{8,12}$/.test(digits)) norm = digits;
      else return { ok: false, msg: 'Nomor HP harus format Indonesia aktif (contoh: 081234567890).' };
      if (/^(\d)\1+$/.test(norm.slice(4))) return { ok: false, msg: 'Nomor HP tidak valid.' };
      return { ok: true, value: norm };
    }

    function validateStrongPassword(pw) {
      const s = String(pw || '');
      if (s.length < 8) return { ok: false, msg: 'Password minimal 8 karakter.' };
      if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return { ok: false, msg: 'Password wajib mengandung kombinasi huruf dan angka.' };
      return { ok: true };
    }

    async function deriveAesKey(secret) {
      const enc = new TextEncoder();
      const mat = await crypto.subtle.importKey('raw', enc.encode(String(secret)), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: enc.encode('hikami-cashflow-aes-v1'), iterations: 50000, hash: 'SHA-256' },
        mat,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    }

    async function encryptCloudJson(obj, secret) {
      if (!window.crypto || !crypto.subtle || !secret) return obj;
      const key = await deriveAesKey(secret);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const pt = new TextEncoder().encode(JSON.stringify(obj));
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, pt);
      const toB64 = (buf) => {
        const u8 = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < u8.length; i += 8192) {
          bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
        }
        return btoa(bin);
      };
      return { _enc: 'AES-256-GCM', iv: toB64(iv), data: toB64(ct) };
    }

    async function decryptCloudJson(payload, secret) {
      if (!payload || typeof payload !== 'object') return null;
      if (!payload._enc) return payload;
      if (!window.crypto || !crypto.subtle || !secret) return null;
      const fromB64 = (s) => {
        const bin = atob(s);
        const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return u8;
      };
      const key = await deriveAesKey(secret);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(payload.iv) }, key, fromB64(payload.data));
      return JSON.parse(new TextDecoder().decode(pt));
    }

    function buildCloudPayload() {
      const copy = structuredClone(state);
      delete copy.pinCode;
      delete copy.pinHash;
      delete copy.pinSalt;
      delete copy.pinLength;
      delete copy.pinEnabled;
      delete copy.supabaseUrl;
      delete copy.supabaseKey;
      return copy;
    }

    function applyCloudPayload(cloudJson) {
      if (!cloudJson || typeof cloudJson !== 'object' || !Array.isArray(cloudJson.accounts)) return;
      const keepLocal = {
        pinEnabled: state.pinEnabled,
        pinHash: state.pinHash,
        pinSalt: state.pinSalt,
        pinLength: state.pinLength,
        theme: state.theme,
        privacyMode: state.privacyMode,
        supabaseUrl: state.supabaseUrl,
        supabaseKey: state.supabaseKey,
        workspaceId: state.workspaceId,
        cloudEmail: state.cloudEmail
      };
      state = { ...structuredClone(DEFAULT_STATE), ...cloudJson, ...keepLocal };
      saveState(true);
      render();
    }

    let lastCloudSyncText = 'Belum tersinkron';

    function getWorkspacePassphrase(wsId) {
      if (!wsId) return '';
      try {
        return sessionStorage.getItem('hc_ws_pass_' + wsId) || localStorage.getItem('hc_ws_pass_' + wsId) || '';
      } catch (e) {
        console.warn('[HikamiCashflow]', e);
        return '';
      }
    }

    function setWorkspacePassphrase(wsId, pass, remember = false) {
      if (!wsId) return;
      try {
        if (!pass) {
          sessionStorage.removeItem('hc_ws_pass_' + wsId);
          localStorage.removeItem('hc_ws_pass_' + wsId);
        } else {
          sessionStorage.setItem('hc_ws_pass_' + wsId, pass);
          if (remember) localStorage.setItem('hc_ws_pass_' + wsId, pass);
          else localStorage.removeItem('hc_ws_pass_' + wsId);
        }
      } catch (e) {
        console.warn('[HikamiCashflow]', e);
      }
    }

    function getWorkspaceSecret(wsId) {
      const pass = getWorkspacePassphrase(wsId);
      return pass ? `${wsId}:${pass}` : wsId;
    }

    function mergeById(localArr, remoteArr, deletedSet) {
      const map = new Map();
      (Array.isArray(remoteArr) ? remoteArr : []).forEach(item => {
        if (item && item.id && !deletedSet.has(item.id)) map.set(item.id, item);
      });
      (Array.isArray(localArr) ? localArr : []).forEach(item => {
        if (!item || !item.id || deletedSet.has(item.id)) return;
        const prev = map.get(item.id);
        if (!prev || (Number(item.updatedAt || 0) >= Number(prev.updatedAt || 0))) {
          map.set(item.id, item);
        }
      });
      return Array.from(map.values());
    }

    function mergeCloudState(localObj, remoteObj) {
      if (!remoteObj || typeof remoteObj !== 'object') return localObj;
      const mergedDeleted = Array.from(new Set([...(remoteObj.deletedIds || []), ...(localObj.deletedIds || [])])).slice(-200);
      const deletedSet = new Set(mergedDeleted);
      const mergedTx = mergeById(localObj.transactions, remoteObj.transactions, deletedSet)
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
      const mergedLogs = mergeById(localObj.activityLogs, remoteObj.activityLogs, new Set())
        .sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')))
        .slice(0, 60);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...remoteObj,
        ...localObj,
        accounts: mergeById(localObj.accounts, remoteObj.accounts, deletedSet),
        transactions: mergedTx,
        budgets: mergeById(localObj.budgets, remoteObj.budgets, deletedSet),
        bills: mergeById(localObj.bills, remoteObj.bills, deletedSet),
        assets: mergeById(localObj.assets, remoteObj.assets, deletedSet),
        investments: mergeById(localObj.investments, remoteObj.investments, deletedSet),
        debts: mergeById(localObj.debts, remoteObj.debts, deletedSet),
        businessEntries: mergeById(localObj.businessEntries, remoteObj.businessEntries, deletedSet),
        activityLogs: mergedLogs,
        deletedIds: mergedDeleted
      };
    }

    async function pushCloudNow(showErrToast = true) {
      if (!sbClient || !sbUser || !state.workspaceId || sbRole === 'Hanya Lihat') return false;
      if (!navigator.onLine) {
        setSyncStatus('offline', 'Offline — perubahan disimpan lokal');
        return false;
      }
      setSyncStatus('syncing', 'Menyimpan ke Cloud...');
      try {
        // Conflict-safe check: if remote updated_at is newer than lastRemoteUpdatedAt, merge first
        const { data: latestRow } = await sbClient
          .from('workspace_states')
          .select('state_json, updated_at, updated_by')
          .eq('workspace_id', state.workspaceId)
          .maybeSingle();
        if (latestRow?.updated_at && lastRemoteUpdatedAt && latestRow.updated_at !== lastRemoteUpdatedAt && latestRow.updated_by !== sbUser.id) {
          const remoteDec = await decryptCloudJson(latestRow.state_json, getWorkspaceSecret(state.workspaceId)).catch((e) => { console.warn('[HikamiCashflow]', e); return null; });
          if (remoteDec && Array.isArray(remoteDec.accounts)) {
            const merged = mergeCloudState(buildCloudPayload(), remoteDec);
            applyCloudPayload(merged);
          }
        }
        const nowIso = new Date().toISOString();
        const encrypted = await encryptCloudJson(buildCloudPayload(), getWorkspaceSecret(state.workspaceId));
        const { error } = await sbClient
          .from('workspace_states')
          .upsert(
            {
              workspace_id: state.workspaceId,
              state_json: encrypted,
              updated_by: sbUser.id,
              updated_at: nowIso
            },
            { onConflict: 'workspace_id' }
          );
        if (error) {
          console.error('Cloud push error:', error);
          setSyncStatus('error', 'Gagal sync: ' + error.message);
          if (showErrToast) showToast('Gagal simpan ke database: ' + error.message, 'error');
          return false;
        }
        lastRemoteUpdatedAt = nowIso;
        setSyncStatus('synced', 'Tersimpan di Cloud • ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
        return true;
      } catch (e) {
        console.error('Cloud push exception:', e);
        setSyncStatus('error', 'Gagal sync: ' + (e.message || 'Error'));
        if (showErrToast) showToast('Gagal enkripsi/simpan ke database: ' + (e.message || e), 'error');
        return false;
      }
    }

    function scheduleCloudPush() {
      if (!sbClient || !sbUser || !state.workspaceId || sbRole === 'Hanya Lihat') return;
      clearTimeout(sbPushTimer);
      sbPushTimer = setTimeout(() => { pushCloudNow(true); }, 300);
    }

    try {
      const _joinParam = new URLSearchParams(window.location.search).get('join');
      if (_joinParam) {
        sessionStorage.setItem('hc_pending_join', _joinParam.trim());
      }
    } catch (e) { console.warn('[HikamiCashflow]', e); }

    async function syncWorkspaceFromCloud() {
      if (!sbClient || !sbUser) return;
      try {
        const userKey = 'hikami_cashflow_u_' + sbUser.id;
        state = loadStateForKey(userKey);
        if (!localStorage.getItem(userKey)) {
          try {
            const oldRaw = localStorage.getItem(STORAGE_KEY);
            if (oldRaw) {
              const oldParsed = JSON.parse(oldRaw);
              if (!oldParsed.cloudEmail || oldParsed.cloudEmail.toLowerCase() === (sbUser.email || '').toLowerCase()) {
                state = { ...structuredClone(DEFAULT_STATE), ...oldParsed };
              }
              localStorage.removeItem(STORAGE_KEY);
            }
          } catch (e) { console.warn('[HikamiCashflow]', e); }
        }

        setSyncStatus('syncing', 'Menyinkronkan...');
        const prevWsId = state.workspaceId || '';
        try {
          const pendingJoin = sessionStorage.getItem('hc_pending_join');
          if (pendingJoin) {
            const { data: joinedId, error: joinErr } = await sbClient.rpc('join_workspace_by_id', { target_ws_id: pendingJoin });
            if (!joinErr && joinedId) {
              localStorage.setItem('hc_active_ws_' + sbUser.id, joinedId);
              showToast('Berhasil bergabung ke Kas Bersama!');
            }
            sessionStorage.removeItem('hc_pending_join');
            if (window.history && window.location.search.includes('join=')) {
              const cleanUrl = window.location.pathname + window.location.hash;
              window.history.replaceState({}, document.title, cleanUrl);
            }
          }
        } catch (e) { console.warn('[HikamiCashflow]', e); }
        const { data: defaultWsId, error: rpcErr } = await sbClient.rpc('ensure_my_workspace', { default_name: 'Kas Hikami Cashflow' });
        if (rpcErr || !defaultWsId) {
          setSyncStatus('error', 'Gagal memuat workspace');
          return;
        }

        // Load all active workspaces user belongs to (Multi-Workspace Switcher)
        const { data: allMems } = await sbClient
          .from('workspace_members')
          .select('workspace_id, access, status, workspaces(id, name, owner_id)')
          .eq('user_id', sbUser.id)
          .eq('status', 'active');
        myWorkspaces = Array.isArray(allMems)
          ? allMems.filter(r => r.workspaces).map(r => ({
              id: r.workspace_id,
              name: r.workspaces.name || 'Kas Bersama',
              access: r.access || 'Penuh',
              isOwner: r.workspaces.owner_id === sbUser.id
            }))
          : [];

        let preferredWs = '';
        try { preferredWs = localStorage.getItem('hc_active_ws_' + sbUser.id) || ''; } catch (e) { console.warn('[HikamiCashflow]', e); }
        const wsValid = myWorkspaces.find(w => w.id === preferredWs);
        const wsId = wsValid ? wsValid.id : defaultWsId;
        const activeWsMeta = myWorkspaces.find(w => w.id === wsId);
        currentWorkspaceName = activeWsMeta?.name || 'Kas Hikami Cashflow';

        // Security: If previous cached workspace is no longer accessible (member revoked), wipe its local cache
        if (prevWsId && prevWsId !== wsId && !myWorkspaces.some(w => w.id === prevWsId)) {
          const keepLocal = {
            theme: state.theme,
            privacyMode: state.privacyMode,
            pinEnabled: state.pinEnabled,
            pinHash: state.pinHash,
            pinSalt: state.pinSalt,
            pinLength: state.pinLength,
            supabaseUrl: state.supabaseUrl,
            supabaseKey: state.supabaseKey
          };
          state = { ...structuredClone(DEFAULT_STATE), ...keepLocal };
          saveState(true);
          showToast('Akses workspace sebelumnya dicabut — cache lokal dibersihkan', 'info');
        }

        state.workspaceId = wsId;
        state.cloudEmail = sbUser.email || '';
        try { localStorage.setItem('hc_active_ws_' + sbUser.id, wsId); } catch (e) { console.warn('[HikamiCashflow]', e); }

        const { data: memRows } = await sbClient
          .from('workspace_members')
          .select('id, name, email, access, status, user_id')
          .eq('workspace_id', wsId);
        if (Array.isArray(memRows)) {
          const me = memRows.find(m => m.user_id === sbUser.id);
          if (me) sbRole = me.access || 'Penuh';
          else sbRole = activeWsMeta?.access || 'Penuh';
          state.familyMembers = memRows.map(m => ({
            id: m.id,
            name: m.name,
            email: m.email,
            role: m.status === 'active' ? 'Aktif (Cloud)' : 'Menunggu Login',
            access: m.access
          }));
        }

        const { data: stRow, error: stErr } = await sbClient
          .from('workspace_states')
          .select('state_json, updated_at')
          .eq('workspace_id', wsId)
          .maybeSingle();

        if (stErr) {
          console.error('Cloud fetch error:', stErr);
          setSyncStatus('error', 'Gagal mengambil data cloud');
          showToast('Gagal mengambil data cloud: ' + stErr.message, 'error');
        }

        lastRemoteUpdatedAt = stRow?.updated_at || null;
        let decrypted = null;
        if (stRow?.state_json) {
          decrypted = await decryptCloudJson(stRow.state_json, getWorkspaceSecret(wsId)).catch((err) => {
            console.warn('Decrypt err (maybe passphrase needed):', err);
            return { _decryptFailed: true };
          });
        }
        if (decrypted && decrypted._decryptFailed) {
          setSyncStatus('error', 'Butuh Passphrase Workspace');
          promptWorkspacePassphraseModal(wsId);
        } else if (decrypted && Array.isArray(decrypted.accounts)) {
          applyCloudPayload(decrypted);
          setSyncStatus('synced', 'Tersinkron dari Cloud • ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
        } else {
          await pushCloudNow(true);
        }

        if (sbChannel) sbClient.removeChannel(sbChannel);
        sbChannel = sbClient
          .channel('ws-sync-' + wsId)
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'workspace_states', filter: `workspace_id=eq.${wsId}` }, async (payload) => {
            if (payload.new && payload.new.updated_by !== sbUser.id && payload.new.state_json) {
              lastRemoteUpdatedAt = payload.new.updated_at || lastRemoteUpdatedAt;
              const dec = await decryptCloudJson(payload.new.state_json, getWorkspaceSecret(wsId)).catch((e) => { console.warn('[HikamiCashflow]', e); return null; });
              if (dec) {
                const prevTopId = state.activityLogs?.[0]?.id;
                const nextTop = Array.isArray(dec.activityLogs) ? dec.activityLogs[0] : null;
                applyCloudPayload(dec);
                if (nextTop && nextTop.id !== prevTopId) {
                  unreadNotifs += 1;
                  updateNotifBadge();
                  const msg = `${nextTop.actor}: ${nextTop.summary}`;
                  showToast(`🔔 ${msg}`);
                  if ('Notification' in window && Notification.permission === 'granted') {
                    try { new Notification('Hikami Cashflow', { body: msg, icon: '/icon-192.png' }); } catch (e) { console.warn('[HikamiCashflow]', e); }
                  }
                } else {
                  showToast('Data diperbarui oleh anggota tim secara real-time');
                }
              }
            }
          })
          .subscribe();

        saveState(true);
        updateCloudBadge();
        render();
      } catch (e) { console.warn('[HikamiCashflow]', e); }
    }

    async function initSupabase() {
      if (!state.supabaseUrl) state.supabaseUrl = DEFAULT_STATE.supabaseUrl;
      if (!state.supabaseKey) state.supabaseKey = DEFAULT_STATE.supabaseKey;
      if (!window.supabase || !state.supabaseUrl || !state.supabaseKey) {
        sbClient = null;
        sbUser = null;
        updateCloudBadge();
        return;
      }
      try {
        sbClient = window.supabase.createClient(state.supabaseUrl, state.supabaseKey);
        sbClient.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            openModal(`
              <h3 class="text-base font-bold text-navy-900 dark:text-white mb-2">Buat Password Baru</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Masukkan password baru minimal 8 karakter (kombinasi huruf &amp; angka).</p>
              <form id="reset-pw-form" class="space-y-3 text-sm">
                <input name="newPassword" type="password" required minlength="8" placeholder="Password baru" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
                <p id="rp-err" class="text-xs text-rose-500 min-h-[16px]"></p>
                <div class="flex justify-end gap-2">
                  <button type="button" id="rp-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                  <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan Password</button>
                </div>
              </form>
            `);
            document.getElementById('rp-cancel').onclick = closeModal;
            document.getElementById('reset-pw-form').onsubmit = async (ev) => {
              ev.preventDefault();
              const npw = String(new FormData(ev.target).get('newPassword') || '');
              const chk = validateStrongPassword(npw);
              if (!chk.ok) { document.getElementById('rp-err').textContent = chk.msg; return; }
              const { error } = await sbClient.auth.updateUser({ password: npw });
              if (error) { document.getElementById('rp-err').textContent = error.message; return; }
              closeModal();
              document.getElementById('auth-overlay')?.classList.add('hidden');
              showToast('Password baru berhasil disimpan!');
              await syncWorkspaceFromCloud();
            };
          }
        });
        const { data } = await sbClient.auth.getUser();
        sbUser = data?.user || null;
        updateCloudBadge();
        if (sbUser) await syncWorkspaceFromCloud();
      } catch (e) {
        sbClient = null;
        sbUser = null;
        updateCloudBadge();
      }
    }

    function showAuthOverlay(mode = 'login') {
      const ov = document.getElementById('auth-overlay');
      if (!ov) return;
      window._authMode = mode;
      const isReg = mode === 'register';
      document.getElementById('auth-register-fields')?.classList.toggle('hidden', !isReg);
      document.getElementById('auth-forgot-btn')?.classList.toggle('hidden', isReg);
      document.getElementById('auth-main-submit').textContent = isReg ? 'Daftar Akun Aman' : 'Masuk ke Akun';
      document.getElementById('auth-tab-login').className = `py-2 rounded-xl text-xs font-bold transition ${!isReg ? 'bg-skybrand-500 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`;
      document.getElementById('auth-tab-register').className = `py-2 rounded-xl text-xs font-bold transition ${isReg ? 'bg-skybrand-500 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`;
      document.getElementById('auth-main-err').textContent = '';
      ov.classList.remove('hidden');
    }

    async function switchWorkspace(wsId) {
      if (!sbUser || !wsId) return;
      try { localStorage.setItem('hc_active_ws_' + sbUser.id, wsId); } catch (e) { console.warn('[HikamiCashflow]', e); }
      lastRemoteUpdatedAt = null;
      await syncWorkspaceFromCloud();
      showToast('Beralih ke workspace: ' + currentWorkspaceName);
      render();
    }

    async function createWorkspace(name) {
      if (!sbClient || !sbUser) {
        showToast('Silakan masuk akun Cloud terlebih dahulu untuk membuat workspace.', 'error');
        if (typeof openAuthModal === 'function') openAuthModal();
        return;
      }
      const cleanName = String(name || '').trim();
      if (!cleanName) return showToast('Nama workspace tidak boleh kosong', 'error');
      try {
        showToast('Membuat workspace "' + cleanName + '"...');
        let newWsId = null;
        // Coba RPC create_workspace terlebih dahulu (aman & atomik)
        const { data: rpcWsId, error: rpcErr } = await sbClient.rpc('create_workspace', { ws_name: cleanName });
        if (!rpcErr && rpcWsId) {
          newWsId = rpcWsId;
        } else {
          const { data: wsRow, error: wsErr } = await sbClient
            .from('workspaces')
            .insert({ name: cleanName, owner_id: sbUser.id })
            .select('id, name')
            .single();
          if (wsErr || !wsRow) {
            return showToast('Gagal membuat workspace: ' + (wsErr?.message || rpcErr?.message || 'Periksa izin akun atau koneksi.'), 'error');
          }
          newWsId = wsRow.id;
          const userEmail = String(sbUser.email || '').toLowerCase();
          const userName = sbUser.user_metadata?.full_name || userEmail.split('@')[0] || 'Pemilik';
          const { error: memErr } = await sbClient.from('workspace_members').insert({
            workspace_id: newWsId,
            user_id: sbUser.id,
            email: userEmail,
            name: userName,
            access: 'Penuh',
            status: 'active'
          });
          if (memErr) {
            return showToast('Gagal menambahkan anggota workspace: ' + memErr.message, 'error');
          }
          const { error: stErr } = await sbClient.from('workspace_states').insert({
            workspace_id: newWsId,
            state_json: {},
            updated_by: sbUser.id
          });
          if (stErr) {
            return showToast('Gagal inisialisasi data workspace: ' + stErr.message, 'error');
          }
        }
        // Reset local financial arrays for fresh workspace
        const keepLocal = {
          theme: state.theme, lang: state.lang, privacyMode: state.privacyMode,
          pinEnabled: state.pinEnabled, pinHash: state.pinHash, pinSalt: state.pinSalt, pinLength: state.pinLength,
          supabaseUrl: state.supabaseUrl, supabaseKey: state.supabaseKey
        };
        state = { ...structuredClone(DEFAULT_STATE), ...keepLocal, workspaceId: newWsId, cloudEmail: sbUser.email || '' };
        saveState(true);
        await switchWorkspace(newWsId);
        showToast('Workspace "' + cleanName + '" berhasil dibuat!');
      } catch (err) {
        showToast('Gagal membuat workspace: ' + (err?.message || 'Terjadi kesalahan jaringan'), 'error');
      }
    }

    function promptWorkspacePassphraseModal(wsId) {
      openModal(`
        <h3 class="text-base font-bold text-navy-900 dark:text-white mb-1">Masukkan Passphrase Workspace</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Data workspace ini dienkripsi dengan passphrase tambahan. Masukkan passphrase untuk membuka data.</p>
        <form id="ws-pass-unlock-form" class="space-y-3 text-sm">
          <input name="pass" type="password" required placeholder="Passphrase Workspace" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
          <label class="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" name="remember" class="rounded" /> Ingat di perangkat ini
          </label>
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" id="wpu-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Buka Data</button>
          </div>
        </form>
      `);
      document.getElementById('wpu-cancel').onclick = closeModal;
      document.getElementById('ws-pass-unlock-form').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const pass = String(fd.get('pass') || '');
        const remember = Boolean(fd.get('remember'));
        setWorkspacePassphrase(wsId, pass, remember);
        closeModal();
        await syncWorkspaceFromCloud();
      };
    }

    function openAvatar3DPickerModal(selectedId, onSelect) {
      let filterGender = 'all';
      let searchJob = '';
      const renderGrid = () => {
        const list = (typeof AVATARS_3D !== 'undefined' ? AVATARS_3D : []).filter(a => {
          if (filterGender !== 'all' && a.gender !== filterGender) return false;
          if (searchJob && !a.job.toLowerCase().includes(searchJob.toLowerCase())) return false;
          return true;
        });
        let pop = document.getElementById('hc-avatar-picker-pop');
        if (!pop) {
          pop = document.createElement('div');
          pop.id = 'hc-avatar-picker-pop';
          pop.className = 'fixed inset-0 z-[75] bg-navy-950/65 backdrop-blur-md flex items-center justify-center p-4';
          document.body.appendChild(pop);
        }
        pop.innerHTML = `
          <div class="glass-surface bg-white/90 dark:bg-navy-900/90 border border-white/70 dark:border-white/15 rounded-3xl shadow-2xl max-w-lg w-full p-5 space-y-3 text-navy-900 dark:text-white max-h-[85vh] flex flex-col">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold">Pilih Avatar 3D (100 Karakter)</h3>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">50 Karakter Pria &amp; 50 Karakter Wanita dengan beragam profesi</p>
              </div>
              <button type="button" id="avp-close" class="p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10"><i data-lucide="x" class="w-5 h-5"></i></button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-navy-800 border border-slate-200/60 dark:border-white/10 text-[11px] font-bold">
                <button type="button" data-av-g="all" class="px-2.5 py-1 rounded-lg ${filterGender === 'all' ? 'bg-skybrand-500 text-white' : 'text-slate-600 dark:text-slate-300'}">Semua (100)</button>
                <button type="button" data-av-g="male" class="px-2.5 py-1 rounded-lg ${filterGender === 'male' ? 'bg-skybrand-500 text-white' : 'text-slate-600 dark:text-slate-300'}">Pria (50)</button>
                <button type="button" data-av-g="female" class="px-2.5 py-1 rounded-lg ${filterGender === 'female' ? 'bg-skybrand-500 text-white' : 'text-slate-600 dark:text-slate-300'}">Wanita (50)</button>
              </div>
              <input id="avp-search" type="text" value="${escapeHtml(searchJob)}" placeholder="Cari profesi (misal: Dokter, Pilot...)" class="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-navy-800/80 text-xs" />
            </div>
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-2.5 overflow-y-auto pr-1 py-1 flex-1">
              ${list.map(a => `
                <button type="button" data-pick-av="${a.id}" class="glass-pill-3d p-2 rounded-2xl flex flex-col items-center text-center gap-1.5 transition ${a.id === selectedId ? 'ring-2 ring-skybrand-500 bg-skybrand-500/15' : ''}">
                  ${render3DAvatarSvg(a, 'w-14 h-14')}
                  <span class="text-[10px] font-semibold leading-tight line-clamp-2">${escapeHtml(a.job)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
        if (window.lucide) lucide.createIcons();
        pop.onclick = (e) => { if (e.target === pop) pop.remove(); };
        pop.querySelector('#avp-close').onclick = () => pop.remove();
        pop.querySelectorAll('[data-av-g]').forEach(b => {
          b.onclick = () => { filterGender = b.dataset.avG; renderGrid(); };
        });
        const sInp = pop.querySelector('#avp-search');
        sInp.oninput = (e) => {
          searchJob = e.target.value;
          renderGrid();
          const newInp = document.getElementById('avp-search');
          if (newInp) { newInp.focus(); newInp.setSelectionRange(newInp.value.length, newInp.value.length); }
        };
        pop.querySelectorAll('[data-pick-av]').forEach(b => {
          b.onclick = () => {
            const chosen = getAvatarById(b.dataset.pickAv);
            pop.remove();
            onSelect(chosen);
          };
        });
      };
      renderGrid();
    }

    function openCloudAuthModal(editMode = false) {
      const isEdit = editMode === true;
      if (!sbUser) {
        showAuthOverlay('login');
        return;
      }
      const fullName = sbUser.user_metadata?.full_name || '-';
      const phone = sbUser.user_metadata?.phone || '-';
      let draftAvatarId = sbUser.user_metadata?.avatar_id || 'm-01';
      const draftAv = typeof getAvatarById === 'function' ? getAvatarById(draftAvatarId) : null;
      const jobTitle = sbUser.user_metadata?.job_title || (draftAv ? draftAv.job : 'Pengguna Hikami');

      openModal(`
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-bold text-navy-900 dark:text-white">${isEdit ? 'Edit Profil' : 'Profil &amp; Keamanan Akun'}</h3>
          <button type="button" id="cl-close-x" aria-label="Tutup" class="glass-btn-3d w-8 h-8 rounded-full bg-skybrand-400 text-white flex items-center justify-center shadow-md shrink-0"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>

        <div class="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-skybrand-500/15 via-indigo-500/10 to-cyan-500/15 border border-skybrand-300/40 dark:border-white/15 mb-3">
          <div id="cl-avatar-preview" class="shrink-0">
            ${typeof render3DAvatarSvg === 'function' ? render3DAvatarSvg(draftAvatarId, 'w-16 h-16') : ''}
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold text-navy-900 dark:text-white truncate">${escapeHtml(fullName)}</p>
            <p class="text-xs font-semibold text-skybrand-600 dark:text-skybrand-300 truncate">${escapeHtml(jobTitle)}</p>
            <p class="text-[11px] text-slate-700 dark:text-slate-300 truncate">${escapeHtml(sbUser.email)}</p>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              <span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">AES-256-GCM</span>
              <span class="px-2 py-0.5 rounded-full bg-skybrand-500/15 text-skybrand-700 dark:text-skybrand-300 text-[10px] font-bold">${escapeHtml(currentWorkspaceName)} · ${escapeHtml(sbRole)}</span>
            </div>
          </div>
        </div>

        ${isEdit ? `
          <form id="cl-profile-form" class="space-y-2.5 text-xs mb-3">
            <button type="button" id="cl-pick-avatar-btn" class="glass-pill-3d w-full py-2 px-3 rounded-xl text-xs font-bold text-navy-900 dark:text-white flex items-center justify-center gap-2">
              <i data-lucide="sparkles" class="w-4 h-4 text-skybrand-500"></i>
              <span>Pilih Avatar 3D (100 Karakter Pria &amp; Wanita)</span>
            </button>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label class="text-[11px] text-slate-500 dark:text-slate-400">Nama Tampilan</label>
                <input name="fullName" type="text" value="${escapeHtml(fullName)}" required class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-navy-800/80 font-semibold" />
              </div>
              <div>
                <label class="text-[11px] text-slate-500 dark:text-slate-400">Pekerjaan / Profesi</label>
                <input id="cl-job-input" name="jobTitle" type="text" value="${escapeHtml(jobTitle)}" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-navy-800/80" />
              </div>
            </div>
            <div>
              <label class="text-[11px] text-slate-500 dark:text-slate-400">No. WhatsApp</label>
              <input name="phone" type="text" value="${escapeHtml(phone === '-' ? '' : phone)}" placeholder="0812..." class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-navy-800/80" />
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" id="cl-cancel-edit" class="glass-pill-3d px-4 py-2 rounded-xl text-xs font-semibold">Batal</button>
              <button type="submit" class="glass-btn-3d px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-bold">Simpan Profil</button>
            </div>
          </form>
        ` : `
          <div class="p-3 rounded-2xl bg-white/50 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 text-xs space-y-1.5 mb-4">
            <div class="flex justify-between"><span class="text-slate-500 dark:text-slate-400">Profesi</span><strong class="text-navy-900 dark:text-white">${escapeHtml(jobTitle)}</strong></div>
            <div class="flex justify-between"><span class="text-slate-500 dark:text-slate-400">No. WhatsApp</span><strong class="text-navy-900 dark:text-white">${escapeHtml(phone)}</strong></div>
          </div>
          <div class="flex flex-wrap justify-between gap-2">
            <button type="button" id="cl-edit-btn" class="glass-btn-3d px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-bold inline-flex items-center gap-1.5">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i><span>Edit Profil</span>
            </button>
            <div class="flex gap-2">
              <button type="button" id="cl-logout" class="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold shadow-sm">Keluar</button>
            </div>
          </div>
        `}
      `);
      document.getElementById('cl-close-x').onclick = closeModal;
      if (document.getElementById('cl-edit-btn')) {
        document.getElementById('cl-edit-btn').onclick = () => openCloudAuthModal(true);
      }
      if (document.getElementById('cl-cancel-edit')) {
        document.getElementById('cl-cancel-edit').onclick = () => openCloudAuthModal(false);
      }
      if (document.getElementById('cl-pick-avatar-btn')) {
        document.getElementById('cl-pick-avatar-btn').onclick = () => {
          openAvatar3DPickerModal(draftAvatarId, (chosen) => {
            draftAvatarId = chosen.id;
            const prevEl = document.getElementById('cl-avatar-preview');
            if (prevEl) prevEl.innerHTML = render3DAvatarSvg(chosen, 'w-16 h-16');
            const jobInp = document.getElementById('cl-job-input');
            if (jobInp) jobInp.value = chosen.job;
          });
        };
      }
      if (document.getElementById('cl-profile-form')) {
        document.getElementById('cl-profile-form').onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const newName = String(fd.get('fullName') || '').trim();
          const newPhone = String(fd.get('phone') || '').trim();
          const newJob = String(fd.get('jobTitle') || '').trim();
          if (newName.length < 3) return showToast('Nama minimal 3 karakter', 'error');
          const { data, error } = await sbClient.auth.updateUser({
            data: { full_name: newName, phone: newPhone || '-', avatar_id: draftAvatarId, job_title: newJob || 'Pengguna Hikami' }
          });
          if (error) return showToast('Gagal update profil: ' + error.message, 'error');
          if (data?.user) sbUser = data.user;
          updateCloudBadge();
          showToast('Profil & Avatar 3D berhasil disimpan!');
          openCloudAuthModal(false);
          render();
        };
      }
      if (document.getElementById('cl-sync-now')) {
        document.getElementById('cl-sync-now').onclick = async () => { await syncWorkspaceFromCloud(); closeModal(); showToast('Data tersinkronisasi'); };
      }
      if (document.getElementById('cl-logout')) {
        document.getElementById('cl-logout').onclick = async () => {
          if (sbChannel && sbClient) { try { sbClient.removeChannel(sbChannel); } catch (e) { console.warn('[HikamiCashflow]', e); } sbChannel = null; }
          if (sbClient) await sbClient.auth.signOut();
          sbUser = null;
          try {
            sessionStorage.removeItem('hc_guest');
            localStorage.removeItem(STORAGE_KEY);
          } catch (e) { console.warn('[HikamiCashflow]', e); }
          resetInMemoryState();
          updateCloudBadge();
          closeModal();
          showToast('Berhasil keluar — data perangkat dikunci');
          render();
          showAuthOverlay('login');
        };
      }
    }

    const APP_VERSION = '1.0.41';
    const APP_BUILD = 41;
    const VERSION_URL = 'https://hikami-cashflow.vercel.app/version.json';

    function openAppUpdateModal(remote) {
      const isAndroid = Boolean(window.HikamiAndroid || window.location.protocol === 'file:' || /Android/i.test(navigator.userAgent));
      const dlUrl = remote.apkUrl || 'https://dev.hikami.my.id/downloads/HikamiCashflow-v1.0.0.apk';
      openModal(`
        <div class="space-y-3 text-sm">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="p-2 rounded-xl bg-gradient-to-br from-skybrand-400 to-indigo-500 text-white shadow"><i data-lucide="download-cloud" class="w-5 h-5"></i></span>
              <div>
                <h3 class="text-base font-bold text-navy-900 dark:text-white">Pembaruan Tersedia (v${escapeHtml(remote.version || '')})</h3>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Versi terpasang: v${APP_VERSION} (Build ${APP_BUILD})</p>
              </div>
            </div>
            <button type="button" id="upd-close-x" aria-label="Tutup" class="glass-btn-3d w-8 h-8 rounded-full bg-skybrand-400 text-white flex items-center justify-center shadow-md shrink-0"><i data-lucide="x" class="w-4 h-4"></i></button>
          </div>
          <div class="p-3 rounded-2xl bg-skybrand-50/80 dark:bg-sky-950/40 border border-skybrand-200/70 dark:border-sky-800/50 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <strong>Apa yang baru:</strong><br/>${escapeHtml(remote.notes || 'Peningkatan performa, fitur baru & perbaikan bug.')}
          </div>
          <div class="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" id="upd-later-btn" class="glass-pill-3d px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200">Nanti Saja</button>
            <button type="button" id="upd-now-btn" class="glass-btn-3d px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-bold inline-flex items-center gap-1.5">
              <i data-lucide="download" class="w-4 h-4"></i><span>${isAndroid ? 'Download Update APK' : 'Perbarui Sekarang'}</span>
            </button>
          </div>
        </div>
      `);
      document.getElementById('upd-close-x').onclick = closeModal;
      document.getElementById('upd-later-btn').onclick = () => {
        try { localStorage.setItem('hc_dismissed_update_build', String(remote.build || '')); } catch (e) { console.warn('[HikamiCashflow]', e); }
        closeModal();
      };
      document.getElementById('upd-now-btn').onclick = async () => {
        closeModal();
        if (isAndroid) {
          window.open(dlUrl, '_blank', 'noopener,noreferrer');
          showToast('Mengunduh APK versi terbaru...');
        } else {
          try {
            if ('caches' in window) {
              const keys = await caches.keys();
              await Promise.all(keys.map(k => caches.delete(k)));
            }
          } catch (e) { console.warn('[HikamiCashflow]', e); }
          window.location.reload();
        }
      };
    }

    async function checkAppUpdate(manual = false) {
      if (!navigator.onLine) {
        if (manual) showToast('Tidak ada koneksi internet untuk cek pembaruan', 'error');
        return;
      }
      try {
        const res = await fetch(VERSION_URL + '?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const remote = await res.json();
        const remoteBuild = Number(remote?.build || 0);
        if (remoteBuild > APP_BUILD) {
          let dismissed = '';
          try { dismissed = localStorage.getItem('hc_dismissed_update_build') || ''; } catch (e) { console.warn('[HikamiCashflow]', e); }
          if (manual || dismissed !== String(remoteBuild)) {
            openAppUpdateModal(remote);
          }
        } else if (manual) {
          showToast(`Aplikasi sudah versi terbaru (v${APP_VERSION})!`);
        }
      } catch (e) {
        console.warn('[HikamiCashflow] checkAppUpdate:', e);
        if (manual) showToast('Gagal memeriksa pembaruan. Coba lagi nanti.', 'error');
      }
    }

    // ==================== UTILITIES ====================
    function formatRp(amount) {
      if (state.privacyMode) return 'Rp •••••••';
      const n = Number(amount) || 0;
      const prefix = n < 0 ? '-Rp' : 'Rp';
      return prefix + Math.abs(Math.round(n)).toLocaleString('id-ID');
    }

    function formatRpShort(amount) {
      if (state.privacyMode) return 'Rp •••';
      const n = Number(amount) || 0;
      const prefix = n < 0 ? '-Rp' : 'Rp';
      const abs = Math.abs(n);
      if (abs >= 1_000_000_000) return prefix + (abs / 1_000_000_000).toFixed(1).replace('.', ',') + 'M';
      if (abs >= 1_000_000) return prefix + (abs / 1_000_000).toFixed(1).replace('.', ',') + 'jt';
      if (abs >= 1_000) return prefix + Math.round(abs / 1_000) + 'rb';
      return formatRp(n);
    }

    function toIDR(amount, currency = 'IDR') {
      const rate = (state.fxRates && state.fxRates[currency]) ? Number(state.fxRates[currency]) : 1;
      return (Number(amount) || 0) * rate;
    }

    function formatCurrency(amount, currency = 'IDR') {
      if (state.privacyMode) return currency + ' ••••';
      const n = Number(amount) || 0;
      if (currency === 'USD') return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
      if (currency === 'SGD') return 'S$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
      return formatRp(n);
    }

    function downloadICS(title, dateStr, description = '') {
      const dt = dateStr.replace(/-/g, '');
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Hikami Cashflow//ID',
        'BEGIN:VEVENT',
        `UID:hikami-${Date.now()}@cashflow`,
        `DTSTART;VALUE=DATE:${dt}`,
        `SUMMARY:${title} — Hikami Cashflow`,
        `DESCRIPTION:${description}`,
        'BEGIN:VALARM',
        'TRIGGER:-P1D',
        'ACTION:DISPLAY',
        'DESCRIPTION:Pengingat H-1 Hikami Cashflow',
        'END:VALARM',
        'END:VEVENT',
        'END:VCALENDAR'
      ].join('\r\n');
      saveDownload(`Pengingat_${title.replace(/[^a-zA-Z0-9]/g, '_')}.ics`, 'text/calendar;charset=utf-8', ics);
      showToast('File kalender (.ICS) berhasil diunduh!');
    }

    function saveDownload(filename, mimeType, textContent) {
      if (window.HikamiAndroid && typeof window.HikamiAndroid.saveFile === 'function') {
        window.HikamiAndroid.saveFile(filename, mimeType, textContent);
        return;
      }
      const blob = new Blob([textContent], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function todayISO() {
      return new Date().toISOString().slice(0, 10);
    }

    function daysUntil(dateStr) {
      const target = new Date(dateStr + 'T00:00:00');
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      return Math.round((target - now) / (1000 * 60 * 60 * 24));
    }

    function badgeH(days) {
      if (days < 0) return `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">Terlewat ${Math.abs(days)}h</span>`;
      if (days === 0) return `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">Hari Ini</span>`;
      if (days <= 7) return `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-skybrand-100 text-skybrand-700 dark:bg-skybrand-500/20 dark:text-skybrand-300">H-${days}</span>`;
      return `<span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300">H-${days}</span>`;
    }

    function showToast(msg, type = 'success') {
      const container = document.getElementById('toast-container');
      const el = document.createElement('div');
      const colors = type === 'error'
        ? 'bg-rose-600 text-white'
        : type === 'info'
          ? 'bg-navy-800 text-white border border-skybrand-400/40'
          : 'bg-navy-900 dark:bg-skybrand-600 text-white';
      el.className = `pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2 transition-all duration-300 ${colors}`;
      el.innerHTML = `<span>${escapeHtml(msg)}</span>`;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 300);
      }, 3200);
    }

    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
