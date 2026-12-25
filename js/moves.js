// 1.000.000.000 gerakan Rona. Tiap nomor (0-999.999.999) adalah satu racikan tetap: urutan pose tangan, kuda-kuda, irama badan,
// gerak kepala, ekspresi, ekor, dan tempo. Dikocok seperti tumpukan kartu, jadi tidak terulang sebelum habis.
(function () {
  'use strict';
  const M = R.M, PI = Math.PI, W = R.Moves = { COUNT: 1e9 };
  // Nomor diacak dulu supaya nomor yang berdekatan tidak mirip. Tiap langkahnya bolak-balik satu-satu, jadi tidak ada nomor yang hilang atau kembar.
  // Semua hasil kali di bawah 2^53, jadi tepat.
  W.acak = (id) => { let x = (id * 7654321 + 271828183) % 1e9; x = Math.floor(x / 1e4) + (x % 1e4) * 1e5; x = (x * 8675309 + 577215667) % 1e9; x = Math.floor(x / 1e5) + (x % 1e5) * 1e4; return (x * 6180339 + 141421357) % 1e9; };
  // Pose satu tangan untuk sisi kanan: [x, y, z, telapak terbuka, arah jempol]. Sisi kiri dicerminkan.
  const HAND = {
    turun: [0.57, 1.05, 0.17, 0], pinggang: [0.47, 1.06, 0.24, 0], lambai: [0.95, 1.97, 0.66, 1, [-1, 0, 0.3]], atas: [0.80, 2.24, 0.52, 1, [-1, 0, 0.4]], samping: [1.06, 1.58, 0.28, 1], pipi: [0.58, 1.76, 0.96, 1, [-0.6, 0.6, 0.4]], dagu: [0.24, 1.66, 0.98, 0], dada: [0.14, 1.36, 0.62, 0], punggung: [0.14, 1.02, -0.44, 0],
    tunjuk: [0.70, 1.62, 0.98, 1], hormat: [0.66, 2.06, 0.90, 1, [-0.3, -1, 0.2]], bibir: [0.10, 1.80, 1.08, 0], peluk: [-0.16, 1.40, 0.56, 0], sayap: [0.98, 1.28, 0.02, 1], tinju: [0.42, 1.52, 0.88, 0], mata: [0.52, 1.98, 1.00, 1, [-0.5, 0.7, 0.4]], perut: [0.12, 1.12, 0.58, 0], angkatBahu: [0.86, 1.44, 0.42, 1, [0, 1, 0.2]], rok: [0.66, 0.78, 0.20, 0], silang: [-0.22, 1.24, 0.60, 0],
    lengkung: [0.52, 2.40, 0.30, 1, [-1, 0, 0]], dorong: [0.46, 1.50, 1.06, 1, [0, 1, 0]], tarik: [0.40, 1.30, 0.20, 0], rambut: [0.98, 2.02, 0.24, 1], bisik: [0.72, 1.86, 0.92, 1, [0, 0.4, 1]], tiup: [0.20, 1.74, 1.10, 1, [0, 1, 0.3]], serong: [0.92, 1.86, 0.40, 1], rendah: [0.86, 0.92, 0.30, 1],
    // pose nge-lab
    kocok: [0.56, 1.58, 0.90, 0], angkatTabung: [0.66, 1.98, 0.90, 0], amati: [0.34, 1.86, 1.08, 0], pipet: [0.36, 1.74, 0.94, 0], tuang: [0.40, 1.70, 0.82, 0], catat: [0.18, 1.42, 0.86, 0], benerinKacamata: [0.70, 2.12, 0.84, 1, [-0.4, 0.6, 0.3]], sodorkan: [0.52, 1.46, 1.08, 0],
  };
  const PROP = [[null, null, 8], ['flask', null, 5], ['tube', null, 4], [null, 'tube', 2], ['pipet', 'tube', 4], ['flask', 'tube', 4], [null, 'clip', 3], ['magni', 'tube', 2], ['magni', null, 1], ['pipet', 'flask', 2], ['tube', 'clip', 2]], PSUM = PROP.reduce((a, b) => a + b[2], 0);
  const LAB = ['kocok', 'angkatTabung', 'amati', 'pipet', 'tuang', 'sodorkan', 'serong', 'samping', 'dorong', 'atas'];
  W.LIQ = [[0.22, 0.72, 1], [0.36, 0.86, 1], [0.35, 0.50, 1], [0.40, 0.95, 0.90], [0.62, 0.55, 1], [1, 0.80, 0.30], [0.55, 0.92, 0.45]];
  const HN = Object.keys(HAND);
  // Kuda-kuda: [geser pinggul x, turun, kakiL, kakiR, putar sepatu]
  const STANCE = { tegak: [0, 0, [-0.20, 0, 0.02], [0.20, 0, 0.02]], lebar: [0, -0.10, [-0.36, 0, 0.02], [0.36, 0, 0.02]], silang: [0.05, -0.02, [-0.06, 0, 0.10], [0.10, 0, -0.06]], jinjit: [0, 0.07, [-0.14, 0.06, 0], [0.14, 0.06, 0], 0.75], tekuk: [0, -0.20, [-0.26, 0, 0.04], [0.26, 0, 0.04]], angkatKanan: [-0.10, 0.01, [-0.12, 0, 0], [0.20, 0.30, 0.10], 0, 0.5], angkatKiri: [0.10, 0.01, [-0.20, 0.30, 0.10], [0.12, 0, 0], 0.5, 0], maju: [0, -0.06, [-0.16, 0, 0.26], [0.18, 0, -0.16]], mundur: [0, -0.06, [-0.18, 0, -0.16], [0.16, 0, 0.26]], rapat: [0, 0, [-0.10, 0, 0], [0.10, 0, 0]], jongkok: [0, -0.34, [-0.24, 0, 0.06], [0.24, 0, 0.06]], condong: [0.12, -0.05, [-0.24, 0, 0], [0.30, 0, 0.02]] };
  const SN = Object.keys(STANCE);
  // Irama badan: f(p, k, q) dengan p = fase (radian), k = kuat
  const BODY = {
    goyang: (p, k, q) => { const s = Math.sin(p); q.pel[0] += s * 0.12 * k; q.pr[2] += s * 0.12 * k; q.cr[2] -= s * 0.12 * k; }, pantul: (p, k, q) => { q.pel[1] -= Math.abs(Math.sin(p)) * 0.10 * k; }, pilin: (p, k, q) => { const s = Math.sin(p); q.pr[1] += s * 0.30 * k; q.cr[1] -= s * 0.36 * k; }, pinggul: (p, k, q) => { q.pel[0] += Math.sin(p) * 0.10 * k; q.pel[2] += Math.cos(p) * 0.08 * k; q.pr[2] += Math.sin(p) * 0.12 * k; }, ombak: (p, k, q) => { q.cr[0] += Math.sin(p) * 0.18 * k; q.pr[0] += Math.sin(p - 1.1) * 0.12 * k; q.pel[2] += Math.sin(p - 0.6) * 0.06 * k; },
    getar: (p, k, q) => { const s = Math.sin(p * 4.2); q.cr[2] += s * 0.05 * k; q.pel[0] += s * 0.022 * k; }, lompat: (p, k, q) => { const h = Math.max(Math.sin(p), 0); q.hop += h * 0.28 * k; q.sq = 1 + (h - 0.35) * 0.10 * k; }, ayun: (p, k, q) => { q.roll += Math.sin(p) * 0.10 * k; }, putarKecil: (p, k, q) => { q.yaw += Math.sin(p) * 0.55 * k; }, injak: (p, k, q) => { const s = Math.sin(p); q.fL[1] += Math.max(s, 0) * 0.16 * k; q.fR[1] += Math.max(-s, 0) * 0.16 * k; q.pr[2] += s * 0.06 * k; }, tenang: () => {}, angguk: (p, k, q) => { q.cr[0] += Math.abs(Math.sin(p)) * 0.12 * k; q.pel[1] -= Math.abs(Math.sin(p)) * 0.04 * k; }, tendang: (p, k, q) => { const s = Math.sin(p); if (s > 0) { q.fR[1] += s * 0.14 * k; q.fR[2] += s * 0.30 * k; q.fRr -= s * 0.5; } else { q.fL[1] -= s * 0.14 * k; q.fL[2] -= s * 0.30 * k; q.fLr += s * 0.5; } }, geser: (p, k, q) => { const s = Math.sin(p); q.pel[0] += s * 0.18 * k; q.fL[0] += Math.min(s, 0) * 0.14 * k; q.fR[0] += Math.max(s, 0) * 0.14 * k; },
  };
  const BN = Object.keys(BODY);
  const HEAD = { lurus: () => {}, miring: (p, k, q) => { q.hd[2] += 0.22 * k; }, miringKiri: (p, k, q) => { q.hd[2] -= 0.22 * k; }, angguk: (p, k, q) => { q.hd[0] += Math.abs(Math.sin(p)) * 0.18 * k; }, geleng: (p, k, q) => { q.hd[1] += Math.sin(p) * 0.36 * k; }, goyang: (p, k, q) => { q.hd[2] += Math.sin(p) * 0.20 * k; }, dongak: (p, k, q) => { q.hd[0] -= 0.22 * k; }, tunduk: (p, k, q) => { q.hd[0] += 0.20 * k; }, toleh: (p, k, q) => { q.hd[1] += 0.45 * k; }, tolehKiri: (p, k, q) => { q.hd[1] -= 0.45 * k; }, lingkar: (p, k, q) => { q.hd[0] += Math.sin(p) * 0.12 * k; q.hd[2] += Math.cos(p) * 0.14 * k; } };
  const DN = Object.keys(HEAD);
  const TAIL = [[1, 0.6, 1], [-1, 0.6, 1], [1, 1.3, 1.2], [-1, 1.3, 1.2], [1, 0.1, 0.4], [-1, 0.1, 0.4], [1, 0.9, 1.4], [-1, 0.9, 1.4]];
  const FX = [null, null, null, 'note', 'spark', 'heart', 'star2'];

  // Resep gerakan nomor id. Kunci (tangan kanan x tangan kiri x kuda-kuda x irama badan x kepala x mimik awal x mimik akhir) selalu berbeda antar nomor.
  W.POKOK = [HN.length, HN.length, SN.length, BN.length, DN.length, R.Expr.COUNT, R.Expr.COUNT];
  W.pokok = (id) => { let x = W.acak(id); const o = W.POKOK.map((n, i) => { if (i === 6) return x; const d = x % n; x = Math.floor(x / n); return d; }); o[6] = (o[6] * 11 + o[5] + o[0]) % W.POKOK[6]; return o; };
  W.make = (id) => {
    id = ((Math.floor(id) % W.COUNT) + W.COUNT) % W.COUNT; const r = M.rng(0x51F15E + id * 7919), pk = (a) => a[Math.floor(r() * a.length)]; const n = 2 + Math.floor(r() * 3), ph = []; let sym = r() < 0.45;
    // nomor dipecah jadi pilihan pokok, jadi tiap nomor pasti punya kombinasi pokok sendiri; sisanya (pose lanjutan, alat, tempo, ekor) ikut benih nomornya
    const [i0, i1, s0, b0, d0, e1, e2] = W.pokok(id), hR = HN[i0], hL = HN[i1];
    ph.push([hL, hR, SN[s0]]); for (let i = 1; i < n; i++) { const a = pk(HN); ph.push([r() < 0.5 && sym ? a : pk(HN), a, pk(SN)]); } let pr = r() * PSUM, prop = PROP[0]; for (const e of PROP) { pr -= e[2]; if (pr <= 0) { prop = e; break; } } // tangan yang memegang alat memakai pose nge-lab setelah pose pembuka
    for (let i = 1; i < n; i++) { if (prop[0]) ph[i][1] = pk(LAB); if (prop[1]) ph[i][0] = prop[1] === 'clip' ? 'catat' : pk(LAB); }
    return { id, ph, body: BN[b0], body2: r() < 0.45 ? pk(BN) : null, head: DN[d0], e1, e2, ek: 0.72 + r() * 0.42, es: r() < 0.5 ? -1 : 1, tail: Math.floor(r() * TAIL.length), f: 1.1 + r() * 2.1, k: 0.6 + r() * 0.7, beat: 0.50 + r() * 0.55, yaw: (r() - 0.5) * 0.9, wig: r() < 0.6 ? 0.03 + r() * 0.10 : 0, fx: pk(FX), spin: r() < 0.14 ? (r() < 0.5 ? -1 : 1) : 0, doll: r() < 0.4 ? 1 + Math.floor(r() * 3) : 0, prop: [prop[0], prop[1]], liq: Math.floor(r() * W.LIQ.length), shake: r() < 0.5 ? 0.05 + r() * 0.08 : 0, tilt: (r() - 0.5) * 0.8 };
  };
  W.key = (m) => m.ph.map((p) => p.join('-')).join('|') + '/' + m.body + '/' + m.body2 + '/' + m.head + '/' + m.e1 + '/' + m.e2 + '/' + m.ek.toFixed(2) + '/' + m.es + '/' + m.tail + '/' + m.f.toFixed(2) + '/' + m.spin + '/' + m.prop.join('+');
  W.name = (m) => 'Gerakan ' + (m.id + 1).toLocaleString('id-ID');
  // Kocokan tanpa ulang: langkah tetap yang prima terhadap satu miliar, mulai dari titik acak
  W.deck = () => { const steps = [618033989, 381966011, 271828183, 577215667, 161803399, 754877669, 569840291, 314159263]; let i = Math.floor(Math.random() * W.COUNT), left = W.COUNT, st = steps[Math.floor(Math.random() * steps.length)]; return { next: () => { if (left-- <= 0) { left = W.COUNT - 1; st = steps[Math.floor(Math.random() * steps.length)]; } i = (i + st) % W.COUNT; return i; }, sisa: () => left }; };
  W.length = (m) => m.ph.length * m.beat + 0.55 + (m.spin ? 0.5 : 0);
  // Terapkan gerakan m pada detik t ke pose q
  W.apply = (m, t, q, z) => {
    const n = m.ph.length, i = Math.min(Math.floor(t / m.beat), n - 1), P = m.ph[i], S = STANCE[P[2]], HL = HAND[P[0]], HR = HAND[P[1]], p = t * m.f * PI * 1.35, w = m.wig * Math.sin(p * 2);
    q.hL = [-HL[0], HL[1] + w, HL[2]]; q.hR = [HR[0], HR[1] - w * (m.id % 2 ? 1 : -1), HR[2]]; q.oL = HL[3]; q.oR = HR[3]; q.thL = HL[4] ? [-HL[4][0], HL[4][1], HL[4][2]] : null; q.thR = HR[4] || null;
    if (m.prop[0] || m.prop[1]) { q.itR = m.prop[0]; q.itL = m.prop[1]; q.liq = W.LIQ[m.liq]; const sh = m.shake * Math.sin(p * 5); if (m.prop[0]) { q.oR = 0; q.thR = null; q.hR[0] += sh; q.hR[1] += Math.abs(sh) * 0.5; q.tiltR = [0, 0, m.prop[0] === 'pipet' || m.prop[0] === 'magni' ? -0.10 : m.tilt * (i / Math.max(n - 1, 1)) + sh * 1.6]; } if (m.prop[1]) { q.oL = 0; q.thL = null; q.tiltL = m.prop[1] === 'clip' ? [-0.40, 0.30, 0.05] : [0, 0, m.tilt * 0.5 - sh]; } }
    q.pel[0] += S[0]; q.pel[1] += S[1]; q.fL = S[2].slice(); q.fR = S[3].slice(); q.fLr = S[4] || 0; q.fRr = S[5] !== undefined ? S[5] : S[4] || 0; q.yaw += m.yaw * (i % 2 ? 1 : 0.4);
    BODY[m.body](p, m.k, q); if (m.body2) BODY[m.body2](p + 0.7, m.k * 0.6, q); HEAD[m.head](p, 1, q);
    const e = R.Expr.list[t < W.length(m) * 0.52 ? m.e1 : m.e2]; if (z.mimic) z.mimic(q, e, m.ek, m.es); if (e.g === 'seram') q.hd[0] += 0.10; else if (e.au[15]) q.hd[0] += 0.08;
    const T = TAIL[m.tail]; q.tail = [T[0], 0, T[1] + Math.sin(p) * 0.25, T[2]]; q.look = 0.55;
    if (m.spin) { const u = M.clamp((t - (n - 1) * m.beat) / 0.75, 0, 1); q.yaw += m.spin * M.smooth(0, 1, u) * 2 * PI; q.spinYaw = 1; }
    const s = Math.sin(p); if (m.doll) { q.dollOff = m.doll === 1 ? [[s * 0.05, 0, 0], [0, 0, 0], [0, Math.max(s, 0) * 0.35, 0.05], [0, Math.max(-s, 0) * 0.35, 0.05], [0, 0, 0], [0, 0, 0]] : m.doll === 2 ? [[0, 0.03, 0], [0, 0.03, 0], [-0.05, 0.34, 0.05], [0.05, 0.34, 0.05], [0, Math.max(s, 0) * 0.14, 0], [0, Math.max(-s, 0) * 0.14, 0]] : [[s * 0.10, 0, 0], [-s * 0.04, 0, 0], [-0.10, 0.14, 0], [0.10, 0.14, 0], [0, 0, 0], [0, 0, 0]]; q.dollYaw = s * 0.4; }
  };
  W.STAT = { tangan: HN.length, alat: PROP.length, kudaKuda: SN.length, badan: BN.length, kepala: DN.length, mimik: R.Expr.COUNT, ekor: TAIL.length };
})();
