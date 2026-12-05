/**
 * Modular Feature Registry
 * ------------------------
 * Semua modul bawaan & modul kustom didaftarkan di satu tempat.
 * Untuk menambah fitur baru lewat kode:
 *   1) Buat komponen di src/modules/NamaModul.jsx
 *   2) Daftarkan metadata modul di BUILTIN_MODULES di bawah ini
 *   3) Selesai — sidebar, navigasi mobile, halaman Kelola Modul, dan Beranda otomatis mengenali modul baru.
 */

export const ACCENT_PALETTE = [
  { id: 'brand', label: 'Hijau Sage', color: '#245947', tint: '#E7F2ED' },
  { id: 'teal', label: 'Biru Laut', color: '#1D6478', tint: '#E6F3F6' },
  { id: 'rose', label: 'Merah Berry', color: '#A63D57', tint: '#FBECEF' },
  { id: 'amber', label: 'Kuning Madu', color: '#B87318', tint: '#FDF4E3' },
  { id: 'terracotta', label: 'Terakota', color: '#C85A32', tint: '#FCEEE8' },
  { id: 'indigo', label: 'Biru Slate', color: '#3B5486', tint: '#EBF0FA' },
  { id: 'olive', label: 'Zaitun', color: '#5B6E2D', tint: '#EFF4E4' },
];

export function getAccent(accentId) {
  return ACCENT_PALETTE.find((a) => a.id === accentId) || ACCENT_PALETTE[0];
}

export const BUILTIN_MODULES = [
  {
    id: 'home',
    name: 'Beranda',
    shortName: 'Beranda',
    description: 'Ringkasan hari ini, pengingat penting, dan akses cepat seluruh keluarga.',
    icon: 'home',
    accent: 'brand',
    ownerHint: 'Semua',
    core: true,
    bottomNav: true,
  },
  {
    id: 'board',
    name: 'Papan Pesan & Pengingat',
    shortName: 'Pengingat',
    description: 'Titip pesan penting, pengingat tagihan, dan info keluarga biar tidak ada yang lupa.',
    icon: 'bell',
    accent: 'terracotta',
    ownerHint: 'Semua',
    core: false,
    bottomNav: true,
  },
  {
    id: 'shopping',
    name: 'Belanjaan & Checklist',
    shortName: 'Belanja',
    description: 'Checklist belanja bersama yang bisa dititip siapa saja, plus riwayat belanja Ibu.',
    icon: 'cart',
    accent: 'rose',
    ownerHint: 'Ibu & Semua',
    core: false,
    bottomNav: true,
  },
  {
    id: 'meals',
    name: 'Menu Makanan',
    shortName: 'Menu',
    description: 'Catat rencana menu harian, request masakan keluarga, dan kirim bahannya ke daftar belanja.',
    icon: 'utensils',
    accent: 'olive',
    ownerHint: 'Ibu & Semua',
    core: false,
    bottomNav: false,
  },
  {
    id: 'allowance',
    name: 'Jajan Anak',
    shortName: 'Jajan',
    description: 'Catat jajan Kakak & Adik, pantau batas uang saku mingguan, dan lihat sisa tabungan.',
    icon: 'piggy',
    accent: 'amber',
    ownerHint: 'Kakak & Adik',
    core: false,
    bottomNav: true,
  },
  {
    id: 'vehicle',
    name: 'Kendaraan & Bensin',
    shortName: 'Kendaraan',
    description: 'Riwayat service, pengeluaran bensin, odometer KM, dan pengingat otomatis service/pajak.',
    icon: 'car',
    accent: 'teal',
    ownerHint: 'Ayah',
    core: false,
    parentOnly: true,
    bottomNav: false,
  },
  {
    id: 'schedule',
    name: 'Jadwal & Tugas Rumah',
    shortName: 'Jadwal',
    description: 'Jadwal antar-jemput, les anak, piket rumah, dan kegiatan rutin keluarga.',
    icon: 'calendar',
    accent: 'indigo',
    ownerHint: 'Semua',
    core: false,
    bottomNav: false,
  },
  {
    id: 'expenses',
    name: 'Ringkasan Pengeluaran',
    shortName: 'Keuangan',
    description: 'Rekap bulanan otomatis dari belanja, jajan anak, service mobil, dan modul lainnya.',
    icon: 'chart',
    accent: 'olive',
    ownerHint: 'Ayah & Ibu',
    core: false,
    parentOnly: true,
    bottomNav: false,
  },
  {
    id: 'settings',
    name: 'Kelola Modul & Keluarga',
    shortName: 'Modul',
    description: 'Aktifkan/tambah modul baru, atur anggota keluarga, PIN, dan sinkronisasi cloud.',
    icon: 'grid',
    accent: 'brand',
    ownerHint: 'Pengaturan',
    core: true,
    parentOnly: true,
    bottomNav: true,
  },
];

