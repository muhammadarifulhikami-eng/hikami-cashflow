'use strict';

// ==================== RENDER VIEWS ====================
    function destroyCharts() {
      Object.values(charts).forEach(c => { try { c.destroy(); } catch (e) { console.warn('[HikamiCashflow]', e); } });
      charts = {};
    }

    function render() {
      destroyCharts();
      renderNav();
      const root = document.getElementById('app-content');
      if ((state.pinEnabled && !isUnlocked) || (!sbUser && !isGuestMode())) {
        if (root) root.innerHTML = '';
        return;
      }
      const tab = state.activeTab;

      if (tab === 'dashboard') root.innerHTML = renderDashboard();
      else if (tab === 'transactions') root.innerHTML = renderTransactions();
      else if (tab === 'accounts') root.innerHTML = renderAccounts();
      else if (tab === 'bills') root.innerHTML = renderBills();
      else if (tab === 'assets') root.innerHTML = renderAssets();
      else if (tab === 'investments') root.innerHTML = renderInvestments();
      else if (tab === 'debts') root.innerHTML = renderDebts();
      else if (tab === 'reports') root.innerHTML = renderReports();
      else if (tab === 'business') root.innerHTML = renderBusiness();
      else if (tab === 'settings') root.innerHTML = renderSettings();
      if (isReadOnly()) {
        root.insertAdjacentHTML('afterbegin', `<div class="mb-4 px-4 py-3 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-2">
          <div class="flex items-center gap-2"><i data-lucide="eye" class="w-4 h-4 shrink-0 text-amber-500"></i><span><strong>Mode Hanya Lihat:</strong> Akses Anda di workspace <em>${escapeHtml(currentWorkspaceName)}</em> bersifat baca-saja.</span></div>
        </div>`);
      }

      bindViewEvents();
      enhanceGlassSelects(root);
      enhanceGlassDateInputs(root);
      if (typeof enhanceThousandInputs === 'function') enhanceThousandInputs(root);
      if (typeof translateDOM === 'function' && state.lang === 'en') translateDOM(document.body);
      if (window.lucide) lucide.createIcons();
      initChartsForTab(tab);
    }

    function renderSmartInputCard(badgeText, ex1, ex2, placeholder) {
      if (isReadOnly()) return '';
      return `
        <section class="glass-surface rounded-2xl p-4 md:p-5 bg-gradient-to-br from-skybrand-50/90 via-white/80 to-indigo-50/80 dark:from-navy-900/90 dark:via-navy-800/85 dark:to-skybrand-900/50 border border-skybrand-200/70 dark:border-white/15 shadow-lg">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-2.5 mb-3">
            <div class="flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-skybrand-500 to-indigo-500 text-white text-[11px] font-bold tracking-wide shadow-sm shrink-0">
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                <span>${escapeHtml(badgeText || 'AI Smart Input')}</span>
              </span>
              <p class="text-xs text-slate-600 dark:text-skybrand-100/90">Contoh: <button type="button" class="smart-example font-medium text-skybrand-700 dark:text-skybrand-300 underline decoration-skybrand-400/60 hover:opacity-80" data-ex="${escapeHtml(ex1)}">"${escapeHtml(ex1)}"</button> · <button type="button" class="smart-example font-medium text-skybrand-700 dark:text-skybrand-300 underline decoration-skybrand-400/60 hover:opacity-80" data-ex="${escapeHtml(ex2)}">"${escapeHtml(ex2)}"</button></p>
            </div>
            <button type="button" id="open-receipt-scan" class="glass-pill-3d self-start md:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-navy-900 dark:text-white shrink-0">
              <i data-lucide="scan-line" class="w-4 h-4 text-skybrand-500"></i>
              <span>Scan Struk</span>
            </button>
          </div>
          <div class="flex flex-col sm:flex-row gap-2">
            <input id="dash-smart-input" type="text" placeholder="${escapeHtml(placeholder || 'Ketik transaksi... (misal: Makan siang 45rb pakai GoPay)')}" class="flex-1 px-4 py-2.5 rounded-xl bg-white/90 dark:bg-navy-950/60 border border-slate-200/80 dark:border-white/15 text-navy-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-skybrand-400" />
            <button type="button" id="dash-smart-submit" class="glass-btn-3d px-5 py-2.5 rounded-xl bg-skybrand-500 text-white font-bold text-sm transition shrink-0">Catat Otomatis</button>
          </div>
          <div id="dash-smart-preview" class="hidden mt-2.5 text-xs bg-skybrand-500/10 dark:bg-white/10 rounded-xl px-3 py-2 text-navy-900 dark:text-skybrand-100"></div>
        </section>
      `;
    }

    // -------------------- 1. DASHBOARD --------------------
    function renderDashboard() {
      const m = computeMetrics();
      const agendas = [
        ...state.bills.map(b => ({ kind: 'Tagihan', title: b.name, dueDate: b.dueDate, amount: b.amount, days: daysUntil(b.dueDate), tab: 'bills' })),
        ...state.assets.filter(a => a.type !== 'Sinking Fund').map(a => ({ kind: a.type, title: `${a.name} (${a.assetName})`, dueDate: a.dueDate, amount: a.estimatedCost, days: daysUntil(a.dueDate), tab: 'assets' })),
        ...state.debts.map(d => ({ kind: d.kind, title: d.name, dueDate: d.dueDate, amount: d.installmentAmount, days: daysUntil(d.dueDate), tab: 'debts' }))
      ].sort((a, b) => a.days - b.days).slice(0, 5);

      return `
        <!-- AI Smart Input Banner -->
        ${renderSmartInputCard('AI Smart Input', 'Kopi kenangan 28rb pakai GoPay', 'Beli reksadana bibit 500rb dari BCA', 'Ketik transaksi... (misal: Makan siang 45rb pakai GoPay)')}

        ${(state.transactions.length === 0 && state.debts.length === 0) ? `
          <div class="bg-skybrand-50 dark:bg-skybrand-900/20 border border-skybrand-200 dark:border-skybrand-700/60 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="text-sm font-bold text-navy-900 dark:text-white">Mulai Mengelola Keuangan Anda</p>
              <p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">1) Atur saldo awal di <strong>Multi-Akun</strong>, 2) Catat transaksi atau kredit di <strong>AI Smart Input</strong> di atas, 3) Aktifkan <strong>PIN 6-digit</strong> di Pengaturan.</p>
            </div>
            <button type="button" id="dash-open-guide" class="px-3.5 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold shrink-0">Buka Panduan Lengkap</button>
          </div>
        ` : ''}

        <!-- KPI Cards -->
        <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
              <span>Total Kekayaan Bersih</span>
              <span class="p-1.5 rounded-lg bg-skybrand-50 dark:bg-skybrand-500/15 text-skybrand-600 dark:text-skybrand-400"><i data-lucide="landmark" class="w-4 h-4"></i></span>
            </div>
            <p class="text-2xl font-extrabold text-navy-900 dark:text-white mt-2 tabular-nums">${formatRp(m.netWorth)}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Kas + Investasi + Piutang − Hutang</p>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
              <span>Total Pemasukan</span>
              <span class="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"><i data-lucide="arrow-down-left" class="w-4 h-4"></i></span>
            </div>
            <p class="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">${formatRpShort(m.incomeTotal)}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Saving rate: ${m.savingRate}%</p>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
              <span>Total Pengeluaran</span>
              <span class="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400"><i data-lucide="arrow-up-right" class="w-4 h-4"></i></span>
            </div>
            <p class="text-2xl font-extrabold text-rose-600 dark:text-rose-400 mt-2 tabular-nums">${formatRpShort(m.expensePure)}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Tidak termasuk transfer & investasi</p>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
              <span>Portofolio Investasi</span>
              <span class="p-1.5 rounded-lg bg-navy-50 dark:bg-skybrand-500/15 text-navy-700 dark:text-skybrand-300"><i data-lucide="trending-up" class="w-4 h-4"></i></span>
            </div>
            <p class="text-2xl font-extrabold text-navy-700 dark:text-skybrand-300 mt-2 tabular-nums">${formatRpShort(m.investTotal)}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Alokasi bulan ini: ${m.investRate}%</p>
          </div>
        </section>

        <!-- Health Score + Agenda Terdekat -->
        <section class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="lg:col-span-2 bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 class="font-bold text-navy-900 dark:text-white text-base">Skor Kesehatan Finansial</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Analisis otomatis 5 pilar keuangan pribadi</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-2xl font-extrabold text-skybrand-600 dark:text-skybrand-400 tabular-nums">${m.healthScore} / 100</span>
                <span class="px-2.5 py-1 rounded-lg bg-skybrand-100 dark:bg-skybrand-500/20 text-skybrand-700 dark:text-skybrand-300 text-xs font-bold">Grade ${m.grade}</span>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-5 gap-3">
              ${m.pillars.map(p => {
                const pct = Math.round((p.score / p.max) * 100);
                return `
                  <div class="p-3 rounded-xl bg-slate-50 dark:bg-navy-800/70 border border-slate-100 dark:border-slate-700/60">
                    <div class="flex items-center justify-between text-xs font-semibold text-navy-900 dark:text-white">
                      <span>${p.score}/${p.max}</span>
                      <span class="text-skybrand-500">${pct}%</span>
                    </div>
                    <div class="w-full h-1.5 bg-slate-200 dark:bg-navy-950 rounded-full overflow-hidden my-2">
                      <div class="h-full bg-skybrand-500 rounded-full" style="width:${pct}%"></div>
                    </div>
                    <p class="text-xs font-semibold text-navy-900 dark:text-slate-100">${escapeHtml(p.name)}</p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(p.info)}</p>
                  </div>`;
              }).join('')}
            </div>
          </div>

          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col">
            <div class="flex items-center justify-between mb-3">
              <h2 class="font-bold text-navy-900 dark:text-white text-base">Agenda Terdekat</h2>
              <span class="text-[11px] font-semibold text-skybrand-600 dark:text-skybrand-400">Gabungan Jatuh Tempo</span>
            </div>
            <div class="space-y-2.5 flex-1">
              ${agendas.map(a => `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-navy-800/70 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-2">
                  <button type="button" data-nav="${a.tab}" class="min-w-0 text-left flex-1 hover:opacity-80">
                    <p class="text-xs font-semibold text-navy-900 dark:text-white truncate">${escapeHtml(a.title)}</p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">${a.kind} · ${a.dueDate}</p>
                  </button>
                  <div class="text-right shrink-0 flex items-center gap-2">
                    <div>
                      <p class="text-xs font-bold text-navy-900 dark:text-white tabular-nums">${formatRpShort(a.amount)}</p>
                      <div class="mt-0.5">${badgeH(a.days)}</div>
                    </div>
                    <button type="button" data-ics-title="${escapeHtml(a.title)}" data-ics-date="${a.dueDate}" data-ics-amt="${a.amount}" title="Tambah ke Kalender (.ICS)" class="p-1.5 rounded-lg bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-700 text-skybrand-600 dark:text-skybrand-400 hover:bg-skybrand-50">
                      <i data-lucide="calendar-plus" class="w-3.5 h-3.5"></i>
                    </button>
                  </div>
                </div>`).join('')}
            </div>
          </div>
        </section>

        <!-- Charts -->
        <section class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="lg:col-span-2 bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <h2 class="font-bold text-navy-900 dark:text-white text-base mb-3">Tren Arus Kas (6 Bulan)</h2>
            <div class="relative h-64">
              <canvas id="chart-cashflow"></canvas>
              ${state.transactions.length === 0 ? `
                <div class="absolute inset-0 flex flex-col items-center justify-center text-center p-4 bg-white/60 dark:bg-navy-900/60 backdrop-blur-xs rounded-xl">
                  <i data-lucide="bar-chart-3" class="w-8 h-8 text-skybrand-500/70 mb-2"></i>
                  <p class="text-xs font-semibold text-navy-900 dark:text-white">Belum ada grafik arus kas</p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 mb-3">Catat transaksi pertama Anda untuk melihat tren bulanan.</p>
                  ${!isReadOnly() ? `<button type="button" data-nav="transactions" class="px-3.5 py-1.5 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">+ Catat Transaksi</button>` : ''}
                </div>
              ` : ''}
            </div>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <h2 class="font-bold text-navy-900 dark:text-white text-base mb-3">Komposisi Pengeluaran</h2>
            <div class="relative h-64">
              <canvas id="chart-expense-donut"></canvas>
              ${state.transactions.filter(t => t.type === 'expense' && t.category !== 'Investasi').length === 0 ? `
                <div class="absolute inset-0 flex flex-col items-center justify-center text-center p-4 bg-white/60 dark:bg-navy-900/60 backdrop-blur-xs rounded-xl">
                  <i data-lucide="pie-chart" class="w-8 h-8 text-skybrand-500/70 mb-2"></i>
                  <p class="text-xs font-semibold text-navy-900 dark:text-white">Belum ada pengeluaran</p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Grafik komposisi kategori akan muncul otomatis.</p>
                </div>
              ` : ''}
            </div>
          </div>
        </section>
      `;
    }

    // -------------------- 2. TRANSACTIONS & BUDGET --------------------
    function renderTransactions() {
      const searchQ = (window._txSearch || '').toLowerCase();
      const filterType = window._txType || 'all';
      const period = window._txPeriod || 'all';
      const nowD = new Date();
      const thisYM = nowD.toISOString().slice(0, 7);
      const prevD = new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1);
      const prevYM = prevD.toISOString().slice(0, 7);
      const fromD = window._txDateFrom || '';
      const toD = window._txDateTo || '';

      const filtered = state.transactions.filter(t => {
        if (filterType !== 'all' && t.type !== filterType) return false;
        if (period === 'this_month' && !String(t.date || '').startsWith(thisYM)) return false;
        if (period === 'last_month' && !String(t.date || '').startsWith(prevYM)) return false;
        if (period === 'custom') {
          if (fromD && String(t.date || '') < fromD) return false;
          if (toD && String(t.date || '') > toD) return false;
        }
        if (searchQ && !(`${t.note} ${t.category}`.toLowerCase().includes(searchQ))) return false;
        return true;
      });

      return `
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="lg:col-span-2 space-y-4">
            <!-- Toolbar -->
            <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2 flex-1">
                <input id="tx-search-input" type="text" value="${escapeHtml(window._txSearch || '')}" placeholder="Cari catatan atau kategori..." class="px-3 py-2 rounded-xl border border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-navy-800/70 backdrop-blur text-xs w-full sm:w-52 focus:outline-none focus:ring-2 focus:ring-skybrand-400" />
                <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-navy-800/80 border border-slate-200/60 dark:border-white/10">
                  ${[
                    { k: 'all', l: 'Semua' },
                    { k: 'income', l: 'Masuk' },
                    { k: 'expense', l: 'Keluar' },
                    { k: 'transfer', l: 'Transfer' }
                  ].map(opt => `<button type="button" data-tx-filter="${opt.k}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${filterType === opt.k ? 'bg-skybrand-500 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-navy-700/60'}">${opt.l}</button>`).join('')}
                </div>
                <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-navy-800/80 border border-slate-200/60 dark:border-white/10">
                  ${[
                    { k: 'all', l: 'Semua Tgl' },
                    { k: 'this_month', l: 'Bulan Ini' },
                    { k: 'last_month', l: 'Bulan Lalu' },
                    { k: 'custom', l: 'Custom' }
                  ].map(opt => `<button type="button" data-tx-period="${opt.k}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${period === opt.k ? 'bg-navy-800 dark:bg-skybrand-500 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-navy-700/60'}">${opt.l}</button>`).join('')}
                </div>
                ${period === 'custom' ? `
                  <div class="flex items-center gap-1.5 w-full sm:w-auto">
                    <input id="tx-date-from" type="date" value="${escapeHtml(fromD)}" class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-navy-800 text-[11px]" />
                    <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">s/d</span>
                    <input id="tx-date-to" type="date" value="${escapeHtml(toD)}" class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-navy-800 text-[11px]" />
                  </div>
                ` : ''}
              </div>
              <div class="${isReadOnly() ? 'hidden' : 'grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto'}">
                <button type="button" id="tx-csv-btn" class="px-3 py-2 rounded-xl border border-white/60 dark:border-white/15 bg-white/40 dark:bg-white/5 text-navy-900 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10 text-xs font-semibold flex items-center justify-center gap-1.5">
                  <i data-lucide="upload" class="w-4 h-4 text-skybrand-500 shrink-0"></i><span>Import CSV</span>
                </button>
                <button type="button" id="tx-split-btn" class="px-3 py-2 rounded-xl border border-white/60 dark:border-white/15 bg-white/40 dark:bg-white/5 text-navy-900 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10 text-xs font-semibold flex items-center justify-center gap-1.5">
                  <i data-lucide="users" class="w-4 h-4 text-skybrand-500 shrink-0"></i><span>Split Bill</span>
                </button>
                <button type="button" id="tx-scan-btn" class="px-3 py-2 rounded-xl border border-skybrand-500/70 bg-skybrand-50/40 dark:bg-skybrand-500/10 text-skybrand-700 dark:text-skybrand-300 hover:bg-skybrand-500/20 text-xs font-semibold flex items-center justify-center gap-1.5">
                  <i data-lucide="scan-line" class="w-4 h-4 shrink-0"></i><span>Scan Struk</span>
                </button>
                <button type="button" id="tx-add-btn" class="px-3.5 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm shadow-skybrand-500/25">
                  <i data-lucide="plus" class="w-4 h-4 shrink-0"></i><span>Tambah Manual</span>
                </button>
              </div>
            </div>

            <!-- List -->
            <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              ${filtered.length === 0 ? `<p class="p-8 text-center text-sm text-slate-500">Belum ada transaksi yang cocok.</p>` : filtered.map(t => {
                const acc = state.accounts.find(a => a.id === t.accountId);
                const toAcc = t.toAccountId ? state.accounts.find(a => a.id === t.toAccountId) : null;
                const badge = t.type === 'income'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                  : t.type === 'transfer'
                    ? 'bg-skybrand-100 text-skybrand-700 dark:bg-skybrand-500/20 dark:text-skybrand-300'
                    : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300';
                const sign = t.type === 'income' ? '+' : t.type === 'transfer' ? '⇄ ' : '-';
                return `
                  <div class="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-navy-800/50 transition">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-sm font-semibold text-navy-900 dark:text-white truncate">${escapeHtml(t.note)}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge}">${escapeHtml(t.category)}</span>
                      </div>
                      <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${t.date} · ${escapeHtml(acc?.name || '-')}${toAcc ? ' → ' + escapeHtml(toAcc.name) : ''}</p>
                    </div>
                    <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <span class="text-sm font-bold tabular-nums ${t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : t.type === 'transfer' ? 'text-skybrand-600 dark:text-skybrand-400' : 'text-navy-900 dark:text-slate-100'}">${sign}${formatRp(t.amount)}</span>
                      ${!isReadOnly() ? `
                        <button type="button" data-edit-tx="${t.id}" title="Edit Transaksi" class="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-skybrand-500 hover:bg-skybrand-50 dark:hover:bg-skybrand-900/30 transition">
                          <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" data-del-tx="${t.id}" title="Hapus" class="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition">
                          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
                      ` : ''}
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>

          <!-- Budget Panel -->
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 h-fit space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="font-bold text-navy-900 dark:text-white text-base">Disiplin Budget</h2>
              ${!isReadOnly() ? '<button type="button" id="edit-budget-btn" class="text-xs font-semibold text-skybrand-600 dark:text-skybrand-400 hover:underline">Atur Limit</button>' : ''}
            </div>
            <div class="space-y-3.5">
              ${state.budgets.length === 0 ? `
                <div class="p-3.5 rounded-xl bg-slate-50/80 dark:bg-navy-800/60 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  Belum ada batas pengeluaran bulanan. Klik <strong>Atur Limit</strong> untuk membatasi pengeluaran per kategori (misal: Makanan, Transportasi).
                </div>
              ` : state.budgets.map(b => {
                const thisYM = todayISO().slice(0, 7);
                const spent = state.transactions.filter(t => t.type === 'expense' && t.category === b.category && String(t.date || '').startsWith(thisYM)).reduce((s, t) => s + t.amount, 0);
                const pct = Math.min(100, Math.round((spent / Math.max(1, b.limit)) * 100));
                const over = spent > b.limit;
                return `
                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <span class="font-medium text-navy-900 dark:text-slate-200">${escapeHtml(b.category)}</span>
                      <span class="tabular-nums ${over ? 'text-rose-500 font-bold' : 'text-slate-500 dark:text-slate-400'}">${formatRpShort(spent)} / ${formatRpShort(b.limit)}</span>
                    </div>
                    <div class="w-full h-2 bg-slate-100 dark:bg-navy-800 rounded-full overflow-hidden">
                      <div class="h-full rounded-full ${over ? 'bg-rose-500' : pct > 80 ? 'bg-amber-500' : 'bg-skybrand-500'}" style="width:${pct}%"></div>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    }

    // -------------------- 3. MULTI-AKUN --------------------
    function renderAccounts() {
      const total = state.accounts.reduce((s, a) => s + toIDR(a.balance, a.currency || 'IDR'), 0);
      return `
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400">Total Saldo Likuid (${state.accounts.length} Akun)</p>
            <p class="text-2xl font-extrabold text-navy-900 dark:text-white tabular-nums mt-0.5">${formatRp(total)}</p>
          </div>
          ${!isReadOnly() ? `<div class="flex gap-2">
            <button type="button" id="transfer-modal-btn" class="px-3.5 py-2 rounded-xl border border-skybrand-500 text-skybrand-600 dark:text-skybrand-400 text-xs font-semibold hover:bg-skybrand-50 dark:hover:bg-skybrand-500/10">Transfer Antar Akun</button>
            <button type="button" id="add-account-btn" class="px-3.5 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">+ Tambah Akun</button>
          </div>` : ''}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${state.accounts.map(a => `
            <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div class="flex items-start justify-between">
                <div>
                  <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-skybrand-50 dark:bg-skybrand-500/15 text-skybrand-700 dark:text-skybrand-300">${escapeHtml(a.type)} · ${a.currency || 'IDR'}</span>
                  <h3 class="text-base font-bold text-navy-900 dark:text-white mt-2">${escapeHtml(a.name)}</h3>
                </div>
                <div class="w-3 h-3 rounded-full" style="background:${a.color}"></div>
              </div>
              <div class="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-end justify-between">
                <div>
                  <p class="text-xl font-extrabold text-navy-900 dark:text-white tabular-nums">${formatCurrency(a.balance, a.currency || 'IDR')}</p>
                  ${(a.currency && a.currency !== 'IDR') ? `<p class="text-[11px] text-slate-400 tabular-nums">≈ ${formatRp(toIDR(a.balance, a.currency))}</p>` : ''}
                </div>
                ${!isReadOnly() ? `<div class="flex items-center gap-3">
                  <button type="button" data-edit-acc="${a.id}" class="text-xs font-semibold text-skybrand-600 dark:text-skybrand-400 hover:underline">Edit Saldo</button>
                  <button type="button" data-del-acc="${a.id}" class="text-xs text-slate-400 hover:text-rose-500">Hapus</button>
                </div>` : ''}
              </div>
            </div>`).join('')}
        </div>
      `;
    }

    // -------------------- 4. TAGIHAN & LANGGANAN --------------------
    function renderBills() {
      const totalMonthly = state.bills.reduce((s, b) => s + b.amount, 0);
      return `
        ${renderSmartInputCard('AI Smart Input · Tagihan', 'Bayar WiFi Biznet 350rb dari BCA', 'Listrik PLN 200rb pakai GoPay', 'Catat bayar tagihan cepat... (misal: Bayar WiFi 350rb dari BCA)')}
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400">Total Beban Tagihan & Langganan Rutin</p>
            <p class="text-2xl font-extrabold text-navy-900 dark:text-white tabular-nums mt-0.5">${formatRp(totalMonthly)} <span class="text-xs font-normal text-slate-500">/ siklus</span></p>
          </div>
          <button type="button" id="add-bill-btn" class="px-4 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">+ Tambah Tagihan</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${state.bills.map(b => {
            const acc = state.accounts.find(a => a.id === b.accountId);
            const days = daysUntil(b.dueDate);
            return `
              <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2">
                      <h3 class="font-bold text-navy-900 dark:text-white text-base">${escapeHtml(b.name)}</h3>
                      ${badgeH(days)}
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Jatuh tempo: ${b.dueDate} (${b.cycle}) · Via ${escapeHtml(acc?.name || '-')}</p>
                  </div>
                  <p class="text-lg font-extrabold text-navy-900 dark:text-white tabular-nums">${formatRp(b.amount)}</p>
                </div>
                <div class="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" data-del-bill="${b.id}" class="text-xs text-slate-400 hover:text-rose-500">Hapus</button>
                  <button type="button" data-pay-bill="${b.id}" class="px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-skybrand-500 hover:bg-navy-800 dark:hover:bg-skybrand-400 text-white text-xs font-semibold transition">Catat 1-Klik & Majukan Jadwal</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      `;
    }

    // -------------------- 5. ASET, PERAWATAN & SINKING FUND --------------------
    function renderAssets() {
      return `
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div>
            <h2 class="font-bold text-navy-900 dark:text-white text-base inline-flex items-center gap-1.5">
              <span>${t('Perawatan Aset, Pajak & Sinking Fund', 'Asset Care, Tax & Sinking Fund')}</span>
              <span title="Sinking Fund = dana cadangan yang disisihkan bertahap tiap bulan untuk kebutuhan terjadwal (servis, pajak, dll.)" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-skybrand-500/15 text-skybrand-600 dark:text-skybrand-300 text-[10px] font-bold cursor-help">?</span>
            </h2>
            <p class="text-xs text-slate-600 dark:text-slate-300">${t('Dana cadangan rutin bertahap agar tidak kaget saat jatuh tempo', 'Monthly reserve fund so scheduled bills never catch you off guard')}</p>
          </div>
          <button type="button" id="add-asset-btn" class="px-4 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">+ Tambah Jadwal / Dana</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${state.assets.map(a => {
            const days = daysUntil(a.dueDate);
            const monthsLeft = Math.max(1, Math.ceil(days / 30));
            const remaining = Math.max(0, a.estimatedCost - a.saved);
            const monthlySave = Math.ceil(remaining / monthsLeft);
            const pct = Math.min(100, Math.round((a.saved / Math.max(1, a.estimatedCost)) * 100));
            return `
              <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-skybrand-50 dark:bg-skybrand-500/15 text-skybrand-700 dark:text-skybrand-300">${escapeHtml(a.type)} · ${escapeHtml(a.assetName)}</span>
                    <h3 class="font-bold text-navy-900 dark:text-white text-base mt-1.5">${escapeHtml(a.name)}</h3>
                    <p class="text-xs text-slate-500 dark:text-slate-400">Target: ${a.dueDate} ${badgeH(days)}</p>
                  </div>
                  <p class="text-base font-extrabold text-navy-900 dark:text-white tabular-nums">${formatRp(a.estimatedCost)}</p>
                </div>
                <div>
                  <div class="flex justify-between text-xs mb-1">
                    <span class="text-slate-500 dark:text-slate-400">Terkumpul: <strong class="text-navy-900 dark:text-white">${formatRp(a.saved)}</strong> (${pct}%)</span>
                    <span class="text-skybrand-600 dark:text-skybrand-400 font-semibold">${remaining > 0 ? `Sisihkan ${formatRpShort(monthlySave)}/bln` : 'Dana Siap!'}</span>
                  </div>
                  <div class="w-full h-2 bg-slate-100 dark:bg-navy-800 rounded-full overflow-hidden">
                    <div class="h-full bg-skybrand-500 rounded-full" style="width:${pct}%"></div>
                  </div>
                </div>
                <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" data-del-asset="${a.id}" class="text-xs text-slate-400 hover:text-rose-500">Hapus</button>
                  <button type="button" data-topup-asset="${a.id}" class="px-3 py-1.5 rounded-xl bg-navy-900 dark:bg-skybrand-500 text-white text-xs font-semibold hover:opacity-90">+ Sisihkan Dana</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      `;
    }

    // -------------------- 6. PORTOFOLIO INVESTASI --------------------
    function renderInvestments() {
      const totalCur = state.investments.reduce((s, i) => s + i.currentValue, 0);
      const totalTar = state.investments.reduce((s, i) => s + i.targetValue, 0);
      const overallPct = Math.min(100, Math.round((totalCur / Math.max(1, totalTar)) * 100));

      return `
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="lg:col-span-2 space-y-4">
            <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="text-xs text-slate-500 dark:text-slate-400">Total Portofolio Investasi (${overallPct}% dari Target)</p>
                <p class="text-2xl font-extrabold text-navy-900 dark:text-white tabular-nums mt-0.5">${formatRp(totalCur)} <span class="text-xs font-normal text-slate-400">/ ${formatRpShort(totalTar)}</span></p>
              </div>
              <button type="button" id="add-inv-btn" class="px-4 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">+ Tambah Instrumen</button>
            </div>
            <div class="space-y-3">
              ${state.investments.map(inv => {
                const pct = Math.min(100, Math.round((inv.currentValue / Math.max(1, inv.targetValue)) * 100));
                return `
                  <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-skybrand-50 dark:bg-skybrand-500/15 text-skybrand-700 dark:text-skybrand-300">${escapeHtml(inv.category)}</span>
                        <h3 class="font-bold text-navy-900 dark:text-white text-sm mt-1">${escapeHtml(inv.name)}</h3>
                      </div>
                      <div class="text-right">
                        <p class="text-base font-extrabold text-navy-900 dark:text-white tabular-nums">${formatRp(inv.currentValue)}</p>
                        <p class="text-[11px] text-slate-500 dark:text-slate-400">Target: ${formatRpShort(inv.targetValue)} (${pct}%)</p>
                      </div>
                    </div>
                    <div class="w-full h-2 bg-slate-100 dark:bg-navy-800 rounded-full overflow-hidden">
                      <div class="h-full bg-gradient-to-r from-navy-700 to-skybrand-400 rounded-full" style="width:${pct}%"></div>
                    </div>
                    <div class="flex justify-end gap-2 pt-1">
                      <button type="button" data-del-inv="${inv.id}" class="text-xs text-slate-400 hover:text-rose-500 mr-auto">Hapus</button>
                      <button type="button" data-topup-inv="${inv.id}" class="px-3 py-1.5 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">+ Top Up</button>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>

          <div class="space-y-4">
            <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 h-fit">
              <h2 class="font-bold text-navy-900 dark:text-white text-base mb-3">Alokasi Aset Investasi</h2>
              <div class="relative h-64">
                <canvas id="chart-inv-donut"></canvas>
              </div>
            </div>
            <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 class="font-bold text-navy-900 dark:text-white text-base inline-flex items-center gap-1.5">
                <span>${t('Kalkulator Proyeksi & FIRE', 'Projection & FIRE Calculator')}</span>
                <span title="FIRE (Financial Independence, Retire Early) = target bebas finansial saat hasil investasi mampu menutup biaya hidup" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-skybrand-500/15 text-skybrand-600 dark:text-skybrand-300 text-[10px] font-bold cursor-help">?</span>
              </h2>
              <p class="text-[11px] text-slate-600 dark:text-slate-300 -mt-1">${t('Hitung estimasi waktu mencapai kebebasan finansial', 'Estimate years to reach financial independence')}</p>
              <div class="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label class="text-slate-500">Setoran / bln (Rp)</label>
                  <input id="fire-monthly" type="number" value="3000000" class="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
                </div>
                <div>
                  <label class="text-slate-500">Return / thn (%)</label>
                  <input id="fire-rate" type="number" value="10" step="0.5" class="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
                </div>
                <div class="col-span-2">
                  <label class="text-slate-500">Target Bebas Finansial (Rp)</label>
                  <input id="fire-target" type="number" value="1000000000" class="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
                </div>
              </div>
              <div id="fire-result" class="p-3 rounded-xl bg-skybrand-50 dark:bg-skybrand-500/15 text-xs text-navy-900 dark:text-skybrand-200 font-medium"></div>
            </div>
          </div>
        </div>
      `;
    }

    // -------------------- 7. HUTANG & PIUTANG --------------------
    function renderDebts() {
      const m = computeMetrics();
      return `
        ${renderSmartInputCard('AI Smart Input · Hutang/Piutang', 'Cicil HP 3jt tenor 6 bulan tempo 15 Des', 'Pinjami Budi 500rb dari BCA', 'Catat kredit/cicilan/piutang... (misal: Cicil HP 3jt tenor 6 bulan)')}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <p class="text-xs text-slate-500 dark:text-slate-400">Total Sisa Hutang / Cicilan</p>
            <p class="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-1">${formatRp(m.totalDebt)}</p>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p class="text-xs text-slate-500 dark:text-slate-400">Total Piutang (Hak Tagih)</p>
              <p class="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">${formatRp(m.totalReceivable)}</p>
            </div>
            ${!isReadOnly() ? '<button type="button" id="add-debt-btn" class="px-4 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">+ Tambah Catatan</button>' : ''}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${state.debts.map(d => {
            const days = daysUntil(d.dueDate);
            const paidPct = Math.min(100, Math.round(((d.totalAmount - d.remainingAmount) / Math.max(1, d.totalAmount)) * 100));
            const isHutang = d.kind === 'Hutang';
            return `
              <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isHutang ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'}">${d.kind}</span>
                      ${days <= 7 ? badgeH(days) : ''}
                    </div>
                    <h3 class="font-bold text-navy-900 dark:text-white text-base mt-1.5">${escapeHtml(d.name)}</h3>
                    <p class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(d.counterparty)} · Jatuh tempo ${d.dueDate}</p>
                  </div>
                  <div class="text-right">
                    <p class="text-base font-extrabold text-navy-900 dark:text-white tabular-nums">${formatRp(d.remainingAmount)}</p>
                    <p class="text-[11px] text-slate-400">Cicilan: ${formatRpShort(d.installmentAmount)}</p>
                  </div>
                </div>
                <div class="w-full h-2 bg-slate-100 dark:bg-navy-800 rounded-full overflow-hidden">
                  <div class="h-full ${isHutang ? 'bg-navy-700 dark:bg-skybrand-400' : 'bg-emerald-500'} rounded-full" style="width:${paidPct}%"></div>
                </div>
                ${!isReadOnly() ? `<div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" data-del-debt="${d.id}" class="text-xs text-slate-400 hover:text-rose-500">Hapus</button>
                  <button type="button" data-pay-debt="${d.id}" class="px-3.5 py-1.5 rounded-xl bg-navy-900 dark:bg-skybrand-500 text-white text-xs font-semibold hover:opacity-90">${isHutang ? 'Bayar Cicilan (Update Kas)' : 'Terima Pembayaran'}</button>
                </div>` : ''}
              </div>`;
          }).join('')}
        </div>
      `;
    }

    // -------------------- 8. LAPORAN & 4-LEVEL ANALISIS AI --------------------
    function renderReports() {
      const m = computeMetrics();
      const surplus = m.incomeTotal - m.expensePure;
      const topCat = {};
      state.transactions.filter(t => t.type === 'expense' && t.category !== 'Investasi').forEach(t => {
        topCat[t.category] = (topCat[t.category] || 0) + t.amount;
      });
      const sortedCats = Object.entries(topCat).sort((a, b) => b[1] - a[1]);
      const biggestCat = sortedCats[0] ? `${sortedCats[0][0]} (${formatRp(sortedCats[0][1])})` : 'Belum ada pengeluaran';
      const projectedNetWorth6M = m.netWorth + (surplus * 6);

      return `
        <div class="no-print bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-bold text-navy-900 dark:text-white text-base">Pusat Laporan & 4-Level Analisis AI</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">Export data ke Excel (CSV) atau cetak Laporan PDF profesional</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="export-csv-btn" class="px-3.5 py-2 rounded-xl border border-skybrand-500 text-skybrand-600 dark:text-skybrand-400 hover:bg-skybrand-50 dark:hover:bg-skybrand-500/10 text-xs font-semibold flex items-center gap-1.5">
              <i data-lucide="file-text" class="w-4 h-4"></i><span>Export CSV</span>
            </button>
            <button type="button" id="export-excel-multi-btn" class="px-3.5 py-2 rounded-xl border border-emerald-500 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-xs font-semibold flex items-center gap-1.5">
              <i data-lucide="file-spreadsheet" class="w-4 h-4"></i><span>Excel Multi-Sheet (.XLS)</span>
            </button>
            <button type="button" id="export-pdf-btn" class="px-4 py-2 rounded-xl bg-navy-900 dark:bg-skybrand-500 hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5">
              <i data-lucide="printer" class="w-4 h-4"></i><span>Cetak / Laporan PDF</span>
            </button>
          </div>
        </div>

        <!-- Laporan Laba/Rugi & Rekap Pajak UMKM -->
        ${(() => {
          const repMonth = window._repMonth || todayISO().slice(0, 7);
          const monthTx = state.transactions.filter(t => String(t.date || '').startsWith(repMonth));
          const rev = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
          const bizRev = (state.businessEntries || []).filter(b => String(b.kind || '').toLowerCase() === 'omzet' && String(b.date || '').startsWith(repMonth)).reduce((s, b) => s + b.amount, 0);
          const totalOmzet = rev + bizRev;
          const opex = monthTx.filter(t => t.type === 'expense' && t.category !== 'Investasi').reduce((s, t) => s + t.amount, 0);
          const bizCost = (state.businessEntries || []).filter(b => String(b.kind || '').toLowerCase() !== 'omzet' && String(b.date || '').startsWith(repMonth)).reduce((s, b) => s + b.amount, 0);
          const totalCost = opex + bizCost;
          const netProfit = totalOmzet - totalCost;
          const margin = totalOmzet > 0 ? Math.round((netProfit / totalOmzet) * 100) : 0;
          const pphFinal = Math.round(totalOmzet * 0.005);
          return `
            <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 class="font-bold text-navy-900 dark:text-white text-sm">Laporan Laba/Rugi Bulanan &amp; Rekap Pajak UMKM</h3>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400">Estimasi PPh Final UMKM 0,5% (PP 55/2022) berdasarkan omzet bulan terpilih</p>
                </div>
                <input id="rep-month-input" type="month" value="${escapeHtml(repMonth)}" class="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 text-xs font-semibold" />
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div class="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50">
                  <p class="text-[11px] text-slate-600 dark:text-slate-300">${t('Omzet / Pemasukan', 'Revenue / Income')}</p>
                  <p class="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap mt-0.5">${formatRp(totalOmzet)}</p>
                </div>
                <div class="p-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50">
                  <p class="text-[11px] text-slate-600 dark:text-slate-300">${t('Beban / Biaya', 'Expenses / Costs')}</p>
                  <p class="text-base font-extrabold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap mt-0.5">${formatRp(totalCost)}</p>
                </div>
                <div class="p-3 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/50">
                  <p class="text-[11px] text-slate-600 dark:text-slate-300">${t('Laba Bersih', 'Net Profit')} (${margin}%)</p>
                  <p class="text-base font-extrabold ${netProfit >= 0 ? 'text-navy-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'} tabular-nums whitespace-nowrap mt-0.5">${formatRp(netProfit)}</p>
                </div>
                <div class="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50">
                  <p class="text-[11px] text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                    <span>${t('Est. PPh Final (0,5%)', 'Est. SME Tax (0.5%)')}</span>
                    <span title="PP 55/2022: UMKM Orang Pribadi dengan omzet bruto hingga Rp500 juta/tahun bebas PPh Final 0,5%" class="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-amber-500/25 text-amber-800 dark:text-amber-200 text-[9px] font-bold cursor-help">?</span>
                  </p>
                  <p class="text-base font-extrabold text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap mt-0.5">${formatRp(pphFinal)}</p>
                </div>
              </div>
              <p class="text-[11px] text-amber-700 dark:text-amber-300/90 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 rounded-xl px-3 py-2">
                ${t(
                  '<strong>Catatan Pajak (PP 55/2022):</strong> UMKM Orang Pribadi dengan total omzet bruto <strong>≤ Rp500 juta/tahun bebas PPh Final 0,5%</strong>. Nilai di atas adalah simulasi tarif bila melebihi batas PTKP omzet.',
                  '<strong>Tax Note (PP 55/2022):</strong> Individual MSMEs with gross revenue <strong>≤ Rp500M/year are exempt from 0.5% Final Tax</strong>. The value above is a rate simulation if exceeding the threshold.'
                )}
              </p>
            </div>
          `;
        })()}

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="print-card bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-skybrand-100 text-skybrand-700 dark:bg-skybrand-500/20 dark:text-skybrand-300">1. Analisis Deskriptif</span>
            <h3 class="font-bold text-navy-900 dark:text-white text-sm">Apa yang Terjadi Saat Ini</h3>
            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${t(
              `Total pemasukan tercatat <strong>${formatRp(m.incomeTotal)}</strong> dengan pengeluaran operasional <strong>${formatRp(m.expensePure)}</strong>, menghasilkan arus kas bersih <strong>${formatRp(surplus)}</strong>. Pos pengeluaran terbesar berasal dari <strong>${escapeHtml(biggestCat)}</strong>.`,
              `Total recorded income is <strong>${formatRp(m.incomeTotal)}</strong> with operational expenses of <strong>${formatRp(m.expensePure)}</strong>, resulting in net cashflow of <strong>${formatRp(surplus)}</strong>. The largest expense category is <strong>${escapeHtml(biggestCat)}</strong>.`
            )}</p>
          </div>
          <div class="print-card bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200">2. Analisis Diagnostik</span>
            <h3 class="font-bold text-navy-900 dark:text-white text-sm">Mengapa Kondisi Ini Terjadi</h3>
            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${t(
              `Skor kesehatan finansial Anda berada di angka <strong>${m.healthScore}/100 (Grade ${m.grade})</strong>. Rasio cicilan hutang terhadap pemasukan sebesar <strong>${m.debtServiceRatio}%</strong> (batas aman ≤30%) dan alokasi investasi tercatat <strong>${m.investRate}%</strong>.`,
              `Your financial health score is <strong>${m.healthScore}/100 (Grade ${m.grade})</strong>. Your debt-to-income ratio is <strong>${m.debtServiceRatio}%</strong> (safe limit ≤30%) and investment allocation is <strong>${m.investRate}%</strong>.`
            )}</p>
          </div>
          <div class="print-card bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">3. Analisis Prediktif</span>
            <h3 class="font-bold text-navy-900 dark:text-white text-sm">Proyeksi 6 Bulan ke Depan</h3>
            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${t(
              `Dengan mempertahankan surplus bulanan saat ini, kekayaan bersih (Net Worth) Anda diproyeksikan tumbuh dari <strong>${formatRp(m.netWorth)}</strong> menjadi sekitar <strong>${formatRp(projectedNetWorth6M)}</strong> dalam 6 bulan ke depan.`,
              `By maintaining your current monthly surplus, your Net Worth is projected to move from <strong>${formatRp(m.netWorth)}</strong> to approximately <strong>${formatRp(projectedNetWorth6M)}</strong> over the next 6 months.`
            )}</p>
          </div>
          <div class="print-card bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">4. Analisis Preskriptif</span>
            <h3 class="font-bold text-navy-900 dark:text-white text-sm">Rekomendasi Langkah Nyata</h3>
            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${t(
              `${m.debtServiceRatio > 30 ? 'Prioritaskan pelunasan cicilan berbunga tinggi agar rasio hutang turun di bawah 30%.' : 'Pertahankan rasio cicilan yang sehat.'} ${m.investRate < 20 ? 'Naikkan porsi investasi rutin ke minimal 20% dari pemasukan melalui auto-debit.' : 'Pertahankan disiplin alokasi investasi ≥20% dan lanjutkan pengisian Sinking Fund.'}`,
              `${m.debtServiceRatio > 30 ? 'Prioritize paying down high-interest installments to bring your debt ratio below 30%.' : 'Maintain a healthy debt-to-income ratio.'} ${m.investRate < 20 ? 'Increase regular investments to at least 20% of income via auto-debit.' : 'Keep up your ≥20% investment allocation discipline and continue funding your Sinking Fund.'}`
            )}</p>
          </div>
        </div>

        <!-- Grafik Visual Laporan Keuangan (3D Glassmorphism) -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <h3 class="font-bold text-navy-900 dark:text-white text-sm mb-3">Grafik Ringkasan Pemasukan, Pengeluaran &amp; Surplus</h3>
            <div class="relative h-60"><canvas id="chart-report-cashflow"></canvas></div>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <h3 class="font-bold text-navy-900 dark:text-white text-sm mb-3">Distribusi Kategori Pengeluaran</h3>
            <div class="relative h-60"><canvas id="chart-report-cats"></canvas></div>
          </div>
        </div>
      `;
    }

    // -------------------- 8B. BISNIS SAMPINGAN --------------------
    function renderBusiness() {
      const omzet = state.businessEntries.filter(b => b.kind === 'omzet').reduce((s, b) => s + b.amount, 0);
      const hpp = state.businessEntries.filter(b => b.kind === 'hpp').reduce((s, b) => s + b.amount, 0);
      const ops = state.businessEntries.filter(b => b.kind === 'ops').reduce((s, b) => s + b.amount, 0);
      const profit = omzet - hpp - ops;
      const margin = omzet > 0 ? Math.round((profit / omzet) * 100) : 0;

      return `
        ${renderSmartInputCard('AI Smart Input · Bisnis', 'Omzet jualan hari ini 450rb ke BCA', 'Beli bahan baku 150rb pakai Dompet Tunai', 'Catat omzet/modal bisnis cepat...')}
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <p class="text-xs text-slate-600 dark:text-slate-300">${t('Total Omzet', 'Total Revenue')}</p>
            <p class="text-xl font-extrabold text-skybrand-600 dark:text-skybrand-400 tabular-nums whitespace-nowrap mt-1">${formatRp(omzet)}</p>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <p class="text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
              <span>${t('Modal / HPP', 'Capital / COGS')}</span>
              <span title="HPP (Harga Pokok Penjualan) = modal beli barang dagangan atau bahan baku" class="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-skybrand-500/15 text-skybrand-600 dark:text-skybrand-300 text-[9px] font-bold cursor-help">?</span>
            </p>
            <p class="text-xl font-extrabold text-navy-900 dark:text-white tabular-nums whitespace-nowrap mt-1">${formatRp(hpp)}</p>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <p class="text-xs text-slate-600 dark:text-slate-300">${t('Biaya Operasional', 'Operating Costs')}</p>
            <p class="text-xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap mt-1">${formatRp(ops)}</p>
          </div>
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <p class="text-xs text-slate-600 dark:text-slate-300">${t('Laba Bersih', 'Net Profit')} (${t('Margin', 'Margin')} ${margin}%)</p>
            <p class="text-xl font-extrabold ${profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'} tabular-nums whitespace-nowrap mt-1">${formatRp(profit)}</p>
          </div>
        </div>

        <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-bold text-navy-900 dark:text-white text-base">Catatan Kas Bisnis</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">Terpisah dari arus kas pribadi hingga Anda menarik profit</p>
          </div>
          <div class="flex gap-2">
            <button type="button" id="biz-withdraw-btn" class="px-3.5 py-2 rounded-xl border border-emerald-500 text-emerald-600 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-500/10">Tarik Profit ke Kas Pribadi</button>
            <button type="button" id="biz-add-btn" class="px-3.5 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">+ Catat Bisnis</button>
          </div>
        </div>

        <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          ${state.businessEntries.map(b => `
            <div class="p-4 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${b.kind === 'omzet' ? 'bg-skybrand-100 text-skybrand-700 dark:bg-skybrand-500/20 dark:text-skybrand-300' : 'bg-slate-100 text-slate-700 dark:bg-navy-800 dark:text-slate-300'}">${b.kind}</span>
                <p class="text-sm font-semibold text-navy-900 dark:text-white mt-1 truncate">${escapeHtml(b.item)}</p>
                <p class="text-xs text-slate-400">${b.date}</p>
              </div>
              <div class="flex items-center gap-3 shrink-0">
                <span class="text-sm font-bold tabular-nums whitespace-nowrap ${b.kind === 'omzet' ? 'text-emerald-600 dark:text-emerald-400' : 'text-navy-900 dark:text-white'}">${b.kind === 'omzet' ? '+' : '-'}${formatRp(b.amount)}</span>
                ${!isReadOnly() ? `<button type="button" data-del-biz="${b.id}" title="Hapus Catatan Bisnis" class="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button>` : ''}
              </div>
            </div>`).join('')}
        </div>
      `;
    }

    // -------------------- 9. PENGATURAN & KEAMANAN --------------------
    function renderSettings() {
      return `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 class="font-bold text-navy-900 dark:text-white text-base">Keamanan, Tema & Privasi</h2>
            <div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p class="text-sm font-semibold text-navy-900 dark:text-white">Mode Malam (Dark Mode)</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">Palet Biru Navy, Biru Muda & Putih</p>
              </div>
              <button type="button" class="theme-toggle-btn glass-btn-3d px-3.5 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Ganti Mode</button>
            </div>
            <div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p class="text-sm font-semibold text-navy-900 dark:text-white">Kunci PIN Keamanan</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">Status: ${state.pinEnabled ? 'Aktif' : 'Nonaktif'} ${state.pinHash ? '(PIN terenkripsi)' : '(Belum diatur)'}</p>
              </div>
              <div class="flex gap-2">
                <button type="button" id="toggle-pin-btn" class="glass-pill-3d px-3 py-1.5 rounded-xl text-xs font-semibold">${state.pinEnabled ? 'Nonaktifkan' : 'Aktifkan'}</button>
                <button type="button" id="change-pin-btn" class="glass-btn-3d px-3 py-1.5 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Ubah PIN</button>
              </div>
            </div>
            <div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p class="text-sm font-semibold text-navy-900 dark:text-white">Kurs Multi-Mata Uang</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">1 USD = ${formatRp(state.fxRates?.USD || 15800)} · 1 SGD = ${formatRp(state.fxRates?.SGD || 11800)}</p>
              </div>
              <button type="button" id="edit-fx-btn" class="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Ubah Kurs</button>
            </div>
            <div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p class="text-sm font-semibold text-navy-900 dark:text-white">Passphrase Enkripsi Workspace</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">Opsional (Zero-Knowledge): ${getWorkspacePassphrase(state.workspaceId) ? 'Aktif di perangkat ini' : 'Standar (Otomatis)'}</p>
              </div>
              <button type="button" id="edit-ws-pass-btn" class="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Atur</button>
            </div>
            <div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p class="text-sm font-semibold text-navy-900 dark:text-white">${t('Pembaruan Aplikasi', 'App Updates')}</p>
                <p class="text-xs text-slate-600 dark:text-slate-300">${t('Versi terpasang:', 'Installed version:')} <strong>v${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1.0.33'}</strong> (Build ${typeof APP_BUILD !== 'undefined' ? APP_BUILD : 33})</p>
              </div>
              <button type="button" id="check-update-btn" class="glass-btn-3d px-3 py-1.5 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">${t('Cek Pembaruan', 'Check Update')}</button>
            </div>
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
              <div>
                <p class="text-sm font-semibold text-navy-900 dark:text-white">Data &amp; Cadangan Pribadi</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">Status Database: <strong>${escapeHtml(lastCloudSyncText)}</strong></p>
              </div>
              <div class="flex flex-wrap gap-2">
                ${sbUser ? `<button type="button" id="backup-cloud-btn" class="px-3 py-1.5 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Cadangkan ke Cloud</button>` : ''}
                <button type="button" id="export-json-btn" class="px-3 py-1.5 rounded-xl border border-skybrand-500 text-skybrand-600 dark:text-skybrand-400 text-xs font-semibold">Ekspor File</button>
                <button type="button" id="import-json-btn" class="px-3 py-1.5 rounded-xl border border-emerald-500 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">Pulihkan</button>
                <input type="file" id="import-json-file" accept=".json,application/json" class="hidden" />
                <button type="button" id="reset-demo-btn" class="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-semibold">Hapus Data</button>
              </div>
            </div>
          </div>

          <div class="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="font-bold text-navy-900 dark:text-white text-base">Keuangan Bersama (Keluarga / Pasangan)</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">${sbUser ? `Terhubung sebagai ${escapeHtml(sbUser.user_metadata?.full_name || sbUser.email)} · Data terenkripsi &amp; tersinkronisasi` : 'Masuk ke akun Anda terlebih dahulu untuk berbagi kas dengan pasangan'}</p>
              </div>
              <div class="flex gap-2">
                <button type="button" id="open-cloud-auth-btn" class="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">${sbUser ? 'Akun Saya' : 'Masuk / Daftar'}</button>
                <button type="button" id="add-member-btn" class="px-3 py-1.5 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">+ Undang</button>
              </div>
            </div>
            <div class="space-y-2.5">
              ${sbUser ? `
                <div class="p-3.5 rounded-2xl bg-white/60 dark:bg-navy-800/60 border border-slate-200/70 dark:border-white/10 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <p class="text-xs font-bold text-navy-900 dark:text-white">Multi-Workspace (Pribadi / Keluarga / Kantor)</p>
                    <button type="button" id="create-ws-btn" class="px-2.5 py-1 rounded-lg bg-skybrand-500 text-white text-[11px] font-semibold">+ Buat Baru</button>
                  </div>
                  <div class="flex items-center gap-2">
                    <select id="ws-switcher-select" class="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-navy-900 text-xs font-semibold">
                      ${(myWorkspaces.length ? myWorkspaces : [{ id: state.workspaceId, name: currentWorkspaceName, access: sbRole }]).map(w => `<option value="${escapeHtml(w.id)}" ${w.id === state.workspaceId ? 'selected' : ''}>${escapeHtml(w.name)} (${escapeHtml(w.access)})</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="p-3.5 rounded-2xl bg-skybrand-50/60 dark:bg-skybrand-900/20 border border-skybrand-200/70 dark:border-skybrand-700/40 space-y-2.5">
                  <div>
                    <p class="text-xs font-bold text-navy-900 dark:text-white">ID &amp; Link Undangan 1-Klik</p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">Kirim link undangan ke pasangan/tim — cukup klik link untuk langsung gabung ke kas ini.</p>
                    <div class="flex flex-wrap items-center gap-2 mt-1.5">
                      <input id="my-ws-id-box" type="text" readonly value="${escapeHtml(state.workspaceId || '')}" class="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-navy-900/80 font-mono text-[11px]" />
                      <button type="button" id="copy-ws-id-btn" class="glass-pill-3d px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0">Salin ID</button>
                      <button type="button" id="copy-ws-link-btn" class="glass-btn-3d px-3 py-1.5 rounded-xl bg-skybrand-500 text-white text-xs font-semibold shrink-0">Salin Link 1-Klik</button>
                    </div>
                  </div>
                  <div class="pt-2 border-t border-skybrand-200/50 dark:border-white/10">
                    <p class="text-xs font-bold text-navy-900 dark:text-white">Gabung ke Kas Pasangan / Tim</p>
                    <div class="flex items-center gap-2 mt-1.5">
                      <input id="join-ws-input" type="text" placeholder="Tempel ID Kas Bersama dari pasangan..." class="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-navy-900/80 font-mono text-[11px]" />
                      <button type="button" id="join-ws-btn" class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shrink-0">Gabung</button>
                    </div>
                  </div>
                </div>
              ` : ''}
              ${state.familyMembers.length === 0 ? `<p class="text-xs text-slate-500 dark:text-slate-400">Belum ada anggota yang diundang. Klik <strong>+ Undang</strong> dan masukkan email pasangan Anda.</p>` : state.familyMembers.map(fm => `
                <div class="p-3.5 rounded-2xl bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/10 flex flex-col gap-2.5">
                  <div class="min-w-0">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-sm font-bold text-navy-900 dark:text-white truncate">${escapeHtml(fm.name)}</p>
                      <span class="px-2.5 py-0.5 rounded-lg bg-skybrand-500/15 text-skybrand-700 dark:text-skybrand-300 text-[11px] font-semibold shrink-0">${escapeHtml(fm.access)}</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 break-all mt-0.5">${escapeHtml(fm.email)} · ${escapeHtml(fm.role)}</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/50 dark:border-white/10">
                    <button type="button" data-edit-member="${fm.id}" class="px-2.5 py-1 rounded-lg border border-skybrand-500/60 text-skybrand-600 dark:text-skybrand-400 text-[11px] font-semibold">Ubah Akses</button>
                    <button type="button" data-wa-member="${fm.id}" class="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-semibold">Kirim WA</button>
                    <button type="button" data-del-member="${fm.id}" class="ml-auto px-2.5 py-1 rounded-lg text-rose-500 hover:bg-rose-500/10 text-[11px] font-semibold">Hapus</button>
                  </div>
                </div>`).join('')}
            </div>
          </div>
        </div>
      `;
    }

    // ==================== CHARTS (3D GLASSMORPHISM) ====================
    const shadow3DPlugin = {
      id: 'shadow3DPlugin',
      beforeDatasetDraw(chart) {
        const ctx = chart.ctx;
        ctx.save();
        ctx.shadowColor = state.theme === 'dark' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(15, 23, 42, 0.22)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 6;
      },
      afterDatasetDraw(chart) {
        chart.ctx.restore();
      }
    };

    function initChartsForTab(tab) {
      if (!window.Chart) return;
      const isDark = state.theme === 'dark';
      const gridColor = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';
      const textColor = isDark ? '#f1f5f9' : '#0f172a';

      if (tab === 'dashboard') {
        const m = computeMetrics();
        const ctx1 = document.getElementById('chart-cashflow');
        if (ctx1) {
          const c = ctx1.getContext('2d');
          const gIn = c.createLinearGradient(0, 0, 0, 240);
          gIn.addColorStop(0, '#38bdf8');
          gIn.addColorStop(1, '#0284c7');
          const gOut = c.createLinearGradient(0, 0, 0, 240);
          gOut.addColorStop(0, '#6366f1');
          gOut.addColorStop(1, '#1e3a8a');
          charts.cashflow = new Chart(ctx1, {
            type: 'bar',
            plugins: [shadow3DPlugin],
            data: {
              labels: ['Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov'],
              datasets: [
                { label: t('Pemasukan', 'Income'), data: [11200000, 12100000, 11800000, 12900000, 13400000, m.incomeTotal], backgroundColor: gIn, borderRadius: 10, borderSkipped: false },
                { label: t('Pengeluaran', 'Expense'), data: [5100000, 5600000, 4900000, 5300000, 5800000, m.expensePure], backgroundColor: gOut, borderRadius: 10, borderSkipped: false }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { labels: { color: textColor, font: { weight: '600', size: 12 } } } },
              scales: {
                x: { grid: { display: false }, ticks: { color: textColor, font: { weight: '600' } } },
                y: { grid: { color: gridColor }, ticks: { color: textColor, font: { weight: '600' } } }
              }
            }
          });
        }

        const ctx2 = document.getElementById('chart-expense-donut');
        if (ctx2) {
          const catMap = {};
          state.transactions.filter(t => t.type === 'expense' && t.category !== 'Investasi').forEach(t => {
            catMap[t.category] = (catMap[t.category] || 0) + t.amount;
          });
          charts.donut = new Chart(ctx2, {
            type: 'doughnut',
            plugins: [shadow3DPlugin],
            data: {
              labels: Object.keys(catMap),
              datasets: [{
                data: Object.values(catMap),
                backgroundColor: ['#0ea5e9', '#6366f1', '#38bdf8', '#10b981', '#f59e0b', '#64748b'],
                borderColor: isDark ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.9)',
                borderWidth: 2.5,
                hoverOffset: 8
              }]
            },
            options: {
              cutout: '62%',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, font: { size: 11, weight: '600' } } } }
            }
          });
        }
      }

      if (tab === 'reports') {
        const m = computeMetrics();
        const surplus = m.incomeTotal - m.expensePure;
        const ctxRep1 = document.getElementById('chart-report-cashflow');
        if (ctxRep1) {
          charts.repCash = new Chart(ctxRep1, {
            type: 'bar',
            plugins: [shadow3DPlugin],
            data: {
              labels: [t('Pemasukan', 'Income'), t('Pengeluaran', 'Expense'), t('Investasi', 'Investment'), t('Surplus', 'Surplus')],
              datasets: [{
                label: 'IDR',
                data: [m.incomeTotal, m.expensePure, m.investTotal, surplus],
                backgroundColor: ['#10b981', '#f43f5e', '#6366f1', surplus >= 0 ? '#0ea5e9' : '#e11d48'],
                borderRadius: 10
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { grid: { display: false }, ticks: { color: textColor, font: { weight: '600' } } },
                y: { grid: { color: gridColor }, ticks: { color: textColor, font: { weight: '600' } } }
              }
            }
          });
        }
        const ctxRep2 = document.getElementById('chart-report-cats');
        if (ctxRep2) {
          const catMap = {};
          state.transactions.filter(tx => tx.type === 'expense').forEach(tx => {
            catMap[tx.category] = (catMap[tx.category] || 0) + tx.amount;
          });
          const labels = Object.keys(catMap);
          charts.repCats = new Chart(ctxRep2, {
            type: 'doughnut',
            plugins: [shadow3DPlugin],
            data: {
              labels: labels.length ? labels : [t('Belum ada data', 'No data yet')],
              datasets: [{
                data: labels.length ? Object.values(catMap) : [1],
                backgroundColor: labels.length ? ['#0ea5e9', '#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#64748b'] : ['#94a3b8'],
                borderColor: isDark ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.9)',
                borderWidth: 2.5,
                hoverOffset: 8
              }]
            },
            options: {
              cutout: '60%',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, font: { size: 11, weight: '600' } } } }
            }
          });
        }
      }

      if (tab === 'investments') {
        const ctxInv = document.getElementById('chart-inv-donut');
        if (ctxInv) {
          charts.inv = new Chart(ctxInv, {
            type: 'doughnut',
            plugins: [shadow3DPlugin],
            data: {
              labels: state.investments.map(i => i.category),
              datasets: [{
                data: state.investments.map(i => i.currentValue),
                backgroundColor: ['#0ea5e9', '#6366f1', '#10b981', '#38bdf8', '#f59e0b'],
                borderColor: isDark ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.9)',
                borderWidth: 2.5,
                hoverOffset: 8
              }]
            },
            options: {
              cutout: '62%',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, font: { size: 11, weight: '600' } } } }
            }
          });
        }
      }
    }

    function enhanceGlassSelects(container) {
      if (!container) return;
      container.querySelectorAll('select').forEach(sel => {
        if (sel.dataset.glassEnhanced === '1') return;
        sel.dataset.glassEnhanced = '1';
        sel.classList.add('sr-only');
        const wrap = document.createElement('div');
        wrap.className = 'relative w-full';
        sel.parentNode.insertBefore(wrap, sel);
        wrap.appendChild(sel);

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/75 dark:bg-navy-800/80 backdrop-blur-md text-left text-sm flex items-center justify-between gap-2 text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-skybrand-400 transition';
        const labelSpan = document.createElement('span');
        labelSpan.className = 'truncate';
        const syncLabel = () => {
          const opt = sel.options[sel.selectedIndex];
          labelSpan.textContent = opt ? opt.textContent : 'Pilih...';
        };
        syncLabel();
        const chev = document.createElement('span');
        chev.className = 'text-xs text-slate-400 shrink-0';
        chev.textContent = '▾';
        trigger.appendChild(labelSpan);
        trigger.appendChild(chev);

        const menu = document.createElement('div');
        menu.className = 'hidden absolute left-0 right-0 mt-1.5 z-50 max-h-52 overflow-y-auto rounded-2xl border border-white/60 dark:border-white/15 bg-white/95 dark:bg-navy-900/95 backdrop-blur-2xl shadow-2xl p-1.5 space-y-0.5';

        const buildOpts = () => {
          menu.innerHTML = '';
          Array.from(sel.options).forEach((opt, idx) => {
            const item = document.createElement('button');
            item.type = 'button';
            const isSel = idx === sel.selectedIndex;
            item.className = `w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition ${isSel ? 'bg-skybrand-500 text-white' : 'text-navy-900 dark:text-slate-100 hover:bg-skybrand-50 dark:hover:bg-white/10'}`;
            item.innerHTML = `<span class="truncate">${escapeHtml(opt.textContent)}</span>${isSel ? '<span>✓</span>' : ''}`;
            item.onclick = (e) => {
              e.stopPropagation();
              sel.selectedIndex = idx;
              sel.dispatchEvent(new Event('change', { bubbles: true }));
              syncLabel();
              buildOpts();
              menu.classList.add('hidden');
            };
            menu.appendChild(item);
          });
        };
        buildOpts();

        trigger.onclick = (e) => {
          e.stopPropagation();
          document.querySelectorAll('[data-glass-menu="1"]').forEach(m => { if (m !== menu) m.classList.add('hidden'); });
          buildOpts();
          menu.classList.toggle('hidden');
        };
        menu.dataset.glassMenu = '1';
        sel.addEventListener('change', () => { syncLabel(); buildOpts(); });

        wrap.appendChild(trigger);
        wrap.appendChild(menu);
      });
    }

    document.addEventListener('click', () => {
      document.querySelectorAll('[data-glass-menu="1"]').forEach(m => m.classList.add('hidden'));
    });
