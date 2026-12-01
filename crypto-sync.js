'use strict';

// ==================== STORAGE & DEFAULT DATA ====================
    const STORAGE_KEY = 'hikami_cashflow_v2';

    const DEFAULT_STATE = {
      theme: 'light',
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
      if (!sbClient || !sbUser) return;
      const cleanName = String(name || '').trim();
      if (!cleanName) return showToast('Nama workspace tidak boleh kosong', 'error');
      const { data: wsRow, error: wsErr } = await sbClient
        .from('workspaces')
        .insert({ name: cleanName, owner_id: sbUser.id })
        .select('id, name')
        .single();
      if (wsErr || !wsRow) {
        return showToast('Gagal membuat workspace: ' + (wsErr?.message || 'Error'), 'error');
      }
      const userEmail = String(sbUser.email || '').toLowerCase();
      const userName = sbUser.user_metadata?.full_name || userEmail.split('@')[0] || 'Pemilik';
      await sbClient.from('workspace_members').insert({
        workspace_id: wsRow.id,
        user_id: sbUser.id,
        email: userEmail,
        name: userName,
        access: 'Penuh',
        status: 'active'
      });
      await sbClient.from('workspace_states').insert({
        workspace_id: wsRow.id,
        state_json: {},
        updated_by: sbUser.id
      });
      // Reset local financial arrays for fresh workspace
      const keepLocal = {
        theme: state.theme, privacyMode: state.privacyMode,
        pinEnabled: state.pinEnabled, pinHash: state.pinHash, pinSalt: state.pinSalt, pinLength: state.pinLength,
        supabaseUrl: state.supabaseUrl, supabaseKey: state.supabaseKey
      };
      state = { ...structuredClone(DEFAULT_STATE), ...keepLocal, workspaceId: wsRow.id, cloudEmail: sbUser.email || '' };
      saveState(true);
      await switchWorkspace(wsRow.id);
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

    function openCloudAuthModal() {
      if (!sbUser) {
        showAuthOverlay('login');
        return;
      }
      const fullName = sbUser.user_metadata?.full_name || '-';
      const phone = sbUser.user_metadata?.phone || '-';
      openModal(`
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-bold text-navy-900 dark:text-white">Akun &amp; Keamanan</h3>
          <button type="button" id="cl-close-x" class="text-slate-400 hover:text-navy-900 dark:hover:text-white text-lg leading-none">&times;</button>
        </div>
        <div class="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200 dark:border-emerald-700/50 text-xs space-y-1 mb-4">
          <p class="font-bold text-emerald-700 dark:text-emerald-300">Akun Aktif &amp; Data Terenkripsi (AES-256-GCM)</p>
          <p class="text-slate-600 dark:text-slate-300">Nama: <strong>${escapeHtml(fullName)}</strong></p>
          <p class="text-slate-600 dark:text-slate-300">No. HP: <strong>${escapeHtml(phone)}</strong></p>
          <p class="text-slate-600 dark:text-slate-300">Email: <strong>${escapeHtml(sbUser.email)}</strong></p>
          <p class="text-slate-600 dark:text-slate-300">Hak Akses Kas Bersama: <strong>${escapeHtml(sbRole)}</strong></p>
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" id="cl-sync-now" class="px-4 py-2 rounded-xl border border-skybrand-500 text-skybrand-600 dark:text-skybrand-400 text-xs font-semibold">Sinkronkan</button>
          <button type="button" id="cl-logout" class="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold">Keluar</button>
        </div>
      `);
      document.getElementById('cl-close-x').onclick = closeModal;
      document.getElementById('cl-sync-now').onclick = async () => { await syncWorkspaceFromCloud(); closeModal(); showToast('Data tersinkronisasi'); };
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
      if (Math.abs(n) >= 1_000_000_000) return 'Rp' + (n / 1_000_000_000).toFixed(1).replace('.', ',') + 'M';
      if (Math.abs(n) >= 1_000_000) return 'Rp' + (n / 1_000_000).toFixed(1).replace('.', ',') + 'jt';
      if (Math.abs(n) >= 1_000) return 'Rp' + Math.round(n / 1_000) + 'rb';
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
