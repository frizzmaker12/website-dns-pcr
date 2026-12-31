// Konfigurasi Portal LPK DNS (Hybrid: Supabase + Google Sheets).
// - Biarkan SUPABASE_URL & SUPABASE_ANON_KEY kosong '' untuk mode demo lokal (localStorage).
// - Untuk produksi, isi dari Supabase Dashboard -> Project Settings -> API:
//     * Project URL     -> SUPABASE_URL
//     * anon public key -> SUPABASE_ANON_KEY
// - Untuk sinkronisasi hasil nilai ke Google Sheets (tab "Rekap Nilai" & "Rekap Ujian PM"),
//   isi GSHEET_WEBHOOK_URL dari hasil deploy Apps Script Web App (lihat apps-script/README.md).
// PENTING: JANGAN PERNAH menaruh service_role key di file ini atau GitHub!
window.LPK_CONFIG = {
  SUPABASE_URL: 'https://ulxwdwetbetppkdguepo.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_TajTXZfLapOoZoUiqWfsAA_Nu0vE7TL',
  GSHEET_WEBHOOK_URL: 'https://ulxwdwetbetppkdguepo.supabase.co/functions/v1/gsheet-sync',
  JFT_KANJI_EXAM_MINUTES: 30,
  JFT_KANJI_COUNT: 1120,
  EXCLUDED_STAT_EMAILS: ['test@dns.lpk']
};
