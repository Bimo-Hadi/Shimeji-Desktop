// Kostum hari spesial untuk Rona, boneka, husky, dan kucing: warna, motif, hiasan, tanggal, dan cara memakainya.
(function () {
  'use strict';
  const M = R.M, hx = M.hex, PUTIH = '#ffffff', EM = '#ffc93c';
  // kain: warna dasar, motif (0 polos, 1 garis, 2 tongkat permen, 3 bintang, 4 hati, 5 kawung, 6 parang, 7 salju, 8 ombak, 9 kertas warna-warni, 10 kelelawar, 11 anyaman, 12 renda, 13 kotak, 14 atas-bawah), warna motif, kerapatan, warna tepi, jenis tepi (0 jahitan, 1 bulu, 2 emas, 3 renda)
  const K = (a, m, b, n, c, t) => [[...hx(a), m || 0], [...hx(b || a), n === undefined ? 6 : n], [...hx(c || a), t || 0]];
  const T = R.KOSTUM = {
    natal: { nama: ['Natal', 'Christmas'],
      rona: { naik: 0.42, jas: K('#d8263a', 0, 0, 6, PUTIH, 1), dalam: '#fdf6ee', sabuk: ['#33211d', 2], rok: K('#2b9150', 7, PUTIH, 7.5, PUTIH), renda: PUTIH, sarung: '#2b9150', kaus: PUTIH, sepatu: K('#4a2a24', 0, PUTIH), topi: ['natalRona'], tutup: 1, potong: [0.60, 0.15, 0.03] },
      boneka: { jas: K('#2b9150', 0, 0, 6, EM), dalam: '#d8263a', rok: K('#d8263a', 7, PUTIH, 17, PUTIH), topi: ['natalBoneka'], tutup: 1 },
      husky: { kain: K('#d8263a', 7, PUTIH, 10, PUTIH), topi: ['natalHusky'] }, kucing: { kain: K('#2b9150', 7, PUTIH, 10, '#d8263a'), topi: ['natalKucing'], tutup: 1 } },
    tahunbaru: { nama: ['Tahun Baru', 'New Year'],
      rona: { naik: 0.42, jas: K('#26357f', 3, '#ffe08a', 5.2, EM, 2), dalam: '#fdfaf0', sabuk: ['#ffc93c', 1], rok: K('#ffd257', 3, '#26357f', 7.5, '#26357f'), renda: PUTIH, sarung: PUTIH, kaus: PUTIH, sepatu: K('#26357f', 0, EM), topi: ['tahunbaruRona'], tutup: 2 },
      boneka: { jas: K('#eef3ff', 0, 0, 6, EM), dalam: '#26357f', rok: K('#26357f', 3, '#ffe08a', 15, EM), topi: ['tahunbaruBoneka'] },
      husky: { kain: K('#26357f', 3, '#ffe08a', 9.5, EM), topi: ['tahunbaruHusky'] }, kucing: { kain: K('#ffd257', 3, '#26357f', 9.5, '#26357f'), topi: ['tahunbaruKucing'] } },
    imlek: { nama: ['Imlek', 'Lunar New Year'],
      rona: { naik: 0.1, jas: K('#d3202f', 8, '#f7b733', 3.4, EM, 2), dalam: '#ffe9a8', sabuk: ['#ffc93c', 1], rok: K('#f6b32f', 8, '#d3202f', 5.0, '#d3202f'), renda: '#fff6df', sarung: null, kaus: '#fff6df', sepatu: K('#a4161f', 0, EM), topi: ['imlekRona'], hias: K('#d9273a', 8, '#ffcf56', 5.5, EM) },
      boneka: { jas: K('#d3202f', 0, 0, 6, EM), dalam: '#ffcf56', rok: K('#d3202f', 8, '#f7b733', 9, EM), topi: ['imlekBoneka'], tutup: 1 },
      husky: { kain: K('#d3202f', 8, '#ffcf56', 5.6, EM), topi: ['imlekHusky'] }, kucing: { kain: K('#ffc93c', 8, '#d3202f', 5.6, '#d3202f'), topi: ['imlekKucing'] } },
    valentine: { nama: ['Valentine', "Valentine's Day"],
      rona: { naik: 0.42, jas: K('#ffd3de', 4, '#ff6f91', 5.0, PUTIH, 3), dalam: '#ff5c7f', rok: K('#ff5c7f', 4, '#ffe3ea', 7.0, PUTIH), renda: PUTIH, sarung: '#ff8fa9', kaus: PUTIH, sepatu: K('#e63a62', 0, PUTIH), topi: ['valentineRona'], tutup: 1 },
      boneka: { jas: K('#fff2f6', 0, 0, 6, '#ff5c7f'), dalam: '#ff8fa9', rok: K('#ff8fa9', 4, PUTIH, 15, PUTIH), topi: ['valentineBoneka'] },
      husky: { kain: K('#ff5c7f', 4, '#ffe3ea', 9.5, PUTIH), topi: ['valentineHusky'], punggung: ['valentineHuskySayap'] }, kucing: { kain: K('#ffd3de', 4, '#ff4d6d', 9.5, '#ff4d6d'), topi: ['valentineKucing'] } },
    lebaran: { nama: ['Lebaran', 'Eid al-Fitr'],
      rona: { naik: 0, jas: K('#2f9470', 12, '#4bb58d', 6.0, EM, 2), dalam: '#f7fbf4', sabuk: ['#ffc93c', 1], rok: K('#f1f7ea', 12, '#9fd3b4', 7.5, '#2f9470'), renda: PUTIH, sarung: null, kaus: PUTIH, sepatu: K('#1f6d52', 0, EM), topi: ['lebaranRona'] },
      boneka: { jas: K('#f7fbf4', 0, 0, 6, '#2f9470'), dalam: '#2f9470', rok: K('#2f9470', 13, '#c9e8d2', 26, EM), topi: ['lebaranBoneka'], tutup: 1 },
      husky: { kain: K('#8ec95a', 11, '#f2e07a', 13, '#2f9470'), topi: ['lebaranHusky'], hias: K('#78b843', 11, '#f4e07a', 12.8, EM) }, kucing: { kain: K('#2f9470', 3, '#ffe08a', 9.5, EM), topi: ['lebaranKucing'] } },
    kartini: { nama: ['Hari Kartini', 'Kartini Day'],
      rona: { naik: 0.3, jas: K('#fbd9df', 12, '#ffffff', 6.2, PUTIH, 3), dalam: '#e8899b', sabuk: ['#b98a3c', 1], rok: K('#6d4122', 5, '#f0cf96', 6.4, '#f0cf96'), renda: '#fff7f0', sarung: null, kaus: '#fff7f0', sepatu: K('#8a5a2f', 0, EM), topi: ['kartiniRona'], tutup: 1 },
      boneka: { jas: K('#fff0c9', 0, 0, 6, '#e8899b'), dalam: '#e8899b', rok: K('#6d4122', 6, '#f0cf96', 11, '#f0cf96'), topi: ['kartiniBoneka'] },
      husky: { kain: K('#6d4122', 6, '#f0cf96', 8.5, '#f0cf96'), topi: ['kartiniHusky'], hias: K('#6d4122', 5, '#f0cf96', 7.5, '#f0cf96') }, kucing: { kain: K('#fbd9df', 12, '#ffffff', 9, '#e8899b'), topi: ['kartiniKucing'] } },
    merdeka: { nama: ['17 Agustus', 'Independence Day'],
      rona: { naik: 0, jas: K('#e0202f', 14, '#ffffff', 1.03, PUTIH, 0), dalam: '#ffffff', sabuk: ['#c9141f', 1], rok: K('#e0202f', 1, '#ffffff', 14, '#ffffff'), renda: PUTIH, sarung: '#ffffff', kaus: PUTIH, sepatu: K('#e0202f', 0, PUTIH), topi: ['merdekaRona'], tutup: 1 },
      boneka: { jas: K('#ffffff', 0, 0, 6, EM), dalam: '#e0202f', rok: K('#ffffff', 0, 0, 6, '#e0202f'), topi: ['merdekaBoneka'], tutup: 1 },
      husky: { kain: K('#e0202f', 14, '#ffffff', 0.55, PUTIH), topi: ['merdekaHusky'], punggung: ['merdekaHuskyBendera'] }, kucing: { kain: K('#e0202f', 14, '#ffffff', 0.55, PUTIH), topi: ['merdekaKucing'] } },
    batik: { nama: ['Hari Batik', 'Batik Day'],
      rona: { naik: 0.22, jas: K('#7a4522', 5, '#f3d6a0', 4.6, '#3b2213', 0), dalam: '#fbf2df', sabuk: ['#3b2213', 1], rok: K('#20325f', 6, '#dfe9ff', 5.0, '#dfe9ff'), renda: '#fbf2df', sarung: null, kaus: '#fbf2df', sepatu: K('#4d2c16', 0, '#f3d6a0'), topi: ['batikRona'], tutup: 1, hias: K('#7a4522', 5, '#f3d6a0', 5.2, EM) },
      boneka: { jas: K('#20325f', 5, '#dfe9ff', 13, '#dfe9ff'), dalam: '#fbf2df', rok: K('#7a4522', 6, '#f3d6a0', 11, '#f3d6a0'), topi: ['batikBoneka'], hias: K('#20325f', 5, '#dfe9ff', 16, EM) },
      husky: { kain: K('#20325f', 6, '#dfe9ff', 8.5, EM), topi: ['batikHusky'], hias: K('#20325f', 5, '#dfe9ff', 8.5, EM) }, kucing: { kain: K('#8d2f2b', 5, '#ffe0b0', 10, EM), topi: ['batikKucing'], hias: K('#8d2f2b', 5, '#ffe0b0', 13, EM) } },
    halloween: { nama: ['Halloween', 'Halloween'],
      rona: { naik: 1.02, jas: K('#4b2a86', 10, '#8c63d6', 3.6, '#ff8a1f', 2), dalam: '#ff9a3c', sabuk: ['#ff8a1f', 1], rok: K('#ff8a1f', 1, '#37206a', 13, '#37206a'), renda: '#c9b3f5', sarung: '#37206a', kaus: '#c9b3f5', sepatu: K('#37206a', 0, '#ff8a1f'), topi: ['halloweenRona'], tutup: 1, potong: [0.565, 0.10, 0.05] },
      boneka: { jas: K('#37206a', 0, 0, 6, '#ff8a1f'), dalam: '#ff9a3c', rok: K('#ff8a1f', 10, '#37206a', 11, '#37206a'), topi: ['halloweenBoneka'], tutup: 1 },
      husky: { kain: K('#4b2a86', 10, '#ff9a3c', 7.5, '#ff8a1f'), topi: ['halloweenHusky'] }, kucing: { kain: K('#ff8a1f', 10, '#37206a', 7.5, '#37206a'), tutup: 1, topi: ['halloweenKucing'], punggung: ['halloweenKucingSayap'] } },
    ultah: { nama: ['Ulang tahun', 'Birthday'],
      rona: { naik: 1.02, jas: K('#fffdf8', 9, 0, 5.4, '#ff8fab', 2), dalam: '#8ecbff', sabuk: ['#ff8fab', 1], rok: K('#ffd9e4', 9, 0, 7.5, '#8ecbff'), renda: PUTIH, sarung: '#8ecbff', kaus: '#ffe3ec', sepatu: K('#ff8fab', 0, PUTIH), topi: ['ultahRona'], tutup: 1 },
      boneka: { jas: K('#fff6d6', 0, 0, 6, '#ff8fab'), dalam: '#8ecbff', rok: K('#8ecbff', 9, 0, 15, PUTIH), topi: ['ultahBoneka'], tutup: 1 },
      husky: { kain: K('#ffffff', 9, 0, 10, '#8ecbff'), topi: ['ultahHusky'] }, kucing: { kain: K('#cdb4ff', 9, 0, 10, '#ffffff'), topi: ['ultahKucing'] } },
  };
  for (const k in T) T[k].id = k;
  R.KOSTUMS = Object.keys(T);

  // ---------- kostum menurut tanggal
  // Imlek 2026-2049 (bulan dan hari), lalu 1 Syawal 2026-2049 menurut hitungan. Lebaran yang resmi bisa geser sehari, jadi kostumnya dipakai beberapa hari
  const IMLEK = [217, 206, 126, 213, 203, 123, 211, 131, 219, 208, 128, 215, 204, 124, 212, 201, 122, 210, 130, 217, 206, 126, 214, 202], SYAWAL = [20260320, 20270310, 20280227, 20290215, 20300205, 20310125, 20320114, 20330103, 20331223, 20341212, 20351202, 20361120, 20371110, 20381030, 20391019, 20401008, 20410927, 20420916, 20430906, 20440825, 20450815, 20460804, 20470724, 20480713, 20490702], DAY = 864e5, hr = (y, md) => Date.UTC(y, Math.floor(md / 100) - 1, md % 100) / DAY;
  // [kostum, tanggal, berapa hari sebelumnya, berapa hari sesudahnya]
  const TETAP = [['natal', 1225, 1, 1], ['tahunbaru', 101, 1, 1], ['valentine', 214, 1, 0], ['kartini', 421, 0, 0], ['merdeka', 817, 3, 1], ['batik', 1002, 0, 0], ['halloween', 1031, 1, 0]];
  /** w = waktu setempat dalam milidetik, ultah = bulan * 100 + hari ulang tahun Bimo, atau 0. Hasilnya nama kostum, atau '' di hari biasa */
  R.kostumHari = (w, ultah) => {
    const n = Math.floor(w / DAY), y = new Date(n * DAY).getUTCFullYear(), C = []; const coba = (id, h, a, z, u) => { if (n >= h - a && n <= h + z) C.push([u ? -1 : Math.abs(n - h), id]); };
    if (ultah > 100) coba('ultah', hr(y, ultah === 229 && new Date(Date.UTC(y, 1, 29)).getUTCMonth() !== 1 ? 228 : ultah), 0, 0, 1);
    for (const q of SYAWAL) coba('lebaran', hr(Math.floor(q / 10000), q % 10000), 1, 3); if (IMLEK[y - 2026]) coba('imlek', hr(y, IMLEK[y - 2026]), 1, 2); for (const t of TETAP) for (const e of [-1, 0, 1]) coba(t[0], hr(y + e, t[1]), t[2], t[3]);
    let b = null; for (const c of C) if (!b || c[0] < b[0]) b = c; return b ? b[1] : ''; };

  if (!R.Rona) return;
  const P = R.Rona.prototype;
  // bentuk hiasannya baru dikirim ke kartu grafis waktu dipakai. bola = pusat dan jari-jari yang membungkusnya, untuk menghitung batas gambar
  P.kosGeo = function (n) { const S = this.KG || (this.KG = {}); if (S[n]) return S[n]; const m = R.kostumBentuk(n), g = S[n] = this.E.upload(m); if (m.bola) g.bola = m.bola; else { const a = [9, 9, 9], b = [-9, -9, -9]; for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) { const v = m.f[i * 8 + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } const c = [0, 1, 2].map((k) => (a[k] + b[k]) / 2); let r = 0; for (let i = 0; i < m.n; i++) r = Math.max(r, Math.hypot(m.f[i * 8] - c[0], m.f[i * 8 + 1] - c[1], m.f[i * 8 + 2] - c[2])); g.bola = [c[0], c[1], c[2], r]; } return g; };
  P.kosPakai = function (id) { this.kos = T[id] || null; };
  // hiasan satu tokoh: n = nama bentuk, b0 = tempatnya menempel
  P.kosTambah = function (add, L, b0, k, o) { for (const n of L || []) add(this.kosGeo(n), 'solid', Object.assign({ b0, defs: 'KOSTUM', k, misc: [1.15, 4, 0, 0], line: [0.20, 0.13, 0.22, 1], cast: true }, o)); };
  P.kosBatas = function (s, L, b0) { for (const n of L || []) { const c = this.kosGeo(n).bola; s(M.pt(b0, c), c[3]); } };

})();
