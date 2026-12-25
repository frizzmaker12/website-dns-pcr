// Helper autentikasi & penyimpanan hasil ujian Portal LPK (Versi Supabase + GitHub Pages).
// - Jika js/config.js diisi SUPABASE_URL & SUPABASE_ANON_KEY -> otomatis memakai Supabase Auth + PostgreSQL (aman + RLS).
// - Jika dikosongkan -> otomatis berjalan di mode demo lokal (localStorage).
const LPK_AUTH_KEY = 'lpk_portal_session_v1';
const LPK_RESULTS_KEY = 'lpk_exam_results_v1';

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

const LpkAuth = {
  isSupabaseEnabled() {
    return Boolean(getSupabase());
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
  requireAdmin(redirectTo = '../index.html') {
    if (!this.isLoggedIn()) {
      window.location.href = redirectTo + '?login=1';
      return false;
    }
    if (!this.isAdmin()) {
      alert('Halaman ini khusus Admin LPK.');
      window.location.href = redirectTo;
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
    if (!sb) return this.getStudents();
    const { data: profs, error } = await sb
      .from('profiles')
      .select('id, name, email, status, user_categories(category_id)')
      .eq('role', 'student')
      .order('name', { ascending: true });
    if (error || !profs) return [];
    return profs.map(p => ({
      id: p.id,
      name: p.name,
      email: p.email,
      status: p.status === 'active' ? 'Aktif' : 'Nonaktif',
      categories: (p.user_categories || []).map(c => c.category_id)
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
    const { data, error } = await sb
      .from('exam_results')
      .select('id, category_id, mode, part_label, correct_count, total_count, score_pct, duration_sec, violations, finished_at, profiles(name, email)')
      .order('finished_at', { ascending: false })
      .limit(500);
    if (error || !data) return [];
    return data.map(r => ({
      id: r.id,
      isDemo: false,
      name: (r.profiles && r.profiles.name) || 'Siswa',
      email: (r.profiles && r.profiles.email) || '',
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
  async recordExamResult(entry) {
    const sb = getSupabase();
    const s = this.getSession();
    const rec = {
      id: 'res-' + Date.now(),
      isDemo: false,
      email: (entry && entry.email) || (s && s.email) || 'anon@demo.lpk',
      name: (entry && entry.name) || (s && s.name) || 'Siswa',
      category: entry.category || 'PM',
      mode: entry.mode || 'Ujian',
      part: entry.part || '-',
      correct: Number(entry.correct) || 0,
      total: Number(entry.total) || 0,
      scorePct: Number(entry.scorePct) || 0,
      durationSec: Number(entry.durationSec) || 0,
      violations: Number(entry.violations) || 0,
      finishedAt: entry.finishedAt || new Date().toISOString()
    };

    if (sb && s && s.id) {
      await sb.from('exam_results').insert({
        user_id: s.id,
        category_id: rec.category.toLowerCase(),
        mode: rec.mode,
        part_label: rec.part,
        correct_count: rec.correct,
        total_count: rec.total,
        score_pct: rec.scorePct,
        duration_sec: rec.durationSec,
        violations: rec.violations
      });
      return rec;
    }

    const list = this.getExamResults();
    list.unshift(rec);
    try { localStorage.setItem(LPK_RESULTS_KEY, JSON.stringify(list)); } catch (e) {}
    return rec;
  },
  clearExamResults() {
    try { localStorage.setItem(LPK_RESULTS_KEY, '[]'); } catch (e) {}
  },
  restoreSeedResults() {
    try { localStorage.setItem(LPK_RESULTS_KEY, JSON.stringify(LPK_SEED_RESULTS)); } catch (e) {}
  }
};
