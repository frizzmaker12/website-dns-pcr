# Panduan Deploy — Supabase + GitHub Pages

Versi ini **tidak butuh server sendiri**, Node.js, MariaDB, atau Cloudflare Tunnel. Semua autentikasi & database memakai **Supabase**, dan website di-publish langsung lewat **GitHub Pages**.

## 1. Buat Project & Database di Supabase

1. Buat project baru di [Supabase](https://supabase.com/dashboard).
2. Buka **SQL Editor → New query**, tempel seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
   - File ini membuat tabel `profiles`, `user_categories`, `exam_results`, trigger otomatis saat admin menambah akun, dan aturan keamanan **Row Level Security (RLS)** agar siswa hanya bisa melihat datanya sendiri.

## 2. Atur Supabase Auth (Tutup Daftar Mandiri)

1. Buka **Authentication → Providers → Email**:
   - Matikan **Allow new users to sign up** di **Authentication → Sign In / Up** (supaya hanya admin yang bisa membuat akun siswa).
2. Tambahkan akun pertama (admin):
   - Buka **Authentication → Users → Add user → Create new user**.
   - Isi email & password, centang **Auto Confirm User**.
3. Jadikan akun tersebut **admin** di **SQL Editor**:
   ```sql
   update public.profiles set role = 'admin' where email = 'admin@lpk.id';
   ```
4. Untuk menambah siswa: cukup ulangi **Add user** di Supabase Dashboard. Baris `profiles` dan akses kategori `pm` otomatis dibuat oleh trigger.

## 3. Isi Konfigurasi Frontend (`js/config.js`)

1. Di Supabase Dashboard, buka **Project Settings → API**.
2. Salin **Project URL** dan **anon public key**.
3. Paste ke `js/config.js` (dan isi `GSHEET_WEBHOOK_URL` jika ingin sinkron otomatis ke Google Sheets — lihat [`apps-script/README.md`](../apps-script/README.md)):
   ```js
   window.LPK_CONFIG = {
     SUPABASE_URL: 'https://PROJECT-ID.supabase.co',
     SUPABASE_ANON_KEY: 'eyJ...',
     GSHEET_WEBHOOK_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec'
   };
   ```
   *(Catatan: `anon` key memang dirancang aman untuk browser **selama RLS di `schema.sql` aktif**. Jangan pernah menaruh `service_role` key di frontend atau GitHub.)*

## 4. Publish ke GitHub Pages

```bash
git init
git add .
git commit -m "Deploy portal LPK Supabase"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```

Lalu aktifkan **Settings → Pages → Deploy from a branch → `main` / `/ (root)`**.

## Catatan Keamanan

- **Login portal utama** (termasuk `pm/kotoba.html` dan `pm/ujian.html`) memakai **Supabase Auth** (password di-hash aman di server Supabase, bukan disimpan plaintext di tabel atau Google Sheets).
- Sinkronisasi hasil nilai ke Google Sheets (tab `Rekap Nilai` untuk Kotoba & tab `Rekap Ujian PM` untuk Ujian) dilakukan melalui Google Apps Script Web App. Lihat panduan lengkap di [`apps-script/README.md`](../apps-script/README.md).