export const CUSTOM_MODULE_TEMPLATES = [
  {
    templateId: 'bills',
    name: 'Tagihan Bulanan',
    description: 'Catat listrik, air PDAM, WiFi, IPL, dan jatuh tempo setiap bulan.',
    icon: 'receipt',
    accent: 'terracotta',
    ownerHint: 'Ayah & Ibu',
    parentOnly: true,
    hasAmount: true,
    hasDueDate: true,
    itemPlaceholder: 'Contoh: Listrik PLN bulan ini',
    categories: ['Listrik', 'Air', 'Internet', 'IPL / Keamanan', 'Cicilan', 'Lainnya'],
  },
  {
    templateId: 'health',
    name: 'Kesehatan & Obat',
    description: 'Jadwal kontrol dokter, vitamin anak, dan stok obat di rumah.',
    icon: 'heart',
    accent: 'rose',
    ownerHint: 'Ibu & Semua',
    parentOnly: false,
    hasAmount: true,
    hasDueDate: true,
    itemPlaceholder: 'Contoh: Vitamin D anak / Kontrol gigi Kakak',
    categories: ['Vitamin', 'Obat Rumah', 'Kontrol Dokter', 'Imunisasi', 'Lainnya'],
  },
  {
    templateId: 'savings',
    name: 'Tabungan Liburan',
    description: 'Catat setoran celengan keluarga untuk liburan atau rencana besar.',
    icon: 'sparkles',
    accent: 'teal',
    ownerHint: 'Semua',
    parentOnly: false,
    hasAmount: true,
    hasDueDate: false,
    itemPlaceholder: 'Contoh: Sisihan bonus bulanan',
    categories: ['Liburan', 'Dana Darurat', 'Pendidikan', 'Renovasi', 'Lainnya'],
  },
  {
    templateId: 'school',
    name: 'Info Sekolah & Les',
    description: 'PR penting, uang kas kelas, jadwal ujian, dan kegiatan sekolah anak.',
    icon: 'book',
    accent: 'indigo',
    ownerHint: 'Kakak & Adik',
    parentOnly: false,
    hasAmount: true,
    hasDueDate: true,
    itemPlaceholder: 'Contoh: Uang kas kelas / Ambil rapor',
    categories: ['PR & Tugas', 'Uang Kas', 'Ekstrakurikuler', 'Ujian', 'Lainnya'],
  },
];

export function canRoleAccessModule(mod, role = 'parent') {
  if (!mod) return false;
  if (role === 'child' && mod.parentOnly) return false;
  return true;
}

export function getEnabledNavModules(state, role = 'parent') {
  const builtins = BUILTIN_MODULES.filter(
    (m) => (m.core || state.enabledModules?.[m.id] !== false) && canRoleAccessModule(m, role)
  );
  const customs = (state.customModules || [])
    .filter((m) => m.enabled !== false && canRoleAccessModule(m, role))
    .map((m) => ({
      id: `custom:${m.id}`,
      customId: m.id,
      name: m.name,
      shortName: m.name.slice(0, 10),
      description: m.description,
      icon: m.icon || 'folder',
      accent: m.accent || 'brand',
      ownerHint: m.ownerHint || 'Keluarga',
      parentOnly: Boolean(m.parentOnly),
      isCustom: true,
      core: false,
      bottomNav: false,
    }));

  // Keep 'settings' at the very bottom
  const withoutSettings = builtins.filter((m) => m.id !== 'settings');
  const settingsMod = builtins.find((m) => m.id === 'settings');
  return [...withoutSettings, ...customs, ...(settingsMod ? [settingsMod] : [])];
}
