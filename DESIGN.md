# DESIGN.md — LPK Duta Nusantara Sejahtera (DNS) Indramayu

Panduan sistem desain resmi dan siap pakai untuk seluruh portal **`website-dns-pcr`**, dirancang agar selaras dengan **`antislop` v4.1.10** dan menghilangkan kesan *AI slop* di setiap halaman (**Landing, Login, Hub Siswa, Mode Belajar, Kotoba/Kosakata, Mode Ujian, dan Panel Admin**).

## 1. Identitas Warna (Dari Logo Asli `assets/logo-dns.png`)

Warna brand diturunkan langsung dari logo resmi LPK DNS Indramayu—bukan palet default Tailwind (`Indigo`/`Slate`) maupun palet krem *editorial AI*:

- **Latar belakang netral murni:** `#FAFAFA` (kanvas), `#FFFFFF` (kartu, header, tabel, modal), dan `#F2F2F2` (header tabel, hover, strip info) — tanpa *tint* kehijauan atau gradien AI.
- **Hitam pekat netral (`#111111`):** permukaan hero utama yang tegas dan kontras.
- **Hijau DNS (`#00873D`):** diturunkan dari warna dominan `#009040` pada lingkaran & wordmark *DNS* di logo (disesuaikan sedikit lebih dalam untuk kontras teks putih `>= 4.5:1`).
- **Merah Bendera (`#C81E1E`):** diambil dari bintang, peta Indonesia, dan lingkaran bendera Indonesia–Jepang di logo. Dipakai **hemat** hanya untuk garis atas kartu *Coba satu kotoba*, *progress bar* aktif, dan status Penalty (`<50%`).

```css
:root {
  /* Tipografi */
  --font-display: 'Bricolage Grotesque', 'Plus Jakarta Sans', system-ui, sans-serif;
  --font-ui: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
  --font-jp: 'Noto Sans JP', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', sans-serif;

  /* Permukaan Netral Murni */
  --bg-canvas: #FAFAFA;
  --bg-surface: #FFFFFF;
  --bg-tint: #F2F2F2;
  --bg-hero-dark: #111111;
  --border-ink: #E5E5E5;
  --border-tactile: #D4D4D4;

  /* Teks (WCAG AA >= 4.5:1) */
  --ink: #111111;
  --ink-muted: #4A4A4A;
  --ink-soft: #666666;

  /* Brand Asli Logo LPK DNS */
  --dns-green: #00873D;
  --dns-green-dark: #006B30;
  --dns-green-soft: #E8F5ED;
  --dns-red: #C81E1E;
  --dns-red-dark: #A31616;
  --dns-red-soft: #FEECEB;

  /* Status Semantik Nilai */
  --status-pass-bg: #E5F4EB;
  --status-pass-text: #007A37;
  --status-warn-bg: #FDF3DF;
  --status-warn-text: #9A5B0A;
  --status-fail-bg: #FEECEB;
  --status-fail-text: #C81E1E;

  /* Geometri Taktil */
  --r-btn: 10px;
  --r-card: 14px;
  --r-pill: 9999px;
  --shadow-tactile: 0 3px 0 #DFDFDF;
  --shadow-green: 0 3px 0 #005425;
  --shadow-red: 0 3px 0 #8A1212;
  --shadow-modal: 0 24px 50px -12px rgba(0, 0, 0, 0.25);
}
```

### Aturan Penggunaan Warna
- **Dilarang** menambahkan *radial-gradient* / *linear-gradient* dekoratif pada hero maupun halaman kategori.
- **Dilarang** mencampur 5–6 warna aksen berbeda (`indigo`, `teal`, `emerald`, `amber`, `rose`, `slate`) dalam satu layar seperti pada `admin/index.html` lama.
- Maksimal **1 tombol primer hijau (`--dns-green`)** per konteks; tombol sekunder memakai putih + border `--border-tactile`.

## 2. Tipografi & Dukungan Aksara Jepang

Muat Google Fonts berikut di **seluruh 13 halaman HTML** (termasuk `kategori/pm/index.html` yang sebelumnya belum memuat font):

```html
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Noto+Sans+JP:wght@400;500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
```

