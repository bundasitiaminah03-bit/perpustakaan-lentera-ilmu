/* =====================================================================
   Perpustakaan Lentera Ilmu — Seed Data & Indonesian Date Utilities
   ===================================================================== */

const LENTERA_CATEGORIES = [
  'Sastra & Fiksi',
  'Pengembangan Diri',
  'Sejarah & Budaya',
  'Sains & Teknologi',
  'Pendidikan',
  'Biografi',
  'Referensi & Umum',
];

const LENTERA_COVER_THEMES = [
  { id: 'emerald', name: 'Zamrud', bg: 'linear-gradient(145deg, #0D4B43 0%, #1D7A70 100%)' },
  { id: 'amber', name: 'Lentera Emas', bg: 'linear-gradient(145deg, #92400E 0%, #D97706 100%)' },
  { id: 'terracotta', name: 'Terakota', bg: 'linear-gradient(145deg, #7C2D12 0%, #C2410C 100%)' },
  { id: 'navy', name: 'Samudra', bg: 'linear-gradient(145deg, #1E3A5F 0%, #2B6CB0 100%)' },
  { id: 'plum', name: 'Marun', bg: 'linear-gradient(145deg, #581C3E 0%, #9D174D 100%)' },
  { id: 'olive', name: 'Zaitun', bg: 'linear-gradient(145deg, #365314 0%, #4D7C0F 100%)' },
  { id: 'slate', name: 'Arang', bg: 'linear-gradient(145deg, #1F2937 0%, #475569 100%)' },
  { id: 'teal', name: 'Toska', bg: 'linear-gradient(145deg, #115E59 0%, #0F766E 100%)' },
];

const LENTERA_DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const LENTERA_MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function getCoverGradient(themeId) {
  return (LENTERA_COVER_THEMES.find((t) => t.id === themeId) || LENTERA_COVER_THEMES[0]).bg;
}

function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysOffsetIso(offsetDays) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return toIsoDate(d);
}

function formatDayName(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return LENTERA_DAYS_ID[dt.getDay()];
}

function formatDateID(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${LENTERA_MONTHS_ID[m - 1]} ${y}`;
}

function formatShortDateID(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${LENTERA_MONTHS_ID[m - 1].slice(0, 3)} ${y}`;
}

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount || 0);
}

