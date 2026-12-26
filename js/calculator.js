// Kalkulator Portal LPK (mendukung pecahan biasa, pecahan campuran, desimal, dan persen).
// Aman dipakai di Mode Ujian karena berjalan penuh di dalam halaman (tanpa membuka tab baru).
(function () {
  // === Engine Aritmatika Rasional Eksak (BigInt) ===
  function absBig(a) { return a < 0n ? -a : a; }
  function gcdBig(a, b) {
    a = absBig(a); b = absBig(b);
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a === 0n ? 1n : a;
  }
  function makeFrac(n, d = 1n) {
    if (d === 0n) throw new Error('Division by zero');
    if (d < 0n) { n = -n; d = -d; }
    if (n === 0n) return { n: 0n, d: 1n };
    const g = gcdBig(n, d);
    return { n: n / g, d: d / g };
  }
  function addF(a, b) { return makeFrac(a.n * b.d + b.n * a.d, a.d * b.d); }
  function subF(a, b) { return makeFrac(a.n * b.d - b.n * a.d, a.d * b.d); }
  function mulF(a, b) { return makeFrac(a.n * b.n, a.d * b.d); }
  function divF(a, b) {
    if (b.n === 0n) throw new Error('Division by zero');
    return makeFrac(a.n * b.d, a.d * b.n);
  }
  function decimalToFrac(str) {
    const clean = str.trim();
    if (!clean.includes('.')) return makeFrac(BigInt(clean), 1n);
    const [intPart, decPart] = clean.split('.');
    const d = 10n ** BigInt(decPart.length);
    const n = BigInt((intPart || '0') + decPart);
    return makeFrac(n, d);
  }

  // Tokenizer mendukung: angka/desimal, + - * / (operator), ⁄ (pecahan literal prioritas tinggi), % (persen), ( )
  function evalExact(expr) {
    const s = String(expr || '')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/\s+/g, '');
    if (!s) return null;

    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        let num = '';
        let dots = 0;
        while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
          if (s[i] === '.') dots++;
          if (dots > 1) return null;
          num += s[i++];
        }
        if (num === '.' || num === '') return null;
        tokens.push({ t: 'NUM', v: num });
      } else if ('+-*/()⁄%'.includes(ch)) {
        tokens.push({ t: ch, v: ch });
        i++;
      } else {
        return null;
      }
    }

    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++] || null;

    // expr := term (('+' | '-') term)*
    function parseExpr() {
      let left = parseTerm();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = consume().t;
        const right = parseTerm();
        left = op === '+' ? addF(left, right) : subF(left, right);
      }
      return left;
    }

    // term := unary (('*' | '/') unary)*
    function parseTerm() {
      let left = parseUnary();
      while (peek() && (peek().t === '*' || peek().t === '/')) {
        const op = consume().t;
        const right = parseUnary();
        left = op === '*' ? mulF(left, right) : divF(left, right);
      }
      return left;
    }

    // unary := ('+' | '-') unary | frac
    function parseUnary() {
      if (peek() && peek().t === '+') { consume(); return parseUnary(); }
      if (peek() && peek().t === '-') {
        consume();
        const v = parseUnary();
        return makeFrac(-v.n, v.d);
      }
      return parseFrac();
    }

    // frac := primary ('⁄' primary)*   (pecahan literal, mis. 1⁄2 ÷ 1⁄4 = 2)
    function parseFrac() {
      let left = parsePrimary();
      while (peek() && peek().t === '⁄') {
        consume();
        const right = parsePrimary();
        left = divF(left, right);
      }
      return left;
    }

    // primary := (NUM | '(' expr ')') '%'*
    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end');
      let val;
      if (tok.t === 'NUM') {
        consume();
        val = decimalToFrac(tok.v);
      } else if (tok.t === '(') {
        consume();
        val = parseExpr();
        if (!peek() || peek().t !== ')') throw new Error('Missing )');
        consume();
      } else {
        throw new Error('Unexpected token');
      }
      while (peek() && peek().t === '%') {
        consume();
        val = divF(val, makeFrac(100n, 1n));
      }
      return val;
    }

    try {
      const res = parseExpr();
      if (pos !== tokens.length) return null;
      return res;
    } catch {
      return null;
    }
  }

  function fracToDecimalStr(f) {
    if (f.d === 1n) return f.n.toString();
    const num = Number(f.n) / Number(f.d);
    if (!Number.isFinite(num)) return 'Error';
    const rounded = Math.round(num * 1e10) / 1e10;
    return String(rounded);
  }

  function fracToSimpleStr(f) {
    if (f.d === 1n) return f.n.toString();
    return `${f.n.toString()}/${f.d.toString()}`;
  }

  function fracToMixedStr(f) {
    if (f.d === 1n) return f.n.toString();
    const neg = f.n < 0n ? '-' : '';
    const an = absBig(f.n);
    const whole = an / f.d;
    const rem = an % f.d;
    if (whole === 0n) return `${neg}${rem.toString()}/${f.d.toString()}`;
    return `${neg}${whole.toString()} ${rem.toString()}/${f.d.toString()}`;
  }

  function formatDisplay(f, mode) {
    if (!f) return 'Error';
    if (mode === 'dec') return fracToDecimalStr(f);
    if (mode === 'mixed') return fracToMixedStr(f);
    return fracToSimpleStr(f);
  }

  function altSummary(f, mode) {
    if (!f || f.d === 1n) return '';
    const parts = [];
    if (mode !== 'frac') parts.push(fracToSimpleStr(f));
    if (mode !== 'mixed' && absBig(f.n) > f.d) parts.push(fracToMixedStr(f));
    if (mode !== 'dec') parts.push(fracToDecimalStr(f));
    return parts.join('  •  ');
  }

  window.initLpkCalculator = function initLpkCalculator(options = {}) {
    if (document.getElementById('lpk-calc-root')) return;
    const isDark = options.theme === 'dark';
    const isInline = Boolean(options.inline);
    const alwaysOpen = Boolean(options.alwaysOpen);
    const mountEl = isInline && options.mount
      ? (typeof options.mount === 'string' ? document.querySelector(options.mount) : options.mount)
      : null;

    const useInline = Boolean(isInline && mountEl);
    const startOpen = useInline && alwaysOpen;

    const root = document.createElement('div');
    root.id = 'lpk-calc-root';
    root.className = useInline
      ? (alwaysOpen ? 'w-full max-w-md mx-auto select-none' : 'w-full max-w-sm mx-auto select-none')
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
    const fracBtn = isDark
      ? 'bg-amber-600/90 hover:bg-amber-500 text-white border-amber-500'
      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300';
    const fabBg = isDark
      ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400/50'
      : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500';

    const btnPad = useInline ? 'py-2' : 'py-2.5';
    const panelCls = useInline
      ? `${startOpen ? '' : 'hidden '}mt-2 w-full rounded-2xl border shadow-sm overflow-hidden ${panelBg}`
      : `hidden mb-2 w-72 rounded-2xl border shadow-2xl overflow-hidden ${panelBg}`;
    const headerCls = `flex items-center justify-between px-3.5 py-2 border-b ${isDark ? 'border-slate-700 bg-slate-800/80' : 'border-slate-200 bg-slate-50'} ${useInline ? '' : 'cursor-move'}`;
    const closeBtnHtml = alwaysOpen
      ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isDark ? 'bg-slate-700 text-slate-300' : 'bg-amber-100 text-amber-800'}">Pecahan • Desimal</span>`
      : `<button type="button" id="lpk-calc-close"
            class="w-6 h-6 rounded-md text-sm font-bold flex items-center justify-center ${isDark ? 'text-slate-400 hover:bg-slate-700 hover:text-white' : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700'}"
            title="Tutup (Esc)">×</button>`;
    const inlineToggleHtml = (useInline && !alwaysOpen)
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
      <div id="lpk-calc-panel" class="${panelCls}">
        <div id="lpk-calc-drag" class="${headerCls}">
          <div class="flex items-center gap-1.5 text-xs font-bold">
            <span>🧮</span><span>Kalkulator Pecahan</span>
          </div>
          ${closeBtnHtml}
        </div>

        <div class="p-2.5 sm:p-3 space-y-2">
          <div class="rounded-xl border px-3 py-1.5 text-right ${screenBg}">
            <div id="lpk-calc-hist" class="text-[11px] h-4 truncate text-slate-400"></div>
            <div id="lpk-calc-expr" class="text-lg sm:text-xl font-bold tracking-tight overflow-x-auto whitespace-nowrap min-h-[1.6rem] tabular-nums">0</div>
            <div id="lpk-calc-alt" class="text-[11px] h-4 truncate ${isDark ? 'text-amber-300' : 'text-indigo-600'} font-medium tabular-nums"></div>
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

            <button type="button" data-k="⁄" title="Input pecahan (mis. 1 a/b 2 = 1/2)" class="${btnPad} rounded-xl border text-xs font-extrabold ${fracBtn}">a/b</button>
            <button type="button" data-k="MODE" title="Ganti tampilan Pecahan / Campuran / Desimal" class="${btnPad} rounded-xl border text-xs font-extrabold ${fracBtn}">S⇔D</button>
            <button type="button" data-k="=" class="col-span-2 ${btnPad} rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold shadow-sm transition">= Hitung</button>
          </div>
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
    const altEl = document.getElementById('lpk-calc-alt');
    const dragBar = document.getElementById('lpk-calc-drag');

    let expr = '';
    let lastFrac = null;
    let displayMode = 'frac'; // 'frac' -> 'mixed' -> 'dec'
    let justEvaluated = false;

    const render = () => {
      exprEl.textContent = expr ? expr.replace(/⁄/g, '/') : '0';
      exprEl.scrollLeft = exprEl.scrollWidth;
    };

    const showResult = (f) => {
      expr = formatDisplay(f, displayMode).replace(/\//g, '⁄');
      // Jika pecahan campuran ditampilkan dengan spasi, ubah ke bentuk pecahan biasa saat diedit lagi
      if (displayMode === 'mixed' && f.d !== 1n && absBig(f.n) > f.d) {
        exprEl.textContent = formatDisplay(f, 'mixed');
        altEl.textContent = altSummary(f, 'mixed');
      } else {
        render();
        altEl.textContent = altSummary(f, displayMode);
      }
    };

    const handleKey = (k) => {
      if (k === 'AC') {
        expr = '';
        lastFrac = null;
        histEl.textContent = '';
        altEl.textContent = '';
        justEvaluated = false;
        render();
        return;
      }
      if (k === 'BACK') {
        if (justEvaluated && lastFrac) {
          expr = fracToSimpleStr(lastFrac).replace(/\//g, '⁄');
          justEvaluated = false;
        }
        expr = expr.slice(0, -1);
        altEl.textContent = '';
        render();
        return;
      }
      if (k === 'MODE') {
        const order = ['frac', 'mixed', 'dec'];
        displayMode = order[(order.indexOf(displayMode) + 1) % order.length];
        if (lastFrac) {
          showResult(lastFrac);
        } else {
          altEl.textContent = displayMode === 'dec' ? 'Mode: Desimal' : (displayMode === 'mixed' ? 'Mode: Campuran' : 'Mode: Pecahan');
        }
        return;
      }
      if (k === '=') {
        const evalInput = (justEvaluated && lastFrac) ? fracToSimpleStr(lastFrac).replace(/\//g, '⁄') : expr;
        if (!evalInput) return;
        const val = evalExact(evalInput);
        if (val === null) {
          histEl.textContent = evalInput.replace(/⁄/g, '/') + ' = Error';
          altEl.textContent = '';
          lastFrac = null;
        } else {
          lastFrac = val;
          histEl.textContent = evalInput.replace(/⁄/g, '/') + ' =';
          justEvaluated = true;
          showResult(val);
        }
        return;
      }

      const isDigit = /^[0-9.]$/.test(k);
      if (justEvaluated) {
        if (isDigit) {
          expr = '';
          lastFrac = null;
          altEl.textContent = '';
        } else if (lastFrac && displayMode === 'mixed' && absBig(lastFrac.n) > lastFrac.d) {
          expr = fracToSimpleStr(lastFrac).replace(/\//g, '⁄');
          altEl.textContent = '';
        } else {
          altEl.textContent = '';
        }
      }
      justEvaluated = false;
      expr += k;
      render();
    };

    const toggleLabel = document.getElementById('lpk-calc-toggle-label');
    const toggle = (forceOpen) => {
      if (alwaysOpen) return;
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
      if (key === 'Escape' && !alwaysOpen) { toggle(false); return; }
      if (key === 'Enter' || key === '=') { e.preventDefault(); handleKey('='); return; }
      if (key === 'Backspace') { e.preventDefault(); handleKey('BACK'); return; }
      if (key === 'c' || key === 'C') { handleKey('AC'); return; }
      if (key === 'f' || key === 'F') { handleKey('⁄'); return; }
      if (key === 's' || key === 'S') { handleKey('MODE'); return; }
      if (/^[0-9.()%]/.test(key) && key.length === 1) { handleKey(key); return; }
      if (key === '+') { handleKey('+'); return; }
      if (key === '-') { handleKey('−'); return; }
      if (key === '*') { handleKey('×'); return; }
      if (key === '/') { e.preventDefault(); handleKey('⁄'); return; }
    });

    if (useInline) {
      render();
      return;
    }

    // Fitur geser (drag) lewat bar judul kalkulator (khusus mode floating)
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
