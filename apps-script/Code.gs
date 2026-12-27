/**
 * Google Apps Script — Sinkronisasi Hybrid Portal LPK DNS (Supabase <-> Google Sheets)
 *
 * Pasang script ini di spreadsheet "Nilai kotoba pm":
 *   Extensions -> Apps Script -> tempel seluruh isi file ini -> Save
 *
 * Lalu:
 *   1. Jalankan fungsi `setupTabs` sekali (klik Run) untuk membuat tab "Rekap Ujian PM" & memberi izin akses.
 *   2. Deploy -> New deployment -> Web app:
 *        - Execute as: Me
 *        - Who has access: Anyone
 *   3. Salin URL Web App (berakhiran /exec) ke `js/config.js` pada `GSHEET_WEBHOOK_URL`.
 *
 * Catatan keamanan:
 *   - Password akun TIDAK PERNAH disimpan atau dikirim lewat script ini.
 *   - Autentikasi tetap ditangani aman oleh Supabase Auth (dengan RLS).
 *   - Anda boleh mengubah akses sharing spreadsheet "Akun latsol" menjadi Restricted (Dibatasi).
 */

const CONFIG = {
  // Spreadsheet hasil nilai (Kotoba & Ujian PM dalam 1 file, beda tab)
  RESULTS_SPREADSHEET_ID: '1el-BLZ9IJDXPUId1W621zTVX0YDZ0iIwzliSrQrl3cI',
  TAB_KOTOBA: 'Rekap Nilai',
  TAB_UJIAN: 'Rekap Ujian PM',

  // Spreadsheet daftar akun siswa (hanya sinkron profil tanpa password)
  USERS_SPREADSHEET_ID: '1LumZBuIUBPGHn8G5p7q7aQo0PDHNWszMqG1W0ni4j6s',
  TAB_USERS: 'Users',

  TIMEZONE: 'Asia/Jakarta',

  // WAJIB di Apps Script produksi: isi dengan nilai secret GSHEET_SYNC_TOKEN di Supabase Edge Functions.
  // JANGAN commit token asli ke repository GitHub publik!
  SYNC_TOKEN: ''
};

const KOTOBA_HEADERS = [
  'Waktu', 'Username', 'Nama', 'Kuis', 'Bagian', 'Benar', 'Total', 'Persen', 'Status', 'Result_ID'
];

const UJIAN_HEADERS = [
  'Waktu', 'Username', 'Nama', 'Kategori', 'Paket', 'Benar', 'Total', 'Persen',
  'Durasi', 'Durasi (detik)', 'Pindah Tab', 'Status', 'Result_ID'
];

/**
 * Jalankan fungsi ini 1x dari editor Apps Script untuk membuat tab "Rekap Ujian PM"
 * dan memastikan header kolom sudah siap.
 */
function setupTabs() {
  const ss = SpreadsheetApp.openById(CONFIG.RESULTS_SPREADSHEET_ID);
  const shKotoba = ensureKotobaSheet_(ss);
  const shUjian = ensureUjianSheet_(ss);
  Logger.log('Siap! Tab Kotoba: ' + shKotoba.getName() + ' | Tab Ujian: ' + shUjian.getName());
  return {
    ok: true,
    kotobaTab: shKotoba.getName(),
    ujianTab: shUjian.getName()
  };
}

/**
 * Health check GET — buka URL Web App di browser untuk memastikan deploy aktif.
 */
