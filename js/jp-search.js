/* ==========================================================================
   JpSearch — Pencarian Kotoba ala Takoboto (Romaji ↔ Hiragana ↔ Katakana)
   + Helper Audio Pelafalan Jepang (Web Speech API)
   Zero dependency, dipakai lintas PM, Konstruksi, dan JFT Kanji.
   ========================================================================== */
(function (global) {
  'use strict';

  const ROMAJI_TABLE = {
    // 3-char digraphs
    kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
    gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
    sha: 'しゃ', shu: 'しゅ', sho: 'しょ', sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
    ja: 'じゃ', ju: 'じゅ', jo: 'じょ', jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
    zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
    cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
    cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
    nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
    hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
    bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
    pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
    mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
    rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
    shi: 'し', chi: 'ち', tsu: 'つ',
    // Katakana-style loanword combos (mapped to hiragana baseline)
    she: 'しぇ', che: 'ちぇ', je: 'じぇ',
    fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
    ti: 'てぃ', di: 'でぃ',
    // 2-char
    ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
    ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
    sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
    za: 'ざ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ', ji: 'じ',
    ta: 'た', tu: 'つ', te: 'て', to: 'と',
    da: 'だ', du: 'づ', de: 'で', do: 'ど',
    na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
    ha: 'は', hi: 'ひ', hu: 'ふ', fu: 'ふ', he: 'へ', ho: 'ほ',
    ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
    pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
    ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
    ya: 'や', yu: 'ゆ', yo: 'よ',
    ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
    wa: 'わ', wi: 'うぃ', we: 'うぇ', wo: 'を',
    nn: 'ん',
    // 1-char vowels
    a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
    '-': 'ー'
  };

  const KANA_TO_ROMAJI = {};
  Object.keys(ROMAJI_TABLE).forEach((rom) => {
    const h = ROMAJI_TABLE[rom];
    if (!KANA_TO_ROMAJI[h] && rom.length <= 3) {
      // Prefer Hepburn spellings
      KANA_TO_ROMAJI[h] = rom;
    }
  });
  Object.assign(KANA_TO_ROMAJI, {
    'し': 'shi', 'ち': 'chi', 'つ': 'tsu', 'ふ': 'fu', 'じ': 'ji',
    'じゃ': 'ja', 'じゅ': 'ju', 'じょ': 'jo',
    'しゃ': 'sha', 'しゅ': 'shu', 'しょ': 'sho',
    'ちゃ': 'cha', 'ちゅ': 'chu', 'ちょ': 'cho',
    'ぢ': 'ji', 'づ': 'zu', 'を': 'o', 'ん': 'n'
  });

  function kataToHira(str) {
    return String(str || '').replace(/[\u30a1-\u30f6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60)
    );
  }

  function hiraToKata(str) {
    return String(str || '').replace(/[\u3041-\u3096]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) + 0x60)
    );
  }

  function romajiToHira(input) {
    const s = String(input || '').toLowerCase().replace(/['’]/g, '');
    let out = '';
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      // Double consonant -> small tsu (except n)
      if (i + 1 < s.length && ch === s[i + 1] && /[bcdfghjklmpqrstvwxyz]/.test(ch) && ch !== 'n') {
        out += 'っ';
        i++;
        continue;
      }
      // n before consonant or end of string -> ん
      if (ch === 'n') {
        const next = s[i + 1];
        if (next === 'n') { out += 'ん'; i += 2; continue; }
        if (!next || !/[aiueoy]/.test(next)) { out += 'ん'; i++; continue; }
      }
      // Match longest 3 -> 2 -> 1
      let matched = false;
      for (const len of [3, 2, 1]) {
        const sub = s.slice(i, i + len);
        if (ROMAJI_TABLE[sub]) {
          out += ROMAJI_TABLE[sub];
          i += len;
          matched = true;
          break;
        }
      }
      if (!matched) {
        out += ch;
        i++;
      }
    }
    return out;
  }

  function kanaToRomaji(input) {
    const s = kataToHira(input);
    let out = '';
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === 'っ') {
        const next2 = s.slice(i + 1, i + 3);
        const next1 = s[i + 1] || '';
        const r = KANA_TO_ROMAJI[next2] || KANA_TO_ROMAJI[next1] || '';
        if (r) out += r[0];
        i++;
        continue;
      }
      if (ch === 'ー') {
        const last = out[out.length - 1];
        if (last && 'aiueo'.includes(last)) out += last;
        i++;
        continue;
      }
      const pair = s.slice(i, i + 2);
      if (KANA_TO_ROMAJI[pair]) {
        out += KANA_TO_ROMAJI[pair];
        i += 2;
        continue;
      }
      if (KANA_TO_ROMAJI[ch]) {
        out += KANA_TO_ROMAJI[ch];
        i++;
        continue;
      }
      out += ch;
      i++;
    }
    return out;
  }

  function normalizeRomaji(r) {
    return String(r || '')
      .toLowerCase()
      .replace(/ō|ou/g, 'o')
      .replace(/ū|uu/g, 'u')
      .replace(/ā/g, 'a')
      .replace(/ī/g, 'i')
      .replace(/ē/g, 'e')
      .replace(/[\s\-_]/g, '');
  }

  /**
   * Pencarian ala Takoboto: cocokkan query dengan teks asli (kanji, kana, arti ID, nomor),
   * konversi romaji -> hiragana & katakana, serta konversi kana field -> romaji.
   */
  function matches(query, ...fields) {
    const raw = String(query || '').trim();
    if (!raw) return true;
    const qLow = raw.toLowerCase();
    const isAscii = /^[a-z0-9\s\-_']+$/i.test(raw);
    const qHira = isAscii ? romajiToHira(qLow) : kataToHira(raw);
    const qKata = isAscii ? hiraToKata(qHira) : hiraToKata(kataToHira(raw));
    const qNorm = isAscii ? normalizeRomaji(qLow) : '';

    for (const f of fields) {
      if (f === null || f === undefined) continue;
      const fs = String(f);
      const fl = fs.toLowerCase();
      if (fl.includes(qLow)) return true;
      if (qHira && qHira.length >= 1 && kataToHira(fs).includes(qHira)) return true;
      if (qKata && qKata.length >= 1 && fs.includes(qKata)) return true;
      if (qNorm && /[\u3040-\u30ff]/.test(fs)) {
        const fRom = kanaToRomaji(fs);
        if (fRom.includes(qLow.replace(/\s+/g, ''))) return true;
        if (normalizeRomaji(fRom).includes(qNorm)) return true;
      }
    }
    return false;
  }

  /** Helper TTS pelafalan Jepang bawaan browser */
  function speakJa(text) {
    if (!text || !global.speechSynthesis) return false;
    try {
      global.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'ja-JP';
      u.rate = 0.92;
      global.speechSynthesis.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  global.JpSearch = {
    romajiToHira,
    hiraToKata,
    kataToHira,
    kanaToRomaji,
    matches,
    speakJa
  };
})(window);
