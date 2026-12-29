/* ==========================================================================
   DnsExamShield — Proteksi Anti-Screenshot & Anti-Cetak Mode Ujian LPK DNS
   Catatan: Browser web tidak bisa 100% memblokir screenshot hardware OS
   atau kamera HP lain. Modul ini mengaburkan soal saat fokus hilang,
   memblokir shortcut capture/print/copy/DevTools, mengosongkan clipboard
   saat PrintScreen, dan menampilkan watermark identitas peserta.
   ========================================================================== */
(function (global) {
  'use strict';

  function isExamVisible() {
    const ve = document.getElementById('view-exam');
    return Boolean(ve && !ve.classList.contains('hidden'));
  }

  function injectStyles() {
    if (document.getElementById('dns-exam-shield-style')) return;
    const style = document.createElement('style');
    style.id = 'dns-exam-shield-style';
    style.textContent = [
      'body.dns-shield-blur #view-exam { filter: blur(18px) !important; transition: filter 80ms ease; pointer-events: none; }',
      'body.dns-shield-active #view-exam, body.dns-shield-active #view-exam * { -webkit-user-select: none !important; user-select: none !important; -webkit-touch-callout: none !important; }',
      'body.dns-shield-active img { -webkit-user-drag: none !important; pointer-events: none !important; }',
      '#dns-shield-watermark { position: fixed; inset: 0; z-index: 40; pointer-events: none; overflow: hidden; display: none; }',
      'body.dns-shield-active #dns-shield-watermark { display: block; }',
      '.dns-wm-grid { position: absolute; inset: -40%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 60px 24px; transform: rotate(-24deg); align-content: center; justify-items: center; }',
      '.dns-wm-item { font-size: 12px; font-weight: 700; letter-spacing: 0.04em; color: rgba(17, 17, 17, 0.075); white-space: nowrap; user-select: none; }',
      'html[data-theme="dark"] .dns-wm-item { color: rgba(255, 255, 255, 0.085); }',
      '#dns-shield-flash { position: fixed; inset: 0; z-index: 9999; background: #0E1113; color: #FFFFFF; display: none; align-items: center; justify-content: center; text-align: center; padding: 24px; }',
      'body.dns-shield-flash-on #dns-shield-flash { display: flex; }',
      '@media print { body.dns-shield-active { display: none !important; } }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function getIdentityText() {
    try {
      const s = global.LpkAuth && typeof global.LpkAuth.getSession === 'function' ? global.LpkAuth.getSession() : null;
      const name = (s && (s.name || s.email)) ? (s.name || s.email) : 'Peserta Ujian';
      const email = (s && s.email) ? s.email : '';
      const d = new Date();
      const ts = d.toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
      return email && email !== name ? `${name} • ${email} • ${ts}` : `${name} • ${ts}`;
    } catch (e) {
      return 'LPK DNS • Ujian Berlangsung';
    }
  }

  function mountWatermark() {
    let wm = document.getElementById('dns-shield-watermark');
    if (!wm) {
      wm = document.createElement('div');
      wm.id = 'dns-shield-watermark';
      wm.setAttribute('aria-hidden', 'true');
      document.body.appendChild(wm);
    }
    const label = getIdentityText();
    const cells = [];
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('span');
      el.className = 'dns-wm-item';
      el.textContent = label;
      cells.push(el);
    }
    const grid = document.createElement('div');
    grid.className = 'dns-wm-grid';
    cells.forEach((c) => grid.appendChild(c));
    wm.innerHTML = '';
    wm.appendChild(grid);
  }

  function mountFlash() {
    if (document.getElementById('dns-shield-flash')) return;
    const f = document.createElement('div');
    f.id = 'dns-shield-flash';
    f.innerHTML = '<div style="max-width:360px"><div style="font-size:18px;font-weight:800;margin-bottom:8px;">Screenshot / Rekam Layar Diblokir</div><div style="font-size:13px;opacity:.8;">Aktivitas ini dicatat sebagai pelanggaran ujian. Kembali ke jendela ujian untuk melanjutkan.</div></div>';
    document.body.appendChild(f);
  }

  let flashTimer = null;
  function triggerFlash(ms, countViolation) {
    if (!isExamVisible()) return;
    document.body.classList.add('dns-shield-flash-on');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      document.body.classList.remove('dns-shield-flash-on');
    }, ms || 1400);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText('').catch(() => {});
    }
    if (countViolation && typeof global.onViol === 'function') {
      try { global.onViol(); } catch (e) {}
    } else if (countViolation) {
      // Fallback: trigger visibility violation listeners gently if exam tracks via own modal
      document.dispatchEvent(new CustomEvent('dns:shield-violation'));
    }
  }

  function syncActiveState() {
    const active = isExamVisible();
    document.body.classList.toggle('dns-shield-active', active);
    if (active) {
      mountWatermark();
    } else {
      document.body.classList.remove('dns-shield-blur', 'dns-shield-flash-on');
    }
  }

  function init() {
    injectStyles();
    mountFlash();
    syncActiveState();

    const ve = document.getElementById('view-exam');
    if (ve && global.MutationObserver) {
      new MutationObserver(syncActiveState).observe(ve, { attributes: true, attributeFilter: ['class'] });
    }

    // Update watermark label setiap 60 detik
    setInterval(() => {
      if (isExamVisible()) mountWatermark();
    }, 60000);

    // Blokir shortcut screenshot, print, save, view source, DevTools
    document.addEventListener('keydown', (e) => {
      if (!isExamVisible()) return;
      const k = (e.key || '').toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;

      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        triggerFlash(1800, true);
        return;
      }
      // Win+Shift+S / Cmd+Shift+3 / 4 / 5
      if ((e.metaKey && e.shiftKey && ['s', '3', '4', '5'].includes(k)) ||
          (ctrl && ['p', 's', 'u'].includes(k)) ||
          (ctrl && e.shiftKey && ['i', 'j', 'c', 's'].includes(k)) ||
          e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        triggerFlash(1400, k === 's' || k === 'p' || ['3', '4', '5'].includes(k));
      }
    }, true);

    // PrintScreen kadang hanya terdeteksi di keyup
    document.addEventListener('keyup', (e) => {
      if (!isExamVisible()) return;
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        triggerFlash(1800, true);
      }
    }, true);

    // Kaburkan soal ketika jendela kehilangan fokus (mis. Snipping Tool dibuka)
    global.addEventListener('blur', () => {
      if (!isExamVisible()) return;
      document.body.classList.add('dns-shield-blur');
    });
    global.addEventListener('focus', () => {
      document.body.classList.remove('dns-shield-blur');
    });
    document.addEventListener('visibilitychange', () => {
      if (!isExamVisible()) return;
      document.body.classList.toggle('dns-shield-blur', document.hidden);
    });

    // Blokir klik kanan, copy, cut, drag di area ujian
    ['contextmenu', 'copy', 'cut', 'dragstart'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (!isExamVisible()) return;
        e.preventDefault();
      }, true);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
