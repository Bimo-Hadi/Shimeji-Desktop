// Salju, husky kecil: bentuk, sendi, dan cara menggambarnya. Satuan sama dengan Rona; menghadap +z, lantai y = 0.
(function () {
  'use strict';
  const M = R.M, G = R.Mesh, S = G.S, sm = S.smin, sx = S.smax, cap = S.cap;
  const H0 = R.DogDim = { hip: [0, 0.420, -0.205], mid: [0, 0.440, 0], neck: [0, 0.640, 0.205], head: [0, 0.285, 0.085], ear: [0.290, 0.258, -0.030], sh: [0.172, 0.365, 0.170], th: [0.185, 0.365, -0.205], l1: 0.172, l2: 0.172, ank: 0.070, tail: [0, 0.535, -0.375], seg: 0.100, tailN: 10, mouth: [0, -0.262, 0.372], neckC: [0, 0.632, 0.180], sc: [-0.06, -0.02, 0.92, 0.32] };
  const WH = M.hex('#ffffff'), INK = M.hex('#16203f');

  // ---------- bentuk ----------
  // jumbai pipi: enam ujung bulu di tiap sisi, dari bawah telinga sampai dagu
  const TUFT = [[24, 0.262, 0.345, 0.070], [2, 0.268, 0.372, 0.078], [-20, 0.262, 0.385, 0.080], [-42, 0.252, 0.372, 0.078], [-63, 0.240, 0.345, 0.072], [-84, 0.225, 0.312, 0.064]].map(([a, r0, r1, w]) => { const b = a * Math.PI / 180, c = (a - 13) * Math.PI / 180; return [[0.185 + Math.cos(b) * r0 * 0.93, -0.135 + Math.sin(b) * r0 * 0.80, 0.020], [0.185 + Math.cos(c) * r1 * 0.93, -0.135 + Math.sin(c) * r1 * 0.80, -0.085], w]; });
  const headF = (p) => {
    const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(p, [0, 0.030, -0.020], [0.452, 0.372, 0.375]);
    d = sm(d, S.ell(q, [0.180, -0.140, 0.045], [0.298, 0.232, 0.288]), 0.12); d = sm(d, S.ell(p, [0, -0.108, 0.318], [0.150, 0.104, 0.128]), 0.085); d = sm(d, S.ell(p, [0, -0.225, 0.250], [0.178, 0.126, 0.148]), 0.080);
    for (const t of TUFT) d = sm(d, cap(q, t[0], t[1], t[2], 0.009), 0.042);
    d = sm(d, cap(p, [0.000, 0.315, 0.110], [0.040, 0.455, 0.190], 0.085, 0.013), 0.06); d = sm(d, cap(p, [-0.070, 0.310, 0.105], [-0.095, 0.420, 0.180], 0.070, 0.012), 0.05); d = sm(d, cap(p, [0.085, 0.312, 0.085], [0.145, 0.405, 0.145], 0.064, 0.011), 0.05);
    return d;
  };
  const noseF = (p) => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(p, [0, -0.052, 0.436], [0.058, 0.039, 0.036]); d = sm(d, S.ell(p, [0, -0.077, 0.434], [0.026, 0.022, 0.026]), 0.028); return sx(d, -S.sph(q, [0.027, -0.060, 0.473], 0.012), 0.007); };
  const earF = (p) => { const z = p[2] / 0.44; let d = cap([p[0], p[1], z], [0, 0.000, 0], [0.006, 0.212, 0.02], 0.168, 0.060); d = sx(d, -cap([p[0], p[1], (p[2] - 0.078) / 0.50], [0, 0.015, 0], [0, 0.180, 0.0], 0.122, 0.036), 0.016); return d * 0.55; };
  const bodyF = (p) => {
    const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ell(p, [0, 0.455, 0.120], [0.288, 0.282, 0.245]);
    d = sm(d, S.ell(p, [0, 0.420, -0.050], [0.268, 0.238, 0.270]), 0.12); d = sm(d, S.ell(p, [0, 0.420, -0.200], [0.282, 0.258, 0.218]), 0.12); d = sm(d, cap(p, [0, 0.54, 0.165], [0, 0.70, 0.205], 0.235, 0.215), 0.10);
    d = sm(d, S.ell(q, [0.190, 0.335, -0.205], [0.120, 0.165, 0.150]), 0.06); d = sm(d, S.ell(q, [0.175, 0.350, 0.165], [0.098, 0.140, 0.112]), 0.06);
    // rumbai dada berlapis, lalu perut, paha, tengkuk
    for (const t of [[[0, 0.535, 0.335], [0.004, 0.335, 0.432], 0.105], [[0.100, 0.545, 0.308], [0.112, 0.372, 0.398], 0.095], [[0.185, 0.560, 0.235], [0.225, 0.415, 0.300], 0.088], [[0.055, 0.430, 0.330], [0.058, 0.255, 0.372], 0.082], [[0.080, 0.262, 0.02], [0.085, 0.165, -0.050], 0.062], [[0.060, 0.258, -0.11], [0.062, 0.170, -0.170], 0.056], [[0.215, 0.365, -0.285], [0.258, 0.252, -0.378], 0.080], [[0.165, 0.480, -0.305], [0.198, 0.392, -0.432], 0.080], [[0.198, 0.700, 0.130], [0.285, 0.600, 0.050], 0.084]]) d = sm(d, cap(q, t[0], t[1], t[2], 0.008), 0.042);
    return d;
  };
  const pawF = (p) => { let d = S.ell(p, [0, -0.012, 0.024], [0.088, 0.066, 0.108]); for (const x of [-0.050, 0, 0.050]) d = sm(d, S.ell(p, [x, -0.026, 0.104 - Math.abs(x) * 0.35], [0.033, 0.035, 0.036]), 0.022); return sx(d, -(p[1] + H0.ank), 0.014); };

  R.buildDog = function (O, row) {
    O.dgHead = G.merge([G.sdf(headF, [-0.62, -0.46, -0.46], [0.62, 0.52, 0.52], 0.0245, (p) => ({ m: 1, ao: M.lerp(0.80, 1, M.smooth(-0.40, -0.16, p[1])) })), G.sdf(noseF, [-0.10, -0.13, 0.37], [0.10, 0.02, 0.51], 0.0115, () => ({ m: 6, o: 0.5 }))]);
    O.dgTongue = G.param((u, v) => { const a = u * Math.PI * 2, k = v, w = 0.060 * Math.sqrt(Math.max(1 - Math.pow(Math.max(k - 0.55, 0) / 0.45, 2), 0)) + 0.002, c = Math.cos(a), s = Math.sin(a); return [c * w, s * 0.014 * (k > 0.97 ? 0.6 : 1) + (s > 0 ? -0.010 * Math.exp(-c * c * 14) : 0), 0.200 * k - 0.02]; }, 22, 16, true, (p, n, u, v) => ({ m: 8, w: M.smooth(0.22, 0.60, v), o: 0.35 }), false);
    O.dgEar = G.sdf(earF, [-0.23, -0.20, -0.12], [0.23, 0.32, 0.14], 0.0165, (p, n) => ({ m: 3, ao: M.lerp(0.80, 1, M.smooth(-0.08, 0.06, p[1])) }));
    const wB = (z) => M.smooth(0.11, -0.12, z);
    // bandana biru: pita di leher dan kain segitiga di dada
    const nk = (a, r, y) => [Math.sin(a) * r, y + 0.045 * -Math.cos(a), 0.180 + Math.cos(a) * r * 0.95];
    O.dgBody = G.merge([
      G.sdf(bodyF, [-0.40, 0.10, -0.52], [0.40, 0.96, 0.50], 0.0255, (p) => ({ m: 2, w: wB(p[2]), ao: M.lerp(0.72, 1, M.smooth(0.18, 0.38, p[1])) })),
      G.param((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2; return nk(a, 0.268 + Math.cos(b) * 0.020, 0.638 + Math.sin(b) * 0.036); }, 56, 12, true, () => ({ m: 10, a: 0, o: 0.7 }), true)]);
    O.dgScarf = G.param((u, v) => { const k = u * 2 - 1, a = k * 1.45, L = 0.255 * Math.pow(Math.max(1 - Math.abs(k), 0), 0.82) + 0.012, r = 0.283 + 0.070 * Math.sin(Math.min(v * L / 0.255, 1) * 1.8); return nk(a, r, 0.632 - v * L); }, 40, 16, false, (p, n, u, v) => ({ m: 11, c: [Math.abs(u * 2 - 1), v, 0], o: 0.7 }), true);
    O.dgPaw = G.sdf(pawF, [-0.13, -0.12, -0.13], [0.13, 0.09, 0.18], 0.0155, () => ({ m: 5, o: 0.8 }));
    O.rowDogLeg = row; row += 4; O.dgLeg = G.ropes([0, 1, 2, 3].map((i) => ({ row: O.rowDogLeg + i, segs: 14, sides: 12, id: i, w: (t) => (i > 1 ? 0.112 : 0.100) - (i > 1 ? 0.038 : 0.026) * M.smooth(0, 0.55, t) + 0.006 * M.smooth(0.8, 1, t), th: (t) => (i > 1 ? 0.122 : 0.102) - (i > 1 ? 0.046 : 0.028) * M.smooth(0, 0.55, t) + 0.006 * M.smooth(0.8, 1, t) })));
    const fl = (t) => { const s = t * 6.0, f = s - Math.floor(s); return 1 + 0.13 * (1 - f) * M.smooth(0.05, 0.25, t); }, tw = (t) => (0.055 + 0.098 * Math.pow(Math.sin(Math.PI * Math.min(Math.pow(t, 0.80) * 0.99 + 0.012, 1)), 0.75)) * fl(t) * Math.sqrt(Math.max(1 - Math.pow(Math.max(t - 0.90, 0) / 0.10, 2), 0)) + 0.0008;
    O.rowDogTail = row++; O.dgTail = G.ropes([{ row: O.rowDogTail, segs: 72, sides: 16, id: 0, w: tw, th: tw }]);
    O.dgBall = G.sdf((p) => S.sph(p, [0, 0, 0], 0.125), [-0.16, -0.16, -0.16], [0.16, 0.16, 0.16], 0.022, () => ({ m: 12 }));
    O.dgBone = G.sdf((p) => { const q = [Math.abs(p[0]), Math.abs(p[1]), p[2]]; return sm(cap(p, [-0.13, 0, 0], [0.13, 0, 0], 0.030), S.sph(q, [0.150, 0.034, 0], 0.042), 0.02); }, [-0.22, -0.11, -0.07], [0.22, 0.11, 0.07], 0.0145, () => ({ m: 13 }));
    return row;
  };

  // pose netral; semua gerakan husky berangkat dari sini
  R.DogPose = () => ({ hop: 0, sq: 1, pitch: 0, roll: 0, hip: [0, 0, 0], hr: [0, 0, 0], cr: [0, 0, 0], hd: [0, 0, 0], hp: [0, 0, 0], FL: [-0.165, 0, 0.190], FR: [0.165, 0, 0.190], BL: [-0.185, 0, -0.215], BR: [0.185, 0, -0.215], FLr: 0, FRr: 0, BLr: 0, BRr: 0, earL: 0, earR: 0, earS: 0, tailE: 0.95, tailC: 1, tailY: 0, tailW: 0, jaw: 0, tg: 0, open: 1, hap: 0, gx: 0, gy: 0, brow: 0, blush: 0.5, cv: 1, nose: 0 });

  if (!R.Rona) return;
  const P2 = R.Rona.prototype, LEG = [['FL', -1, 1], ['FR', 1, 1], ['BL', -1, 0], ['BR', 1, 0]];
  P2.dogInit = function () {
    const H = this.DH || H0, kk = this.DK || 1, ph = this.ph; this.dogT = []; for (let i = 0; i < H.tailN; i++) { const t = i / (H.tailN - 1); this.dogT.push(ph.add([2, 0.64 + i * 0.05, -0.45 - i * 0.05], { w: i < 1 ? 0 : 1, k: M.lerp(34, 15, t), z: 0.36, d: 0.7, g: 0.15, a: 0.45, s: 0.06 })); if (i) ph.link(this.dogT[i - 1], this.dogT[i], 0.7, H.seg * kk); }
    { const ids = this.dogT; for (let n = 1; n < ids.length; n++) { const c = ph.nL++; ph.La[c] = ids[n - 1]; ph.Lb[c] = ids[n]; ph.Lr[c] = H.seg * 1.04 * kk; } }
    this.dogG = { a: 0, b: 0 }; this.show.dog = 0; this.dogP = R.DogPose(); this.dogAt = [1.9, 0, 0.5, 0]; this.dogW = 0; this.dogI = { ball: null, bone: 0 }; this.dogTI = Int32Array.from(this.dogT);
  };
  // Hitung semua sendi husky. at = [x, y, z, arah hadap] dalam satuan terhadap telapak Rona
  P2.dogSolve = function (at, q, wag) {
    const H = this.DH || H0, kk = this.DK || 1, m = this.mats, ph = this.ph, T = ph.T, O = this.O, cy = 0.40; this.dogAt = at; this.dogP = q; const T3 = (p, x, y, z) => M.trs(p, x || 0, y || 0, z || 0);
    { const X = at[0], Y = at[1] + 0.8 - R.CY, w = M.smooth(3, 7, Math.hypot(X, Y)); this.dogG.a = X * w; this.dogG.b = Y * w; }
    const up0 = (1 - Math.cos(q.roll)) * 0.235; const root = m.gRoot = M.scaleM(M.matMul(M.matMul(M.scaleM(T3([at[0], at[1] + (q.hop + up0) * kk, at[2]], 0, at[3], 0), kk, kk, kk), T3([0, cy, 0], q.pitch, 0, q.roll)), T3([0, -cy, 0])), 1 / Math.sqrt(q.sq), q.sq, 1 / Math.sqrt(q.sq));
    const h = H.hip, B1 = m.gB1 = M.matMul(M.matMul(root, T3([h[0] + q.hip[0], h[1] + q.hip[1], h[2] + q.hip[2]], q.hr[0], q.hr[1], q.hr[2])), T3([-h[0], -h[1], -h[2]])), d = H.mid, B0 = m.gB0 = M.matMul(M.matMul(B1, T3(d, q.cr[0], q.cr[1], q.cr[2])), T3([-d[0], -d[1], -d[2]]));
    const np = M.pt(B0, H.neck), k = 0.30, hr = M.matMul(root, T3([0, 0, 0], q.hd[0] + k * (q.hr[0] + q.cr[0]), q.hd[1] + k * (q.hr[1] + q.cr[1]), q.hd[2] + k * (q.hr[2] + q.cr[2]))), of = M.dir(root, q.hp); hr[12] = np[0] + of[0]; hr[13] = np[1] + of[1]; hr[14] = np[2] + of[2];
    const Hd = m.gH = M.matMul(hr, T3(H.head)); for (const s of [-1, 1]) { const f = s < 0 ? q.earL : q.earR; m['gE' + (s < 0 ? 'L' : 'R')] = M.matMul(Hd, M.trs([s * H.ear[0], H.ear[1] - 0.02 * f, H.ear[2] - 0.03 * f], -0.10 - f * 1.15, s * (0.30 + 0.25 * f), -s * (0.30 + 0.35 * f + q.earS * 0.7))); }
    { const tg = M.clamp(q.tg, 0, 1), mo = M.clamp(q.jaw, 0, 1), t = H.mouth; m.gJ = Hd; m.gT0 = M.scaleM(M.matMul(Hd, T3([t[0], t[1] + 0.045 - 0.030 * mo, t[2] - 0.055 + 0.045 * tg], 0.55, 0, 0)), 1, 1, 0.55 + 0.65 * tg); m.gT1 = M.matMul(m.gT0, M.matMul(T3([0, 0, 0.060], 0.85, 0, 0.10 * Math.sin(this.time * 9) * tg), T3([0, 0, -0.060]))); }
    const fwd = M.norm(M.dir(root, [0, 0, 1])), side = M.norm(M.dir(B1, [1, 0, 0])); this.dogSide = side;
    // bandana tetap menjuntai di bawah dagu waktu badannya tegak, tidak ikut naik ke dalam kepala
    { const w = M.smooth(0.12, 0.92, -(q.hr[0] + q.cr[0])), c = H.neckC; m.gS = w < 0.001 ? B0 : M.matMul(M.matMul(B0, T3([c[0], c[1] + H.sc[0] * w, c[2] + H.sc[1] * w], H.sc[2] * w, 0, 0)), M.scaleM(T3([-c[0], -c[1], -c[2] * (1 + H.sc[3] * w)]), 1, 1, 1 + H.sc[3] * w)); }
    for (let i = 0; i < 4; i++) { const L = LEG[i], n = L[0], s = L[1], fr = L[2], B = fr ? B0 : B1, a0 = fr ? H.sh : H.th, S1 = M.pt(B, [s * a0[0], a0[1], a0[2]]), f = q[n], air = q[n + 'w'] || 0; let tp = [f[0], f[1] + H.ank, f[2]]; const wr = M.pt(root, tp), wc = air ? M.pt(B, [f[0], f[1] + H.ank, f[2]]) : wr, tgt = air ? M.mix3(wr, wc, air) : wr; const L0 = M.len(M.sub(tgt, S1)), far = M.clamp(L0 / ((H.l1 + H.l2) * kk * 0.995), 1, 1.30), r = R.ik(S1, tgt, H.l1 * far * kk, H.l2 * far * kk, M.dir(fr ? B0 : B1, fr ? [s * 0.10, 0.0, -1] : [s * 0.18, 0.1, 1]));
      const top = M.pt(B, [s * a0[0] * 0.80, a0[1] + 0.06, a0[2]]); this.put(O.rowDogLeg + i, [top, S1, M.mix3(S1, r[0], 0.6), M.mix3(M.mix3(S1, r[1], 0.5), r[0], 0.85), M.mix3(r[0], r[1], 0.5), r[1]], fwd);
      const pm = M.matMul(M.matMul(root, T3([0, 0, 0])), T3([0, 0, 0], q[n + 'r'], s * 0.10, 0)); const sc = Math.hypot(pm[0], pm[1], pm[2]); for (let e = 0; e < 11; e++) if (e % 4 < 3) pm[e] *= kk / sc; pm[12] = r[1][0]; pm[13] = r[1][1]; pm[14] = r[1][2]; m['gP' + i] = pm; }
    // ekor: pangkal naik ke belakang lalu menggulung ke atas punggung; wag = ayunan kiri kanan (rad)
    { let p = M.pt(B1, H.tail), e = q.tailE; const up = M.norm(M.dir(B1, [0, 1, 0])), bk = M.norm(M.dir(B1, [0, 0, -1])), n = H.tailN; for (let i = 0; i < n; i++) { const k3 = this.dogT[i] * 3, t = i / (n - 1); T[k3] = p[0]; T[k3 + 1] = Math.max(p[1], at[1] + 0.075 * kk); T[k3 + 2] = p[2]; const y = (wag || 0) * (0.45 + 0.75 * t) + q.tailY + (q.tailW || 0) * t * (0.8 + 1.4 * t); let v = M.add(M.mul(up, Math.sin(e)), M.mul(bk, Math.cos(e))); v = M.norm(M.add(M.mul(v, Math.cos(y)), M.mul(side, Math.sin(y)))); p = M.mad(p, v, H.seg * kk); e += q.tailC * (0.10 + 0.74 * t); } }
    this.dogC = M.pt(Hd, [0, 0, 0]);
  };
  P2.dogReset = function () { const P = this.ph.P, O = this.ph.O, V = this.ph.V, T = this.ph.T; for (const i of this.dogT) for (let c = 0; c < 3; c++) { const k = i * 3 + c; P[k] = O[k] = T[k]; V[k] = 0; } };
  P2.dogSync = function (row) { if (this.show.dog < 0.01 || !this.mats.gH) return; { const P = this.ph.P, f = this.dogAt[1] + 0.06; for (const i of this.dogT) if (P[i * 3 + 1] < f) P[i * 3 + 1] = f; } row(this.O.rowDogTail, this.dogT, this.dogSide); };
  P2.dogItems = function (add) {
    const G3 = this.G, m = this.mats, a0 = this.show.dog; if (!(a0 > 0.01) || !m.gH) return; const q = this.dogP, ln = [0.17, 0.24, 0.45, 1], fv = this.farView(this.dogG), o = { alpha: a0, free: true }; if (fv) { o.vp = fv; o.cam = this.dogG.cam; } const FU = this.DF || 'fur', KH = this.kos ? this.kos[this.DN || 'husky'] : null, kh = KH ? { defs: 'KOSTUM', k: KH.kain } : null; if (KH) { this.kosTambah(add, KH.topi, m.gH, KH.hias || KH.kain, o); this.kosTambah(add, KH.punggung, m.gB0, KH.hias || KH.kain, { ...o, two: true }); }
    add(G3.dgHead, FU, { b0: m.gH, line: ln, cast: true, misc: [0, q.gx, q.gy, q.open], col: [q.hap, q.blush, q.brow, q.cv], col2: [q.jaw, q.nose, 0, 0], ...o }); if (q.jaw > 0.25 && q.tg > 0.12) add(G3.dgTongue, FU, { b0: m.gT0, b1: m.gT1, line: [0.55, 0.16, 0.22, 1], lw: 0.7, two: true, ...o });
    if (!(KH && KH.tutup)) { add(G3.dgEar, FU, { b0: m.gEL, line: ln, cast: true, col: [0, 0, 0, 0], ...o }); add(G3.dgEar, FU, { b0: m.gER, line: ln, cast: true, col: [1, 0, 0, 0], ...o }); } /* telinganya masuk ke dalam topi */ add(G3.dgBody, FU, { b0: m.gB0, b1: m.gB1, line: ln, cast: true, ...o, ...kh }); add(G3.dgScarf, FU, { b0: m.gS, line: KH ? [0.20, 0.13, 0.22, 1] : [0.10, 0.20, 0.50, 1], two: true, cast: true, ...o, ...kh });
    add(G3.dgLeg, FU, { line: ln, cast: true, misc: [1, 0, 0, 0], ...o }); for (let i = 0; i < 4; i++) add(G3.dgPaw, FU, { b0: m['gP' + i], line: ln, cast: true, ...o }); add(G3.dgTail, FU, { line: ln, cast: true, misc: [2, 0, 0, 0], ...o });
    const it = this.dogI; if (it.ball) { const g = this.ballG || (this.ballG = { a: 0, b: 0 }), w = M.smooth(3, 7, Math.hypot(it.at[0], it.at[1] - R.CY)); g.a = it.at[0] * w; g.b = (it.at[1] - R.CY) * w; const bv = this.farView(g), e = { alpha: a0, free: true }; if (bv) { e.vp = bv; e.cam = g.cam; } add(G3.dgBall, 'fur', { b0: it.ball, line: [0.10, 0.20, 0.50, 1], cast: true, ...e }); } if (it.bone > 0.02) add(G3.dgBone, 'fur', { b0: M.scaleM(M.matMul(m.gH, M.trs([0, -0.215, 0.400], 0, 0, 0)), it.bone, it.bone, it.bone), line: ln, cast: true, ...o });
  };
  P2.dogExtent = function (s) {
    if (!(this.show.dog > 0.01) || !this.mats.gH) return; const m = this.mats, g = this.dogG, S3 = (q, r) => s(this.near(q, 1, g), r), at = (a) => [a[12], a[13], a[14]], P = this.ph.P; S3(at(m.gH), 0.66); if (this.kos) { const KH = this.kos[this.DN || 'husky']; this.kosBatas(S3, KH.topi, m.gH); this.kosBatas(S3, KH.punggung, m.gB0); } if (m.gT1) S3(M.pt(m.gT1, [0, 0, 0.09]), 0.14); S3(at(m.gEL), 0.36); S3(at(m.gER), 0.36); S3(M.pt(m.gB0, [0, 0.58, 0.22]), 0.46); S3(M.pt(m.gB1, [0, 0.50, -0.22]), 0.44); for (let i = 0; i < 4; i++) S3(at(m['gP' + i]), 0.18); for (const i of this.dogT) S3([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], 0.20); if (this.dogI.ball) { const it = this.dogI, w = M.smooth(3, 7, Math.hypot(it.at[0], it.at[1] - R.CY)); s(this.near(at(it.ball), 1, { a: it.at[0] * w, b: (it.at[1] - R.CY) * w }), 0.17); }
  };
})();
