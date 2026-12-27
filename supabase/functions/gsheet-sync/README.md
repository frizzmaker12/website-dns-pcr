# Deploy Proxy `gsheet-sync` (Opsional Penguatan Keamanan)

Edge Function ini melindungi `GSHEET_WEBHOOK_URL` di `apps-script/Code.gs` dengan memverifikasi JWT Supabase siswa/admin dan menambahkan `GSHEET_SYNC_TOKEN` di sisi server.

1. Buat token acak (mis. `openssl rand -hex 24`), lalu tempel nilai yang sama ke `CONFIG.SYNC_TOKEN` di `apps-script/Code.gs` dan deploy ulang Apps Script.
2. Set secret di Supabase (CLI atau Dashboard → Edge Functions → Secrets):
   ```bash
   supabase secrets set \
     GSHEET_WEBHOOK_URL="https://script.google.com/macros/s/.../exec" \
     GSHEET_SYNC_TOKEN="TOKEN_ACAK_YANG_SAMA" \
     ALLOWED_ORIGIN="https://frizzmaker12.github.io"
   ```
3. Deploy fungsi:
   ```bash
   supabase functions deploy gsheet-sync
   ```
4. Setelah aktif, ubah `GSHEET_WEBHOOK_URL` di `js/config.js` ke URL Edge Function (`https://<project-ref>.supabase.co/functions/v1/gsheet-sync`) dan sertakan header `Authorization: Bearer <access_token>` saat `fetch`.
