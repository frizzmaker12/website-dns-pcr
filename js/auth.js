// Helper autentikasi & penyimpanan hasil ujian Portal LPK (Hybrid: Supabase + Google Sheets).
// - Jika js/config.js diisi SUPABASE_URL & SUPABASE_ANON_KEY -> memakai Supabase Auth + PostgreSQL (aman + RLS).
// - Jika dikosongkan -> berjalan di mode demo lokal (localStorage).
// - Jika js/config.js diisi GSHEET_WEBHOOK_URL -> hasil nilai otomatis disinkronkan ke Google Sheets
//   (Kotoba -> tab "Rekap Nilai", Ujian PM -> tab "Rekap Ujian PM").
const LPK_AUTH_KEY = 'lpk_portal_session_v1';
const LPK_RESULTS_KEY = 'lpk_exam_results_v1';
const LPK_DEVICE_KEY = 'lpk_device_token_v1';

function getOrCreateDeviceToken() {
  try {
    let t = localStorage.getItem(LPK_DEVICE_KEY);
    if (!t) {
      t = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('dev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));
      localStorage.setItem(LPK_DEVICE_KEY, t);
    }
    return t;
  } catch (e) {
    return 'dev-mem-' + Date.now();
  }
}

const LPK_DEMO_USERS = [
  { email: 'admin@demo.lpk', pass: 'admin123', name: 'Admin LPK', role: 'admin', status: 'Aktif', categories: ['pm'] },
  { email: 'siswa@demo.lpk', pass: 'demo123', name: 'Siswa Demo', role: 'student', status: 'Aktif', categories: ['pm'] },
  { email: 'budi@demo.lpk', pass: 'demo123', name: 'Budi Santoso', role: 'student', status: 'Aktif', categories: ['pm'] },
  { email: 'siti@demo.lpk', pass: 'demo123', name: 'Siti Rahma', role: 'student', status: 'Aktif', categories: ['pm'] },
  { email: 'andi@demo.lpk', pass: 'demo123', name: 'Andi Pratama', role: 'student', status: 'Aktif', categories: ['pm'] }
];

const LPK_SEED_RESULTS = [
  {
    id: 'demo-1', isDemo: true,
    email: 'budi@demo.lpk', name: 'Budi Santoso',
    category: 'PM', mode: 'Ujian', part: 'Paket 1 (40 soal)',
    correct: 31, total: 40, scorePct: 78, durationSec: 2740, violations: 0,
    finishedAt: '2026-12-23T02:15:00.000Z'
  },
  {
    id: 'demo-2', isDemo: true,
    email: 'siti@demo.lpk', name: 'Siti Rahma',
    category: 'PM', mode: 'Ujian', part: 'Paket 2 (40 soal)',
    correct: 24, total: 40, scorePct: 60, durationSec: 3610, violations: 2,
    finishedAt: '2026-12-24T06:40:00.000Z'
  },
  {
    id: 'demo-3', isDemo: true,
    email: 'siswa@demo.lpk', name: 'Siswa Demo',
    category: 'PM', mode: 'Kotoba', part: 'Bab 1–2 (Bagian 1)',
    correct: 34, total: 40, scorePct: 85, durationSec: 1120, violations: 0,
    finishedAt: '2026-12-24T09:10:00.000Z'
  },
  {
    id: 'demo-4', isDemo: true,
    email: 'andi@demo.lpk', name: 'Andi Pratama',
    category: 'PM', mode: 'Ujian', part: 'Paket 3 (40 soal)',
    correct: 17, total: 40, scorePct: 43, durationSec: 2150, violations: 1,
    finishedAt: '2026-12-25T03:20:00.000Z'
  }
];

let _sbClient = null;
function getSupabase() {
  const cfg = window.LPK_CONFIG || {};
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return null;
  if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;
  if (!_sbClient) {
    _sbClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  }
  return _sbClient;
}

function getSheetsWebhookUrl() {
  const cfg = window.LPK_CONFIG || {};
  const url = String(cfg.GSHEET_WEBHOOK_URL || '').trim();
  return (/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(url) || /^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/[a-zA-Z0-9_-]+/.test(url)) ? url : '';
}

function getUsernameFromEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return 'siswa';
  const at = clean.indexOf('@');
  return at > 0 ? clean.slice(0, at) : clean;
}

function getScoreStatusLabel(pct) {
  const n = Number(pct) || 0;
  if (n < 50) return 'Penalty (<50%)';
  if (n >= 65) return 'Lulus';
  return 'Belum Lulus';
}

async function postToSheets(payload) {
  const url = getSheetsWebhookUrl();
  if (!url) return { ok: false, skipped: true, error: 'GSHEET_WEBHOOK_URL belum diisi di js/config.js.' };
  try {
    const isEdgeFn = /\/functions\/v1\//.test(url);
    const headers = isEdgeFn
      ? { 'Content-Type': 'application/json' }
      : { 'Content-Type': 'text/plain;charset=utf-8' };
    if (isEdgeFn) {
      const cfg = window.LPK_CONFIG || {};
      if (cfg.SUPABASE_ANON_KEY) headers['apikey'] = cfg.SUPABASE_ANON_KEY;
      const sb = getSupabase();
      if (sb && sb.auth && sb.auth.getSession) {
        const { data: { session } } = await sb.auth.getSession();
        if (session && session.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        } else {
          return { ok: false, error: 'Sesi login Supabase sudah habis. Silakan keluar lalu login ulang.' };
        }
      }
    }
    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      redirect: 'follow'
    });
    const text = await resp.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) {}
    if (!resp.ok) {
      return { ok: false, error: `HTTP ${resp.status}: ${(data && data.error) || text.slice(0, 120)}` };
    }
    if (data && data.ok === false) {
      return { ok: false, error: data.error || 'Apps Script menolak permintaan.' };
    }
    return data || { ok: true };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

