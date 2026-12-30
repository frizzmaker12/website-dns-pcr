// Konfigurasi terpusat kategori ujian & menu dropdown header Portal LPK.
// Untuk menambah kategori baru:
// 1. Duplikasi folder kategori/_template-kategori/ menjadi nama folder baru (mis. kaigo/).
// 2. Ubah status kategori di bawah menjadi status: 'active'.
const _LPK_JFT_MIN = (window.LPK_CONFIG && Number(window.LPK_CONFIG.JFT_KANJI_EXAM_MINUTES)) || 30;
const _LPK_JFT_CNT = (window.LPK_CONFIG && Number(window.LPK_CONFIG.JFT_KANJI_COUNT)) || 609;
const _escHtml = (v) => String(v === null || v === undefined ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LPK_CATEGORIES = [
  {
    id: 'pm',
    name: 'Pengolahan Makanan (PM)',
    jp: '飲食料品製造業',
    badge: 'AKTIF',
    status: 'active',
    summary: '16 Paket • 639 Soal • 282 Kotoba',
    folder: 'kategori/pm',
    links: [
      { label: 'Ringkasan Kategori PM', path: 'kategori/pm/index.html', tag: '' },
      { label: 'Mode Belajar', path: 'kategori/pm/belajar.html', tag: 'Penjelasan', shortLabel: 'Belajar' },
      { label: 'Mode Ujian', path: 'kategori/pm/ujian.html', tag: '60 Menit', shortLabel: 'Ujian' },
      { label: 'Latihan Kotoba', path: 'kategori/pm/kotoba.html', tag: '282 Kata', shortLabel: 'Kotoba' }
    ]
  },
  {
    id: 'jft',
    name: 'JFT-Basic',
    jp: '国際交流基金日本語基礎テスト',
    badge: 'AKTIF',
    status: 'active',
    summary: `${_LPK_JFT_CNT} Kanji • Arti`,
    folder: 'kategori/jft',
    links: [
      { label: 'Ringkasan JFT', path: 'kategori/jft/index.html', tag: '' },
      { label: 'Kanji JFT — Belajar', path: 'kategori/jft/kanji/belajar.html', tag: `${_LPK_JFT_CNT} Kanji`, shortLabel: 'Belajar' },
      { label: 'Kanji JFT — Ujian', path: 'kategori/jft/kanji/ujian.html', tag: `${_LPK_JFT_MIN} Menit`, shortLabel: 'Ujian' },
      { label: 'Tabel Kanji & Arti', path: 'kategori/jft/kanji/belajar.html#daftar', tag: 'Cari', shortLabel: 'Tabel' }
    ]
  },
  {
    id: 'choukai',
    name: 'Choukai (聴解)',
    jp: '日本語聴解 N5',
    badge: 'AKTIF',
    status: 'active',
    summary: '59 Video • 2 Paket Siap (51 Soal)',
    folder: 'kategori/choukai',
    links: [
      { label: 'Ringkasan Choukai', path: 'kategori/choukai/index.html', tag: '' },
      { label: 'Mode Belajar', path: 'kategori/choukai/belajar.html', tag: 'Audio + Skrip', shortLabel: 'Belajar' },
      { label: 'Mode Ujian', path: 'kategori/choukai/ujian.html', tag: '30 Menit', shortLabel: 'Ujian' }
    ]
  },
  { id: 'pertanian', name: 'Pertanian', jp: '農業', badge: 'SEGERA', status: 'coming_soon', summary: 'Program Magang & TG DNS Indramayu', folder: 'kategori/pertanian', links: [] },
  { id: 'peternakan', name: 'Peternakan', jp: '畜産業', badge: 'SEGERA', status: 'coming_soon', summary: 'Program Magang & TG DNS Indramayu', folder: 'kategori/peternakan', links: [] },
  {
    id: 'konstruksi',
    name: 'Konstruksi',
    jp: '建設業（建築）',
    badge: 'AKTIF',
    status: 'active',
    summary: '35 Paket • 850 Soal • 523 Kata',
    folder: 'kategori/konstruksi',
    links: [
      { label: 'Ringkasan Konstruksi', path: 'kategori/konstruksi/index.html', tag: '' },
      { label: 'Mode Belajar', path: 'kategori/konstruksi/belajar.html', tag: '850 Soal', shortLabel: 'Belajar' },
      { label: 'Mode Ujian (Full JP)', path: 'kategori/konstruksi/ujian.html', tag: '60 Menit', shortLabel: 'Ujian' },
      { label: 'Kosakata Konstruksi', path: 'kategori/konstruksi/kosakata.html', tag: '523 Kata', shortLabel: 'Kosakata' }
    ]
  },
  { id: 'perhotelan', name: 'Perhotelan', jp: '宿泊業', badge: 'SEGERA', status: 'coming_soon', summary: 'Program Magang & TG DNS Indramayu', folder: 'kategori/perhotelan', links: [] },
  { id: 'kaigo', name: 'Kaigo / Perawat', jp: '介護', badge: 'SEGERA', status: 'coming_soon', summary: 'Program Magang & TG DNS Indramayu', folder: 'kategori/kaigo', links: [] }
];

function _bindDropdown(host, btn, menu, chev) {
  const close = () => {
    menu.classList.add('hidden');
    btn.setAttribute('aria-expanded', 'false');
    if (chev) chev.classList.remove('rotate-180');
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = menu.classList.contains('hidden');
    document.querySelectorAll('[data-lpk-menu]').forEach(el => {
      if (el !== menu) el.classList.add('hidden');
    });
    document.querySelectorAll('[data-lpk-btn]').forEach(el => {
      if (el !== btn) el.setAttribute('aria-expanded', 'false');
    });
    document.querySelectorAll('[data-lpk-chev]').forEach(el => {
      if (el !== chev) el.classList.remove('rotate-180');
    });
    if (isHidden) {
      menu.classList.remove('hidden');
      btn.setAttribute('aria-expanded', 'true');
      if (chev) chev.classList.add('rotate-180');
    } else {
      close();
    }
  });
  document.addEventListener('click', (e) => {
    if (!host.contains(e.target)) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}

function renderCategoryDropdown(containerId, { basePath = './', activeId = '' } = {}) {
  const host = document.getElementById(containerId);
  if (!host) return;

  const activeCats = LPK_CATEGORIES.filter(c => c.status === 'active');
  const soonCats = LPK_CATEGORIES.filter(c => c.status !== 'active');
  const currentCat = LPK_CATEGORIES.find(c => c.id === activeId);
  const labelText = currentCat ? currentCat.id.toUpperCase() : 'Kategori';

  host.innerHTML = `
    <div class="relative">
      <button type="button" data-lpk-btn aria-expanded="false"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-indigo-400 transition">
        <svg class="w-3.5 h-3.5 text-indigo-600" viewBox="0 0 20 20" fill="currentColor">
          <path d="M2 4.75A.75.75 0 012.75 4h5.5a.75.75 0 01.75.75v5.5a.75.75 0 01-.75.75h-5.5a.75.75 0 01-.75-.75v-5.5zM11 4.75a.75.75 0 01.75-.75h5.5a.75.75 0 01.75.75v5.5a.75.75 0 01-.75.75h-5.5a.75.75 0 01-.75-.75v-5.5zM2 13.75a.75.75 0 01.75-.75h5.5a.75.75 0 01.75.75v2.5a.75.75 0 01-.75.75h-5.5a.75.75 0 01-.75-.75v-2.5zM11 13.75a.75.75 0 01.75-.75h5.5a.75.75 0 01.75.75v2.5a.75.75 0 01-.75.75h-5.5a.75.75 0 01-.75-.75v-2.5z" />
        </svg>
        <span>${labelText}</span>
        <svg class="w-3.5 h-3.5 text-slate-400 transition-transform" data-lpk-chev viewBox="0 0 20 20" fill="currentColor">
          <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" />
        </svg>
      </button>

      <div data-lpk-menu
        class="hidden absolute right-0 mt-2 w-72 sm:w-80 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl p-2 z-50">
        <div class="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Kategori Aktif
        </div>
        <div class="space-y-1.5">
          ${activeCats.map(cat => {
            const isCurrent = cat.id === activeId;
            const allowed = (typeof LpkAuth === 'undefined' || !LpkAuth.hasCategory) ? true : LpkAuth.hasCategory(cat.id);
            if (!allowed) {
              return `
                <div class="rounded-xl border border-slate-200 bg-slate-100/80 p-2.5 opacity-60 cursor-not-allowed">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="text-xs font-bold text-slate-700">${_escHtml(cat.name)}</div>
                      <div class="text-[11px] text-slate-500">${_escHtml(cat.jp)} • Belum dibuka untuk akun ini</div>
                    </div>
                    <span class="shrink-0 px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[9px] font-bold">TERKUNCI</span>
                  </div>
                </div>
              `;
            }
            return `
              <div class="rounded-xl border ${isCurrent ? 'border-indigo-300 bg-indigo-50/50' : 'border-slate-200/80 bg-slate-50/60'} p-2.5">
                <a href="${basePath}${cat.folder}/index.html" class="flex items-start justify-between gap-2 group">
                  <div>
                    <div class="text-xs font-bold text-slate-900 group-hover:text-indigo-700">${_escHtml(cat.name)}</div>
                    <div class="text-[11px] text-slate-500">${_escHtml(cat.jp)} • ${_escHtml(cat.summary)}</div>
                  </div>
                  <span class="shrink-0 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-bold">AKTIF</span>
                </a>
                ${cat.links.length > 1 ? `
                  <div class="mt-2 pt-2 border-t border-slate-200/80 space-y-0.5">
                    ${cat.links.slice(1).map(l => `
                      <a href="${basePath}${l.path}" class="px-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-700 hover:bg-white hover:text-indigo-700 flex items-center justify-between gap-2 transition">
                        <span>${_escHtml(l.label)}</span>
                        <span class="text-[10px] text-slate-400 font-semibold">${_escHtml(l.tag)} →</span>
                      </a>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>

        ${soonCats.length ? `
          <div class="mt-2 pt-2 border-t border-slate-100">
            <div class="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Segera Hadir
            </div>
            <div class="space-y-0.5">
              ${soonCats.map(cat => `
                <div class="px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 opacity-60 cursor-not-allowed">
                  <div class="min-w-0">
                    <div class="text-[11px] font-semibold text-slate-700 truncate">${_escHtml(cat.name)}</div>
                    <div class="text-[10px] text-slate-400">${_escHtml(cat.jp)}</div>
                  </div>
                  <span class="shrink-0 px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[9px] font-bold">SEGERA</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="mt-2 pt-2 border-t border-slate-100 px-2.5 pb-1">
          <a href="${basePath}index.html" class="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center justify-between">
            <span>Semua Kategori di Dashboard</span>
            <span>→</span>
          </a>
        </div>
      </div>
    </div>
  `;

  _bindDropdown(host, host.querySelector('[data-lpk-btn]'), host.querySelector('[data-lpk-menu]'), host.querySelector('[data-lpk-chev]'));
}

function renderUserMenu(containerId, { basePath = './', session = null } = {}) {
  const host = document.getElementById(containerId);
  if (!host || !session) return;

  const initials = (session.name || 'S')
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'S';
  const accessList = session.role === 'admin'
    ? 'SEMUA'
    : (Array.isArray(session.categories) && session.categories.length
        ? session.categories.map(c => String(c || '').toUpperCase()).join(', ')
        : 'Belum ada');

  host.innerHTML = `
    <div class="relative">
      <button type="button" data-lpk-btn aria-expanded="false"
        class="inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-slate-300 bg-white hover:bg-slate-50 hover:border-indigo-400 transition">
        <span class="w-7 h-7 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center">${_escHtml(initials)}</span>
        <span class="hidden sm:inline text-xs font-semibold text-slate-700 max-w-[120px] truncate">${_escHtml(session.name || 'Siswa')}</span>
        <svg class="w-3.5 h-3.5 text-slate-400 transition-transform" data-lpk-chev viewBox="0 0 20 20" fill="currentColor">
          <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" />
        </svg>
      </button>

      <div data-lpk-menu
        class="hidden absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden z-50">
        <div class="p-3.5 bg-slate-50 border-b border-slate-200">
          <div class="text-xs font-bold text-slate-900 truncate">${_escHtml(session.name || 'Siswa')}</div>
          <div class="text-[11px] text-slate-500 truncate">${_escHtml(session.email || '')}</div>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <span class="px-2 py-0.5 rounded-full ${session.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'} text-[10px] font-bold">● ${session.role === 'admin' ? 'Admin' : 'Aktif'}</span>
            <span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold">Akses: ${_escHtml(accessList)}</span>
          </div>
        </div>

        <div class="p-1.5 space-y-0.5 text-xs">
          <a href="${basePath}index.html" class="flex items-center gap-2 px-3 py-2 rounded-lg font-medium text-slate-700 hover:bg-slate-100">
            <span></span><span>Dashboard Kategori</span>
          </a>
          ${session.role === 'admin' ? `
            <a href="${basePath}admin/index.html" class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg font-semibold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100">
              <span class="flex items-center gap-2"><span></span><span>Panel Admin &amp; Nilai</span></span>
              <span>→</span>
            </a>
          ` : `
            <a href="${basePath}index.html#riwayat" class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg font-medium text-slate-700 hover:bg-slate-100">
              <span class="flex items-center gap-2"><svg class="w-4 h-4 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg><span>Riwayat &amp; Nilai</span></span>
              <span class="text-slate-400">→</span>
            </a>
          `}
          <a href="${basePath}index.html#kontak" class="flex items-center gap-2 px-3 py-2 rounded-lg font-medium text-slate-700 hover:bg-slate-100">
            <span></span><span>Bantuan &amp; Kontak LPK</span>
          </a>
        </div>

        <div class="p-1.5 border-t border-slate-200">
          <button type="button" data-lpk-logout class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition">
            <span></span><span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  `;

  _bindDropdown(host, host.querySelector('[data-lpk-btn]'), host.querySelector('[data-lpk-menu]'), host.querySelector('[data-lpk-chev]'));
  host.querySelector('[data-lpk-logout]').addEventListener('click', () => {
    LpkAuth.logout(basePath + 'index.html');
  });
}

function renderCategoryGrid(containerId, { basePath = './' } = {}) {
  const host = document.getElementById(containerId);
  if (!host) return;

  const activeCats = LPK_CATEGORIES.filter(c => c.status === 'active');
  const soonCats = LPK_CATEGORIES.filter(c => c.status !== 'active');

  const renderActiveCard = (cat) => {
    const allowed = (typeof LpkAuth === 'undefined' || !LpkAuth.hasCategory) ? true : LpkAuth.hasCategory(cat.id);
    if (!allowed) {
      return `
        <div class="bg-slate-50 rounded-2xl border-2 border-slate-200 p-6 opacity-70 flex flex-col justify-between gap-4">
          <div>
            <span class="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[11px] font-bold">TERKUNCI</span>
            <h2 class="text-lg font-extrabold text-slate-700 mt-2">${_escHtml(cat.name)}</h2>
            <p class="text-xs text-slate-500 mt-1">${_escHtml(cat.jp)} • ${_escHtml(cat.summary)}</p>
          </div>
          <div class="text-xs font-semibold text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-center">
            Belum dibuka untuk akun ini. Hubungi Admin LPK.
          </div>
        </div>
      `;
    }
    const subLinks = cat.links.slice(1, 4).map((l, idx) => {
      const cls = idx === 0
        ? 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
        : idx === 1
          ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
          : 'bg-teal-50 text-teal-700 hover:bg-teal-100';
      const shortLbl = l.shortLabel || l.label.replace(/^Mode\s+/i, '').replace(/\s*\(.*\)$/, '').replace(/^Latihan\s+/i, '');
      return `<a href="${basePath}${l.path}" class="text-center py-1.5 rounded-lg px-1.5 whitespace-nowrap ${cls}">${_escHtml(shortLbl)}</a>`;
    }).join('');
    const roomTitle = cat.id === 'konstruksi' ? 'Konstruksi' : cat.id.toUpperCase();
    return `
      <div class="bg-white rounded-2xl border-2 border-indigo-200 p-6 shadow-sm hover:border-indigo-500 hover:shadow-md transition flex flex-col justify-between gap-4">
        <div>
          <span class="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">${_escHtml(cat.badge)}</span>
          <h2 class="text-lg font-extrabold text-slate-900 mt-2">${_escHtml(cat.name)}</h2>
          <p class="text-xs text-slate-500 mt-1">${_escHtml(cat.jp)} • ${_escHtml(cat.summary)}</p>
        </div>
        <div class="space-y-2">
          <a href="${basePath}${cat.folder}/index.html" class="block w-full text-center py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition">Buka Ruang ${_escHtml(roomTitle)}</a>
          <div class="grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
            ${subLinks}
          </div>
        </div>
      </div>
    `;
  };

  const renderSoonCard = (cat) => `
    <div class="bg-slate-50 rounded-2xl border-2 border-dashed border-slate-300 p-5 flex flex-col justify-between gap-3">
      <div>
        <span class="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">${cat.badge}</span>
        <h2 class="text-base font-bold text-slate-700 mt-2">${cat.name}</h2>
        <p class="text-xs text-slate-500 mt-0.5">${cat.jp}</p>
      </div>
      <div class="text-[11px] font-semibold text-slate-400">Segera hadir</div>
    </div>
  `;

  host.className = 'space-y-6';
  host.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      ${activeCats.map(renderActiveCard).join('')}
    </div>
    ${soonCats.length ? `
      <div class="space-y-2.5">
        <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Program Segera Hadir</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          ${soonCats.map(renderSoonCard).join('')}
        </div>
      </div>
    ` : ''}
  `;
}
