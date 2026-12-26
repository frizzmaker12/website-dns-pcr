// Floating Kalkulator untuk Mode Belajar & Mode Ujian Portal LPK.
// Aman dipakai di Mode Ujian karena berjalan penuh di dalam halaman (tidak membuka tab baru).
(function () {
  function safeEval(expr) {
    // Normalisasi simbol tampilan ke operator aritmatika
    let s = String(expr || '')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/\s+/g, '');
    if (!s) return null;
    // Ganti angka diikuti % (mis. 15% -> (15/100))
    s = s.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
    // Validasi karakter hanya angka, operator dasar, titik, dan kurung
    if (!/^[0-9+\-*/().]+$/.test(s)) return null;
    try {
      const fn = new Function('"use strict"; return (' + s + ');');
      const val = fn();
      if (typeof val !== 'number' || !Number.isFinite(val)) return null;
      // Rapikan presisi floating point (mis. 0.1 + 0.2 = 0.3)
      return Math.round(val * 1e10) / 1e10;
    } catch {
      return null;
    }
  }

  function formatNum(n) {
    if (n === null || n === undefined) return 'Error';
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, (m, offset, str) => {
      // Jangan beri pemisah ribuan di bagian desimal
      const dot = str.indexOf('.');
      return (dot !== -1 && offset > dot) ? m : m;
    });
  }

  window.initLpkCalculator = function initLpkCalculator(options = {}) {
    if (document.getElementById('lpk-calc-root')) return;
    const isDark = options.theme === 'dark';
    const isInline = Boolean(options.inline);
    const mountEl = isInline && options.mount
      ? (typeof options.mount === 'string' ? document.querySelector(options.mount) : options.mount)
      : null;

    const root = document.createElement('div');
    root.id = 'lpk-calc-root';
    root.className = (isInline && mountEl)
      ? 'w-full max-w-sm mx-auto select-none'
      : 'fixed bottom-4 right-4 z-40 select-none';
    root.style.fontFamily = "'Inter', system-ui, sans-serif";

    const panelBg = isDark
      ? 'bg-slate-900 border-slate-700 text-slate-100'
      : 'bg-white border-slate-200 text-slate-900';
    const screenBg = isDark
      ? 'bg-slate-950 border-slate-700 text-white'
      : 'bg-slate-50 border-slate-200 text-slate-900';
    const numBtn = isDark
      ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
      : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200';
    const opBtn = isDark
      ? 'bg-indigo-600/90 hover:bg-indigo-500 text-white border-indigo-500'
      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200';
    const fnBtn = isDark
      ? 'bg-slate-700 hover:bg-slate-600 text-slate-100 border-slate-600'
      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200';
    const fabBg = isDark
      ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400/50'
      : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500';

    const useInline = Boolean(isInline && mountEl);
    const btnPad = useInline ? 'py-2' : 'py-2.5';
    const panelCls = useInline
      ? `hidden mt-2 w-full rounded-2xl border shadow-sm overflow-hidden ${panelBg}`
      : `hidden mb-2 w-72 rounded-2xl border shadow-2xl overflow-hidden ${panelBg}`;
    const headerCls = `flex items-center justify-between px-3.5 py-2 border-b ${isDark ? 'border-slate-700 bg-slate-800/80' : 'border-slate-200 bg-slate-50'} ${useInline ? '' : 'cursor-move'}`;
    const closeBtnHtml = `<button type="button" id="lpk-calc-close"
            class="w-6 h-6 rounded-md text-sm font-bold flex items-center justify-center ${isDark ? 'text-slate-400 hover:bg-slate-700 hover:text-white' : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700'}"
            title="Tutup (Esc)">×</button>`;
    const inlineToggleHtml = useInline
      ? `<div class="flex justify-start">
        <button type="button" id="lpk-calc-toggle"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${isDark ? 'bg-slate-800 hover:bg-slate-700 text-indigo-300 border-slate-600' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'}">
          <span>🧮</span><span id="lpk-calc-toggle-label">Buka Kalkulator</span>
        </button>
      </div>`
      : '';
    const fabHtml = useInline
      ? ''
      : `<!-- Tombol Mengambang -->
      <div class="flex justify-end">
        <button type="button" id="lpk-calc-toggle"
          class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border shadow-lg text-xs sm:text-sm font-bold transition ${fabBg}">
          <span>🧮</span><span>Kalkulator</span>
        </button>
      </div>`;

    root.innerHTML = `
      ${inlineToggleHtml}
      <!-- Panel Kalkulator -->
      <div id="lpk-calc-panel" class="${panelCls}">
        <div id="lpk-calc-drag" class="${headerCls}">
          <div class="flex items-center gap-1.5 text-xs font-bold">
            <span>🧮</span><span>Kalkulator</span>
          </div>
          ${closeBtnHtml}
        </div>

        <div class="p-2.5 sm:p-3 space-y-2">
          <div class="rounded-xl border px-3 py-1.5 text-right ${screenBg}">
            <div id="lpk-calc-hist" class="text-[11px] h-4 truncate text-slate-400"></div>
            <div id="lpk-calc-expr" class="text-lg sm:text-xl font-bold tracking-tight overflow-x-auto whitespace-nowrap min-h-[1.6rem]">0</div>
          </div>

          <div class="grid grid-cols-4 gap-1.5 text-sm font-semibold">
            <button type="button" data-k="AC" class="${btnPad} rounded-xl border ${isDark ? 'bg-rose-900/60 hover:bg-rose-800 text-rose-200 border-rose-700/60' : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'}">AC</button>
            <button type="button" data-k="BACK" class="${btnPad} rounded-xl border ${fnBtn}">⌫</button>
            <button type="button" data-k="%" class="${btnPad} rounded-xl border ${fnBtn}">%</button>
            <button type="button" data-k="÷" class="${btnPad} rounded-xl border ${opBtn}">÷</button>

            <button type="button" data-k="7" class="${btnPad} rounded-xl border ${numBtn}">7</button>
            <button type="button" data-k="8" class="${btnPad} rounded-xl border ${numBtn}">8</button>
            <button type="button" data-k="9" class="${btnPad} rounded-xl border ${numBtn}">9</button>
            <button type="button" data-k="×" class="${btnPad} rounded-xl border ${opBtn}">×</button>

            <button type="button" data-k="4" class="${btnPad} rounded-xl border ${numBtn}">4</button>
            <button type="button" data-k="5" class="${btnPad} rounded-xl border ${numBtn}">5</button>
            <button type="button" data-k="6" class="${btnPad} rounded-xl border ${numBtn}">6</button>
            <button type="button" data-k="−" class="${btnPad} rounded-xl border ${opBtn}">−</button>

            <button type="button" data-k="1" class="${btnPad} rounded-xl border ${numBtn}">1</button>
            <button type="button" data-k="2" class="${btnPad} rounded-xl border ${numBtn}">2</button>
            <button type="button" data-k="3" class="${btnPad} rounded-xl border ${numBtn}">3</button>
            <button type="button" data-k="+" class="${btnPad} rounded-xl border ${opBtn}">+</button>

            <button type="button" data-k="(" class="${btnPad} rounded-xl border ${fnBtn}">(</button>
            <button type="button" data-k="0" class="${btnPad} rounded-xl border ${numBtn}">0</button>
            <button type="button" data-k="." class="${btnPad} rounded-xl border ${numBtn}">.</button>
            <button type="button" data-k=")" class="${btnPad} rounded-xl border ${fnBtn}">)</button>
          </div>

          <button type="button" data-k="="
            class="w-full ${btnPad} rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold shadow-sm transition">
            = Hitung
          </button>
        </div>
      </div>

      ${fabHtml}
    `;

    (mountEl || document.body).appendChild(root);

    const panel = document.getElementById('lpk-calc-panel');
    const toggleBtn = document.getElementById('lpk-calc-toggle');
    const closeBtn = document.getElementById('lpk-calc-close');
    const exprEl = document.getElementById('lpk-calc-expr');
    const histEl = document.getElementById('lpk-calc-hist');
    const dragBar = document.getElementById('lpk-calc-drag');

    let expr = '';
    let justEvaluated = false;

    const render = () => {
      exprEl.textContent = expr || '0';
      exprEl.scrollLeft = exprEl.scrollWidth;
    };

    const handleKey = (k) => {
      if (k === 'AC') {
        expr = '';
        histEl.textContent = '';
        justEvaluated = false;
      } else if (k === 'BACK') {
        expr = expr.slice(0, -1);
        justEvaluated = false;
      } else if (k === '=') {
        if (!expr) return;
        const val = safeEval(expr);
        if (val === null) {
          histEl.textContent = expr + ' = Error';
        } else {
          histEl.textContent = expr + ' =';
          expr = String(val);
          justEvaluated = true;
        }
      } else {
        const isDigit = /^[0-9.]$/.test(k);
        if (justEvaluated && isDigit) {
          expr = '';
        }
        justEvaluated = false;
        expr += k;
      }
      render();
    };

    const toggleLabel = document.getElementById('lpk-calc-toggle-label');
    const toggle = (forceOpen) => {
      const willOpen = typeof forceOpen === 'boolean'
        ? forceOpen
        : panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !willOpen);
      if (toggleLabel) toggleLabel.textContent = willOpen ? 'Tutup Kalkulator' : 'Buka Kalkulator';
      if (willOpen) render();
    };

    if (toggleBtn) {
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggle();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggle(false);
      });
    }

    panel.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.target.closest('[data-k]');
      if (btn) handleKey(btn.getAttribute('data-k'));
    });

    // Dukungan keyboard saat kalkulator terbuka
    document.addEventListener('keydown', (e) => {
      if (panel.classList.contains('hidden') || root.offsetParent === null) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key;
      if (key === 'Escape') { toggle(false); return; }
      if (key === 'Enter' || key === '=') { e.preventDefault(); handleKey('='); return; }
      if (key === 'Backspace') { e.preventDefault(); handleKey('BACK'); return; }
      if (key === 'c' || key === 'C') { handleKey('AC'); return; }
      if (/^[0-9.()%]/.test(key) && key.length === 1) { handleKey(key); return; }
      if (key === '+') { handleKey('+'); return; }
      if (key === '-') { handleKey('−'); return; }
      if (key === '*') { handleKey('×'); return; }
      if (key === '/') { e.preventDefault(); handleKey('÷'); return; }
    });

    if (isInline && mountEl) {
      render();
      return;
    }

    // Fitur geser (drag) lewat bar judul kalkulator
    let dragging = false, startX = 0, startY = 0, origRight = 16, origBottom = 16;
    dragBar.addEventListener('mousedown', (e) => {
      if (e.target.closest('#lpk-calc-close')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origRight = parseFloat(root.style.right) || 16;
      origBottom = parseFloat(root.style.bottom) || 16;
      e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const nextRight = Math.max(8, Math.min(window.innerWidth - 100, origRight - dx));
      const nextBottom = Math.max(8, Math.min(window.innerHeight - 80, origBottom - dy));
      root.style.right = nextRight + 'px';
      root.style.bottom = nextBottom + 'px';
    });
    document.addEventListener('mouseup', () => { dragging = false; });
  };
})();