| Peran Teks | Font | Ukuran | Weight | Aturan |
| :--- | :--- | :--- | :--- | :--- |
| Hero Title | `Bricolage Grotesque` | `36px–48px` | `800` | Rata kiri, tanpa gradien teks |
| Judul Halaman / KPI | `Bricolage Grotesque` | `20px–28px` | `700–800` | Wajib `tabular-nums` pada angka |
| UI, Tabel, Kontrol | `Plus Jakarta Sans` | `13px–14px` | `400–600` | Menggantikan `Inter` |
| Soal & Kotoba Jepang | `Noto Sans JP` | `15px–18px` | `400–500` | `line-height: 2.38` + `ruby`/`rt` tetap aktif |
| Kanji Kartu Flashcard | `Noto Sans JP` | `40px–48px` | `700` | Untuk widget *Coba satu kotoba* |
| Badge / Label Status | `Plus Jakarta Sans` | `11px–12px` | `600–700` | Hindari ukuran `9px–10px` |

## 3. Spesifikasi Semua Halaman Portal

### A. Landing Page (`index.html`)
- **Header:** Logo asli `assets/logo-dns.png` (`40×40px`, `rounded-full object-contain bg-white border`), judul lembaga, 3 tautan navigasi, dan tombol **Masuk** (pill hijau `--dns-green`).
- **Bento Hero Asimetris:**
  - **Kolom Kiri (Hitam matte `#111111`):** Judul tegas, ringkasan singkat, tombol primer pill **`Masuk siswa`** (`--dns-green`), dan tombol sekunder pill putih **`Daftar lewat WhatsApp`** yang langsung mengarah ke `https://wa.me/6289530299706` (`target="_blank" rel="noopener"` dengan pesan awal siap kirim).
  - **Kolom Kanan — Widget Interaktif `Coba satu kotoba`:** Kartu putih dengan **garis atas merah `--dns-red` (`6px`)**, label *Coba satu kotoba*, bacaan hiragana di atas kanji besar (`Noto Sans JP`), arti kata berwarna `--dns-red`, dua tombol pill (**`Lihat arti / Sembunyikan arti`** outline hijau dan **`Kata berikutnya`** solid hijau), serta strip bawah ringkas jumlah bank soal aktif (`PM 639 • JFT 609 • Konstruksi 850`).
- **3 Kartu Mode Portal:** Kartu taktil interaktif (`01 • Belajar`, `02 • Ujian`, `03 • Admin`) dengan *hover lift* halus (`translateY(-2px)`).
- **Footer:** Identitas LPK DNS Indramayu dan tautan WhatsApp Admin `wa.me/6289530299706`.

### B. Dashboard & Hub Siswa (`index.html` setelah login & `kategori/*/index.html`)
- Kartu **Lanjutkan Latihan** dengan *progress ring* hijau DNS (`#00873D`) dan ringkasan rata-rata pribadi.
- Grid 3 kartu kategori aktif (`PM` 16 paket / 639 soal / 282 kotoba, `JFT-Basic` 609 kanji, `Konstruksi` 35 paket / 850 soal / 523 kata) dengan *progress bar* jelas dan tombol taktil `Ujian` / `Belajar`.

### C. Mode Belajar & Kotoba (`kategori/*/belajar.html`, `pm/kotoba.html`, `konstruksi/kosakata.html`)
- Kanvas `#FAFAFA` + kartu soal putih taktil (`border: 1.5px solid #E5E5E5`).
- Saklar **Furigana: ON/OFF** (`.hide-furigana`) dan pembahasan bahasa Indonesia.
- Hapus 1 gradient tersisa di `kategori/konstruksi/kosakata.html`.
- Ganti simbol teks dekoratif (`✓`, `✕`) di `kategori/konstruksi/belajar.html` dengan ikon SVG atau label jelas (`Benar` / `Salah`).

### D. Mode Ujian (`kategori/pm/ujian.html`, `konstruksi/ujian.html`, `jft/kanji/ujian.html`)
- Ubah tema gelap pekat `bg-slate-950` menjadi **Light Focus Mode** (`#FAFAFA` + kartu soal `#FFFFFF` + header putih bersih) agar nyaman membaca kanji selama 60 menit.
- Timer hijau DNS (`tabular-nums`), otomatis beralih ke kuning (`< 5 menit`) dan merah (`< 1 menit`).
- *Progress bar* soal aktif (`--dns-red`), pilihan jawaban tinggi minimal `52px` dengan state terpilih hijau lembut (`--dns-green-soft` + border `--dns-green`), dan tombol **`Kumpulkan Ujian`** merah bendera dengan **modal konfirmasi inline**.