const LpkAuth = {
  isSupabaseEnabled() {
    return Boolean(getSupabase());
  },
  isSheetsSyncEnabled() {
    return Boolean(getSheetsWebhookUrl());
  },
  getSession() {
    try {
      const raw = localStorage.getItem(LPK_AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },
  isLoggedIn() {
    const s = this.getSession();
    return Boolean(s && s.loggedIn);
  },
  isAdmin() {
    const s = this.getSession();
    return Boolean(s && s.loggedIn && s.role === 'admin');
  },
  hasCategory(categoryId) {
    const s = this.getSession();
    if (!s || !s.loggedIn) return false;
    if (s.role === 'admin') return true;
    const target = String(categoryId || '').trim().toLowerCase();
    if (!target) return false;
    const list = Array.isArray(s.categories) ? s.categories.map(c => String(c || '').trim().toLowerCase()) : [];
    return list.includes(target);
  },
  async login(email, password) {
    const sb = getSupabase();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!sb) {
      return this.loginDemo(cleanEmail, password);
    }
    const { data, error } = await sb.auth.signInWithPassword({ email: cleanEmail, password });
    if (error || !data.user) {
      return { ok: false, error: 'Email atau password salah.' };
    }
    const { data: prof } = await sb
      .from('profiles')
      .select('id, name, email, role, status')
      .eq('id', data.user.id)
      .single();
    if (!prof || prof.status !== 'active') {
      await sb.auth.signOut();
      return { ok: false, error: 'Akun nonaktif atau belum terdaftar di profil.' };
    }
    // Kunci login 1 perangkat (melewati cek jika RPC migrasi belum dipasang di Supabase)
    const deviceToken = getOrCreateDeviceToken();
    try {
      const { data: claim, error: claimErr } = await sb.rpc('claim_device_session', { p_session_id: deviceToken });
      if (!claimErr && claim && claim.ok === false && claim.reason === 'session_active_other_device') {
        await sb.auth.signOut();
        return {
          ok: false,
          error: 'Akun ini sedang aktif di perangkat lain. Silakan logout dulu di perangkat sebelumnya atau hubungi admin untuk Reset Sesi.'
        };
      }
    } catch (e) { /* migrasi SQL belum dijalankan */ }
    const { data: cats } = await sb
      .from('user_categories')
      .select('category_id')
      .eq('user_id', data.user.id);
    const session = {
      loggedIn: true,
      id: prof.id,
      name: prof.name,
      email: prof.email,
      role: prof.role,
      categories: (cats || []).map(c => c.category_id)
    };
    try { localStorage.setItem(LPK_AUTH_KEY, JSON.stringify(session)); } catch (e) {}
    return { ok: true, session };
  },
  async refreshSession() {
    const sb = getSupabase();
    if (!sb) return this.getSession();
    try {
      const { data: userData, error: userErr } = await sb.auth.getUser();
      if (userErr || !userData || !userData.user) return null;
      const { data: prof, error: profErr } = await sb
        .from('profiles')
        .select('id, name, email, role, status')
        .eq('id', userData.user.id)
        .single();
      if (profErr || !prof || prof.status !== 'active') {
        await sb.auth.signOut();
        try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('lpk_study_prog_v1:') || k === 'pm_belajar_wrong_v1' || k === 'konstruksi_belajar_wrong_v1')) {
          toRemove.push(k);
        }
      }
      toRemove.forEach(k => localStorage.removeItem(k));
      localStorage.removeItem(LPK_AUTH_KEY);
    } catch (e) {}
        return null;
      }
      const { data: cats } = await sb
        .from('user_categories')
        .select('category_id')
        .eq('user_id', userData.user.id);
      const session = {
        loggedIn: true,
        id: prof.id,
        name: prof.name,
        email: prof.email,
        role: prof.role,
        categories: (cats || []).map(c => c.category_id)
      };
      try { localStorage.setItem(LPK_AUTH_KEY, JSON.stringify(session)); } catch (e) {}
      return session;
    } catch (e) {
      return this.getSession();
    }
  },
  loginDemo(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = LPK_DEMO_USERS.find(u => u.email === cleanEmail && u.pass === password);
    if (user) {
      const session = {
        loggedIn: true,
        email: user.email,
        name: user.name,
        role: user.role,
        categories: user.categories
      };
      try { localStorage.setItem(LPK_AUTH_KEY, JSON.stringify(session)); } catch (e) {}
      return { ok: true, session };
    }
    return {
      ok: false,
      error: 'Email atau password salah. Demo siswa: siswa@demo.lpk / demo123 • Demo admin: admin@demo.lpk / admin123'
    };
  },
  async logout(redirectTo = '../index.html') {
    const sb = getSupabase();
    if (sb) {
      try {
        const { data: sd } = await sb.auth.getSession();
        if (sd && sd.session) {
          await sb.rpc('release_device_session', { p_session_id: getOrCreateDeviceToken() });
        }
      } catch (e) {}
      try { await sb.auth.signOut(); } catch (e) {}
    }
    try { localStorage.removeItem(LPK_AUTH_KEY); } catch (e) {}
    window.location.href = redirectTo;
  },
  requireLogin(redirectTo = '../index.html') {
    if (!this.isLoggedIn()) {
      window.location.href = redirectTo + '?login=1';
      return false;
    }
    return true;
  },
  requireCategory(categoryId, redirectTo = '../index.html') {
    if (!this.requireLogin(redirectTo)) return false;
    const target = String(categoryId || '').trim().toLowerCase();
    const deny = () => {
      try {
        if (document.getElementById('lpk-cat-denied-overlay')) return;
        const ov = document.createElement('div');
        ov.id = 'lpk-cat-denied-overlay';
        ov.className = 'fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4';
        ov.innerHTML = '<div class="bg-white rounded-2xl border border-amber-200 shadow-2xl max-w-sm w-full p-6 text-center space-y-3"><div class="w-11 h-11 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-lg"></div><h2 class="text-base font-extrabold text-slate-900">Akses Kategori Dibatasi</h2><p class="text-xs text-slate-600">Akun kamu belum memiliki akses ke kategori <strong>' + target.toUpperCase() + '</strong>. Hubungi Admin LPK untuk membuka akses.</p></div>';
        document.body.appendChild(ov);
      } catch (e) {}
      setTimeout(() => { window.location.href = redirectTo; }, 1100);
    };
    if (!this.hasCategory(target)) {
      deny();
      return false;
    }
    // Sinkronkan ulang izin terbaru dari Supabase di latar belakang (kalau admin baru mencabut akses)
    if (this.isSupabaseEnabled() && !this.isAdmin()) {
      this.refreshSession().then(fresh => {
        if (!fresh) {
          window.location.href = redirectTo + '?login=1';
          return;
        }
        const freshList = Array.isArray(fresh.categories) ? fresh.categories.map(c => String(c || '').trim().toLowerCase()) : [];
        if (fresh.role !== 'admin' && !freshList.includes(target)) deny();
      }).catch(() => {});
    }
    return true;
  },
  requireAdmin(redirectTo = '../index.html') {
    if (!this.isLoggedIn()) {
      window.location.href = redirectTo + '?login=1';
      return false;
    }
    if (!this.isAdmin()) {
      try {
        const ov = document.createElement('div');
        ov.className = 'fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4';
        ov.innerHTML = '<div class="bg-white rounded-2xl border border-rose-200 shadow-2xl max-w-sm w-full p-6 text-center space-y-3"><div class="w-11 h-11 mx-auto rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-lg">!</div><h2 class="text-base font-extrabold text-slate-900">Akses Terbatas</h2><p class="text-xs text-slate-600">Halaman ini khusus Admin LPK. Mengalihkan kembali ke dashboard...</p></div>';
        document.body.appendChild(ov);
      } catch (e) {}
      setTimeout(() => { window.location.href = redirectTo; }, 900);
      return false;
    }
    return true;
  },
  getStudents() {
    return LPK_DEMO_USERS
      .filter(u => u.role === 'student')
      .map(({ pass, ...rest }) => rest);
  },
  async fetchStudents() {
    const sb = getSupabase();
    if (!sb) return this.getStudents().map(s => ({ ...s, statusKey: s.status === 'Aktif' ? 'active' : 'disabled' }));
    const { data: profs, error } = await sb
      .from('profiles')
      .select('id, name, email, role, status, active_session_at, user_categories(category_id)')
      .eq('role', 'student')
      .order('name', { ascending: true });
    if (error) {
      const fb = await sb.from('profiles').select('id, name, email, role, status, user_categories(category_id)').eq('role', 'student').order('name', { ascending: true });
      if (fb.error || !fb.data) return [];
      return fb.data.map(p => ({ id: p.id, name: p.name, email: p.email, role: p.role || 'student', statusKey: p.status, status: p.status === 'active' ? 'Aktif' : 'Nonaktif', activeSessionAt: null, categories: (p.user_categories || []).map(c => c.category_id) }));
    }
    if (!profs) return [];
    return profs.map(p => ({
      id: p.id,
      name: p.name,
      email: p.email,
      role: p.role || 'student',
      statusKey: p.status,
      status: p.status === 'active' ? 'Aktif' : 'Nonaktif',
      activeSessionAt: p.active_session_at || null,
      categories: (p.user_categories || []).map(c => c.category_id)
    }));
  },
  async resetStudentSession(userId) {
    const sb = getSupabase();
    if (!sb) return { ok: false, error: 'Fitur Reset Sesi membutuhkan koneksi Supabase.' };
    const { error } = await sb.rpc('admin_reset_device_session', { p_user_id: userId });
    if (error) {
      return { ok: false, error: error.message || 'Gagal mereset sesi. Pastikan supabase/migration_single_device.sql sudah dijalankan.' };
    }
    return { ok: true };
  },
  _normalizeExamLockKey(categoryId) {
    const c = String(categoryId || '').trim().toLowerCase();
    if (c === 'kanji-jft' || c === 'jft-kanji') return 'jft';
    return c;
  },
  async getExamLockStatus(categoryId) {
    const s = this.getSession();
    if (!s || !s.loggedIn) return { locked: false, lastResult: null };
    if (s.role === 'admin') return { locked: false, isAdmin: true, lastResult: null };
    const catKey = this._normalizeExamLockKey(categoryId);
    const matchCats = catKey === 'jft' ? ['jft', 'kanji-jft'] : [catKey];

    const sb = getSupabase();
    if (!sb || !s.id) {
      try {
        const localUnlocks = JSON.parse(localStorage.getItem('lpk_exam_unlock_v1:' + String(s.email || 'anon').toLowerCase()) || '{}');
        const unlockTs = localUnlocks[catKey] ? Date.parse(localUnlocks[catKey]) : 0;
        const rows = this.getExamResults().filter(r =>
          String(r.email || '').trim().toLowerCase() === String(s.email || '').trim().toLowerCase() &&
          String(r.mode || '').toLowerCase() === 'ujian' &&
          matchCats.includes(String(r.category || '').trim().toLowerCase())
        ).sort((a, b) => Date.parse(b.finishedAt || 0) - Date.parse(a.finishedAt || 0));
        if (!rows.length) return { locked: false, usedPartLabels: [], lastResult: null };
        const latest = rows[0];
        const usedRows = rows.filter(r => (Date.parse(r.finishedAt || 0) || 0) > unlockTs).reverse();
        return {
          locked: false,
          usedPartLabels: usedRows.map(r => String(r.part || '')),
          lastResult: latest
        };
      } catch (e) {
        return { locked: false, lastResult: null };
      }
    }

    try {
      let unlockTs = 0;
      const { data: prof, error: profErr } = await sb
        .from('profiles')
        .select('exam_unlocks')
        .eq('id', s.id)
        .single();
      if (!profErr && prof && prof.exam_unlocks && typeof prof.exam_unlocks === 'object') {
        const rawTs = prof.exam_unlocks[catKey];
        if (rawTs) unlockTs = Date.parse(rawTs) || 0;
      }

      const { data: resRows, error: resErr } = await sb
        .from('exam_results')
        .select('id, category_id, mode, part_label, correct_count, total_count, score_pct, finished_at')
        .eq('user_id', s.id)
        .eq('mode', 'Ujian')
        .in('category_id', matchCats)
        .order('finished_at', { ascending: false })
        .limit(500);
      if (resErr || !resRows || !resRows.length) return { locked: false, usedPartLabels: [], lastResult: null };
      const r = resRows[0];
      const latest = {
        id: r.id,
        category: String(r.category_id || '').toUpperCase(),
        part: r.part_label,
        correct: r.correct_count,
        total: r.total_count,
        scorePct: r.score_pct,
        finishedAt: r.finished_at
      };
      const usedRows = resRows.filter(row => (Date.parse(row.finished_at || 0) || 0) > unlockTs).reverse();
      return {
        locked: false,
        usedPartLabels: usedRows.map(row => String(row.part_label || '')),
        lastResult: latest
      };
    } catch (e) {
      return { locked: false, lastResult: null };
    }
  },
  pickNextRotatedId(allIds, historyIds, maxBonus = 2) {
    const pool = [...new Set((allIds || []).map(Number).filter(n => n > 0))];
    if (!pool.length) return { nextId: null, phase: 'unique', remainingUnique: 0, bonusLeft: 0 };
    const validSet = new Set(pool);
    const hist = (historyIds || []).map(Number).filter(n => validSet.has(n));
    const seen = new Set();
    const seenOrder = [];
    let fullAtIdx = -1;
    for (let i = 0; i < hist.length; i++) {
      const id = hist[i];
      if (!seen.has(id)) {
        seen.add(id);
        seenOrder.push(id);
        if (seenOrder.length === pool.length) {
          fullAtIdx = i;
        }
      }
    }
    if (seenOrder.length < pool.length) {
      const rem = pool.filter(id => !seen.has(id));
      const pick = rem[Math.floor(Math.random() * rem.length)];
      return { nextId: pick, phase: 'unique', remainingUnique: rem.length, bonusLeft: maxBonus };
    }
    const sinceFull = hist.length - 1 - fullAtIdx;
    if (sinceFull < maxBonus) {
      const bonusUsed = new Set(hist.slice(fullAtIdx + 1));
      const bonusPool = pool.filter(id => !bonusUsed.has(id));
      const pickFrom = bonusPool.length ? bonusPool : pool;
      const pick = pickFrom[Math.floor(Math.random() * pickFrom.length)];
      return { nextId: pick, phase: 'bonus', remainingUnique: 0, bonusLeft: maxBonus - sinceFull };
    }
    const replayIdx = (sinceFull - maxBonus) % seenOrder.length;
    return { nextId: seenOrder[replayIdx], phase: 'replay', remainingUnique: 0, bonusLeft: 0 };
  },
  async resetStudentExamLock(userId, categoryId = 'all') {
    const sb = getSupabase();
    if (!sb) return { ok: false, error: 'Fitur Reset Ujian membutuhkan koneksi Supabase.' };
    const cat = this._normalizeExamLockKey(categoryId || 'all') || 'all';
    const { error } = await sb.rpc('admin_reset_exam_lock', { p_user_id: userId, p_category_id: cat });
    if (error) {
      return { ok: false, error: error.message || 'Gagal mereset kunci ujian. Pastikan supabase/migration_exam_lock.sql sudah dijalankan.' };
    }
    return { ok: true };
  },
  async setStudentCategories(userId, categoryIds) {
    const cleanIds = [...new Set((categoryIds || []).map(c => String(c || '').trim().toLowerCase()).filter(Boolean))];
    const sb = getSupabase();
    if (!sb) {
      // Demo mode: perbarui di memori agar admin tetap bisa menguji tampilan
      const demo = LPK_DEMO_USERS.find(u => u.email === userId || u.id === userId);
      if (demo) demo.categories = cleanIds;
      return { ok: true, categories: cleanIds, demo: true };
    }
    if (!userId) return { ok: false, error: 'ID siswa tidak valid.' };
    const { data: existing, error: selErr } = await sb
      .from('user_categories')
      .select('category_id')
      .eq('user_id', userId);
    if (selErr) return { ok: false, error: selErr.message || 'Gagal membaca akses kategori.' };
    const curIds = (existing || []).map(r => String(r.category_id).toLowerCase());
    const toRemove = curIds.filter(c => !cleanIds.includes(c));
    const toAdd = cleanIds.filter(c => !curIds.includes(c));
    if (toRemove.length) {
      const { error: delErr } = await sb
        .from('user_categories')
        .delete()
        .eq('user_id', userId)
        .in('category_id', toRemove);
      if (delErr) return { ok: false, error: delErr.message || 'Gagal menghapus akses kategori.' };
    }
    if (toAdd.length) {
      const { error: insErr } = await sb
        .from('user_categories')
        .insert(toAdd.map(category_id => ({ user_id: userId, category_id })));
      if (insErr) return { ok: false, error: insErr.message || 'Gagal menambah akses kategori.' };
    }
    return { ok: true, categories: cleanIds };
  },
  async setStudentStatus(userId, nextStatus) {
    const sb = getSupabase();
    if (!sb) return { ok: false, error: 'Fitur ubah status akun membutuhkan koneksi Supabase.' };
    if (!userId || !['active', 'disabled'].includes(nextStatus)) {
      return { ok: false, error: 'Parameter tidak valid.' };
    }
    const { data, error } = await sb
      .from('profiles')
      .update({ status: nextStatus })
      .eq('id', userId)
      .select('id, status')
      .single();
    if (error || !data) {
      return { ok: false, error: (error && error.message) || 'Gagal mengubah status akun.' };
    }
    return { ok: true, status: data.status };
  },
  isExcludedFromStats(entry) {
    if (!entry) return false;
    const role = String(entry.role || '').toLowerCase();
    if (role === 'admin') return true;
    const email = String(entry.email || '').trim().toLowerCase();
    const cfgList = (window.LPK_CONFIG && Array.isArray(window.LPK_CONFIG.EXCLUDED_STAT_EMAILS))
      ? window.LPK_CONFIG.EXCLUDED_STAT_EMAILS.map(e => String(e).trim().toLowerCase())
      : ['test@dns.lpk'];
    if (email && cfgList.includes(email)) return true;
    return false;
  },
  async fetchMyExamResults() {
    const s = this.getSession();
    const sb = getSupabase();
    if (!sb || !s || !s.id) {
      return this.getExamResults().filter(r => s && r.email === s.email);
    }
    const { data, error } = await sb
      .from('exam_results')
      .select('id, category_id, mode, part_label, correct_count, total_count, score_pct, duration_sec, violations, finished_at')
      .eq('user_id', s.id)
      .order('finished_at', { ascending: false })
      .limit(100);
    if (error || !data) return [];
    return data.map(r => ({
      id: r.id,
      category: String(r.category_id || 'pm').toUpperCase(),
      mode: r.mode,
      part: r.part_label,
      correct: r.correct_count,
      total: r.total_count,
      scorePct: r.score_pct,
      durationSec: r.duration_sec,
      violations: r.violations,
      finishedAt: r.finished_at
    }));
  },
  getExamResults() {
    try {
      const raw = localStorage.getItem(LPK_RESULTS_KEY);
      if (raw === null) {
        localStorage.setItem(LPK_RESULTS_KEY, JSON.stringify(LPK_SEED_RESULTS));
        return [...LPK_SEED_RESULTS];
      }
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [...LPK_SEED_RESULTS];
    }
  },
  async fetchExamResults() {
    const sb = getSupabase();
    if (!sb) return this.getExamResults();
    const pageSize = 500;
    const maxRows = 5000;
    let useFallbackSelect = false;
    let data = [];
    for (let from = 0; from < maxRows; from += pageSize) {
      const cols = useFallbackSelect
        ? 'id, user_id, category_id, mode, part_label, correct_count, total_count, score_pct, duration_sec, violations, finished_at, profiles(name, email)'
        : 'id, user_id, category_id, mode, part_label, correct_count, total_count, score_pct, duration_sec, violations, finished_at, profiles(name, email, role)';
      const resp = await sb
        .from('exam_results')
        .select(cols)
        .order('finished_at', { ascending: false })
        .range(from, from + pageSize - 1);
      if (resp.error) {
        if (!useFallbackSelect && from === 0) {
          useFallbackSelect = true;
          from -= pageSize;
          continue;
        }
        if (from === 0) return [];
        break;
      }
      const chunk = resp.data || [];
      data = data.concat(chunk);
      if (chunk.length < pageSize) break;
    }
    if (!data.length) return [];
    return data.map(r => ({
      id: r.id,
      userId: r.user_id || null,
      isDemo: false,
      name: (r.profiles && r.profiles.name) || 'Siswa',
      email: (r.profiles && r.profiles.email) || '',
      role: (r.profiles && r.profiles.role) || 'student',
      category: String(r.category_id || 'pm').toUpperCase(),
      mode: r.mode,
      part: r.part_label,
      correct: r.correct_count,
      total: r.total_count,
      scorePct: r.score_pct,
      durationSec: r.duration_sec,
      violations: r.violations,
      finishedAt: r.finished_at
    }));
  },
  async deleteExamResult(resultId) {
    if (!this.isAdmin()) return { ok: false, error: 'Khusus admin.' };
    if (resultId === null || resultId === undefined || resultId === '') {
      return { ok: false, error: 'ID hasil ujian tidak valid.' };
    }
    const sb = getSupabase();
    if (!sb) {
      try {
        const list = this.getExamResults();
        const next = list.filter(r => String(r.id) !== String(resultId));
        localStorage.setItem(LPK_RESULTS_KEY, JSON.stringify(next));
        return { ok: true };
      } catch (e) {
        return { ok: false, error: (e && e.message) || 'Gagal menghapus data lokal.' };
      }
    }
    const targetId = /^\d+$/.test(String(resultId).trim()) ? Number(String(resultId).trim()) : resultId;
    const { data, error } = await sb
      .from('exam_results')
      .delete()
      .eq('id', targetId)
      .select('id');
    if (error) {
      return { ok: false, error: error.message || 'Gagal menghapus hasil ujian.' };
    }
    if (!data || !data.length) {
      return { ok: false, error: 'Baris tidak terhapus di Supabase (policy DELETE admin kemungkinan belum aktif). Jalankan supabase/migration_admin_delete.sql di SQL Editor Supabase.' };
    }
    return { ok: true };
  },
  async recordExamResult(entry) {
    const sb = getSupabase();
    const s = this.getSession();
    if (this.isAdmin()) {
      return {
        ok: true,
        skipped: true,
        savedTo: 'admin_skip',
        supabaseError: null,
        sheetSynced: false,
        sheetTab: null,
        sheetError: null,
        category: (entry && entry.category) || 'PM',
        mode: (entry && entry.mode) || 'Ujian',
        part: (entry && entry.part) || '-',
        correct: Number(entry && entry.correct) || 0,
        total: Number(entry && entry.total) || 0,
        scorePct: Number(entry && entry.scorePct) || 0,
        durationSec: Number(entry && entry.durationSec) || 0,
        violations: Number(entry && entry.violations) || 0,
        status: getScoreStatusLabel(entry && entry.scorePct),
        finishedAt: (entry && entry.finishedAt) || new Date().toISOString()
      };
    }
    const localId = 'res-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const rec = {
      id: localId,
      resultId: localId,
      isDemo: false,
      email: (entry && entry.email) || (s && s.email) || 'anon@demo.lpk',
      username: getUsernameFromEmail((entry && (entry.username || entry.email)) || (s && s.email)),
      name: (entry && entry.name) || (s && s.name) || 'Siswa',
      category: entry.category || 'PM',
      mode: entry.mode || 'Ujian',
      part: entry.part || '-',
      correct: Number(entry.correct) || 0,
      total: Number(entry.total) || 0,
      scorePct: Number(entry.scorePct) || 0,
      durationSec: Number(entry.durationSec) || 0,
      violations: Number(entry.violations) || 0,
      status: getScoreStatusLabel(entry.scorePct),
      finishedAt: entry.finishedAt || new Date().toISOString()
    };

    let savedTo = 'local';
    let supabaseError = null;

    if (sb) {
      let activeUserId = s && s.id ? s.id : null;
      let hasLiveAuth = false;
      try {
        if (sb.auth && sb.auth.getSession) {
          const { data: sessData } = await sb.auth.getSession();
          const liveUser = sessData && sessData.session && sessData.session.user;
          if (liveUser && liveUser.id) {
            activeUserId = liveUser.id;
            hasLiveAuth = true;
          }
        }
      } catch (e) {}

      if (!activeUserId || !hasLiveAuth) {
        supabaseError = 'Sesi login Supabase sudah habis. Silakan keluar lalu login ulang.';
      } else {
        const { data, error } = await sb
          .from('exam_results')
          .insert({
            user_id: activeUserId,
            category_id: rec.category.toLowerCase(),
            mode: rec.mode,
            part_label: rec.part,
            correct_count: rec.correct,
            total_count: rec.total,
            score_pct: rec.scorePct,
            duration_sec: rec.durationSec,
            violations: rec.violations
          })
          .select('id, finished_at')
          .single();

        if (error) {
          console.error('[LpkAuth] insert exam_results failed:', error);
          supabaseError = error.message || 'Gagal menyimpan ke Supabase.';
        } else {
          savedTo = 'supabase';
          if (data && data.id !== undefined) {
            rec.id = data.id;
            rec.resultId = 'sb-' + data.id;
          }
          if (data && data.finished_at) {
            rec.finishedAt = data.finished_at;
          }
        }
      }
    }

    if (savedTo === 'local') {
      const list = this.getExamResults();
      list.unshift(rec);
      try { localStorage.setItem(LPK_RESULTS_KEY, JSON.stringify(list)); } catch (e) {}
    }

    let sheetSynced = false;
    let sheetError = null;
    let sheetTab = null;

    if (this.isSheetsSyncEnabled()) {
      const sheetRes = await postToSheets({
        action: 'sync_result',
        record: rec
      });
      if (sheetRes.ok) {
        sheetSynced = true;
        sheetTab = sheetRes.tab || (rec.mode === 'Kotoba' ? 'Rekap Nilai' : 'Rekap Ujian PM');
      } else {
        sheetError = sheetRes.error || 'Gagal sinkron ke Google Sheets.';
      }
    }

    return {
      ...rec,
      ok: !supabaseError,
      savedTo,
      supabaseError,
      sheetSynced,
      sheetTab,
      sheetError
    };
  },
  async syncBatchToSheets(records) {
    if (!this.isSheetsSyncEnabled()) {
      return { ok: false, error: 'GSHEET_WEBHOOK_URL belum diisi di js/config.js.' };
    }
    const payloadRecords = (Array.isArray(records) ? records : []).map(r => ({
      resultId: r.resultId || (typeof r.id === 'number' || /^\d+$/.test(String(r.id)) ? 'sb-' + r.id : String(r.id || '')),
      email: r.email || '',
      username: getUsernameFromEmail(r.username || r.email),
      name: r.name || 'Siswa',
      category: r.category || 'PM',
      mode: r.mode || 'Ujian',
      part: r.part || '-',
      correct: Number(r.correct) || 0,
      total: Number(r.total) || 0,
      scorePct: Number(r.scorePct) || 0,
      durationSec: Number(r.durationSec) || 0,
      violations: Number(r.violations) || 0,
      status: getScoreStatusLabel(r.scorePct),
      finishedAt: r.finishedAt || new Date().toISOString()
    }));
    return postToSheets({ action: 'sync_batch', records: payloadRecords });
  },
  async syncUsersToSheets(users) {
    if (!this.isSheetsSyncEnabled()) {
      return { ok: false, error: 'GSHEET_WEBHOOK_URL belum diisi di js/config.js.' };
    }
    const payloadUsers = (Array.isArray(users) ? users : []).map(u => ({
      username: getUsernameFromEmail(u.username || u.email),
      email: u.email || '',
      name: u.name || '',
      role: u.role || 'student',
      status: u.status || 'Aktif'
    }));
    return postToSheets({ action: 'sync_users', users: payloadUsers });
  },
  _getStudyStorageKey(categoryId) {
    const s = this.getSession();
    const userKey = (s && (s.id || s.email)) ? String(s.id || s.email).toLowerCase() : 'anon';
    return `lpk_study_prog_v1:${userKey}:${String(categoryId || 'pm').toLowerCase()}`;
  },
  _readLocalStudyProgress(categoryId) {
    try {
      const raw = localStorage.getItem(this._getStudyStorageKey(categoryId));
      const parsed = raw ? JSON.parse(raw) : {};
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (e) {
      return {};
    }
  },
  _writeLocalStudyProgress(categoryId, map) {
    try {
      localStorage.setItem(this._getStudyStorageKey(categoryId), JSON.stringify(map || {}));
    } catch (e) {}
  },
  async fetchStudyProgress(categoryId) {
    const cat = String(categoryId || 'pm').toLowerCase();
    const merged = { ...this._readLocalStudyProgress(cat) };
    const sb = getSupabase();
    const s = this.getSession();
    if (!sb || !s || !s.id) return merged;
    try {
      const { data, error } = await sb
        .from('study_progress')
        .select('packet_id, answers, wrong_keys, last_index, total_count, updated_at')
        .eq('user_id', s.id)
        .eq('category_id', cat);
      if (error || !Array.isArray(data)) return merged;
      data.forEach(row => {
        const pid = String(row.packet_id);
        const local = merged[pid];
        const remoteTs = row.updated_at ? Date.parse(row.updated_at) : 0;
        const localTs = local && local.updatedAt ? Date.parse(local.updatedAt) : 0;
        if (!local || remoteTs >= localTs) {
          merged[pid] = {
            answers: (row.answers && typeof row.answers === 'object') ? row.answers : {},
            wrongKeys: Array.isArray(row.wrong_keys) ? row.wrong_keys : [],
            lastIndex: Number(row.last_index) || 0,
            totalCount: Number(row.total_count) || 0,
            updatedAt: row.updated_at || new Date().toISOString()
          };
        }
      });
      this._writeLocalStudyProgress(cat, merged);
    } catch (e) { /* tabel belum dimigrasi */ }
    return merged;
  },
  async saveStudyProgress(categoryId, packetId, payload = {}) {
    if (this.isAdmin()) {
      return { ok: true, skipped: true, savedTo: 'admin_skip' };
    }
    const cat = String(categoryId || 'pm').toLowerCase();
    const pid = String(packetId);
    const updatedAt = new Date().toISOString();
    const entry = {
      answers: (payload.answers && typeof payload.answers === 'object') ? payload.answers : {},
      wrongKeys: Array.isArray(payload.wrongKeys) ? payload.wrongKeys : [],
      lastIndex: Math.max(0, Number(payload.lastIndex) || 0),
      totalCount: Math.max(0, Number(payload.totalCount) || 0),
      updatedAt
    };
    const localMap = this._readLocalStudyProgress(cat);
    localMap[pid] = entry;
    this._writeLocalStudyProgress(cat, localMap);

    const sb = getSupabase();
    const s = this.getSession();
    if (!sb || !s || !s.id) {
      return { ok: true, savedTo: 'local', entry };
    }
    try {
      const { error } = await sb
        .from('study_progress')
        .upsert({
          user_id: s.id,
          category_id: cat,
          packet_id: pid,
          answers: entry.answers,
          wrong_keys: entry.wrongKeys,
          last_index: entry.lastIndex,
          total_count: entry.totalCount,
          updated_at: updatedAt
        }, { onConflict: 'user_id,category_id,packet_id' });
      if (error) return { ok: false, savedTo: 'local', error: error.message, entry };
      return { ok: true, savedTo: 'supabase', entry };
    } catch (e) {
      return { ok: false, savedTo: 'local', error: String(e && e.message ? e.message : e), entry };
    }
  },
  async deleteStudyProgress(categoryId, packetId) {
    if (this.isAdmin()) {
      return { ok: true, skipped: true, savedTo: 'admin_skip' };
    }
    const cat = String(categoryId || 'pm').toLowerCase();
    const pid = String(packetId);
    const localMap = this._readLocalStudyProgress(cat);
    delete localMap[pid];
    this._writeLocalStudyProgress(cat, localMap);

    const sb = getSupabase();
    const s = this.getSession();
    if (!sb || !s || !s.id) return { ok: true, savedTo: 'local' };
    try {
      const { error } = await sb
        .from('study_progress')
        .delete()
        .eq('user_id', s.id)
        .eq('category_id', cat)
        .eq('packet_id', pid);
      if (error) return { ok: false, savedTo: 'local', error: error.message };
      return { ok: true, savedTo: 'supabase' };
    } catch (e) {
      return { ok: false, savedTo: 'local', error: String(e && e.message ? e.message : e) };
    }
  },
  clearExamResults() {
    try { localStorage.setItem(LPK_RESULTS_KEY, '[]'); } catch (e) {}
  },
  restoreSeedResults() {
    try { localStorage.setItem(LPK_RESULTS_KEY, JSON.stringify(LPK_SEED_RESULTS)); } catch (e) {}
  }
};
window.LpkAuth = LpkAuth;


