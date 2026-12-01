'use strict';

// ==================== CORE FINANCIAL METRICS ====================
    function computeMetrics() {
      const cashBalance = state.accounts.reduce((s, a) => s + toIDR(a.balance || 0, a.currency || 'IDR'), 0);
      const investTotal = state.investments.reduce((s, i) => s + Number(i.currentValue || 0), 0);
      const totalDebt = state.debts.filter(d => d.kind === 'Hutang').reduce((s, d) => s + Number(d.remainingAmount || 0), 0);
      const totalReceivable = state.debts.filter(d => d.kind === 'Piutang').reduce((s, d) => s + Number(d.remainingAmount || 0), 0);
      const netWorth = cashBalance + investTotal + totalReceivable - totalDebt;

      const incomeTotal = state.transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
      const expensePure = state.transactions.filter(t => t.type === 'expense' && t.category !== 'Investasi').reduce((s, t) => s + Number(t.amount || 0), 0);
      const investFlow = state.transactions.filter(t => t.type === 'expense' && t.category === 'Investasi').reduce((s, t) => s + Number(t.amount || 0), 0);

      // 5 Pillars Score (0-100)
      const savingRate = incomeTotal > 0 ? Math.max(0, (incomeTotal - expensePure) / incomeTotal) : 0;
      const pSaving = Math.min(20, Math.round((savingRate / 0.30) * 20)); // ideal >= 30%

      const investRate = incomeTotal > 0 ? investFlow / incomeTotal : 0;
      const pInvest = Math.min(20, Math.round((investRate / 0.20) * 20)); // ideal >= 20%

      const monthlyNeed = Math.max(expensePure, 4000000);
      const emergencyRatio = cashBalance / (monthlyNeed * 6);
      const pEmergency = Math.min(20, Math.round(emergencyRatio * 20));

      const monthlyDebtInstallment = state.debts.filter(d => d.kind === 'Hutang').reduce((s, d) => s + Number(d.installmentAmount || 0), 0);
      const debtServiceRatio = incomeTotal > 0 ? monthlyDebtInstallment / incomeTotal : 0;
      const pDebt = debtServiceRatio <= 0.30 ? 20 : Math.max(0, Math.round(20 - ((debtServiceRatio - 0.30) / 0.40) * 20));

      let withinBudgetCount = 0;
      state.budgets.forEach(b => {
        const spent = state.transactions.filter(t => t.type === 'expense' && t.category === b.category).reduce((s, t) => s + Number(t.amount), 0);
        if (spent <= b.limit) withinBudgetCount++;
      });
      const pBudget = state.budgets.length > 0 ? Math.round((withinBudgetCount / state.budgets.length) * 20) : 20;

      const healthScore = pSaving + pInvest + pEmergency + pDebt + pBudget;
      const grade = healthScore >= 85 ? 'A' : healthScore >= 70 ? 'B' : healthScore >= 55 ? 'C' : healthScore >= 40 ? 'D' : 'E';

      return {
        cashBalance, investTotal, totalDebt, totalReceivable, netWorth,
        incomeTotal, expensePure, investFlow,
        savingRate: Math.round(savingRate * 100),
        investRate: Math.round(investRate * 100),
        debtServiceRatio: Math.round(debtServiceRatio * 100),
        healthScore, grade,
        pillars: [
          { name: 'Saving Rate', score: pSaving, max: 20, info: `${Math.round(savingRate * 100)}% dari pemasukan` },
          { name: 'Alokasi Investasi', score: pInvest, max: 20, info: `${Math.round(investRate * 100)}% dialokasikan` },
          { name: 'Dana Darurat', score: pEmergency, max: 20, info: `${(cashBalance / monthlyNeed).toFixed(1)}x pengeluaran` },
          { name: 'Rasio Cicilan', score: pDebt, max: 20, info: `${Math.round(debtServiceRatio * 100)}% dari income` },
          { name: 'Disiplin Budget', score: pBudget, max: 20, info: `${withinBudgetCount}/${state.budgets.length} kategori aman` }
        ]
      };
    }

    // ==================== AI SMART INPUT PARSER ====================
    function parseSmartInput(text) {
      const raw = (text || '').trim();
      if (!raw) return null;
      const lower = raw.toLowerCase();

      // Parse amount (prioritize explicit units like 4,5 juta / 28rb, then dotted thousands 4.500.000, then last standalone number so "Note 60 Pro 4,5 juta" -> 4.500.000)
      let amount = 0;
      const unitMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k|m)\b/);
      const dottedMatch = lower.match(/\b(\d{1,3}(?:\.\d{3})+)\b/);
      const rpMatch = lower.match(/\brp\.?\s*(\d+(?:[.,]\d+)?)\b/);
      if (unitMatch) {
        let num = parseFloat(unitMatch[1].replace(',', '.'));
        const unit = unitMatch[2];
        if (unit === 'jt' || unit === 'juta' || unit === 'm') num *= 1_000_000;
        else if (unit === 'rb' || unit === 'ribu' || unit === 'k') num *= 1_000;
        amount = Math.round(num);
      } else if (dottedMatch) {
        amount = parseInt(dottedMatch[1].replace(/\./g, ''), 10) || 0;
      } else if (rpMatch) {
        amount = Math.round(parseFloat(rpMatch[1].replace(',', '.')) || 0);
      } else {
        const allNums = [...lower.matchAll(/\b(\d+(?:[.,]\d+)?)\b/g)];
        if (allNums.length) {
          let num = parseFloat(allNums[allNums.length - 1][1].replace(',', '.'));
          if (num < 1000) num *= 1_000;
          amount = Math.round(num);
        }
      }

      // Detect type
      let type = 'expense';
      if (/\b(gaji|terima|dapat|masuk|bonus|profit|jual|dividen|freelance)\b/.test(lower)) type = 'income';
      if (/\b(transfer|pindah|topup|top up|tarik)\b/.test(lower)) type = 'transfer';

      // Detect account
      let accountId = state.accounts[0]?.id || '';
      let toAccountId = null;
      const matchedAccs = [];
      state.accounts.forEach(acc => {
        const words = acc.name.toLowerCase().split(/\s+/);
        words.forEach(w => {
          if (w.length >= 3 && lower.includes(w)) {
            const idx = lower.indexOf(w);
            if (!matchedAccs.some(m => m.acc.id === acc.id)) {
              matchedAccs.push({ acc, idx });
            }
          }
        });
      });
      matchedAccs.sort((a, b) => a.idx - b.idx);
      if (matchedAccs.length >= 1) accountId = matchedAccs[0].acc.id;
      if (type === 'transfer' && matchedAccs.length >= 2) {
        toAccountId = matchedAccs[1].acc.id;
      } else if (type === 'transfer') {
        const other = state.accounts.find(a => a.id !== accountId);
        toAccountId = other ? other.id : null;
      }

      // Detect category
      let category = type === 'income' ? 'Lainnya' : type === 'transfer' ? 'Transfer' : 'Lainnya';
      if (type === 'expense') {
        if (/\b(reksadana|bibit|saham|emas|antam|sbn|crypto|btc|invest)\b/.test(lower)) category = 'Investasi';
        else if (/\b(kopi|makan|minum|bakso|nasi|resto|cafe|sarapan|dinner|lunch)\b/.test(lower)) category = 'Makanan & Minuman';
        else if (/\b(bensin|pertamax|gojek|grab|tol|parkir|kereta|mrt|ojek)\b/.test(lower)) category = 'Transportasi';
        else if (/\b(wifi|biznet|listrik|pln|air|pdam|pulsa|kuota|internet)\b/.test(lower)) category = 'Tagihan & Utilitas';
        else if (/\b(spotify|netflix|bioskop|game|youtube|icloud)\b/.test(lower)) category = 'Hiburan & Langganan';
        else if (/\b(servis|oli|pajak|stnk|bengkel|cuci)\b/.test(lower)) category = 'Perawatan Aset';
        else if (/\b(belanja|indomaret|alfamart|supermarket|baju|tokopedia|shopee)\b/.test(lower)) category = 'Belanja & Kebutuhan';
        else if (/\b(obat|dokter|apotek|vitamin|rs|klinik)\b/.test(lower)) category = 'Kesehatan';
      } else if (type === 'income') {
        if (/\b(gaji|honor)\b/.test(lower)) category = 'Gaji & Honor';
        else if (/\b(profit|jual|usaha|bisnis|order)\b/.test(lower)) category = 'Usaha Sampingan';
        else if (/\b(dividen|bunga|kupon)\b/.test(lower)) category = 'Dividen & Bunga';
        else if (/\b(bonus|thr)\b/.test(lower)) category = 'Bonus';
      }

      // Detect Kredit / Hutang / Piutang
      const isDebt = /\b(kredit|cicilan|cicil|angsuran|tenor|paylater|hutang|utang|ngutang|pinjam|pinjaman|piutang|dipinjam|pinjami)\b/.test(lower);
      if (isDebt) {
        const debtKind = /\b(piutang|dipinjam|pinjami|kasih pinjam|ngutangin)\b/.test(lower) ? 'Piutang' : 'Hutang';
        const tenorMatch = lower.match(/tenor\s*(\d+)\s*(?:bulan|bln|x|kali)?/) || lower.match(/(\d+)\s*(?:bulan|bln|x\s*cicilan)\b/);
        const tenorMonths = Math.max(1, tenorMatch ? parseInt(tenorMatch[1], 10) : 1);
        const installmentAmount = amount > 0 ? Math.round(amount / tenorMonths) : 0;

        const monthMap = {
          januari: 1, jan: 1, februari: 2, feb: 2, maret: 3, mar: 3, april: 4, apr: 4,
          mei: 5, juni: 6, jun: 6, juli: 7, jul: 7, agustus: 8, agu: 8, ags: 8,
          september: 9, sep: 9, oktober: 10, okt: 10, november: 11, nov: 11, desember: 12, des: 12
        };
        let dueDate = '';
        const dateMatch = lower.match(/(?:tempo|jatuh tempo|jt|tgl|tanggal)?\s*(\d{1,2})\s+(januari|jan|februari|feb|maret|mar|april|apr|mei|juni|jun|juli|jul|agustus|agu|ags|september|sep|oktober|okt|november|nov|desember|des)(?:\s+(\d{4}))?\b/);
        if (dateMatch) {
          const day = Math.min(31, Math.max(1, parseInt(dateMatch[1], 10)));
          const month = monthMap[dateMatch[2]] || 12;
          const now = new Date();
          let year = dateMatch[3] ? parseInt(dateMatch[3], 10) : now.getFullYear();
          const candidate = new Date(year, month - 1, day);
          if (!dateMatch[3] && candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
            year += 1;
          }
          dueDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        } else {
          const d = new Date();
          d.setMonth(d.getMonth() + 1);
          dueDate = d.toISOString().slice(0, 10);
        }

        let counterparty = debtKind === 'Piutang' ? 'Peminjam' : 'Kredit / PayLater';
        if (/\bkredivo\b/.test(lower)) counterparty = 'Kredivo';
        else if (/\bspaylater\b/.test(lower)) counterparty = 'SPayLater';
        else if (/\bakulaku\b/.test(lower)) counterparty = 'Akulaku';
        else if (/\bgopaylater\b/.test(lower)) counterparty = 'GoPayLater';
        else if (/\bkartu kredit\b/.test(lower)) counterparty = 'Kartu Kredit';
        else if (matchedAccs.length > 0) counterparty = matchedAccs[0].acc.name;

        let debtName = raw
          .replace(/\b(via|pakai|dengan)\s+(kredit|paylater|cicilan)\b/gi, '')
          .replace(/\b(harga|senilai|sebesar|nominal)\b/gi, '')
          .replace(/(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k|m)?\b/gi, '')
          .replace(/\b(dan|tenor\s*\d*\s*(?:bulan|bln|x|kali)?|(?:jatuh\s*)?tempo(?:\s+tgl|\s+tanggal)?\s*\d*\s*[a-z]*)\b/gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (!debtName || debtName.length < 3) debtName = raw;

        return { isDebt: true, debtKind, debtName, counterparty, amount, tenorMonths, installmentAmount, dueDate, accountId, note: raw };
      }

      // Bills Context Routing (Tab Tagihan & Rutin)
      const isBillsTab = state.activeTab === 'bills';
      const isAlreadyPaid = /\b(sudah bayar|lunas|dibayar)\b/.test(lower);
      if (isBillsTab && !isAlreadyPaid) {
        let billName = raw
          .replace(/(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k|m)?\b/gi, '')
          .replace(/\b(via|pakai|dari|tagihan|bayar|rutin|langganan|jatuh\s*tempo|tempo|tgl|tanggal)\b/gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (!billName || billName.length < 2) billName = 'Tagihan Rutin';
        const d = new Date();
        d.setMonth(d.getMonth() + 1);
        const dueDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return { isBill: true, isBusiness: false, isDebt: false, billName, amount, dueDate, accountId, category: 'Tagihan & Utilitas', note: raw };
      }

      // Business Context Routing (Tab Bisnis or explicit business keywords)
      const isBizTab = state.activeTab === 'business';
      const isExplicitBiz = /\b(omzet|hpp|modal bisnis|kulak|kulakan)\b/.test(lower);
      if (isBizTab || isExplicitBiz) {
        let bizKind = 'hpp';
        if (/\b(omzet|jual|penjualan|terjual|laku|order|pendapatan|masuk)\b/.test(lower)) bizKind = 'omzet';
        else if (/\b(operasional|ops|iklan|ads|ongkir|packing|listrik|wifi|sewa|gaji)\b/.test(lower)) bizKind = 'ops';
        else bizKind = 'hpp';
        const bizLabel = bizKind === 'omzet' ? 'Omzet / Penjualan' : bizKind === 'ops' ? 'Biaya Operasional' : 'Modal / HPP';
        return { isBusiness: true, isDebt: false, bizKind, bizLabel, item: raw, amount, accountId, note: raw };
      }

      return { isDebt: false, isBusiness: false, type, amount, accountId, toAccountId, category, note: raw };
    }

    // ==================== MUTATIONS ====================
    function addTransaction({ date, type, amount, category, accountId, toAccountId, note }) {
      const amt = Number(amount);
      if (!amt || amt <= 0) {
        showToast('Nominal harus lebih dari 0', 'error');
        return false;
      }
      const acc = state.accounts.find(a => a.id === accountId);
      if (!acc) return false;

      if (type === 'income') {
        acc.balance += amt;
      } else if (type === 'expense') {
        acc.balance -= amt;
      } else if (type === 'transfer') {
        const toAcc = state.accounts.find(a => a.id === toAccountId);
        if (!toAcc || toAcc.id === acc.id) {
          showToast('Pilih akun tujuan transfer yang berbeda', 'error');
          return false;
        }
        acc.balance -= amt;
        toAcc.balance += amt;
      }

      state.transactions.unshift({
        id: 'tx-' + Date.now(),
        date: date || todayISO(),
        type,
        amount: amt,
        category,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        note: note || category,
        updatedAt: Date.now()
      });
      const verb = type === 'income' ? 'Pemasukan' : type === 'transfer' ? 'Transfer' : 'Pengeluaran';
      logActivity('Transaksi', `${verb} ${formatRp(amt)} (${note || category}) di ${acc.name}`);
      saveState();
      return true;
    }

    function editTransaction(txId, updated) {
      if (isReadOnly()) { showToast('Mode Hanya Lihat — tidak dapat mengubah transaksi', 'error'); return false; }
      const tx = state.transactions.find(t => t.id === txId);
      if (!tx) return false;
      const newAmt = Number(updated.amount);
      if (!newAmt || newAmt <= 0) { showToast('Nominal harus lebih dari 0', 'error'); return false; }
      const newAcc = state.accounts.find(a => a.id === updated.accountId);
      if (!newAcc) { showToast('Akun tidak ditemukan', 'error'); return false; }
      if (updated.type === 'transfer' && (!updated.toAccountId || updated.toAccountId === updated.accountId)) {
        showToast('Akun tujuan transfer harus berbeda', 'error');
        return false;
      }

      // Reverse old balance effect
      const oldAcc = state.accounts.find(a => a.id === tx.accountId);
      if (oldAcc) {
        if (tx.type === 'income') oldAcc.balance -= tx.amount;
        else if (tx.type === 'expense') oldAcc.balance += tx.amount;
        else if (tx.type === 'transfer') {
          oldAcc.balance += tx.amount;
          const oldTo = state.accounts.find(a => a.id === tx.toAccountId);
          if (oldTo) oldTo.balance -= tx.amount;
        }
      }

      // Apply new balance effect
      if (updated.type === 'income') newAcc.balance += newAmt;
      else if (updated.type === 'expense') newAcc.balance -= newAmt;
      else if (updated.type === 'transfer') {
        newAcc.balance -= newAmt;
        const newTo = state.accounts.find(a => a.id === updated.toAccountId);
        if (newTo) newTo.balance += newAmt;
      }

      tx.date = updated.date || tx.date;
      tx.type = updated.type;
      tx.amount = newAmt;
      tx.category = updated.category || tx.category;
      tx.accountId = updated.accountId;
      tx.toAccountId = updated.type === 'transfer' ? updated.toAccountId : null;
      tx.note = updated.note || updated.category;
      tx.updatedAt = Date.now();
      logActivity('Transaksi', `Mengedit transaksi "${tx.note}" (${formatRp(tx.amount)})`);
      saveState();
      return true;
    }

    function deleteTransaction(txId) {
      if (isReadOnly()) { showToast('Mode Hanya Lihat — tidak dapat menghapus transaksi', 'error'); return; }
      const idx = state.transactions.findIndex(t => t.id === txId);
      if (idx === -1) return;
      const tx = state.transactions[idx];
      const acc = state.accounts.find(a => a.id === tx.accountId);
      if (acc) {
        if (tx.type === 'income') acc.balance -= tx.amount;
        else if (tx.type === 'expense') acc.balance += tx.amount;
        else if (tx.type === 'transfer') {
          acc.balance += tx.amount;
          const toAcc = state.accounts.find(a => a.id === tx.toAccountId);
          if (toAcc) toAcc.balance -= tx.amount;
        }
      }
      state.transactions.splice(idx, 1);
      if (!Array.isArray(state.deletedIds)) state.deletedIds = [];
      state.deletedIds.push(tx.id);
      if (state.deletedIds.length > 200) state.deletedIds = state.deletedIds.slice(-200);
      logActivity('Transaksi', `Menghapus transaksi "${tx.note}" (${formatRp(tx.amount)})`);
      saveState();
      showToast('Transaksi dihapus & saldo disesuaikan');
      render();
    }

    function confirmDeleteTransaction(txId) {
      if (isReadOnly()) return showToast('Mode Hanya Lihat — akses dibatasi', 'error');
      const tx = state.transactions.find(t => t.id === txId);
      if (!tx) return;
      openModal(`
        <div class="space-y-3 text-sm">
          <div class="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
            <i data-lucide="alert-triangle" class="w-5 h-5 shrink-0"></i>
            <h3 class="text-base font-bold">Hapus Transaksi?</h3>
          </div>
          <p class="text-xs text-slate-600 dark:text-slate-300">Transaksi <strong>${escapeHtml(tx.note)}</strong> (${formatRp(tx.amount)} · ${tx.date}) akan dihapus dan saldo akun otomatis disesuaikan.</p>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="del-tx-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
            <button type="button" id="del-tx-confirm" class="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold">Ya, Hapus</button>
          </div>
        </div>
      `);
      document.getElementById('del-tx-cancel').onclick = closeModal;
      document.getElementById('del-tx-confirm').onclick = () => {
        closeModal();
        deleteTransaction(txId);
      };
    }

    // ==================== I18N & AUTO-TRANSLATE ENGINE ====================
    function t(idText, enText) {
      return state.lang === 'en' ? enText : idText;
    }

    const EN_EXACT = {
      'Saldo Terlihat': 'Balance Visible', 'Saldo Tersembunyi': 'Balance Hidden',
      'Panduan': 'Guide', 'Panduan Penggunaan': 'User Guide', 'Catat Transaksi': 'Add Transaction',
      'Masuk': 'Sign In', 'Masuk Akun': 'Sign In', 'Keluar': 'Sign Out',
      'Total Kekayaan Bersih': 'Total Net Worth', 'Kas + Investasi + Piutang − Hutang': 'Cash + Investments + Receivables − Debts',
      'Total Pemasukan': 'Total Income', 'Total Pengeluaran': 'Total Expenses',
      'Tidak termasuk transfer & investasi': 'Excludes transfers & investments',
      'Portofolio Investasi': 'Investment Portfolio', 'Skor Kesehatan Finansial': 'Financial Health Score',
      'Analisis otomatis 5 pilar keuangan pribadi': 'Automatic 5-pillar personal finance analysis',
      'Agenda Terdekat': 'Upcoming Bills & Tasks', 'Gabungan Jatuh Tempo': 'Combined Due Dates',
      'Tren Arus Kas (6 Bulan)': 'Cashflow Trend (6 Months)', 'Komposisi Pengeluaran': 'Expense Breakdown',
      'Catat Otomatis': 'Auto Record', 'Scan Struk': 'Scan Receipt',
      'Semua': 'All', 'Keluar': 'Expense', 'Transfer': 'Transfer',
      'Semua Tgl': 'All Dates', 'Bulan Ini': 'This Month', 'Bulan Lalu': 'Last Month', 'Custom': 'Custom',
      'Import CSV': 'Import CSV', 'Split Bill': 'Split Bill', 'Tambah Manual': 'Add Manual',
      'Disiplin Budget': 'Budget Discipline', 'Atur Limit': 'Set Limit',
      'Transaksi': 'Transactions', 'AI & PDF': 'AI & PDF', 'Catat Transaksi': 'Add Transaction',
      'Total Saldo Likuid': 'Total Liquid Balance', 'Transfer Antar Akun': 'Transfer Between Accounts',
      '+ Tambah Akun': '+ Add Account', 'Edit Saldo': 'Edit Balance', 'Hapus': 'Delete',
      'Total Beban Tagihan & Langganan Rutin': 'Total Monthly Recurring Bills', '+ Tambah Tagihan': '+ Add Bill',
      'Catat 1-Klik & Majukan Jadwal': '1-Click Pay & Advance Schedule',
      '+ Tambah Jadwal / Dana': '+ Add Schedule / Fund', '+ Tambah Instrumen': '+ Add Instrument',
      'Alokasi Aset Investasi': 'Investment Asset Allocation', 'Total Sisa Hutang / Cicilan': 'Total Remaining Debts',
      'Total Piutang (Hak Tagih)': 'Total Receivables', '+ Tambah Catatan': '+ Add Record',
      'Bayar Cicilan (Update Kas)': 'Pay Installment (Update Cash)', 'Terima Pembayaran': 'Receive Payment',
      'Pusat Laporan & 4-Level Analisis AI': 'Report Center & 4-Level AI Analysis',
      'Export data ke Excel (CSV) atau cetak Laporan PDF profesional': 'Export to Excel (.XLS/.CSV) or print professional PDF Report',
      'Cetak / Laporan PDF': 'Print / PDF Report', 'Laporan Laba/Rugi Bulanan & Rekap Pajak UMKM': 'Monthly Profit/Loss & SME Tax Summary',
      'Estimasi PPh Final UMKM 0,5% (PP 55/2022) berdasarkan omzet bulan terpilih': 'Estimated 0.5% SME Final Tax (PP 55/2022) based on selected month revenue',
      'Catatan Pajak (PP 55/2022):': 'Tax Note (PP 55/2022):',
      'UMKM Orang Pribadi dengan total omzet bruto ≤ Rp500 juta/tahun bebas PPh Final 0,5%. Nilai di atas adalah simulasi tarif bila melebihi batas PTKP omzet.': 'Individual MSMEs with gross revenue ≤ Rp500M/year are exempt from 0.5% Final Tax. Above is a tariff simulation if exceeding the threshold.',
      '1. Analisis Deskriptif': '1. Descriptive Analysis', 'Apa yang Terjadi Saat Ini': 'What Is Happening Now',
      '2. Analisis Diagnostik': '2. Diagnostic Analysis', 'Mengapa Kondisi Ini Terjadi': 'Why This Is Happening',
      '3. Analisis Prediktif': '3. Predictive Analysis', 'Proyeksi 6 Bulan ke Depan': '6-Month Projection',
      '4. Analisis Preskriptif': '4. Prescriptive Analysis', 'Rekomendasi Langkah Nyata': 'Actionable Recommendations',
      'Grafik Ringkasan Pemasukan, Pengeluaran & Surplus': 'Income, Expense & Surplus Summary Chart',
      'Distribusi Kategori Pengeluaran': 'Expense Category Distribution',
      'Catatan Kas Bisnis': 'Business Cash Ledger', 'Terpisah dari arus kas pribadi hingga Anda menarik profit': 'Separated from personal cashflow until you withdraw profit',
      'Tarik Profit ke Kas Pribadi': 'Withdraw Profit to Personal', '+ Catat Bisnis': '+ Record Business',
      'Keuangan Bersama (Keluarga / Pasangan)': 'Shared Finance (Family / Partner)',
      'Keamanan, Tema & Privasi': 'Security, Theme & Privacy', 'Mode Malam (Dark Mode)': 'Dark Mode',
      'Ganti Mode': 'Switch Mode', 'Kunci PIN Keamanan': 'Security PIN Lock', 'Ubah PIN': 'Change PIN',
      'Kurs Multi-Mata Uang': 'Multi-Currency Rates', 'Ubah Kurs': 'Edit Rates',
      'Pembaruan Aplikasi': 'App Updates', 'Cek Pembaruan': 'Check Update',
      'Data & Cadangan Pribadi': 'Personal Data & Backup', 'Ekspor File': 'Export File',
      'Pulihkan': 'Restore', 'Hapus Data': 'Clear Data', 'Akun Saya': 'My Account',
      'Edit Profil': 'Edit Profile', 'Batal': 'Cancel', 'Simpan': 'Save', 'Ya, Hapus': 'Yes, Delete',
      'Makanan & Minuman': 'Food & Beverage', 'Transportasi': 'Transportation',
      'Tagihan & Utilitas': 'Bills & Utilities', 'Belanja & Kebutuhan': 'Shopping & Needs',
      'Hiburan & Langganan': 'Entertainment & Subscriptions', 'Kesehatan': 'Health',
      'Investasi': 'Investment', 'Cicilan & Hutang': 'Installments & Debts',
      'Perawatan Aset': 'Asset Maintenance', 'Lainnya': 'Others',
      'Gaji & Honor': 'Salary & Wages', 'Usaha Sampingan': 'Business Income',
      'Dividen & Bunga': 'Dividends & Interest', 'Piutang Masuk': 'Receivables Collected',
      'Dompet Tunai': 'Cash Wallet',
      'Personal, Family & UMKM': 'Personal, Family & MSME',
      'Keuangan Personal, Keluarga & UMKM': 'Personal, Family & MSME Finance',
      'Malam': 'Dark', 'Terang': 'Light', 'Contoh:': 'Example:',
      'Menabung': 'Savings', 'Penuh': 'Full', 'Pemilik': 'Owner',
      'Tidak ada transaksi': 'No transactions yet',
      'Belum ada data': 'No data yet',
      'Cetak PDF': 'Print PDF', 'Ringkasan': 'Summary', 'Bulan': 'Month',
      'Alokasi Investasi': 'Investment Allocation', 'Dana Darurat': 'Emergency Fund',
      'Rasio Cicilan': 'Debt Ratio', 'Hari Ini': 'Today',
      'Tambah ke Kalender (.ICS)': 'Add to Calendar (.ICS)',
      'Ketik transaksi... (misal: Makan siang 45rb pakai GoPay)': 'Type transaction... (e.g., Lunch 45rb via GoPay)',
      'Bisnis': 'Business', 'Bisnis & Usaha': 'Business & Ventures',
      'Tagihan': 'Bills', 'Hutang': 'Debts', 'Piutang': 'Receivables',
      'Laporan': 'Reports', 'Pengaturan': 'Settings', 'Akun': 'Accounts',
      'Aset': 'Assets', 'Tabungan': 'Savings', 'Profil': 'Profile',
      '+ Buat Baru': '+ Create New',
      'Tempel ID Kas Bersama dari pasangan...': 'Paste Partner\'s Shared Cash ID...'
    };

    const TR_SKIP_RE = /^(Hikami(\s+Cashflow)?|©\s*HIKAMI-DEV.*|HIKAMI-DEV|Light|Dark|ID|EN|Rp|USD|SGD|IDR|AES-|HTTP|PDF|CSV|XLS|BCA|BRI|BNI|Mandiri|GoPay|OVO|Dana|QRIS|ShopeePay|AI Smart Input.*)$/i;
    const TR_CACHE_KEY = 'hc_tr_cache_v2';
    try { localStorage.removeItem('hc_tr_cache'); } catch (e) {}
    const _trCache = (() => {
      try {
        const raw = JSON.parse(localStorage.getItem(TR_CACHE_KEY) || '{}');
        let dirty = false;
        for (const k of Object.keys(raw)) {
          const v = String(raw[k] || '');
          if (!v || /MYMEMORY|WARNING|USAGELIMITS|QUERY LENGTH|https?:\/\//i.test(v) || TR_SKIP_RE.test(k)) {
            delete raw[k];
            dirty = true;
          }
        }
        if (dirty) localStorage.setItem(TR_CACHE_KEY, JSON.stringify(raw));
        return raw;
      } catch (e) { return {}; }
    })();
    const _trPending = new Set();
    let _trRemoteDisabled = false;

    function queueAutoTranslate(orig) {
      const s = String(orig || '').trim();
      if (_trRemoteDisabled || !s || s.length < 3 || s.length > 260 || /^[0-9Rp$.,+\-:%\s/·•()]+$/.test(s)) return;
      if (TR_SKIP_RE.test(s) || EN_EXACT[s] || _trCache[s] || _trPending.has(s) || !navigator.onLine) return;
      _trPending.add(s);
      fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=id&tl=en&dt=t&q=${encodeURIComponent(s)}`)
        .then(r => { if (!r.ok) throw new Error('tr'); return r.json(); })
        .then(d => {
          const tr = Array.isArray(d?.[0]) ? d[0].map(p => p?.[0] || '').join('').trim() : '';
          if (
            tr &&
            tr.toLowerCase() !== s.toLowerCase() &&
            !/MYMEMORY|WARNING|USAGELIMITS|https?:\/\//i.test(tr) &&
            !(tr.includes('?') && !s.includes('?')) &&
            tr.length < s.length * 3 + 40
          ) {
            _trCache[s] = tr;
            try { localStorage.setItem(TR_CACHE_KEY, JSON.stringify(_trCache)); } catch (e) {}
            if (state.lang === 'en') translateDOM(document.body);
          }
        })
        .catch(() => { _trRemoteDisabled = true; })
        .finally(() => _trPending.delete(s));
    }

    function translateTextString(txt) {
      const trimmed = txt.trim();
      if (!trimmed || TR_SKIP_RE.test(trimmed)) return null;
      if (EN_EXACT[trimmed]) return txt.replace(trimmed, EN_EXACT[trimmed]);
      if (_trCache[trimmed] && !/MYMEMORY|WARNING|USAGELIMITS/i.test(_trCache[trimmed])) return txt.replace(trimmed, _trCache[trimmed]);
      // Queue background auto-translation for new Indonesian user phrases
      if (/[a-zA-Z]{3,}/.test(trimmed)) {
        queueAutoTranslate(trimmed);
      }
      return null;
    }

    function translateDOM(root) {
      if (!root) return;
      if (state.lang !== 'en') {
        root.querySelectorAll('[data-orig-title], [data-orig-aria-label]').forEach(el => {
          const ot = el.getAttribute('data-orig-title');
          if (ot) el.setAttribute('title', ot);
          const oa = el.getAttribute('data-orig-aria-label');
          if (oa) el.setAttribute('aria-label', oa);
        });
        return;
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let node;
      while ((node = walker.nextNode())) {
        const p = node.parentElement;
        if (!p || ['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'SELECT'].includes(p.tagName)) continue;
        const rep = translateTextString(node.nodeValue || '');
        if (rep !== null) node.nodeValue = rep;
      }
      root.querySelectorAll('input[placeholder]').forEach(inp => {
        const ph = inp.getAttribute('placeholder');
        if (ph && EN_EXACT[ph]) inp.setAttribute('placeholder', EN_EXACT[ph]);
      });
      root.querySelectorAll('[title], [aria-label]').forEach(el => {
        ['title', 'aria-label'].forEach(attr => {
          const val = el.getAttribute(attr);
          if (val && EN_EXACT[val]) {
            if (!el.getAttribute('data-orig-' + attr)) el.setAttribute('data-orig-' + attr, val);
            el.setAttribute(attr, EN_EXACT[val]);
          }
        });
      });
    }

    const I18N_NAV = {
      id: {
        dashboard: 'Dashboard', transactions: 'Transaksi & Budget', accounts: 'Multi-Akun',
        bills: 'Tagihan & Rutin', assets: 'Aset & Sinking Fund', investments: 'Portofolio Investasi',
        debts: 'Hutang & Piutang', reports: 'Laporan & AI Analisis', business: 'Bisnis',
        settings: 'Pengaturan & Keamanan'
      },
      en: {
        dashboard: 'Dashboard', transactions: 'Transactions & Budget', accounts: 'Multi-Accounts',
        bills: 'Bills & Recurring', assets: 'Assets & Sinking Fund', investments: 'Investments',
        debts: 'Debts & Receivables', reports: 'Reports & AI Analysis', business: 'Business',
        settings: 'Settings & Security'
      }
    };

    const I18N_SHORT = {
      id: {
        dashboard: 'Dashboard', transactions: 'Transaksi', accounts: 'Multi-Akun',
        bills: 'Tagihan', assets: 'Aset', investments: 'Investasi',
        debts: 'Hutang', reports: 'Laporan', business: 'Bisnis',
        settings: 'Pengaturan'
      },
      en: {
        dashboard: 'Dashboard', transactions: 'Transactions', accounts: 'Accounts',
        bills: 'Bills', assets: 'Assets', investments: 'Invest',
        debts: 'Debts', reports: 'Reports', business: 'Business',
        settings: 'Settings'
      }
    };

    function updateCapsuleToggles() {
      const curLang = state.lang || 'id';
      const curTheme = state.theme || 'light';
      document.querySelectorAll('.lang-cap-btn').forEach(b => {
        const act = b.dataset.setLang === curLang;
        b.className = 'lang-cap-btn px-2.5 py-1 rounded-full transition ' + (act
          ? 'bg-skybrand-500 text-white shadow-sm'
          : 'text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white');
      });
      document.querySelectorAll('.theme-cap-btn').forEach(b => {
        const act = b.dataset.setTheme === curTheme;
        b.className = 'theme-cap-btn px-2.5 py-1 rounded-full transition flex items-center gap-1 ' + (act
          ? 'bg-skybrand-500 text-white shadow-sm'
          : 'text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white');
      });
    }

    // ==================== CUSTOM GLASS DATE & MONTH PICKER ====================
    const ID_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    function formatDisplayDate(iso) {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Pilih Tanggal';
      const [y, m, d] = iso.split('-').map(Number);
      return `${d} ${ID_MONTHS_SHORT[m - 1] || m} ${y}`;
    }
    function formatDisplayMonth(ym) {
      if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return 'Pilih Bulan';
      const [y, m] = ym.split('-').map(Number);
      return `${ID_MONTHS[m - 1] || m} ${y}`;
    }

    function openGlassPickerPopover(innerHtml) {
      let pop = document.getElementById('hc-glass-picker-pop');
      if (pop) pop.remove();
      pop = document.createElement('div');
      pop.id = 'hc-glass-picker-pop';
      pop.className = 'fixed inset-0 z-[70] bg-navy-950/55 backdrop-blur-md flex items-center justify-center p-4';
      pop.innerHTML = `<div class="glass-surface bg-white/85 dark:bg-navy-900/85 border border-white/70 dark:border-white/15 rounded-3xl shadow-2xl max-w-xs w-full p-4 space-y-3 text-navy-900 dark:text-white">${innerHtml}</div>`;
      document.body.appendChild(pop);
      pop.onclick = (e) => { if (e.target === pop) pop.remove(); };
      if (window.lucide) lucide.createIcons();
      return pop;
    }

    function openGlassDatePicker(currentISO, onPick) {
      const base = (currentISO && /^\d{4}-\d{2}-\d{2}$/.test(currentISO)) ? currentISO : todayISO();
      let [viewY, viewM] = base.split('-').map(Number);
      const renderCal = () => {
        const firstDay = new Date(viewY, viewM - 1, 1).getDay(); // 0=Sun
        const startOffset = (firstDay + 6) % 7; // Mon=0
        const daysInMonth = new Date(viewY, viewM, 0).getDate();
        let cells = '';
        for (let i = 0; i < startOffset; i++) cells += '<div></div>';
        for (let d = 1; d <= daysInMonth; d++) {
          const iso = `${viewY}-${String(viewM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const isSel = iso === currentISO;
          const isToday = iso === todayISO();
          cells += `<button type="button" data-pick-iso="${iso}" class="h-8 w-8 mx-auto rounded-full text-xs font-semibold transition flex items-center justify-center ${
            isSel ? 'bg-skybrand-500 text-white shadow-md' : isToday ? 'border border-skybrand-400 text-skybrand-600 dark:text-skybrand-300' : 'hover:bg-skybrand-500/15'
          }">${d}</button>`;
        }
        const pop = openGlassPickerPopover(`
          <div class="flex items-center justify-between">
            <button type="button" id="gdp-prev" class="p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
            <span class="text-sm font-bold">${ID_MONTHS[viewM - 1]} ${viewY}</span>
            <button type="button" id="gdp-next" class="p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
          </div>
          <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-700 dark:text-slate-200">
            <span>Sn</span><span>Sl</span><span>Rb</span><span>Km</span><span>Jm</span><span>Sb</span><span>Mg</span>
          </div>
          <div class="grid grid-cols-7 gap-1 text-center">${cells}</div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-white/10">
            <button type="button" id="gdp-today" class="text-xs font-semibold text-skybrand-600 dark:text-skybrand-400 hover:underline">Hari Ini</button>
            <button type="button" id="gdp-close" class="px-3 py-1 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold">Tutup</button>
          </div>
        `);
        pop.querySelector('#gdp-prev').onclick = () => { viewM--; if (viewM < 1) { viewM = 12; viewY--; } renderCal(); };
        pop.querySelector('#gdp-next').onclick = () => { viewM++; if (viewM > 12) { viewM = 1; viewY++; } renderCal(); };
        pop.querySelector('#gdp-today').onclick = () => { pop.remove(); onPick(todayISO()); };
        pop.querySelector('#gdp-close').onclick = () => pop.remove();
        pop.querySelectorAll('[data-pick-iso]').forEach(b => {
          b.onclick = () => { pop.remove(); onPick(b.dataset.pickIso); };
        });
      };
      renderCal();
    }

    function openGlassMonthPicker(currentYM, onPick) {
      const base = (currentYM && /^\d{4}-\d{2}$/.test(currentYM)) ? currentYM : todayISO().slice(0, 7);
      let [viewY, selM] = base.split('-').map(Number);
      const renderMonths = () => {
        const btns = ID_MONTHS_SHORT.map((mName, idx) => {
          const mNum = idx + 1;
          const ym = `${viewY}-${String(mNum).padStart(2, '0')}`;
          const isSel = ym === currentYM;
          return `<button type="button" data-pick-ym="${ym}" class="py-2 rounded-xl text-xs font-semibold transition ${
            isSel ? 'bg-skybrand-500 text-white shadow-md' : 'bg-white/50 dark:bg-white/5 hover:bg-skybrand-500/15 border border-slate-200/60 dark:border-white/10'
          }">${mName}</button>`;
        }).join('');
        const pop = openGlassPickerPopover(`
          <div class="flex items-center justify-between">
            <button type="button" id="gmp-prev" class="p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
            <span class="text-sm font-bold">Tahun ${viewY}</span>
            <button type="button" id="gmp-next" class="p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
          </div>
          <div class="grid grid-cols-3 gap-2">${btns}</div>
          <div class="flex justify-end pt-2 border-t border-slate-200/60 dark:border-white/10">
            <button type="button" id="gmp-close" class="px-3 py-1 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold">Tutup</button>
          </div>
        `);
        pop.querySelector('#gmp-prev').onclick = () => { viewY--; renderMonths(); };
        pop.querySelector('#gmp-next').onclick = () => { viewY++; renderMonths(); };
        pop.querySelector('#gmp-close').onclick = () => pop.remove();
        pop.querySelectorAll('[data-pick-ym]').forEach(b => {
          b.onclick = () => { pop.remove(); onPick(b.dataset.pickYm); };
        });
      };
      renderMonths();
    }

    function enhanceGlassDateInputs(container) {
      if (!container) return;
      container.querySelectorAll('input[type="date"], input[type="month"]').forEach(inp => {
        if (inp.dataset.glassDateBound === '1') return;
        inp.dataset.glassDateBound = '1';
        const isMonth = inp.type === 'month';
        inp.classList.add('hidden');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'glass-pill-3d w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold text-left flex items-center justify-between gap-2 text-navy-900 dark:text-white';
        const syncLbl = () => {
          const val = inp.value;
          const lbl = isMonth ? formatDisplayMonth(val) : formatDisplayDate(val);
          btn.innerHTML = `<span class="truncate">${escapeHtml(lbl)}</span><i data-lucide="calendar" class="w-3.5 h-3.5 text-skybrand-500 shrink-0"></i>`;
          if (window.lucide) lucide.createIcons();
        };
        syncLbl();
        btn.onclick = () => {
          if (isMonth) {
            openGlassMonthPicker(inp.value, (ym) => {
              inp.value = ym;
              syncLbl();
              inp.dispatchEvent(new Event('change', { bubbles: true }));
            });
          } else {
            openGlassDatePicker(inp.value, (iso) => {
              inp.value = iso;
              syncLbl();
              inp.dispatchEvent(new Event('change', { bubbles: true }));
            });
          }
        };
        inp.insertAdjacentElement('afterend', btn);
      });
    }

    // ==================== ONBOARDING 3 PROFIL ====================
    function openOnboardingModal() {
      openModal(`
        <div class="space-y-4">
          <div class="text-center">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-skybrand-500/15 text-skybrand-700 dark:text-skybrand-300 text-[11px] font-bold mb-2">
              <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Setup Cepat 30 Detik
            </span>
            <h3 class="text-lg font-extrabold text-navy-900 dark:text-white">Pilih Tujuan Utama Anda</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Kami siapkan akun &amp; kategori otomatis agar Anda bisa langsung mencatat.</p>
          </div>
          <div class="grid grid-cols-1 gap-2.5 text-left">
            <button type="button" data-onboard="personal" class="glass-pill-3d p-3.5 rounded-2xl flex items-start gap-3 hover:border-skybrand-400">
              <span class="p-2.5 rounded-xl bg-skybrand-500/15 text-skybrand-600 dark:text-skybrand-300 shrink-0"><i data-lucide="wallet" class="w-5 h-5"></i></span>
              <div>
                <p class="text-sm font-bold text-navy-900 dark:text-white">Pribadi / Gajian</p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Akun Bank, E-Wallet, Dompet Tunai + Limit Budget bulanan.</p>
              </div>
            </button>
            <button type="button" data-onboard="family" class="glass-pill-3d p-3.5 rounded-2xl flex items-start gap-3 hover:border-emerald-400">
              <span class="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 shrink-0"><i data-lucide="heart-handshake" class="w-5 h-5"></i></span>
              <div>
                <p class="text-sm font-bold text-navy-900 dark:text-white">Pasangan / Rumah Tangga</p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Kas Bersama transparan + siap undang pasangan via WhatsApp.</p>
              </div>
            </button>
            <button type="button" data-onboard="business" class="glass-pill-3d p-3.5 rounded-2xl flex items-start gap-3 hover:border-amber-400">
              <span class="p-2.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 shrink-0"><i data-lucide="briefcase" class="w-5 h-5"></i></span>
              <div>
                <p class="text-sm font-bold text-navy-900 dark:text-white">Bisnis / UMKM</p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Kas Usaha terpisah, Laba/Rugi bulanan &amp; Rekap Pajak 0,5%.</p>
              </div>
            </button>
          </div>
          <div class="text-center">
            <button type="button" id="ob-skip" class="text-xs text-slate-400 hover:text-skybrand-500 underline">Lewati, mulai kosong</button>
          </div>
        </div>
      `);
      document.getElementById('ob-skip').onclick = () => { state.onboarded = true; saveState(); closeModal(); };
      document.querySelectorAll('[data-onboard]').forEach(btn => {
        btn.onclick = () => {
          const mode = btn.dataset.onboard;
          state.onboarded = true;
          if (mode === 'personal') {
            state.accounts = [
              { id: 'acc-bca', name: 'Bank Utama', type: 'Bank', balance: 0, color: '#0ea5e9', currency: 'IDR' },
              { id: 'acc-ewallet', name: 'GoPay / E-Wallet', type: 'E-Wallet', balance: 0, color: '#10b981', currency: 'IDR' },
              { id: 'acc-cash', name: 'Dompet Tunai', type: 'Cash', balance: 0, color: '#f59e0b', currency: 'IDR' }
            ];
            state.budgets = [
              { id: 'b-1', category: 'Makanan & Minuman', limit: 1500000 },
              { id: 'b-2', category: 'Transportasi', limit: 600000 }
            ];
          } else if (mode === 'family') {
            state.accounts = [
              { id: 'acc-fam', name: 'Kas Bersama', type: 'Bank', balance: 0, color: '#10b981', currency: 'IDR' },
              { id: 'acc-cash', name: 'Dompet Rumah Tangga', type: 'Cash', balance: 0, color: '#0ea5e9', currency: 'IDR' }
            ];
            state.budgets = [
              { id: 'b-1', category: 'Belanja & Kebutuhan', limit: 3000000 },
              { id: 'b-2', category: 'Tagihan & Utilitas', limit: 1500000 }
            ];
            state.activeTab = 'settings';
          } else if (mode === 'business') {
            state.accounts = [
              { id: 'acc-biz', name: 'Rekening Usaha', type: 'Bank', balance: 0, color: '#6366f1', currency: 'IDR' },
              { id: 'acc-qris', name: 'QRIS / Kasir', type: 'E-Wallet', balance: 0, color: '#0ea5e9', currency: 'IDR' },
              { id: 'acc-cash', name: 'Kas Tunai Toko', type: 'Cash', balance: 0, color: '#10b981', currency: 'IDR' }
            ];
            state.activeTab = 'business';
          }
          saveState();
          closeModal();
          showToast('Profil berhasil disiapkan! Selamat menggunakan Hikami Cashflow');
          render();
        };
      });
    }

    // ==================== NAVIGATION ====================
    const NAV_ITEMS = [
      { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', subtitle: 'Ringkasan kekayaan bersih, arus kas, dan kesehatan finansial Anda' },
      { id: 'transactions', label: 'Transaksi & Budget', icon: 'arrow-left-right', subtitle: 'AI Smart Input, Scan Struk, multi-akun & disiplin budget' },
      { id: 'accounts', label: 'Multi-Akun', icon: 'wallet', subtitle: 'Kelola rekening bank, e-wallet, dan dompet tunai' },
      { id: 'bills', label: 'Tagihan & Rutin', icon: 'calendar-clock', subtitle: 'Pantau beban bulanan & catat 1 klik otomatis majukan jadwal' },
      { id: 'assets', label: 'Aset & Sinking Fund', icon: 'shield-check', subtitle: 'Jadwal servis/pajak & kalkulator dana sisihan bulanan' },
      { id: 'investments', label: 'Portofolio Investasi', icon: 'trending-up', subtitle: 'Saham, Reksa Dana, Emas, SBN & Crypto berbasis target' },
      { id: 'debts', label: 'Hutang & Piutang', icon: 'receipt', subtitle: 'Pantau cicilan, pengingat H-7 & update saldo kas otomatis' },
      { id: 'reports', label: 'Laporan & AI Analisis', icon: 'sparkles', subtitle: '4-Level Analisis AI (Deskriptif–Preskriptif), Export Excel & PDF' },
      { id: 'business', label: 'Bisnis', icon: 'briefcase', subtitle: 'Pisahkan omzet, modal/HPP, dan margin profit bisnis' },
      { id: 'settings', label: 'Pengaturan & Keamanan', icon: 'settings', subtitle: 'Kunci PIN, Mode Malam/Terang, Kurs Mata Uang & Backup Data' }
    ];

    function setTab(tabId) {
      state.activeTab = tabId;
      saveState();
      closeMobileDrawer();
      render();
    }

    function renderNav() {
      const dict = I18N_NAV[state.lang || 'id'] || I18N_NAV.id;
      const html = NAV_ITEMS.map(item => {
        const active = state.activeTab === item.id;
        const lbl = dict[item.id] || item.label;
        return `
          <button type="button" data-nav="${item.id}" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
            active
              ? 'glass-btn-3d bg-skybrand-500 text-white font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-navy-900 dark:hover:text-white font-medium'
          }">
            <i data-lucide="${item.icon}" class="w-4 h-4 shrink-0"></i>
            <span class="sb-hide-collapsed truncate">${lbl}</span>
          </button>`;
      }).join('');
      document.getElementById('desktop-nav').innerHTML = html;
      document.getElementById('mobile-nav').innerHTML = html;
      updateCapsuleToggles();

      const cur = NAV_ITEMS.find(n => n.id === state.activeTab) || NAV_ITEMS[0];
      const lang = state.lang || 'id';
      const isMob = window.innerWidth < 640;
      const pageTitle = isMob ? (I18N_SHORT[lang]?.[cur.id] || cur.label) : (I18N_NAV[lang]?.[cur.id] || cur.label);
      document.getElementById('page-title').textContent = pageTitle;
      document.getElementById('page-subtitle').textContent = cur.subtitle;
      const sqa = document.querySelector('#sidebar-quick-add span');
      if (sqa) sqa.textContent = t('Catat Transaksi', 'Add Transaction');
      const mdg = document.querySelector('#mobile-drawer-guide-btn span');
      if (mdg) mdg.textContent = t('Panduan Penggunaan', 'User Guide');

      document.querySelectorAll('.mobile-tab').forEach(btn => {
        const isAct = btn.dataset.nav === state.activeTab;
        btn.className = `mobile-tab flex items-center justify-center w-12 h-11 rounded-full transition ${
          isAct
            ? 'bg-white dark:bg-white/20 text-navy-900 dark:text-white shadow-md ring-1 ring-white/80 dark:ring-white/20'
            : 'text-slate-500 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10'
        }`;
      });
    }

// ==================== THOUSAND SEPARATOR INPUTS ====================
    function enhanceThousandInputs(container) {
      if (!container) return;
      const targetNames = new Set(['amount', 'balance', 'cost', 'estimatedCost', 'currentValue', 'targetValue', 'targetAmount', 'currentAmount', 'totalAmount', 'installmentAmount', 'buyPrice', 'currentPrice', 'USD', 'SGD']);
      const formatDigits = (raw) => {
        const digits = String(raw || '').replace(/[^\d]/g, '');
        if (!digits) return '';
        return Number(digits).toLocaleString('id-ID');
      };
      container.querySelectorAll('input[type="number"]').forEach(inp => {
        const name = inp.getAttribute('name') || '';
        if (!targetNames.has(name) && !name.startsWith('b-')) return;
        if (inp.dataset.thousandBound === '1') return;
        inp.dataset.thousandBound = '1';
        inp.type = 'text';
        inp.inputMode = 'numeric';
        if (inp.value) inp.value = formatDigits(inp.value);
        inp.addEventListener('input', () => {
          const digits = inp.value.replace(/[^\d]/g, '');
          inp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
        });
        const form = inp.closest('form');
        if (form && form.dataset.thousandSubmitBound !== '1') {
          form.dataset.thousandSubmitBound = '1';
          form.addEventListener('submit', () => {
            form.querySelectorAll('input[data-thousand-bound="1"]').forEach(el => {
              el.value = el.value.replace(/\./g, '');
            });
          }, true);
        }
      });
    }

// ==================== MODALS ====================
    function openModal(html) {
      const box = document.getElementById('modal-box');
      box.innerHTML = html;
      document.getElementById('modal-root').classList.remove('hidden');
      enhanceGlassSelects(box);
      enhanceGlassDateInputs(box);
      enhanceThousandInputs(box);
      if (typeof translateDOM === 'function' && state.lang === 'en') translateDOM(box);
      if (window.lucide) lucide.createIcons();
    }

    function closeModal() {
      document.getElementById('modal-root').classList.add('hidden');
    }

    function openAddTransactionModal(prefill = {}) {
      const accOpts = state.accounts.map(a => `<option value="${a.id}" ${prefill.accountId === a.id ? 'selected' : ''}>${escapeHtml(a.name)} (${formatRpShort(a.balance)})</option>`).join('');
      const defaultToId = prefill.toAccountId || state.accounts[1]?.id || state.accounts[0]?.id || '';
      const toAccOpts = state.accounts.map(a => `<option value="${a.id}" ${defaultToId === a.id ? 'selected' : ''}>${escapeHtml(a.name)} (${formatRpShort(a.balance)})</option>`).join('');
      const catOpts = [...CATEGORIES_EXPENSE, ...CATEGORIES_INCOME].filter((v, i, a) => a.indexOf(v) === i)
        .map(c => `<option value="${escapeHtml(c)}" ${prefill.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
      openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-bold text-navy-900 dark:text-white">Catat Transaksi</h3>
          <button type="button" id="modal-close-x" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <form id="tx-form" class="space-y-3 text-sm">
          <div class="grid grid-cols-3 gap-2">
            <select name="type" id="tx-form-type" class="col-span-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
              <option value="expense" ${(!prefill.type || prefill.type === 'expense') ? 'selected' : ''}>Pengeluaran</option>
              <option value="income" ${prefill.type === 'income' ? 'selected' : ''}>Pemasukan</option>
              <option value="transfer" ${prefill.type === 'transfer' ? 'selected' : ''}>Transfer</option>
            </select>
            <input name="amount" type="number" required min="1" value="${prefill.amount || ''}" placeholder="Nominal (Rp)" class="col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="text-[11px] text-slate-500">Akun Sumber</label>
              <select name="accountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
            </div>
            <div id="tx-to-acc-wrap" class="${prefill.type === 'transfer' ? '' : 'hidden'}">
              <label class="text-[11px] text-slate-500">Akun Tujuan</label>
              <select name="toAccountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${toAccOpts}</select>
            </div>
            <div id="tx-cat-wrap" class="${prefill.type === 'transfer' ? 'hidden' : ''}">
              <label class="text-[11px] text-slate-500">Kategori</label>
              <select name="category" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${catOpts}</select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <input name="date" type="date" value="${prefill.date || todayISO()}" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
            <input name="note" type="text" value="${escapeHtml(prefill.note || '')}" placeholder="Catatan transaksi" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="modal-cancel-btn" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-semibold">Simpan</button>
          </div>
        </form>
      `);
      document.getElementById('modal-close-x').onclick = closeModal;
      document.getElementById('modal-cancel-btn').onclick = closeModal;
      document.getElementById('tx-form-type').onchange = (e) => {
        const isTrf = e.target.value === 'transfer';
        document.getElementById('tx-to-acc-wrap').classList.toggle('hidden', !isTrf);
        document.getElementById('tx-cat-wrap').classList.toggle('hidden', isTrf);
      };
      document.getElementById('tx-form').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        if (addTransaction({
          type: fd.get('type'),
          amount: Number(fd.get('amount')),
          accountId: fd.get('accountId'),
          toAccountId: fd.get('toAccountId'),
          category: fd.get('type') === 'transfer' ? 'Transfer' : fd.get('category'),
          date: fd.get('date'),
          note: fd.get('note')
        })) {
          closeModal();
          showToast('Transaksi berhasil dicatat!');
          render();
        }
      };
    }

    function openScanReceiptModal() {
      openModal(`
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <span class="p-2 rounded-xl bg-gradient-to-br from-skybrand-400 to-indigo-500 text-white shadow"><i data-lucide="scan-line" class="w-4 h-4"></i></span>
            <h3 class="text-base font-bold text-navy-900 dark:text-white">AI Scan Struk Belanja</h3>
          </div>
          <button type="button" id="modal-close-x" aria-label="Tutup" class="glass-btn-3d w-8 h-8 rounded-full bg-skybrand-400 text-white flex items-center justify-center shadow-md shrink-0"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>
        <p class="text-xs text-slate-700 dark:text-slate-200 mb-3">Unggah foto struk belanja atau pilih contoh struk di bawah untuk ekstraksi otomatis:</p>
        <label class="flex flex-col items-center justify-center p-4 rounded-2xl border-2 border-dashed border-skybrand-400/70 bg-gradient-to-br from-sky-50/90 to-indigo-50/80 dark:from-sky-950/50 dark:to-indigo-950/40 cursor-pointer hover:border-skybrand-500 transition mb-4 text-center">
          <i data-lucide="camera" class="w-6 h-6 text-skybrand-500 mb-1.5"></i>
          <span class="text-xs font-bold text-navy-900 dark:text-white">Pilih / Ambil Foto Struk</span>
          <span class="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">Mendukung JPG, PNG, WEBP</span>
          <input type="file" id="receipt-file-input" accept="image/*" class="hidden" />
        </label>
        <p class="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-2">Contoh Struk Cepat</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-2">
          <button type="button" class="sample-receipt glass-pill-3d p-3 rounded-2xl text-left text-xs border-l-4 border-l-skybrand-500" data-text="Indomaret Belanja Harian 87500 pakai GoPay">
            <div class="flex items-center gap-2 mb-1">
              <span class="w-6 h-6 rounded-lg bg-skybrand-500/15 text-skybrand-600 dark:text-skybrand-300 flex items-center justify-center"><i data-lucide="shopping-bag" class="w-3.5 h-3.5"></i></span>
              <strong class="text-navy-900 dark:text-white">Indomaret</strong>
            </div>
            <span class="text-[11px] font-semibold text-skybrand-600 dark:text-skybrand-300">Rp87.500 · GoPay</span>
          </button>
          <button type="button" class="sample-receipt glass-pill-3d p-3 rounded-2xl text-left text-xs border-l-4 border-l-emerald-500" data-text="Kopi Kenangan 38rb pakai GoPay">
            <div class="flex items-center gap-2 mb-1">
              <span class="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center"><i data-lucide="coffee" class="w-3.5 h-3.5"></i></span>
              <strong class="text-navy-900 dark:text-white">Kopi Kenangan</strong>
            </div>
            <span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">Rp38.000 · GoPay</span>
          </button>
          <button type="button" class="sample-receipt glass-pill-3d p-3 rounded-2xl text-left text-xs border-l-4 border-l-indigo-500" data-text="Servis Bengkel Motor 175rb dari BCA">
            <div class="flex items-center gap-2 mb-1">
              <span class="w-6 h-6 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center"><i data-lucide="wrench" class="w-3.5 h-3.5"></i></span>
              <strong class="text-navy-900 dark:text-white">Struk Bengkel</strong>
            </div>
            <span class="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">Rp175.000 · BCA</span>
          </button>
        </div>
      `);
      document.getElementById('modal-close-x').onclick = closeModal;
      document.querySelectorAll('.sample-receipt').forEach(btn => {
        btn.onclick = () => {
          const parsed = parseSmartInput(btn.dataset.text);
          closeModal();
          openAddTransactionModal(parsed);
        };
      });
      document.getElementById('receipt-file-input').onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const parsed = parseSmartInput(`Belanja Struk (${file.name.replace(/\.[^.]+$/, '')}) 65rb pakai BCA`);
        closeModal();
        openAddTransactionModal(parsed);
        showToast('Struk berhasil dipindai ke formulir!', 'info');
      };
    }

    function openEditTransactionModal(txId) {
      if (isReadOnly()) return showToast('Mode Hanya Lihat — akses dibatasi', 'error');
      const tx = state.transactions.find(t => t.id === txId);
      if (!tx) return;
      const accOpts = state.accounts.map(a => `<option value="${a.id}" ${a.id === tx.accountId ? 'selected' : ''}>${escapeHtml(a.name)}</option>`).join('');
      const toAccOpts = state.accounts.map(a => `<option value="${a.id}" ${a.id === tx.toAccountId ? 'selected' : ''}>${escapeHtml(a.name)}</option>`).join('');
      const allCats = Array.from(new Set([...CATEGORIES_EXPENSE, ...CATEGORIES_INCOME, tx.category]));
      const catOpts = allCats.map(c => `<option value="${escapeHtml(c)}" ${c === tx.category ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
      openModal(`
        <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Edit Transaksi</h3>
        <form id="edit-tx-form" class="space-y-3 text-sm">
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="text-xs text-slate-500 dark:text-slate-400">Tipe</label>
              <select name="type" id="etx-type" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                <option value="expense" ${tx.type === 'expense' ? 'selected' : ''}>Pengeluaran</option>
                <option value="income" ${tx.type === 'income' ? 'selected' : ''}>Pemasukan</option>
                <option value="transfer" ${tx.type === 'transfer' ? 'selected' : ''}>Transfer</option>
              </select>
            </div>
            <div>
              <label class="text-xs text-slate-500 dark:text-slate-400">Tanggal</label>
              <input name="date" type="date" required value="${escapeHtml(tx.date)}" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
            </div>
          </div>
          <div>
            <label class="text-xs text-slate-500 dark:text-slate-400">Nominal (Rp)</label>
            <input name="amount" type="number" min="1" step="any" required value="${Number(tx.amount)}" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 font-bold" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="text-xs text-slate-500 dark:text-slate-400">Kategori</label>
              <select name="category" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${catOpts}</select>
            </div>
            <div>
              <label class="text-xs text-slate-500 dark:text-slate-400">Akun</label>
              <select name="accountId" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
            </div>
          </div>
          <div id="etx-to-wrap" class="${tx.type === 'transfer' ? '' : 'hidden'}">
            <label class="text-xs text-slate-500 dark:text-slate-400">Ke Akun Tujuan</label>
            <select name="toAccountId" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${toAccOpts}</select>
          </div>
          <div>
            <label class="text-xs text-slate-500 dark:text-slate-400">Catatan</label>
            <input name="note" type="text" required value="${escapeHtml(tx.note)}" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="etx-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan Perubahan</button>
          </div>
        </form>
      `);
      document.getElementById('etx-cancel').onclick = closeModal;
      document.getElementById('etx-type').onchange = (e) => {
        document.getElementById('etx-to-wrap').classList.toggle('hidden', e.target.value !== 'transfer');
      };
      document.getElementById('edit-tx-form').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const ok = editTransaction(txId, {
          type: fd.get('type'),
          date: fd.get('date'),
          amount: Number(fd.get('amount')),
          category: fd.get('category'),
          accountId: fd.get('accountId'),
          toAccountId: fd.get('toAccountId'),
          note: String(fd.get('note') || '').trim()
        });
        if (ok) {
          closeModal();
          showToast('Transaksi diperbarui & saldo disesuaikan');
          render();
        }
      };
    }

    // ==================== EVENT BINDING ====================
    function bindViewEvents() {
      document.querySelectorAll('[data-nav]').forEach(btn => {
        btn.onclick = () => setTab(btn.dataset.nav);
      });

      if (document.getElementById('dash-open-guide')) {
        document.getElementById('dash-open-guide').onclick = openGuideModal;
      }

      // Dashboard Smart Input
      const smartInput = document.getElementById('dash-smart-input');
      const smartPreview = document.getElementById('dash-smart-preview');
      if (smartInput) {
        smartInput.oninput = () => {
          const p = parseSmartInput(smartInput.value);
          if (p && p.amount > 0) {
            smartPreview.classList.remove('hidden');
            if (p.isBill) {
              smartPreview.innerHTML = `Terdeteksi: <strong>TAGIHAN RUTIN</strong> · <strong>${escapeHtml(p.billName)}</strong> · Nominal <strong>${formatRp(p.amount)}</strong> · Tempo <strong>${p.dueDate}</strong> → Masuk ke <strong>Tagihan &amp; Rutin</strong>`;
            } else if (p.isBusiness) {
              smartPreview.innerHTML = `Terdeteksi: <strong>BISNIS (${escapeHtml(p.bizLabel)})</strong> · Nominal <strong>${formatRp(p.amount)}</strong> · <strong>${escapeHtml(p.item)}</strong> → Masuk ke <strong>Catatan Bisnis</strong>`;
            } else if (p.isDebt) {
              smartPreview.innerHTML = `Terdeteksi: <strong>${p.debtKind.toUpperCase()}</strong> · <strong>${escapeHtml(p.debtName)}</strong> · Total <strong>${formatRp(p.amount)}</strong> · Tenor <strong>${p.tenorMonths} bln</strong> (${formatRp(p.installmentAmount)}/bln) · Tempo <strong>${p.dueDate}</strong> → Masuk ke <strong>Hutang &amp; Piutang</strong>`;
            } else {
              const acc = state.accounts.find(a => a.id === p.accountId);
              smartPreview.innerHTML = `Terdeteksi: <strong>${p.type.toUpperCase()}</strong> · Nominal <strong>${formatRp(p.amount)}</strong> · Kategori <strong>${escapeHtml(p.category)}</strong> · Akun <strong>${escapeHtml(acc?.name || '-')}</strong>`;
            }
          } else {
            smartPreview.classList.add('hidden');
          }
        };
        document.getElementById('dash-smart-submit').onclick = () => {
          const p = parseSmartInput(smartInput.value);
          if (!p || p.amount <= 0) {
            showToast('Masukkan deskripsi dan nominal, misal: Kopi 25rb pakai GoPay', 'error');
            return;
          }
          if (p.isBill) {
            if (isReadOnly()) return showToast('Mode Hanya Lihat — akses dibatasi', 'error');
            state.bills.unshift({
              id: 'bill-' + Date.now(),
              name: p.billName,
              amount: p.amount,
              dueDate: p.dueDate,
              cycle: 'Bulanan',
              accountId: p.accountId,
              category: p.category || 'Tagihan & Utilitas',
              updatedAt: Date.now()
            });
            logActivity('Tagihan', `Menambahkan tagihan rutin "${p.billName}" (${formatRp(p.amount)})`);
            saveState();
            smartInput.value = '';
            smartPreview.classList.add('hidden');
            showToast(`Masuk ke Tagihan & Rutin: ${p.billName} (${formatRp(p.amount)})`);
            render();
            return;
          }
          if (p.isBusiness) {
            if (isReadOnly()) return showToast('Mode Hanya Lihat — akses dibatasi', 'error');
            state.businessEntries.unshift({
              id: 'biz-' + Date.now(),
              date: todayISO(),
              kind: p.bizKind,
              item: p.item,
              amount: p.amount,
              updatedAt: Date.now()
            });
            logActivity('Bisnis', `${p.bizLabel}: ${p.item} (${formatRp(p.amount)})`);
            saveState();
            smartInput.value = '';
            smartPreview.classList.add('hidden');
            showToast(`Masuk ke Bisnis (${p.bizLabel}): ${formatRp(p.amount)}`);
            render();
            return;
          }
          if (p.isDebt) {
            state.debts.unshift({
              id: 'debt-' + Date.now(),
              kind: p.debtKind,
              name: p.debtName,
              counterparty: p.counterparty,
              totalAmount: p.amount,
              remainingAmount: p.amount,
              installmentAmount: p.installmentAmount,
              dueDate: p.dueDate,
              accountId: p.accountId
            });
            saveState();
            smartInput.value = '';
            smartPreview.classList.add('hidden');
            showToast(`Masuk ke ${p.debtKind}: ${p.debtName} (${formatRp(p.amount)})`);
            render();
            return;
          }
          if (addTransaction(p)) {
            smartInput.value = '';
            smartPreview.classList.add('hidden');
            showToast(`Tercatat otomatis: ${p.category} (${formatRp(p.amount)})`);
            render();
          }
        };
        document.querySelectorAll('.smart-example').forEach(btn => {
          btn.onclick = () => {
            smartInput.value = btn.dataset.ex;
            smartInput.dispatchEvent(new Event('input'));
          };
        });
      }

      const scanBtn = document.getElementById('open-receipt-scan') || document.getElementById('tx-scan-btn');
      if (document.getElementById('open-receipt-scan')) document.getElementById('open-receipt-scan').onclick = openScanReceiptModal;
      if (document.getElementById('tx-scan-btn')) document.getElementById('tx-scan-btn').onclick = openScanReceiptModal;

      // Transactions view
      if (document.getElementById('tx-search-input')) {
        document.getElementById('tx-search-input').oninput = (e) => {
          window._txSearch = e.target.value;
          render();
          const inp = document.getElementById('tx-search-input');
          inp.focus();
          inp.setSelectionRange(inp.value.length, inp.value.length);
        };
      }
      document.querySelectorAll('[data-tx-filter]').forEach(btn => {
        btn.onclick = () => { window._txType = btn.dataset.txFilter; render(); };
      });
      document.querySelectorAll('[data-tx-period]').forEach(btn => {
        btn.onclick = () => { window._txPeriod = btn.dataset.txPeriod; render(); };
      });
      if (document.getElementById('tx-date-from')) {
        document.getElementById('tx-date-from').onchange = (e) => { window._txDateFrom = e.target.value; render(); };
      }
      if (document.getElementById('tx-date-to')) {
        document.getElementById('tx-date-to').onchange = (e) => { window._txDateTo = e.target.value; render(); };
      }
      if (document.getElementById('tx-add-btn')) document.getElementById('tx-add-btn').onclick = () => openAddTransactionModal();
      document.querySelectorAll('[data-edit-tx]').forEach(btn => {
        btn.onclick = () => openEditTransactionModal(btn.dataset.editTx);
      });
      document.querySelectorAll('[data-del-tx]').forEach(btn => {
        btn.onclick = () => confirmDeleteTransaction(btn.dataset.delTx);
      });

      if (document.getElementById('edit-budget-btn')) {
        document.getElementById('edit-budget-btn').onclick = () => {
          const rows = CATEGORIES_EXPENSE.map((cat, i) => {
            const existing = state.budgets.find(b => b.category === cat);
            return { cat, i, limit: existing ? existing.limit : 0 };
          });
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-1">Atur Limit Budget Bulanan</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Tentukan batas pengeluaran maksimal per bulan untuk tiap kategori (isi <strong>0</strong> jika tanpa batas).</p>
            <form id="budget-form" class="space-y-2.5 text-sm max-h-[55vh] overflow-y-auto pr-1">
              ${rows.map(r => `
                <div class="flex items-center justify-between gap-2">
                  <label class="text-xs font-medium text-navy-900 dark:text-slate-200">${escapeHtml(r.cat)}</label>
                  <input name="b-${r.i}" type="number" min="0" step="any" value="${r.limit}" placeholder="0" class="w-36 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 text-right tabular-nums" />
                </div>`).join('')}
              <div class="flex justify-end gap-2 pt-3">
                <button type="button" id="b-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan</button>
              </div>
            </form>
          `);
          document.getElementById('b-cancel').onclick = closeModal;
          document.getElementById('budget-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const nextBudgets = [];
            rows.forEach(r => {
              const val = Math.max(0, Number(fd.get(`b-${r.i}`)) || 0);
              if (val > 0) nextBudgets.push({ category: r.cat, limit: val });
            });
            state.budgets = nextBudgets;
            saveState();
            closeModal();
            showToast('Limit budget bulanan disimpan');
            render();
          };
        };
      }

      // Accounts view
      if (document.getElementById('transfer-modal-btn')) document.getElementById('transfer-modal-btn').onclick = () => openAddTransactionModal({ type: 'transfer' });
      if (document.getElementById('add-account-btn')) {
        document.getElementById('add-account-btn').onclick = () => {
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Tambah Akun Keuangan</h3>
            <form id="acc-form" class="space-y-3 text-sm">
              <input name="name" required placeholder="Nama Akun (misal: Bank BRI / OVO)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <div class="grid grid-cols-2 gap-2">
                <select name="type" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                  <option value="Bank">Bank</option><option value="E-Wallet">E-Wallet</option><option value="Cash">Cash</option>
                </select>
                <select name="currency" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                  <option value="IDR">IDR (Rp)</option><option value="USD">USD ($)</option><option value="SGD">SGD (S$)</option>
                </select>
              </div>
              <input name="balance" type="number" required value="0" placeholder="Saldo Awal (Rp)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="a-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan</button>
              </div>
            </form>
          `);
          document.getElementById('a-cancel').onclick = closeModal;
          document.getElementById('acc-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            state.accounts.push({ id: 'acc-' + Date.now(), name: fd.get('name'), type: fd.get('type'), currency: fd.get('currency') || 'IDR', balance: Number(fd.get('balance')), color: '#0ea5e9' });
            saveState(); closeModal(); showToast('Akun ditambahkan'); render();
          };
        };
      }
      document.querySelectorAll('[data-edit-acc]').forEach(btn => {
        btn.onclick = () => {
          const acc = state.accounts.find(a => a.id === btn.dataset.editAcc);
          if (!acc) return;
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Edit Akun &amp; Saldo</h3>
            <form id="edit-acc-form" class="space-y-3 text-sm">
              <div>
                <label class="text-xs text-slate-500 dark:text-slate-400">Nama Akun</label>
                <input name="name" value="${escapeHtml(acc.name)}" required class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="text-xs text-slate-500 dark:text-slate-400">Tipe</label>
                  <select name="type" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                    <option value="Bank" ${acc.type === 'Bank' ? 'selected' : ''}>Bank</option>
                    <option value="E-Wallet" ${acc.type === 'E-Wallet' ? 'selected' : ''}>E-Wallet</option>
                    <option value="Cash" ${acc.type === 'Cash' ? 'selected' : ''}>Cash</option>
                  </select>
                </div>
                <div>
                  <label class="text-xs text-slate-500 dark:text-slate-400">Mata Uang</label>
                  <select name="currency" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                    <option value="IDR" ${(acc.currency || 'IDR') === 'IDR' ? 'selected' : ''}>IDR</option>
                    <option value="USD" ${acc.currency === 'USD' ? 'selected' : ''}>USD</option>
                    <option value="SGD" ${acc.currency === 'SGD' ? 'selected' : ''}>SGD</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="text-xs text-slate-500 dark:text-slate-400">Saldo Saat Ini</label>
                <input name="balance" type="number" min="0" step="any" value="${Number(acc.balance) || 0}" required class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 font-bold" />
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="ea-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan Perubahan</button>
              </div>
            </form>
          `);
          setTimeout(() => { const el = document.querySelector('#edit-acc-form input[name="balance"]'); if (el) { el.focus(); el.select(); } }, 30);
          document.getElementById('ea-cancel').onclick = closeModal;
          document.getElementById('edit-acc-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            acc.name = String(fd.get('name') || acc.name).trim();
            acc.type = String(fd.get('type') || acc.type);
            acc.currency = String(fd.get('currency') || 'IDR');
            acc.balance = Math.max(0, Number(fd.get('balance')) || 0);
            logActivity('Saldo', `Mengubah saldo ${acc.name} menjadi ${formatCurrency(acc.balance, acc.currency)}`);
            saveState(); closeModal(); showToast('Saldo akun diperbarui'); render();
          };
        };
      });
      document.querySelectorAll('[data-del-acc]').forEach(btn => {
        btn.onclick = () => {
          if (state.accounts.length <= 1) return showToast('Minimal harus ada 1 akun', 'error');
          state.accounts = state.accounts.filter(a => a.id !== btn.dataset.delAcc);
          saveState(); showToast('Akun dihapus'); render();
        };
      });

      // Bills view
      document.querySelectorAll('[data-pay-bill]').forEach(btn => {
        btn.onclick = () => {
          const b = state.bills.find(x => x.id === btn.dataset.payBill);
          if (!b) return;
          addTransaction({ date: todayISO(), type: 'expense', amount: b.amount, category: b.category, accountId: b.accountId, note: `Bayar Tagihan: ${b.name}` });
          const d = new Date(b.dueDate + 'T00:00:00');
          d.setMonth(d.getMonth() + 1);
          b.dueDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          saveState();
          showToast(`${b.name} dicatat & jadwal dimajukan ke ${b.dueDate}`);
          render();
        };
      });
      document.querySelectorAll('[data-del-bill]').forEach(btn => {
        btn.onclick = () => { state.bills = state.bills.filter(b => b.id !== btn.dataset.delBill); saveState(); render(); };
      });
      if (document.getElementById('add-bill-btn')) {
        document.getElementById('add-bill-btn').onclick = () => {
          const accOpts = state.accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Tambah Tagihan Rutin</h3>
            <form id="bill-form" class="space-y-3 text-sm">
              <input name="name" required placeholder="Nama Tagihan (misal: Internet / Kos)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <input name="amount" type="number" required placeholder="Nominal (Rp)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <input name="dueDate" type="date" required value="${todayISO()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="accountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="bl-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan</button>
              </div>
            </form>
          `);
          document.getElementById('bl-cancel').onclick = closeModal;
          document.getElementById('bill-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            state.bills.push({ id: 'bill-' + Date.now(), name: fd.get('name'), amount: Number(fd.get('amount')), dueDate: fd.get('dueDate'), cycle: 'Bulanan', accountId: fd.get('accountId'), category: 'Tagihan & Utilitas' });
            saveState(); closeModal(); showToast('Tagihan ditambahkan'); render();
          };
        };
      }

      // Assets & Sinking Fund
      document.querySelectorAll('[data-topup-asset]').forEach(btn => {
        btn.onclick = () => {
          const ast = state.assets.find(a => a.id === btn.dataset.topupAsset);
          if (!ast) return;
          const accOpts = state.accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Sisihkan Dana: ${escapeHtml(ast.name)}</h3>
            <form id="ast-topup-form" class="space-y-3 text-sm">
              <input name="amount" type="number" required value="500000" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="accountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="at-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Sisihkan</button>
              </div>
            </form>
          `);
          document.getElementById('at-cancel').onclick = closeModal;
          document.getElementById('ast-topup-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const amt = Number(fd.get('amount'));
            ast.saved += amt;
            addTransaction({ date: todayISO(), type: 'expense', amount: amt, category: 'Perawatan Aset', accountId: fd.get('accountId'), note: `Sisihkan Sinking Fund: ${ast.name}` });
            closeModal(); showToast('Dana berhasil disisihkan'); render();
          };
        };
      });
      document.querySelectorAll('[data-del-asset]').forEach(btn => {
        btn.onclick = () => { state.assets = state.assets.filter(a => a.id !== btn.dataset.delAsset); saveState(); render(); };
      });
      if (document.getElementById('add-asset-btn')) {
        document.getElementById('add-asset-btn').onclick = () => {
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Tambah Jadwal Aset / Sinking Fund</h3>
            <form id="asset-form" class="space-y-3 text-sm">
              <input name="name" required placeholder="Kebutuhan (misal: Pajak STNK / Liburan)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <input name="assetName" required placeholder="Nama Aset / Tujuan" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="type" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                <option value="Perawatan">Perawatan</option><option value="Pajak">Pajak</option><option value="Sinking Fund">Sinking Fund</option>
              </select>
              <input name="estimatedCost" type="number" required placeholder="Estimasi Biaya / Target (Rp)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <input name="dueDate" type="date" required value="${todayISO()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="as-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan</button>
              </div>
            </form>
          `);
          document.getElementById('as-cancel').onclick = closeModal;
          document.getElementById('asset-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            state.assets.push({ id: 'ast-' + Date.now(), name: fd.get('name'), assetName: fd.get('assetName'), type: fd.get('type'), estimatedCost: Number(fd.get('estimatedCost')), saved: 0, dueDate: fd.get('dueDate') });
            saveState(); closeModal(); showToast('Jadwal aset ditambahkan'); render();
          };
        };
      }

      // Investments
      document.querySelectorAll('[data-topup-inv]').forEach(btn => {
        btn.onclick = () => {
          const inv = state.investments.find(i => i.id === btn.dataset.topupInv);
          if (!inv) return;
          const accOpts = state.accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Top Up: ${escapeHtml(inv.name)}</h3>
            <form id="inv-topup-form" class="space-y-3 text-sm">
              <input name="amount" type="number" required value="500000" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="accountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="it-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Investasikan</button>
              </div>
            </form>
          `);
          document.getElementById('it-cancel').onclick = closeModal;
          document.getElementById('inv-topup-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const amt = Number(fd.get('amount'));
            inv.currentValue += amt;
            logActivity('Investasi', `Top up ${inv.name} sebesar ${formatRp(amt)}`);
            addTransaction({ date: todayISO(), type: 'expense', amount: amt, category: 'Investasi', accountId: fd.get('accountId'), note: `Top Up ${inv.name}` });
            closeModal(); showToast('Portofolio investasi bertambah!'); render();
          };
        };
      });
      document.querySelectorAll('[data-del-inv]').forEach(btn => {
        btn.onclick = () => { state.investments = state.investments.filter(i => i.id !== btn.dataset.delInv); saveState(); render(); };
      });
      if (document.getElementById('add-inv-btn')) {
        document.getElementById('add-inv-btn').onclick = () => {
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Tambah Instrumen Investasi</h3>
            <form id="inv-form" class="space-y-3 text-sm">
              <input name="name" required placeholder="Nama Instrumen (misal: Saham BBRI)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="category" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                <option value="Saham">Saham</option><option value="Reksa Dana">Reksa Dana</option><option value="Emas">Emas</option><option value="SBN">SBN</option><option value="Crypto">Crypto</option>
              </select>
              <input name="currentValue" type="number" required placeholder="Nilai Saat Ini (Rp)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <input name="targetValue" type="number" required placeholder="Target Nilai (Rp)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="iv-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan</button>
              </div>
            </form>
          `);
          document.getElementById('iv-cancel').onclick = closeModal;
          document.getElementById('inv-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            state.investments.push({ id: 'inv-' + Date.now(), name: fd.get('name'), category: fd.get('category'), currentValue: Number(fd.get('currentValue')), targetValue: Number(fd.get('targetValue')) });
            saveState(); closeModal(); showToast('Instrumen ditambahkan'); render();
          };
        };
      }

      // Debts
      document.querySelectorAll('[data-pay-debt]').forEach(btn => {
        btn.onclick = () => {
          const d = state.debts.find(x => x.id === btn.dataset.payDebt);
          if (!d) return;
          const defaultAmt = Math.min(d.remainingAmount, d.installmentAmount);
          if (defaultAmt <= 0) return showToast('Sudah lunas!', 'info');
          const isHutang = d.kind === 'Hutang';
          const accOpts = state.accounts.map(a =>
            `<option value="${a.id}" ${d.accountId === a.id ? 'selected' : ''}>${escapeHtml(a.name)} (${formatCurrency(a.balance, a.currency || 'IDR')})</option>`
          ).join('');
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-1">${isHutang ? 'Bayar Cicilan Hutang' : 'Terima Pembayaran Piutang'}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">${escapeHtml(d.name)} · Sisa: <strong>${formatRp(d.remainingAmount)}</strong></p>
            <form id="pay-debt-form" class="space-y-3 text-sm">
              <div>
                <label class="text-xs text-slate-500 dark:text-slate-400">${isHutang ? 'Sumber Dana Pembayaran' : 'Masuk ke Akun / Rekening'}</label>
                <div class="mt-1"><select name="accountId">${accOpts}</select></div>
              </div>
              <div>
                <label class="text-xs text-slate-500 dark:text-slate-400">Nominal Pembayaran (Rp)</label>
                <input name="amount" type="number" min="1" max="${d.remainingAmount}" step="any" value="${defaultAmt}" required class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 font-bold tabular-nums" />
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="pd-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">${isHutang ? 'Bayar Sekarang' : 'Catat Terima'}</button>
              </div>
            </form>
          `);
          document.getElementById('pd-cancel').onclick = closeModal;
          document.getElementById('pay-debt-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const accId = String(fd.get('accountId') || d.accountId || state.accounts[0]?.id || '');
            const payAmt = Math.min(d.remainingAmount, Math.max(0, Number(fd.get('amount')) || 0));
            if (payAmt <= 0) return showToast('Nominal tidak valid', 'error');
            d.remainingAmount = Math.max(0, d.remainingAmount - payAmt);
            d.accountId = accId;
            addTransaction({
              date: todayISO(),
              type: isHutang ? 'expense' : 'income',
              amount: payAmt,
              category: isHutang ? 'Cicilan & Hutang' : 'Piutang Masuk',
              accountId: accId,
              note: `${isHutang ? 'Bayar Cicilan' : 'Terima Piutang'}: ${d.name}`
            });
            closeModal();
            showToast(`Pembayaran ${formatRp(payAmt)} dicatat!`);
            render();
          };
        };
      });
      document.querySelectorAll('[data-del-debt]').forEach(btn => {
        btn.onclick = () => { state.debts = state.debts.filter(d => d.id !== btn.dataset.delDebt); saveState(); render(); };
      });
      if (document.getElementById('add-debt-btn')) {
        document.getElementById('add-debt-btn').onclick = () => {
          const accOpts = state.accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Tambah Catatan Hutang / Piutang</h3>
            <form id="debt-form" class="space-y-3 text-sm">
              <select name="kind" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                <option value="Hutang">Hutang (Kewajiban)</option><option value="Piutang">Piutang (Tagihan)</option>
              </select>
              <input name="name" required placeholder="Keterangan (misal: Cicilan Motor)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <input name="counterparty" required placeholder="Pihak Terkait (Bank / Nama)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <div class="grid grid-cols-2 gap-2">
                <input name="remainingAmount" type="number" required placeholder="Sisa Pokok (Rp)" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
                <input name="installmentAmount" type="number" required placeholder="Cicilan / Termin (Rp)" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              </div>
              <input name="dueDate" type="date" required value="${todayISO()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="accountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="db-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan</button>
              </div>
            </form>
          `);
          document.getElementById('db-cancel').onclick = closeModal;
          document.getElementById('debt-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const rem = Number(fd.get('remainingAmount'));
            state.debts.push({ id: 'dbt-' + Date.now(), kind: fd.get('kind'), name: fd.get('name'), counterparty: fd.get('counterparty'), totalAmount: rem, remainingAmount: rem, installmentAmount: Number(fd.get('installmentAmount')), dueDate: fd.get('dueDate'), accountId: fd.get('accountId') });
            saveState(); closeModal(); showToast('Catatan hutang/piutang disimpan'); render();
          };
        };
      }

      // Reports
      if (document.getElementById('export-csv-btn')) {
        document.getElementById('export-csv-btn').onclick = () => {
          const rows = [['Tanggal', 'Tipe', 'Kategori', 'Akun', 'Nominal', 'Catatan']];
          state.transactions.forEach(t => {
            const acc = state.accounts.find(a => a.id === t.accountId)?.name || '-';
            rows.push([csvCell(t.date), csvCell(t.type), csvCell(t.category), csvCell(acc), csvCell(t.amount), csvCell(t.note)]);
          });
          saveDownload(`Hikami_Cashflow_${todayISO()}.csv`, 'text/csv;charset=utf-8;', rows.map(r => r.join(',')).join('\n'));
          showToast('File Excel (.CSV) berhasil diunduh!');
        };
      }
      function buildPrintReport() {
        const m = computeMetrics();
        const sheet = document.getElementById('print-report-sheet');
        if (!sheet) return;
        const txRows = state.transactions.slice(0, 30).map(t => {
          const acc = state.accounts.find(a => a.id === t.accountId)?.name || '-';
          const sign = t.type === 'income' ? '+' : t.type === 'transfer' ? '⇄ ' : '-';
          return `<tr><td>${escapeHtml(t.date)}</td><td>${escapeHtml(t.type.toUpperCase())}</td><td>${escapeHtml(t.category)}</td><td>${escapeHtml(acc)}</td><td>${escapeHtml(t.note)}</td><td style="text-align:right;font-weight:700">${sign}${formatRp(t.amount)}</td></tr>`;
        }).join('');
        const accRows = state.accounts.map(a => `<tr><td>${escapeHtml(a.name)}</td><td>${escapeHtml(a.type)}</td><td>${escapeHtml(a.currency || 'IDR')}</td><td style="text-align:right;font-weight:700">${formatCurrency(a.balance, a.currency || 'IDR')}</td></tr>`).join('');
        const debtRows = state.debts.map(d => `<tr><td>${escapeHtml(d.kind)}</td><td>${escapeHtml(d.name)}</td><td>${escapeHtml(d.counterparty)}</td><td>${escapeHtml(d.dueDate)}</td><td style="text-align:right">${formatRp(d.remainingAmount)}</td></tr>`).join('');
        sheet.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:12px;">
            <div>
              <h1 style="font-size:18px;font-weight:800;margin:0;color:#0f172a;">HIKAMI CASHFLOW — LAPORAN KEUANGAN</h1>
              <p style="margin:2px 0 0;color:#475569;font-size:11px;">Ringkasan Kekayaan, Arus Kas, Akun, Hutang &amp; Analisis Finansial</p>
            </div>
            <div style="text-align:right;font-size:10px;color:#475569;">
              <div>Tanggal Cetak: <strong>${todayISO()}</strong></div>
              <div>Skor Kesehatan: <strong>${m.healthScore}/100 (Grade ${m.grade})</strong></div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;">
            <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:9px;color:#64748b;">Kekayaan Bersih</div><div style="font-size:13px;font-weight:800;">${formatRp(m.netWorth)}</div></div>
            <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:9px;color:#64748b;">Total Pemasukan</div><div style="font-size:13px;font-weight:800;color:#059669;">${formatRp(m.incomeTotal)}</div></div>
            <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:9px;color:#64748b;">Total Pengeluaran</div><div style="font-size:13px;font-weight:800;color:#e11d48;">${formatRp(m.expensePure)}</div></div>
            <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;"><div style="font-size:9px;color:#64748b;">Total Sisa Hutang</div><div style="font-size:13px;font-weight:800;">${formatRp(m.totalDebt)}</div></div>
          </div>
          <div class="pr-section">
            <h2 style="font-size:12px;font-weight:700;margin:0 0 4px;">1. Daftar Akun &amp; Saldo Likuid</h2>
            <table><thead><tr><th>Nama Akun</th><th>Tipe</th><th>Mata Uang</th><th style="text-align:right">Saldo</th></tr></thead><tbody>${accRows || '<tr><td colspan="4">Belum ada akun</td></tr>'}</tbody></table>
          </div>
          <div class="pr-section">
            <h2 style="font-size:12px;font-weight:700;margin:0 0 4px;">2. Catatan Hutang &amp; Piutang</h2>
            <table><thead><tr><th>Jenis</th><th>Keterangan</th><th>Pihak Terkait</th><th>Jatuh Tempo</th><th style="text-align:right">Sisa</th></tr></thead><tbody>${debtRows || '<tr><td colspan="5">Tidak ada catatan hutang/piutang</td></tr>'}</tbody></table>
          </div>
          <div class="pr-section">
            <h2 style="font-size:12px;font-weight:700;margin:0 0 4px;">3. Riwayat Transaksi (${Math.min(30, state.transactions.length)} Terbaru)</h2>
            <table><thead><tr><th>Tanggal</th><th>Tipe</th><th>Kategori</th><th>Akun</th><th>Catatan</th><th style="text-align:right">Nominal</th></tr></thead><tbody>${txRows || '<tr><td colspan="6">Belum ada transaksi</td></tr>'}</tbody></table>
          </div>
        `;
      }

      if (document.getElementById('rep-month-input')) {
        document.getElementById('rep-month-input').onchange = (e) => { window._repMonth = e.target.value; render(); };
      }
      if (document.getElementById('export-excel-multi-btn')) {
        document.getElementById('export-excel-multi-btn').onclick = () => {
          const escXml = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
          const makeSheet = (name, headers, rows) => {
            const hdr = '<Row>' + headers.map(h => `<Cell><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('') + '</Row>';
            const body = rows.map(r => '<Row>' + r.map(c => typeof c === 'number'
              ? `<Cell><Data ss:Type="Number">${c}</Data></Cell>`
              : `<Cell><Data ss:Type="String">${escXml(c)}</Data></Cell>`).join('') + '</Row>').join('');
            return `<Worksheet ss:Name="${escXml(name)}"><Table>${hdr}${body}</Table></Worksheet>`;
          };
          const repMonth = window._repMonth || todayISO().slice(0, 7);
          const monthTx = state.transactions.filter(t => String(t.date || '').startsWith(repMonth));
          const rev = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
          const opex = monthTx.filter(t => t.type === 'expense' && t.category !== 'Investasi').reduce((s, t) => s + t.amount, 0);
          const pph = Math.round(rev * 0.005);
          const s1 = makeSheet('Laba Rugi & Pajak', ['Periode', 'Keterangan', 'Nominal (IDR)'], [
            [repMonth, 'Total Pemasukan / Omzet', rev],
            [repMonth, 'Total Pengeluaran Operasional', opex],
            [repMonth, 'Laba / Arus Kas Bersih', rev - opex],
            [repMonth, 'Estimasi PPh Final UMKM (0.5%)', pph]
          ]);
          const s2 = makeSheet('Transaksi', ['Tanggal', 'Tipe', 'Kategori', 'Akun', 'Catatan', 'Nominal'],
            state.transactions.map(t => [t.date, t.type, t.category, state.accounts.find(a => a.id === t.accountId)?.name || '-', t.note, t.amount])
          );
          const s3 = makeSheet('Akun & Saldo', ['Nama Akun', 'Tipe', 'Mata Uang', 'Saldo'],
            state.accounts.map(a => [a.name, a.type, a.currency || 'IDR', a.balance])
          );
          const s4 = makeSheet('Hutang & Piutang', ['Jenis', 'Nama', 'Pihak', 'Jatuh Tempo', 'Sisa'],
            state.debts.map(d => [d.kind, d.name, d.counterparty, d.dueDate, d.remainingAmount])
          );
          const xls = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${s1}${s2}${s3}${s4}</Workbook>`;
          const blob = new Blob([xls], { type: 'application/vnd.ms-excel;charset=utf-8' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `HikamiCashflow-MultiSheet-${repMonth}.xls`;
          a.click();
          showToast('Excel Multi-Sheet (.XLS) berhasil diunduh!');
        };
      }
      if (document.getElementById('export-pdf-btn')) {
        document.getElementById('export-pdf-btn').onclick = () => {
          buildPrintReport();
          if (window.HikamiAndroid && typeof window.HikamiAndroid.printPage === 'function') {
            window.HikamiAndroid.printPage();
          } else {
            window.print();
          }
        };
      }

      // Settings
      const openSetPinModal = (requireCurrent, onSuccessMsg) => {
        const hasExistingPin = Boolean(state.pinHash || state.pinCode);
        const needCurrent = requireCurrent && hasExistingPin;
        openModal(`
          <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">${hasExistingPin ? 'Ubah 6-Digit PIN' : 'Buat 6-Digit PIN'}</h3>
          <form id="pin-change-form" class="space-y-3 text-sm">
            ${needCurrent ? '<input name="currentPin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{4}|\\d{6}" required placeholder="PIN saat ini (4 atau 6 digit)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 text-center tracking-widest text-lg" />' : ''}
            <input name="pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required placeholder="PIN baru (6 digit angka)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 text-center tracking-widest text-lg" />
            <input name="confirmPin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required placeholder="Ulangi PIN baru (6 digit)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 text-center tracking-widest text-lg" />
            <p id="pc-error" class="text-xs text-rose-500 text-center min-h-[16px]"></p>
            <div class="flex justify-end gap-2">
              <button type="button" id="pc-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan PIN</button>
            </div>
          </form>
        `);
        setTimeout(() => document.querySelector('#pin-change-form input')?.focus(), 30);
        document.getElementById('pc-cancel').onclick = closeModal;
        document.getElementById('pin-change-form').onsubmit = async (e) => {
          e.preventDefault();
          const errEl = document.getElementById('pc-error');
          const fd = new FormData(e.target);
          const cur = String(fd.get('currentPin') || '');
          const next = String(fd.get('pin') || '');
          const conf = String(fd.get('confirmPin') || '');
          if (needCurrent) {
            const rem = getRemainingLockSeconds();
            if (rem > 0) { errEl.textContent = `Terkunci. Tunggu ${rem} detik.`; return; }
            if (!(await verifyPin(cur))) {
              const locked = recordPinFailure();
              errEl.textContent = locked ? `Terlalu banyak percobaan. Tunggu ${locked} detik.` : 'PIN saat ini salah';
              return;
            }
            resetPinFailures();
          }
          if (!/^\d{6}$/.test(next)) { errEl.textContent = 'PIN harus 6 digit angka'; return; }
          if (next !== conf) { errEl.textContent = 'Konfirmasi PIN tidak cocok'; return; }
          await setNewPin(next);
          state.pinEnabled = true;
          isUnlocked = true;
          saveState(); closeModal(); showToast(onSuccessMsg || 'PIN keamanan diperbarui'); render();
        };
      };

      if (document.getElementById('toggle-pin-btn')) {
        document.getElementById('toggle-pin-btn').onclick = () => {
          const hasExistingPin = Boolean(state.pinHash || state.pinCode);
          if (!state.pinEnabled && !hasExistingPin) {
            openSetPinModal(false, 'Kunci PIN dibuat & diaktifkan');
            return;
          }
          const nextEnabled = !state.pinEnabled;
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-2">${nextEnabled ? 'Aktifkan' : 'Nonaktifkan'} Kunci PIN</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Masukkan PIN saat ini untuk konfirmasi.</p>
            <form id="pin-toggle-form" class="space-y-3 text-sm">
              <input name="pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{4}|\\d{6}" required placeholder="PIN saat ini (4 atau 6 digit)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 text-center tracking-widest text-lg" />
              <p id="pt-error" class="text-xs text-rose-500 text-center min-h-[16px]"></p>
              <div class="flex justify-end gap-2">
                <button type="button" id="pt-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Konfirmasi</button>
              </div>
            </form>
          `);
          document.getElementById('pt-cancel').onclick = closeModal;
          document.getElementById('pin-toggle-form').onsubmit = async (e) => {
            e.preventDefault();
            const errEl = document.getElementById('pt-error');
            const rem = getRemainingLockSeconds();
            if (rem > 0) { errEl.textContent = `Terkunci. Tunggu ${rem} detik.`; return; }
            const entered = String(new FormData(e.target).get('pin') || '');
            if (!(await verifyPin(entered))) {
              const locked = recordPinFailure();
              errEl.textContent = locked ? `Terlalu banyak percobaan. Tunggu ${locked} detik.` : 'PIN salah';
              return;
            }
            resetPinFailures();
            state.pinEnabled = nextEnabled;
            isUnlocked = true;
            saveState(); closeModal();
            showToast(state.pinEnabled ? 'Kunci PIN diaktifkan' : 'Kunci PIN dinonaktifkan');
            render();
          };
        };
      }
      if (document.getElementById('change-pin-btn')) {
        document.getElementById('change-pin-btn').onclick = () => openSetPinModal(true, 'PIN keamanan diperbarui');
      }
      if (document.getElementById('backup-cloud-btn')) {
        document.getElementById('backup-cloud-btn').onclick = async () => {
          const ok = await pushCloudNow(true);
          if (ok) {
            showToast('Seluruh data berhasil dicadangkan ke database Cloud!');
            render();
          }
        };
      }
      if (document.getElementById('export-json-btn')) {
        document.getElementById('export-json-btn').onclick = () => {
          const safeExport = structuredClone(state);
          delete safeExport.pinCode;
          delete safeExport.pinHash;
          delete safeExport.pinSalt;
          saveDownload(`hikami_cashflow_backup_${todayISO()}.json`, 'application/json', JSON.stringify(safeExport, null, 2));
          showToast('Backup JSON berhasil diunduh');
        };
      }
      if (document.getElementById('import-json-btn') && document.getElementById('import-json-file')) {
        const fileIn = document.getElementById('import-json-file');
        document.getElementById('import-json-btn').onclick = () => fileIn.click();
        fileIn.onchange = (e) => {
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || '{}'));
              if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) {
                showToast('Format file backup JSON tidak valid');
                return;
              }
              const keepPin = {
                pinEnabled: state.pinEnabled,
                pinHash: state.pinHash,
                pinSalt: state.pinSalt,
                pinLength: state.pinLength
              };
              delete parsed.pinCode;
              delete parsed.pinHash;
              delete parsed.pinSalt;
              delete parsed.pinLength;
              delete parsed.pinEnabled;
              state = { ...structuredClone(DEFAULT_STATE), ...parsed, ...keepPin };
              saveState();
              applyTheme();
              showToast('Backup JSON berhasil dipulihkan');
              render();
            } catch (err) {
              showToast('Gagal membaca file JSON');
            }
          };
          reader.readAsText(f);
          fileIn.value = '';
        };
      }
      if (document.getElementById('reset-demo-btn')) {
        document.getElementById('reset-demo-btn').onclick = () => {
          if (isReadOnly()) return showToast('Mode Hanya Lihat — tidak dapat menghapus data', 'error');
          openModal(`
            <div class="space-y-3 text-sm">
              <div class="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <i data-lucide="alert-triangle" class="w-5 h-5 shrink-0"></i>
                <h3 class="text-base font-bold">Konfirmasi Hapus Semua Data</h3>
              </div>
              <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">Seluruh transaksi, akun, anggaran, hutang/piutang, dan catatan investasi di ruang kas ini akan <strong>dikosongkan permanen</strong>. Pastikan Anda sudah mencadangkan data terlebih dahulu.</p>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="reset-cancel-btn" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="button" id="reset-confirm-btn" class="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold">Ya, Hapus Semua Data</button>
              </div>
            </div>
          `);
          document.getElementById('reset-cancel-btn').onclick = closeModal;
          document.getElementById('reset-confirm-btn').onclick = () => {
            const keepPin = {
              pinEnabled: state.pinEnabled,
              pinHash: state.pinHash,
              pinSalt: state.pinSalt,
              pinLength: state.pinLength,
              theme: state.theme,
              workspaceId: state.workspaceId,
              cloudEmail: state.cloudEmail
            };
            state = { ...structuredClone(DEFAULT_STATE), ...keepPin };
            saveState();
            applyTheme();
            closeModal();
            showToast('Semua data berhasil dikosongkan');
            render();
          };
        };
      }
      if (document.getElementById('ws-switcher-select')) {
        document.getElementById('ws-switcher-select').onchange = (e) => switchWorkspace(e.target.value);
      }
      if (document.getElementById('create-ws-btn')) {
        document.getElementById('create-ws-btn').onclick = () => {
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-1">Buat Workspace Baru</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Pisahkan keuangan Pribadi, Keluarga, atau Kas Kantor dalam ruang terenkripsi tersendiri.</p>
            <form id="create-ws-form" class="space-y-3 text-sm">
              <input name="name" required placeholder="Contoh: Kas Kantor / Kas Usaha" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <div class="flex justify-end gap-2">
                <button type="button" id="cws-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Buat Workspace</button>
              </div>
            </form>
          `);
          document.getElementById('cws-cancel').onclick = closeModal;
          document.getElementById('create-ws-form').onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            closeModal();
            await createWorkspace(fd.get('name'));
          };
        };
      }
      if (document.getElementById('edit-ws-pass-btn')) {
        document.getElementById('edit-ws-pass-btn').onclick = () => {
          const curPass = getWorkspacePassphrase(state.workspaceId);
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-1">Passphrase Enkripsi Workspace</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Opsional (Zero-Knowledge). Kosongkan untuk kembali ke enkripsi standar. Semua anggota workspace harus memakai passphrase yang sama jika diaktifkan.</p>
            <form id="ws-pass-form" class="space-y-3 text-sm">
              <input name="pass" type="password" value="${escapeHtml(curPass)}" placeholder="Kosongkan untuk menonaktifkan passphrase" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <label class="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input type="checkbox" name="remember" checked class="rounded" /> Simpan passphrase di perangkat ini
              </label>
              <div class="flex justify-end gap-2">
                <button type="button" id="wsp-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan &amp; Enkripsi Ulang</button>
              </div>
            </form>
          `);
          document.getElementById('wsp-cancel').onclick = closeModal;
          document.getElementById('ws-pass-form').onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            setWorkspacePassphrase(state.workspaceId, String(fd.get('pass') || ''), Boolean(fd.get('remember')));
            closeModal();
            await pushCloudNow(true);
            showToast('Pengaturan passphrase enkripsi diperbarui');
            render();
          };
        };
      }
      if (document.getElementById('open-cloud-auth-btn')) {
        document.getElementById('open-cloud-auth-btn').onclick = openCloudAuthModal;
      }
      if (document.getElementById('check-update-btn')) {
        document.getElementById('check-update-btn').onclick = () => checkAppUpdate(true);
      }
      if (document.getElementById('save-sb-btn')) {
        document.getElementById('save-sb-btn').onclick = async () => {
          const url = String(document.getElementById('sb-url-input')?.value || '').trim();
          const key = String(document.getElementById('sb-key-input')?.value || '').trim();
          if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
            return showToast('Format Supabase URL harus https://xxxx.supabase.co', 'error');
          }
          state.supabaseUrl = url;
          state.supabaseKey = key;
          saveState(true);
          await initSupabase();
          showToast(url && key ? 'Config Supabase disimpan! Silakan Login / Daftar.' : 'Config Supabase dihapus');
          render();
        };
      }
      if (document.getElementById('save-apps-script-btn')) {
        document.getElementById('save-apps-script-btn').onclick = () => {
          const val = String(document.getElementById('apps-script-url-input')?.value || '').trim();
          if (val && !/^https:\/\/script\.google\.com\//.test(val)) {
            return showToast('URL harus berawalan https://script.google.com/', 'error');
          }
          state.appsScriptUrl = val;
          saveState();
          showToast(val ? 'URL Apps Script disimpan' : 'URL Apps Script dihapus');
        };
      }
      if (document.getElementById('apps-script-guide-btn')) {
        document.getElementById('apps-script-guide-btn').onclick = () => {
          const gsCode = `function doPost(e) {
  var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Undangan') || ss.insertSheet('Undangan');
  if (sheet.getLastRow() === 0) sheet.appendRow(['Waktu', 'Nama', 'Email', 'Akses', 'Status']);
  MailApp.sendEmail({
    to: data.email,
    subject: 'Undangan Keuangan Bersama — Hikami Cashflow',
    htmlBody: '<p>Halo <b>' + data.name + '</b>, Anda diundang ke Hikami Cashflow (Akses: ' + data.access + ').</p><p><a href="' + (data.appUrl || 'https://hikami-cashflow.vercel.app/') + '">Buka Aplikasi</a></p>'
  });
  sheet.appendRow([new Date().toISOString(), data.name, data.email, data.access, 'Terkirim']);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-2">Setup Email Undangan via Google Sheets + Apps Script</h3>
            <ol class="text-xs text-slate-600 dark:text-slate-300 space-y-1 mb-3 list-decimal pl-4">
              <li>Buat Google Sheets baru → menu <strong>Extensions → Apps Script</strong>.</li>
              <li>Tempel kode berikut → klik <strong>Deploy → New deployment → Web app</strong> (Execute as: <em>Me</em>, Who has access: <em>Anyone</em>).</li>
              <li>Salin URL <code>/exec</code> lalu tempel di kolom URL Apps Script pada Pengaturan.</li>
            </ol>
            <textarea id="gs-code-box" readonly rows="8" class="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 font-mono text-[11px]">${escapeHtml(gsCode)}</textarea>
            <div class="flex justify-end gap-2 mt-3">
              <button type="button" id="gs-close" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Tutup</button>
              <button type="button" id="gs-copy" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Salin Kode</button>
            </div>
          `);
          document.getElementById('gs-close').onclick = closeModal;
          document.getElementById('gs-copy').onclick = () => {
            navigator.clipboard?.writeText(gsCode).then(() => showToast('Kode Apps Script disalin')).catch((e) => console.warn('[HikamiCashflow]', e));
          };
        };
      }
      if (document.getElementById('add-member-btn')) {
        document.getElementById('add-member-btn').onclick = () => {
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Undang Anggota Kas Bersama</h3>
            <form id="fam-form" class="space-y-3 text-sm">
              <input name="name" required placeholder="Nama Anggota" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <input name="email" type="email" required placeholder="Email Tujuan" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="access" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                <option value="Catat & Lihat">Catat & Lihat</option><option value="Hanya Lihat">Hanya Lihat</option><option value="Penuh">Penuh</option>
              </select>
              <div class="flex justify-end gap-2">
                <button type="button" id="fm-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Kirim Undangan</button>
              </div>
            </form>
          `);
          document.getElementById('fm-cancel').onclick = closeModal;
          document.getElementById('fam-form').onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const member = {
              id: 'fam-' + Date.now(),
              name: String(fd.get('name') || '').trim(),
              email: String(fd.get('email') || '').trim(),
              role: 'Anggota',
              access: String(fd.get('access') || 'Catat & Lihat')
            };
            state.familyMembers.push(member);
            saveState();
            if (sbClient && sbUser && state.workspaceId) {
              try {
                await sbClient.from('workspace_members').upsert({
                  workspace_id: state.workspaceId,
                  email: member.email.toLowerCase(),
                  name: member.name,
                  access: member.access,
                  status: 'pending'
                }, { onConflict: 'workspace_id,email' });
              } catch (e) { console.warn('[HikamiCashflow]', e); }
            }
            const joinUrl = state.workspaceId ? `${window.location.origin}/?join=${encodeURIComponent(state.workspaceId)}` : 'https://hikami-cashflow.vercel.app/';
            const wsNote = state.workspaceId ? `\n3. Atau klik link undangan 1-klik ini untuk langsung gabung:\n${joinUrl}` : '\n3. Setelah masuk, data kas bersama otomatis tersinkronisasi!';
            const inviteMsg = `Halo ${member.name}, saya mengundang Anda bergabung ke Kas Bersama *Hikami Cashflow* (Hak akses: ${member.access}).\n\nCara bergabung:\n1. Download APK Android: https://dev.hikami.my.id/downloads/HikamiCashflow-v1.0.0.apk\n   (atau buka versi Web: https://hikami-cashflow.vercel.app/)\n2. Klik *Daftar Akun* menggunakan email: ${member.email}${wsNote}`;
            render();
            openModal(`
              <h3 class="text-base font-bold text-navy-900 dark:text-white mb-1">Undangan Siap Dikirim!</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Akses untuk <strong>${escapeHtml(member.email)}</strong> sudah disiapkan. Kirimkan pesan undangan ini ke WhatsApp pasangan/teman Anda:</p>
              <textarea id="inv-msg-box" readonly rows="5" class="w-full p-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-navy-800 text-xs leading-relaxed">${escapeHtml(inviteMsg)}</textarea>
              <div class="flex flex-wrap justify-end gap-2 mt-4">
                <button type="button" id="inv-close-btn" class="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Tutup</button>
                <button type="button" id="inv-copy-btn" class="px-3.5 py-2 rounded-xl border border-skybrand-500 text-skybrand-600 dark:text-skybrand-400 text-xs font-semibold">Salin Pesan</button>
                <a href="https://wa.me/?text=${encodeURIComponent(inviteMsg)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5">Kirim via WhatsApp ↗</a>
              </div>
            `);
            document.getElementById('inv-close-btn').onclick = closeModal;
            document.getElementById('inv-copy-btn').onclick = () => {
              navigator.clipboard?.writeText(inviteMsg).then(() => showToast('Pesan undangan disalin!')).catch((e) => console.warn('[HikamiCashflow]', e));
            };
          };
        };
      }
      if (document.getElementById('copy-ws-id-btn')) {
        document.getElementById('copy-ws-id-btn').onclick = () => {
          if (!state.workspaceId) return;
          navigator.clipboard?.writeText(state.workspaceId).then(() => showToast('ID Kas Bersama disalin!')).catch((e) => console.warn('[HikamiCashflow]', e));
        };
      }
      if (document.getElementById('copy-ws-link-btn')) {
        document.getElementById('copy-ws-link-btn').onclick = () => {
          if (!state.workspaceId) return;
          const link = window.location.origin + '/?join=' + encodeURIComponent(state.workspaceId);
          navigator.clipboard?.writeText(link).then(() => showToast('Link undangan 1-klik disalin! Kirim ke pasangan/tim Anda')).catch((e) => console.warn('[HikamiCashflow]', e));
        };
      }
      if (document.getElementById('join-ws-btn')) {
        document.getElementById('join-ws-btn').onclick = async () => {
          const rawId = String(document.getElementById('join-ws-input')?.value || '').trim();
          if (!/^[0-9a-f-]{36}$/i.test(rawId)) {
            return showToast('Format ID Kas Bersama tidak valid (36 karakter UUID)', 'error');
          }
          if (!sbClient || !sbUser) return showToast('Masuk ke akun terlebih dahulu', 'error');
          const { data: joinedId, error } = await sbClient.rpc('join_workspace_by_id', { target_ws_id: rawId });
          if (error || !joinedId) {
            return showToast(error?.message || 'Gagal bergabung ke Kas Bersama', 'error');
          }
          state.workspaceId = joinedId;
          saveState(true);
          showToast('Berhasil terhubung ke Kas Bersama! Menyinkronkan data...');
          await syncWorkspaceFromCloud();
        };
      }
      document.querySelectorAll('[data-wa-member]').forEach(btn => {
        btn.onclick = () => {
          const fm = state.familyMembers.find(m => m.id === btn.dataset.waMember);
          if (!fm) return;
          const wsNote = state.workspaceId ? `\n3. Jika belum otomatis masuk, buka Pengaturan → Keuangan Bersama → tempel ID Kas: ${state.workspaceId} lalu klik Gabung.` : '\n3. Setelah masuk, data kas bersama otomatis tersinkronisasi!';
          const msg = `Halo ${fm.name}, saya mengundang Anda bergabung ke Kas Bersama *Hikami Cashflow* (Hak akses: ${fm.access}).\n\nCara bergabung:\n1. Download APK Android: https://dev.hikami.my.id/downloads/HikamiCashflow-v1.0.0.apk\n   (atau buka versi Web: https://hikami-cashflow.vercel.app/)\n2. Klik *Daftar Akun* menggunakan email: ${fm.email}${wsNote}`;
          window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
        };
      });
      document.querySelectorAll('[data-edit-member]').forEach(btn => {
        btn.onclick = () => {
          const fm = state.familyMembers.find(m => m.id === btn.dataset.editMember);
          if (!fm) return;
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-1">Ubah Hak Akses Anggota</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">${escapeHtml(fm.name)} (${escapeHtml(fm.email)})</p>
            <form id="edit-member-form" class="space-y-3 text-sm">
              <select name="access" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
                <option value="Catat & Lihat" ${fm.access === 'Catat & Lihat' ? 'selected' : ''}>Catat &amp; Lihat</option>
                <option value="Hanya Lihat" ${fm.access === 'Hanya Lihat' ? 'selected' : ''}>Hanya Lihat</option>
                <option value="Penuh" ${fm.access === 'Penuh' ? 'selected' : ''}>Penuh (Admin)</option>
              </select>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="em-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan Akses</button>
              </div>
            </form>
          `);
          document.getElementById('em-cancel').onclick = closeModal;
          document.getElementById('edit-member-form').onsubmit = async (e) => {
            e.preventDefault();
            const newAccess = String(new FormData(e.target).get('access') || fm.access);
            fm.access = newAccess;
            saveState();
            if (sbClient && sbUser && state.workspaceId) {
              try {
                await sbClient.from('workspace_members').update({ access: newAccess })
                  .eq('workspace_id', state.workspaceId)
                  .eq('email', fm.email.toLowerCase());
              } catch (err) { console.warn('[HikamiCashflow]', err); }
            }
            closeModal();
            showToast(`Hak akses ${fm.name} diubah menjadi ${newAccess}`);
            render();
          };
        };
      });
      document.querySelectorAll('[data-del-member]').forEach(btn => {
        btn.onclick = async () => {
          const fm = state.familyMembers.find(m => m.id === btn.dataset.delMember);
          if (!fm) return;
          state.familyMembers = state.familyMembers.filter(m => m.id !== fm.id);
          saveState();
          if (sbClient && sbUser && state.workspaceId) {
            try {
              await sbClient.from('workspace_members').delete()
                .eq('workspace_id', state.workspaceId)
                .eq('email', fm.email.toLowerCase());
            } catch (err) { console.warn('[HikamiCashflow]', err); }
          }
          showToast(`Akses ${fm.name} dihapus`);
          render();
        };
      });

      // ICS Calendar Export buttons
      document.querySelectorAll('[data-ics-title]').forEach(btn => {
        btn.onclick = () => downloadICS(btn.dataset.icsTitle, btn.dataset.icsDate, `Nominal: ${formatRp(btn.dataset.icsAmt)}`);
      });

      // Import CSV Modal
      if (document.getElementById('tx-csv-btn')) {
        document.getElementById('tx-csv-btn').onclick = () => {
          const accOpts = state.accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-2">Import Mutasi Rekening (.CSV)</h3>
            <p class="text-xs text-slate-500 mb-3">Format kolom: Tanggal, Keterangan, Tipe (income/expense), Nominal</p>
            <form id="csv-import-form" class="space-y-3 text-sm">
              <select name="accountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
              <input type="file" id="csv-file-in" accept=".csv,.txt" class="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-skybrand-50 file:text-skybrand-700 file:font-semibold" />
              <textarea id="csv-raw-text" rows="4" class="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800 text-xs font-mono" placeholder="Contoh:&#10;2026-11-29,Transfer Masuk Klien,income,1500000&#10;2026-11-29,QRIS Kopi Kenangan,expense,28000">2026-11-29,QRIS Makan Siang,expense,45000&#10;2026-11-29,Pembayaran Jasa Desain,income,1200000</textarea>
              <div class="flex justify-end gap-2">
                <button type="button" id="csv-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Impor Mutasi</button>
              </div>
            </form>
          `);
          document.getElementById('csv-cancel').onclick = closeModal;
          document.getElementById('csv-file-in').onchange = (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => { document.getElementById('csv-raw-text').value = r.result; };
            r.readAsText(f);
          };
          document.getElementById('csv-import-form').onsubmit = (e) => {
            e.preventDefault();
            const accId = new FormData(e.target).get('accountId');
            const lines = document.getElementById('csv-raw-text').value.trim().split(/\r?\n/);
            let count = 0;
            lines.forEach(line => {
              const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
              if (cols.length >= 4 && !isNaN(Number(cols[3]))) {
                const parsed = parseSmartInput(`${cols[1]} ${cols[3]}`);
                addTransaction({
                  date: cols[0].match(/\d{4}-\d{2}-\d{2}/) ? cols[0] : todayISO(),
                  type: cols[2].toLowerCase().includes('in') || cols[2].toLowerCase().includes('cr') ? 'income' : 'expense',
                  amount: Math.abs(Number(cols[3])),
                  category: parsed?.category || 'Lainnya',
                  accountId: accId,
                  note: cols[1]
                });
                count++;
              }
            });
            closeModal();
            showToast(`${count} transaksi mutasi berhasil diimpor!`);
            render();
          };
        };
      }

      // Split Bill Modal
      if (document.getElementById('tx-split-btn')) {
        document.getElementById('tx-split-btn').onclick = () => {
          const accOpts = state.accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Split Bill Otomatis ke Piutang</h3>
            <form id="split-form" class="space-y-3 text-sm">
              <input name="title" required placeholder="Nama Acara / Struk (misal: Makan Malam Tim)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <div class="grid grid-cols-2 gap-2">
                <input name="total" type="number" required placeholder="Total Tagihan (Rp)" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
                <input name="people" type="number" required min="2" value="2" placeholder="Jumlah Orang" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              </div>
              <input name="friends" required placeholder="Nama Teman (misal: Budi & Andi)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
              <select name="accountId" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">${accOpts}</select>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" id="sp-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Hitung & Catat</button>
              </div>
            </form>
          `);
          document.getElementById('sp-cancel').onclick = closeModal;
          document.getElementById('split-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const total = Number(fd.get('total'));
            const people = Math.max(2, Number(fd.get('people')));
            const myShare = Math.round(total / people);
            const friendShare = total - myShare;
            addTransaction({ date: todayISO(), type: 'expense', amount: myShare, category: 'Makanan & Minuman', accountId: fd.get('accountId'), note: `Split Bill (${fd.get('title')}) - Porsi Saya` });
            state.debts.push({ id: 'dbt-' + Date.now(), kind: 'Piutang', name: `Split Bill: ${fd.get('title')}`, counterparty: fd.get('friends'), totalAmount: friendShare, remainingAmount: friendShare, installmentAmount: friendShare, dueDate: todayISO(), accountId: fd.get('accountId') });
            saveState(); closeModal();
            showToast(`Porsi Anda ${formatRp(myShare)} dicatat & Piutang ${formatRp(friendShare)} ditambahkan!`);
            render();
          };
        };
      }

      // FIRE Calculator
      const updateFIRE = () => {
        const resEl = document.getElementById('fire-result');
        if (!resEl) return;
        const cur = state.investments.reduce((s, i) => s + i.currentValue, 0);
        const monthly = Number(document.getElementById('fire-monthly').value) || 0;
        const rate = (Number(document.getElementById('fire-rate').value) || 0) / 100 / 12;
        const target = Number(document.getElementById('fire-target').value) || 0;
        let bal = cur, months = 0;
        while (bal < target && months < 600) {
          bal = bal * (1 + rate) + monthly;
          months++;
        }
        const yrs = (months / 12).toFixed(1);
        resEl.innerHTML = bal >= target
          ? `Dengan modal saat ini <strong>${formatRpShort(cur)}</strong>, target <strong>${formatRpShort(target)}</strong> diperkirakan tercapai dalam <strong>${yrs} tahun</strong> (${months} bulan).`
          : `Butuh lebih dari 50 tahun dengan parameter ini—naikkan setoran bulanan atau target return.`;
      };
      if (document.getElementById('fire-monthly')) {
        ['fire-monthly', 'fire-rate', 'fire-target'].forEach(id => {
          document.getElementById(id).oninput = updateFIRE;
        });
        updateFIRE();
      }

      // Business view handlers
      const openAddBusinessModal = () => {
        if (isReadOnly()) return showToast('Mode Hanya Lihat — akses dibatasi', 'error');
        openModal(`
          <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Catat Transaksi Bisnis</h3>
          <form id="biz-form" class="space-y-3 text-sm">
            <select name="kind" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800">
              <option value="omzet">Omzet / Penjualan</option><option value="hpp">Modal / HPP</option><option value="ops">Biaya Operasional</option>
            </select>
            <input name="item" required placeholder="Keterangan (misal: Beli Infinix Note 60 Pro)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
            <input name="amount" type="number" required placeholder="Nominal (Rp)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" />
            <div class="flex justify-end gap-2">
              <button type="button" id="bz-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
              <button type="submit" class="glass-btn-3d px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan</button>
            </div>
          </form>
        `);
        document.getElementById('bz-cancel').onclick = closeModal;
        document.getElementById('biz-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const amt = Number(String(fd.get('amount') || '').replace(/\./g, ''));
          if (!amt || amt <= 0) return showToast('Nominal harus lebih dari 0', 'error');
          state.businessEntries.unshift({ id: 'biz-' + Date.now(), date: todayISO(), kind: fd.get('kind'), item: fd.get('item'), amount: amt, updatedAt: Date.now() });
          logActivity('Bisnis', `${fd.get('kind').toUpperCase()}: ${fd.get('item')} (${formatRp(amt)})`);
          saveState(); closeModal(); showToast('Catatan bisnis disimpan'); render();
        };
      };
      window._openAddBusinessModal = openAddBusinessModal;
      if (document.getElementById('biz-add-btn')) {
        document.getElementById('biz-add-btn').onclick = openAddBusinessModal;
      }
      if (document.getElementById('biz-withdraw-btn')) {
        document.getElementById('biz-withdraw-btn').onclick = () => {
          const omzet = state.businessEntries.filter(b => b.kind === 'omzet').reduce((s, b) => s + b.amount, 0);
          const cost = state.businessEntries.filter(b => b.kind !== 'omzet').reduce((s, b) => s + b.amount, 0);
          const profit = Math.max(0, omzet - cost);
          if (profit <= 0) return showToast('Belum ada laba bersih untuk ditarik', 'error');
          openAddTransactionModal({ type: 'income', amount: profit, category: 'Usaha Sampingan', note: 'Tarik Profit Bisnis Sampingan' });
        };
      }
      document.querySelectorAll('[data-del-biz]').forEach(btn => {
        btn.onclick = () => {
          if (isReadOnly()) return showToast('Mode Hanya Lihat — akses dibatasi', 'error');
          const id = btn.dataset.delBiz;
          const item = state.businessEntries.find(b => b.id === id);
          if (!item) return;
          openModal(`
            <div class="space-y-3 text-sm">
              <div class="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <i data-lucide="alert-triangle" class="w-5 h-5 shrink-0"></i>
                <h3 class="text-base font-bold">Hapus Catatan Bisnis?</h3>
              </div>
              <p class="text-xs text-slate-600 dark:text-slate-300">Catatan <strong>${escapeHtml(item.item)}</strong> (${formatRp(item.amount)}) akan dihapus dari pembukuan bisnis.</p>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="del-biz-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="button" id="del-biz-confirm" class="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold">Ya, Hapus</button>
              </div>
            </div>
          `);
          document.getElementById('del-biz-cancel').onclick = closeModal;
          document.getElementById('del-biz-confirm').onclick = () => {
            state.businessEntries = state.businessEntries.filter(b => b.id !== id);
            logActivity('Bisnis', `Menghapus catatan bisnis "${item.item}" (${formatRp(item.amount)})`);
            saveState(); closeModal(); showToast('Catatan bisnis dihapus'); render();
          };
        };
      });

      // FX Rates modal
      if (document.getElementById('edit-fx-btn')) {
        document.getElementById('edit-fx-btn').onclick = () => {
          openModal(`
            <h3 class="text-base font-bold text-navy-900 dark:text-white mb-3">Atur Kurs Mata Uang ke IDR</h3>
            <form id="fx-form" class="space-y-3 text-sm">
              <div><label class="text-xs text-slate-500">1 USD (Rp)</label><input name="usd" type="number" value="${state.fxRates?.USD || 15800}" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" /></div>
              <div><label class="text-xs text-slate-500">1 SGD (Rp)</label><input name="sgd" type="number" value="${state.fxRates?.SGD || 11800}" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-800" /></div>
              <div class="flex justify-end gap-2">
                <button type="button" id="fx-cancel" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Simpan Kurs</button>
              </div>
            </form>
          `);
          document.getElementById('fx-cancel').onclick = closeModal;
          document.getElementById('fx-form').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            state.fxRates = { IDR: 1, USD: Number(fd.get('usd')) || 15800, SGD: Number(fd.get('sgd')) || 11800 };
            saveState(); closeModal(); showToast('Kurs diperbarui'); render();
          };
        };
      }

      document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
        btn.onclick = toggleTheme;
      });
    }

    // ==================== THEME, PRIVACY & PIN ====================
    function applyTheme() {
      const html = document.documentElement;
      const isDark = state.theme === 'dark';
      html.classList.toggle('dark', isDark);
      document.querySelectorAll('.theme-icon-moon').forEach(el => el.classList.toggle('hidden', isDark));
      document.querySelectorAll('.theme-icon-sun').forEach(el => el.classList.toggle('hidden', !isDark));
      document.querySelectorAll('.theme-label').forEach(el => { el.textContent = isDark ? 'Light' : 'Malam'; });
    }

    function toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
      render();
    }

    function updatePrivacyUI() {
      const lbl = document.getElementById('privacy-label');
      if (lbl) lbl.textContent = state.privacyMode ? 'Saldo Tersembunyi' : 'Saldo Terlihat';
    }

    function openPinOverlay() {
      pinBuffer = '';
      updatePinDots();
      document.getElementById('pin-error').textContent = '';
      document.getElementById('pin-overlay').classList.remove('hidden');
    }

    function updatePinDots() {
      const dots = document.querySelectorAll('#pin-dots span');
      dots.forEach((d, i) => {
        d.className = i < pinBuffer.length
          ? 'w-3.5 h-3.5 rounded-full bg-skybrand-500 border-2 border-skybrand-500'
          : 'w-3.5 h-3.5 rounded-full border-2 border-skybrand-500';
      });
    }

    function closeMobileDrawer() {
      document.getElementById('mobile-drawer').classList.add('hidden');
    }

    // ==================== INIT ====================
    document.getElementById('privacy-toggle-btn').onclick = () => {
      state.privacyMode = !state.privacyMode;
      saveState();
      updatePrivacyUI();
      render();
    };
    function openGuideModal() {
      const items = [
        { title: '1. Dashboard & AI Smart Input', desc: 'Ketik transaksi dengan bahasa natural, misal: "Kopi 25rb pakai Dompet Tunai", "Gaji 10jt masuk BCA". Untuk kredit/cicilan/hutang, ketik misal: "pembelian hp via kredit harga 2,5 juta tenor 1 bulan tempo 25 desember" — otomatis masuk ke Hutang & Piutang!' },
        { title: '2. Transaksi & Budget', desc: 'Catat pemasukan, pengeluaran, atau transfer manual, atur batas budget bulanan per kategori, scan struk, atau import mutasi rekening (.CSV).' },
        { title: '3. Multi-Akun (Edit Saldo Manual)', desc: 'Tambahkan rekening Bank, E-Wallet, atau Tunai. Klik "Edit Saldo" pada kartu akun kapan saja untuk menyamakan saldo dengan rekening asli Anda.' },
        { title: '4. Tagihan & Rutin', desc: 'Catat tagihan bulanan (WiFi, listrik, langganan). Klik "Bayar" untuk mencatat pengeluaran otomatis, atau "Pengingat .ICS" untuk menyimpannya ke kalender HP.' },
        { title: '5. Aset & Sinking Fund', desc: 'Pantau dana darurat, target tabungan, atau biaya perawatan/pajak aset agar siap sebelum jatuh tempo.' },
        { title: '6. Portofolio Investasi', desc: 'Catat nilai investasi (Reksa Dana, Saham, Emas, SBN, Crypto) beserta target nilainya untuk memantau kekayaan bersih.' },
        { title: '7. Hutang & Piutang', desc: 'Catat cicilan, kartu kredit, PayLater, atau piutang teman lengkap dengan tenor dan tanggal jatuh tempo.' },
        { title: '8. Laporan, AI Analisis & Bisnis', desc: 'Lihat grafik arus kas, proyeksi FIRE (bebas finansial), hitung omzet/HPP/profit bisnis, rekap PPh Final UMKM 0,5% (bebas s/d omzet Rp500 jt/thn PP 55/2022), serta export laporan ke Excel (.XLS/.CSV) atau PDF.' },
        { title: '9. Pengaturan, PIN 6-Digit & Backup', desc: 'Aktifkan kunci PIN 6-digit terenkripsi SHA-256 (bisa diketik lewat keyboard laptop/HP). Gunakan "Backup JSON" & "Restore JSON" untuk memindahkan data antar perangkat.' }
      ];
      openModal(`
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-bold text-navy-900 dark:text-white">Panduan Penggunaan Hikami Cashflow</h3>
          <button type="button" id="guide-close-x" aria-label="Tutup" class="glass-btn-3d w-8 h-8 rounded-full bg-skybrand-400 text-white flex items-center justify-center shadow-md shrink-0"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>
        <div class="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1 text-xs">
          ${items.map(it => `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-navy-800/80 border border-slate-100 dark:border-slate-700/60">
              <p class="font-bold text-navy-900 dark:text-white mb-1">${it.title}</p>
              <p class="text-slate-600 dark:text-slate-300 leading-relaxed">${it.desc}</p>
            </div>
          `).join('')}
        </div>
        <div class="flex justify-end mt-4">
          <button type="button" id="guide-ok-btn" class="px-4 py-2 rounded-xl bg-skybrand-500 text-white text-xs font-semibold">Mengerti</button>
        </div>
      `);
      document.getElementById('guide-close-x').onclick = closeModal;
      document.getElementById('guide-ok-btn').onclick = closeModal;
    }

    document.getElementById('header-cloud-btn').onclick = openCloudAuthModal;
    if (document.getElementById('sidebar-profile-btn')) {
      document.getElementById('sidebar-profile-btn').onclick = openCloudAuthModal;
    }
    if (document.getElementById('sidebar-collapse-btn')) {
      document.getElementById('sidebar-collapse-btn').onclick = () => {
        const sb = document.getElementById('desktop-sidebar');
        const main = document.getElementById('main-area');
        const icon = document.getElementById('sidebar-collapse-icon');
        if (!sb || !main) return;
        const collapsed = sb.classList.toggle('is-collapsed');
        main.classList.toggle('md:pl-64', !collapsed);
        main.classList.toggle('md:pl-[5.25rem]', collapsed);
        if (icon) icon.classList.toggle('rotate-180', collapsed);
      };
    }
    document.getElementById('header-notif-btn').onclick = openNotificationsModal;
    document.getElementById('header-guide-btn').onclick = openGuideModal;
    if (document.getElementById('mobile-drawer-guide-btn')) {
      document.getElementById('mobile-drawer-guide-btn').onclick = () => { closeMobileDrawer(); openGuideModal(); };
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
        document.getElementById('hc-glass-picker-pop')?.remove();
        document.getElementById('hc-avatar-picker-pop')?.remove();
      }
    });
    window.addEventListener('resize', () => {
      const cur = NAV_ITEMS.find(n => n.id === state.activeTab) || NAV_ITEMS[0];
      const lang = state.lang || 'id';
      const el = document.getElementById('page-title');
      if (el) el.textContent = window.innerWidth < 640 ? (I18N_SHORT[lang]?.[cur.id] || cur.label) : (I18N_NAV[lang]?.[cur.id] || cur.label);
    });

    document.getElementById('header-lock-btn').onclick = () => {
      if (!state.pinHash && !state.pinCode) {
        showToast('Atur PIN terlebih dahulu di Pengaturan');
        return;
      }
      state.pinEnabled = true;
      isUnlocked = false;
      saveState();
      render();
      openPinOverlay();
    };
    document.getElementById('sidebar-quick-add').onclick = () => (state.activeTab === 'business' && window._openAddBusinessModal ? window._openAddBusinessModal() : openAddTransactionModal());
    document.getElementById('mobile-fab-add').onclick = () => (state.activeTab === 'business' && window._openAddBusinessModal ? window._openAddBusinessModal() : openAddTransactionModal());
    document.getElementById('mobile-menu-btn').onclick = () => document.getElementById('mobile-drawer').classList.remove('hidden');
    document.getElementById('mobile-drawer-close').onclick = closeMobileDrawer;
    document.getElementById('mobile-drawer-backdrop').onclick = closeMobileDrawer;
    document.getElementById('modal-root').onclick = (e) => { if (e.target.id === 'modal-root') closeModal(); };

    async function handlePinDigit(digit) {
      const rem = getRemainingLockSeconds();
      if (rem > 0) {
        document.getElementById('pin-error').textContent = `Terlalu banyak percobaan. Tunggu ${rem} detik.`;
        return;
      }
      if (pinBuffer.length >= 6) return;
      pinBuffer += digit;
      updatePinDots();
      if (pinBuffer.length === 4 && state.pinLength !== 6) {
        const legacyOk = await verifyPin(pinBuffer);
        if (legacyOk) {
          resetPinFailures();
          isUnlocked = true;
          pinBuffer = '';
          updatePinDots();
          document.getElementById('pin-overlay').classList.add('hidden');
          render();
          showToast('Terbuka (PIN 4 digit lama) — silakan ubah ke 6 digit di Pengaturan');
          return;
        }
      }
      if (pinBuffer.length === 6) {
        const entered = pinBuffer;
        const ok = await verifyPin(entered);
        if (ok) {
          resetPinFailures();
          isUnlocked = true;
          pinBuffer = '';
          updatePinDots();
          document.getElementById('pin-overlay').classList.add('hidden');
          render();
          showToast('Aplikasi terbuka');
        } else {
          const locked = recordPinFailure();
          document.getElementById('pin-error').textContent = locked
            ? `Terlalu banyak percobaan. Tunggu ${locked} detik.`
            : 'PIN salah, coba lagi';
          pinBuffer = '';
          setTimeout(updatePinDots, 250);
        }
      }
    }

    document.querySelectorAll('[data-pin-key]').forEach(btn => {
      btn.onclick = () => handlePinDigit(btn.dataset.pinKey);
    });
    document.getElementById('pin-clear').onclick = () => { pinBuffer = ''; updatePinDots(); };
    document.getElementById('pin-back').onclick = () => { pinBuffer = pinBuffer.slice(0, -1); updatePinDots(); };

    // Lupa PIN Recovery Flow
    if (document.getElementById('pin-forgot-btn')) {
      document.getElementById('pin-forgot-btn').onclick = () => {
        document.getElementById('pin-keypad-wrap')?.classList.add('hidden');
        document.getElementById('pin-forgot-panel')?.classList.remove('hidden');
        document.getElementById('pin-forgot-err').textContent = '';
        const desc = document.getElementById('pin-forgot-desc');
        const pwWrap = document.getElementById('pin-forgot-pw-wrap');
        const confirmBtn = document.getElementById('pin-forgot-confirm');
        if (sbUser) {
          desc.innerHTML = `Verifikasi password akun <strong>${escapeHtml(sbUser.email)}</strong> untuk menonaktifkan PIN lama dan membuka aplikasi.`;
          pwWrap?.classList.remove('hidden');
          confirmBtn.textContent = 'Verifikasi & Reset PIN';
        } else {
          desc.innerHTML = 'Mode Offline: Untuk melindungi privasi, mereset PIN tanpa akun Cloud akan <strong>mengosongkan data lokal</strong> di perangkat ini.';
          pwWrap?.classList.add('hidden');
          confirmBtn.textContent = 'Reset PIN & Data Lokal';
        }
      };
    }
    if (document.getElementById('pin-forgot-cancel')) {
      document.getElementById('pin-forgot-cancel').onclick = () => {
        document.getElementById('pin-forgot-panel')?.classList.add('hidden');
        document.getElementById('pin-keypad-wrap')?.classList.remove('hidden');
      };
    }
    if (document.getElementById('pin-forgot-confirm')) {
      document.getElementById('pin-forgot-confirm').onclick = async () => {
        const errEl = document.getElementById('pin-forgot-err');
        errEl.textContent = '';
        if (sbUser && sbClient) {
          const pw = String(document.getElementById('pin-forgot-pw')?.value || '');
          if (!pw) { errEl.textContent = 'Masukkan password akun Anda.'; return; }
          const { error } = await sbClient.auth.signInWithPassword({ email: sbUser.email, password: pw });
          if (error) { errEl.textContent = 'Password akun salah.'; return; }
          state.pinEnabled = false;
          state.pinHash = '';
          state.pinSalt = '';
          delete state.pinCode;
          resetPinFailures();
          isUnlocked = true;
          saveState();
          document.getElementById('pin-overlay').classList.add('hidden');
          document.getElementById('pin-forgot-panel')?.classList.add('hidden');
          document.getElementById('pin-keypad-wrap')?.classList.remove('hidden');
          showToast('PIN berhasil direset. Silakan atur PIN baru di Pengaturan.');
          render();
        } else {
          localStorage.removeItem('hikami_cashflow_guest');
          resetInMemoryState();
          state.pinEnabled = false;
          resetPinFailures();
          isUnlocked = true;
          saveState();
          document.getElementById('pin-overlay').classList.add('hidden');
          document.getElementById('pin-forgot-panel')?.classList.add('hidden');
          document.getElementById('pin-keypad-wrap')?.classList.remove('hidden');
          showToast('PIN & data lokal direset');
          render();
        }
      };
    }

    document.addEventListener('keydown', (e) => {
      const overlay = document.getElementById('pin-overlay');
      if (!overlay || overlay.classList.contains('hidden')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlePinDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        pinBuffer = pinBuffer.slice(0, -1);
        updatePinDots();
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        e.preventDefault();
        pinBuffer = '';
        updatePinDots();
      }
    });

    if (state.pinCode && !state.pinHash) {
      setNewPin(state.pinCode).catch((e) => console.warn('[HikamiCashflow]', e));
    }
    if (state.pinEnabled && !state.pinHash && !state.pinCode) {
      state.pinEnabled = false;
      isUnlocked = true;
      saveState();
    }
    document.getElementById('auth-tab-login').onclick = () => showAuthOverlay('login');
    document.getElementById('auth-tab-register').onclick = () => showAuthOverlay('register');
    document.getElementById('auth-toggle-pw').onclick = () => {
      const inp = document.getElementById('auth-pw-input');
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      const btn = document.getElementById('auth-toggle-pw');
      if (btn) btn.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
      if (window.lucide) lucide.createIcons();
    };
    document.getElementById('auth-forgot-btn').onclick = async () => {
      const errEl = document.getElementById('auth-main-err');
      errEl.textContent = '';
      if (!sbClient) { errEl.textContent = 'Koneksi server belum siap.'; return; }
      const email = String(document.querySelector('#auth-main-form input[name="email"]')?.value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errEl.textContent = 'Masukkan email Anda terlebih dahulu di kolom Email.';
        return;
      }
      const { error } = await sbClient.auth.resetPasswordForEmail(email, { redirectTo: 'https://hikami-cashflow.vercel.app/' });
      if (error) { errEl.textContent = error.message; return; }
      showToast(`Link reset password dikirim ke ${email}. Cek inbox/spam.`);
    };
    document.getElementById('auth-guest-btn').onclick = () => {
      try { sessionStorage.setItem('hc_guest', '1'); } catch (e) { console.warn('[HikamiCashflow]', e); }
      state = loadStateForKey('hikami_cashflow_guest');
      document.getElementById('auth-overlay').classList.add('hidden');
      render();
    };
    document.getElementById('auth-main-form').onsubmit = async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('auth-main-err');
      errEl.textContent = '';
      if (!sbClient) { errEl.textContent = 'Koneksi server belum siap, coba muat ulang.'; return; }
      const fd = new FormData(e.target);
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const password = String(fd.get('password') || '');
      const isReg = window._authMode === 'register';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { errEl.textContent = 'Format email tidak valid.'; return; }
      const pwCheck = validateStrongPassword(password);
      if (!pwCheck.ok) { errEl.textContent = pwCheck.msg; return; }

      if (isReg) {
        const nameCheck = validateFullName(fd.get('fullName'));
        if (!nameCheck.ok) { errEl.textContent = nameCheck.msg; return; }
        const phoneCheck = validateIndoPhone(fd.get('phone'));
        if (!phoneCheck.ok) { errEl.textContent = phoneCheck.msg; return; }

        const res = await sbClient.auth.signUp({
          email,
          password,
          options: { data: { full_name: nameCheck.value, phone: phoneCheck.value } }
        });
        if (res.error) { errEl.textContent = res.error.message; return; }
        sbUser = res.data?.user || null;
        if (!res.data?.session) {
          errEl.textContent = '';
          showToast('Pendaftaran berhasil! Cek email Anda untuk verifikasi lalu Masuk.', 'info');
          showAuthOverlay('login');
          return;
        }
        try { sessionStorage.removeItem('hc_guest'); } catch (e) { console.warn('[HikamiCashflow]', e); }
        resetInMemoryState();
        document.getElementById('auth-overlay').classList.add('hidden');
        showToast('Akun terdaftar & data terenkripsi aktif!');
        await syncWorkspaceFromCloud();
      } else {
        const res = await sbClient.auth.signInWithPassword({ email, password });
        if (res.error) {
          const msg = String(res.error.message || '').toLowerCase();
          errEl.textContent = msg.includes('confirm')
            ? 'Email belum diverifikasi. Cek inbox/spam Anda untuk klik link aktivasi.'
            : 'Email atau password salah.';
          return;
        }
        sbUser = res.data?.user || null;
        try { sessionStorage.removeItem('hc_guest'); } catch (e) { console.warn('[HikamiCashflow]', e); }
        resetInMemoryState();
        document.getElementById('auth-overlay').classList.add('hidden');
        showToast('Berhasil masuk!');
        await syncWorkspaceFromCloud();
      }
    };

    document.querySelectorAll('[data-set-lang]').forEach(btn => {
      btn.onclick = () => {
        state.lang = btn.dataset.setLang;
        saveState();
        render();
      };
    });
    document.querySelectorAll('[data-set-theme]').forEach(btn => {
      btn.onclick = () => {
        state.theme = btn.dataset.setTheme;
        applyTheme();
        saveState();
        updateCapsuleToggles();
        render();
      };
    });

    applyTheme();
    updatePrivacyUI();
    render();
    initSupabase().then(() => {
      if (!sbUser && !state.pinEnabled) {
        let isGuest = false;
        try { isGuest = sessionStorage.getItem('hc_guest') === '1'; } catch (e) { console.warn('[HikamiCashflow]', e); }
        if (!isGuest) showAuthOverlay('login');
        else if (!state.onboarded && state.transactions.length === 0) openOnboardingModal();
      } else if (sbUser && !state.onboarded && state.transactions.length === 0 && !isReadOnly()) {
        openOnboardingModal();
      }
    });
    if (state.pinEnabled) openPinOverlay();
    setTimeout(() => { if (typeof checkAppUpdate === 'function') checkAppUpdate(false); }, 2500);