function daysBetween(fromIso, toIso) {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const a = new Date(fy, fm - 1, fd);
  const b = new Date(ty, tm - 1, td);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function nowTimeStr() {
  const n = new Date();
  return [n.getHours(), n.getMinutes(), n.getSeconds()]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
}

function createInitialData() {
  const books = [
    {
      id: 'BK-001',
      kode: 'LI-SAS-001',
      isbn: '978-979-3062-79-2',
      title: 'Laskar Pelangi',
      author: 'Andrea Hirata',
      publisher: 'Bentang Pustaka',
      year: 2005,
      category: 'Sastra & Fiksi',
      rack: 'A1-01',
      totalStock: 6,
      availableStock: 4,
      condition: 'Baik',
      theme: 'amber',
      dateAdded: daysOffsetIso(-90),
      synopsis: 'Kisah persahabatan sepuluh anak Belitung yang berjuang meraih mimpi dan pendidikan di tengah keterbatasan.',
      reviews: [
        { user: 'Siti Rahma', rating: 5, comment: 'Sangat menginspirasi, selalu jadi favorit sepanjang masa!', date: daysOffsetIso(-12) },
        { user: 'Dimas Pratama', rating: 5, comment: 'Hangat dan penuh humor yang menyentuh.', date: daysOffsetIso(-5) },
      ],
    },
    {
      id: 'BK-002',
      kode: 'LI-SAS-002',
      isbn: '978-979-97312-3-4',
      title: 'Bumi Manusia',
      author: 'Pramoedya Ananta Toer',
      publisher: 'Lentera Dipantara',
      year: 1980,
      category: 'Sastra & Fiksi',
      rack: 'A1-02',
      totalStock: 5,
      availableStock: 3,
      condition: 'Baik',
      theme: 'terracotta',
      dateAdded: daysOffsetIso(-85),
      synopsis: 'Roman sejarah Tetralogi Buru tentang perjuangan Minke menghadapi kolonialisme dengan pena dan martabat.',
      reviews: [
        { user: 'Fajar Nugroho', rating: 5, comment: 'Karya sastra monumental yang wajib dibaca setiap generasi.', date: daysOffsetIso(-18) },
      ],
    },
    {
      id: 'BK-003',
      kode: 'LI-PD-001',
      isbn: '978-602-412-518-9',
      title: 'Filosofi Teras',
      author: 'Henry Manampiring',
      publisher: 'Kompas',
      year: 2018,
      category: 'Pengembangan Diri',
      rack: 'B2-01',
      totalStock: 7,
      availableStock: 5,
      condition: 'Baik',
      theme: 'emerald',
      dateAdded: daysOffsetIso(-72),
      synopsis: 'Pengantar filsafat Stoa yang praktis dan relevan untuk mengelola emosi negatif serta stres masa kini.',
      reviews: [
        { user: 'Nadia Putri', rating: 5, comment: 'Bahasa ringan dan sangat membantu menenangkan pikiran.', date: daysOffsetIso(-9) },
      ],
    },
    {
      id: 'BK-004',
      kode: 'LI-SAS-003',
      isbn: '978-979-22-4861-6',
      title: 'Negeri 5 Menara',
      author: 'Ahmad Fuadi',
      publisher: 'Gramedia Pustaka Utama',
      year: 2009,
      category: 'Sastra & Fiksi',
      rack: 'A1-04',
      totalStock: 5,
      availableStock: 4,
      condition: 'Baik',
      theme: 'navy',
      dateAdded: daysOffsetIso(-68),
      synopsis: 'Perjalanan Alif di pesantren yang ditempa semangat Man Jadda Wajada hingga menjangkau dunia.',
      reviews: [
        { user: 'Rizky Maulana', rating: 4, comment: 'Semangat persahabatan dan tekadnya luar biasa.', date: daysOffsetIso(-20) },
      ],
    },
    {
      id: 'BK-005',
      kode: 'LI-SAS-004',
      isbn: '978-602-424-694-5',
      title: 'Laut Bercerita',
      author: 'Leila S. Chudori',
      publisher: 'KPG',
      year: 2017,
      category: 'Sastra & Fiksi',
      rack: 'A2-01',
      totalStock: 4,
      availableStock: 2,
      condition: 'Baik',
      theme: 'teal',
      dateAdded: daysOffsetIso(-64),
      synopsis: 'Novel puitis dan mendalam tentang persahabatan, keluarga, kehilangan, dan harapan pada masa 1998.',
      reviews: [
        { user: 'Alya Zahra', rating: 5, comment: 'Bikin terharu dari bab pertama sampai akhir.', date: daysOffsetIso(-4) },
      ],
    },
    {
      id: 'BK-006',
      kode: 'LI-PD-002',
      isbn: '978-602-06-3317-6',
      title: 'Atomic Habits',
      author: 'James Clear',
      publisher: 'Gramedia Pustaka Utama',
      year: 2019,
      category: 'Pengembangan Diri',
      rack: 'B2-03',
      totalStock: 6,
      availableStock: 4,
      condition: 'Baik',
      theme: 'slate',
      dateAdded: daysOffsetIso(-60),
      synopsis: 'Panduan sistematis membangun kebiasaan kecil yang berdampak besar bagi produktivitas dan kualitas hidup.',
      reviews: [
        { user: 'Budi Santoso', rating: 5, comment: 'Langsung bisa dipraktikkan setiap hari!', date: daysOffsetIso(-11) },
      ],
    },
    {
      id: 'BK-007',
      kode: 'LI-SEJ-001',
      isbn: '978-602-424-416-3',
      title: 'Sapiens: Riwayat Singkat Umat Manusia',
      author: 'Yuval Noah Harari',
      publisher: 'KPG',
      year: 2017,
      category: 'Sejarah & Budaya',
      rack: 'C1-01',
      totalStock: 4,
      availableStock: 3,
      condition: 'Baik',
      theme: 'plum',
      dateAdded: daysOffsetIso(-54),
      synopsis: 'Eksplorasi evolusi manusia dari revolusi kognitif hingga era modern dalam narasi yang memikat.',
      reviews: [],
    },
    {
      id: 'BK-008',
      kode: 'LI-TEK-001',
      isbn: '978-623-01-2345-1',
      title: 'Belajar Pemrograman Web Modern',
      author: 'Eko Kurniawan & Tim',
      publisher: 'Informatika',
      year: 2024,
      category: 'Sains & Teknologi',
      rack: 'D1-02',
      totalStock: 5,
      availableStock: 4,
      condition: 'Baik',
      theme: 'navy',
      dateAdded: daysOffsetIso(-40),
      synopsis: 'Referensi lengkap HTML5, CSS modern, JavaScript ES2025, aksesibilitas, dan perancangan antarmuka interaktif.',
      reviews: [
        { user: 'Rizky Maulana', rating: 5, comment: 'Contoh kodenya rapi dan mudah dipahami pemula.', date: daysOffsetIso(-7) },
      ],
    },
    {
      id: 'BK-009',
      kode: 'LI-SEJ-002',
      isbn: '978-979-1234-55-8',
      title: 'Sejarah Indonesia Modern',
      author: 'M.C. Ricklefs',
      publisher: 'Serambi Ilmu Semesta',
      year: 2008,
      category: 'Sejarah & Budaya',
      rack: 'C1-04',
      totalStock: 4,
      availableStock: 4,
      condition: 'Baik',
      theme: 'terracotta',
      dateAdded: daysOffsetIso(-38),
      synopsis: 'Kajian komprehensif perkembangan masyarakat dan politik Indonesia sejak abad ke-13 hingga reformasi.',
      reviews: [],
    },
    {
      id: 'BK-010',
      kode: 'LI-PND-001',
      isbn: '978-602-229-784-1',
      title: 'Psikologi Pendidikan',
      author: 'John W. Santrock',
      publisher: 'Kencana',
      year: 2020,
      category: 'Pendidikan',
      rack: 'E1-01',
      totalStock: 5,
      availableStock: 5,
      condition: 'Baik',
      theme: 'olive',
      dateAdded: daysOffsetIso(-33),
      synopsis: 'Membahas teori belajar, motivasi siswa, asesmen kelas, dan strategi pengajaran yang efektif.',
      reviews: [],
    },
    {
      id: 'BK-011',
      kode: 'LI-SAS-005',
      isbn: '978-602-03-2478-4',
      title: 'Hujan',
      author: 'Tere Liye',
      publisher: 'Gramedia Pustaka Utama',
      year: 2016,
      category: 'Sastra & Fiksi',
      rack: 'A2-03',
      totalStock: 6,
      availableStock: 5,
      condition: 'Baik',
      theme: 'teal',
      dateAdded: daysOffsetIso(-28),
      synopsis: 'Cerita persahabatan dan keteguhan hati Lail menghadapi masa depan yang penuh perubahan iklim dan kenangan.',
      reviews: [
        { user: 'Siti Rahma', rating: 4, comment: 'Plot twist dan pesan kemanusiaannya keren banget.', date: daysOffsetIso(-2) },
      ],
    },
    {
      id: 'BK-012',
      kode: 'LI-BIO-001',
      isbn: '978-602-424-112-4',
      title: 'Habibie & Ainun',
      author: 'Bacharuddin Jusuf Habibie',
      publisher: 'THC Mandiri',
      year: 2010,
      category: 'Biografi',
      rack: 'F1-01',
      totalStock: 4,
      availableStock: 4,
      condition: 'Baik',
      theme: 'amber',
      dateAdded: daysOffsetIso(-25),
      synopsis: 'Memoar menyentuh tentang cinta, dedikasi ilmu pengetahuan, dan pengabdian untuk bangsa Indonesia.',
      reviews: [],
    },
    {
      id: 'BK-013',
      kode: 'LI-TEK-002',
      isbn: '978-602-04-9871-2',
      title: 'Ensiklopedia Sains Remaja',
      author: 'Tim Sains Nusantara',
      publisher: 'Elex Media',
      year: 2023,
      category: 'Sains & Teknologi',
      rack: 'D1-05',
      totalStock: 3,
      availableStock: 3,
      condition: 'Baik',
      theme: 'emerald',
      dateAdded: daysOffsetIso(-18),
      synopsis: 'Visualisasi lengkap astronomi, biologi, fisika dasar, energi terbarukan, dan kecerdasan buatan.',
      reviews: [],
    },
    {
      id: 'BK-014',
      kode: 'LI-REF-001',
      isbn: '978-602-298-112-0',
      title: 'Kamus Besar Bahasa Indonesia Edisi V',
      author: 'Badan Pengembangan Bahasa',
      publisher: 'Balai Pustaka',
      year: 2021,
      category: 'Referensi & Umum',
      rack: 'R1-01',
      totalStock: 3,
      availableStock: 3,
      condition: 'Baik',
      theme: 'slate',
      dateAdded: daysOffsetIso(-14),
      synopsis: 'Rujukan resmi kosakata baku bahasa Indonesia lengkap dengan ejaan dan contoh penggunaan.',
      reviews: [],
    },
    {
      id: 'BK-015',
      kode: 'LI-SEJ-003',
      isbn: '978-602-03-8891-5',
      title: 'Cerita Rakyat Nusantara',
      author: 'Rani Wulandari',
      publisher: 'Kanisius',
      year: 2022,
      category: 'Sejarah & Budaya',
      rack: 'C2-01',
      totalStock: 5,
      availableStock: 4,
      condition: 'Baik',
      theme: 'plum',
      dateAdded: daysOffsetIso(-9),
      synopsis: 'Kumpulan dongeng dan legenda pilihan dari Sabang sampai Merauke yang kaya nilai budi pekerti.',
      reviews: [],
    },
    {
      id: 'BK-016',
      kode: 'LI-PD-003',
      isbn: '978-602-06-5112-5',
      title: 'Seni Membaca Efektif & Kritis',
      author: 'Prof. Dr. Darmawan',
      publisher: 'Pustaka Lentera',
      year: 2025,
      category: 'Pendidikan',
      rack: 'E1-03',
      totalStock: 4,
      availableStock: 4,
      condition: 'Baru',
      theme: 'olive',
      dateAdded: daysOffsetIso(-2),
      synopsis: 'Teknik memahami bacaan cepat, membuat catatan Cornell, dan merangkum buku non-fiksi secara mendalam.',
      reviews: [],
    },
  ];

  const members = [
    { id: 'AG-001', kode: 'LI-2026-001', name: 'Siti Rahma', roleType: 'Pelajar', phone: '0812-3456-7890', email: 'siti.rahma@example.id', address: 'Jl. Merdeka No. 14', joinDate: daysOffsetIso(-120), status: 'Aktif' },
    { id: 'AG-002', kode: 'LI-2026-002', name: 'Dimas Pratama', roleType: 'Mahasiswa', phone: '0813-9876-5432', email: 'dimas.p@example.id', address: 'Jl. Diponegoro No. 8', joinDate: daysOffsetIso(-105), status: 'Aktif' },
    { id: 'AG-003', kode: 'LI-2026-003', name: 'Nadia Putri', roleType: 'Umum', phone: '0856-1122-3344', email: 'nadia.putri@example.id', address: 'Jl. Melati Indah No. 22', joinDate: daysOffsetIso(-92), status: 'Aktif' },
    { id: 'AG-004', kode: 'LI-2026-004', name: 'Fajar Nugroho', roleType: 'Mahasiswa', phone: '0878-5566-7788', email: 'fajar.n@example.id', address: 'Jl. Kenanga No. 5', joinDate: daysOffsetIso(-76), status: 'Aktif' },
    { id: 'AG-005', kode: 'LI-2026-005', name: 'Alya Zahra', roleType: 'Pelajar', phone: '0819-4433-2211', email: 'alya.z@example.id', address: 'Jl. Ahmad Yani No. 31', joinDate: daysOffsetIso(-61), status: 'Aktif' },
    { id: 'AG-006', kode: 'LI-2026-006', name: 'Budi Santoso', roleType: 'Guru / Dosen', phone: '0811-2233-9900', email: 'budi.santoso@example.id', address: 'Jl. Kartini No. 19', joinDate: daysOffsetIso(-48), status: 'Aktif' },
    { id: 'AG-007', kode: 'LI-2026-007', name: 'Rizky Maulana', roleType: 'Mahasiswa', phone: '0822-7788-9911', email: 'rizky.m@example.id', address: 'Jl. Sudirman No. 40', joinDate: daysOffsetIso(-35), status: 'Aktif' },
    { id: 'AG-008', kode: 'LI-2026-008', name: 'Dewi Lestari W.', roleType: 'Umum', phone: '0852-6677-8899', email: 'dewi.lw@example.id', address: 'Jl. Flamboyan No. 3', joinDate: daysOffsetIso(-15), status: 'Aktif' },
  ];

  const attendance = [
    { id: 'AB-001', date: daysOffsetIso(0), day: formatDayName(daysOffsetIso(0)), timeIn: '08:15:22', timeOut: '10:30:05', name: 'Siti Rahma', memberCode: 'LI-2026-001', visitorType: 'Anggota', purpose: 'Membaca di Tempat', notes: 'Ruang baca tenang meja 3' },
    { id: 'AB-002', date: daysOffsetIso(0), day: formatDayName(daysOffsetIso(0)), timeIn: '09:05:11', timeOut: '11:20:40', name: 'Dimas Pratama', memberCode: 'LI-2026-002', visitorType: 'Anggota', purpose: 'Meminjam Buku', notes: 'Mengambil buku referensi tugas' },
    { id: 'AB-003', date: daysOffsetIso(0), day: formatDayName(daysOffsetIso(0)), timeIn: '10:42:08', timeOut: '', name: 'Alya Zahra', memberCode: 'LI-2026-005', visitorType: 'Anggota', purpose: 'Belajar / Diskusi', notes: 'Sedang membaca novel' },
    { id: 'AB-004', date: daysOffsetIso(0), day: formatDayName(daysOffsetIso(0)), timeIn: '13:18:54', timeOut: '', name: 'Hendra Wijaya', memberCode: '-', visitorType: 'Tamu Umum', purpose: 'Membaca di Tempat', notes: 'Kunjungan pertama' },
    { id: 'AB-005', date: daysOffsetIso(-1), day: formatDayName(daysOffsetIso(-1)), timeIn: '08:30:10', timeOut: '12:00:00', name: 'Nadia Putri', memberCode: 'LI-2026-003', visitorType: 'Anggota', purpose: 'Meminjam Buku', notes: '' },
    { id: 'AB-006', date: daysOffsetIso(-1), day: formatDayName(daysOffsetIso(-1)), timeIn: '10:12:45', timeOut: '13:45:19', name: 'Budi Santoso', memberCode: 'LI-2026-006', visitorType: 'Anggota', purpose: 'Mencari Referensi', notes: 'Materi ajar semester genap' },
    { id: 'AB-007', date: daysOffsetIso(-1), day: formatDayName(daysOffsetIso(-1)), timeIn: '14:05:33', timeOut: '16:15:02', name: 'Rizky Maulana', memberCode: 'LI-2026-007', visitorType: 'Anggota', purpose: 'Belajar / Diskusi', notes: 'Pemrograman web' },
    { id: 'AB-008', date: daysOffsetIso(-2), day: formatDayName(daysOffsetIso(-2)), timeIn: '09:20:00', timeOut: '11:45:00', name: 'Fajar Nugroho', memberCode: 'LI-2026-004', visitorType: 'Anggota', purpose: 'Mengembalikan Buku', notes: '' },
    { id: 'AB-009', date: daysOffsetIso(-2), day: formatDayName(daysOffsetIso(-2)), timeIn: '11:00:18', timeOut: '14:10:00', name: 'Dewi Lestari W.', memberCode: 'LI-2026-008', visitorType: 'Anggota', purpose: 'Membaca di Tempat', notes: '' },
    { id: 'AB-010', date: daysOffsetIso(-3), day: formatDayName(daysOffsetIso(-3)), timeIn: '08:45:12', timeOut: '10:50:31', name: 'Siti Rahma', memberCode: 'LI-2026-001', visitorType: 'Anggota', purpose: 'Belajar / Diskusi', notes: '' },
    { id: 'AB-011', date: daysOffsetIso(-3), day: formatDayName(daysOffsetIso(-3)), timeIn: '13:10:05', timeOut: '15:25:44', name: 'Putra Mahendra', memberCode: '-', visitorType: 'Tamu Umum', purpose: 'Membaca di Tempat', notes: '' },
    { id: 'AB-012', date: daysOffsetIso(-4), day: formatDayName(daysOffsetIso(-4)), timeIn: '09:15:20', timeOut: '12:15:00', name: 'Dimas Pratama', memberCode: 'LI-2026-002', visitorType: 'Anggota', purpose: 'Mencari Referensi', notes: '' },
    { id: 'AB-013', date: daysOffsetIso(-5), day: formatDayName(daysOffsetIso(-5)), timeIn: '10:00:00', timeOut: '12:40:00', name: 'Alya Zahra', memberCode: 'LI-2026-005', visitorType: 'Anggota', purpose: 'Meminjam Buku', notes: '' },
    { id: 'AB-014', date: daysOffsetIso(-5), day: formatDayName(daysOffsetIso(-5)), timeIn: '14:20:00', timeOut: '16:30:00', name: 'Nadia Putri', memberCode: 'LI-2026-003', visitorType: 'Anggota', purpose: 'Membaca di Tempat', notes: '' },
    { id: 'AB-015', date: daysOffsetIso(-6), day: formatDayName(daysOffsetIso(-6)), timeIn: '09:30:00', timeOut: '11:30:00', name: 'Budi Santoso', memberCode: 'LI-2026-006', visitorType: 'Anggota', purpose: 'Meminjam Buku', notes: '' },
  ];

  const loans = [
    { id: 'PJ-001', bookId: 'BK-001', memberId: 'AG-001', borrowDate: daysOffsetIso(-5), dueDate: daysOffsetIso(2), returnDate: '', status: 'Dipinjam', officer: 'Rina Kusuma', finePaid: 0, notes: '' },
    { id: 'PJ-002', bookId: 'BK-002', memberId: 'AG-004', borrowDate: daysOffsetIso(-12), dueDate: daysOffsetIso(-5), returnDate: '', status: 'Dipinjam', officer: 'Rina Kusuma', finePaid: 0, notes: 'Sudah diingatkan via WA' },
    { id: 'PJ-003', bookId: 'BK-003', memberId: 'AG-003', borrowDate: daysOffsetIso(-3), dueDate: daysOffsetIso(4), returnDate: '', status: 'Dipinjam', officer: 'Arif Hidayat', finePaid: 0, notes: '' },
    { id: 'PJ-004', bookId: 'BK-005', memberId: 'AG-005', borrowDate: daysOffsetIso(-9), dueDate: daysOffsetIso(-2), returnDate: '', status: 'Dipinjam', officer: 'Rina Kusuma', finePaid: 0, notes: '' },
    { id: 'PJ-005', bookId: 'BK-006', memberId: 'AG-006', borrowDate: daysOffsetIso(-2), dueDate: daysOffsetIso(5), returnDate: '', status: 'Dipinjam', officer: 'Arif Hidayat', finePaid: 0, notes: '' },
    { id: 'PJ-006', bookId: 'BK-008', memberId: 'AG-007', borrowDate: daysOffsetIso(-1), dueDate: daysOffsetIso(6), returnDate: '', status: 'Dipinjam', officer: 'Arif Hidayat', finePaid: 0, notes: '' },
    { id: 'PJ-007', bookId: 'BK-001', memberId: 'AG-002', borrowDate: daysOffsetIso(-4), dueDate: daysOffsetIso(3), returnDate: '', status: 'Dipinjam', officer: 'Rina Kusuma', finePaid: 0, notes: '' },
    { id: 'PJ-008', bookId: 'BK-007', memberId: 'AG-002', borrowDate: daysOffsetIso(-6), dueDate: daysOffsetIso(1), returnDate: '', status: 'Dipinjam', officer: 'Rina Kusuma', finePaid: 0, notes: '' },
    { id: 'PJ-009', bookId: 'BK-004', memberId: 'AG-001', borrowDate: daysOffsetIso(-18), dueDate: daysOffsetIso(-11), returnDate: daysOffsetIso(-10), status: 'Dikembalikan', officer: 'Arif Hidayat', finePaid: 1000, notes: 'Terlambat 1 hari' },
    { id: 'PJ-010', bookId: 'BK-011', memberId: 'AG-003', borrowDate: daysOffsetIso(-20), dueDate: daysOffsetIso(-13), returnDate: daysOffsetIso(-14), status: 'Dikembalikan', officer: 'Rina Kusuma', finePaid: 0, notes: 'Kondisi baik' },
    { id: 'PJ-011', bookId: 'BK-015', memberId: 'AG-008', borrowDate: daysOffsetIso(-10), dueDate: daysOffsetIso(-3), returnDate: daysOffsetIso(-3), status: 'Dikembalikan', officer: 'Arif Hidayat', finePaid: 0, notes: 'Tepat waktu' },
  ];

  const requests = [
    { id: 'US-001', title: 'Sebuah Seni untuk Bersikap Bodo Amat', author: 'Mark Manson', category: 'Pengembangan Diri', requester: 'Dimas Pratama', reason: 'Banyak teman yang mencari buku ini untuk diskusi klub baca.', date: daysOffsetIso(-3), status: 'Menunggu' },
    { id: 'US-002', title: 'Gadis Kretek', author: 'Ratih Kumala', category: 'Sastra & Fiksi', requester: 'Alya Zahra', reason: 'Ingin membaca novel asli setelah menonton adaptasinya.', date: daysOffsetIso(-2), status: 'Menunggu' },
    { id: 'US-003', title: 'Pulang', author: 'Tere Liye', category: 'Sastra & Fiksi', requester: 'Siti Rahma', reason: 'Melengkapi seri bacaan karya Tere Liye di rak A2.', date: daysOffsetIso(-6), status: 'Disetujui' },
  ];

  const announcements = [
    { id: 'AN-001', title: 'Koleksi Baru Bulan Ini!', body: 'Sebanyak 12 judul buku terbaru di kategori Sains, Sastra, dan Pengembangan Diri telah tersedia di rak display utama.', date: daysOffsetIso(-1), type: 'amber' },
    { id: 'AN-002', title: 'Jam Operasional Akhir Pekan', body: 'Perpustakaan buka Senin–Jumat pukul 08.00–17.00 WIB dan Sabtu–Minggu pukul 09.00–15.00 WIB.', date: daysOffsetIso(-4), type: 'info' },
    { id: 'AN-003', title: 'Pengingat Pengembalian & Denda', body: 'Masa peminjaman standar adalah 7 hari. Denda keterlambatan sebesar Rp 1.000 per hari per buku.', date: daysOffsetIso(-7), type: 'info' },
  ];

  return {
    books,
    members,
    attendance,
    loans,
    requests,
    announcements,
    bookmarks: ['BK-001', 'BK-003'],
    settings: {
      libraryName: 'Perpustakaan Lentera Ilmu',
      finePerDay: 1000,
      defaultLoanDays: 7,
      officerName: 'Rina Kusuma',
      activeMemberId: 'AG-001',
    },
  };
}