// --- LPK DNS Inline Toast & Confirm Modal (replaces native alert/confirm) ---
window.dnsToast = function (message, type = 'info', duration = 4200) {
  let c = document.getElementById('dns-toast-container');
  if (!c) {
    c = document.createElement('div');
    c.id = 'dns-toast-container';
    c.setAttribute('role', 'status');
    c.setAttribute('aria-live', 'polite');
    document.body.appendChild(c);
  }
  const el = document.createElement('div');
  el.className = 'dns-toast' + (type === 'error' ? ' error' : type === 'warn' ? ' warn' : '');
  el.style.whiteSpace = 'pre-line';
  el.textContent = String(message || '');
  c.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, duration);
};

window.dnsConfirm = function (message, opts = {}) {
  return new Promise((resolve) => {
    const title = opts.title || 'Konfirmasi';
    const confirmText = opts.confirmText || 'Ya, lanjutkan';
    const cancelText = opts.cancelText || 'Batal';
    const danger = opts.danger !== false;

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[10000] flex items-center justify-center p-4 modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    const card = document.createElement('div');
    card.className = 'w-full max-w-md bg-white border border-[#E5E5E5] rounded-2xl p-5 shadow-2xl';
    card.style.boxShadow = 'var(--shadow-modal, 0 24px 50px -12px rgba(0,0,0,0.25))';

    const h = document.createElement('h3');
    h.className = 'font-display text-lg font-bold text-[#111111] mb-2';
    h.textContent = title;

    const p = document.createElement('p');
    p.className = 'text-sm text-[#4A4A4A] leading-relaxed mb-5 whitespace-pre-line';
    p.textContent = String(message || '');

    const row = document.createElement('div');
    row.className = 'flex items-center justify-end gap-2';

    const btnCancel = document.createElement('button');
    btnCancel.type = 'button';
    btnCancel.className = 'btn-dns-secondary px-4 py-2 text-sm';
    btnCancel.textContent = cancelText;

    const btnOk = document.createElement('button');
    btnOk.type = 'button';
    btnOk.className = (danger ? 'btn-dns-danger' : 'btn-dns-primary') + ' px-4 py-2 text-sm';
    btnOk.textContent = confirmText;

    const close = (val) => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      resolve(val);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
    };
    btnCancel.onclick = () => close(false);
    btnOk.onclick = () => close(true);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(false); });
    document.addEventListener('keydown', onKey);

    row.appendChild(btnCancel);
    row.appendChild(btnOk);
    card.appendChild(h);
    card.appendChild(p);
    card.appendChild(row);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    btnOk.focus();
  });
};


// --- LPK DNS Global Light / Dark Mode Toggle ---
(function () {
  const KEY = 'dns_theme';
  const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>';

  function getTheme() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {}
    return 'light';
  }

  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(KEY, t); } catch (e) {}
    const btn = document.getElementById('dns-theme-toggle');
    if (btn) {
      const isDark = t === 'dark';
      btn.setAttribute('aria-label', isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
      btn.setAttribute('aria-pressed', String(isDark));
      btn.innerHTML = (isDark ? SUN_SVG : MOON_SVG) + '<span>' + (isDark ? 'Terang' : 'Gelap') + '</span>';
    }
  }

  window.dnsToggleTheme = function () {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  };

  function mountToggle() {
    if (document.getElementById('dns-theme-toggle')) return;
    const btn = document.createElement('button');
    btn.id = 'dns-theme-toggle';
    btn.type = 'button';
    btn.addEventListener('click', window.dnsToggleTheme);
    document.body.appendChild(btn);
    applyTheme(getTheme());
  }

  // Apply immediately before paint when possible
  document.documentElement.setAttribute('data-theme', getTheme());
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountToggle);
  } else {
    mountToggle();
  }
})();