### E. Panel Admin (`admin/index.html`)
- **Sidebar Desktop (`240px`)** berlatar putih dengan logo asli DNS dan indikator status koneksi `Supabase + Sheets`.
- **Bento Analytics Row:** 4 kartu KPI taktil (`Siswa Aktif`, `Rata-rata Skor`, `Total Pengerjaan`, `Penalty <50%`) + 1 kartu grafik batang perbandingan rata-rata skor per kategori (`JFT`, `PM`, `Konstruksi`).
- **Tabel Hasil Ujian & Daftar Siswa:** Header `#F2F2F2`, seluruh kolom angka (`Skor`, `Durasi`, `Pindah Tab`, `Kotoba`, `Ujian`, `Rata-rata`) **rata kanan (`text-right tabular-nums`)**, badge status semantik pill lembut (`Lulus`, `Belum Lulus`, `Penalty`).
- **Dialog Inline:** Ganti 19 `alert()`/`confirm()` di `admin/index.html` (dan 6 lainnya di halaman belajar/ujian) dengan **toast & modal konfirmasi inline**.

### F. Modul JS Global (`js/categories.js`, `js/auth.js`, `js/calculator.js`, `js/explain.js`)
- Hapus seluruh emoji UI (`🏠`, `💬`, `🔒`, `🚪`, `🛡️`, `🧮`, `⚠️`, `💡`, `🔎`) dan ganti dengan ikon SVG satu gaya (`stroke-width: 1.8`, `currentColor`).
- Samakan tombol dan border modal login (`js/auth.js`) serta kalkulator (`js/calculator.js`) ke token `--dns-green` & `--r-card`.

## 4. Aksesibilitas & Catatan Teknis Produksi

- **Fokus Keyboard:** Semua tombol, input, pilihan ganda, dan tab wajib memakai indikator `:focus-visible` (`outline: 2px solid var(--dns-green); outline-offset: 2px`).
- **Target Sentuh:** Tinggi minimum tombol aksi & opsi jawaban `44px–52px` di layar mobile.
- **Perbaikan Path Logo:** Pastikan semua halaman memakai path relatif yang valid ke `assets/logo-dns.png` (`./assets/logo-dns.png` di root, `../assets/logo-dns.png` di `/admin/`, `../../assets/logo-dns.png` di `/kategori/*/`).
- **Optimasi Tailwind Produksi:** Ganti script CDN `cdn.tailwindcss.com` dengan file CSS hasil build Tailwind CLI / CSS statis agar peringatan konsol produksi hilang dan waktu muat lebih cepat.
- **Kompatibilitas `antislop`:** Letakkan file ini di root repositori sebagai **`DESIGN.md`**, lalu padukan dengan aturan `antislop` saat melakukan revisi kode.

## 5. Checklist Implementasi

- [ ] Perbarui `css/style.css` dengan blok `:root` token di Bagian 1 dan hapus `radial-gradient` pada `.hero-bg`.
- [ ] Ganti import `Inter` → `Bricolage Grotesque` + `Plus Jakarta Sans` + `Noto Sans JP` di seluruh 13 file HTML (termasuk `kategori/pm/index.html`).
- [ ] Terapkan hero hitam `#111111`, tombol `Daftar lewat WhatsApp` (`wa.me/6289530299706`), dan widget interaktif **`Coba satu kotoba`** di `index.html`.
- [ ] Bersihkan emoji di `js/categories.js`, `js/auth.js`, `js/calculator.js`, `js/explain.js`, `index.html`, `kategori/pm/index.html`, dan `kategori/konstruksi/belajar.html`.
- [ ] Ubah ketiga halaman `ujian.html` dari `bg-slate-950` ke *light focus mode* (`#FAFAFA`).
- [ ] Terapkan sidebar + bento analytics + kolom angka rata kanan di `admin/index.html`.
- [ ] Ganti 25 pemanggilan `alert()`/`confirm()` dengan toast & dialog konfirmasi inline.
- [ ] Hapus 1 gradient tersisa di `kategori/konstruksi/kosakata.html` dan verifikasi path `logo-dns.png` di semua subfolder.
