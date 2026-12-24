// Model Rona: semua bentuk dibuat dari rumus, tidak ada berkas gambar. Satuan: jari-jari kepala = 1, lantai y = 0.
(function () {
  'use strict';
  const M = R.M, G = R.Mesh, S = G.S;
  const D = R.Dim = { head: 2.70, neck: 1.76, chest: 1.42, pelvis: 0.86, sx: 0.34, sy: 1.56, hx: 0.185, hy: 0.80, ua: 0.33, fa: 0.33, th: 0.335, sh: 0.335, ank: 0.135 };
  const CREAM = M.hex('#fbfdff'), CREAM2 = M.hex('#e3edfa'), WHITE = M.hex('#ffffff'), INK = M.hex('#24366b'), INK2 = M.hex('#182650'), SKIN = M.hex('#ffe0c9'), WOOD = M.hex('#c98d55'), ROSE = M.hex('#ff9d84');
  R.Col = { CREAM, CREAM2, WHITE, INK, INK2, SKIN, WOOD, ROSE };

  // ---------- kepala ----------
  const headF = (p) => {
    let d = S.smin(S.ell(p, [0, 0.10, -0.05], [0.965, 0.93, 0.94]), S.ell(p, [0, -0.29, 0.13], [0.775, 0.55, 0.745]), 0.42);
    d = S.smin(d, S.sph(p, [0, -0.665, 0.455], 0.215), 0.34);
    return S.smin(d, S.ell(p, [0, -0.375, 0.905], [0.030, 0.034, 0.05]), 0.09);
  };
  R.headF = headF;
  // kedalaman permukaan wajah di (x, y), untuk menempelkan bulu mata 3D dan topeng
  R.faceZ = (x, y) => { let z = 1.3; for (let i = 0; i < 40; i++) { const d = headF([x, y, z]); if (d < 0.0015) break; z -= Math.max(d, 0.002); if (z < 0) return 0; } return z; };
  const HC = R.HC = [0, 0.08, -0.05], RS = [1.045, 1.02, 1.035];
  const AX = M.norm([0, 0.93, -0.30]), FR = M.norm(M.mad([0, 0, 1], AX, -AX[2])), SD = [1, 0, 0];
  const onSkull = (phi, th, off) => { const c = Math.cos(th), s = Math.sin(th), a = Math.cos(phi) * s, b = Math.sin(phi) * s; const d = [AX[0] * c + FR[0] * a + SD[0] * b, AX[1] * c + FR[1] * a + SD[1] * b, AX[2] * c + FR[2] * a + SD[2] * b]; const r = 1 / Math.hypot(d[0] / RS[0], d[1] / RS[1], d[2] / RS[2]) + off; return M.mad(HC, d, r); };
  const spline = (pts, n) => { // Catmull-Rom lalu dibagi rata menurut panjang
    const dense = [], m = pts.length, at = (i) => pts[M.clamp(i, 0, m - 1)];
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < 14; k++) { const t = k / 14, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); dense.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    dense.push(pts[m - 1]); const L = [0]; for (let i = 1; i < dense.length; i++) L.push(L[i - 1] + M.len(M.sub(dense[i], dense[i - 1])));
    const out = [], tot = L[L.length - 1]; let j = 0; for (let i = 0; i < n; i++) { const s = tot * i / (n - 1); while (j < L.length - 2 && L[j + 1] < s) j++; out.push(M.mix3(dense[j], dense[j + 1], M.clamp((s - L[j]) / (L[j + 1] - L[j] || 1), 0, 1))); }
    out.len = tot; return out;
  };
  R.spline = spline;

  // ---------- rambut: daftar helai besar, tiap helai punya jalur sendiri ----------
  const deg = Math.PI / 180;
  function hairLocks() {
    const L = [], rnd = M.rng(20261224), j = (a) => (rnd() - 0.5) * 2 * a;
    const add = (o) => { L.push(Object.assign({ nodes: 8, curv: 0.42, th: 0.055, inner: 0, layer: 0 }, o)); };
    // poni: belah samping, ujungnya diarahkan satu per satu
    const bang = (phi, x, y, z, w, lift, layer) => { const a = phi * deg, rim = onSkull(a * 1.02, 74 * deg, 0.085 + lift); const mid = [M.lerp(rim[0], x, 0.52) * 1.045, M.lerp(rim[1], y, 0.48), M.lerp(rim[2], z, 0.5) + 0.085]; add({ kind: 'bang', layer: layer || 0, w, pts: spline([onSkull(-6 * deg + a * 0.3, 8 * deg, -0.02 + lift * 0.4), onSkull(a * 0.82, 34 * deg, 0.075 + lift), onSkull(a * 0.96, 56 * deg, 0.09 + lift), rim, mid, [x, y, z]], 8), free: 0.50 }); };
    bang(-70, -0.93, -0.10, 0.66, 0.150, 0.00); bang(-55, -0.79, 0.02, 0.86, 0.150, 0.015); bang(-41, -0.60, 0.10, 0.99, 0.150, 0.03); bang(-28, -0.37, 0.06, 1.085, 0.150, 0.04);
    bang(-15, -0.13, -0.08, 1.135, 0.140, 0.055); bang(-7, -0.005, 0.13, 1.15, 0.115, 0.03); bang(0, 0.10, 0.11, 1.14, 0.125, 0.045); bang(12, 0.26, 0.03, 1.125, 0.140, 0.035); bang(25, 0.47, 0.11, 1.065, 0.145, 0.03);
    bang(38, 0.63, 0.04, 0.985, 0.145, 0.02); bang(52, 0.80, 0.00, 0.845, 0.150, 0.01); bang(66, 0.945, -0.14, 0.64, 0.150, 0.00);
    bang(-21, -0.235, 0.155, 1.125, 0.060, 0.085, 1); bang(6, 0.185, 0.17, 1.15, 0.055, 0.080, 1); bang(31, 0.565, 0.19, 1.035, 0.060, 0.065, 1); bang(-48, -0.70, 0.17, 0.95, 0.060, 0.055, 1);
    // jambang di samping pipi, ujungnya masuk ke dagu
    const side = (phi, x, y, z, w, lift) => { const a = phi * deg, rim = onSkull(a, 86 * deg, 0.10 + lift), s = Math.sign(phi); add({ kind: 'side', w, pts: spline([onSkull(a * 0.5, 10 * deg, -0.02 + lift * 0.4), onSkull(a * 0.95, 48 * deg, 0.08 + lift), rim, [rim[0] * 1.03, -0.28, M.lerp(rim[2], z, 0.35) + 0.03], [x + s * 0.13, M.lerp(-0.28, y, 0.62), z + 0.03], [x, y, z]], 8), free: 0.36 }); };
    side(-80, -0.79, -0.97, 0.56, 0.150, 0.005); side(-92, -0.95, -0.80, 0.36, 0.155, 0.00); side(78, 0.80, -0.99, 0.55, 0.155, 0.005); side(91, 0.965, -0.82, 0.34, 0.155, 0.00); side(-86, -0.70, -0.72, 0.70, 0.070, 0.03); side(85, 0.72, -0.70, 0.69, 0.070, 0.03);
    // bob belakang: lapis luar melengkung keluar, lapis dalam warna kontras mengintip di bawah
    const back = (phi, y, flare, w, inner, off, th0) => { const a = phi * deg, r1 = 92 * deg, rim = onSkull(a, r1, 0.095 + off), d = M.norm([Math.sin(a), 0, Math.cos(a) * 1.0]); const cx = 0, cz = -0.08, rr = 1.04 + off; const q = (k, yy) => [cx + d[0] * rr * k, yy, cz + d[2] * rr * k];
      add({ kind: inner ? 'inner' : 'back', inner, w, layer: inner ? 2 : 0, pts: spline([onSkull(a * 0.9, (th0 || 3) * deg, -0.015), onSkull(a, 26 * deg, 0.05 + off * 0.8), onSkull(a, 56 * deg, 0.085 + off), rim, q(1.05 + off * 0.3, -0.36), q(0.95, y + 0.30), q(0.93 + flare * 0.55, y + 0.09), q(0.93 + flare, y + 0.035)], 8), free: 0.34, curl: 1 }); };
    for (let i = 0; i < 15; i++) { const p = 101 + i * (158 / 14); back(p, -0.93 + j(0.055), 0.21 + j(0.05), 0.190, 0, 0.004 + (i % 2) * 0.022); }
    for (let i = 0; i < 13; i++) { const p = 96 + i * (168 / 12); back(p, -1.06 + j(0.04), -0.03 + j(0.05), 0.175, 1, -0.055, 40); }
    for (let i = 0; i < 7; i++) { const p = 108 + i * (144 / 6) + j(5); back(p, -0.70 + j(0.08), 0.33 + j(0.05), 0.095, 0, 0.075); }
    // jambul keriting di puncak kepala, ciri khasnya
    const top = onSkull(24 * deg, 6 * deg, 0.03), c = []; for (let i = 0; i <= 15; i++) { const t = i / 15; if (t < 0.42) { const u = t / 0.42; c.push([top[0] + 0.03 * u + 0.13 * u * u, top[1] + 0.40 * u - 0.03 * u * u, top[2] + 0.12 * u]); } else { const u = (t - 0.42) / 0.58, a = 2.55 - u * 7.4, r = 0.175 * (1 - u * 0.80); c.push([top[0] + 0.305 + Math.cos(a) * r, top[1] + 0.285 + Math.sin(a) * r, top[2] + 0.12 + 0.03 * u]); } }
    add({ kind: 'curl', w: 0.040, th: 0.030, curv: 0, nodes: 15, pts: spline(c, 15), free: 0.05, layer: 0 });
    return L;
  }

  // ---------- pembentuk umum ----------
  const se = (a, n) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / n; return [Math.sign(s) * Math.pow(Math.abs(s), e), Math.sign(c) * Math.pow(Math.abs(c), e)]; };
  const rings = (tab, nu, nv, n, paint) => { // selongsong dari tabel [y, rx, rz, cz]
    const at = (v) => { const f = v * (tab.length - 1), i = Math.min(Math.floor(f), tab.length - 2), t = f - i, g = (k) => tab[M.clamp(k, 0, tab.length - 1)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)); };
    return G.param((u, v) => { const r = at(v), q = se(u * Math.PI * 2, n); return [q[0] * r[1], r[0], q[1] * r[2] + r[3]]; }, nu, nv, true, paint, true);
  };

  R.buildModel = function () {
    const O = {};
    O.head = G.sdf(headF, [-1.1, -1.05, -1.1], [1.1, 1.12, 1.1], 0.045, () => ({ c: SKIN }));
    const yc = (z) => M.lerp(-0.66, 0.52, M.smooth(-0.35, 0.72, z));
    O.scalp = G.sdf((p) => S.smax(S.ell(p, [0, 0.10, -0.05], [1.00, 0.965, 0.975]), yc(p[2]) - p[1], 0.06), [-1.1, -0.8, -1.1], [1.1, 1.12, 1.1], 0.06, () => ({ m: 3, ao: 0.55 }));

    // rambut
    const locks = O.locks = hairLocks(), rope = [], strands = [], rnd = M.rng(99); let row = 0;
    for (const l of locks) {
      l.row = row; const id = (l.inner ? 600 : 0) + row; const curl = l.kind === 'curl';
      const prof = curl ? (t) => (t < 0.1 ? 0.75 + 2.5 * t : 1) * (1 - Math.pow(t, 3) * 0.72) : (t) => { const a = 0.22 + 0.78 * M.smooth(0, 0.34, t), b = t < 0.52 ? 1 : Math.pow(Math.max(1 - Math.pow((t - 0.52) / 0.48, 1.55), 0), 0.92); return a * b; };
      rope.push({ row, segs: curl ? 60 : 22, sides: curl ? 8 : 10, id, curv: l.curv, w: (t) => l.w * prof(t) + 0.002, th: (t) => l.th * (0.55 + 0.45 * prof(t)) * (t > 0.9 ? 1 - (t - 0.9) * 8 : 1) + 0.002 });
      // helai tipis sungguhan di atas tiap helai besar
      const ns = curl ? 0 : l.w < 0.08 ? 4 : 11;
      for (let s = 0; s < ns; s++) { const x = (rnd() * 2 - 1) * 0.94, t0 = 0.10 + rnd() * 0.12, t1 = 0.90 + rnd() * 0.10, sp = (rnd() - 0.5) * 0.10, ww = 0.0065 + rnd() * 0.0055, up = 0.004 + rnd() * 0.014, ph = rnd() * 6.28;
        const map = (t) => t0 + (t1 - t0) * t; strands.push({ row, segs: 16, sides: 3, id: id + 0.37 + s * 0.013, curv: 0, map, w: (t) => ww * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(t * 0.9 + 0.08, 1))) , th: (t) => ww * 0.8 * (1 - t * 0.6), off: (t) => { const m = map(t); return (x * l.w * Math.max(prof(m), 0.10) * 0.96 + sp * Math.pow(m, 5) + 0.006 * Math.sin(m * 9 + ph)) / Math.max(ww * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(t * 0.9 + 0.08, 1))), 1e-4); }, lift: (t) => { const m = map(t), pw = Math.max(prof(m), 0.10); return l.th * (0.55 + 0.45 * pw) * Math.sqrt(Math.max(1 - x * x, 0.05)) - l.curv * x * x * l.w * pw + up; } }); }
      row++;
    }
    O.hair = G.ropes(rope.filter((_, i) => !locks[i].inner)); O.hairIn = G.ropes(rope.filter((_, i) => locks[i].inner)); O.strands = G.ropes(strands); O.rowHair = 0;

    // bulu mata 3D: satu pita lengkung per mata + 5 helai lentik
    const lash = []; O.rowLash = row;
    for (let e = 0; e < 2; e++) { lash.push({ row: row++, segs: 18, sides: 6, id: 0, w: (t) => 0.034 * Math.pow(Math.sin(Math.PI * M.clamp(0.06 + t * 0.90, 0, 1)), 0.7) + 0.004, th: () => 0.0065, off: () => 0.9 }); for (let k = 0; k < 5; k++) lash.push({ row: row++, segs: 7, sides: 5, id: 0, w: (t) => 0.0135 * (1 - t * 0.93), th: (t) => 0.008 * (1 - t * 0.85) }); }
    O.lash = G.ropes(lash);

    // jas lab: badan jas, kerah, kelepak, saku, kancing. Bobot 0 = dada, 1 = panggul
    const wB = (y) => M.smooth(1.42, 0.92, y);
    const CT = [[1.84, 0.205, 0.185, -0.02], [1.76, 0.305, 0.245, -0.02], [1.66, 0.42, 0.31, -0.01], [1.52, 0.490, 0.37, 0], [1.36, 0.512, 0.405, 0.01], [1.20, 0.520, 0.42, 0.015], [1.07, 0.532, 0.432, 0.015], [0.965, 0.545, 0.445, 0.015]];
    const ctAt = (y) => { let i = 0; while (i < CT.length - 2 && CT[i + 1][0] > y) i++; const t = M.clamp((CT[i][0] - y) / (CT[i][0] - CT[i + 1][0]), 0, 1); return [M.lerp(CT[i][1], CT[i + 1][1], t), M.lerp(CT[i][2], CT[i + 1][2], t), M.lerp(CT[i][3], CT[i + 1][3], t)]; };
    const ctZ = (x, y, o) => { const r = ctAt(y); return r[2] + r[1] * Math.pow(Math.max(1 - Math.pow(Math.abs(x) / r[0], 2.25), 0), 1 / 2.25) + (o || 0); };
    const openW = (y) => 0.172 * M.smooth(1.19, 1.80, y);
    const patch = (fx, fy, o, nu, nv, paint) => G.param((u, v) => { const y = fy(u, v), x = fx(u, v); return [x, y, ctZ(x, y, o(u, v))]; }, nu, nv, false, (p, n, u, v) => Object.assign({ w: wB(p[1]) }, paint(p, n, u, v)), true);
    const edge = (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v); return M.smooth(0, 0.10, e); };
    const lapel = (sd) => { const lw = (v) => v < 0.20 ? M.lerp(0.135, 0.150, v / 0.20) : v < 0.27 ? M.lerp(0.150, 0.095, (v - 0.20) / 0.07) : v < 0.30 ? M.lerp(0.095, 0.185, (v - 0.27) / 0.03) : 0.185 * Math.pow(1 - (v - 0.30) / 0.70, 0.75); const m = patch((u, v) => { const y = M.lerp(1.765, 1.20, v), i = openW(y) - 0.006; return sd * (i + (sd > 0 ? u : 1 - u) * (lw(v) + 0.004)); }, (u, v) => M.lerp(1.765, 1.20, v), (u, v) => 0.012 + 0.020 * edge(u, v), 14, 44, () => ({ c: CREAM, m: 12 })); return m; };
    // sisi kiri: u harus tetap berjalan ke +x supaya arah permukaannya benar
    const disc = (x, y, r, z, c, m) => G.sdf((p) => S.ell(p, [x, y, ctZ(x, y, z)], [r, r, r * 0.45]), [x - r * 1.6, y - r * 1.6, ctZ(x, y, z) - r * 1.3], [x + r * 1.6, y + r * 1.6, ctZ(x, y, z) + r * 1.3], r / 3.2, () => ({ c, m, w: wB(y), a: 1 }));
    const pen = (x, y0, y1, r, c) => G.sdf((p) => S.cap(p, [x, y0, ctZ(x, y0, 0.026)], [x + 0.006, y1, ctZ(x, y1, 0.030)], r), [x - 0.05, y0 - 0.04, 0.2], [x + 0.06, y1 + 0.04, 0.5], 0.012, (p) => ({ c: p[1] > y1 - 0.045 ? c : c, m: 2, w: 0 }));
    const collar = G.param((u, v) => { const a = M.lerp(0.50, 2 * Math.PI - 0.50, u), f = Math.cos(a), k = Math.sin(Math.PI * M.clamp(v, 0, 1)); const r = v < 0.45 ? M.lerp(0.250, 0.275, v / 0.45) : M.lerp(0.275, 0.405, (v - 0.45) / 0.55); const y = v < 0.45 ? M.lerp(1.78, 1.885, v / 0.45) : M.lerp(1.885, 1.700 + 0.02 * f, (v - 0.45) / 0.55); return [Math.sin(a) * r, y + 0.035 * -f - 0.02, Math.cos(a) * r * 0.86 - 0.03]; }, 54, 12, false, (p, n, u, v) => ({ c: CREAM, m: 12, ao: v < 0.4 ? 0.72 : 1 }), true);
    O.torso = G.merge([
      rings(CT, 60, 30, 2.25, (p, n, u, v) => ({ c: CREAM, m: 4, w: wB(p[1]), ao: M.lerp(0.6, 1, M.smooth(1.82, 1.56, p[1])) })),
      rings([[1.06, 0.470, 0.385, 0.012], [0.96, 0.470, 0.388, 0.012], [0.86, 0.455, 0.378, 0.01], [0.78, 0.42, 0.35, 0.01]], 48, 8, 2.1, (p) => ({ m: 13, w: wB(p[1]), ao: 0.85 })),
      lapel(1), lapel(-1), collar,
      // saku dada dengan dua pulpen, lalu kartu nama
      patch((u) => M.lerp(0.195, 0.365, u), (u, v) => M.lerp(1.415, 1.245, v) - (Math.abs(u - 0.5) * 0.02) * v, (u, v) => 0.010 + 0.022 * edge(u, v), 14, 12, () => ({ c: CREAM, m: 14 })),
      pen(0.245, 1.32, 1.475, 0.0135, M.hex('#2f72e6')), pen(0.292, 1.32, 1.455, 0.0135, M.hex('#24366b')),
      patch((u) => M.lerp(-0.365, -0.225, u), (u, v) => M.lerp(1.420, 1.235, v), (u, v) => 0.018 + 0.016 * edge(u, v), 16, 18, () => ({ c: WHITE, m: 15 })),
      disc(0, 1.135, 0.021, 0.012, M.hex('#dfe9f8'), 2), disc(0, 1.030, 0.021, 0.012, M.hex('#dfe9f8'), 2),
    ]);
    O.shorts = G.sdf((p) => S.smin(S.smin(S.ell(p, [0, 0.86, 0], [0.37, 0.17, 0.30]), S.cap(p, [-D.hx, 0.82, 0], [-D.hx - 0.01, 0.64, 0], 0.172), 0.08), S.cap(p, [D.hx, 0.82, 0], [D.hx + 0.01, 0.64, 0], 0.172), 0.08), [-0.55, 0.40, -0.45], [0.55, 1.1, 0.45], 0.045, () => ({ c: INK, ao: 0.8 }));

    // lengan baju longgar + manset, lengan, kaki, kaus kaki, semua mengikuti sendi lewat tali
    const limb = []; O.rowLimb = row; const LR = {};
    for (const s of ['aL', 'aR', 'lL', 'lR']) LR[s] = row++;
    O.rows = LR;
    O.sleeve = G.ropes([LR.aL, LR.aR].map((r) => ({ row: r, segs: 26, sides: 18, id: 0, map: (t) => t * 0.90, w: (t) => { const m = t * 0.90; return (0.165 + 0.045 * M.smooth(0.1, 0.8, m) + 0.010 * Math.sin(m * 34) * M.smooth(0.15, 0.5, m)) * (t > 0.965 ? 1 - (t - 0.965) * 9 : 1); }, th: (t) => { const m = t * 0.90; return (0.165 + 0.042 * M.smooth(0.1, 0.8, m) + 0.010 * Math.sin(m * 34 + 0.8) * M.smooth(0.15, 0.5, m)) * (t > 0.965 ? 1 - (t - 0.965) * 9 : 1); } })));
    // manset sarung tangan nitril, melingkar di atas ujung lengan jas
    O.cuff = G.ropes([LR.aL, LR.aR].map((r) => ({ row: r, segs: 12, sides: 18, id: 1, map: (t) => 0.80 + t * 0.215, w: (t) => (t < 0.10 ? 0.146 : M.lerp(0.134, 0.088, M.smooth(0.05, 1, t))) + 0.004 * Math.sin(t * 26), th: (t) => (t < 0.10 ? 0.146 : M.lerp(0.134, 0.088, M.smooth(0.05, 1, t))) + 0.004 * Math.sin(t * 26 + 0.6) })));
    O.leg = G.ropes([LR.lL, LR.lR].map((r) => ({ row: r, segs: 18, sides: 16, id: 0, w: (t) => 0.150 - 0.042 * M.smooth(0, 0.62, t), th: (t) => 0.150 - 0.040 * M.smooth(0, 0.62, t) })));
    O.sock = G.ropes([LR.lL, LR.lR].map((r) => ({ row: r, segs: 26, sides: 16, id: 1, map: (t) => 0.80 + t * 0.20, w: (t) => 0.124 + 0.026 * Math.sin(M.clamp(t * 1.15, 0, 1) * Math.PI) + 0.008 * Math.sin(t * 17) * (t > 0.16 ? 1 : 0) - (t < 0.03 ? 0.02 : 0), th: (t) => 0.124 + 0.026 * Math.sin(M.clamp(t * 1.15, 0, 1) * Math.PI) + 0.008 * Math.sin(t * 17 + 0.5) * (t > 0.16 ? 1 : 0) - (t < 0.03 ? 0.02 : 0) })));

    // tangan
    const hand = (s, open) => (p) => { const q = [p[0] * s, p[1], p[2]]; let d = S.ell(q, [0, -0.085, 0], [0.066, 0.092, 0.092]); const sp = open ? 1.55 : 1.05, L = open ? 0.088 : 0.058, cu = open ? 0.0 : 0.040;
      for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.041; d = S.smin(d, S.cap(q, [0, -0.140, z], [-cu, -0.150 - L * (i === 0 || i === 3 ? 0.82 : 1), z * sp], 0.030, 0.027), 0.022); }
      return S.smin(d, S.cap(q, [0.0, -0.060, 0.065], [-0.014, open ? -0.100 : -0.128, open ? 0.158 : 0.112], 0.031, 0.027), 0.028); };
    const hb = [[-0.14, -0.32, -0.17], [0.14, 0.06, 0.23]];
    O.handL = G.sdf(hand(1, false), hb[0], hb[1], 0.0125, () => ({ c: SKIN })); O.handR = G.sdf(hand(-1, false), hb[0], hb[1], 0.0125, () => ({ c: SKIN }));
    O.openL = G.sdf(hand(1, true), hb[0], hb[1], 0.0125, () => ({ c: SKIN })); O.openR = G.sdf(hand(-1, true), hb[0], hb[1], 0.0125, () => ({ c: SKIN }));

    // sepatu kets tebal
    const shoe = (p) => { const up = S.smin(S.ell(p, [0, -0.015, 0.075], [0.128, 0.098, 0.205]), S.cap(p, [0, -0.01, -0.035], [0, 0.075, -0.05], 0.118, 0.108), 0.07); const sole = S.box(p, [0, -0.092, 0.058], [0.132, 0.045, 0.232], 0.05); return Math.min(S.smax(up, -(p[1] + 0.085), 0.02), sole); };
    O.shoe = G.sdf(shoe, [-0.2, -0.2, -0.28], [0.2, 0.25, 0.36], 0.0165, () => ({ c: CREAM, m: 11 }));

    // rok: dua lapis kain
    O.skirt = G.cloth(112, 24); O.frill = G.cloth(112, 22);
    // ekor
    O.rowTail = row++; O.tail = G.ropes([{ row: O.rowTail, segs: 84, sides: 14, id: 0, w: (t) => 0.150 * Math.pow(1 - t * 0.80, 0.9) * (t > 0.985 ? 0.6 : 1), th: (t) => 0.150 * Math.pow(1 - t * 0.80, 0.9) * (t > 0.985 ? 0.6 : 1) }]);
    O.coat = G.cloth(120, 30);
    // ---------- kacamata lab: bingkai karet, lensa bening, tali elastis melingkari kepala ----------
    const GY = -0.145, gz = (x) => Math.sqrt(Math.max(1.13 * 1.13 - x * x * 1.02, 0.05)) - 0.045; O.GY = GY;
    const g2 = (x, y) => { const ax = Math.abs(x), Y = y - GY; const hw = 0.80, hh = 0.335; let d = (Math.pow(Math.pow(ax / hw, 3.2) + Math.pow(Math.abs(Y) / hh, 3.2), 1 / 3.2) - 1) * hh; const nose = 0.115 - Math.hypot(ax * 0.75, Y + 0.375); return S.smax(d, nose, 0.09); };
    const frame = (p) => { const d2 = g2(p[0], p[1]), s = p[2] - gz(p[0]); const w = Math.abs(d2 + 0.012) - 0.040; return Math.hypot(Math.max(w, 0), Math.max(Math.abs(s) - 0.050, 0)) + Math.min(Math.max(w, Math.abs(s) - 0.050), 0) - 0.020; };
    const lug = (p) => { const ax = Math.abs(p[0]); return S.box([ax, p[1], p[2]], [0.905, GY, 0.60], [0.055, 0.085, 0.085], 0.03); };
    O.goggle = G.merge([G.sdf((p) => S.smin(frame(p), lug(p), 0.05), [-1.05, GY - 0.48, 0.42], [1.05, GY + 0.48, 1.24], 0.028, () => ({ c: M.hex('#3f8cf5'), m: 16 })),
      G.param((u, v) => { const a = M.lerp(1.02, 2 * Math.PI - 1.02, u), b = v * Math.PI * 2, r = 0.017; return [Math.sin(a) * (1.165 + Math.cos(b) * r), GY + Math.sin(b) * 0.066 + 0.02 * -Math.cos(a), Math.cos(a) * (1.150 + Math.cos(b) * r) - 0.02]; }, 72, 14, false, (p, n, u) => ({ c: M.hex('#2459c9'), m: 17 }))]);
    O.lens = G.param((u, v) => { const a = u * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); let R0 = 0.0; { let lo = 0, hi = 1.1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (g2(c * m, GY + sn * m) < -0.03) lo = m; else hi = m; } R0 = lo; } const r = R0 * v, x = c * r, y = GY + sn * r; return [x, y, gz(x) + 0.030 + 0.05 * (1 - v * v)]; }, 64, 10, true, () => ({}), true);
    // ---------- alat lab ----------
    const rev = (prof, nu, nv, paint) => { const pr = R.spline(prof.map((q) => [q[0], q[1], 0]), nv + 1); return G.param((u, v) => { const f = v * nv, i = Math.min(Math.floor(f), nv - 1), t = f - i, a = u * Math.PI * 2, r = M.lerp(pr[i][0], pr[i + 1][0], t), y = M.lerp(pr[i][1], pr[i + 1][1], t); return [Math.sin(a) * r, y, Math.cos(a) * r]; }, nu, nv, true, paint || (() => ({}))); };
    const fl = [[0.001, 0], [0.13, 0.0], [0.172, 0.022], [0.176, 0.055], [0.140, 0.145], [0.085, 0.240], [0.062, 0.290], [0.058, 0.375], [0.074, 0.392]]; O.flask = rev(fl, 34, 30); O.flaskLiq = rev(fl.slice(0, 7).map((q) => [q[0] * 0.90, q[1] * 0.96 + 0.010]).concat([[0.001, 0.300]]), 34, 26);
    const tb = [[0.001, 0], [0.034, 0.010], [0.050, 0.045], [0.052, 0.12], [0.052, 0.34], [0.062, 0.352]]; O.tube = rev(tb, 24, 22); O.tubeLiq = rev(tb.slice(0, 5).map((q) => [q[0] * 0.86, q[1] * 0.95 + 0.008]).concat([[0.001, 0.330]]), 24, 20);
    const BLU = M.hex('#2f72e6'), NAV = M.hex('#24366b');
    O.pipet = G.sdf((p) => { let d = S.cap(p, [0, 0.02, 0], [0, 0.20, 0], 0.040, 0.050); d = S.smin(d, S.box(p, [0, 0.215, 0.045], [0.030, 0.022, 0.055], 0.018), 0.03); d = Math.min(d, S.cap(p, [0, 0.24, 0], [0, 0.31, 0], 0.017)); d = Math.min(d, S.ell(p, [0, 0.325, 0], [0.034, 0.018, 0.034])); d = S.smin(d, S.cap(p, [0, 0.0, 0], [0, -0.15, 0], 0.024, 0.016), 0.02); return Math.min(d, S.cap(p, [0, -0.15, 0], [0, -0.265, 0], 0.017, 0.0065)); }, [-0.09, -0.30, -0.09], [0.09, 0.37, 0.14], 0.0135, (p) => ({ c: p[1] > 0.30 ? BLU : p[1] < -0.145 ? M.hex('#bfe2ff') : (p[1] > 0.055 && p[1] < 0.095) ? BLU : WHITE, m: 2 }));
    O.clip = G.merge([G.sdf((p) => S.box(p, [0, 0, 0], [0.185, 0.245, 0.013], 0.012), [-0.24, -0.30, -0.05], [0.24, 0.30, 0.05], 0.018, () => ({ c: BLU, m: 2 })), G.param((u, v) => [M.lerp(-0.160, 0.160, u), M.lerp(0.195, -0.222, v), 0.0165], 2, 2, false, () => ({ c: WHITE, m: 18 }), true), G.sdf((p) => S.box(p, [0, 0.228, 0.018], [0.070, 0.028, 0.018], 0.012), [-0.12, 0.17, -0.04], [0.12, 0.29, 0.07], 0.014, () => ({ c: M.hex('#c9d6ea'), m: 2 }))]);
    O.magni = G.sdf((p) => Math.min(Math.hypot(Math.hypot(p[0], p[1] - 0.20) - 0.112, p[2]) - 0.017, S.cap(p, [0, 0.075, 0], [0, -0.085, 0], 0.019, 0.025)), [-0.16, -0.14, -0.05], [0.16, 0.36, 0.05], 0.014, (p) => ({ c: p[1] < 0.07 ? NAV : M.hex('#dbe6f6'), m: 2 }));
    O.magLens = G.param((u, v) => { const a = u * Math.PI * 2; return [Math.cos(a) * 0.108 * v, 0.20 + Math.sin(a) * 0.108 * v, 0.018 * (1 - v * v)]; }, 32, 6, true, () => ({}), true);
    // ---------- boneka mini ----------
    const SOFT = M.hex('#ffe3cf'), hairD = (p) => S.smax(S.ell(p, [0, 0.035, -0.02], [0.345, 0.325, 0.335]), -(S.smax(S.ell(p, [0, -0.085, 0.30], [0.285, 0.225, 0.30]), -(p[2] - 0.02), 0.03)), 0.03);
    const dh = (p) => Math.min(S.ell(p, [0, 0, 0], [0.315, 0.29, 0.295]), hairD(p));
    const kepalaBoneka = G.sdf(dh, [-0.42, -0.42, -0.42], [0.42, 0.44, 0.42], 0.022, (p) => { if (hairD(p) < 0.004) return { m: 9, ao: M.lerp(0.75, 1, M.smooth(-0.25, 0.1, p[1])) }; return { c: SOFT, m: 10 }; }); O.dollPolos = kepalaBoneka.idx.length; // tanpa jambul, dipakai waktu bertopi
    O.dollHead = G.merge([kepalaBoneka,
      G.sdf((p) => S.cap(p, [0.02, 0.34, 0], [0.10, 0.45, 0.02], 0.026, 0.02), [-0.1, 0.25, -0.1], [0.2, 0.55, 0.1], 0.016, () => ({ m: 9 })), G.sdf((p) => { const q = [p[0] - 0.135, p[1] - 0.445, p[2] - 0.02]; return Math.hypot(Math.hypot(q[0], q[1]) - 0.042, q[2]) - 0.018; }, [0.02, 0.33, -0.1], [0.26, 0.56, 0.12], 0.012, () => ({ m: 9 }))]);
    O.dollBody = G.sdf((p) => S.smin(S.ell(p, [0, -0.015, 0], [0.150, 0.165, 0.125]), S.cap(p, [0, 0.13, 0], [0, 0.17, 0], 0.07), 0.05), [-0.22, -0.26, -0.2], [0.22, 0.28, 0.2], 0.02, () => ({ c: CREAM, m: 19 }));
    O.dollSkirt = G.param((u, v) => { const a = u * Math.PI * 2, r = 0.125 + 0.115 * v + 0.016 * v * Math.sin(a * 9); return [Math.sin(a) * r, -0.10 - 0.105 * v, Math.cos(a) * r * 0.95]; }, 72, 6, true, () => ({ m: 9 }), true);
    O.dollHand = G.sdf((p) => S.ell(p, [0, 0, 0], [0.056, 0.060, 0.056]), [-0.09, -0.09, -0.09], [0.09, 0.09, 0.09], 0.02, () => ({ c: SOFT, m: 5 }));
    O.dollFoot = G.sdf((p) => S.ell(p, [0, 0, 0.022], [0.068, 0.054, 0.088]), [-0.1, -0.1, -0.1], [0.1, 0.1, 0.16], 0.02, () => ({ c: CREAM2, a: 0.15, m: 5 }));
    O.rowDoll = row; row += 4; O.dollLimb = G.ropes([0, 1, 2, 3].map((i) => ({ row: O.rowDoll + i, segs: 10, sides: 9, id: i < 2 ? 1 : 0, w: (t) => i < 2 ? 0.048 + 0.012 * t : 0.044, th: (t) => i < 2 ? 0.048 + 0.012 * t : 0.044 })));
    O.rowStr = row; row += 5; O.string = G.ropes([0, 1, 2, 3, 4].map((i) => ({ row: O.rowStr + i, segs: 14, sides: 5, id: 0, w: () => 0.0045, th: () => 0.0045 })));
    O.bar = G.merge([G.sdf((p) => S.box(p, [0, 0, 0], [0.26, 0.022, 0.030], 0.018), [-0.32, -0.08, -0.08], [0.32, 0.08, 0.08], 0.016, () => ({ c: WOOD, m: 2 })), G.sdf((p) => S.box(p, [0, 0.022, 0], [0.028, 0.020, 0.21], 0.018), [-0.08, -0.08, -0.27], [0.08, 0.1, 0.27], 0.016, () => ({ c: M.mul(WOOD, 0.93), m: 2 }))]);
    // balon permen karet
    O.ball = G.param((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI; return [Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)]; }, 40, 24, true, () => ({}), true);
    O.rowBal = row++; O.balStr = G.ropes([{ row: O.rowBal, segs: 26, sides: 5, id: 0, w: () => 0.008, th: () => 0.008 }]);
    O.balloon = G.sdf((p) => { const q = [p[0], p[1] + 0.10 * Math.max(-p[1], 0), p[2]]; let d = S.ell(q, [0, 0.04, 0], [0.50, 0.545, 0.50]); return S.smin(d, S.cap(p, [0, -0.50, 0], [0, -0.60, 0], 0.030, 0.062), 0.05); }, [-0.6, -0.75, -0.6], [0.6, 0.7, 0.6], 0.04, () => ({}));
    if (R.buildDog) row = R.buildDog(O, row); // husky
    if (R.buildCat) row = R.buildCat(O, row); // kucing
    if (R.buildSign) R.buildSign(O); // papan pengingat
    O.rowEnd = row; return O;
  };
})();
