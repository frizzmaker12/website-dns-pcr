function stripRubyHtml(h) {
  return (h || '').replace(/<rt>.*?<\/rt>/g, '').replace(/<\/?ruby>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, '');
}

function getPmExplanation(q) {
  const raw = stripRubyHtml(q.prompt) + ' ' + q.options.map(o => stripRubyHtml(o.html)).join(' ');
  const pRaw = stripRubyHtml(q.prompt);
  const isNeg = /間違っている|正しくない|誤っている|適当でない|適切でない/.test(pRaw);
  const tips = [];

  if (isNeg) {
    tips.push('⚠️ Perhatikan kata tanya: soal ini mencari pernyataan yang SALAH (間違っている / 正しくない).');
  } else if (/正しいもの/.test(pRaw)) {
    tips.push('🔎 Soal ini mencari pernyataan yang BENAR (正しいもの).');
  }

  if (/NaClO|次亜塩素酸|ppm/i.test(raw)) {
    if (/酸性|有毒|ガス/.test(raw)) {
      tips.push('💡 Natrium hipoklorit (次亜塩素酸ナトリウム) JANGAN dicampur pembersih ASAM (酸性洗剤) karena menghasilkan gas klorin beracun.');
    } else {
      tips.push('💡 Rumus cepat NaClO: mL larutan = (ppm × Liter) ÷ (% × 10). Air = Total mL − mL larutan.');
    }
  }
  if (/うどん|小麦粉|配合|製造できますか/.test(pRaw)) {
    tips.push('💡 Rumus cepat rasio resep: Hasil Baru = (Total Resep Awal ÷ Bahan Patokan Awal) × Bahan Patokan Baru.');
  }
  if (/安全ではない食品|信用が落/.test(raw)) {
    tips.push('💡 Jika makanan tidak aman terjual: konsumen bisa sakit dan kepercayaan (信用) perusahaan langsung jatuh.');
  }
  if (/安全な食品を作る|3条件|３条件/.test(raw)) {
    tips.push('💡 3 syarat makanan aman: 安全な原材料, 清潔な製造環境, dan 食品の衛生的取り扱い.');
  }
  if (/5S|整理|整頓|清掃|清潔|習慣/.test(raw)) {
    tips.push('💡 5S: 整理 (pilah), 整頓 (tata rapi), 清掃 (bersihkan), 清潔 (jaga bersih), 習慣 (biasakan).');
  }
  if (/3つの原則|3原則|つけない|増やさない/.test(raw)) {
    tips.push('💡 3 prinsip cegah keracunan makanan: つけない (jangan menempel), 増やさない (jangan berkembang biak), 殺す (bunuh dengan pemanasan).');
  }
  if (/増殖.*要因|増速.*要因|栄養|水分/.test(raw) && /温度/.test(raw)) {
    tips.push('💡 3 faktor pertumbuhan mikroba: 温度 (suhu), 水分 (kelembapan), 栄養 (nutrisi).');
  }
  if (/ノロウイルス/.test(raw)) {
    tips.push('💡 Norovirus: terutama dari tiram/kerang (牡蠣などの二枚貝). Matikan dengan pemanasan 85〜90℃ selama 90 detik+.');
  }
  if (/カンピロバクター/.test(raw)) {
    tips.push('💡 Campylobacter: sering dari daging ayam (鶏肉). Gejala: diare, sakit perut, demam.');
  }
  if (/サルモネラ/.test(raw)) {
    tips.push('💡 Salmonella: sering dari telur (卵) dan daging ayam (鶏肉).');
  }
  if (/腸炎ビブリオ/.test(raw)) {
    tips.push('💡 Vibrio: dari ikan/seafood laut (魚介類) mentah; lemah terhadap air tawar dan suhu dingin.');
  }
  if (/黄色ブドウ球菌/.test(raw)) {
    tips.push('💡 Staphylococcus aureus: dari luka bernanah di tangan/hidung. Racunnya tahan panas.');
  }
  if (/ボツリヌス/.test(raw)) {
    tips.push('💡 Botulinum: hidup tanpa oksigen (kaleng/vakum), sangat berbahaya.');
  }
  if (/ヒスタミン/.test(raw)) {
    tips.push('💡 Histamin: pada ikan daging merah (tuna/kembung). Tidak hilang walau dimasak, harus segera didinginkan.');
  }
  if (/カビ/.test(raw)) {
    tips.push('💡 Kapang (カビ): tidak bisa dihilangkan 100%, sering menyerang kacang & biji-bijian.');
  }
  if (/HACCP|7つ原則|7原則/.test(raw)) {
    tips.push('💡 HACCP menganalisis bahaya dan mengendalikan titik kritis (CCP). BUKAN penetapan standar fasilitas (施設基準の設定).');
  }
  if (/冷凍|冷蔵|基準温度|℃/.test(raw)) {
    tips.push('💡 Suhu standar Jepang: 冷凍 -15℃ ke bawah, 冷蔵 10℃ ke bawah, zona bahaya 30〜40℃, pemanasan pusat ≥75℃ 1 menit+.');
  }
  if (/アレルギー|特定原材料|そば|小麦|卵|乳|落花生/.test(raw)) {
    tips.push('💡 Alergi wajib label: えび, かに, 小麦, そば, 卵, 乳, 落花生 (+ くるみ).');
  }
  if (/交差汚染|汚染区|非汚染区/.test(raw)) {
    tips.push('💡 Cegah kontaminasi silang: pisahkan zona kotor (汚染区) & bersih (非汚染区).');
  }
  if (/体の調子|体調|風邪|下痢|吐き気|怪我/.test(raw)) {
    tips.push('💡 Jika sakit/diare/muntah/luka: wajib segera lapor atasan (責任者に連絡・報告) dan ikuti instruksi.');
  }
  if (/エアシャワー/.test(raw)) {
    tips.push('💡 Air shower untuk merontokkan rambut & debu (髪の毛やほこりを落とす), bukan sterilisasi.');
  }
  if (/作業服|ポケット|ボタン|髪の毛ネット|タオル|装飾品/.test(raw)) {
    tips.push('💡 Pakaian kerja: tanpa saku/kancing luar, tanpa jam/perhiasan, rambut masuk net, pisahkan baju bersih & kotor.');
  }
  if (/手を洗|手洗い|消毒|トイレ/.test(raw)) {
    tips.push('💡 Setelah toilet/sentuh rambut/hidung: cuci tangan pakai sabun lalu disinfeksi. Jangan dilap ke baju kerja.');
  }
  if (/金属検出|X線|Ｘ線|異物/.test(raw)) {
    tips.push('💡 Logam → detektor logam (金属検出器). Batu/kaca → detektor sinar-X (X線異物検出器).');
  }
  if (/コンベヤー|巻き込ま|運転中|機械を止め|清掃している/.test(raw)) {
    tips.push('💡 Sebelum membersihkan/memperbaiki mesin, SELALU matikan mesin terlebih dahulu (機械を止めてから).');
  }
  if (/非常停止|異常事態|ボタンを押/.test(raw)) {
    tips.push('💡 Saat darurat mesin, tekan tombol EMERGENCY STOP / 非常停止ボタン segera.');
  }
  if (/転倒|滑|床|濡れ|霜|氷/.test(raw)) {
    tips.push('💡 Cegah terpeleset (転倒): lap air/es/minyak di lantai, jaga lampu terang, jangan bawa barang terlalu banyak.');
  }
  if (/熱中症/.test(raw)) {
    tips.push('💡 Heatstroke: pindahkan ke tempat sejuk & dinginkan tubuh. Jika pingsan, segera panggil ambulans.');
  }
  if (/安全標識|ゴーグル|非常口|転落|足元注意/.test(raw)) {
    tips.push('💡 Rambu K3: biru = wajib, kuning = peringatan bahaya, hijau = jalur evakuasi/aman.');
  }
  if (tips.length === 0) {
    tips.push('💡 Bandingkan tiap pilihan dengan prinsip higiene makanan dan keselamatan kerja.');
  }
  return tips;
}
