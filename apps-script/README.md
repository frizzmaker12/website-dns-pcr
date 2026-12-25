# Panduan Sinkronisasi Hybrid — Supabase + Google Sheets

Portal LPK DNS menggunakan arsitektur **Hybrid**:
- **Supabase Auth + PostgreSQL** = sumber utama login siswa/admin & penyimpanan aman (password ter-hash + RLS).
- **Google Sheets** (`Nilai kotoba pm`) = rekap nilai otomatis untuk guru/admin dalam **1 spreadsheet, 2 tab terpisah**:
  - **Tab `Rekap Nilai`** → menampung hasil **Latihan Kotoba** (kolom A–I tetap sama agar tab `Ringkasan` tidak rusak, ditambah `Result_ID` di kolom J untuk mencegah duplikat).
  - **Tab `Rekap Ujian PM`** → otomatis dibuat untuk menampung hasil **Mode Ujian PM** lengkap dengan `Durasi`, `Durasi (detik)`, dan `Pindah Tab`.
- **Google Sheets** (`Akun latsol`, tab `Users`) = opsional sinkron daftar siswa dari Panel Admin **tanpa menyentuh kolom Password**.

---

## 1. Amankan Sheet `Akun latsol` (Penting)

1. Buka spreadsheet **Akun latsol** (`1LumZBuIUBPGHn8G5p7q7aQo0PDHNWszMqG1W0ni4j6s`).
2. Klik **Share → General access → Restricted (Dibatasi)** agar siswa tidak bisa mengunduh daftar password lewat link publik.
3. Ganti password yang sebelumnya sudah sempat terisi di link publik.

## 2. Pasang Apps Script di Sheet `Nilai kotoba pm`

1. Buka spreadsheet **Nilai kotoba pm** (`1el-BLZ9IJDXPUId1W621zTVX0YDZ0iIwzliSrQrl3cI`).
2. Klik menu **Extensions → Apps Script**.
3. Hapus kode bawaan (`function myFunction() {}`), lalu salin-tempel seluruh isi file [`apps-script/Code.gs`](./Code.gs).
4. Klik **Save** (Ctrl+S).
5. Pilih fungsi **`setupTabs`** di toolbar atas, lalu klik **Run**.
   - Beri izin akses Google saat diminta (*Review permissions → pilih akun → Advanced → Go to ... (unsafe) → Allow*).
   - Tab **`Rekap Ujian PM`** akan langsung terbuat otomatis beserta header & freeze row.

## 3. Deploy sebagai Web App

1. Di editor Apps Script, klik **Deploy → New deployment**.
2. Klik ikon gerigi (**Select type**) → pilih **Web app**.
3. Isi konfigurasi:
   - **Description**: `Portal LPK DNS Sync`
   - **Execute as**: **Me**
   - **Who has access**: **Anyone**
4. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).
5. *(Cek cepat)* Buka URL `/exec` tersebut di tab browser baru — seharusnya muncul JSON `{ "ok": true, "service": "LPK DNS Sheets Sync", ... }`.

## 4. Isi `js/config.js`

Buka [`js/config.js`](../js/config.js) lalu isi ketiganya:

```js
window.LPK_CONFIG = {
  SUPABASE_URL: 'https://PROJECT-ID.supabase.co',
  SUPABASE_ANON_KEY: 'eyJ...',
  GSHEET_WEBHOOK_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec'
};
```

*(Catatan: `GSHEET_WEBHOOK_URL` bisa langsung dipakai bahkan sebelum Supabase diisi untuk uji coba mode demo lokal.)*

## 5. Samakan Username saat Membuat Akun di Supabase

Saat membuat akun 13 siswa di **Supabase Dashboard → Authentication → Users → Add user**, gunakan format email yang **diawali username yang sama** dengan tab `Ringkasan` (misalnya `@dns.lpk`):

| Username di Sheet | Email di Supabase | Nama (Metadata `name`) |
|---|---|---|
| `andri` | `andri@dns.lpk` | `Andri` |
| `azmi` | `azmi@dns.lpk` | `Azmi` |
| `wulan` | `wulan@dns.lpk` | `Wulan` |
| `april` | `april@dns.lpk` | `April` |
| `masyanto` | `masyanto@dns.lpk` | `Masyanto` |
| `adit` | `adit@dns.lpk` | `Adit` |
| `satria` | `satria@dns.lpk` | `Satria` |
| `toha` | `toha@dns.lpk` | `Toha` |
| `rival` | `rival@dns.lpk` | `Rival` |
| `wahyu` | `wahyu@dns.lpk` | `Wahyu` |
| `zahfan` | `zahfan@dns.lpk` | `Zahfan` |
| `irfan` | `irfan@dns.lpk` | `Irfan` |
| `diki` | `diki@dns.lpk` | `Diki` |

Karena sistem otomatis mengambil bagian **sebelum `@`** sebagai `Username`, nilai Kotoba mereka akan otomatis terbaca oleh rumus di tab **`Ringkasan`**.

Jangan lupa tambahkan minimal 1 akun **admin** (mis. `admin@dns.lpk`), lalu jalankan di SQL Editor Supabase:

```sql
update public.profiles set role = 'admin' where email = 'admin@dns.lpk';
```

## 6. Sinkron Manual dari Panel Admin

Di halaman `admin/index.html` tersedia dua tombol:
- **↻ Sync Nilai ke Sheets**: mengirim ulang hasil yang tampil ke tab `Rekap Nilai` (Kotoba) dan `Rekap Ujian PM` (Ujian). Aman diklik berkali-kali karena otomatis melewati `Result_ID` yang sudah ada.
- **↻ Sync Siswa ke Sheets** (di tab *Daftar Siswa*): memperbarui daftar nama/role/status ke spreadsheet `Akun latsol` tab `Users` tanpa menyentuh kolom Password.
