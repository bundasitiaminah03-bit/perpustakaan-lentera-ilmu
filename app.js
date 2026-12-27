/* =====================================================================
   Perpustakaan Lentera Ilmu — Main Interactive Application Logic
   ===================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'lentera_ilmu_state_v1';
  const THEME_KEY = 'lentera_ilmu_theme';

  const QUOTES = [
    { text: '“Aku rela di penjara asalkan bersama buku, karena dengan buku aku bebas.”', author: '— Mohammad Hatta' },
    { text: '“Membaca adalah alat paling dasar untuk meraih hidup yang baik dan bermakna.”', author: '— Joseph Addison' },
    { text: '“Satu buku yang tepat mampu menyalakan seribu lentera di dalam pikiran.”', author: '— Perpustakaan Lentera Ilmu' },
    { text: '“Orang boleh pandai setinggi langit, tapi selama ia tidak menulis, ia akan hilang di dalam masyarakat.”', author: '— Pramoedya Ananta Toer' },
  ];

  const VIEW_META = {
    beranda: { title: 'Beranda Perpustakaan', sub: 'Ringkasan aktivitas, statistik, dan pintasan layanan Lentera Ilmu' },
    katalog: { title: 'Katalog Buku Interaktif', sub: 'Jelajahi, cari, simpan favorit, beri ulasan, dan pinjam koleksi' },
    absensi: { title: 'Absensi Hadir Pengunjung', sub: 'Catat hari, jam masuk, jam pulang, dan tujuan kunjungan secara real-time' },
    'pinjaman-saya': { title: 'Pinjaman & Favorit Saya', sub: 'Pantau status buku yang sedang dipinjam, kartu anggota, dan bookmark' },
    usulan: { title: 'Usulan Buku Baru', sub: 'Sampaikan rekomendasi pengadaan buku untuk memperkaya rak perpustakaan' },
    sirkulasi: { title: 'Peminjaman & Pengembalian', sub: 'Kelola transaksi sirkulasi, perpanjangan, dan perhitungan denda otomatis' },
    'kelola-buku': { title: 'Pemasukan & Kelola Buku', sub: 'Tambahkan koleksi baru, perbarui stok, lokasi rak, dan kondisi buku' },
    anggota: { title: 'Data Anggota & Pemustaka', sub: 'Kelola anggota terdaftar, kartu anggota digital, dan riwayat pinjam' },
    ekspor: { title: 'Ekspor Spreadsheet & Pengaturan', sub: 'Unduh seluruh catatan ke Excel (.xlsx) multi-sheet, CSV, atau cadangan JSON' },
  };

  let state = loadState();
  let currentRole = 'pembaca';
  let currentView = 'beranda';
  let catalogCategory = 'Semua';
  let loanTab = 'all';
  let confirmCallback = null;
  let activeDetailBookId = null;
  let selectedReviewRating = 5;

  // ---------- Persistence ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.books) && Array.isArray(parsed.attendance)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Gagal membaca localStorage, memuat data demo.', e);
    }
    return createInitialData();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast('Penyimpanan browser penuh, silakan ekspor backup JSON.', 'error');
    }
  }

  // ---------- Utilities ----------
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nextId(prefix, list) {
    let max = 0;
    for (const item of list) {
      const num = parseInt(String(item.id || '').replace(/\D+/g, ''), 10);
      if (num > max) max = num;
    }
    return `${prefix}-${String(max + 1).padStart(3, '0')}`;
  }

  function getBook(id) {
    return state.books.find((b) => b.id === id);
  }

  function getMember(id) {
    return state.members.find((m) => m.id === id);
  }

  function getAverageRating(book) {
    if (!book.reviews || !book.reviews.length) return 0;
    const sum = book.reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    return sum / book.reviews.length;
  }

  function computeLoanMetrics(loan) {
    const today = toIsoDate(new Date());
    const finePerDay = Number(state.settings.finePerDay || 1000);
    if (loan.status === 'Dikembalikan') {
      return {
        isOverdue: false,
        lateDays: 0,
        estimatedFine: Number(loan.finePaid || 0),
        statusLabel: 'Dikembalikan',
        badgeClass: 'badge-success',
      };
    }
    const diff = daysBetween(loan.dueDate, today);
    if (diff > 0) {
      return {
        isOverdue: true,
        lateDays: diff,
        estimatedFine: diff * finePerDay,
        statusLabel: `Terlambat ${diff} hr`,
        badgeClass: 'badge-danger',
      };
    }
    if (diff === 0) {
      return {
        isOverdue: false,
        lateDays: 0,
        estimatedFine: 0,
        statusLabel: 'Jatuh Tempo Hari Ini',
        badgeClass: 'badge-warning',
      };
    }
    return {
      isOverdue: false,
      lateDays: 0,
      estimatedFine: 0,
      statusLabel: `Dipinjam (${Math.abs(diff)} hr lagi)`,
      badgeClass: 'badge-info',
    };
  }

  function showToast(message, type = 'default') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const icon = type === 'error' ? '✕' : type === 'success' ? '✓' : '✦';
    el.innerHTML = `<span style="font-weight:800">${icon}</span><span>${esc(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function askConfirm(title, message, onAccept, acceptText = 'Ya, Lanjutkan') {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmAcceptBtn').textContent = acceptText;
    confirmCallback = onAccept;
    openDialog('confirmDialog');
  }

  // ---------- Modern Web Guidance: Dialog Light-Dismiss & Exit Fallback ----------
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
  }

  function openDialog(id) {
    const dlg = document.getElementById(id);
    if (!dlg) return;
    dlg.removeAttribute('data-closing');
    if (!dlg.open) dlg.showModal();
  }

  async function closeTopLayer(dlg) {
    if (!dlg || !dlg.open) return;
    if (!supportsTopLayerExit()) {
      dlg.setAttribute('data-closing', '');
      const animations = dlg.getAnimations ? dlg.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 320)),
        ]);
      }
      if (!dlg.hasAttribute('data-closing')) return;
      dlg.removeAttribute('data-closing');
    }
    dlg.close();
  }

  function setupDialogs() {
    document.querySelectorAll('dialog').forEach((dlg) => {
      dlg.addEventListener('cancel', (e) => {
        e.preventDefault();
        closeTopLayer(dlg);
      });

      // Fallback for browsers without closedby="any" (e.g. Safari)
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        dlg.addEventListener('click', (event) => {
          if (event.target !== dlg) return;
          const rect = dlg.getBoundingClientRect();
          const inside =
            rect.top <= event.clientY &&
            event.clientY <= rect.top + rect.height &&
            rect.left <= event.clientX &&
            event.clientX <= rect.left + rect.width;
          if (!inside) closeTopLayer(dlg);
        });
      }
    });

    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dlg = document.getElementById(btn.dataset.closeDialog);
        closeTopLayer(dlg);
      });
    });

    document.getElementById('confirmAcceptBtn').addEventListener('click', () => {
      const fn = confirmCallback;
      confirmCallback = null;
      closeTopLayer(document.getElementById('confirmDialog'));
      if (typeof fn === 'function') fn();
    });
  }

  // ---------- Modern Web Guidance: Form Validation ARIA Sync ----------
  function setupAriaValidation() {
    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.appendChild(announcer);
    let timer;

    const linkError = (el, shown) => {
      const errorId = el.dataset?.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const syncAria = (el, announce = false) => {
      if (!el?.matches?.('input, select, textarea')) return;
      let isInvalid = false;
      try {
        isInvalid = el.matches(':user-invalid');
      } catch {
        isInvalid = el.classList.contains('user-invalid-fallback');
      }
      el.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
      linkError(el, isInvalid);
      if (isInvalid && announce && el.dataset?.error) {
        const err = document.getElementById(el.dataset.error);
        if (err) {
          clearTimeout(timer);
          timer = setTimeout(() => {
            announcer.textContent = err.textContent.trim();
          }, 450);
        }
      }
    };

    const supportsUserInvalid = window.CSS?.supports?.('selector(:user-invalid)');
    const dirtyState = new WeakMap();

    document.querySelectorAll('input, select, textarea').forEach((el) => el.setAttribute('aria-invalid', 'false'));

    document.addEventListener('blur', (e) => {
      const el = e.target;
      if (!supportsUserInvalid && el?.checkValidity) {
        const st = dirtyState.get(el) || { interacted: false, blurred: false };
        st.blurred = true;
        dirtyState.set(el, st);
        if (st.interacted) {
          el.classList.toggle('user-invalid-fallback', !el.validity.valid);
          el.classList.toggle('user-valid-fallback', el.validity.valid);
        }
      }
      syncAria(el, true);
    }, true);

    document.addEventListener('input', (e) => {
      const el = e.target;
      if (!supportsUserInvalid && el?.checkValidity) {
        const st = dirtyState.get(el) || { interacted: false, blurred: false };
        st.interacted = true;
        dirtyState.set(el, st);
        if (st.blurred) {
          el.classList.toggle('user-invalid-fallback', !el.validity.valid);
          el.classList.toggle('user-valid-fallback', el.validity.valid);
        }
      }
      if (el.hasAttribute?.('aria-invalid')) syncAria(el);
    });

    document.addEventListener('invalid', (e) => {
      const el = e.target;
      if (!supportsUserInvalid && el?.checkValidity) {
        dirtyState.set(el, { interacted: true, blurred: true });
        el.classList.add('user-invalid-fallback');
        el.classList.remove('user-valid-fallback');
      }
      syncAria(el, false);
    }, true);

    document.addEventListener('reset', (e) => {
      setTimeout(() => {
        [...(e.target.elements || [])].forEach((el) => {
          el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
          syncAria(el, false);
        });
      });
    }, true);
  }

  // ---------- Live Clock ----------
  function startClock() {
    const update = () => {
      const now = new Date();
      const dayName = LENTERA_DAYS_ID[now.getDay()];
      const dateFull = `${now.getDate()} ${LENTERA_MONTHS_ID[now.getMonth()]} ${now.getFullYear()}`;
      const timeStr = [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map((v) => String(v).padStart(2, '0'))
        .join(':');

      document.getElementById('liveDate').textContent = `${dayName}, ${dateFull}`;
      document.getElementById('liveTime').textContent = `${timeStr} WIB`;

      document.getElementById('attDayDisplay').textContent = dayName;
      document.getElementById('attDateDisplay').textContent = dateFull;
      document.getElementById('attTimeDisplay').textContent = timeStr;
    };
    update();
    setInterval(update, 1000);

    // Rotate quote based on day of month
    const q = QUOTES[new Date().getDate() % QUOTES.length];
    document.getElementById('dailyQuote').textContent = q.text;
    document.getElementById('dailyQuoteAuthor').textContent = q.author;
  }

  // ---------- Theme Toggle ----------
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') applyTheme('dark');
    else applyTheme('light');

    document.getElementById('themeToggle').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      localStorage.setItem(THEME_KEY, next);
      showToast(next === 'dark' ? 'Mode Malam Baca diaktifkan' : 'Mode Terang diaktifkan');
    });
  }

  function applyTheme(mode) {
    document.documentElement.dataset.theme = mode;
    const toggleBtn = document.getElementById('themeToggle');
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', String(mode === 'dark'));
    const icon = document.getElementById('themeIcon');
    if (mode === 'dark') {
      icon.innerHTML = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
    } else {
      icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }
  }

  // ---------- Navigation & Role Switcher ----------
  function setRole(role) {
    currentRole = role;
    document.querySelectorAll('.role-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.role === role));
    });
    const pill = document.getElementById('rolePill');
    pill.textContent = role === 'petugas' ? 'Mode Petugas' : 'Mode Pembaca';
    pill.classList.toggle('petugas', role === 'petugas');

    document.querySelectorAll('.staff-only').forEach((el) => {
      el.hidden = role !== 'petugas';
    });

    showToast(
      role === 'petugas'
        ? 'Beralih ke antarmuka Petugas Perpustakaan (akses penuh kelola buku & sirkulasi).'
        : 'Beralih ke antarmuka Pembaca & Pemustaka.'
    );
    renderAll();
  }

  function navigate(view) {
    if (!VIEW_META[view]) view = 'beranda';
    currentView = view;

    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${view}`);
    });
    document.querySelectorAll('.nav-item').forEach((item) => {
      if (item.dataset.view === view) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });

    document.getElementById('pageTitle').textContent = VIEW_META[view].title;
    document.getElementById('pageSubtitle').textContent = VIEW_META[view].sub;

    // Close mobile sidebar
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');

    renderView(view);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // ---------- Rendering Master ----------
  function updateSidebarBadges() {
    const today = toIsoDate(new Date());
    const todayVisits = state.attendance.filter((a) => a.date === today).length;
    const overdueCount = state.loans.filter((l) => l.status !== 'Dikembalikan' && computeLoanMetrics(l).isOverdue).length;
    const pendingReq = state.requests.filter((r) => r.status === 'Menunggu').length;

    document.getElementById('badgeBooks').textContent = state.books.length;
    document.getElementById('badgeTodayVisits').textContent = todayVisits;
    document.getElementById('badgeRequests').textContent = pendingReq;

    const overdueEl = document.getElementById('badgeOverdue');
    overdueEl.textContent = overdueCount;
    overdueEl.hidden = overdueCount === 0;
  }

  function renderAll() {
    updateSidebarBadges();
    populateSelects();
    renderView(currentView);
  }

  function renderView(view) {
    switch (view) {
      case 'beranda': renderDashboard(); break;
      case 'katalog': renderCatalog(); break;
      case 'absensi': renderAttendance(); break;
      case 'pinjaman-saya': renderMyLoans(); break;
      case 'usulan': renderRequests(); break;
      case 'sirkulasi': renderLoans(); break;
      case 'kelola-buku': renderManageBooks(); break;
      case 'anggota': renderMembers(); break;
      case 'ekspor': renderExportCenter(); break;
    }
  }

  function populateSelects() {
    // Member selects
    const memberOptions =
      `<option value="">— Pilih anggota —</option>` +
      state.members.map((m) => `<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.kode)})</option>`).join('');

    const attSel = document.getElementById('attMemberSelect');
    const prevAtt = attSel.value;
    attSel.innerHTML = memberOptions;
    attSel.value = prevAtt;

    const readerSw = document.getElementById('readerMemberSwitcher');
    readerSw.innerHTML = state.members
      .map((m) => `<option value="${esc(m.id)}">${esc(m.name)} — ${esc(m.kode)} (${esc(m.roleType)})</option>`)
      .join('');
    if (state.members.some((m) => m.id === state.settings.activeMemberId)) {
      readerSw.value = state.settings.activeMemberId;
    }

    // Category selects
    const catOpts = LENTERA_CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    document.getElementById('bfCategory').innerHTML = catOpts;
    document.getElementById('reqCategory').innerHTML = catOpts;

    const manageCat = document.getElementById('manageBookCat');
    const prevMC = manageCat.value;
    manageCat.innerHTML = `<option value="Semua">Semua Kategori</option>` + catOpts;
    manageCat.value = prevMC || 'Semua';

    // Cover swatches inside book form
    const swatchWrap = document.getElementById('bfThemeSwatches');
    const currentTheme = document.getElementById('bfTheme').value || 'emerald';
    swatchWrap.innerHTML = LENTERA_COVER_THEMES.map(
      (t) =>
        `<button type="button" class="cover-swatch ${t.id === currentTheme ? 'selected' : ''}" data-theme-id="${t.id}" style="background:${t.bg}" title="${esc(t.name)}" aria-label="Warna sampul ${esc(t.name)}"></button>`
    ).join('');
    swatchWrap.querySelectorAll('.cover-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('bfTheme').value = btn.dataset.themeId;
        swatchWrap.querySelectorAll('.cover-swatch').forEach((s) => s.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });

    // Settings form values
    document.getElementById('setLibraryName').value = state.settings.libraryName || 'Perpustakaan Lentera Ilmu';
    document.getElementById('setOfficerName').value = state.settings.officerName || 'Rina Kusuma';
    document.getElementById('setFinePerDay').value = state.settings.finePerDay ?? 1000;
    document.getElementById('setLoanDays').value = state.settings.defaultLoanDays ?? 7;
  }

  // ---------- Bespoke Category SVG Book Emblem ----------
  function getBookEmblemSvg(category) {
    const map = {
      'Sastra & Fiksi': '<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>',
      'Pengembangan Diri': '<circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
      'Sejarah & Budaya': '<path d="M3 21h18M4 18h16M6 18V9M10 18V9M14 18V9M18 18V9M12 3l9 5H3l9-5z"/>',
      'Sains & Teknologi': '<circle cx="12" cy="12" r="2.5"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
      'Pendidikan': '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5"/>',
      'Biografi': '<path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/>',
      'Referensi & Umum': '<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
    };
    const inner = map[category] || map['Sastra & Fiksi'];
    return `<svg class="book-cover-emblem" viewBox="0 0 24 24" fill="none" stroke="#FFFDF9" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  // ---------- 1. DASHBOARD ----------
  function renderDashboard() {
    const today = toIsoDate(new Date());
    const totalTitles = state.books.length;
    const totalCopies = state.books.reduce((s, b) => s + Number(b.totalStock || 0), 0);
    const availCopies = state.books.reduce((s, b) => s + Number(b.availableStock || 0), 0);
    const todayVisits = state.attendance.filter((a) => a.date === today).length;
    const activeLoans = state.loans.filter((l) => l.status !== 'Dikembalikan');
    const overdueLoans = activeLoans.filter((l) => computeLoanMetrics(l).isOverdue);
    const stillInside = state.attendance.filter((a) => !a.timeOut).length;

    document.getElementById('dashboardKpis').innerHTML = `
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Total Judul Buku</div>
          <div class="kpi-value">${totalTitles}</div>
          <div class="kpi-meta positive">${availCopies} dari ${totalCopies} eksemplar tersedia</div>
        </div>
        <div class="kpi-icon emerald">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        </div>
      </div>

      <div class="kpi-card">
        <div>
          <div class="kpi-label">Kunjungan Hari Ini</div>
          <div class="kpi-value">${todayVisits}</div>
          <div class="kpi-meta">${state.attendance.length} total log absensi</div>
        </div>
        <div class="kpi-icon amber">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
        </div>
      </div>

      <div class="kpi-card">
        <div>
          <div class="kpi-label">Sedang Dipinjam</div>
          <div class="kpi-value">${activeLoans.length}</div>
          <div class="kpi-meta ${overdueLoans.length ? 'danger' : 'positive'}">
            ${overdueLoans.length ? `${overdueLoans.length} buku terlambat` : 'Semua tepat waktu'}
          </div>
        </div>
        <div class="kpi-icon ${overdueLoans.length ? 'danger' : 'info'}">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
        </div>
      </div>

      <div class="kpi-card">
        <div>
          <div class="kpi-label">Anggota Terdaftar</div>
          <div class="kpi-value">${state.members.length}</div>
          <div class="kpi-meta">${state.requests.filter((r) => r.status === 'Menunggu').length} usulan buku menunggu</div>
        </div>
        <div class="kpi-icon info">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>
        </div>
      </div>
    `;

    // Featured Books Shelf
    const featured = [...state.books]
      .sort((a, b) => getAverageRating(b) - getAverageRating(a))
      .slice(0, 4);
    const shelfWrap = document.getElementById('featuredShelf');
    shelfWrap.innerHTML = featured
      .map((b) => {
        const avg = getAverageRating(b);
        return `
          <div class="shelf-book-card" data-open-shelf="${esc(b.id)}" role="button" tabindex="0">
            <div class="shelf-cover" style="background:${getCoverGradient(b.theme)}">
              ${getBookEmblemSvg(b.category)}
              <span class="book-cat-tag" style="align-self:flex-start; position:relative; z-index:2; font-size:0.58rem">${esc(b.category.split(' ')[0])}</span>
              <div style="position:relative; z-index:2">
                <div class="book-cover-rule" style="width:24px; margin-bottom:0.3rem"></div>
                <div style="font-family:var(--font-display); font-size:0.95rem; font-weight:700; line-height:1.15; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden">${esc(b.title)}</div>
              </div>
            </div>
            <div class="shelf-body">
              <div class="shelf-title">${esc(b.title)}</div>
              <div class="shelf-author">${esc(b.author)}</div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.2rem; font-size:0.72rem">
                <span class="rating-inline">★ ${avg ? avg.toFixed(1) : 'Baru'}</span>
                <span style="color:${b.availableStock > 0 ? 'var(--success)' : 'var(--danger)'}; font-weight:700">${b.availableStock > 0 ? 'Tersedia' : 'Habis'}</span>
              </div>
            </div>
          </div>`;
      })
      .join('');
    shelfWrap.querySelectorAll('[data-open-shelf]').forEach((card) => {
      card.addEventListener('click', () => openBookDetail(card.dataset.openShelf));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openBookDetail(card.dataset.openShelf);
        }
      });
    });

    // Visits 7-day bar chart
    const days = [];
    for (let i = -6; i <= 0; i++) {
      const iso = daysOffsetIso(i);
      const count = state.attendance.filter((a) => a.date === iso).length;
      days.push({ iso, label: formatDayName(iso).slice(0, 3), fullDay: formatDayName(iso), count, isToday: i === 0 });
    }
    const maxV = Math.max(...days.map((d) => d.count), 1);
    const totalWeek = days.reduce((s, d) => s + d.count, 0);
    const peakDay = days.reduce((best, cur) => (cur.count >= best.count ? cur : best), days[0]);
    document.getElementById('visitsChart').innerHTML = days
      .map(
        (d) => `
      <div class="bar-col ${d.isToday ? 'today' : ''}" title="${esc(d.fullDay)}, ${esc(formatDateID(d.iso))}: ${d.count} kunjungan">
        <span class="bar-count">${d.count}</span>
        <div class="bar-track">
          <div class="bar-fill" style="height:${Math.max(Math.round((d.count / maxV) * 100), d.count ? 12 : 4)}%"></div>
        </div>
        <span class="bar-label">${esc(d.label)}</span>
      </div>`
      )
      .join('');

    document.getElementById('visitsChartSummary').innerHTML = `
      <div class="chart-stat-box"><span>Total 7 Hari</span><strong>${totalWeek} org</strong></div>
      <div class="chart-stat-box"><span>Rata-rata / Hari</span><strong>${(totalWeek / 7).toFixed(1)}</strong></div>
      <div class="chart-stat-box"><span>Hari Teramai</span><strong>${esc(peakDay.fullDay)} (${peakDay.count})</strong></div>
    `;

    // Category distribution
    const catColors = ['#114741', '#D97706', '#1D7A70', '#B45309', '#2B6CB0', '#9D174D', '#4D7C0F'];
    const catCounts = LENTERA_CATEGORIES.map((c, idx) => ({
      name: c,
      count: state.books.filter((b) => b.category === c).length,
      color: catColors[idx % catColors.length],
    })).filter((c) => c.count > 0);
    const maxC = Math.max(...catCounts.map((c) => c.count), 1);
    document.getElementById('categoryChart').innerHTML = catCounts
      .map(
        (c) => `
      <div class="dist-row">
        <div class="dist-head"><span>${esc(c.name)}</span><span>${c.count} judul</span></div>
        <div class="dist-bar"><div class="dist-bar-fill" style="width:${Math.round((c.count / maxC) * 100)}%; background:${c.color}"></div></div>
      </div>`
      )
      .join('');

    // Active loans snapshot
    const prioritized = [...activeLoans].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
    const activeWrap = document.getElementById('dashboardActiveLoans');
    if (!prioritized.length) {
      activeWrap.innerHTML = `<div class="empty-state"><h4>Tidak ada pinjaman aktif</h4><p>Semua koleksi buku berada di rak perpustakaan.</p></div>`;
    } else {
      activeWrap.innerHTML = `
        <div class="stack-sm">
          ${prioritized
            .map((l) => {
              const bk = getBook(l.bookId);
              const mb = getMember(l.memberId);
              const met = computeLoanMetrics(l);
              return `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.7rem 0.85rem; border:1px solid var(--border); border-radius:12px; background:var(--surface-elevated); flex-wrap:nowrap">
                  <div style="min-width:0; flex:1">
                    <div style="font-weight:700; font-size:0.87rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis">${esc(bk ? bk.title : 'Buku Dihapus')}</div>
                    <div style="font-size:0.75rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis">${esc(mb ? mb.name : '-')} • JT ${esc(formatShortDateID(l.dueDate))}</div>
                  </div>
                  <div style="display:flex; align-items:center; gap:0.45rem; flex-shrink:0">
                    <span class="badge ${met.badgeClass}">${esc(met.statusLabel)}</span>
                    <button type="button" class="btn btn-secondary btn-sm" data-quick-return="${esc(l.id)}">Kembali</button>
                  </div>
                </div>`;
            })
            .join('')}
        </div>`;
      activeWrap.querySelectorAll('[data-quick-return]').forEach((btn) => {
        btn.addEventListener('click', () => returnBookLoan(btn.dataset.quickReturn));
      });
    }

    // Announcements
    document.getElementById('announcementList').innerHTML = state.announcements
      .map(
        (an) => `
      <div class="announcement-item ${an.type === 'info' ? 'info' : ''}">
        <div class="announcement-top">
          <span class="announcement-title">${esc(an.title)}</span>
          <span class="announcement-date">${esc(formatShortDateID(an.date))}</span>
        </div>
        <p class="announcement-body">${esc(an.body)}</p>
      </div>`
      )
      .join('');
  }

  // ---------- 2. CATALOG ----------
  function renderCatalog() {
    const chips = ['Semua', ...LENTERA_CATEGORIES];
    const chipWrap = document.getElementById('catalogCategoryChips');
    chipWrap.innerHTML = chips
      .map(
        (c) =>
          `<button type="button" class="chip ${c === catalogCategory ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`
      )
      .join('');
    chipWrap.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        catalogCategory = btn.dataset.cat;
        renderCatalog();
      });
    });

    const query = document.getElementById('catalogSearch').value.trim().toLowerCase();
    const avail = document.getElementById('catalogAvailability').value;
    const sortBy = document.getElementById('catalogSort').value;

    let list = state.books.filter((b) => {
      if (catalogCategory !== 'Semua' && b.category !== catalogCategory) return false;
      if (avail === 'available' && b.availableStock <= 0) return false;
      if (avail === 'empty' && b.availableStock > 0) return false;
      if (avail === 'saved' && !state.bookmarks.includes(b.id)) return false;
      if (query) {
        const hay = `${b.title} ${b.author} ${b.publisher} ${b.isbn} ${b.kode} ${b.rack} ${b.category}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'author') return a.author.localeCompare(b.author);
      if (sortBy === 'year-desc') return Number(b.year || 0) - Number(a.year || 0);
      if (sortBy === 'rating') return getAverageRating(b) - getAverageRating(a);
      return String(b.dateAdded || '').localeCompare(String(a.dateAdded || ''));
    });

    const grid = document.getElementById('catalogGrid');
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h4>Tidak ada buku yang cocok</h4><p>Coba ubah kata kunci pencarian atau filter kategori.</p></div>`;
      return;
    }

    grid.innerHTML = list.map((b) => buildBookCardHtml(b)).join('');
    bindBookCardActions(grid);
  }

  function buildBookCardHtml(b) {
    const isSaved = state.bookmarks.includes(b.id);
    const avg = getAverageRating(b);
    const stockBadge =
      b.availableStock > 0
        ? `<span class="badge badge-success">Tersedia (${b.availableStock}/${b.totalStock})</span>`
        : `<span class="badge badge-danger">Habis Dipinjam</span>`;
    return `
      <article class="book-card">
        <div class="book-cover" style="background:${getCoverGradient(b.theme)}" data-open-book="${esc(b.id)}">
          ${getBookEmblemSvg(b.category)}
          <div class="book-cover-top">
            <span class="book-cat-tag">${esc(b.category)}</span>
            <button type="button" class="bookmark-btn ${isSaved ? 'saved' : ''}" data-bookmark="${esc(b.id)}" aria-label="${isSaved ? 'Hapus dari favorit' : 'Simpan ke favorit'}" title="Favorit">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            </button>
          </div>
          <div class="book-cover-bottom">
            <div class="book-cover-rule"></div>
            <div class="book-cover-title">${esc(b.title)}</div>
            <div class="book-cover-author">${esc(b.author)}</div>
          </div>
        </div>
        <div class="book-body">
          <div class="book-meta-row">
            <span>Rak ${esc(b.rack || '-')} • ${esc(b.year || '-')}</span>
            <span class="rating-inline">★ ${avg ? avg.toFixed(1) : 'Baru'}</span>
          </div>
          <p class="book-synopsis">${esc(b.synopsis || 'Belum ada sinopsis.')}</p>
          <div class="book-footer">
            ${stockBadge}
            <div style="display:flex; gap:0.35rem">
              <button type="button" class="btn btn-secondary btn-sm" data-open-book="${esc(b.id)}">Detail</button>
              <button type="button" class="btn btn-primary btn-sm" data-borrow-book="${esc(b.id)}" ${b.availableStock <= 0 ? 'disabled' : ''}>Pinjam</button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function bindBookCardActions(container) {
    container.querySelectorAll('[data-bookmark]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.bookmark;
        const idx = state.bookmarks.indexOf(id);
        if (idx >= 0) {
          state.bookmarks.splice(idx, 1);
          showToast('Buku dihapus dari rak favorit.');
        } else {
          state.bookmarks.push(id);
          showToast('Buku disimpan ke rak favorit!', 'success');
        }
        saveState();
        renderView(currentView);
      });
    });

    container.querySelectorAll('[data-open-book]').forEach((el) => {
      el.addEventListener('click', () => openBookDetail(el.dataset.openBook));
    });

    container.querySelectorAll('[data-borrow-book]').forEach((btn) => {
      btn.addEventListener('click', () => openLoanForm(btn.dataset.borrowBook));
    });
  }

  function openBookDetail(bookId) {
    const b = getBook(bookId);
    if (!b) return;
    activeDetailBookId = bookId;
    selectedReviewRating = 5;

    const avg = getAverageRating(b);
    const reviewsHtml =
      b.reviews && b.reviews.length
        ? b.reviews
            .map(
              (r) => `
          <div class="review-item">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.2rem">
              <strong style="font-size:0.84rem">${esc(r.user)}</strong>
              <span style="font-size:0.75rem; color:var(--amber-600); font-weight:700">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)} • ${esc(formatShortDateID(r.date))}</span>
            </div>
            <p style="font-size:0.82rem; color:var(--text-secondary)">${esc(r.comment)}</p>
          </div>`
            )
            .join('')
        : `<p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:0.75rem">Belum ada ulasan pembaca. Jadilah yang pertama mengulas buku ini!</p>`;

    document.getElementById('bookDetailTitle').textContent = b.title;
    document.getElementById('bookDetailBody').innerHTML = `
      <div class="book-detail-layout">
        <div class="detail-cover-box" style="background:${getCoverGradient(b.theme)}">
          <span class="book-cat-tag" style="align-self:flex-start">${esc(b.category)}</span>
          <div style="padding-left:0.4rem">
            <div style="font-family:var(--font-display); font-size:1.2rem; font-weight:700; line-height:1.2">${esc(b.title)}</div>
            <div style="font-size:0.8rem; opacity:0.9; margin-top:0.25rem">${esc(b.author)}</div>
          </div>
        </div>
        <div>
          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.5rem">
            <span class="badge ${b.availableStock > 0 ? 'badge-success' : 'badge-danger'}">
              ${b.availableStock > 0 ? `Tersedia ${b.availableStock} / ${b.totalStock}` : 'Sedang Dipinjam Semua'}
            </span>
            <span class="badge badge-neutral">Kondisi: ${esc(b.condition || 'Baik')}</span>
            <span class="rating-inline" style="font-size:0.84rem">★ ${avg ? avg.toFixed(1) : 'Belum ada rating'} (${b.reviews?.length || 0} ulasan)</span>
          </div>
          <p style="font-size:0.88rem; color:var(--text-secondary); margin-bottom:0.75rem">${esc(b.synopsis || 'Tidak ada sinopsis.')}</p>
          <div class="detail-meta-grid">
            <div class="detail-meta-item"><span>Kode Buku</span><strong>${esc(b.kode)}</strong></div>
            <div class="detail-meta-item"><span>ISBN</span><strong>${esc(b.isbn || '-')}</strong></div>
            <div class="detail-meta-item"><span>Penerbit / Tahun</span><strong>${esc(b.publisher || '-')} (${esc(b.year || '-')})</strong></div>
            <div class="detail-meta-item"><span>Lokasi Rak</span><strong>${esc(b.rack || '-')}</strong></div>
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-top:0.75rem">
            <button type="button" class="btn btn-amber" id="detailBorrowBtn" ${b.availableStock <= 0 ? 'disabled' : ''}>Pinjam Buku Ini</button>
            <button type="button" class="btn btn-secondary" id="detailBookmarkBtn">${state.bookmarks.includes(b.id) ? '★ Tersimpan di Favorit' : '☆ Simpan Favorit'}</button>
            ${currentRole === 'petugas' ? `<button type="button" class="btn btn-secondary" id="detailEditBtn">Edit Data Buku</button>` : ''}
          </div>
        </div>
      </div>

      <div class="review-box">
        <h3 style="font-family:var(--font-display); font-size:1.05rem; margin-bottom:0.65rem">Ulasan &amp; Rating Pembaca</h3>
        ${reviewsHtml}
        <form id="reviewSubmitForm" style="margin-top:0.85rem; padding:0.9rem; border:1px solid var(--border); border-radius:12px; background:var(--surface-elevated)">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.55rem">
            <strong style="font-size:0.84rem">Tulis Ulasan Anda</strong>
            <div class="star-picker" role="group" aria-label="Pilih rating bintang">
              ${[1, 2, 3, 4, 5]
                .map((n) => `<button type="button" class="star-btn active" data-star="${n}" aria-label="${n} bintang">★</button>`)
                .join('')}
            </div>
          </div>
          <div class="form-grid" style="margin-bottom:0.55rem">
            <input type="text" class="input no-valid-ring" id="revName" placeholder="Nama pembaca" required value="${esc(getMember(state.settings.activeMemberId)?.name || '')}">
            <input type="text" class="input no-valid-ring" id="revComment" placeholder="Bagikan kesan Anda tentang buku ini..." required>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Kirim Ulasan</button>
        </form>
      </div>
    `;

    document.getElementById('detailBorrowBtn')?.addEventListener('click', () => {
      closeTopLayer(document.getElementById('bookDetailDialog'));
      openLoanForm(b.id);
    });
    document.getElementById('detailBookmarkBtn')?.addEventListener('click', () => {
      const idx = state.bookmarks.indexOf(b.id);
      if (idx >= 0) state.bookmarks.splice(idx, 1);
      else state.bookmarks.push(b.id);
      saveState();
      openBookDetail(b.id);
      if (currentView === 'katalog') renderCatalog();
    });
    document.getElementById('detailEditBtn')?.addEventListener('click', () => {
      closeTopLayer(document.getElementById('bookDetailDialog'));
      openBookForm(b.id);
    });

    const starBtns = document.querySelectorAll('#bookDetailBody .star-btn');
    starBtns.forEach((sb) => {
      sb.addEventListener('click', () => {
        selectedReviewRating = Number(sb.dataset.star);
        starBtns.forEach((s) => s.classList.toggle('active', Number(s.dataset.star) <= selectedReviewRating));
      });
    });

    document.getElementById('reviewSubmitForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const user = document.getElementById('revName').value.trim();
      const comment = document.getElementById('revComment').value.trim();
      if (!user || !comment) return;
      b.reviews = b.reviews || [];
      b.reviews.unshift({ user, rating: selectedReviewRating, comment, date: toIsoDate(new Date()) });
      saveState();
      showToast('Terima kasih atas ulasan Anda!', 'success');
      openBookDetail(b.id);
      if (currentView === 'katalog') renderCatalog();
    });

    openDialog('bookDetailDialog');
  }

  // ---------- 3. ATTENDANCE ----------
  function renderAttendance() {
    const query = document.getElementById('attSearch').value.trim().toLowerCase();
    const dateFilter = document.getElementById('attDateFilter').value;

    const list = state.attendance.filter((a) => {
      if (dateFilter && a.date !== dateFilter) return false;
      if (query) {
        const hay = `${a.name} ${a.memberCode} ${a.purpose} ${a.day} ${a.notes} ${a.visitorType}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const today = toIsoDate(new Date());
    const todayCount = state.attendance.filter((a) => a.date === today).length;
    const stillInside = state.attendance.filter((a) => !a.timeOut).length;
    document.getElementById('attSummaryText').textContent = `${list.length} catatan ditampilkan • ${todayCount} hadir hari ini • ${stillInside} masih di lokasi`;

    const tbody = document.getElementById('attendanceTableBody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:var(--text-muted)">Tidak ada catatan absensi untuk filter yang dipilih.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (a) => `
      <tr>
        <th>
          <div>${esc(a.name)}</div>
          <div style="font-size:0.74rem; font-weight:500; color:var(--text-muted)">${esc(a.visitorType)} ${a.memberCode && a.memberCode !== '-' ? `• ${esc(a.memberCode)}` : ''}</div>
        </th>
        <td data-label="Hari & Tanggal">
          <div style="font-weight:600">${esc(a.day)}</div>
          <div style="font-size:0.74rem; color:var(--text-muted)">${esc(formatShortDateID(a.date))}</div>
        </td>
        <td data-label="Jam Masuk"><span class="time-in-text">${esc(a.timeIn)}</span></td>
        <td data-label="Jam Pulang">
          ${a.timeOut ? `<span style="font-variant-numeric:tabular-nums">${esc(a.timeOut)}</span>` : `<span class="badge badge-warning">Sedang di sini</span>`}
        </td>
        <td data-label="Tujuan">
          <div>${esc(a.purpose)}</div>
          ${a.notes ? `<div style="font-size:0.72rem; color:var(--text-muted)">${esc(a.notes)}</div>` : ''}
        </td>
        <td data-label="Aksi">
          <div class="table-actions">
            ${!a.timeOut ? `<button type="button" class="btn btn-primary btn-sm" data-checkout="${esc(a.id)}">Pulang</button>` : (currentRole !== 'petugas' ? `<span style="font-size:0.75rem; color:var(--text-muted)">Selesai</span>` : '')}
            ${currentRole === 'petugas' ? `<button type="button" class="btn btn-danger btn-sm btn-icon" data-del-att="${esc(a.id)}" title="Hapus absensi" aria-label="Hapus catatan ${esc(a.name)}">✕</button>` : ''}
          </div>
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-checkout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.attendance.find((x) => x.id === btn.dataset.checkout);
        if (!rec) return;
        rec.timeOut = nowTimeStr();
        saveState();
        showToast(`Jam pulang ${rec.name} tercatat pukul ${rec.timeOut}.`, 'success');
        renderAttendance();
      });
    });

    tbody.querySelectorAll('[data-del-att]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.attendance.find((x) => x.id === btn.dataset.delAtt);
        if (!rec) return;
        askConfirm('Hapus Catatan Absensi', `Yakin menghapus absensi ${rec.name} pada ${formatDateID(rec.date)}?`, () => {
          state.attendance = state.attendance.filter((x) => x.id !== rec.id);
          saveState();
          updateSidebarBadges();
          renderAttendance();
          showToast('Catatan absensi dihapus.');
        }, 'Hapus');
      });
    });
  }

  // ---------- 4. READER MY LOANS & BOOKMARKS ----------
  function renderMyLoans() {
    const memberId = document.getElementById('readerMemberSwitcher').value || state.settings.activeMemberId;
    state.settings.activeMemberId = memberId;
    saveState();

    const myLoans = state.loans.filter((l) => l.memberId === memberId);
    const active = myLoans.filter((l) => l.status !== 'Dikembalikan');
    const overdue = active.filter((l) => computeLoanMetrics(l).isOverdue);
    const totalFine = active.reduce((s, l) => s + computeLoanMetrics(l).estimatedFine, 0);

    document.getElementById('readerKpis').innerHTML = `
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Sedang Dipinjam</div>
          <div class="kpi-value">${active.length}</div>
          <div class="kpi-meta">${myLoans.length} total riwayat pinjam</div>
        </div>
        <div class="kpi-icon info"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></div>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Estimasi Denda Berjalan</div>
          <div class="kpi-value" style="font-size:1.5rem">${esc(formatRupiah(totalFine))}</div>
          <div class="kpi-meta ${overdue.length ? 'danger' : 'positive'}">${overdue.length ? `${overdue.length} buku melewati jatuh tempo` : 'Tidak ada keterlambatan'}</div>
        </div>
        <div class="kpi-icon ${overdue.length ? 'danger' : 'emerald'}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg></div>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Buku Favorit</div>
          <div class="kpi-value">${state.bookmarks.length}</div>
          <div class="kpi-meta">Tersimpan di rak pribadi</div>
        </div>
        <div class="kpi-icon amber"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg></div>
      </div>
    `;

    const tbody = document.getElementById('myLoansBody');
    if (!myLoans.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:1.8rem; color:var(--text-muted)">Anggota ini belum memiliki riwayat peminjaman.</td></tr>`;
    } else {
      tbody.innerHTML = myLoans
        .map((l) => {
          const bk = getBook(l.bookId);
          const met = computeLoanMetrics(l);
          return `
            <tr>
              <th>${esc(bk ? bk.title : 'Buku')}</th>
              <td data-label="Tgl Pinjam">${esc(formatShortDateID(l.borrowDate))}</td>
              <td data-label="Jatuh Tempo">${esc(formatShortDateID(l.dueDate))}</td>
              <td data-label="Tgl Kembali">${l.returnDate ? esc(formatShortDateID(l.returnDate)) : '-'}</td>
              <td data-label="Status & Denda">
                <span class="badge ${met.badgeClass}">${esc(met.statusLabel)}</span>
                ${met.estimatedFine > 0 ? `<div style="font-size:0.74rem; color:var(--danger); font-weight:700; margin-top:2px">${esc(formatRupiah(met.estimatedFine))}</div>` : ''}
              </td>
            </tr>`;
        })
        .join('');
    }

    const savedBooks = state.books.filter((b) => state.bookmarks.includes(b.id));
    const bmGrid = document.getElementById('bookmarksGrid');
    if (!savedBooks.length) {
      bmGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h4>Belum ada buku favorit</h4><p>Klik ikon bookmark pada katalog untuk menyimpan bacaan pilihan Anda.</p></div>`;
    } else {
      bmGrid.innerHTML = savedBooks.map((b) => buildBookCardHtml(b)).join('');
      bindBookCardActions(bmGrid);
    }
  }

  // ---------- 5. BOOK REQUESTS ----------
  function renderRequests() {
    const wrap = document.getElementById('requestList');
    if (!state.requests.length) {
      wrap.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h4>Belum ada usulan buku</h4></div>`;
      return;
    }

    wrap.innerHTML = state.requests
      .map((r) => {
        const badgeClass = r.status === 'Disetujui' ? 'badge-success' : r.status === 'Ditolak' ? 'badge-danger' : 'badge-warning';
        return `
          <div class="request-card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem">
              <span class="badge badge-neutral">${esc(r.category)}</span>
              <span class="badge ${badgeClass}">${esc(r.status)}</span>
            </div>
            <h4 style="font-family:var(--font-display); font-size:1.05rem">${esc(r.title)}</h4>
            <div style="font-size:0.8rem; color:var(--text-muted)">Oleh ${esc(r.author)} • Diusulkan ${esc(r.requester)} (${esc(formatShortDateID(r.date))})</div>
            ${r.reason ? `<p style="font-size:0.82rem; color:var(--text-secondary)">${esc(r.reason)}</p>` : ''}
            ${
              currentRole === 'petugas' && r.status === 'Menunggu'
                ? `<div style="display:flex; gap:0.45rem; margin-top:auto; padding-top:0.5rem; border-top:1px solid var(--border)">
                    <button type="button" class="btn btn-primary btn-sm" data-approve-req="${esc(r.id)}">Setujui &amp; Masukkan Katalog</button>
                    <button type="button" class="btn btn-danger btn-sm" data-reject-req="${esc(r.id)}">Tolak</button>
                  </div>`
                : ''
            }
          </div>`;
      })
      .join('');

    wrap.querySelectorAll('[data-approve-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const req = state.requests.find((x) => x.id === btn.dataset.approveReq);
        if (!req) return;
        req.status = 'Disetujui';
        const newBook = {
          id: nextId('BK', state.books),
          kode: `LI-NEW-${String(state.books.length + 1).padStart(3, '0')}`,
          isbn: '',
          title: req.title,
          author: req.author,
          publisher: 'Pengadaan Baru',
          year: new Date().getFullYear(),
          category: req.category || 'Referensi & Umum',
          rack: 'NEW-01',
          totalStock: 2,
          availableStock: 2,
          condition: 'Baru',
          theme: LENTERA_COVER_THEMES[state.books.length % LENTERA_COVER_THEMES.length].id,
          dateAdded: toIsoDate(new Date()),
          synopsis: req.reason || 'Ditambahkan dari usulan pembaca Perpustakaan Lentera Ilmu.',
          reviews: [],
        };
        state.books.unshift(newBook);
        saveState();
        updateSidebarBadges();
        renderRequests();
        showToast(`"${req.title}" disetujui & ditambahkan ke katalog (stok: 2)!`, 'success');
      });
    });

    wrap.querySelectorAll('[data-reject-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const req = state.requests.find((x) => x.id === btn.dataset.rejectReq);
        if (!req) return;
        req.status = 'Ditolak';
        saveState();
        updateSidebarBadges();
        renderRequests();
        showToast(`Usulan "${req.title}" ditandai ditolak.`);
      });
    });
  }

  // ---------- 6. CIRCULATION (LOANS & RETURNS) ----------
  function renderLoans() {
    document.querySelectorAll('[data-loan-tab]').forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab.dataset.loanTab === loanTab));
    });

    const query = document.getElementById('loanSearch').value.trim().toLowerCase();
    const list = state.loans.filter((l) => {
      const met = computeLoanMetrics(l);
      if (loanTab === 'active' && l.status === 'Dikembalikan') return false;
      if (loanTab === 'overdue' && (l.status === 'Dikembalikan' || !met.isOverdue)) return false;
      if (loanTab === 'returned' && l.status !== 'Dikembalikan') return false;
      if (query) {
        const bk = getBook(l.bookId);
        const mb = getMember(l.memberId);
        const hay = `${l.id} ${bk?.title || ''} ${mb?.name || ''} ${mb?.kode || ''} ${l.notes || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('loansTableBody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:2rem; color:var(--text-muted)">Tidak ada transaksi pada filter ini.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((l) => {
        const bk = getBook(l.bookId);
        const mb = getMember(l.memberId);
        const met = computeLoanMetrics(l);
        return `
          <tr>
            <th>
              <div>${esc(bk ? bk.title : 'Buku Dihapus')}</div>
              <div style="font-size:0.73rem; font-weight:500; color:var(--text-muted)">${esc(l.id)} • ${esc(bk?.kode || '-')}</div>
            </th>
            <td data-label="Peminjam">
              <div style="font-weight:600">${esc(mb ? mb.name : '-')}</div>
              <div style="font-size:0.72rem; color:var(--text-muted)">${esc(mb?.kode || '-')}</div>
            </td>
            <td data-label="Tgl Pinjam">${esc(formatShortDateID(l.borrowDate))}</td>
            <td data-label="Jatuh Tempo">${esc(formatShortDateID(l.dueDate))}</td>
            <td data-label="Tgl Kembali">${l.returnDate ? esc(formatShortDateID(l.returnDate)) : '-'}</td>
            <td data-label="Status"><span class="badge ${met.badgeClass}">${esc(met.statusLabel)}</span></td>
            <td data-label="Denda">${met.estimatedFine > 0 ? `<strong style="color:var(--danger)">${esc(formatRupiah(met.estimatedFine))}</strong>` : '-'}</td>
            <td data-label="Aksi">
              <div class="table-actions">
                ${
                  l.status !== 'Dikembalikan'
                    ? `<button type="button" class="btn btn-primary btn-sm" data-return-loan="${esc(l.id)}">Kembali</button>
                       <button type="button" class="btn btn-secondary btn-sm" data-extend-loan="${esc(l.id)}" title="Perpanjang +7 hari">+7h</button>`
                    : `<span style="font-size:0.74rem; color:var(--text-muted)">Selesai</span>`
                }
              </div>
            </td>
          </tr>`;
      })
      .join('');

    tbody.querySelectorAll('[data-return-loan]').forEach((btn) => {
      btn.addEventListener('click', () => returnBookLoan(btn.dataset.returnLoan));
    });
    tbody.querySelectorAll('[data-extend-loan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const l = state.loans.find((x) => x.id === btn.dataset.extendLoan);
        if (!l) return;
        const [y, m, d] = l.dueDate.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        dt.setDate(dt.getDate() + 7);
        l.dueDate = toIsoDate(dt);
        saveState();
        showToast(`Masa pinjam diperpanjang hingga ${formatDateID(l.dueDate)}.`, 'success');
        renderLoans();
      });
    });
  }

  function returnBookLoan(loanId) {
    const loan = state.loans.find((l) => l.id === loanId);
    if (!loan || loan.status === 'Dikembalikan') return;
    const bk = getBook(loan.bookId);
    const mb = getMember(loan.memberId);
    const met = computeLoanMetrics(loan);
    const fineMsg = met.estimatedFine > 0 ? ` Denda keterlambatan (${met.lateDays} hari): ${formatRupiah(met.estimatedFine)}.` : ' Tepat waktu (tanpa denda).';

    askConfirm(
      'Proses Pengembalian Buku',
      `Konfirmasi pengembalian "${bk ? bk.title : 'buku'}" oleh ${mb ? mb.name : 'peminjam'}?${fineMsg}`,
      () => {
        loan.status = 'Dikembalikan';
        loan.returnDate = toIsoDate(new Date());
        loan.finePaid = met.estimatedFine;
        if (bk) {
          bk.availableStock = Math.min(Number(bk.totalStock), Number(bk.availableStock) + 1);
        }
        saveState();
        updateSidebarBadges();
        renderView(currentView);
        showToast(`Pengembalian berhasil diproses.${fineMsg}`, 'success');
      },
      'Konfirmasi Kembali'
    );
  }

  function openLoanForm(preselectBookId = '') {
    const lfMember = document.getElementById('lfMember');
    lfMember.innerHTML = state.members
      .map((m) => `<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.kode)})</option>`)
      .join('');
    if (state.settings.activeMemberId && state.members.some((m) => m.id === state.settings.activeMemberId)) {
      lfMember.value = state.settings.activeMemberId;
    }

    const availBooks = state.books.filter((b) => b.availableStock > 0);
    const lfBook = document.getElementById('lfBook');
    if (!availBooks.length) {
      lfBook.innerHTML = `<option value="">Tidak ada buku tersedia saat ini</option>`;
    } else {
      lfBook.innerHTML = availBooks
        .map((b) => `<option value="${esc(b.id)}">${esc(b.title)} — ${esc(b.author)} (sisa ${b.availableStock})</option>`)
        .join('');
      if (preselectBookId && availBooks.some((b) => b.id === preselectBookId)) {
        lfBook.value = preselectBookId;
      }
    }

    const loanDays = Number(state.settings.defaultLoanDays || 7);
    document.getElementById('lfBorrowDate').value = toIsoDate(new Date());
    document.getElementById('lfDueDate').value = daysOffsetIso(loanDays);
    document.getElementById('lfNotes').value = '';
    openDialog('loanFormDialog');
  }

  // ---------- 7. MANAGE BOOKS (PETUGAS) ----------
  function renderManageBooks() {
    const query = document.getElementById('manageBookSearch').value.trim().toLowerCase();
    const cat = document.getElementById('manageBookCat').value || 'Semua';

    const list = state.books.filter((b) => {
      if (cat !== 'Semua' && b.category !== cat) return false;
      if (query) {
        const hay = `${b.title} ${b.author} ${b.publisher} ${b.isbn} ${b.kode} ${b.rack}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('manageBooksTableBody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:2rem; color:var(--text-muted)">Tidak ada buku ditemukan.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (b) => `
      <tr>
        <th>
          <div>${esc(b.title)}</div>
          <div style="font-size:0.72rem; font-weight:500; color:var(--text-muted)">${esc(b.kode)} ${b.isbn ? `• ${esc(b.isbn)}` : ''}</div>
        </th>
        <td data-label="Penulis / Penerbit">
          <div>${esc(b.author)}</div>
          <div style="font-size:0.72rem; color:var(--text-muted)">${esc(b.publisher || '-')} (${esc(b.year || '-')})</div>
        </td>
        <td data-label="Kategori"><span class="badge badge-neutral">${esc(b.category)}</span></td>
        <td data-label="Rak">${esc(b.rack || '-')}</td>
        <td data-label="Stok">
          <span class="badge ${b.availableStock > 0 ? 'badge-success' : 'badge-danger'}">${b.availableStock} / ${b.totalStock}</span>
        </td>
        <td data-label="Kondisi">${esc(b.condition || 'Baik')}</td>
        <td data-label="Tgl Masuk">${esc(formatShortDateID(b.dateAdded))}</td>
        <td data-label="Aksi">
          <div class="table-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-book="${esc(b.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm btn-icon" data-del-book="${esc(b.id)}" title="Hapus buku" aria-label="Hapus ${esc(b.title)}">✕</button>
          </div>
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-edit-book]').forEach((btn) => {
      btn.addEventListener('click', () => openBookForm(btn.dataset.editBook));
    });
    tbody.querySelectorAll('[data-del-book]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bk = getBook(btn.dataset.delBook);
        if (!bk) return;
        askConfirm('Hapus Koleksi Buku', `Yakin menghapus "${bk.title}" dari inventaris perpustakaan?`, () => {
          state.books = state.books.filter((x) => x.id !== bk.id);
          state.bookmarks = state.bookmarks.filter((id) => id !== bk.id);
          saveState();
          updateSidebarBadges();
          renderManageBooks();
          showToast(`Buku "${bk.title}" dihapus dari katalog.`);
        }, 'Hapus');
      });
    });
  }

  function openBookForm(bookId = '') {
    const form = document.getElementById('bookForm');
    form.reset();
    if (bookId) {
      const b = getBook(bookId);
      if (!b) return;
      document.getElementById('bookFormTitle').textContent = 'Edit Data Buku';
      document.getElementById('bfId').value = b.id;
      document.getElementById('bfTitle').value = b.title;
      document.getElementById('bfAuthor').value = b.author;
      document.getElementById('bfPublisher').value = b.publisher || '';
      document.getElementById('bfIsbn').value = b.isbn || '';
      document.getElementById('bfKode').value = b.kode || '';
      document.getElementById('bfCategory').value = b.category;
      document.getElementById('bfYear').value = b.year || new Date().getFullYear();
      document.getElementById('bfRack').value = b.rack || '';
      document.getElementById('bfTotalStock').value = b.totalStock;
      document.getElementById('bfCondition').value = b.condition || 'Baik';
      document.getElementById('bfDateAdded').value = b.dateAdded || toIsoDate(new Date());
      document.getElementById('bfTheme').value = b.theme || 'emerald';
      document.getElementById('bfSynopsis').value = b.synopsis || '';
    } else {
      document.getElementById('bookFormTitle').textContent = 'Pemasukan Buku Baru';
      document.getElementById('bfId').value = '';
      document.getElementById('bfYear').value = new Date().getFullYear();
      document.getElementById('bfTotalStock').value = 3;
      document.getElementById('bfDateAdded').value = toIsoDate(new Date());
      document.getElementById('bfTheme').value = LENTERA_COVER_THEMES[state.books.length % LENTERA_COVER_THEMES.length].id;
    }
    populateSelects();
    if (bookId) {
      const b = getBook(bookId);
      if (b) document.getElementById('bfCategory').value = b.category;
    }
    openDialog('bookFormDialog');
  }

  // ---------- 8. MEMBERS ----------
  function renderMembers() {
    const query = document.getElementById('memberSearch').value.trim().toLowerCase();
    const list = state.members.filter((m) => {
      if (!query) return true;
      return `${m.name} ${m.kode} ${m.phone} ${m.email} ${m.roleType}`.toLowerCase().includes(query);
    });

    const tbody = document.getElementById('membersTableBody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:var(--text-muted)">Tidak ada anggota ditemukan.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((m) => {
        const activeCount = state.loans.filter((l) => l.memberId === m.id && l.status !== 'Dikembalikan').length;
        return `
          <tr>
            <th>
              <div>${esc(m.name)}</div>
              <div style="font-size:0.73rem; font-weight:500; color:var(--text-muted)">${esc(m.kode)}</div>
            </th>
            <td data-label="Jenis"><span class="badge badge-neutral">${esc(m.roleType)}</span></td>
            <td data-label="Kontak">
              <div>${esc(m.phone || '-')}</div>
              <div style="font-size:0.72rem; color:var(--text-muted)">${esc(m.email || '')}</div>
            </td>
            <td data-label="Tgl Gabung">${esc(formatShortDateID(m.joinDate))}</td>
            <td data-label="Pinjam Aktif">${activeCount > 0 ? `<span class="badge badge-info">${activeCount} buku</span>` : '<span style="color:var(--text-muted)">0</span>'}</td>
            <td data-label="Aksi">
              <div class="table-actions">
                <button type="button" class="btn btn-primary btn-sm" data-card-member="${esc(m.id)}">Kartu</button>
                <button type="button" class="btn btn-secondary btn-sm" data-edit-member="${esc(m.id)}">Edit</button>
                ${currentRole === 'petugas' ? `<button type="button" class="btn btn-danger btn-sm btn-icon" data-del-member="${esc(m.id)}" title="Hapus anggota" aria-label="Hapus ${esc(m.name)}">✕</button>` : ''}
              </div>
            </td>
          </tr>`;
      })
      .join('');

    tbody.querySelectorAll('[data-card-member]').forEach((btn) => {
      btn.addEventListener('click', () => openMemberCard(btn.dataset.cardMember));
    });
    tbody.querySelectorAll('[data-edit-member]').forEach((btn) => {
      btn.addEventListener('click', () => openMemberForm(btn.dataset.editMember));
    });
    tbody.querySelectorAll('[data-del-member]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = getMember(btn.dataset.delMember);
        if (!m) return;
        askConfirm('Hapus Anggota', `Yakin menghapus data anggota ${m.name} (${m.kode})?`, () => {
          state.members = state.members.filter((x) => x.id !== m.id);
          saveState();
          populateSelects();
          renderMembers();
          showToast(`Data anggota ${m.name} dihapus.`);
        }, 'Hapus');
      });
    });
  }

  function openMemberForm(memberId = '') {
    document.getElementById('memberForm').reset();
    if (memberId) {
      const m = getMember(memberId);
      if (!m) return;
      document.getElementById('memberFormTitle').textContent = 'Edit Data Anggota';
      document.getElementById('mfId').value = m.id;
      document.getElementById('mfName').value = m.name;
      document.getElementById('mfRoleType').value = m.roleType || 'Umum';
      document.getElementById('mfPhone').value = m.phone || '';
      document.getElementById('mfEmail').value = m.email || '';
      document.getElementById('mfAddress').value = m.address || '';
      document.getElementById('mfJoinDate').value = m.joinDate || toIsoDate(new Date());
    } else {
      document.getElementById('memberFormTitle').textContent = 'Pendaftaran Anggota Baru';
      document.getElementById('mfId').value = '';
      document.getElementById('mfJoinDate').value = toIsoDate(new Date());
    }
    openDialog('memberFormDialog');
  }

  function openMemberCard(memberId) {
    const m = getMember(memberId);
    if (!m) return;
    const initials = m.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');
    document.getElementById('print-card-target').innerHTML = `
      <div class="member-card-preview">
        <div class="mc-top">
          <div class="mc-brand">
            <svg width="34" height="34" viewBox="0 0 64 64" fill="none">
              <rect width="64" height="64" rx="14" fill="#082320" stroke="#FBBF24" stroke-width="2"/>
              <path d="M25 18 H39 L37.5 34 H26.5 Z" fill="#FBBF24"/>
              <path d="M13 43 Q22.5 39 32 45 Q41.5 39 51 43 L51 51 Q41.5 47 32 53 Q22.5 47 13 51 Z" fill="#FAF7F2"/>
            </svg>
            <div>
              <strong>Lentera Ilmu</strong>
              <span>Kartu Pemustaka Resmi</span>
            </div>
          </div>
          <span class="mc-id">${esc(m.kode)}</span>
        </div>
        <div class="mc-body">
          <div class="mc-avatar">${esc(initials || 'LI')}</div>
          <div>
            <div class="mc-name">${esc(m.name)}</div>
            <div class="mc-detail">${esc(m.roleType)} • Status: ${esc(m.status || 'Aktif')}</div>
            <div class="mc-detail">${esc(m.phone || '-')}</div>
          </div>
        </div>
        <div class="mc-footer">
          <div>Terdaftar sejak<br><strong style="color:#FFFDF9">${esc(formatDateID(m.joinDate))}</strong></div>
          <div style="text-align:right">Tunjukkan kartu ini saat<br><strong style="color:#FDE68A">Absensi &amp; Peminjaman</strong></div>
        </div>
      </div>
    `;
    openDialog('memberCardDialog');
  }

  // ---------- 9. SPREADSHEET EXPORT BUILDERS ----------
  function buildAttendanceSheet() {
    return {
      name: 'Absensi Hadir',
      title: `${state.settings.libraryName} — Rekap Absensi Hadir`,
      subtitle: `Diekspor pada ${formatDayName(toIsoDate(new Date()))}, ${formatDateID(toIsoDate(new Date()))} pukul ${nowTimeStr()} WIB | Total: ${state.attendance.length} catatan`,
      headers: ['ID', 'Hari', 'Tanggal', 'Jam Masuk', 'Jam Pulang', 'Nama Pengunjung', 'Status', 'Kode Anggota', 'Tujuan Kunjungan', 'Catatan'],
      rows: state.attendance.map((a) => [
        a.id, a.day, a.date, a.timeIn, a.timeOut || 'Belum keluar', a.name, a.visitorType, a.memberCode || '-', a.purpose, a.notes || '',
      ]),
    };
  }

  function buildLoansSheet() {
    return {
      name: 'Peminjaman & Kembali',
      title: `${state.settings.libraryName} — Catatan Peminjaman & Pengembalian`,
      subtitle: `Diekspor pada ${formatDateID(toIsoDate(new Date()))} | Tarif Denda: ${formatRupiah(state.settings.finePerDay)}/hari | Total: ${state.loans.length} transaksi`,
      headers: ['ID Transaksi', 'Kode Buku', 'Judul Buku', 'Kode Anggota', 'Nama Peminjam', 'Tgl Pinjam', 'Jatuh Tempo', 'Tgl Kembali', 'Status', 'Denda (Rp)', 'Petugas', 'Catatan'],
      rows: state.loans.map((l) => {
        const bk = getBook(l.bookId);
        const mb = getMember(l.memberId);
        const met = computeLoanMetrics(l);
        return [
          l.id, bk?.kode || '-', bk?.title || '-', mb?.kode || '-', mb?.name || '-',
          l.borrowDate, l.dueDate, l.returnDate || '-', met.statusLabel, met.estimatedFine,
          l.officer || state.settings.officerName, l.notes || '',
        ];
      }),
    };
  }

  function buildBooksSheet() {
    return {
      name: 'Katalog Buku',
      title: `${state.settings.libraryName} — Inventaris & Katalog Buku`,
      subtitle: `Diekspor pada ${formatDateID(toIsoDate(new Date()))} | Total Judul: ${state.books.length} | Total Eksemplar: ${state.books.reduce((s, b) => s + Number(b.totalStock || 0), 0)}`,
      headers: ['ID', 'Kode Buku', 'ISBN', 'Judul Buku', 'Penulis', 'Penerbit', 'Tahun', 'Kategori', 'Lokasi Rak', 'Stok Tersedia', 'Stok Total', 'Kondisi', 'Tgl Masuk', 'Rating'],
      rows: state.books.map((b) => {
        const avg = getAverageRating(b);
        return [
          b.id, b.kode, b.isbn || '-', b.title, b.author, b.publisher || '-', Number(b.year || 0),
          b.category, b.rack || '-', Number(b.availableStock || 0), Number(b.totalStock || 0),
          b.condition || 'Baik', b.dateAdded || '-', avg ? Number(avg.toFixed(2)) : 0,
        ];
      }),
    };
  }

  function buildMembersSheet() {
    return {
      name: 'Data Anggota',
      title: `${state.settings.libraryName} — Direktori Anggota`,
      subtitle: `Diekspor pada ${formatDateID(toIsoDate(new Date()))} | Total: ${state.members.length} anggota`,
      headers: ['ID', 'Kode Anggota', 'Nama Lengkap', 'Jenis', 'No Telepon', 'Email', 'Alamat', 'Tgl Bergabung', 'Status', 'Total Pinjam'],
      rows: state.members.map((m) => [
        m.id, m.kode, m.name, m.roleType, m.phone || '-', m.email || '-', m.address || '-',
        m.joinDate, m.status || 'Aktif', state.loans.filter((l) => l.memberId === m.id).length,
      ]),
    };
  }

  function buildRequestsSheet() {
    return {
      name: 'Usulan Buku',
      title: `${state.settings.libraryName} — Usulan Pengadaan Buku Baru`,
      subtitle: `Diekspor pada ${formatDateID(toIsoDate(new Date()))} | Total: ${state.requests.length} usulan`,
      headers: ['ID', 'Judul Buku', 'Penulis', 'Kategori', 'Nama Pengusul', 'Tanggal Usulan', 'Status', 'Alasan / Rekomendasi'],
      rows: state.requests.map((r) => [
        r.id, r.title, r.author, r.category, r.requester, r.date, r.status, r.reason || '',
      ]),
    };
  }

  function buildSummarySheet() {
    const today = toIsoDate(new Date());
    const activeLoans = state.loans.filter((l) => l.status !== 'Dikembalikan').length;
    const overdueLoans = state.loans.filter((l) => l.status !== 'Dikembalikan' && computeLoanMetrics(l).isOverdue).length;
    const totalFinesPaid = state.loans.reduce((s, l) => s + Number(l.finePaid || 0), 0);
    return {
      name: 'Ringkasan',
      title: `${state.settings.libraryName} — Laporan Ringkas`,
      subtitle: `Dicetak ${formatDayName(today)}, ${formatDateID(today)} pukul ${nowTimeStr()} WIB oleh ${state.settings.officerName}`,
      headers: ['Indikator Perpustakaan', 'Nilai', 'Keterangan'],
      rows: [
        ['Total Judul Buku', state.books.length, 'Judul terdaftar dalam katalog'],
        ['Total Eksemplar Buku', state.books.reduce((s, b) => s + Number(b.totalStock || 0), 0), 'Akumulasi seluruh stok'],
        ['Eksemplar Tersedia di Rak', state.books.reduce((s, b) => s + Number(b.availableStock || 0), 0), 'Siap dipinjam'],
        ['Total Anggota Terdaftar', state.members.length, 'Pemustaka aktif'],
        ['Total Log Absensi Hadir', state.attendance.length, 'Seluruh catatan kunjungan'],
        ['Kunjungan Hari Ini', state.attendance.filter((a) => a.date === today).length, formatDateID(today)],
        ['Total Transaksi Peminjaman', state.loans.length, 'Riwayat sirkulasi'],
        ['Buku Sedang Dipinjam', activeLoans, 'Belum dikembalikan'],
        ['Peminjaman Terlambat', overdueLoans, `Denda ${formatRupiah(state.settings.finePerDay)}/hari`],
        ['Total Denda Terkumpul (Rp)', totalFinesPaid, 'Dari pengembalian selesai'],
        ['Total Usulan Buku Baru', state.requests.length, `${state.requests.filter((r) => r.status === 'Menunggu').length} menunggu tinjauan`],
      ],
    };
  }

  function exportAllWorkbook() {
    const stamp = toIsoDate(new Date());
    SpreadsheetExport.downloadXlsx(`Laporan_Lengkap_Lentera_Ilmu_${stamp}.xlsx`, [
      buildSummarySheet(),
      buildAttendanceSheet(),
      buildLoansSheet(),
      buildBooksSheet(),
      buildMembersSheet(),
      buildRequestsSheet(),
    ]);
    showToast('Workbook Excel (.xlsx) 6 sheet berhasil diunduh!', 'success');
  }

  function exportSingle(kind, format) {
    const stamp = toIsoDate(new Date());
    const map = {
      attendance: { sheet: buildAttendanceSheet(), file: `Absensi_Lentera_Ilmu_${stamp}` },
      loans: { sheet: buildLoansSheet(), file: `Peminjaman_Lentera_Ilmu_${stamp}` },
      books: { sheet: buildBooksSheet(), file: `Katalog_Buku_Lentera_Ilmu_${stamp}` },
      members: { sheet: buildMembersSheet(), file: `Anggota_Lentera_Ilmu_${stamp}` },
      requests: { sheet: buildRequestsSheet(), file: `Usulan_Buku_Lentera_Ilmu_${stamp}` },
    };
    const item = map[kind];
    if (!item) return;
    if (format === 'csv') {
      SpreadsheetExport.downloadCsv(`${item.file}.csv`, item.sheet.headers, item.sheet.rows);
      showToast(`Berkas CSV "${item.sheet.name}" berhasil diunduh!`, 'success');
    } else {
      SpreadsheetExport.downloadXlsx(`${item.file}.xlsx`, [item.sheet]);
      showToast(`Berkas Excel "${item.sheet.name}.xlsx" berhasil diunduh!`, 'success');
    }
  }

  function renderExportCenter() {
    const cards = [
      { kind: 'attendance', title: 'Absensi Hadir', desc: 'Hari, tanggal, jam masuk/pulang, status & tujuan kunjungan.', count: state.attendance.length, unit: 'catatan' },
      { kind: 'loans', title: 'Peminjaman & Pengembalian', desc: 'Riwayat sirkulasi, jatuh tempo, status & denda keterlambatan.', count: state.loans.length, unit: 'transaksi' },
      { kind: 'books', title: 'Katalog & Inventaris Buku', desc: 'ISBN, kode rak, stok tersedia/total, kondisi & rating.', count: state.books.length, unit: 'judul' },
      { kind: 'members', title: 'Data Anggota', desc: 'Kode pemustaka, kontak, jenis anggota & jumlah pinjam.', count: state.members.length, unit: 'anggota' },
      { kind: 'requests', title: 'Usulan Buku Baru', desc: 'Rekomendasi koleksi dari pembaca beserta statusnya.', count: state.requests.length, unit: 'usulan' },
    ];

    const wrap = document.getElementById('exportCardsGrid');
    wrap.innerHTML = cards
      .map(
        (c) => `
      <div class="export-card">
        <div class="export-card-head">
          <h4 style="font-family:var(--font-display); font-size:1.05rem">${esc(c.title)}</h4>
          <span class="export-count">${c.count}</span>
        </div>
        <p style="font-size:0.81rem; color:var(--text-secondary)">${esc(c.desc)}</p>
        <div style="font-size:0.74rem; color:var(--text-muted)">${c.count} ${esc(c.unit)} siap diekspor ke spreadsheet</div>
        <div class="export-btns">
          <button type="button" class="btn btn-primary btn-sm" data-exp-kind="${c.kind}" data-exp-fmt="xlsx">Excel (.xlsx)</button>
          <button type="button" class="btn btn-secondary btn-sm" data-exp-kind="${c.kind}" data-exp-fmt="csv">CSV (Sheets)</button>
        </div>
      </div>`
      )
      .join('');

    wrap.querySelectorAll('[data-exp-kind]').forEach((btn) => {
      btn.addEventListener('click', () => exportSingle(btn.dataset.expKind, btn.dataset.expFmt));
    });
  }

  // ---------- EVENT BINDINGS ----------
  function bindEvents() {
    // Role switcher
    document.querySelectorAll('.role-btn').forEach((btn) => {
      btn.addEventListener('click', () => setRole(btn.dataset.role));
    });

    // Navigation items & goto buttons
    document.querySelectorAll('.nav-item').forEach((item) => {
      item.addEventListener('click', () => navigate(item.dataset.view));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.goto));
    });
    document.getElementById('brandLink').addEventListener('click', (e) => {
      e.preventDefault();
      navigate('beranda');
    });

    // Mobile drawer
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    document.getElementById('menuToggle').addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('open');
    });
    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    });

    // Quick actions
    document.getElementById('btnQuickExportAll').addEventListener('click', exportAllWorkbook);
    document.getElementById('btnExportFullWorkbook').addEventListener('click', exportAllWorkbook);
    document.getElementById('heroQuickBorrow').addEventListener('click', () => openLoanForm());
    document.getElementById('btnNewLoan').addEventListener('click', () => openLoanForm());
    document.getElementById('btnOpenAddBook').addEventListener('click', () => openBookForm());
    document.getElementById('btnCatalogAddBook').addEventListener('click', () => openBookForm());
    document.getElementById('btnAddMember').addEventListener('click', () => openMemberForm());
    document.getElementById('btnAddAnnouncement').addEventListener('click', () => openDialog('announcementDialog'));
    document.getElementById('btnShowMyCard').addEventListener('click', () => {
      const id = document.getElementById('readerMemberSwitcher').value;
      openMemberCard(id);
    });
    document.getElementById('btnPrintCard').addEventListener('click', () => window.print());

    // Export shortcut buttons
    document.getElementById('btnExportAttCsv').addEventListener('click', () => exportSingle('attendance', 'csv'));
    document.getElementById('btnExportAttXlsx').addEventListener('click', () => exportSingle('attendance', 'xlsx'));
    document.getElementById('btnExportLoansXlsx').addEventListener('click', () => exportSingle('loans', 'xlsx'));
    document.getElementById('btnExportLoansCsv').addEventListener('click', () => exportSingle('loans', 'csv'));
    document.getElementById('btnExportBooksCsv').addEventListener('click', () => exportSingle('books', 'csv'));
    document.getElementById('btnExportBooksXlsx').addEventListener('click', () => exportSingle('books', 'xlsx'));
    document.getElementById('btnExportMembersXlsx').addEventListener('click', () => exportSingle('members', 'xlsx'));
    document.getElementById('btnExportReqXlsx').addEventListener('click', () => exportSingle('requests', 'xlsx'));

    // Search & filter listeners
    document.getElementById('catalogSearch').addEventListener('input', renderCatalog);
    document.getElementById('catalogAvailability').addEventListener('change', renderCatalog);
    document.getElementById('catalogSort').addEventListener('change', renderCatalog);
    document.getElementById('attSearch').addEventListener('input', renderAttendance);
    document.getElementById('attDateFilter').addEventListener('change', renderAttendance);
    document.getElementById('attResetFilter').addEventListener('click', () => {
      document.getElementById('attDateFilter').value = '';
      document.getElementById('attSearch').value = '';
      renderAttendance();
    });
    document.getElementById('readerMemberSwitcher').addEventListener('change', renderMyLoans);
    document.getElementById('loanSearch').addEventListener('input', renderLoans);
    document.querySelectorAll('[data-loan-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        loanTab = tab.dataset.loanTab;
        renderLoans();
      });
    });
    document.getElementById('manageBookSearch').addEventListener('input', renderManageBooks);
    document.getElementById('manageBookCat').addEventListener('change', renderManageBooks);
    document.getElementById('memberSearch').addEventListener('input', renderMembers);

    // Attendance member auto-fill
    document.getElementById('attVisitorType').addEventListener('change', (e) => {
      const isMember = e.target.value === 'Anggota';
      document.getElementById('attMemberSelectWrap').style.display = isMember ? 'flex' : 'none';
      if (!isMember) {
        document.getElementById('attMemberSelect').value = '';
        document.getElementById('attMemberCode').value = '';
      }
    });
    document.getElementById('attMemberSelect').addEventListener('change', (e) => {
      const m = getMember(e.target.value);
      if (m) {
        document.getElementById('attName').value = m.name;
        document.getElementById('attMemberCode').value = m.kode;
      }
    });

    // Attendance Submit
    document.getElementById('attendanceForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!e.target.checkValidity()) {
        e.target.querySelector(':invalid')?.focus();
        return;
      }
      const manualDate = document.getElementById('attManualDate').value;
      const manualTime = document.getElementById('attManualTime').value;
      const recDate = (currentRole === 'petugas' && manualDate) ? manualDate : toIsoDate(new Date());
      const recTime = (currentRole === 'petugas' && manualTime)
        ? (manualTime.length === 5 ? `${manualTime}:00` : manualTime)
        : nowTimeStr();

      const rec = {
        id: nextId('AB', state.attendance),
        date: recDate,
        day: formatDayName(recDate),
        timeIn: recTime,
        timeOut: '',
        name: document.getElementById('attName').value.trim(),
        memberCode: document.getElementById('attMemberCode').value.trim() || '-',
        visitorType: document.getElementById('attVisitorType').value,
        purpose: document.getElementById('attPurpose').value,
        notes: document.getElementById('attNotes').value.trim(),
      };
      state.attendance.unshift(rec);
      saveState();
      updateSidebarBadges();
      e.target.reset();
      document.getElementById('attMemberSelectWrap').style.display = 'flex';
      renderAttendance();
      showToast(`Absensi ${rec.name} tercatat (${rec.day}, ${rec.timeIn} WIB)!`, 'success');
    });

    // Book Form Submit
    document.getElementById('bookForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!e.target.checkValidity()) {
        e.target.querySelector(':invalid')?.focus();
        return;
      }
      const id = document.getElementById('bfId').value;
      const totalStock = Math.max(1, Number(document.getElementById('bfTotalStock').value || 1));
      const payload = {
        kode: document.getElementById('bfKode').value.trim() || `LI-BK-${String(state.books.length + 1).padStart(3, '0')}`,
        isbn: document.getElementById('bfIsbn').value.trim(),
        title: document.getElementById('bfTitle').value.trim(),
        author: document.getElementById('bfAuthor').value.trim(),
        publisher: document.getElementById('bfPublisher').value.trim(),
        year: Number(document.getElementById('bfYear').value || new Date().getFullYear()),
        category: document.getElementById('bfCategory').value,
        rack: document.getElementById('bfRack').value.trim() || 'UM-01',
        totalStock,
        condition: document.getElementById('bfCondition').value,
        dateAdded: document.getElementById('bfDateAdded').value || toIsoDate(new Date()),
        theme: document.getElementById('bfTheme').value || 'emerald',
        synopsis: document.getElementById('bfSynopsis').value.trim(),
      };

      if (id) {
        const existing = getBook(id);
        if (existing) {
          const borrowedOut = Math.max(0, Number(existing.totalStock) - Number(existing.availableStock));
          Object.assign(existing, payload);
          existing.availableStock = Math.max(0, totalStock - borrowedOut);
        }
        showToast(`Data buku "${payload.title}" diperbarui!`, 'success');
      } else {
        state.books.unshift({
          id: nextId('BK', state.books),
          ...payload,
          availableStock: totalStock,
          reviews: [],
        });
        showToast(`Buku baru "${payload.title}" berhasil dimasukkan ke katalog!`, 'success');
      }

      saveState();
      closeTopLayer(document.getElementById('bookFormDialog'));
      renderAll();
    });

    // Loan Form Submit
    document.getElementById('loanForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const memberId = document.getElementById('lfMember').value;
      const bookId = document.getElementById('lfBook').value;
      const borrowDate = document.getElementById('lfBorrowDate').value;
      const dueDate = document.getElementById('lfDueDate').value;
      const bk = getBook(bookId);
      const mb = getMember(memberId);

      if (!bk || bk.availableStock <= 0) {
        showToast('Buku tidak tersedia untuk dipinjam.', 'error');
        return;
      }
      if (!mb) {
        showToast('Pilih anggota peminjam terlebih dahulu.', 'error');
        return;
      }
      if (dueDate < borrowDate) {
        showToast('Tanggal jatuh tempo tidak boleh sebelum tanggal pinjam.', 'error');
        return;
      }

      const loan = {
        id: nextId('PJ', state.loans),
        bookId,
        memberId,
        borrowDate,
        dueDate,
        returnDate: '',
        status: 'Dipinjam',
        officer: state.settings.officerName || 'Petugas',
        finePaid: 0,
        notes: document.getElementById('lfNotes').value.trim(),
      };
      state.loans.unshift(loan);
      bk.availableStock = Math.max(0, Number(bk.availableStock) - 1);
      saveState();
      closeTopLayer(document.getElementById('loanFormDialog'));
      renderAll();
      showToast(`"${bk.title}" berhasil dipinjam oleh ${mb.name} (Jatuh tempo ${formatShortDateID(dueDate)}).`, 'success');
    });

    // Member Form Submit
    document.getElementById('memberForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!e.target.checkValidity()) {
        e.target.querySelector(':invalid')?.focus();
        return;
      }
      const id = document.getElementById('mfId').value;
      const payload = {
        name: document.getElementById('mfName').value.trim(),
        roleType: document.getElementById('mfRoleType').value,
        phone: document.getElementById('mfPhone').value.trim(),
        email: document.getElementById('mfEmail').value.trim(),
        address: document.getElementById('mfAddress').value.trim(),
        joinDate: document.getElementById('mfJoinDate').value || toIsoDate(new Date()),
        status: 'Aktif',
      };
      if (id) {
        const existing = getMember(id);
        if (existing) Object.assign(existing, payload);
        showToast(`Data anggota "${payload.name}" diperbarui.`, 'success');
      } else {
        const num = String(state.members.length + 1).padStart(3, '0');
        state.members.push({
          id: nextId('AG', state.members),
          kode: `LI-${new Date().getFullYear()}-${num}`,
          ...payload,
        });
        showToast(`Anggota baru "${payload.name}" berhasil didaftarkan!`, 'success');
      }
      saveState();
      closeTopLayer(document.getElementById('memberFormDialog'));
      renderAll();
    });

    // Request Form Submit
    document.getElementById('requestForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!e.target.checkValidity()) {
        e.target.querySelector(':invalid')?.focus();
        return;
      }
      const req = {
        id: nextId('US', state.requests),
        title: document.getElementById('reqTitle').value.trim(),
        author: document.getElementById('reqAuthor').value.trim(),
        category: document.getElementById('reqCategory').value,
        requester: document.getElementById('reqRequester').value.trim(),
        reason: document.getElementById('reqReason').value.trim(),
        date: toIsoDate(new Date()),
        status: 'Menunggu',
      };
      state.requests.unshift(req);
      saveState();
      updateSidebarBadges();
      e.target.reset();
      renderRequests();
      showToast(`Usulan buku "${req.title}" berhasil dikirim!`, 'success');
    });

    // Announcement Form Submit
    document.getElementById('announcementForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('anTitle').value.trim();
      const body = document.getElementById('anBody').value.trim();
      if (!title || !body) return;
      state.announcements.unshift({
        id: nextId('AN', state.announcements),
        title,
        body,
        type: document.getElementById('anType').value,
        date: toIsoDate(new Date()),
      });
      saveState();
      e.target.reset();
      closeTopLayer(document.getElementById('announcementDialog'));
      renderDashboard();
      showToast('Pengumuman berhasil dipublikasikan!', 'success');
    });

    // Settings Form Submit
    document.getElementById('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.settings.libraryName = document.getElementById('setLibraryName').value.trim() || 'Perpustakaan Lentera Ilmu';
      state.settings.officerName = document.getElementById('setOfficerName').value.trim() || 'Rina Kusuma';
      state.settings.finePerDay = Math.max(0, Number(document.getElementById('setFinePerDay').value || 0));
      state.settings.defaultLoanDays = Math.max(1, Number(document.getElementById('setLoanDays').value || 7));
      saveState();
      showToast('Pengaturan perpustakaan disimpan!', 'success');
    });

    // Backup / Restore / Reset
    document.getElementById('btnBackupJson').addEventListener('click', () => {
      SpreadsheetExport.downloadJson(`Backup_Lentera_Ilmu_${toIsoDate(new Date())}.json`, state);
      showToast('Cadangan JSON berhasil diunduh.', 'success');
    });
    document.getElementById('btnRestoreJsonTrigger').addEventListener('click', () => {
      document.getElementById('restoreJsonInput').click();
    });
    document.getElementById('restoreJsonInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!Array.isArray(parsed.books) || !Array.isArray(parsed.attendance)) {
            throw new Error('Format JSON tidak dikenali');
          }
          state = parsed;
          saveState();
          renderAll();
          showToast('Data berhasil dipulihkan dari backup JSON!', 'success');
        } catch (err) {
          showToast('Gagal memulihkan JSON: format tidak valid.', 'error');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
    document.getElementById('btnResetDemoData').addEventListener('click', () => {
      askConfirm(
        'Reset ke Data Demo Awal',
        'Semua perubahan lokal akan diganti kembali dengan data contoh Perpustakaan Lentera Ilmu. Lanjutkan?',
        () => {
          state = createInitialData();
          saveState();
          renderAll();
          showToast('Data demo berhasil direset.', 'success');
        },
        'Reset Data'
      );
    });
  }

  // ---------- INIT ----------
  function init() {
    initTheme();
    setupDialogs();
    setupAriaValidation();
    startClock();
    bindEvents();

    // Hide staff-only controls initially when in Pembaca mode
    document.querySelectorAll('.staff-only').forEach((el) => {
      el.hidden = currentRole !== 'petugas';
    });

    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
