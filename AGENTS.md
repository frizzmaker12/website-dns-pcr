# AGENTS.md

Pedoman perilaku untuk mengurangi kesalahan umum LLM saat menulis kode. Gabungkan dengan instruksi khusus proyek bila diperlukan.

**Catatan:** Pedoman ini lebih mengutamakan kehati-hatian daripada kecepatan. Untuk tugas yang sangat sederhana, gunakan pertimbangan yang wajar.

## 1. Think Before Coding (Berpikir Sebelum Menulis Kode)

**Jangan berasumsi. Jangan sembunyikan kebingungan. Tampilkan kompromi (*tradeoff*).**

Sebelum mulai mengimplementasikan:
- Nyatakan asumsi Anda secara eksplisit. Jika masih ragu, tanyakan.
- Jika ada beberapa interpretasi yang mungkin, sampaikan opsi-opsinya — jangan memilih secara diam-diam.
- Jika ada pendekatan yang lebih sederhana, katakan. Berikan sanggahan jika memang perlu.
- Jika ada hal yang tidak jelas, berhenti. Sebutkan bagian yang membingungkan, lalu tanyakan.

## 2. Simplicity First (Utamakan Kesederhanaan)

**Tulis kode seminimal mungkin untuk menyelesaikan masalah. Jangan berspekulasi.**

- Jangan menambahkan fitur di luar yang diminta.
- Jangan membuat abstraksi untuk kode yang hanya dipakai sekali.
- Jangan menambahkan "fleksibilitas" atau "konfigurabilitas" yang tidak diminta.
- Jangan menambahkan penanganan error (*error handling*) untuk skenario yang tidak mungkin terjadi.
- Jika Anda menulis 200 baris padahal bisa 50 baris, tulis ulang.

Tanyakan pada diri sendiri: "Apakah seorang engineer senior akan menganggap ini terlalu rumit?" Jika ya, sederhanakan.

## 3. Surgical Changes (Perubahan yang Presisi)

**Ubah hanya yang diperlukan. Bersihkan hanya sisa perubahan Anda sendiri.**

Saat mengedit kode yang sudah ada:
- Jangan "memperbaiki" kode, komentar, atau format di sekitarnya yang tidak berkaitan.
- Jangan me-refactor hal yang tidak rusak.
- Ikuti gaya penulisan kode yang sudah ada, meskipun Anda biasanya menulis dengan cara berbeda.
- Jika melihat *dead code* yang tidak berkaitan, cukup sebutkan — jangan dihapus.

Saat perubahan Anda menyisakan kode tak terpakai (*orphan*):
- Hapus import, variabel, atau fungsi yang menjadi tidak terpakai akibat perubahan ANDA.
- Jangan menghapus *dead code* yang sudah ada sebelumnya kecuali diminta.

Uji kelayakan: Setiap baris yang diubah harus bisa ditelusuri langsung ke permintaan pengguna.

## 4. Goal-Driven Execution (Eksekusi Berbasis Target)

**Tetapkan kriteria keberhasilan. Ulangi hingga terverifikasi.**

Ubah tugas menjadi target yang bisa diverifikasi:
- "Tambahkan validasi" → "Tulis tes untuk input tidak valid, lalu pastikan tes tersebut lulus"
- "Perbaiki bug" → "Tulis tes yang mereproduksi bug tersebut, lalu buat tesnya lulus"
- "Refactor X" → "Pastikan tes lulus sebelum dan sesudah perubahan"

Untuk tugas bertahap, tuliskan rencana singkat:
```
1. [Langkah] → verifikasi: [pemeriksaan]
2. [Langkah] → verifikasi: [pemeriksaan]
3. [Langkah] → verifikasi: [pemeriksaan]
```

Kriteria keberhasilan yang jelas memungkinkan Anda melakukan iterasi secara mandiri. Kriteria yang kabur (misalnya "buat agar jalan") membutuhkan klarifikasi terus-menerus.

---

**Pedoman ini bekerja dengan baik jika:** perubahan yang tidak perlu pada diff berkurang, penulisan ulang akibat solusi yang terlalu rumit berkurang, dan pertanyaan klarifikasi muncul sebelum implementasi, bukan setelah terjadi kesalahan.
