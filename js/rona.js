// Rig Rona: menerima pose, menghitung sendi, menjalankan fisika, lalu menyusun daftar gambar.
(function () {
  'use strict';
  const M = R.M, D = R.Dim, C = R.Col;
  const EKOR = 0.127; // panjang satu ruas ekor Rona
  const BIT = { hair: 1, skirt: 2, tail: 4, coat: 8, doll: 16, floor: 256 };
  R.VIEW = 6.4; // tinggi kotak pandang dalam satuan model
  R.CY = 2.36; // tinggi titik tengah kotak pandang
  const FOV = 20 * Math.PI / 180;

  // Warna: akar, tengah, ujung, lapis dalam, aksen baju
  const pal = (...h) => h.map(M.hex);
  R.PALETTES = { // biru putih sebagai warna dasar, dengan beberapa suasana biru
    langit: pal('#2467dc', '#58adff', '#e6f5ff', '#f4f9ff', '#2f72e6'),
    samudra: pal('#173fb0', '#3f8bff', '#dff1ff', '#f3f9ff', '#1f55cf'),
    es: pal('#4c93ea', '#93cdff', '#ffffff', '#ffffff', '#3f86e6'),
    malam: pal('#142a7c', '#3a6be0', '#d5e8ff', '#eaf3ff', '#2348b8'),
    // kilasan warna bunglon saat kaget atau bersin, lalu kembali ke biru putih
    kilat1: pal('#0e7fb8', '#3fd0f2', '#d8fbff', '#ffffff', '#1590c9'), kilat2: pal('#7fa9dc', '#d3e6fb', '#ffffff', '#ffffff', '#8fb6e6'), kilat3: pal('#1c2f8f', '#3f63e0', '#c9dbff', '#ffffff', '#2742b8'),
  };

  const ik = (a, t, l1, l2, hint) => { // dua ruas
    let d = M.sub(t, a), L = M.len(d); const mx = (l1 + l2) * 0.999; if (L > mx) { t = M.mad(a, d, mx / L); d = M.sub(t, a); L = mx; } if (L < 0.05) L = 0.05;
    const dir = M.mul(d, 1 / L), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)); let n = M.sub(hint, M.mul(dir, M.dot(hint, dir))); n = M.len(n) < 1e-4 ? [0, 0, 1] : M.norm(n);
    return [M.add(M.mad(a, dir, x), M.mul(n, h)), t];
  };
  R.ik = ik;

  class Rona {
    constructor(gl, w, h) {
      this.O = R.buildModel(); this.E = new R.Engine(gl, w, h); const G = {}; for (const k in this.O) if (this.O[k] && this.O[k].idx) G[k] = this.E.upload(this.O[k]); this.G = G;
      this.pal = R.PALETTES.langit.map((c) => c.slice()); this.palT = R.PALETTES.langit; this.alpha = 1; this.time = 0;
      this.L = M.norm([-0.46, 0.74, 0.66]); this.mats = {};
      const cd = R.VIEW / 2 / Math.tan(FOV / 2), cy = R.CY; this.cam = [0, cy + 1.75, cd]; const c = M.look(this.cam, [0, cy, 0], [0, 1, 0]); this.cu = [c[1], c[5], c[9]]; this.fa = this.fb = 0; this.vp = M.matMul(M.persp(FOV, 1, cd - 7, cd + 8), c);
      this.lvp = M.matMul(M.ortho(-2.9, 2.9, -2.9, 2.9, 1, 14), M.look(M.mad([0, 2.2, 0], this.L, 7.5), [0, 2.2, 0], [0, 1, 0]));
      this.faceSt = { open: [1, 1], smile: 0, style: '', gx: 0, gy: 0, iris: 1, brow: [0, 0, 0, 0], mouth: 'smile', mo: 0, blush: 0.6, t: 0, browCol: [0.13, 0.27, 0.60], sweat: 0, vein: 0 };
      this.buildPhys(); this.pack(); this.pose = R.restPose(); this.solve(this.pose); this.ph.reset();
    }
    buildPhys() {
      const O = this.O, ph = this.ph = new R.Phys(1500, 5200); this.maxIters = 2;
      // rambut
      this.hairI = []; for (const l of O.locks) { const n = l.pts.length, ids = []; l.rest = l.pts; for (let i = 0; i < n; i++) { const t = i / (n - 1), f = M.clamp((t - l.free) / (1 - l.free), 0, 1), curl = l.kind === 'curl', bang = l.kind === 'bang'; const k = curl ? M.lerp(46, 17, t) : t <= l.free ? 70 : bang ? M.lerp(44, 21, f) : M.lerp(34, l.inner ? 13 : 11.5, f); ids.push(ph.add([l.pts[i][0], l.pts[i][1] + D.head, l.pts[i][2]], { w: i < 2 ? 0 : 1, k, z: curl ? 0.26 : 0.42, d: 0.7, g: curl ? 0.15 : 0.35 * f, a: curl ? 1.1 : 0.25 + 1.0 * f, b: BIT.hair, s: 0.03 })); if (i) ph.link(ids[i - 1], ids[i], 0.9); } l.ids = ids; }
      // rok luar dan renda dalam
      const cloth = (U, V, r0, r1, y0, len, flare, k) => { const g = { U, V, id: [], rest: [] }; for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = i / U * Math.PI * 2, t = j / (V - 1), r = r0 + (r1 - r0) * Math.pow(t, flare), y = y0 - len * Math.pow(t, 1.12), wav = 0.035 * t * Math.sin(a * 8); const p = [Math.sin(a) * (r + wav), y, Math.cos(a) * (r + wav) * 0.90]; g.rest.push(p); g.id.push(ph.add(p, { w: j === 0 ? 0 : 1, k: j === 0 ? 0 : M.lerp(k * 2.4, k, t), z: 0.34, d: 1.1, g: 0.9, a: 1.25 * t, b: BIT.skirt | BIT.floor, s: 0.02, u: 1 })); }
        for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const at = (a, b) => g.id[b * U + ((a % U) + U) % U]; ph.link(at(i, j), at(i + 1, j), 0.75); if (j) { ph.link(at(i, j - 1), at(i, j), 1); ph.link(at(i, j - 1), at(i + 1, j), 0.35); ph.link(at(i + 1, j - 1), at(i, j), 0.35); } if (j) ph.link(at(i, j), at(i + 2, j), 0.12); if (j > 1) ph.link(at(i, j - 2), at(i, j), 0.18); } return g; };
      this.skirt = cloth(30, 7, 0.405, 0.70, 0.835, 0.345, 0.86, 8.0); this.frill = cloth(30, 7, 0.38, 0.62, 0.815, 0.395, 0.9, 7.0); this.rowSkirt = O.rowEnd; this.rowFrill = O.rowEnd + 7; this.rowCoat = O.rowEnd + 14;
      { const U = 28, V = 9, g = this.coat = { U, V, id: [], rest: [] }, a0 = 0.34; for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = M.lerp(a0, 2 * Math.PI - a0, i / (U - 1)), t = j / (V - 1), r = 0.552 + 0.335 * Math.pow(t, 0.92), y = 0.985 - 0.665 * Math.pow(t, 1.03), f = 0.030 * t * Math.sin(a * 7); const p = [Math.sin(a) * (r + f), y, Math.cos(a) * (r + f) * M.lerp(0.825, 0.92, t)]; g.rest.push(p); g.id.push(ph.add(p, { w: j === 0 ? 0 : 1, k: j === 0 ? 0 : M.lerp(13, 4.2, Math.pow(t, 0.7)), z: 0.30, d: 1.0, g: 0.95, a: 1.5 * t, b: BIT.coat | BIT.floor, s: 0.02, u: 1 })); }
        const at = (i, j) => g.id[j * U + i]; for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { if (i < U - 1) ph.link(at(i, j), at(i + 1, j), 0.8); if (j) { ph.link(at(i, j - 1), at(i, j), 1); if (i < U - 1) { ph.link(at(i, j - 1), at(i + 1, j), 0.35); ph.link(at(i + 1, j - 1), at(i, j), 0.35); } if (i < U - 2) ph.link(at(i, j), at(i + 2, j), 0.12); } if (j > 1) ph.link(at(i, j - 2), at(i, j), 0.2); } }
      // ekor
      this.tailN = 14; this.tail = []; for (let i = 0; i < this.tailN; i++) { const t = i / (this.tailN - 1); this.tail.push(ph.add([0, 0.9, -0.4 - t], { w: i < 2 ? 0 : 1, k: M.lerp(24, 10.5, t), z: 0.38, d: 0.6, g: 0.2, a: 0.35, b: i > 2 ? BIT.tail | BIT.floor : 0, s: 0.08 })); if (i) ph.link(this.tail[i - 1], this.tail[i], 0.5, EKOR * (1 - 0.30 * (i - 1) / 13)); }
      // panjang rambut, kain, dan ekor tetap, jadi tidak melar saat dia ditarik atau dilempar
      for (const l of O.locks) ph.chain(l.ids, l.kind === 'curl' ? 1.02 : 1.03); for (const g of [this.skirt, this.frill, this.coat]) for (let i = 0; i < g.U; i++) { const c = []; for (let j = 0; j < g.V; j++) c.push(g.id[j * g.U + i]); ph.chain(c, 1.05); } ph.chain(this.tail, 1.04, (n) => EKOR * (1 - 0.30 * (n - 1) / 13)); // panjangnya sama dengan sambungannya. Kalau tidak, keduanya berebut dan ekornya bergetar
      // boneka: kepala, badan, dua tangan, dua kaki, digantung benang
      const dp = [[0, 0.62, 0], [0, 0.30, 0], [-0.24, 0.30, 0.02], [0.24, 0.30, 0.02], [-0.09, 0.05, 0.02], [0.09, 0.05, 0.02]]; this.dollRest = dp; this.doll = dp.map((p, i) => ph.add([1.5 + p[0], p[1], 0.5 + p[2]], { w: i === 0 ? 0.7 : i === 1 ? 0.8 : 1.3, k: [11, 9, 6.5, 6.5, 7, 7][i], z: 0.30, d: 1.2, g: 1, a: 0.5, b: BIT.doll | BIT.floor, s: [0.28, 0.16, 0.05, 0.05, 0.055, 0.055][i] }));
      const d = this.doll; ph.link(d[0], d[1], 1); for (const q of [[1, 2, 0.225], [1, 3, 0.225]]) ph.link(d[q[0]], d[q[1]], 1, q[2], 1); for (const q of [[1, 4], [1, 5]]) ph.link(d[q[0]], d[q[1]], 0.8, 0.265); ph.link(d[4], d[5], 0.5, 0.17); this.dollHF = [ph.link(d[0], d[4], 0.25, 0.575), ph.link(d[0], d[5], 0.25, 0.575)]; ph.link(d[2], d[3], 0.4, 0.20, 2); ph.link(d[0], d[2], 0.6, 0.27, 2); ph.link(d[0], d[3], 0.6, 0.27, 2);
      this.bal = ph.add([0.6, 4.4, 0.2], { w: 1, k: 5.5, z: 0.35, d: 1.4, g: 0, a: 0.8 });
      this.strA = []; for (let i = 0; i < 5; i++) this.strA.push(ph.add([1.5, 1.5, 0.5], { w: 0 })); this.strL = [0.96, 1.22, 1.22, 1.62, 1.62].map((l, i) => ph.link(this.strA[i], d[[0, 2, 3, 4, 5][i]], 0.9, l, 1));
       this.barM = M.ident(); this.dollBase = null; this.strTo = null; this.strMix = 0; this.strTwist = 0; this.dollFace = { gx: 0, gy: 0, open: 1, mo: 0, hp: 0, dz: 0, bl: 0, cv: 1, br: 0, tr: 0 }; this.show = { doll: 1, bar: 1, mask: 'side', gum: 0, bal: 0 };
      this.maskS = { a: -0.90, y: 0.06, z: 0.02, s: 1.07, f: 0 }; this.hold = { R: { kind: null, s: 0, tilt: [0, 0, 0] }, L: { kind: null, s: 0, tilt: [0, 0, 0] } }; for (const k of ['R', 'L']) Object.assign(this.hold[k], { n: [0, 0], nv: [0, 0], pv: null, vv: [0, 0, 0], c: [0.22, 0.72, 1], c2: [0.62, 0.90, 1], lvl: 0.5 });
      if (this.dogInit) this.dogInit(); if (this.catInit) this.catInit();
    }
    // Ratakan bentuk asal ke larik angka supaya cepat
    pack() {
      const hr = [], hi = [], cr = [], ci = [], sp = [], O = this.O; for (const l of O.locks) { for (let i = 0; i < l.ids.length; i++) { hr.push(l.rest[i][0], l.rest[i][1], l.rest[i][2]); hi.push(l.ids[i]); } sp.push(l.row, l.ids[0], l.ids.length); const o = l.row * this.E.NW * 4 + 60; this.E.nodes[o] = l.ids.length; }
      for (const [g, r] of [[this.skirt, this.rowSkirt], [this.frill, this.rowFrill], [this.coat, this.rowCoat]]) { for (let i = 0; i < g.id.length; i++) { cr.push(g.rest[i][0], g.rest[i][1], g.rest[i][2]); ci.push(g.id[i]); } for (let j = 0; j < g.V; j++) sp.push(r + j, g.id[j * g.U], g.U); }
      this.hR = new Float32Array(hr); this.hI = new Int32Array(hi); this.cR = new Float32Array(cr); this.cI = new Int32Array(ci); this.spec = new Int32Array(sp); this.curl = O.locks.find((l) => l.kind === 'curl');
    }
    // Hitung seluruh sendi dari pose q
    solve(q) {
      const ph = this.ph, m = this.mats, O = this.O;
      const root = m.root = M.scaleM(M.matMul(M.trs([q.x || 0, q.y, q.z || 0], 0, q.yaw, 0), M.trs([0, 0, 0], q.pitch, 0, q.roll)), q.sq[0], q.sq[1], q.sq[0]);
      const pel = M.matMul(root, M.trs([q.pel[0], D.pelvis + q.pel[1], q.pel[2]], q.pelR[0], q.pelR[1], q.pelR[2]));
      m.B1 = M.matMul(pel, M.trs([0, -D.pelvis, 0], 0, 0, 0)); const ch = M.matMul(pel, M.trs([0, D.chest - D.pelvis, 0], q.chR[0], q.chR[1], q.chR[2])); m.B0 = M.matMul(ch, M.trs([0, -D.chest, 0], 0, 0, 0));
      const piv = [0, D.neck + 0.06, -0.03]; const inh = q.inh === undefined ? 0.75 : q.inh, np = M.pt(m.B0, piv), hr = M.matMul(root, M.trs([0, 0, 0], q.head[0] + inh * (q.pelR[0] + q.chR[0]), q.head[1] + inh * (q.pelR[1] + q.chR[1]), q.head[2] + inh * (q.pelR[2] + q.chR[2]))); hr[12] = np[0]; hr[13] = np[1]; hr[14] = np[2]; m.H = M.matMul(hr, M.trs([0, D.head - piv[1], 0.03], 0, 0, 0)); m.hc = M.pt(m.H, R.HC);
      // lengan
      const N = this.E.nodes, NW = this.E.NW; const put = (row, pts, ref, ws) => { const o = row * NW * 4; for (let i = 0; i < pts.length; i++) { N[o + i * 4] = pts[i][0]; N[o + i * 4 + 1] = pts[i][1]; N[o + i * 4 + 2] = pts[i][2]; N[o + i * 4 + 3] = ws ? ws[i] : 1; } N[o + 60] = pts.length; N[o + 61] = ref ? ref[0] : 0; N[o + 62] = ref ? ref[1] : 0; N[o + 63] = ref ? ref[2] : 0; }; this.put = put;
      const fwd = M.norm(M.dir(root, [0, 0, 1])); { const up = M.norm(M.dir(root, [0, 1, 0])), k = 1 - M.smooth(-0.1, 0.35, up[1]), g = ph.cg; g[0] = up[0] * k; g[1] = 1 - k + up[1] * k; g[2] = up[2] * k; } const fRoll = q.roll * M.smooth(0.45, 1.1, Math.abs(q.roll));
      for (const s of [-1, 1]) { const L = s < 0 ? 'L' : 'R', a = q['arm' + L]; const S0 = M.pt(m.B0, [s * (D.sx - 0.07), D.sy + 0.02, -0.01]), S1 = M.pt(m.B0, [s * D.sx, D.sy - 0.03 + (a.sh || 0), -0.01]); const tgt = a.world ? a.p : M.pt(m.B0, a.p); const hint = M.dir(m.B0, a.hint || [s * 0.8, -0.35, -0.55]); const far = M.clamp(M.len(M.sub(tgt, S1)) / (D.ua + D.fa), 1, 1.42); const r = ik(S1, tgt, D.ua * far, D.fa * far, hint);
        put(O.rows['a' + L], [S0, S1, M.mix3(S1, r[0], 0.55), M.mix3(M.mix3(S1, r[1], 0.5), r[0], 0.82), M.mix3(r[0], r[1], 0.45), r[1]], fwd);
        const y = M.norm(M.sub(r[0], r[1])); let z = M.norm(M.dir(m.B0, a.th || [-s * 0.35, 0, 1])); let x = M.norm(M.cross(y, z)); z = M.cross(x, y); m['hand' + L] = M.basis(x, y, z, M.mad(r[1], y, 0.03), 1); m['el' + L] = r[0]; m['wr' + L] = r[1];
        const f = q['foot' + L], hp = M.pt(m.B1, [s * D.hx, D.hy, 0]), an = f.world ? f.p : M.pt(root, [f.p[0], f.p[1] + D.ank, f.p[2]]); const k = ik(hp, an, D.th, D.sh, M.dir(root, f.hint || [s * 0.18, 0.05, 1])); put(O.rows['l' + L], [M.add(hp, [0, 0.05, 0]), hp, M.mix3(hp, k[0], 0.6), M.mix3(M.mix3(hp, k[1], 0.5), k[0], 0.85), M.mix3(k[0], k[1], 0.5), k[1]], fwd);
        const fr = M.matMul(fRoll ? M.matMul(M.trs([0, 0, 0], 0, q.yaw, 0), M.trs([0, 0, 0], 0, 0, fRoll)) : M.trs([0, 0, 0], 0, q.yaw, 0), M.trs([0, 0, 0], f.rx || 0, (f.ry === undefined ? s * 0.16 : f.ry), f.rz || 0)); fr[12] = k[1][0]; fr[13] = k[1][1]; fr[14] = k[1][2]; m['foot' + L] = fr; m['kn' + L] = k[0]; m['an' + L] = k[1]; m['hp' + L] = hp; }
      // sasaran pegas rambut
      const T = ph.T, H = m.H, B = m.B1; R.K.xform(H, this.hR, this.hI, T); R.K.xform(B, this.cR, this.cI, T);
      // ekor: pangkal ke belakang, naik, lalu menggulung menghadap penonton
      const tl = q.tail; let p = [0, 0.93, -0.36]; let d = [tl[0] * 0.3, -0.10, -1]; const seg = EKOR; for (let i = 0; i < this.tailN; i++) { const w = M.pt(B, p), k = this.tail[i] * 3; T[k] = w[0]; T[k + 1] = w[1]; T[k + 2] = w[2]; const t = i / (this.tailN - 1); const a = tl[1] + tl[0] * 1.35 * M.smooth(0, 0.5, t); if (i < 5) d = M.norm(M.mix3(d, [tl[0] * 1.6, -0.12 + tl[2] * 0.45 + i * 0.05, -0.42 + i * 0.12], 0.50)); else { const c = Math.sign(tl[0] || 1) * tl[3] * (0.42 + (t - 0.35) * 1.30); const cs = Math.cos(c), sn = Math.sin(c); d = M.norm([d[0] * cs - d[1] * sn, d[0] * sn + d[1] * cs, d[2] * 0.62 + 0.02]); } p = M.mad(p, d, seg * (1 - 0.30 * t)); }
      // kacamata lab: berputar di poros telinga, dari dahi turun ke mata
      const ms = this.maskS; m.gog = ms.world ? ms.m : M.matMul(H, M.trs([0, ms.y, ms.z], ms.a, 0, 0, ms.s)); m.gogC = M.pt(m.gog, [0, -0.145, 1.10]);
      // alat di tangan: posisi mengikuti telapak, arahnya tegak lurus lantai ditambah kemiringan dari aksi
      const GRIP = { flask: 0.33, tube: 0.25, pipet: 0.10, clip: -0.16, magni: -0.02 }, FILL = { flask: 0.150, tube: 0.190 }; for (const k of ['R', 'L']) { const h = this.hold[k]; if (!h.kind || h.s < 0.02) { h.pv = null; continue; } const pm = M.pt(m['hand' + k], [0, -0.125, 0.035]); const rt = M.matMul(M.trs([0, 0, 0], 0, q.yaw, 0), M.trs([0, 0, 0], h.tilt[0], h.tilt[1], h.tilt[2])); const z3 = h.s * 1.38, im = M.scaleM(rt, z3, z3, z3); im[12] = pm[0]; im[13] = pm[1]; im[14] = pm[2]; m['it' + k] = M.matMul(im, M.trs([0, -GRIP[h.kind], 0], 0, 0, 0));
        if (FILL[h.kind]) { const c = M.pt(m['it' + k], [0, FILL[h.kind] * h.lvl * 1.6, 0]), wx = c[0] + (this.wx || 0), wy = c[1] + (this.wy || 0), dt = this.dtS || 0.016; if (h.pv && dt > 0) { const vx = (wx - h.pv[0]) / dt, vz = (c[2] - h.pv[2]) / dt, ax = M.clamp((vx - h.vv[0]) / dt, -160, 160), az = M.clamp((vz - h.vv[2]) / dt, -160, 160); h.vv = [vx, 0, vz]; const st = (i, a) => { h.nv[i] += (-h.n[i] * 190 - h.nv[i] * 3.4 - a * 1.15) * dt; h.n[i] = M.clamp(h.n[i] + h.nv[i] * dt, -0.75, 0.75); }; st(0, ax * 0.55); st(1, az * 0.55); } h.pv = [wx, wy, c[2]]; const n = M.norm([-h.n[0], 1, -h.n[1]]); h.plane = [n[0], n[1], n[2], M.dot(n, c)]; } }
      // penggerak boneka: palang kayu di tangan, benang ke kepala, tangan, kaki
      const bm = this.barM = q.bar ? q.bar : M.trs([1.5, 1.6, 0.5], 0, 0, 0); const an = [[0, 0.02, 0], [-0.25, 0, 0], [0.25, 0, 0], [0, 0.03, 0.19], [0, 0.03, -0.19]]; for (let i = 0; i < 5; i++) { const w = M.pt(bm, an[i]), k = this.strA[i] * 3; T[k] = w[0]; T[k + 1] = w[1]; T[k + 2] = w[2]; }
      const dy = this.dollYaw || 0, cy = Math.cos(dy), sy = Math.sin(dy), bo = [[0, -0.96, 0], [0, -1.28, 0], [-0.235, -1.27, 0.03], [0.235, -1.27, 0.03], [-0.092, -1.525, 0.02], [0.092, -1.525, 0.02]], bd = this.dollOff, bp = this.dollBase || [bm[12], bm[13], bm[14]]; for (let i = 0; i < 6; i++) { const k = this.doll[i] * 3, a = bo[i], o = bd ? bd[i] : null, x = a[0] + (o ? o[0] : 0), y = a[1] + (o ? o[1] : 0), z = a[2] + (o ? o[2] : 0); T[k] = bp[0] + x * cy + z * sy; T[k + 1] = Math.max(bp[1] + y, i > 3 ? 0.055 : i < 2 ? 0.17 : 0.06); T[k + 2] = bp[2] - x * sy + z * cy; }
      // balon: melayang ke atas, terikat benang ke tangan
      if (this.bal !== undefined) { const h = m.handR, k = this.bal * 3; T[k] = h[12] * 0.55; T[k + 1] = h[13] + 2.35; T[k + 2] = h[14] * 0.3; }
      // benda padat untuk tabrakan
      ph.clearCol(); const hc = M.pt(H, [0, 0.10, -0.05]); ph.capsule(hc, hc, 0.955, BIT.hair); const chn = M.pt(H, [0, -0.38, 0.12]); ph.capsule(chn, chn, 0.66, BIT.hair);
      const c0 = M.pt(m.B0, [0, 1.46, 0]), c1 = M.pt(m.B1, [0, 1.12, 0.0]); ph.capsule(c0, c1, 0.42, BIT.hair | BIT.doll); const h0 = M.pt(m.B1, [0, 0.84, 0]); ph.capsule(h0, h0, 0.36, BIT.skirt | BIT.tail); const h1 = M.pt(m.B1, [0, 0.62, 0.02]); ph.capsule(h1, h1, 0.60, BIT.coat); const h2 = M.pt(m.B1, [0, 0.84, 0]); ph.capsule(h2, h2, 0.47, BIT.coat);
      for (const L of ['L', 'R']) { ph.capsule(m['hp' + L], m['kn' + L], 0.150, BIT.skirt | BIT.tail); ph.capsule(m['kn' + L], m['an' + L], 0.125, BIT.skirt | BIT.tail | BIT.coat); }
    }
    // pasang ulang semua bahan gambar setelah kartu grafis dimulai ulang
    regl(gl) { this.KG = null; const o = this.E, E = this.E = new R.Engine(gl, o.w, o.h); E.nodes.set(o.nodes); this.signDone = null; E.shSize(o.SS); for (const k in this.O) if (this.O[k] && this.O[k].idx) this.G[k] = E.upload(this.O[k]); }
    physics(dt, sub) { this.ph.step(dt, sub || 4, 2); }
    // Salin hasil fisika ke tekstur simpul
    sync() {
      const P = this.ph.P, N = this.E.nodes, NW = this.E.NW, O = this.O; const row = (r, ids, ref) => { const o = r * NW * 4; for (let i = 0; i < ids.length; i++) { const k = ids[i] * 3; N[o + i * 4] = P[k]; N[o + i * 4 + 1] = P[k + 1]; N[o + i * 4 + 2] = P[k + 2]; N[o + i * 4 + 3] = 1; } N[o + 60] = ids.length; N[o + 61] = ref ? ref[0] : 0; N[o + 62] = ref ? ref[1] : 0; N[o + 63] = ref ? ref[2] : 0; };
      const H = this.mats.H, f = M.norm(M.dir(H, [0, 0, 1])); R.K.rows(P, N, NW, this.spec); { const o = this.curl.row * NW * 4 + 60; N[o + 1] = f[0]; N[o + 2] = f[1]; N[o + 3] = f[2]; if ((this.kos && this.kos.rona.tutup === 1) || this.jambul) for (let i = 0; i < 15; i++) N[o - 60 + i * 4 + 3] = 0; } row(O.rowTail, this.tail, M.norm(M.dir(this.mats.root, [0, 0.25, 1])));
      this.lashes(); this.dollSync(row); if (this.dogSync) this.dogSync(row); if (this.catSync) this.catSync(row);
      if (this.show.bal > 0.02) { const k = this.bal * 3, b = [P[k], P[k + 1], P[k + 2]], h = this.mats.handR, a = [h[12], h[13] + 0.05, h[14] + 0.06], up = M.norm(M.mad([0, 1.4, 0], M.sub(b, a), 0.35)), s = this.show.bal; const x = M.norm(M.cross(up, [0, 0, 1])), z = M.cross(x, up); this.balM = M.basis(x, up, z, b, Math.max(s, 0.03)); const e = M.mad(b, up, -0.62 * s), pts = []; for (let i = 0; i < 9; i++) { const t = i / 8, w = Math.sin(Math.PI * t) * 0.10; pts.push([M.lerp(a[0], e[0], t) + w * Math.sin(t * 7 + this.time * 1.5), M.lerp(a[1], e[1], t), M.lerp(a[2], e[2], t) + w * Math.cos(t * 6 + this.time)]); } this.put(O.rowBal, pts, [0, 0, 1]); }
    }
    lashes() { // bulu mata mengikuti kelopak yang sedang berkedip
      const st = this.faceSt, H = this.mats.H, F = R.Face, U = F.U, O = this.O; if (!this.fzc) { this.fzc = new Map(); } const fz = (x, y) => { const k = Math.round(x * 60) * 1000 + Math.round(y * 60); let v = this.fzc.get(k); if (v === undefined) { v = R.faceZ(Math.round(x * 60) / 60, Math.round(y * 60) / 60); this.fzc.set(k, v); } return v; };
      const hide = st.style === 'x' || st.style === 'swirl' || false; for (let e = 0; e < 2; e++) { const s = e ? 1 : -1, u = F.lids(hide ? 0 : st.open[e], st.smile, st.lt || 0)[0], op = M.clamp(st.open[e], 0, 1), dn = 1 - op; const at = (t, out, up) => { const p = F.bz(u, t), x = s * (F.EX + p[0]) / U, y = -(F.EY + p[1]) / U; return M.pt(H, [x, y + up, fz(x, y) + out]); };
        const base = O.rowLash + e * 6, pts = []; for (let i = 0; i < 9; i++) { const t = 0.10 + i / 8 * 0.92; pts.push(at(Math.min(t, 1), 0.012, 0.006)); } const ref = M.norm(M.dir(H, [0, M.lerp(0.80, -0.62, dn), M.lerp(-0.55, -0.60, dn)])); this.put(base, pts, ref, hide ? pts.map(() => 0) : null);
        const sp = [[0.50, 0.050, 0.02], [0.66, 0.064, 0.16], [0.80, 0.076, 0.34], [0.91, 0.084, 0.55], [1.0, 0.078, 0.85]]; for (let k = 0; k < 5; k++) { const q = sp[k], L = q[1], upk = M.lerp(1, -0.75, dn) * (st.smile > 0.5 && dn > 0.5 ? -0.5 : 1); const a = at(q[0], 0.010, 0), dir = M.dir(H, [s * (0.18 + q[2]), 0.72 * upk, 0.55]); const nn = M.norm(dir); const c = M.dir(H, [0, 1, 0]); const pp = []; for (let i = 0; i < 4; i++) { const t = i / 3; pp.push(M.add(M.mad(a, nn, L * t), M.mul(c, 0.018 * t * t * upk))); } this.put(base + 1 + k, pp, M.norm(M.dir(H, [0, 0, 1])), hide ? [0, 0, 0, 0] : null); } }
    }
    dollSync(row) {
      const P = this.ph.P, O = this.O, d = this.doll.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), m = this.mats, yaw = this.dollYaw || 0; const f = [Math.sin(yaw), 0, Math.cos(yaw)];
      let up = M.norm(M.sub(d[0], d[1])), x = M.norm(M.cross(up, f)), z = M.cross(x, up); m.dHead = M.basis(x, up, z, d[0], 1); m.dBody = M.basis(x, up, z, M.mad(d[1], up, 0.03), 1); this.dUp = up;
      { const X0 = d[0][0], Y0 = d[0][1] - R.CY, w = M.smooth(3, 7, Math.hypot(X0, Y0)); this.fa = X0 * w; this.fb = Y0 * w; }
      const nk = (s, y) => M.add(M.add(M.mul(x, s), M.mul(up, y)), d[1]); this.put(O.rowDoll, [nk(-0.09, 0.115), M.mad(M.mix3(nk(-0.09, 0.115), d[2], 0.5), up, -0.02), d[2]], f); this.put(O.rowDoll + 1, [nk(0.09, 0.115), M.mad(M.mix3(nk(0.09, 0.115), d[3], 0.5), up, -0.02), d[3]], f); this.put(O.rowDoll + 2, [nk(-0.065, -0.08), M.mix3(nk(-0.065, -0.08), d[4], 0.5), d[4]], f); this.put(O.rowDoll + 3, [nk(0.065, -0.08), M.mix3(nk(0.065, -0.08), d[5], 0.5), d[5]], f);
      for (let i = 0; i < 2; i++) { m['dHand' + i] = M.basis(x, up, z, d[2 + i], 1); m['dFoot' + i] = M.trs(M.mad(d[4 + i], [0, 1, 0], 0.0), 0, yaw, 0); }
      const sk = Math.min(Math.max(1, 0.98 / (0.009 * this.scr())), 5), sw = [sk, sk, sk, sk, sk, sk, sk]; const st = [0, 2, 3, 4, 5]; for (let i = 0; i < 5; i++) { const k = this.strA[i] * 3, a = [P[k], P[k + 1], P[k + 2]]; let b = d[st[i]]; if (i === 0) b = M.mad(b, up, 0.33); else b = M.mad(b, [0, 1, 0], 0.05); const to = this.strTo, tk = to ? this.strMix : 0; if (tk > 0) b = M.mix3(b, to[i], tk); const tw = this.strTwist || 0; const L = M.len(M.sub(a, b)), sl = Math.max(this.ph.cr[this.strL[i]] - (i === 0 ? 0.33 : 0.05) - L, 0); const pts = [], c = M.mix3([this.barM[12], this.barM[13], this.barM[14]], d[0], 0.5); for (let j = 0; j < 7; j++) { const t = j / 6, w = Math.sin(Math.PI * t), s = tk > 0 ? 0 : w * Math.min(sl * 0.7, 0.35); let px = M.lerp(a[0], b[0], t) + s * 0.35, pz = M.lerp(a[2], b[2], t); if (tw > 0.01) { const e = w * Math.min(tw, 1) * 0.92, an = tw * 5 * t, dx = (px - c[0]) * (1 - e), dz = (pz - c[2]) * (1 - e), cs = Math.cos(an), sn = Math.sin(an); px = M.lerp(px, c[0] + dx * cs - dz * sn, w); pz = M.lerp(pz, c[2] + dx * sn + dz * cs, w); } pts.push(this.near([px, M.lerp(a[1], b[1], t) - s, pz], 1 - t * tk)); } this.put(O.rowStr + i, pts, [0, 0, 1], sw); }
    }
    items() {
      const G = this.G, m = this.mats, P = this.pal, st = this.faceSt, rgba = (c, a) => [c[0], c[1], c[2], a === undefined ? 1 : a], dk = (c, k, w) => [c[0] * k + (w ? w[0] : 0), c[1] * k + (w ? w[1] : 0), c[2] * k + (w ? w[2] : 0), 1];
      const KS = this.kos, KR = KS ? KS.rona : null, KB = KS ? KS.boneka : null, KD = 'KOSTUM', hx = (h) => rgba(M.hex(h)), ko = (k, o) => (KR ? Object.assign({ defs: KD, k }, o) : null);
      const skin = rgba(C.SKIN), skinD = [0.945, 0.665, 0.545, 1], ls = [0.52, 0.235, 0.17, 1], lc = [0.27, 0.33, 0.52, 1], li = [0.05, 0.11, 0.11, 1]; const I = []; const add = (geo, mat, o) => { I.push(Object.assign({ geo, mat }, o)); };
      add(G.head, 'face', { b0: m.H, col: skin, col2: skinD, line: ls, lw: 0.8, cast: true });
      add(G.scalp, 'solid', { b0: m.H, cast: true });
      add(G.lash, 'line', { col: [0.20, 0.085, 0.06, 1], col2: [0.36, 0.17, 0.11, 1], two: true });
      add(G.torso, 'solid', { b0: m.B0, b1: m.B1, misc: [24, KR && KR.sabuk ? KR.sabuk[1] : 0, 0, 1.355], line: lc, cast: true, ...ko(KR && KR.jas, KR && { col: hx(KR.sabuk ? KR.sabuk[0] : '#ffffff'), col2: hx(KR.dalam) }) });
      add(G.shorts, 'solid', { b0: m.B1, cast: true });
      add(G.leg, 'skin', { col: skin, col2: skinD, line: ls, cast: true }); add(G.sock, 'solidrope', { col: KR ? hx(KR.kaus) : rgba(C.CREAM), line: lc, cast: true });
      add(G.shoe, 'solid', { b0: m.footL, line: lc, cast: true, ...ko(KR && KR.sepatu) }); add(G.shoe, 'solid', { b0: m.footR, line: lc, cast: true, ...ko(KR && KR.sepatu) });
      const tl = KR && !KR.sarung, sg = KR && KR.sarung ? M.hex(KR.sarung) : null, gl1 = tl ? C.SKIN : sg || M.mix3(P[1], P[0], 0.22), gl2 = tl ? skinD : sg ? M.mul(sg, 0.70) : M.mix3(P[0], [0.08, 0.14, 0.40], 0.25), glL = tl ? ls : sg ? dk(sg, 0.42) : dk(P[0], 0.5); add(G.sleeve, 'solidrope', { col: rgba(C.CREAM), misc: [3, 0, 0, 0], line: lc, cast: true, ...ko(KR && KR.jas) }); if (tl) add(G.cuff, 'skin', { col: skin, col2: skinD, line: ls, lw: 0.7, cast: true }); else add(G.cuff, 'solidrope', { col: rgba(gl1), misc: [4, 0, 0, 0], line: glL, cast: true });
      add(this.pose.armL.open ? G.openL : G.handL, 'skin', { b0: m.handL, col: rgba(gl1), col2: rgba(gl2), line: glL, lw: 0.7, cast: true }); add(this.pose.armR.open ? G.openR : G.handR, 'skin', { b0: m.handR, col: rgba(gl1), col2: rgba(gl2), line: glL, lw: 0.7, cast: true });
      add(G.frill, 'skirt', { grid: [30, 7, this.rowFrill, 0], misc: [30, 0, 1, 0], col: KR ? hx(KR.renda) : rgba(C.CREAM), clo: [0, 0, 0, 0.05], two: true, a2c: true, cast: true });
      add(G.skirt, 'skirt', { grid: [30, 7, this.rowSkirt, 0], misc: [22, 7, 0, 0], clo: [0.012, 0, 0, 0.05], two: true, a2c: true, cast: true, ...ko(KR && KR.rok) });
      add(G.coat, 'skirt', { grid: [28, 9, this.rowCoat, 1], misc: [22, 7, 2, 0], col: rgba(C.CREAM), clo: [0.010, 0, 0, 0], two: true, line: lc, cast: true, ...ko(KR && KR.jas) });
      add(G.tail, 'tail', { misc: [46, 38, 0, 0], line: dk(P[0], 0.42), cast: true });
      const pt = KR && KR.potong ? (() => { const c = KR.potong, a = M.pt(m.H, [0, c[0], 0]), n = M.norm(M.dir(m.H, [c[2] || 0, 1, -c[1]])); return { defs: 'POTONG', col2: [n[0], n[1], n[2], M.dot(a, n)] }; })() : null;
      add(G.hairIn, 'hair', { a2c: true, two: true, line: [0, 0, 0, 1], cast: true, misc: [0.6, 0, 0, 0], ...pt }); add(G.hair, 'hair', { a2c: true, two: true, line: [0, 0, 0, 1], cast: true, misc: [0, 0.6, 0, 0], ...pt }); if (this.scr() > 32) add(G.strands, 'hair', { a2c: false, two: true, misc: [0, 0.6, 1, 0], ...pt });
      if (KR) this.kosTambah(add, KR.topi, m.H, KR.hias || KR.jas);
      if (this.show.mask !== 'off' && !KR) { add(G.goggle, 'solid', { b0: m.gog, line: dk(P[0], 0.45), cast: true }); add(G.lens, 'lens', { b0: m.gog, blend: true, misc: [0.13, 0.10 + 0.25 * Math.sin(this.time * 0.35), 1, 0] }); }
      for (const k of ['R', 'L']) { const h = this.hold[k]; if (!h.kind || h.s < 0.02 || !m['it' + k]) continue; const b0 = m['it' + k]; if (h.kind === 'flask' || h.kind === 'tube') { add(G[h.kind + 'Liq'], 'liquid', { b0, two: true, col: rgba(h.c), col2: rgba(h.c2), misc: h.plane || [0, 1, 0, 0] }); add(G[h.kind], 'glass', { b0, blend: true, two: true, misc: [h.kind === 'flask' ? 1 : 0, 0, 0, 0] }); } else { add(G[h.kind], 'solid', { b0, line: lc, cast: true }); if (h.kind === 'magni') add(G.magLens, 'lens', { b0, blend: true, misc: [0.20, 0.27, 0.35, 0] }); } }
      if (this.dogItems) this.dogItems(add); if (this.catItems) this.catItems(add); if (this.sign) this.signItems(add);
      if (this.show.doll > 0.01) { const a = { alpha: this.show.doll }, fv = this.farView(), fc = fv ? { vp: fv, cam: this.gF.cam } : {}; Object.assign(a, fc); const F = this.dollFace; add(G.dollHead, 'solid', { n: KB && KB.tutup ? this.O.dollPolos : 0, b0: m.dHead, line: lc, cast: true, misc: [F.gx, F.gy, F.open, F.mo], col: [F.hp, F.dz, F.bl, F.cv], col2: [F.br, F.tr, 0, 0], ...a }); add(G.dollBody, 'solid', { b0: m.dBody, line: lc, cast: true, ...a, ...(KB ? { defs: KD, k: KB.jas, col2: hx(KB.dalam) } : null) }); add(G.dollSkirt, 'solid', { b0: m.dBody, two: true, cast: true, ...a, ...(KB ? { defs: KD, k: KB.rok, col: [1, 1, 1, 0] } : null) }); add(G.dollLimb, 'solidrope', { col: KB ? [KB.jas[0][0], KB.jas[0][1], KB.jas[0][2], 1] : rgba(C.CREAM), misc: [KB ? 6 : 0, 0, 0, 0], line: lc, cast: true, ...a }); if (KB) this.kosTambah(add, KB.topi, m.dHead, KB.hias || KB.jas, a); for (let i = 0; i < 2; i++) { add(G.dollHand, 'solid', { b0: m['dHand' + i], line: lc, ...a }); add(G.dollFoot, 'solid', { b0: m['dFoot' + i], line: lc, ...a, ...(KB ? { defs: KD, k: KB.sepatu || KB.rok } : null) }); } const ab = { alpha: this.show.doll * M.clamp(this.show.bar, 0, 1) }; if (ab.alpha > 0.02) add(G.bar, 'solid', { b0: this.barM, line: [0.38, 0.2, 0.1, 1], ...ab, ...fc }); if (ab.alpha > 0.02) add(G.string, 'line', { blend: true, col: [1, 1, 1, 0.9], col2: [0.92, 0.97, 0.9, 0.85], ...ab }); }
      add(G.head, 'face', { b0: m.H, col: skin, col2: skinD, defs: 'THROUGH', blend: true, through: true, misc: [0.42 * M.smooth(0.25, 0.75, m.H[10]) , 0, 0, 0] });
      if (this.show.bal > 0.02) { const k = this.show.bal; add(G.balloon, 'gum', { b0: this.balM, blend: true, two: false, misc: [0.80, 0, 0, 0], alpha: Math.min(k * 1.5, 1) }); add(G.balStr, 'line', { blend: true, col: [1, 1, 1, 0.95], col2: [0.85, 0.93, 1, 0.95], alpha: Math.min(k * 1.5, 1) }); }
      if (this.show.gum > 0.01) add(G.ball, 'gum', { b0: M.scaleM(this.gumM || M.ident(), 1, 1, 1), blend: true, misc: [0.62, 0, 0, 0] });
      return I;
    }
    // Boneka yang ditarik jauh digambar seolah kamera ada tepat di depannya: ditarik ke tengah, diproyeksikan, lalu digeser kembali di layar.
    // near = titik p dipindah sejajar layar supaya kamera biasa pun melihatnya di tempat yang sama (untuk benang yang menyambung ke Rona)
    near(p, k, g) { const a = (g ? g.a : this.fa) * k, b = (g ? g.b : this.fb) * k; if (!a && !b) return p; const v = this.vp, h = R.VIEW / 2, F = 1 / Math.tan(FOV / 2), P = (x, y, z) => { const w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [(v[0] * x + v[4] * y + v[8] * z + v[12]) / w, (v[1] * x + v[5] * y + v[9] * z + v[13]) / w, w]; }, q = P(p[0], p[1], p[2]), r = P(p[0] - a, p[1] - b, p[2]), dx = (r[0] + a / h - q[0]) * q[2] / F, dy = (r[1] + b / h - q[1]) * q[2] / F, c = this.cu; return [p[0] + dx + c[0] * dy, p[1] + c[1] * dy, p[2] + c[2] * dy]; }
    farView(g) { g = g || this.gF || (this.gF = {}); if (g === this.gF) { g.a = this.fa; g.b = this.fb; } const a = g.a, b = g.b, v = this.vp, h = R.VIEW / 2, o = g.vp || (g.vp = new Array(16)), K = this.crop, m = g.cam || (g.cam = [0, 0, 0]); if (!a && !b) return null; for (let j = 0; j < 16; j += 4) { let x = v[j], y = v[j + 1], z = v[j + 2], w = v[j + 3]; if (j === 12) { x -= a * v[0] + b * v[4]; y -= a * v[1] + b * v[5]; z -= a * v[2] + b * v[6]; w -= a * v[3] + b * v[7]; } x += a / h * w; y += b / h * w; if (K) { x = K[0] * x + K[1] * w; y = K[2] * y + K[3] * w; } o[j] = x; o[j + 1] = y; o[j + 2] = z; o[j + 3] = w; } m[0] = this.cam[0] + a; m[1] = this.cam[1] + b; m[2] = this.cam[2]; return o; }
    // Batas semua yang terlihat dalam NDC kamera penuh: [kiri, bawah, kanan, atas]. Dihitung dari bentuk yang sedang dipakai, jadi tidak ada yang terpotong.
    extent() {
      const e = this.ex || (this.ex = new Float32Array(4)), m = this.mats, v = this.vp, F = 1 / Math.tan(FOV / 2), sh = this.show; e[0] = e[1] = 1e9; e[2] = e[3] = -1e9; if (!this.bI) this.bI = Int32Array.from([...this.hI, ...this.cI, ...this.tail]); R.K.extent(this.ph.P, this.bI, v, 0.17 * F, e);
      const s = (q, r) => { const w = v[3] * q[0] + v[7] * q[1] + v[11] * q[2] + v[15], x = (v[0] * q[0] + v[4] * q[1] + v[8] * q[2] + v[12]) / w, y = (v[1] * q[0] + v[5] * q[1] + v[9] * q[2] + v[13]) / w, k = r * F / w, i = k * Math.sqrt(1 + x * x / F / F) * 1.02, l = k * Math.sqrt(1 + y * y / F / F) * 1.02; if (x - i < e[0]) e[0] = x - i; if (y - l < e[1]) e[1] = y - l; if (x + i > e[2]) e[2] = x + i; if (y + l > e[3]) e[3] = y + l; }, at = (a) => [a[12], a[13], a[14]];
      s(m.hc, 1.32); if (this.kos) { this.kosBatas(s, this.kos.rona.topi, m.H); if (sh.doll > 0.01 && m.dHead) this.kosBatas((q, r) => s(this.near(q, 1), r), this.kos.boneka.topi, m.dHead); } s(m.gogC, 0.85); s(at(m.gog), 1.0); s(M.pt(m.B0, [0, 1.45, 0]), 0.62); s(M.pt(m.B1, [0, 0.8, 0]), 0.62); for (const k of ['L', 'R']) { s(at(m['hand' + k]), 0.32); s(m['el' + k], 0.26); s(at(m['foot' + k]), 0.42); s(m['kn' + k], 0.26); const h = this.hold[k]; if (h.kind && h.s > 0.02 && m['it' + k]) s(at(m['it' + k]), 0.62 * Math.max(h.s, 1) * 1.38); }
      if (sh.doll > 0.01 && m.dHead) { const S = (q, r) => s(this.near(q, 1), r); S(at(m.dHead), 0.62); S(at(m.dBody), 0.40); for (let i = 0; i < 2; i++) { S(at(m['dHand' + i]), 0.14); S(at(m['dFoot' + i]), 0.18); } if (sh.bar > 0.02) S(at(this.barM), 0.40); }
      if (this.dogExtent) this.dogExtent(s); if (this.catExtent) this.catExtent(s); if (this.sign) this.signExtent(s); if (sh.bal > 0.02 && this.balM) s(at(this.balM), 1.0); if (sh.gum > 0.01 && this.gumM) s(at(this.gumM), sh.gum * 1.12 + 0.05); return e; }
    // Arahkan kamera hanya ke satu daerah layar. x0..y1 = tepi daerah (piksel), bx, by = telapak kaki, u = piksel per satuan
    // clipY = tepi jendela (px layar) yang menutupi Rona dari bawah saat dia bersembunyi
    view(x0, y0, x1, y1, bx, by, u, clipY) { this.clip = clipY === undefined ? 0 : M.clamp((y1 - clipY) / (y1 - y0), 0, 1); const v = this.vp, H = R.VIEW / 2 * u, fy = v[13] / v[15], l = (x0 - bx) / H, r = (x1 - bx) / H, t = (by - y0) / H + fy, b = (by - y1) / H + fy, sx = 2 / (r - l), ox = -(r + l) / (r - l), sy = 2 / (t - b), oy = -(t + b) / (t - b), o = this.vpc || (this.vpc = new Array(16)); this.crop = [sx, ox, sy, oy]; for (let j = 0; j < 16; j += 4) { o[j] = sx * v[j] + ox * v[j + 3]; o[j + 1] = sy * v[j + 1] + oy * v[j + 3]; o[j + 2] = v[j + 2]; o[j + 3] = v[j + 3]; } }
    // piksel layar per satuan: tebal garis dan benang dihitung dari sini, bukan dari ketajaman gambar yang bisa berganti, jadi tidak berkedip
    scr() { return this.spu || (this.ppu || 200) / 2; }
    prep() { this.sync(); this.ready = true; }
    render(paint) {
      if (paint) paint(); if (!this.ready) this.sync(); this.ready = false;
      this.E.render({ vp: this.vpc || this.vp, lvp: this.lvp, light: this.L, cam: this.cam, hc: this.mats.hc, pal: this.pal, faceRect: R.Face.RECT, time: this.time, clip: this.clip || 0, alpha: this.alpha, lineW: M.clamp(0.38 / this.scr(), 0.0125, 0.030) }, this.items());
    }
  }
  R.restPose = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, sq: [1, 1], pel: [0, -0.01, 0], pelR: [0, 0, 0], chR: [0, 0, 0], head: [0, 0, 0], armL: { p: [-0.58, 1.04, 0.16] }, armR: { p: [0.58, 1.04, 0.16] }, footL: { p: [-0.20, 0, 0.02] }, footR: { p: [0.20, 0, 0.02] }, tail: [1, 0, 0.6, 1] });
  R.Rona = Rona; R.BIT = BIT;
})();