function doGet() {
  try {
    const ss = SpreadsheetApp.openById(CONFIG.RESULTS_SPREADSHEET_ID);
    const tabs = ss.getSheets().map(s => s.getName());
    return jsonResponse_({
      ok: true,
      service: 'LPK DNS Sheets Sync',
      spreadsheet: ss.getName(),
      tabs: tabs,
      kotobaTab: CONFIG.TAB_KOTOBA,
      ujianTab: CONFIG.TAB_UJIAN,
      time: formatWib_(new Date())
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * Endpoint POST utama untuk menerima data nilai / sinkronisasi massal / daftar siswa.
 * Menggunakan text/plain berisi JSON dari browser agar bebas masalah CORS preflight.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const payload = parsePayload_(e);

    if (CONFIG.SYNC_TOKEN && payload.token !== CONFIG.SYNC_TOKEN) {
      return jsonResponse_({ ok: false, error: 'Token sinkronisasi tidak valid.' });
    }

    const action = String(payload.action || 'sync_result').trim();

    if (action === 'ping') {
      return jsonResponse_({ ok: true, pong: true, time: formatWib_(new Date()) });
    }

    if (action === 'sync_result') {
      const rec = payload.record || payload;
      const res = writeSingleResult_(rec);
      return jsonResponse_(res);
    }

    if (action === 'sync_batch') {
      const list = Array.isArray(payload.records) ? payload.records : [];
      const res = writeBatchResults_(list);
      return jsonResponse_(res);
    }

    if (action === 'sync_users') {
      const users = Array.isArray(payload.users) ? payload.users : [];
      const res = syncUsersRoster_(users);
      return jsonResponse_(res);
    }

    return jsonResponse_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

// =====================================================================
// Helpers: Sheets & Penulisan Nilai
// =====================================================================

function ensureKotobaSheet_(ss) {
  let sh = ss.getSheetByName(CONFIG.TAB_KOTOBA);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.TAB_KOTOBA);
    sh.getRange(1, 1, 1, KOTOBA_HEADERS.length).setValues([KOTOBA_HEADERS]);
    styleHeader_(sh, KOTOBA_HEADERS.length, '#0f766e');
    sh.setFrozenRows(1);
    return sh;
  }
  // Pertahankan header A:I yang sudah ada agar rumus di tab "Ringkasan" tetap aman,
  // tambahkan header Result_ID di kolom J jika belum ada.
  const firstRow = sh.getRange(1, 1, 1, KOTOBA_HEADERS.length).getValues()[0];
  if (!firstRow[9]) {
    sh.getRange(1, 10).setValue('Result_ID');
    sh.getRange(1, 10).setFontWeight('bold');
  }
  return sh;
}

function ensureUjianSheet_(ss) {
  let sh = ss.getSheetByName(CONFIG.TAB_UJIAN);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.TAB_UJIAN);
    sh.getRange(1, 1, 1, UJIAN_HEADERS.length).setValues([UJIAN_HEADERS]);
    styleHeader_(sh, UJIAN_HEADERS.length, '#0f172a');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 145);
    sh.setColumnWidth(2, 115);
    sh.setColumnWidth(3, 150);
    sh.setColumnWidth(5, 180);
    sh.setColumnWidth(12, 125);
    sh.setColumnWidth(13, 140);
  }
  return sh;
}

function styleHeader_(sh, colCount, bgHex) {
  const rng = sh.getRange(1, 1, 1, colCount);
  rng.setBackground(bgHex);
  rng.setFontColor('#ffffff');
  rng.setFontWeight('bold');
  rng.setHorizontalAlignment('center');
  rng.setVerticalAlignment('middle');
}

function getExistingIds_(sh, idCol) {
  const lastRow = sh.getLastRow();
  const ids = new Set();
  if (lastRow <= 1) return ids;
  const vals = sh.getRange(2, idCol, lastRow - 1, 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    const v = String(vals[i][0] || '').trim();
    if (v) ids.add(v);
  }
  return ids;
}

function buildKotobaRow_(rec) {
  const pct = clampPct_(rec.scorePct);
  const category = String(rec.category || 'PM').trim().toUpperCase();
  const kuisLabel = category === 'PM' ? 'Kotoba SSW PM' : ('Kotoba ' + category);
  return [
    toValidDate_(rec.finishedAt),
    sanitizeCell_(extractUsername_(rec)),
    sanitizeCell_(rec.name || 'Siswa'),
    sanitizeCell_(kuisLabel),
    sanitizeCell_(rec.part || '-'),
    Number(rec.correct) || 0,
    Number(rec.total) || 0,
    pct,
    statusLabel_(pct, rec.status),
    sanitizeCell_(String(rec.resultId || rec.id || ''))
  ];
}

