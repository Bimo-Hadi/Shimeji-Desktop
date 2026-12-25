// Awan, kucing putih kecil: bentuk dan cara menggambarnya. Sendinya dihitung dengan kerangka yang sama seperti husky, ukurannya sendiri. Menghadap +z, lantai y = 0.
(function () {
  'use strict';
  const M = R.M, G = R.Mesh, S = G.S, sm = S.smin, sx = S.smax, cap = S.cap, abs = Math.abs, sin = Math.sin, cos = Math.cos, PI = Math.PI;
  // skala = besarnya terhadap satuan husky. l1, l2, seg sudah dikalikan skala karena dihitung di ruang dunia
  const C = R.CatDim = { skala: 0.88, hip: [0, 0.395, -0.180], mid: [0, 0.415, 0], neck: [0, 0.590, 0.150], head: [0, 0.312, 0.085], ear: [0.262, 0.262, -0.015], sh: [0.128, 0.345, 0.150], th: [0.148, 0.345, -0.180], l1: 0.165, l2: 0.165, ank: 0.060, tail: [0, 0.455, -0.315], seg: 0.110, tailN: 10, mouth: [0, -0.196, 0.352], neckC: [0, 0.585, 0.140], sc: [-0.06, -0.02, 0.92, 0.32] };

  // ---------- bentuk
  const PIPI = [[[0.395, -0.020, 0.030], [0.548, -0.040, -0.030], 0.070], [[0.395, -0.090, 0.040], [0.560, -0.135, -0.040], 0.070], [[0.365, -0.165, 0.040], [0.500, -0.238, -0.040], 0.066]];
  const kepala = (p) => {
    const q = [abs(p[0]), p[1], p[2]]; let d = S.ell(p, [0, 0.035, -0.015], [0.472, 0.378, 0.382]);
    d = sm(d, S.ell(q, [0.208, -0.112, 0.045], [0.292, 0.232, 0.290]), 0.12); d = sm(d, S.ell(q, [0.042, -0.150, 0.330], [0.074, 0.054, 0.054]), 0.050); d = sm(d, S.ell(p, [0, -0.205, 0.292], [0.075, 0.042, 0.052]), 0.050);
    for (const t of PIPI) d = sm(d, cap(q, t[0], t[1], t[2], 0.007), 0.036);
    d = sm(d, cap(p, [0.010, 0.330, 0.130], [0.052, 0.468, 0.200], 0.062, 0.010), 0.05); d = sm(d, cap(p, [-0.045, 0.332, 0.120], [-0.058, 0.440, 0.185], 0.052, 0.010), 0.045); return d;
  };
  const hidung = (p) => { let d = S.ell(p, [0, -0.108, 0.392], [0.036, 0.021, 0.022]); return sm(d, S.ell(p, [0, -0.122, 0.393], [0.016, 0.015, 0.017]), 0.016); };
  const telinga = (p) => { const z = p[2] / 0.40; let d = cap([p[0], p[1], z], [0, -0.010, 0], [0.012, 0.262, 0.02], 0.166, 0.018); d = sx(d, -cap([p[0], p[1], (p[2] - 0.070) / 0.46], [0, 0.005, 0], [0.008, 0.205, 0.0], 0.118, 0.014), 0.014); return d * 0.55; };
  const badan = (p) => {
    const q = [abs(p[0]), p[1], p[2]]; let d = S.ell(p, [0, 0.418, 0.100], [0.222, 0.246, 0.200]);
    d = sm(d, S.ell(p, [0, 0.388, -0.045], [0.212, 0.206, 0.240]), 0.10); d = sm(d, S.ell(p, [0, 0.380, -0.180], [0.234, 0.226, 0.186]), 0.10); d = sm(d, cap(p, [0, 0.49, 0.125], [0, 0.63, 0.150], 0.182, 0.166), 0.08);
    d = sm(d, S.ell(q, [0.150, 0.310, -0.180], [0.098, 0.142, 0.132]), 0.055); d = sm(d, S.ell(q, [0.132, 0.322, 0.148], [0.076, 0.118, 0.092]), 0.05);
    for (const t of [[[0, 0.500, 0.262], [0.003, 0.330, 0.352], 0.082], [[0.078, 0.510, 0.240], [0.092, 0.362, 0.322], 0.074], [[0.145, 0.520, 0.180], [0.182, 0.405, 0.232], 0.066], [[0.042, 0.400, 0.262], [0.044, 0.255, 0.300], 0.062], [[0.150, 0.330, -0.255], [0.186, 0.232, -0.330], 0.062]]) d = sm(d, cap(q, t[0], t[1], t[2], 0.007), 0.038); return d;
  };
  const telapak = (p) => { let d = S.ell(p, [0, -0.010, 0.018], [0.078, 0.058, 0.090]); for (const x of [-0.042, 0, 0.042]) d = sm(d, S.ell(p, [x, -0.024, 0.086 - abs(x) * 0.35], [0.029, 0.031, 0.031]), 0.020); return sx(d, -(p[1] + C.ank), 0.013); };
  const kumis = (s, a, b, c) => G.param((u, v) => { const t = v, an = u * 2 * PI, r = 0.0072 * (1 - 0.72 * t) + 0.0004, x = M.lerp(M.lerp(a[0], b[0], t), M.lerp(b[0], c[0], t), t), y = M.lerp(M.lerp(a[1], b[1], t), M.lerp(b[1], c[1], t), t), z = M.lerp(M.lerp(a[2], b[2], t), M.lerp(b[2], c[2], t), t); return [s * x, y + sin(an) * r, z + cos(an) * r]; }, 5, 9, true, () => ({ m: 15, o: 0 }), s > 0);

  R.buildCat = function (O, row) {
    const K = []; for (const s of [-1, 1]) for (const w of [[[0.300, -0.085, 0.300], [0.470, -0.040, 0.250], [0.640, -0.052, 0.170]], [[0.305, -0.118, 0.295], [0.480, -0.112, 0.250], [0.655, -0.140, 0.170]], [[0.295, -0.150, 0.290], [0.455, -0.178, 0.245], [0.610, -0.230, 0.165]]]) K.push(kumis(s, ...w));
    O.ktHead = G.merge([G.sdf(kepala, [-0.62, -0.44, -0.46], [0.62, 0.52, 0.50], 0.0245, (p) => ({ m: 1, ao: M.lerp(0.82, 1, M.smooth(-0.38, -0.15, p[1])) })), G.sdf(hidung, [-0.07, -0.16, 0.35], [0.07, -0.06, 0.44], 0.0098, () => ({ m: 6, o: 0.35 })), ...K]);
    O.ktEar = G.sdf(telinga, [-0.21, -0.20, -0.11], [0.21, 0.33, 0.13], 0.0165, (p) => ({ m: 3, ao: M.lerp(0.82, 1, M.smooth(-0.08, 0.06, p[1])) }));
    const wB = (z) => M.smooth(0.10, -0.11, z); O.ktBody = G.sdf(badan, [-0.33, 0.10, -0.46], [0.33, 0.86, 0.42], 0.0245, (p) => ({ m: 2, w: wB(p[2]), ao: M.lerp(0.74, 1, M.smooth(0.17, 0.36, p[1])) }));
    // kalung biru dengan lonceng emas; waktu berkostum ditambah kain segitiga bermotif
    const nk = (a, r, y) => [sin(a) * r, y + 0.040 * -cos(a), 0.140 + cos(a) * r * 0.95], kalung = () => G.param((u, v) => { const a = u * PI * 2, b = v * PI * 2; return nk(a, 0.210 + cos(b) * 0.017, 0.590 + sin(b) * 0.027); }, 48, 12, true, () => ({ m: 10, o: 0.7 }), true);
    const lonceng = (z) => G.sdf((p) => { const c = [0, 0.520, z]; let d = S.sph(p, c, 0.052); d = sm(d, S.sph(p, [0, 0.572, z - 0.006], 0.016), 0.012); return sx(d, -Math.max(abs(p[0]) - 0.034, abs(p[1] - 0.503) - 0.006, 0.020 - (p[2] - z)), 0.006); }, [-0.075, 0.45, z - 0.075], [0.075, 0.61, z + 0.075], 0.0125, () => ({ m: 14, o: 0.6 }));
    O.ktKalung = G.merge([kalung(), lonceng(0.375)]);
    O.ktSyal = G.merge([kalung(), lonceng(0.405), G.param((u, v) => { const k = u * 2 - 1, a = k * 1.45, L = 0.205 * Math.pow(Math.max(1 - abs(k), 0), 0.82) + 0.010, r = 0.224 + 0.062 * sin(Math.min(v * L / 0.205, 1) * 1.8); return nk(a, r, 0.584 - v * L); }, 36, 14, false, (p, n, u, v) => ({ m: 11, c: [abs(u * 2 - 1), v, 0], o: 0.7 }), true)]);
    O.ktPaw = G.sdf(telapak, [-0.12, -0.11, -0.11], [0.12, 0.08, 0.15], 0.0150, () => ({ m: 5, o: 0.8 }));
    const k = C.skala; O.rowCatLeg = row; row += 4; O.ktLeg = G.ropes([0, 1, 2, 3].map((i) => ({ row: O.rowCatLeg + i, segs: 14, sides: 12, id: i, w: (t) => k * ((i > 1 ? 0.098 : 0.080) - (i > 1 ? 0.036 : 0.016) * M.smooth(0, 0.55, t) + 0.006 * M.smooth(0.8, 1, t)), th: (t) => k * ((i > 1 ? 0.106 : 0.082) - (i > 1 ? 0.042 : 0.018) * M.smooth(0, 0.55, t) + 0.006 * M.smooth(0.8, 1, t)) })));
    const tw = (t) => k * ((0.050 + 0.034 * M.smooth(0.08, 0.72, t)) * (1 + 0.05 * sin(t * 44) * M.smooth(0.2, 0.5, t)) * Math.sqrt(Math.max(1 - Math.pow(Math.max(t - 0.84, 0) / 0.16, 2), 0)) + 0.0008); O.rowCatTail = row++; O.ktTail = G.ropes([{ row: O.rowCatTail, segs: 60, sides: 14, id: 0, w: tw, th: tw }]);
    O.ktWol = G.merge([G.sdf((p) => S.sph(p, [0, 0, 0], 0.122), [-0.155, -0.155, -0.155], [0.155, 0.155, 0.155], 0.022, () => ({ m: 12 })), G.param((u, v) => { const b = v * 2 * PI, t = u, x = 0.09 + 0.30 * t, y = -0.105 + 0.030 * sin(t * 9) * (1 - t), z = 0.05 + 0.06 * sin(t * 6); return [x, y + sin(b) * 0.0105, z + cos(b) * 0.0105]; }, 22, 6, false, () => ({ m: 16, o: 0.5 }), true)]);
    // kardus terbuka: dinding tebal dan empat tutup yang terlipat ke luar
    const dinding = (p) => { const l = S.box(p, [0, 0.150, 0], [0.330, 0.150, 0.270], 0.012), d = S.box(p, [0, 0.185, 0], [0.306, 0.172, 0.246], 0.008); return Math.max(l, -d); }, tutup = (a, w, x, z) => { const m = M.trs([x, 0.296, z], 0, a, 0), t = G.sdf((p) => S.box(p, [0, 0, 0.082], [w, 0.0095, 0.082], 0.006), [-w - 0.03, -0.03, -0.02], [w + 0.03, 0.03, 0.19], 0.0260, () => ({ m: 17, o: 0.7 })); return G.transform(t, M.matMul(m, M.trs([0, 0, 0], 0.42, 0, 0))); };
    O.ktKotak = G.merge([G.sdf(dinding, [-0.37, -0.03, -0.31], [0.37, 0.33, 0.31], 0.0300, () => ({ m: 17 })), tutup(0, 0.318, 0, 0.262), tutup(PI, 0.318, 0, -0.262), tutup(PI / 2, 0.258, 0.322, 0), tutup(-PI / 2, 0.258, -0.322, 0)]);
    O.ktIkan = G.sdf((p) => { let d = S.ell(p, [0, 0, 0], [0.130, 0.062, 0.034]); d = sm(d, cap(p, [-0.115, 0, 0], [-0.185, 0.050, 0], 0.016, 0.013), 0.025); d = sm(d, cap(p, [-0.115, 0, 0], [-0.185, -0.050, 0], 0.016, 0.013), 0.025); return sm(d, S.ell(p, [0.005, 0.058, 0], [0.045, 0.024, 0.012]), 0.02); }, [-0.23, -0.10, -0.06], [0.16, 0.11, 0.06], 0.0135, () => ({ m: 18, o: 0.7 }));
    O.ktTongkat = G.sdf((p) => cap(p, [0, -0.16, 0], [0, 0.62, 0], 0.016, 0.012), [-0.04, -0.20, -0.04], [0.04, 0.66, 0.04], 0.0135, () => ({ m: 19, o: 0.7 }));
    O.ktBulu = G.sdf((p) => { let d = 9; for (const a of [-0.55, -0.28, 0, 0.28, 0.55]) d = sm(d, cap(p, [0, 0, 0], [sin(a) * 0.17, -cos(a) * 0.19, abs(a) * 0.05], 0.020, 0.006), 0.022); return sm(d, S.sph(p, [0, 0.008, 0], 0.026), 0.012); }, [-0.15, -0.24, -0.06], [0.15, 0.06, 0.09], 0.0135, () => ({ m: 20, o: 0.6 }));
    O.rowTali = row++; O.ktTali = G.ropes([{ row: O.rowTali, segs: 20, sides: 5, id: 9, w: () => 0.0065, th: () => 0.0065 }]);
    return row;
  };

  if (!R.Rona) return;
  const P2 = R.Rona.prototype;
  // Konteks kucing: semua milik Rona tetap terbaca lewat pewarisan, yang diganti hanya sendi, ekor, ukuran, dan bentuknya. Fungsi husky lalu dipakai apa adanya
  P2.catInit = function () {
    const K = this.kc = Object.create(this), g = this.G; K.mats = {}; K.show = { dog: 0 }; K.DH = C; K.DK = C.skala; K.DF = 'kucing'; K.DN = 'kucing'; K.O = Object.assign(Object.create(this.O), { rowDogLeg: this.O.rowCatLeg, rowDogTail: this.O.rowCatTail });
    K.G = Object.assign(Object.create(g), { dgHead: g.ktHead, dgEar: g.ktEar, dgBody: g.ktBody, dgScarf: g.ktKalung, dgPaw: g.ktPaw, dgLeg: g.ktLeg, dgTail: g.ktTail, dgBall: g.ktWol }); this.show.cat = 0; this.dogInit.call(K);
  };
  P2.catSync = function (row) { P2.dogSync.call(this.kc, row); };
  // tali tongkat bulu: melengkung dari ujung tongkat ke bulunya. Titiknya dipasang waktu tongkatnya dihitung
  P2.catBulu = function (ujung, bulu) { const n = 6, L = this.taliP || (this.taliP = []); for (let i = 0; i < n; i++) { const t = i / (n - 1); L[i] = [M.lerp(ujung[0], bulu[0], t), M.lerp(ujung[1], bulu[1], t) - 0.10 * sin(PI * t), M.lerp(ujung[2], bulu[2], t)]; } this.put(this.O.rowTali, L, [0, 0, 1]); };
  P2.catItems = function (add) { const K = this.kc; K.show.dog = this.show.cat; K.G.dgScarf = this.kos ? this.G.ktSyal : this.G.ktKalung; P2.dogItems.call(K, add);
    const I = K.dogI, ln = [0.17, 0.24, 0.45, 1], a = { alpha: this.show.cat, free: true }, ck = [0.36, 0.22, 0.12, 1]; if (this.show.cat > 0.01 && I.kotak > 0.02) { const k = I.kotak * 1.02, p = I.kat; add(this.G.ktKotak, 'kucing', { b0: M.scaleM(M.trs([p[0], p[1], p[2]], 0, I.kyaw || 0, 0), k, k * (0.6 + 0.4 * I.kotak), k), line: ck, cast: true, ...a }); }
    if (this.ikan) add(this.G.ktIkan, 'kucing', { b0: this.ikan, line: ln, cast: true }); if (this.tongkat) { add(this.G.ktTongkat, 'kucing', { b0: this.tongkat, line: ck, cast: true }); add(this.G.ktTali, 'kucing', { misc: [3, 0, 0, 0], cast: false }); add(this.G.ktBulu, 'kucing', { b0: this.buluM, line: ln, cast: true }); } };
  P2.catExtent = function (s) { this.kc.show.dog = this.show.cat; P2.dogExtent.call(this.kc, s); const I = this.kc.dogI; const h = this.kc.mats.gH; if (h && this.show.cat > 0.01) for (const q of [-0.66, 0.66]) s([h[0] * q - h[4] * 0.14 + h[8] * 0.17 + h[12], h[1] * q - h[5] * 0.14 + h[9] * 0.17 + h[13], h[2] * q - h[6] * 0.14 + h[10] * 0.17 + h[14]], 0.11); /* ujung kumisnya */ if (this.show.cat > 0.01 && I.kotak > 0.02) s([I.kat[0], I.kat[1] + 0.24, I.kat[2]], 0.58); if (this.tongkat) { s([this.tongkat[12], this.tongkat[13], this.tongkat[14]], 0.70); s([this.buluM[12], this.buluM[13], this.buluM[14]], 0.26); } if (this.ikan) s([this.ikan[12], this.ikan[13], this.ikan[14]], 0.24); };
  P2.catSolve = function (at, q, wag) { this.kc.show.dog = this.show.cat; this.dogSolve.call(this.kc, at, q, wag); };
  P2.catReset = function () { this.dogReset.call(this.kc); };
})();
