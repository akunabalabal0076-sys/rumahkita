# RumahKita — Aplikasi Hub Keluarga Modular (Web App / PWA)

**RumahKita** adalah aplikasi Web/PWA satu pintu untuk seluruh anggota keluarga (**Ayah, Ibu, Kakak, dan Adik**) yang dirancang modular agar mudah ditambahkan fitur baru sesuai kebutuhan keluarga.

## Fitur Utama (v1)

1. **Beranda Keluarga** — Sapaan sesuai profil aktif, pintasan catat cepat, gabungan pengingat penting lintas modul (*Jangan Sampai Lupa*), jadwal hari ini, dan daftar titipan belanja.
2. **Papan Pesan & Pengingat Keluarga** — Titip pesan untuk anggota tertentu atau seluruh keluarga, sematkan di Beranda, dan tandai jatuh tempo biar tidak ada urusan penting yang lupa.
3. **Service Mobil & Kendaraan (Ayah)** — Daftar kendaraan keluarga, update kilometer cepat, riwayat bengkel & komponen, plus **pengingat otomatis** jika target KM atau tanggal service/pajak STNK sudah dekat.
4. **Belanjaan & Checklist Bersama (Ibu & Semua)** — Semua anggota bisa titip barang ke checklist, lalu Ibu tinggal centang dan klik **Selesai Belanja → Catat Pengeluaran** agar otomatis masuk riwayat belanja.
5. **Menu Makanan Keluarga** — Jadwal menu harian (Sarapan, Bekal, Siang, Malam, Camilan), bank ide & request masakan keluarga, dan tombol 1-klik **Masuk Belanja** untuk mengirim bahan ke checklist.
6. **Jajan Anak (Kakak & Adik)** — Catat jajan cepat (1-klik chip camilan), progress bar uang saku mingguan per anak, dan pantauan sisa yang bisa ditabung.
7. **Jadwal & Tugas Rumah** — Jadwal antar-jemput, les, dan piket rumah harian per penanggung jawab.
8. **Ringkasan Pengeluaran Bulanan** — Agregasi otomatis dari Belanjaan, Jajan Anak, Service Kendaraan, dan Modul Kustom yang bernominal + target anggaran bulanan.
9. **Hak Akses Role (Orang Tua vs Anak) & PIN 4 Digit** — Anak hanya melihat menu khusus anak (tidak bisa melihat Service Mobil Ayah, Riwayat Belanja Ibu, Ringkasan Pengeluaran, atau Pengaturan) dan tidak bisa berpindah ke akun Orang Tua tanpa PIN.
10. **Multi-Keluarga Aman (SaaS + Supabase Auth + RLS + Voucher WhatsApp)** — Setiap keluarga mendaftar dengan Email/Password, mendapat ruang terisolasi (RLS ketat) + **Trial Gratis 14 Hari**, mengundang Ibu/Anak lewat **Kode Undangan privat (`RK-XXXXXXXX`)**, dan mengaktifkan/memperpanjang **Paket Keluarga Pro** memakai **Kode Voucher** dari WhatsApp Admin.
11. **Kelola Modul & Tambah Fitur Baru (Tanpa Coding)** — Nyalakan/matikan modul bawaan, tambah template 1-klik, atau buat **Modul Kustom** sendiri.

## Setup Mode Multi-Keluarga (Siap Jual di Vercel + Supabase)

1. Jalankan [`supabase/saas_schema.sql`](supabase/saas_schema.sql) di **Supabase → SQL Editor → New query → Run**.
2. Di **Supabase → Authentication → Providers**:
   - **Email:** matikan *Confirm email* agar keluarga baru bisa langsung pakai setelah daftar.
   - **Anonymous Sign-Ins:** aktifkan *Allow anonymous sign-ins* agar HP Ibu/Kakak/Adik bisa gabung 1-klik lewat Link Undangan tanpa perlu bikin email.
3. Di **Vercel → Settings → Environment Variables**, isi:
   - `VITE_SUPABASE_URL` — Project URL Supabase
   - `VITE_SUPABASE_ANON_KEY` — Publishable / Anon Public Key Supabase
   - `VITE_ADMIN_WHATSAPP` — Nomor WhatsApp kamu (format `628...`) untuk tombol beli voucher
4. Daftarkan email Admin pertama di Supabase SQL Editor:
   ```sql
   insert into public.admin_users (email, note)
   values ('admin@email-anda.com', 'Owner / Super Admin')
   on conflict (email) do nothing;
   ```
5. Redeploy Vercel! Buka **`https://domain-anda.vercel.app/#admin`** (atau klik **Masuk Admin Panel**) untuk:
   - Generate kode voucher Pro (satuan/batch) + salin pesan WhatsApp siap kirim ke pembeli.
   - Pantau seluruh keluarga terdaftar, perpanjang/ubah paket, putar kode undangan, atau hapus akun uji coba.
   - Pantau akun pengguna (`auth.users`) dan kelola daftar email admin tambahan.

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