function buildUjianRow_(rec) {
  const pct = clampPct_(rec.scorePct);
  const durSec = Math.max(0, Math.round(Number(rec.durationSec) || 0));
  const category = String(rec.category || 'PM').trim().toUpperCase();
  return [
    toValidDate_(rec.finishedAt),
    sanitizeCell_(extractUsername_(rec)),
    sanitizeCell_(rec.name || 'Siswa'),
    sanitizeCell_(category + (rec.mode && rec.mode !== 'Ujian' ? ' (' + rec.mode + ')' : '')),
    sanitizeCell_(rec.part || '-'),
    Number(rec.correct) || 0,
    Number(rec.total) || 0,
    pct,
    formatDuration_(durSec),
    durSec,
    Math.max(0, Number(rec.violations) || 0),
    statusLabel_(pct, rec.status),
    sanitizeCell_(String(rec.resultId || rec.id || ''))
  ];
}

function isKotobaRecord_(rec) {
  return String(rec.mode || '').trim().toLowerCase() === 'kotoba';
}

function writeSingleResult_(rec) {
  const ss = SpreadsheetApp.openById(CONFIG.RESULTS_SPREADSHEET_ID);
  const isKotoba = isKotobaRecord_(rec);
  const sh = isKotoba ? ensureKotobaSheet_(ss) : ensureUjianSheet_(ss);
  const idCol = isKotoba ? 10 : 13;
  const rid = String(rec.resultId || rec.id || '').trim();

  if (rid) {
    const existing = getExistingIds_(sh, idCol);
    if (existing.has(rid)) {
      return { ok: true, skipped: true, tab: sh.getName(), resultId: rid };
    }
  }

  const row = isKotoba ? buildKotobaRow_(rec) : buildUjianRow_(rec);
  sh.appendRow(row);
  const writtenRow = sh.getLastRow();
  sh.getRange(writtenRow, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  return { ok: true, skipped: false, tab: sh.getName(), resultId: rid };
}

function writeBatchResults_(records) {
  const ss = SpreadsheetApp.openById(CONFIG.RESULTS_SPREADSHEET_ID);
  const shKotoba = ensureKotobaSheet_(ss);
  const shUjian = ensureUjianSheet_(ss);
  const existingKotoba = getExistingIds_(shKotoba, 10);
  const existingUjian = getExistingIds_(shUjian, 13);

  const kotobaRows = [];
  const ujianRows = [];
  let skipped = 0;

  // Urutkan dari yang paling lama ke terbaru agar kronologis rapi di sheet
  const sorted = records.slice().sort((a, b) => {
    const ta = new Date(a.finishedAt || 0).getTime() || 0;
    const tb = new Date(b.finishedAt || 0).getTime() || 0;
    return ta - tb;
  });

  for (let i = 0; i < sorted.length; i++) {
    const rec = sorted[i];
    if (!rec) continue;
    const isKotoba = isKotobaRecord_(rec);
    const rid = String(rec.resultId || rec.id || '').trim();
    const seen = isKotoba ? existingKotoba : existingUjian;

    if (rid && seen.has(rid)) {
      skipped++;
      continue;
    }
    if (rid) seen.add(rid);

    if (isKotoba) kotobaRows.push(buildKotobaRow_(rec));
    else ujianRows.push(buildUjianRow_(rec));
  }

  if (kotobaRows.length) {
    const startRow = shKotoba.getLastRow() + 1;
    shKotoba.getRange(startRow, 1, kotobaRows.length, KOTOBA_HEADERS.length)
      .setValues(kotobaRows);
    shKotoba.getRange(startRow, 1, kotobaRows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }
  if (ujianRows.length) {
    const startRow = shUjian.getLastRow() + 1;
    shUjian.getRange(startRow, 1, ujianRows.length, UJIAN_HEADERS.length)
      .setValues(ujianRows);
    shUjian.getRange(startRow, 1, ujianRows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }

  return {
    ok: true,
    addedKotoba: kotobaRows.length,
    addedUjian: ujianRows.length,
    skipped: skipped,
    kotobaTab: shKotoba.getName(),
    ujianTab: shUjian.getName()
  };
}

// =====================================================================
// Helpers: Sinkron Daftar Akun Siswa (TANPA PASSWORD)
// =====================================================================

function syncUsersRoster_(users) {
  if (!CONFIG.USERS_SPREADSHEET_ID) {
    return { ok: false, error: 'USERS_SPREADSHEET_ID belum diisi di Code.gs.' };
  }
  const ss = SpreadsheetApp.openById(CONFIG.USERS_SPREADSHEET_ID);
  let sh = ss.getSheetByName(CONFIG.TAB_USERS);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.TAB_USERS);
    sh.getRange(1, 1, 1, 6).setValues([['No', 'Username', 'Password', 'Nama Lengkap', 'Role', 'Status']]);
    sh.setFrozenRows(1);
  }

  const lastRow = sh.getLastRow();
  const rowByUsername = {};
  let maxNo = 0;

  if (lastRow > 1) {
    const existing = sh.getRange(2, 1, lastRow - 1, 6).getValues();
    for (let i = 0; i < existing.length; i++) {
      const no = Number(existing[i][0]) || 0;
      if (no > maxNo) maxNo = no;
      const uname = String(existing[i][1] || '').trim().toLowerCase();
      if (uname) rowByUsername[uname] = i + 2; // 1-indexed sheet row
    }
  }

  let added = 0;
  let updated = 0;

  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (!u) continue;
    const uname = extractUsername_(u);
    if (!uname) continue;
    const name = sanitizeCell_(u.name || uname);
    const role = sanitizeCell_(u.role === 'admin' ? 'admin' : 'siswa');
    const status = sanitizeCell_(u.status || 'Aktif');

    if (rowByUsername[uname]) {
      const r = rowByUsername[uname];
      // Sengaja TIDAK menyentuh kolom C (Password)
      sh.getRange(r, 4, 1, 3).setValues([[name, role, status]]);
      updated++;
    } else {
      maxNo++;
      sh.appendRow([maxNo, sanitizeCell_(uname), '', name, role, status]);
      rowByUsername[uname] = sh.getLastRow();
      added++;
    }
  }

  return { ok: true, added: added, updated: updated, tab: sh.getName() };
}

