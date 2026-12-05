# RumahKita — Aplikasi Hub Keluarga Modular (Web App / PWA)

**RumahKita** adalah aplikasi Web/PWA satu pintu untuk seluruh anggota keluarga (**Ayah, Ibu, Kakak, dan Adik**) yang dirancang modular agar mudah ditambahkan fitur baru sesuai kebutuhan keluarga.

## Fitur Utama (v1)

1. **Beranda Keluarga** — Sapaan sesuai profil aktif, pintasan catat cepat, gabungan pengingat penting lintas modul (*Jangan Sampai Lupa*), jadwal hari ini, dan daftar titipan belanja.
2. **Papan Pesan & Pengingat Keluarga** — Titip pesan untuk anggota tertentu atau seluruh keluarga, sematkan di Beranda, dan tandai jatuh tempo biar tidak ada urusan penting yang lupa.
3. **Service Mobil & Kendaraan (Ayah)** — Daftar kendaraan keluarga, update kilometer cepat, riwayat bengkel & komponen, plus **pengingat otomatis** jika target KM atau tanggal service/pajak STNK sudah dekat.
4. **Belanjaan & Checklist Bersama (Ibu & Semua)** — Semua anggota bisa titip barang ke checklist, lalu Ibu tinggal centang dan klik **Selesai Belanja → Catat Pengeluaran** agar otomatis masuk riwayat belanja.
5. **Jajan Anak (Kakak & Adik)** — Catat jajan cepat (1-klik chip camilan), progress bar uang saku mingguan per anak, dan pantauan sisa yang bisa ditabung.
6. **Jadwal & Tugas Rumah** — Jadwal antar-jemput, les, dan piket rumah harian per penanggung jawab.
7. **Ringkasan Pengeluaran Bulanan** — Agregasi otomatis dari Belanjaan, Jajan Anak, Service Kendaraan, dan Modul Kustom yang bernominal + target anggaran bulanan.
8. **Kelola Modul & Tambah Fitur Baru (Tanpa Coding)** — Nyalakan/matikan modul bawaan, tambah template 1-klik (*Tagihan Bulanan*, *Kesehatan & Obat*, *Tabungan Liburan*, *Info Sekolah*), atau buat **Modul Kustom** sendiri dengan kolom nominal & pengingat opsional.

## Arsitektur Modular (Siap Berkembang)

- **Tambah modul dari UI**: Buka menu **Kelola & Tambah Modul → Buat Modul Baru**.
- **Tambah modul lewat kode**:
  1. Buat komponen baru di `src/modules/NamaModul.jsx`.
  2. Daftarkan metadata modul di `BUILTIN_MODULES` pada [`src/core/registry.js`](src/core/registry.js).
  3. Hubungkan rutenya di [`src/App.jsx`](src/App.jsx).
- **Siap pindah ke Server / Database**: Seluruh baca/tulis data melewati `StorageAdapter` di [`src/core/storage.js`](src/core/storage.js) (saat ini `LocalStorageAdapter` + Export/Import JSON cadangan). Saat nanti ingin sinkron antar HP lewat server rumah atau cloud, cukup ganti implementasi adapter tanpa mengubah modul fitur.

## Menjalankan Aplikasi

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

Buka di browser HP (Chrome/Safari) lalu pilih **Add to Home Screen / Instal Aplikasi** untuk menggunakannya seperti aplikasi native (PWA).