// =====================================================================
// Utilities
// =====================================================================

function parsePayload_(e) {
  if (e && e.postData && e.postData.contents) {
    return JSON.parse(e.postData.contents);
  }
  if (e && e.parameter && e.parameter.payload) {
    return JSON.parse(e.parameter.payload);
  }
  return {};
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function extractUsername_(obj) {
  const raw = String(obj.username || obj.email || '').trim().toLowerCase();
  if (!raw) return 'siswa';
  const at = raw.indexOf('@');
  return at > 0 ? raw.slice(0, at) : raw;
}

function clampPct_(v) {
  const n = Math.round(Number(v) || 0);
  return Math.max(0, Math.min(100, n));
}

function statusLabel_(pct, override) {
  if (override) return sanitizeCell_(override);
  if (pct < 50) return 'Penalty (<50%)';
  if (pct >= 65) return 'Lulus';
  return 'Belum Lulus';
}

function toValidDate_(val) {
  const d = val ? new Date(val) : new Date();
  return isNaN(d.getTime()) ? new Date() : d;
}

function formatWib_(val) {
  return Utilities.formatDate(toValidDate_(val), CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm:ss');
}

function formatDuration_(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? (m + 'm ' + String(r).padStart(2, '0') + 'd') : (r + 'd');
}

function sanitizeCell_(val) {
  const s = String(val === null || val === undefined ? '' : val);
  if (/^[=+\-@\t\r]/.test(s)) return "'" + s;
  return s;
}
