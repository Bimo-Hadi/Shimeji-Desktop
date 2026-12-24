// Penghubung untuk Android. Otak Rona bekerja dalam dp (sama seperti di web), gambarnya dalam piksel layar.
// Rona tampil lewat jendela-jendela kecil yang pas badannya, supaya aplikasi di bawahnya tetap bisa disentuh.
(function () {
  'use strict';
  const M = R.M, gl = N.gl, P2 = R.Rona.prototype, E = R.Engine.prototype, min = Math.min, max = Math.max, abs = Math.abs;

  // ------------------------------------------------------------ bagian yang dikerjakan C
  R.K.xform = N.xform; R.K.rows = N.rows; R.K.extent = N.extent; R.Phys.prototype.stepJS = R.Phys.prototype.step; R.Phys.prototype.step = function (dt, sub, it) { N.phys(this, dt, sub, it); };
  R.buildModel = function () { const m = JSON.parse(N.meshJson()), b = N.meshBin(), O = m.data; for (const k in m.mesh) { const q = m.mesh[k]; O[k] = { n: q.n, rope: q.rope, cloth: q.cloth, f: new Float32Array(b, q.f[0], q.f[1]), idx: q.s ? new Uint16Array(b, q.i[0], q.i[1]) : new Uint32Array(b, q.i[0], q.i[1]), small: q.s }; } return O; };
  const up = E.upload; E.upload = function (m) { const g = up.call(this, m); g.type = m.small ? this.gl.UNSIGNED_SHORT : this.gl.UNSIGNED_INT; return g; }; E.draw = function (it) { this.gl.bindVertexArray(it.geo.vao); this.gl.drawElements(this.gl.TRIANGLES, it.n || it.geo.n, it.geo.type, 0); };
  E.buang = function (g) { N.buang(g.vao); };
  // hiasan kostum sudah dipanggang waktu aplikasinya dibuat, satu berkas untuk tiap kostum. Yang dibuka hanya kostum yang dipakai
  let kosIsi = null, kosId = ''; P2.kosGeo = function (n) { const S = this.KG || (this.KG = {}); if (S[n]) return S[n]; const id = R.KOSTUMS.find((k) => n.indexOf(k) === 0); if (id !== kosId) { const b = N.kos(id), z = new Uint32Array(b, 0, 1)[0]; kosIsi = { b, o: 4 + z, L: JSON.parse(N.teks(b, 4, z)) }; kosId = id; } const q = kosIsi.L[n], b = kosIsi.b, o = kosIsi.o; const g = S[n] = this.E.upload({ n: q.n, f: new Float32Array(b, o + q.f[0], q.f[1]), idx: q.s ? new Uint16Array(b, o + q.i[0], q.i[1]) : new Uint32Array(b, o + q.i[0], q.i[1]), small: q.s }); g.bola = q.bola; return g; };
  const KODEK = 'rigid/solid/KOSTUM|rope/solidrope/KOSTUM|cloth/skirt/KOSTUM|rope/hair/POTONG|rope/outline/OUTLINE HAIR POTONG|rigid/kucing/KOSTUM|rigid/fur/KOSTUM'.split('|'); let kodeK = 0; const siap0 = P2.kosSiap; P2.kosSiap = function (id) { if (id && kodeK < KODEK.length) { const q = KODEK[kodeK++].split('/'); this.E.program(q[0], q[1], q[2] || ''); return false; } const s = siap0.call(this, id); if (s) { kosIsi = null; kosId = ''; } return s; };
  E.setFace = function (h) { N.faceTex(this.face, h); this.faceReady = true; };
  E.setSign = function () { if (!this.signT) this.signT = this.gl.createTexture(); N.signTex(this.signT); };
  // isi gambar: semuanya, tanpa husky, atau husky saja
  let mana = 0; const semua = P2.items, anjing = P2.dogItems; P2.items = function () { if (mana === 2) { const I = []; anjing.call(this, (geo, mat, o) => { I.push(Object.assign({ geo, mat }, o)); }); return I; } if (mana === 0) return semua.call(this); this.dogItems = null; try { return semua.call(this); } finally { delete this.dogItems; } };

  // ------------------------------------------------------------ di HP tidak ada kursor dan klik
  Object.assign(R.SAY, { kejar: ['Tunggu aku!', 'Sini kamu!', 'Jarinya kabur!'], colek: ['Colek, {n}~', 'Tok tok~', 'Halo, jari!'], ingatKlik: ['Ketuk papannya kalau sudah', 'Sudah? Ketuk papannya ya'] });
  Object.assign(R.EN.EN, { kejar: ['Wait for me!', 'Come here, you!', 'The finger is running away!'], colek: ['Boop, {n}~', 'Knock knock~', 'Hello, finger!'], ingatKlik: ['Tap the sign when done', 'Done? Tap the sign'], ketuk: ['Knock knock, {n}?', 'What are you up to, {n}?'] });

  let b = null, r = null, gov = null, D = 2.6, mute = false, angkat = 0; const L = { w: 1080, h: 2400, l: 0, t: 0, r: 1080, b: 2400 };
  const st = { l: 0, t: 0, r: 411, floor: 860, hour: 12, tm: [12, 0, 0], quiet: false };
  // telapak depan husky dan boneka digambar sedikit di bawah garis lantai, jadi lantainya dinaikkan supaya tidak menutupi tombol di bawah
  const lantai = (u) => max((L.b - angkat) / D - max(u * 0.27, 1) - 1, st.t + u * 4.3 < (L.b / D) ? st.t + u * 4.3 : 0);
  const waktu = () => { const s = (N.wall() / 1000) % 86400, h = Math.floor(s / 3600); st.hour = h; st.tm = [h, Math.floor(s / 60) % 60, s % 60]; };
  // nama yang dipilih Bimo: [Rona, husky, boneka, panggilannya, kucing]
  const namai = (a) => { if (a) { R.NAMAR = a[0] || 'Rona'; R.NAMAH = a[1] || 'Salju'; R.NAMAB = a[2] || 'Pip'; R.NAMA = a[3] || 'Bimo'; R.NAMAK = a[4] || 'Awan'; } };
  const uc = { m: 0, r: '', h: '', siapa: -1, ket: 0, ketT: 0, lv: 0, t: 0 }; // pengingat yang sedang diucapkan: siapa = 0 Rona, 1 husky
  const host = { dekat: 2.6, /* kucingnya tetap di dekat Rona, supaya jendelanya tidak melebar */ bounds: () => st, platforms: () => KOSONG, get quiet() { return st.quiet; }, hour: () => st.hour, time: () => st.tm, wall: () => N.wall(), bunyi: (n) => { if (mute || uc.m) return; const c = b.card, e = c && c.L[c.i]; if (e && e.k && !((n || 0) % 3)) N.kabari('ucapkan', JSON.stringify({ k: e.k, judul: e.e.judul, w: e.w, jam: e.e.jam ? 1 : 0, besok: e.kind === 'besok' ? 1 : 0 })); else N.bunyi(n || 0); }, ingatOk: (k) => { N.kabari('jawab', k); if (uc.m) globalThis.ucapHabis(); } }, KOSONG = [];
  const letak = (o) => { D = o.d; L.w = o.w; L.h = o.h; L.l = o.l; L.t = o.t; L.r = o.r; L.b = o.b; angkat = (o.angkat || 0) * D; st.l = L.l / D; st.t = L.t / D; st.r = L.r / D; st.floor = lantai(b ? b.u : (o.dasar || 120) / 4.1); };

  // ------------------------------------------------------------ jendela
  // Jendela diam di tempat dan Rona bergerak di dalamnya, jadi gerakannya selalu mulus. Kalau dia mau keluar dari jendelanya, jendela baru dibuka dulu,
  // keduanya sempat menampilkan gambar yang sama, baru yang lama ditutup. Waktu ditarik atau dilempar, jendelanya selebar layar.
  const NJ = 6, J = new Array(NJ).fill(0); // 0 = bebas, 1 = dipakai, 2 = sedang ditutup
  const luas = (a) => max(a[2] - a[0], 0) * max(a[3] - a[1], 0), gab = (a, c) => (a ? c ? [min(a[0], c[0]), min(a[1], c[1]), max(a[2], c[2]), max(a[3], c[3])] : a : c), muat = (w, c, s) => c[0] - s >= w[0] && c[1] - s >= w[1] && c[2] + s <= w[2] && c[3] + s <= w[3];
  const potong = (c) => { const x0 = max(Math.floor(c[0]), 0), y0 = max(Math.floor(c[1]), 0), x1 = min(Math.ceil(c[2]), L.w), y1 = min(Math.ceil(c[3]), L.h); return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null; };
  const V0 = [0, 0, 0, 0]; let rem = 1; const catat = { ganti: 0, keluar: 0, gagal: 0, lambat: 0 };
  class Jendela {
    constructor() { this.kini = null; this.nanti = null; this.longgar = 0; this.tunda = 0; this.sepi = 0; }
    minta(q, besar) { for (let i = 0; i < NJ; i++) if (!J[i] && N.siap(i) === 0) { J[i] = 1; const w = q[2] - q[0], h = q[3] - q[1]; N.buka(i, q[0], q[1], w, h, 1); this.nanti = { i, q, besar, n: 0, t: 0 }; catat.ganti++; return true; } return false; }
    lepas(w) { if (w) { if (N.siap(w.i) === 2) N.tempel(w.i, 0, 0); N.tutup(w.i); J[w.i] = 2; } }
    tutup() { this.lepas(this.kini); this.lepas(this.nanti); this.kini = this.nanti = null; this.longgar = 0; }
    // C = kotak isi yang harus terlihat, P = kotak yang diinginkan (sudah memperhitungkan arah gerak), bit = lembar yang ditempel, dob = lembar yang juga tampil di jendela lain
    urus(dt, C, P, bit, dob, besar, kunci) { if (C && !P) P = C;
      let k = this.kini, n = this.nanti; if (this.tunda > 0) this.tunda -= dt; const pas = (w) => muat(w.q, C, 0);
      if (!C && P) { /* sebentar lagi masuk layar: jendelanya disiapkan dulu */ this.sepi = 0; if (n) { n.t += dt; if (N.siap(n.i) === 2) { N.tempel(n.i, 0, 0); if (k) { N.tempel(k.i, 0, 0); this.lepas(k); } this.kini = n; this.nanti = null; } else if (n.t > 2.5) { this.lepas(n); this.nanti = null; this.tunda = 0.4; } } else if (k && muat(k.q, P, -8 * D)) N.tempel(k.i, 0, 0); else if (this.tunda <= 0) this.minta(P, false); return false; }
      if (!C) { if (k) N.tempel(k.i, 0, 0); if (n) { this.lepas(n); this.nanti = null; } this.sepi += dt; if (this.sepi > 0.4 && k) { this.lepas(k); this.kini = null; } return false; } this.sepi = 0;
      // jendela pengganti ternyata lebih sempit dari isinya sekarang, sedangkan yang lama masih cukup: tidak jadi berganti
      if (n && k && !besar && !k.besar && !muat(n.q, this.C1 || C, 0) && muat(k.q, this.C1 || C, 0)) { this.lepas(n); n = this.nanti = null; this.longgar = -1.5; }
      // jendela pengganti belum tampil dan sudah pasti kekecilan: langsung minta yang baru
      if (n && k && n.n < 2 && !besar && !n.besar && !muat(n.q, this.C1 || C, 0) && this.tunda <= 0) { const lama = n; this.nanti = null; if (this.minta(P, false)) { this.lepas(lama); this.tunda = 0.05; n = this.nanti; } else n = this.nanti = lama; }
      if (n) {
        n.t += dt; const s = N.siap(n.i);
        if (s === 2) { if (!n.n++) { n.s = n.t + min(n.t * 1.2, 0.6); /* sistem yang sedang sibuk juga lebih lama menampilkannya */ const x = N.letak(n.i, 0), y = N.letak(n.i, 1); n.q = [x, y, x + N.letak(n.i, 2), y + N.letak(n.i, 3)]; }
          if (!k) { N.tempel(n.i, bit, dob); this.kini = n; this.nanti = null; }
          else if (n.isi && n.t > max(0.10, n.s) && (n.n >= 7 || n.n >= 4 && n.t > 0.30)) { N.tempel(n.i, bit, dob); this.lepas(k); this.kini = n; this.nanti = null; this.longgar = 0; }
          // jendela baru dibiarkan kosong sampai pasti sudah tampil, lalu satu gambar ditampilkan di keduanya, baru yang lama ditutup. Kalau isinya mau keluar, langsung ditampilkan di keduanya
          else if (n.isi || n.t > max(0.085, n.s) && (n.n >= 6 || n.n >= 3 && n.t > 0.22) || !muat(k.q, C, D)) { n.isi = 1; N.tempel(k.i, bit, bit); N.tempel(n.i, bit, bit); } else { N.tempel(k.i, bit, dob); N.tempel(n.i, 0, 0); } }
        else { if (k) N.tempel(k.i, bit, dob); if (s === 0 || n.t > 2.5) { this.lepas(n); this.nanti = null; this.tunda = 0.4; catat.gagal++; } }
      } else if (k) {
        if (N.siap(k.i) !== 2) { this.lepas(k); this.kini = null; if (this.tunda <= 0) this.minta(besar ? layar() : P, besar); return true; }
        N.tempel(k.i, bit, dob);
        if (this.tunda <= 0) { if (besar && !k.besar) this.minta(layar(), true); else if (!k.besar && !muat(k.q, this.C1 || C, 0)) this.minta(P, false);
          else if (!besar && (k.besar || luas(k.q) > 1.5 * luas(P) + 900 * D * D)) { this.longgar += dt; if (this.longgar > (k.besar ? 0.12 : luas(k.q) > 3 * luas(P) ? 0.4 : 1.8) && !kunci) this.minta(P, false); } else this.longgar = min(this.longgar, 0); }
      } else if (this.tunda <= 0) this.minta(besar ? layar() : P, besar);
      // jendela berikutnya belum siap padahal isinya sudah hampir keluar: gerakannya dilambatkan sekejap, supaya tidak ada yang terpotong
      if (this.nanti && this.kini && this.nanti.n < 5 && !besar && !muat(this.kini.q, C, 2 * D)) { const w = this.kini.q, V = this.vT || V0; let q = 1; for (let i = 0; i < 4; i++) { const j = i < 2 ? C[i] - w[i] : w[i] - C[i]; if (V[i] > 1 && j < 6 * D) q = min(q, M.clamp(j / (V[i] * 0.05), 0.12, 1)); } rem = min(rem, q); }
      if (this.kini && !pas(this.kini) && !(this.nanti && this.nanti.isi && this.nanti.n > 2 && pas(this.nanti))) catat.keluar++;
      return true;
    }
  }
  const adaJendela = () => { for (let i = 0; i < NJ; i++) if (J[i] === 1 && N.siap(i) === 2) return true; return false; };
  const S_ = [null, null], layar = () => [0, 0, L.w, L.h], W0 = new Jendela(), W1 = new Jendela(), W2 = new Jendela();
  // satu bagian yang bergerak: kotaknya, kecepatannya, dan kecepatan tiap tepinya ke arah luar. Dari situ ditebak tempat yang akan ditempatinya sebentar lagi
  class Bagian { constructor() { this.e0 = this.e1 = null; this.et = 0; this.T = null; this.v = [0, 0, 0, 0]; this.vx = this.vy = 0; this.x = null; }
    gerak(x, y, T, dt) { const k = 1 - Math.exp(-dt * 11), v = this.v; if (this.x !== null && dt > 0) { const vx = (x - this.x) / dt, vy = (y - this.y) / dt, loncat = abs(vx) > 6000 || abs(vy) > 6000; if (loncat) { this.vx = this.vy = 0; v.fill(0); } else { this.vx += (vx - this.vx) * k; this.vy += (vy - this.vy) * k; if (this.T) for (let i = 0; i < 4; i++) { const e = (T[i] - this.T[i]) / dt * (i < 2 ? -1 : 1), q = e > v[i] ? min(k * 1.6, 1) : k; v[i] += (M.clamp(e, -900 * D, 900 * D) - v[i]) * q; } } } this.x = x; this.y = y; this.T = T; const X = x * D, Y = y * D, r = [T[0] - X, T[1] - Y, T[2] - X, T[3] - Y]; this.e1 = gab(this.e1, r); this.et += dt; if (this.et > 1.4) { this.et = 0; this.e0 = this.e1; this.e1 = r; } }
    // kotak yang ditempati selama 1,4 sampai 2,8 detik terakhir, dipindah ke tempatnya sekarang
    get amplop() { const e = gab(this.e0, this.e1), X = this.x * D, Y = this.y * D; return [e[0] + X, e[1] + Y, e[2] + X, e[3] + Y]; }
    lupa() { this.x = null; this.T = this.e0 = this.e1 = null; this.et = 0; this.v.fill(0); this.vx = this.vy = 0; }
    get laju() { return Math.hypot(this.vx, this.vy); }
    maju(C, s, p) { const v = this.v, m = 110 * D, f = (i) => p + min(max(v[i], 0) * s, m); return [C[0] - f(0), C[1] - f(1), C[2] + f(2), C[3] + f(3)]; } }
  const B0 = new Bagian(), B1 = new Bagian();
  // Sedang melompat atau jatuh: jalurnya sudah bisa dihitung, jadi jendelanya disiapkan selebar jalur itu saja. Bagian layar yang lain tetap bisa disentuh.
  // T = kotak isinya sekarang, o = yang bergerak, G = gravitasi, K = hambatan udara, vm = kecepatan jatuh terbesar, h = jarak dari tepi layar, p = ruang lebih, m = pantulan (hanya untuk bola)
  const lintasan = (T, o, G, K, vm, h, p, m) => { let x = o.x, y = o.y, vx = o.vx, vy = o.vy, n = 0; const X = x, Y = y, q = [T[0], T[1], T[2], T[3]], dt = 1 / 30, l = st.l + h, r = st.r - h, f = st.floor - (m ? h : 0), k = Math.exp(-dt * K);
    for (let t = 0; t < 2.6; t += dt) { x += K ? vx * (1 - k) / K : vx * dt; vx *= k; y += vy * dt + (vy < vm ? G * dt * dt / 2 : 0); vy = min(vy + G * dt, vm); if (x < l || x > r) { x = M.clamp(x, l, r); vx *= m ? -0.7 : -0.45; } const turun = vy > 0 && y >= f; if (turun) { y = f; if (m) { vy = vy > 260 ? -vy * 0.58 : 0; if (abs(vx) < 20 || ++n > 60) t = 9; } } const dx = (x - X) * D, dy = (y - Y) * D; if (T[0] + dx < q[0]) q[0] = T[0] + dx; if (T[1] + dy < q[1]) q[1] = T[1] + dy; if (T[2] + dx > q[2]) q[2] = T[2] + dx; if (T[3] + dy > q[3]) q[3] = T[3] + dy; if (turun && !m) break; }
    return [q[0] - p, q[1] - p, q[2] + p, q[3] + p]; };
  // gambar yang terlihat (rambut, tali boneka, husky) lebih besar dari badannya. S disapukan sejauh badannya, T, masih bisa bergerak di dalam jalur q
  const sapu = (S, q, T) => S ? [S[0] + min(q[0] - T[0], 0), S[1] + min(q[1] - T[1], 0), S[2] + max(q[2] - T[2], 0), S[3] + max(q[3] - T[3], 0)] : null;
  let lempar = false, lemparH = false, lin0 = null, lin1 = null, linB = null; const iris = (a, c) => [max(a[0], c[0]), max(a[1], c[1]), min(a[2], c[2]), min(a[3], c[3])];
  const bersih = () => { lin0 = lin1 = linB = null; W0.tutup(); W1.tutup(); W2.tutup(); B0.lupa(); B1.lupa(); pisah = 0; };

  // ------------------------------------------------------------ gambar
  const og = new Ctx2D(1), dg = new Ctx2D(5), ig = new Ctx2D(2), fg = new Ctx2D(3); let fc = 3, sg = null, fkey = '', fT = -1, camK = 0, nk = 0; const A0 = new R.Area(32), A1 = new R.Area(32), O0 = new R.Area(48, 2), O1 = new R.Area(48, 2);
  const FOVF = 1 / Math.tan(10 * Math.PI / 180), ed = new Float32Array(4);
  // batas husky saja, dalam satuan layar penuh kamera
  const batasHusky = () => { const e = ed, v = r.vp; e[0] = e[1] = 1e9; e[2] = e[3] = -1e9; r.dogExtent((q, R0) => { const w = v[3] * q[0] + v[7] * q[1] + v[11] * q[2] + v[15], x = (v[0] * q[0] + v[4] * q[1] + v[8] * q[2] + v[12]) / w, y = (v[1] * q[0] + v[5] * q[1] + v[9] * q[2] + v[13]) / w, k = R0 * FOVF / w, i = k * Math.sqrt(1 + x * x / FOVF / FOVF) * 1.02, l = k * Math.sqrt(1 + y * y / FOVF / FOVF) * 1.02; if (x - i < e[0]) e[0] = x - i; if (y - l < e[1]) e[1] = y - l; if (x + i > e[2]) e[2] = x + i; if (y + l > e[3]) e[3] = y + l; }); return e[2] > e[0] ? e : null; };
  let satu = true, pisah = 0, jauh = 0, dekat = 0; // satu = Rona dan husky digambar bersama; pisah: 0 = husky di jendela Rona, 1 = sedang pindah, 2 = husky punya jendela sendiri
  const jarak = (a, c) => max(a[0] - c[2], c[0] - a[2], a[1] - c[3], c[1] - a[3]);
  const kotakIsi = (A, e, X, Y, ax, ay, dt) => { const H = R.VIEW / 2 * b.u * D, fy = r.vp[13] / r.vp[15], a = A.fit(e[0] * H + X - ax - 8, (fy - e[3]) * H + Y - ay - 8, e[2] * H + X - ax + 8, (fy - e[1]) * H + Y - ay + 8, dt); return [ax + a[0], ay + a[1], ax + a[2], ay + a[3]]; };
  // kotak yang benar-benar terisi, tanpa pembulatan ukuran bingkai
  const kotakPas = (e, X, Y) => { const H = R.VIEW / 2 * b.u * D, fy = r.vp[13] / r.vp[15]; return [e[0] * H + X - 2, (fy - e[3]) * H + Y - 2, e[2] * H + X + 2, (fy - e[1]) * H + Y + 2]; };
  let kosong = false; // belum ada jendela yang siap (layar baru berputar): gambarnya tidak perlu dihitung
  const lukis = (no, K, X, Y) => { if (kosong) return; const w = K[2] - K[0], h = K[3] - K[1], ss = R.qualSS(b.u * D * 4.1, w * h, gov.level), qw = max(Math.round(w * ss), 8), qh = max(Math.round(h * ss), 8); r.E.w = qw; r.E.h = qh; r.E.target = N.target(no, qw, qh, R.QUAL[gov.level].ms); r.ppu = b.u * D * ss; r.view(K[0], K[1], K[2], K[3], X, Y, b.u * D, b.clipY === undefined ? undefined : b.clipY * D); r.ready = true; r.render(null); N.rapikan(no, K[0], K[1], w, h); };
  // lapisan 2D: balon ucapan, hati, bintang, jam. z = yang punya, kv = nomor kanvas, no = nomor lembar
  const lapis = (g, kv, no, A, z, dt, ax, ay) => { const u = b.u, lim = { l: st.l - b.x, r: st.r - b.x, t: st.t - b.y }; g.reset(); const x = R.Overlay.extent(g, z, u, lim), q = A.fit((x[0] - 4 + b.x) * D - ax, (x[1] - 4 + b.y) * D - ay, (x[2] + 4 + b.x) * D - ax, (x[3] + 4 + b.y) * D - ay, dt), w = q[2] - q[0], h = q[3] - q[1], ox = ax + q[0], oy = ay + q[1]; if (w * h > 9e6 || !N.lapis(kv, w, h)) return null; g.reset(); N.c2set(kv, 1, 0, 0, 1, 0, 0); N.c2clear(kv); N.c2set(kv, D, 0, 0, D, 0, 0); R.Overlay.draw(g, z, w / D, h / D, u, b.y - oy / D, { l: st.l - ox / D, r: st.r - ox / D, t: st.t - oy / D }, b.x - ox / D); N.lapisTex(kv, no, ox, oy); return [(x[0] + b.x) * D, (x[1] + b.y) * D, (x[2] + b.x) * D, (x[3] + b.y) * D]; };
  // Balon dan hiasan yang baru muncul menunggu sampai jendelanya cukup lebar (beberapa gambar saja), jadi tidak pernah tampil terpotong. nantiQ = tempat yang akan mereka pakai
  const zt = { fx: [], clockS: 0, bubble: null, bubbleD: null, holdFood: 0, sizeT: 0, sp: null, mode: 'floor', side: 1, dog: null, cat: null }; let nantiQ = null, nantiH = null; const dalamJ = (W, c) => !!(W.kini && muat(W.kini.q, c, 0)) || !!(W.nanti && W.nanti.n > 5 && muat(W.nanti.q, c, 0));
  const pas1 = (c) => potong([c[0] * D, c[1] * D, c[2] * D, c[3] * D]), kotakB = (f) => { zt.r = r; zt.sp = b.sp; zt.mode = b.mode; zt.side = b.side; zt.t = b.t; zt.bubble = zt.bubbleD = zt.dog = zt.cat = null; f(zt); og.font = '10px x'; const x = R.Overlay.extent(og, zt, b.u, { l: st.l - b.x, r: st.r - b.x, t: st.t - b.y }); return pas1([x[0] + b.x, x[1] + b.y, x[2] + b.x, x[3] + b.y]); };
  const tunggu = (o, c, W, milikH) => { if (o.siap || !c) return true; if (dalamJ(W, c) || (o.tg = (o.tg || 0) + 1) > 24) { o.siap = 1; return true; } if (milikH) nantiH = gab(nantiH, c); else nantiQ = gab(nantiQ, c); return false; };
  const zh = { fx: [], clockS: 0, bubble: null, bubbleD: null, holdFood: 0, sizeT: 0, mode: 'floor', sp: null, side: 1, now: () => st.tm }; // husky sebagai pemilik balon sendiri
  // semua kode gambar disiapkan sebelum Rona tampil, supaya tidak ada yang tersendat waktu pertama kali dipakai
  const siapkanKode = () => { for (const k of KODE) { const q = k.split('/'); r.E.program(q[0], q[1], q[2] || ''); } };

  // Rona muncul duluan, lalu huskynya, lalu kucingnya. Pekerjaan pertama kartu grafis jadi terbagi, tidak menumpuk di satu gambar
  let adaPapan = false; const masuk = [], hadir = () => { while (masuk.length) b[masuk.shift()[0]](true); };
  globalThis.mulai = function (txt) {
    const o = JSON.parse(txt); if (o.en) R.LANG = 'en'; namai(o.nama); letak(o); waktu(); R.QUAL.forEach((q, i) => { if (i <= R.HD) q.ss = o.ss[i]; });
    r = new R.Rona(gl, 640, 640); fc = N.c2new(R.Face.W, R.Face.H); gov = new R.Gov(!!N.soft()); globalThis.penjaga = gov; if (o.uji) { gov.lv = 0; gov.lite = 0; gov.soft = false; gov.push = () => false; } b = new R.Brain(r, host); globalThis.brain = b; b.baseH = o.dasar; b.papanMin = o.papan; b.cur.x = (st.l + st.r) / 2; b.cur.y = st.floor / 2;
    b.limits = function () { return [16 / this.baseH, max((L.b - angkat - L.t) / D / 1.066 / this.baseH, 0.3)]; }; b.resize((o.tinggi || o.dasar) / b.baseH); b.sizeT = 0; b.bubble = null; b.scaleT.snap(b.scale); b.u = b.baseH / 4.1 * b.scale; st.floor = lantai(b.u); b.y = b.py = st.floor;
    const otak = R.Brain.prototype; b.react = function (dt) { if (!tj.m) otak.react.call(this, dt); }; b.ingatStep = function (dt) { if (this.card || !tj.m) otak.ingatStep.call(this, dt); };
    b.expression = function (dt, q) { const lv = uc.m ? (uc.siapa === 0 ? uc.lv : 0) : tj.lv; if ((lv > 0.02 || uc.m && uc.siapa >= 0) && q.mouth !== 'chew' && this.act.n !== 'tidur') { q.mo = uc.m ? lv : max(q.mo * 0.3, lv); if (q.mouth === 'cat' || q.mouth === 'smirk') q.mouth = 'smile'; } return otak.expression.call(this, dt, q); };
    if (o.x >= 0 && o.x <= 1) b.x = b.px = M.clamp(st.l + o.x * (st.r - st.l), st.l + b.u, st.r - b.u); const f = o.f || 0; if (f & 1) b.mask = 1; if (f & 2) b.noDoll = true; if (f & 4) b.pinSleep = true; if (f & 8) st.quiet = true; if (f & 64) b.dog.on = false; if (f & 256 && b.cat) b.cat.on = false; if (f & 128) mute = true;
    globalThis.batas(o.batas || 0, 0); b.kostumAtur(o.kostum || 'auto', o.ultah || 0); { const id = b.kosCara === 'auto' ? R.kostumHari(N.wall(), b.kosUltah) : b.kosCara === 'biasa' ? '' : b.kosCara; if (id) { while (!r.kosSiap(id)); b.kostum(id, true); } } // kostumnya sudah dipakai sejak muncul
    masuk.length = 0; if (b.dog.on) { b.dog.on = false; masuk.push(['dogToggle', 0.7]); } if (b.cat && b.cat.on) { b.cat.on = false; masuk.push(['catToggle', 1.4]); }
    if (o.ok) for (const k of o.ok) R.Ingat.ok[k] = 1; if (o.lihat) Object.assign(R.Ingat.seen, o.lihat); if (o.kabar) b.kabar(o.kabar); if (o.lagi) { b.bubble = null; b.fx = []; b.setAct('regang', { react: 1 }); }
    siapkanKode(); return 'ok';
  };
  // layar berputar, bilah navigasi berubah, atau lantainya digeser
  // Lantainya naik atau turun jauh (papan ketik muncul, bilah bawah berubah): Rona dan huskynya melompat ke lantai yang baru, tidak tiba-tiba ada di sana
  const lompatLantai = (y0) => { const y1 = st.floor, D0 = b.dog; if (abs(y0 - y1) < b.u * 0.35) return;
    if (b.mode === 'floor' && !b.drag && b.act.n !== 'ingat') { b.y = y0; b.vy = -Math.sqrt(4600 * (max(y0 - y1, 0) + max(0.55 * b.u, 46))); b.vx = 0; b.mode = 'air'; b.glide = false; b.ground = null; b.spin = 0; b.nice = 0; b.passP = undefined; b.sp.sq.v += 4; b.sp.hop.snap(0); b.puff('dust', 4, 0, 0.1, { vy: 0.3 }); b.setAct('udara', { react: 1 }); }
    if (D0 && D0.on && D0.mode === 'floor') { D0.y = y0; b.dogJump(D0.x, y1); } };
  globalThis.atur = function (txt) { const o = JSON.parse(txt), putar = o.w !== L.w || o.h !== L.h, k = (b.x - st.l) / max(st.r - st.l, 1), y0 = st.floor; letak(o); if (!putar) lompatLantai(y0); if (o.dasar && o.dasar !== b.baseH) { b.scale *= b.baseH / o.dasar; b.baseH = o.dasar; b.scaleT.snap(b.scale); } if (putar) { bersih(); b.letAll(); b.resize(b.scale); b.bubble = null; b.x = b.px = M.clamp(st.l + k * (st.r - st.l), st.l + b.u, st.r - b.u); b.y = b.py = st.floor; b.mode = 'floor'; b.vx = b.vy = 0; b.clipY = undefined; b.sp.roll.snap(0); b.queue = []; b.fx = []; b.setGround(); b.dogFix(); b.setAct('lambai', { react: 1 }); } return ''; };

  // ------------------------------------------------------------ satu gambar
  let balLalu = null, laju = 1, tepi = 0, badan = null, diamMenu = 0, menuBuka = 0;
  // Makin pelan gerakannya, makin jarang gambarnya dihitung, supaya baterai awet. Yang terlihat sama saja: di antara dua gambar tidak ada titik yang bergeser lebih dari sekitar satu piksel.
  // laju = digambar tiap berapa irama layar 60 Hz: 1 = 60 gambar per detik, 2 = 30, sampai 12 = 5 waktu tertidur
  const TI = [1, 2, 3, 4, 5, 6, 8, 12], TK = ['gH', 'gB0', 'gB1', 'gEL', 'gER', 'gT1'], tulang = new Float32Array(840), tulangL = new Float32Array(840), pamer = {}; let simpulK = null, simpulL = null, simpulA = null, simpulB = null, kunciT = null, wajahT = 0, wajahL = '', cepatT = 0, bx = null, by = 0, gH = [0, 0, 1, 0], alfaL = 1;
  const gerakan = (dt) => { // titik tercepat di seluruh gambar, dalam piksel per detik
    const m = r.mats, N0 = r.E.nodes, u = b.u * D; if (simpulK !== N0) { simpulK = N0; simpulL = new Float32Array(N0.length); simpulA = simpulB = null; } if (!kunciT || kunciT.n !== 1 + !!m.gH) { kunciT = Object.keys(m).filter((k) => m[k] && m[k].length === 16).slice(0, 60); kunciT.n = 1 + !!m.gH; }
    let o = 0; const mk = r.kc && r.show.cat > 0.01 && r.kc.mats.gH ? r.kc.mats : null; for (let i = 0; i < kunciT.length + (mk ? TK.length : 0); i++) { const a = i < kunciT.length ? m[kunciT[i]] : mk[TK[i - kunciT.length]]; if (!a) continue; const x = a[12], y = a[13], z = a[14]; tulang[o] = x; tulang[o + 1] = y; tulang[o + 2] = z; tulang[o + 4] = x + a[0] * 0.5; tulang[o + 5] = y + a[1] * 0.5; tulang[o + 6] = z + a[2] * 0.5; tulang[o + 8] = x + a[4] * 0.5; tulang[o + 9] = y + a[5] * 0.5; tulang[o + 10] = z + a[6] * 0.5; o += 12; }
    const lash = r.O.rowLash * 256, limb = r.O.rowLimb * 256; if (!simpulA) { simpulA = [N0.subarray(0, lash), N0.subarray(limb, r.O.rowEnd * 256)]; simpulB = [simpulL.subarray(0, lash), simpulL.subarray(limb, r.O.rowEnd * 256)]; } /* bulu mata diurus kedipannya */ let d = max(N.jauh(tulang, tulangL, 1), N.jauh(simpulA[0], simpulB[0], 3), N.jauh(simpulA[1], simpulB[1], 1)); if (bx !== null) d += Math.hypot(b.x - bx, b.y - by) / b.u; bx = b.x; by = b.y;
    for (const k in r.show) { const v = r.show[k]; if (typeof v === 'number') { d += abs(v - (pamer[k] === undefined ? v : pamer[k])); pamer[k] = v; } } d += abs(r.alpha - alfaL) * 4; alfaL = r.alpha; const P = b.dog && b.dog.P; if (P && b.dog.on) { d = max(d, abs(P.gx - gH[0]) * 0.1, abs(P.gy - gH[1]) * 0.1, abs(P.jaw - gH[3]) * 0.12); gH[0] = P.gx; gH[1] = P.gy; gH[3] = P.jaw; }
    let v = d / max(dt, 0.004) * u; for (const f of b.fx) if (f.t >= 0) { const z = f.kind === 'z' || f.kind === 'note' ? 0.4 : 1; v = max(v, (f.t < 0.2 && z === 1 ? 0.6 : Math.hypot(f.vx, f.vy) * z) * u); } return v; };
  const pas = (k) => { let a = 1; for (const c of TI) if (c <= k) a = c; return a; }, baruAtauHabis = (q) => q && (q.t < 0.45 || q.d - q.t < 0.35);
  const iramaBaru = (v, dt) => {
    const lo = gov.slow ? 2 : 1, n = b.act.n, H = b.dog, C = b.cat && b.cat.on ? b.cat : null, V = 30 * D; cepatT = max(min(v, V * 1.02), cepatT * Math.exp(-dt / 0.24)); // gerakan cepat diingat sebentar, supaya ayunan yang sedang berbalik arah tidak dikira diam
    if (W0.nanti || W1.nanti || W2.kini || W2.nanti || jari.on || tj.m || pisah === 1 || menuBuka || b.mode !== 'floor' || b.drag || b.pull || b.maskHeld) { cepatT = V; return lo; }
    let k = Math.floor(V / max(cepatT, 0.1)), hi = n === 'tidur' ? 12 : n === 'rehat' ? 8 : 4; if (fkey !== wajahL) { wajahL = fkey; if (n !== 'tidur' || b.act.t < 1) wajahT = 0.10; /* waktu tidur, mukanya hanya bernapas pelan */ } else if (wajahT > 0) wajahT -= dt; if (baruAtauHabis(b.bubble) || baruAtauHabis(H.bubble) || baruAtauHabis(b.bubbleD) || C && baruAtauHabis(C.bubble)) k = 1; else if (wajahT > 0 || uc.m || b.blink > 0 || H.on && H.blk > 0 || C && C.blk > 0 || !b.noDoll && b.dbT < 0.13) k = min(k, 2);
    if (b.act.t < 0.5 || H.on && H.act.t < 0.4 || C && (C.act.t < 0.4 || C.mode === 'air' || C.pindah > 0) || !b.noDoll && b.da.t < 0.6 || b.sign || b.card) hi = 2; return pas(max(min(k, hi), lo)); };
  // Kalau jarang digambar, waktunya dilangkahi beberapa kali dengan langkah fisika yang sama rapatnya, jadi bentuk rambut dan kainnya tidak berubah. Begitu ada gerakan baru, kedipan, atau yang mulai bergerak cepat, langsung digambar
  const maju = (dt) => { if (dt < 0.034 || laju < 3) { b.step(dt); return dt; } const n = Math.ceil(dt / 0.05 - 0.01), h = dt / n, s = b.sub, a = b.act, d = b.dog.act, e = b.da, C = b.cat && b.cat.on ? b.cat : null, f = C && C.act, k = b.blink > 0, k2 = b.dog.blk > 0, H = b.dog.on && b.dog.sp && b.dog.sp.hd1 ? b.dog.sp : null; let i = 0; b.half = true; b.sub = Math.ceil(h * 60 * s - 0.05); try { while (i < n) { i++; b.step(h); if (b.act !== a || b.dog.act !== d || b.da !== e || C && (C.act !== f || C.sp && C.sp.hd1 && abs(C.sp.hd1.v) + abs(C.sp.hd0.v) > 0.45) || N.cepat(b.r.ph.V) * b.u > 18 || H && abs(H.hd1.v) + abs(H.hd0.v) > 0.45) { cepatT = 30 * D; break; } if (b.blink > 0 && !k || b.dog.blk > 0 && !k2) break; } } finally { b.half = false; b.sub = s; } return h * i; };
  globalThis.frame = function (dt, cpu, real, step) {
    if (!!b.card !== adaPapan) { adaPapan = !!b.card; if (adaPapan) N.kabari('papan', ''); } // menunya ditutup supaya papannya kelihatan
    if (masuk.length && b.act.n !== 'ingat' && (masuk[0][1] -= min(dt, 0.1)) <= 0) b[masuk.shift()[0]](true);
    waktu(); st.floor = lantai(b.u); if (laju <= (gov.slow ? 2 : 1)) gov.push(cpu, NaN, real * 1000, step * 1000); b.sub = gov.sub; r.E.shSize(gov.sh);
    jariTick(dt); tjStep(dt * rem); ucStep(dt); muStep(dt); const t0 = N.now(); if (rem < 1) catat.lambat++; b.sibuk = menuBuka > 0 || !!b.item || mu.n === 'joget' && !(b.bt && b.bt.tk > 2); if (jari.on && jari.w) b.touch = b.t; const dtS = maju(dt * rem); rem = 1; W0.vT = B0.v; W1.vT = B1.v; const t1 = N.now(); for (let i = 0; i < NJ; i++) if (J[i] === 2 && N.siap(i) === 0) J[i] = 0;
    const u = b.u * D, X = b.x * D, Y = b.y * D, ax = Math.round(X), ay = Math.round(Y); r.spu = u; r.prep();
    // Rona dan bonekanya, lalu husky
    const adaH = r.show.dog > 0.01 && !!r.mats.gH; r.dogExtent = null; const e = r.extent(); delete r.dogExtent; const T0 = badan = kotakPas(e, X, Y); let eh = null, T1 = null; if (adaH) { eh = batasHusky(); if (eh) T1 = kotakPas(eh, X, Y); } B0.gerak(b.x, b.y, T0, dt); if (T1) B1.gerak(b.dog.x, b.dog.y, T1, dt); else B1.lupa();
    const g0 = T1 ? jarak(T0, T1) / D : 0; if (pisah !== 0) satu = false; else if (!T1) satu = true; else if (satu ? g0 > 22 : g0 < 9) satu = !satu;
    let K0; if (satu && T1) { const q = [min(e[0], eh[0]), min(e[1], eh[1]), max(e[2], eh[2]), max(e[3], eh[3])]; K0 = kotakIsi(A0, q, X, Y, ax, ay, dt); } else K0 = kotakIsi(A0, e, X, Y, ax, ay, dt);
    // wajah dan tulisan papan
    const fw = u < 62 ? 448 : u < 115 ? 544 : u < 170 ? 704 : 960; if (fw !== R.Face.W) { R.Face.size(fw); N.c2new(R.Face.W, R.Face.H); fkey = ''; } if (r.sign) { if (!sg) sg = new Ctx2D(N.signNew(R.SignDim.W, R.SignDim.H)); r.signSync(sg, () => r.E.setSign()); } const k = R.Face.key(r.faceSt); if (k !== fkey && (fkey === '' || b.t - fT > 0.026)) { fT = b.t; fkey = ''; R.Face.paint(fg, r.faceSt); r.E.setFace(fc); fkey = k; }
    kosong = !adaJendela(); let bit = 0, S0 = null, S1 = null, hb = 0; mana = satu ? 0 : 1; lukis(0, K0, X, Y); bit |= 1; S0 = potong(T0);
    if (T1 && !satu) { mana = 2; const K1 = kotakIsi(A1, eh, X, Y, ax, ay, dt); lukis(1, K1, X, Y); hb |= 2; } else A1.a = null; mana = 0; if (T1) S1 = potong(T1);
    // balon dan hiasan. Kalau husky digambar terpisah, balon dan hiasan di dekatnya ikut lembarnya
    const semuaFx = b.fx, q1 = b.bubble, q2 = b.bubbleD, q3 = b.dog.bubble, q4 = b.cat ? b.cat.bubble : null, terpisah = !satu && !!T1, WH = pisah === 0 ? W0 : W1, F0 = [], F1 = [], dx = (b.dog.x - b.x) / b.u, dy = (b.y - b.dog.y) / b.u; nantiQ = nantiH = null;
    for (const f of semuaFx) { const h = terpisah && Math.hypot(f.x - dx, f.y - dy - 0.6) < Math.hypot(f.x, f.y - 1.6); if (!f.siap) { const u = b.u, q = max(u * 0.135, 2.6) * f.s * 3.8 + 5, x0 = b.x + f.x * u, y0 = b.y - f.y * u, x1 = x0 + f.vx * u * 0.7, y1 = y0 - f.vy * u * 0.7; if (!tunggu(f, pas1([min(x0, x1) - q, min(y0, y1) - q, max(x0, x1) + q, max(y0, y1) + q]), h ? WH : W0, h)) { if (f.t > 0) f.t = 0; continue; } } (h ? F1 : F0).push(f); }
    if (q1 && !tunggu(q1, q1.siap ? null : kotakB((z) => { z.bubble = q1; }), W0, false)) { q1.t = 0; b.bubble = null; } if (q2 && !tunggu(q2, q2.siap ? null : kotakB((z) => { z.bubbleD = q2; }), W0, false)) { q2.t = 0; b.bubbleD = null; } if (q3 && !tunggu(q3, q3.siap ? null : kotakB((z) => { z.dog = b.dog; }), terpisah ? WH : W0, terpisah)) { q3.t = 0; b.dog.bubble = null; } if (q4 && !tunggu(q4, q4.siap ? null : kotakB((z) => { z.cat = b.cat; }), W0, false)) { q4.t = 0; b.cat.bubble = null; }
    try { if (terpisah) { zh.fx = F1; zh.r = r; zh.dog = b.dog; zh.t = b.t; if (R.Overlay.active(zh)) { const q = lapis(dg, 5, 3, O1, zh, dt, ax, ay); if (q) { hb |= 8; S1 = gab(S1, potong(q)); } } b.dog.bubble = null; }
      b.fx = F0; if (R.Overlay.active(b)) { const q = lapis(og, 1, 2, O0, b, dt, ax, ay); if (q) { bit |= 4; S0 = gab(S0, potong(q)); } } } finally { b.fx = semuaFx; b.bubble = q1; b.bubbleD = q2; b.dog.bubble = q3; if (q4) b.cat.bubble = q4; }
    S_[0] = S0; S_[1] = S1;
    // butuh jendela selebar layar: sedang ditarik, dilempar, atau melesat
    if (b.mode === 'drag') lempar = true; else if (b.mode !== 'air') lempar = false; if (b.dog.mode === 'drag') lemparH = true; else if (b.dog.mode !== 'air') lemparH = false;
    if (b.mode !== 'air' || b.drag) lin0 = null; else if (!lin0 || !muat(lin0, T0, -2 * D)) lin0 = lintasan(T0, b, b.glide ? 900 : 2300, b.glide ? 1.4 : 0.35, b.glide ? 330 : 1e9, b.u * 0.95, u * (b.spin ? 0.8 : 0.3));
    if (!T1 || b.dog.mode !== 'air') lin1 = null; else if (!lin1 || !muat(lin1, T1, -2 * D)) lin1 = lintasan(T1, b.dog, 2300, 0, 1e9, 0.62 * b.u, u * 0.25);
    const V = 620, B = b.dog.ball; if (!T1 || !B || B.gone || B.held || B.user || Math.hypot(B.vx, B.vy) < 60) linB = null; else { const q = 0.16 * u, X = B.x * D, Y = B.y * D, t = [X - q, Y - q, X + q, Y + q]; if (!linB || !muat(linB, t, 0)) linB = lintasan(t, B, 2300, 0, 1e9, 0.125 * b.u, u * 0.2, 1); }
    const  bola = !!(B && !B.gone && !B.held && (B.user || Math.hypot(B.vx, B.vy) > V * 2)), kucingJauh = !!(b.cat && b.cat.on && (b.cat.mode === 'drag' || b.cat.mode === 'air' && Math.hypot(b.cat.vx, b.cat.vy) > V)), be0 = menuBuka > 0 || tarik > 0 || kucingJauh || b.mode === 'drag' || !!b.pull || !!b.maskHeld || (b.mode === 'air' ? lempar && B0.laju > V : B0.laju > V * 1.5), be1 = !!T1 && (b.dog.mode === 'drag' || (b.dog.mode === 'air' && lemparH && B1.laju > V) || bola || tarik > 0 && (jari.w === 'husky' || jari.w === 'bola'));
    const lebih = (S, c, nq) => gab(potong(c.maju(gab(S || c.T, c.amplop), 0.55, 13 * D)), nq), segera = (S, c, nq) => S && gab(potong(c.maju(S, 0.17, 4 * D)), nq); let P0 = lebih(S0, B0, nantiQ), C0 = segera(S0, B0, nantiQ); const PHa = T1 && lebih(S1, B1, nantiH), CH1 = segera(S1, B1, nantiH);
    if (lin0 && !be0) { const q = potong(gab(sapu(S0, lin0, T0), lin0)); P0 = gab(q, nantiQ); if (C0 && q) C0 = gab(potong(iris(C0, q)) || S0, nantiQ); }
    let PH = PHa, CH = CH1; if ((lin1 || linB) && !be1) { const q = potong(gab(lin1 ? gab(sapu(S1, lin1, T1), lin1) : S1 || T1, linB)); PH = lin1 ? gab(gab(q, S1), nantiH) : gab(PHa, q); if (lin1 && CH && q) CH = gab(potong(iris(CH, gab(q, S1))) || S1, nantiH); }
    // husky di jendela Rona atau di jendelanya sendiri
    if (!S1) { if (pisah) { W1.urus(dt, null); if (!W1.kini) pisah = 0; } }
    else if (pisah === 0) { const g = S0 ? jarak(S0, S1) / D : 99; jauh = !satu && g > 40 && !be0 && !be1 && !(W0.kini && W0.kini.besar) ? jauh + dt : 0; if (jauh > (g > 200 ? 0 : g > 110 ? 0.12 : 0.35)) { pisah = 1; jauh = 0; dekat = 0; } }
    else { const g = S0 ? jarak(S0, S1) / D - max(-(B1.vx - B0.vx) * Math.sign(b.dog.x - b.x) * 0.22, 0) : 99; if (g < 24 || be0 || (W0.kini && W0.kini.besar)) dekat = dekat || 1; else if (g > 60 && dekat === 1 && !W0.nanti) dekat = 0; }
    let dob = 0; if (S1) {
      if (pisah === 0) { bit |= hb; S0 = gab(S0, S1); P0 = gab(P0, PH); C0 = gab(C0, CH); W0.C1 = C0; W0.urus(dt, S0, P0, bit, 0, be0 || be1, r.alpha < 0.95); }
      else { let ikut = pisah === 1, isi1 = pisah === 2 || tepi > 0.085; if (dekat) { P0 = gab(P0, PH); if (W0.kini && muat(W0.kini.q, S1, 0)) { ikut = true; dekat++; } C0 = gab(C0, CH); } const dua = ikut && isi1 && W1.kini ? hb : 0;
        W1.C1 = CH; W1.urus(dt, S1, PH, isi1 ? hb : 0, dua, be1 && !dekat, false); W0.C1 = C0; W0.urus(dt, ikut ? gab(S0, S1) : S0, P0, ikut ? bit | hb : bit, dua, be0 || (dekat > 0 && be1), r.alpha < 0.95);
        if (pisah === 1) { if (dua) { pisah = 2; tepi = 0; } else if (W1.kini) tepi += dt; else tepi = 0; if (dekat) { pisah = 0; dekat = tepi = 0; W1.tutup(); } } else if (dekat > 1) { pisah = 0; dekat = 0; jauh = 0; W1.tutup(); } } }
    else { W0.C1 = C0; W0.urus(dt, S0, P0, bit, 0, be0, r.alpha < 0.95); }
    // camilan yang jatuh: jendela sempit setinggi jalur jatuhnya
    const it = b.item; if (it) { const z = max(Math.round(b.u * 0.62 * D), 12), x = Math.round(it.x * D - z / 2), y = Math.round(it.y * D - z / 2); if (!it.y0) it.y0 = y; if (z !== camK) { camK = z; N.lapis(2, z, z); ig.reset(); N.c2set(2, 1, 0, 0, 1, 0, 0); N.c2clear(2); R.Overlay.snack(ig, z / 2, z / 2, z * 0.42); } N.lapisTex(2, 4, x, y); const q = potong([x - 2, it.on ? y - 4 : min(it.y0, y), x + z + 2, max(st.floor * D, y + z) + 2]); W2.C1 = null; W2.urus(dt, potong([x, y, x + z, y + z]), q, 16, 0, false, false); } else if (W2.kini || W2.nanti) W2.tutup();
    if (b.bubble !== balLalu) { balLalu = b.bubble; if (balLalu && !tj.m && balLalu.s) N.kabari('ucap', balLalu.s); }
    if (!(nk++ & 63)) kabarkan(); const TT = globalThis.TT; TT[0] += t1 - t0; TT[1] += N.now() - t1; TT[2]++;
    laju = iramaBaru(gerakan(dtS), dt); return laju;
  };
  globalThis.TT = [0, 0, 0];
  globalThis.sembunyi = function () { b.letAll(); tjTutup(2); menuBuka = 0; jari.on = false; jari.w = null; tarik = 0; antre.length = 0; bersih(); return 0; };
  globalThis.muncul = function () { b.bubble = null; b.fx = []; if (b.mode !== 'floor') { b.mode = 'floor'; b.y = b.py = st.floor; b.clipY = undefined; b.sp.roll.snap(0); b.vx = b.vy = 0; b.setGround(); } b.camo = 1; b.segar(); laju = 1; if (b.act.n !== 'ingat' && !b.pinSleep) b.setAct('datang', { react: 1 }); return 0; };

  // ------------------------------------------------------------ jari
  // Sentuhan diterima berurutan. Begitu jarinya menarik sesuatu, kita menunggu jendela selebar layar siap dulu (sekejap), lalu yang ditarik menyusul jarinya dengan halus.
  const jari = { on: false, x: 0, y: 0, w: null, t: 0, sejak: 0 }, antre = [], jejak = []; let tarik = 0, menyala = -9;
  const TANYA = [[0, 0], [0, -9], [9, 0], [-9, 0], [0, 9], [7, -7], [-7, -7], [7, 7], [-7, 7]];
  const kena = (x, y) => { for (const q of TANYA) { const w = b.hit(x + q[0], y + q[1]); if (w) return [w, x + q[0], y + q[1]]; } return null; };
  globalThis.sentuh = function (k, px, py, t, d) { // 0 turun, 1 lepas, 2 geser, 3 batal, 4 cubit, 5 melayang (pena atau tetikus), 6 tekan lama
    const x = px / D, y = py / D;
    if (k === 0) { antre.length = 0; jejak.length = 0; jari.on = true; jari.x = x; jari.y = y; jari.sejak = b.t; b.cursor(x, y, 0.016); if (diBalon(px, py)) { jari.w = 'balon'; b.press = null; return 1; } const h = kena(x, y); jari.w = h ? h[0] : null; if (!h) { jari.kosong = 1; return 0; } b.press = { w: h[0], x, y, t: b.t, moved: false }; return h[0] === 'papan' ? 2 : 1; }
    if (k === 4) { b.press = null; tarik = 0; antre.length = 0; if (b.drag || b.pull || b.maskHeld) b.letAll(); b.resize(b.scale * d); return 0; }
    if (k === 5) { b.cursor(x, y, 0.016); menyala = b.t; return 0; }
    if (k === 6) { if (b.press && !b.press.moved && !tarik) { const w = b.press.w; b.press = null; jari.w = null; return w === 'papan' ? 0 : 1; } return 0; }
    if (k === 3) { jari.on = false; antre.length = 0; tarik = 0; b.letAll(); return 0; }
    if (k === 2) { jejak.push([x, y, t]); while (jejak.length > 2 && t - jejak[0][2] > 0.11) jejak.shift(); }
    antre.push([k, x, y, t]); return 0;
  };
  const siapTarik = () => { const w = jari.w === 'husky' || jari.w === 'bola' ? (pisah ? W1 : W0) : W0; return !!(w.kini && w.kini.besar) || !!(w.nanti && w.nanti.besar && w.nanti.n > 3); };
  function jariTick(dt) {
    const P = b.press;
    if (P && !P.moved && P.w !== 'papan' && !tarik) { const q = antre.length ? antre[antre.length - 1] : null; if (q && Math.hypot(q[1] - P.x, q[2] - P.y) > 5) tarik = 1e-6; } // mulai menarik: minta jendela lebar
    if (tarik) { tarik += dt; if (!siapTarik() && tarik < 0.6) { const c = b.cur; b.cursor(c.x, c.y, dt); return; } }
    if (!antre.length) { if (jari.on) b.cursor(jari.x, jari.y, dt); else if (b.t - max(menyala, jari.sejak) > 2.2) { b.cur.seen = false; b.cur.sp = b.cur.vx = b.cur.vy = 0; } else if (b.cur.seen) b.cursor(b.cur.x, b.cur.y, dt); if (tarik && !b.press && !b.drag && !b.pull && !b.maskHeld && b.dog.mode !== 'drag' && !(b.dog.ball && b.dog.ball.user)) tarik = 0; return; }
    let lepas = null; for (const q of antre) { if (q[0] === 1) lepas = q; jari.x = q[1]; jari.y = q[2]; } const n = antre.length; antre.length = 0; void n; jari.sejak = b.t; b.cursor(jari.x, jari.y, dt); b.move(jari.x, jari.y);
    if (lepas && jari.w === 'balon') { jari.on = false; jari.w = null; tarik = 0; balonKetuk(); return; }
    if (lepas && tj.m && b.press && !b.press.moved && b.press.w !== 'papan') { const baru = b.press.t > tj.sejak; b.press = null; if (!baru) ; else if (tj.m === 1) N.kabari('tanya', 'kirim'); else if (tj.m === 3) tjTutup(1); }
    if (lepas) { jari.on = false; jari.w = null; // kecepatan lemparan dihitung dari jejak jarinya sendiri
      if (jejak.length > 1) { const a = jejak[0], z = jejak[jejak.length - 1], s = max(z[2] - a[2], 0.016), diam = lepas[3] - z[2] > 0.09; const vx = diam ? 0 : (z[0] - a[0]) / s, vy = diam ? 0 : (z[1] - a[1]) / s; b.cur.vx = vx; b.cur.vy = vy; if (b.drag) b.drag.hist = [[0, 0, 0], [vx * 0.05, vy * 0.05, 0.05]]; if (b.dog.mode === 'drag') { b.dog.vx = vx; b.dog.vy = vy; } }
      try { b.up(lepas[1], lepas[2]); } finally { b.letAll(); } tarik = 0; }
  }

  // ------------------------------------------------------------ tanya jawab
  // m: 0 = tidak ada, 1 = mendengarkan, 2 = berpikir, 3 = menjawab. Suaranya diputar aplikasinya; ke sini hanya dikirim keras lemahnya, untuk gerak mulut dan pindah halaman balon
  const tj = { m: 0, t: 0, tulis: 0, mik: 0, ket: 0, ketT: 0, lv: 0, B: null, hal: [], bobot: [], i: 0, huruf: 0, suara: 0, mulai: 0, pos: 0, lama: -1, t0: 0, habis: 0, sisa: 0, s: 'senang', papan: null, lanjut: 0, sejak: 0 }, GERAK = { 1: 'dengar', 2: 'pikir', 3: 'jawab' }, sin = Math.sin;
  Object.assign(R.SAY, { pikir1: ['Hmm...', 'Coba kupikir...', 'Sebentar ya...'], pikir2: ['Dikit lagi...', 'Lagi kucari...', 'Hampir ketemu!'], pikir3: ['Agak lama ya, sabar...'], ingatBaru: ['Kutulis di papan ya!', 'Sudah kucatat!', 'Nanti kuingatkan!'] }); Object.assign(R.EN.EN, { pikir1: ['Hmm...', 'Let me think...', 'One moment...'], pikir2: ['Almost there...', 'Looking it up...', 'Nearly got it!'], pikir3: ['Taking a while, hang on...'], ingatBaru: ['Written on the sign!', 'Noted!', 'I will remind you!'] });
  { const say0 = R.Brain.prototype.say; R.Brain.prototype.say = function (k, d, p) { if (uc.m && /^ingat(Besok|Klik)?$/.test(k)) return; /* sedang diucapkan: balonnya berisi kalimat itu */ if ((mu.n === 'fokus' || mu.n === 'tidur') && !/^(ingat|pikir|halo)/.test(k) && Math.random() < 0.7) return; /* musik tenang: tidak banyak bicara */ return say0.call(this, k === 'ingatLihat' && this.card && this.card.baru ? 'ingatBaru' : k, d, p); }; } // papan untuk pengingat yang baru saja dicatat
  // ------------------------------------------------------------ mengucapkan pengingat: Rona dulu, lalu huskynya menyahut
  const balonB = (t, fs, maks) => { const L_ = R.Overlay.bungkus(og, t, fs, maks); let W = 0; for (const l of L_) W = max(W, og.measureText(l).width); return { s: '', L: L_, W, N: L_.length, fs, t: 0, d: 1e9 }; }, padam = (q) => { if (q && q.d > 1e8) q.d = q.t + 0.5; };
  const ucStep = (dt) => { if (N.now() - uc.ketT > 0.16) uc.ket = 0; uc.lv += (uc.ket - uc.lv) * (1 - Math.exp(-dt * 26)); if (uc.m) { uc.t += dt; b.touch = b.t; if (uc.t > 45) globalThis.ucapHabis(); } b.jawV = uc.m && uc.siapa === 1 ? max(uc.lv, 0.02) : 0; };
  globalThis.ucapMulai = function (txt) { const o = JSON.parse(txt); Object.assign(uc, { m: 1, r: o.r, h: o.h, siapa: -1, ket: 0, lv: 0, t: 0 }); return 'ok'; };
  globalThis.ucapSuara = function (k, siapa) { if (!uc.m) return 0; uc.ket = k; uc.ketT = N.now(); if (siapa !== uc.siapa) { uc.siapa = siapa; const besar = min(L.w, L.h) / D >= 600; if (!st.quiet) { if (siapa === 0) b.bubble = uc.br = balonB(uc.r, besar ? 17 : 15, min(besar ? 300 : 226, (st.r - st.l) * 0.7)); else { padam(uc.br); if (b.dog.on) { b.dog.bubble = uc.bh = { s: uc.h, t: 0, d: 1e9 }; if (b.dog.act.n === 'tidur') b.dogAct('duduk', { react: 1 }); } } } } return 0; };
  globalThis.ucapHabis = function () { uc.m = 0; uc.siapa = -1; uc.ket = 0; padam(uc.br); padam(uc.bh); uc.br = uc.bh = null; return 0; };

  // ------------------------------------------------------------ musik
  // Musiknya diputar aplikasinya; ke sini hanya dikirim namanya, ketukan per menit, dan sudah sampai mana, supaya joget Rona jatuh tepat di ketukannya
  const mu = { n: '', bps: 2, t0: 0, not: 1 }, SUASANA = { fokus: [['fokus', 4], ['duduk', 2], ['catat', 3], ['amati', 2.4], ['pipet', 2], ['campur', 1], ['tengkurap', 1.4]], santai: [['gerak', 5], ['set', 2], ['duduk', 2], ['regang', 1], ['v_ayun', 2], ['v_gelombang', 2], ['lambai', 0.6], ['ngobrolB', 1], ['tiru', 1], ['h_dansa', 1.4], ['h_elus', 1]] };
  const adaHusky = (z) => z.dog && z.dog.on && z.dog.mode === 'floor' && z.ground && z.dog.gid === z.ground.id;
  { const p0 = R.Brain.prototype.choose, n0 = R.Brain.prototype.next, Q = R.HELP; R.Brain.prototype.irama = () => (mu.n && mu.n !== 'hp' ? [(N.now() - mu.t0) * mu.bps, mu.bps] : null);
    const viral = (z) => { let v; do v = 'v_' + Q.pick(R.VIRAL); while (v === z.hist[0]); return v; };
    R.Brain.prototype.choose = function () { const m = mu.n, k = Math.random(); if (!m || this.pinSleep) return p0.call(this); if (m === 'tidur') return 'tidur'; if (m === 'hp') return k < 0.45 ? viral(this) : p0.call(this); if (m === 'joget') return k < 0.12 && adaHusky(this) ? 'h_dansa' : k < 0.2 && !this.noDoll ? 'tiru' : k < 0.27 ? 'set' : viral(this); return Q.wpick(SUASANA[m].filter((e) => (e[0].slice(0, 2) !== 'h_' || adaHusky(this)) && (!this.noDoll || !R.DUET.includes(e[0])))); };
    R.Brain.prototype.next = function () { if (mu.n === 'joget' && !this.queue.length && !this.pinSleep) this.setAct(this.choose()); else n0.call(this); }; }
  const muStep = (dt) => { if (!mu.n || b.act.n === 'tidur' && mu.n !== 'tidur') return; mu.not -= dt; if (mu.not < 0) { mu.not = (mu.n === 'joget' ? 1.2 : mu.n === 'tidur' ? 5 : 2.6) * (0.7 + Math.random() * 0.6) * (b.rehat ? 3 : 1); if (b.act.n !== 'ingat' && b.act.n !== 'viral' && b.act.n.slice(0, 2) !== 'v_') b.puff('note', 1, Math.random() * 2.2 - 1.1, 3.3); } };
  globalThis.musik = function (txt) { const o = JSON.parse(txt), lama = mu.n; mu.n = o.n || ''; mu.bps = (o.bpm || 120) / 60; mu.t0 = N.now() - (o.pos || 0) / 1000; if (mu.n === lama) return ''; if (mu.n && mu.n !== 'hp') { b.pinSleep = false; mu.not = 0.6; } if (b.grounded() && !b.drag && !b.card && !tj.m && !uc.m && (mu.n && mu.n !== 'hp' || lama === 'tidur' && b.act.n === 'tidur')) { b.queue = []; if (mu.n) b.next(); else b.setAct('regang', { react: 1 }); } return ''; };
  R.Overlay.tulisUkuran = (z) => Math.round(z.scale * 100) + '%';
  const raut = (q, s, t) => { if (s === 'semangat') { q.iris = 1.10; q.blush = 0.8; q.pel[1] += abs(sin(t * 6)) * 0.03; q.open = 1.06; } else if (s === 'bingung') { q.hd[2] += 0.12; q.bh = 0.35; q.ba = -0.2; } else if (s === 'kaget') { if (t < 0.9) { q.open = 1.12; q.iris = 0.78; q.bh = 0.6; } } else if (s === 'sedih') { q.bh = 0.35; q.ba = -0.6; q.open = 0.86; q.iris = 1.06; q.hd[0] += 0.06; } else if (s === 'senang') q.blush = 0.75; };
  R.ACT.dengar = { run(z, a, q) { const n = sin(a.t * 2.1); if (tj.tulis) { q.hL = [-0.16, 1.02, -0.42]; q.hR = [0.16, 1.02, -0.42]; q.hd[0] += 0.10; q.look = 0; q.gy = 0.75; q.gx = sin(a.t * 0.9) * 0.25; } else { q.hR = [1.00, 2.44 + n * 0.02, 0.40]; q.oR = 1; q.thR = [-0.3, 0.2, 1]; q.hL = [-0.44, 1.10, 0.36]; q.hd[2] += 0.14; q.hd[1] += 0.10; q.hd[0] += max(sin(a.t * 1.6), 0) * 0.05 + tj.mik * 0.06; q.look = 0.4; q.gx = 0; q.gy = 0.05; q.open = 1.05; } q.pel[0] += sin(a.t * 1.1) * 0.03; q.iris = 1.06; q.bh = 0.30; q.blush = 0.65; return tj.m === 1; } };
  R.ACT.pikir = { run(z, a, q, dt) { const n = sin(a.t * 1.7); q.hR = [0.20, 2.00 + n * 0.02, 1.02]; q.hL = [0.06, 1.36, 0.80]; q.hd[2] -= 0.13; q.hd[0] -= 0.05; q.look = 0; q.gx = 0.30 + sin(a.t * 0.8) * 0.35; q.gy = -0.60; q.mouth = 'cat'; q.bh = 0.20; q.fL = [-0.20, max(sin(a.t * 5.5), 0) * 0.05, 0.05]; if (Math.random() < dt * 0.45) z.puff('tanya', 1, 0.8, 3.5, { vx: 0.1, vy: 0.4 }); return tj.m === 2; } };
  R.ACT.jawab = { start(z, a) { a.g = 0; a.gt = 1.2; }, run(z, a, q, dt) { const k = tj.lv, s = sin(a.t * 5.2), w = 0.04 + k * 0.08; a.gt -= dt; if (a.gt < 0) { a.gt = 1.3 + Math.random() * 1.5; a.g = (a.g + 1 + Math.floor(Math.random() * 4)) % 5; }
    if (a.g === 0) { q.hR = [0.80, 1.56 + s * w, 0.74]; q.oR = 1; q.thR = [0, 1, 0.3]; } else if (a.g === 1) { q.hL = [-0.74, 1.46 + s * w, 0.70]; q.hR = [0.74, 1.46 - s * w, 0.70]; q.oL = q.oR = 1; } else if (a.g === 2) { q.hL = [-0.60, 1.98 + s * w, 0.74]; q.hd[2] -= 0.05; } else if (a.g === 3) { q.hL = [-0.18, 1.36, 0.94]; q.hR = [0.18, 1.36 + s * 0.02, 0.94]; } else { q.hL = [-0.80, 1.56 + s * w, 0.74]; q.oL = 1; q.thL = [0, 1, 0.3]; }
    q.hd[0] += k * 0.07; q.hd[2] += sin(a.t * 1.3) * 0.07; q.pel[1] += k * 0.02; q.look = 0.6; raut(q, tj.s, a.t); return tj.m === 3; } };
  // cara: 1 = ditutup dengan ketukan, 2 = diganti yang lain, jadi tanpa lanjutan
  const tjTutup = (cara) => {
    if (!tj.m) return; const m = tj.m, P = cara === 2 ? null : tj.papan, lagi = !cara && !P && m === 3 && tj.lanjut; tj.m = 0; tj.ket = 0; tj.papan = null; tj.lanjut = 0; if (tj.B) { tj.B.d = min(tj.B.d, tj.B.t + 0.18); tj.B = null; } if (cara === 1 && m === 3) N.kabari('tanya', 'tutup');
    if (P) { globalThis.coba(JSON.stringify(P)); if (b.card) b.card.baru = 1; if (GERAK[m] === b.act.n) b.setAct('diam', { react: 1 }); } else if (GERAK[m] === b.act.n) { if (lagi) b.setAct('diam', { react: 1 }); else b.next(); } if (lagi) N.kabari('tanya', 'lanjut'); // pengingat baru ditunjukkan di papan; atau Rona menunggu jawaban
  };
  const tjStep = (dt) => {
    if (N.now() - tj.ketT > 0.16) tj.ket = 0; tj.lv += (tj.ket - tj.lv) * (1 - Math.exp(-dt * 26)); if (!tj.m) return; tj.t += dt; b.touch = b.t; const g = GERAK[tj.m]; if (b.act.n !== g && b.act.n !== 'ingat' && !b.drag && b.mode !== 'drag') b.order(g);
    if (tj.m === 1 && tj.t > 120) return tjTutup();
    if (tj.m === 2) { if (!st.quiet && !b.bubble) { const k = tj.t > 14 ? 3 : tj.t > 5 ? 2 : 1; if (tj.t > 0.35 && tj.i < k) { tj.i = k; b.say('pikir' + k, 2.6); } } if (tj.t > 75) tjTutup(); return; }
    if (tj.m !== 3) return; const H = tj.hal.length; let f = 0;
    if (tj.suara && !tj.mulai) { if (tj.t > 16) { tj.suara = 0; tj.t0 = tj.t; } return; } // suaranya masih disiapkan: halaman pertama menunggu
    if (tj.suara) f = tj.habis ? 1 : tj.pos / (tj.lama > 0 ? tj.lama : max(tj.huruf * 0.074, tj.pos + 0.8)); else f = (tj.t - tj.t0) / (1.4 + tj.huruf * 0.058);
    let i = 0, q = 0; while (i < H - 1 && f > (q += tj.bobot[i])) i++; if (i > tj.i) { tj.i = i; tj.tHal = tj.t; tj.B.L = tj.hal[i]; tj.B.hal = [i, H]; }
    if (f >= 1) { tj.sisa += dt; if (tj.sisa > 1.1 && tj.t - tj.tHal > 1.3 + tj.hal[tj.i].join('').length * 0.03) tjTutup(); }
    if (tj.B && b.bubble !== tj.B) b.bubble = tj.B;
  };
  globalThis.tanyaMulai = function (suara) { tjTutup(2); if (b.card && b.card.baru) { b.card = null; if (b.act.n === 'ingat') b.setAct('diam', { react: 1 }); } tj.m = 1; tj.t = 0; tj.sejak = b.t; tj.mik = 0; tj.tulis = suara ? 0 : 1; b.pinSleep = false; b.bubble = null; return 0; };
  globalThis.tanyaMik = function (v) { tj.mik += (v - tj.mik) * 0.5; return 0; };
  globalThis.tanyaPikir = function () { if (tj.m === 3) tjTutup(2); tj.m = 2; tj.t = 0; tj.i = 0; return 0; };
  globalThis.tanyaBatal = function () { if (tj.m === 1 || tj.m === 2) tjTutup(); return 0; };
  globalThis.tanyaSuara = function (k, pos, lama) { tj.ket = k; tj.ketT = N.now(); if (tj.m === 3) { if (!tj.mulai) { tj.mulai = 1; tj.t0 = tj.t; } tj.suara = 1; tj.pos = pos; tj.lama = lama; } return 0; };
  globalThis.tanyaHabis = function (bunyi) { tj.ket = 0; if (tj.m === 3) { if (bunyi && tj.mulai) tj.habis = 1; else { tj.suara = 0; tj.t0 = tj.t; } } return 0; };
  // tulisannya dibagi menjadi beberapa halaman balon. alir = tulisannya masih akan bertambah, jadi halaman yang sudah ada tidak boleh bergeser
  const halaman = (t, alir) => { const besar = min(L.w, L.h) / D >= 600, fs = besar ? 17 : 15, lebar = min(besar ? 330 : 246, (st.r - st.l) * 0.84 - fs * 1.5), brs = M.clamp(Math.floor((st.floor - st.t - b.u * 4.2 - fs * 2.6) / (fs * 1.24)), 2, besar ? 6 : 5), G = R.Overlay.bungkus(og, t, fs, lebar), H = [], per = alir ? min(brs, 4) : Math.ceil(G.length / Math.ceil(G.length / brs)); for (let i = 0; i < G.length; i += per) H.push(G.slice(i, i + per)); /* isi tiap halaman dibagi rata */ let W = 0; for (const l of G) W = max(W, og.measureText(l).width); return { H, W, n: t.length || 1, fs }; };
  // Ngobrol langsung: jawabannya datang sedikit demi sedikit bersama suaranya. o = {t: tulisan sejauh ini, s: suasana, selesai: 1 kalau sudah lengkap, papan, lanjut}
  globalThis.tanyaAlir = function (txt) {
    const o = JSON.parse(txt), t = (o.t || '').trim(); if (tj.m !== 3 || !tj.alir) { if (o.selesai && tj.m !== 2 && tj.m !== 1) return 'tutup'; globalThis.tanyaJawab(JSON.stringify({ t: t || '...', s: o.s, suara: 1 })); tj.alir = 1; tj.kosong = t ? 0 : 1; }
    else if (t) { const q = halaman(t, 1); tj.hal = q.H; tj.huruf = q.n; tj.bobot = q.H.map((h) => h.join(' ').length / q.n); tj.i = min(tj.i, q.H.length - 1); if (tj.B) { tj.B.L = q.H[tj.i]; tj.B.W = q.W; tj.B.N = max(...q.H.map((h) => h.length)); tj.B.hal = [tj.i, q.H.length]; } if (tj.kosong) { tj.kosong = 0; tj.tHal = tj.t; } }
    if (o.s) tj.s = o.s; if (o.selesai) { tj.papan = o.papan || null; tj.lanjut = o.lanjut || 0; } return 'ok';
  };
  // jawaban = {t: tulisannya, s: suasana, suara: 1 kalau suaranya menyusul, papan: pengingat yang baru dicatat, lanjut: 1 kalau menunggu jawaban Bimo}
  globalThis.tanyaJawab = function (txt) {
    const o = JSON.parse(txt); if (tj.m === 3) tjTutup(2); const { H, W, n, fs } = halaman(o.t, 0);
    Object.assign(tj, { m: 3, alir: 0, t: 0, sejak: b.t, t0: 0, tHal: 0, hal: H, bobot: H.map((h) => h.join(' ').length / n), i: 0, huruf: n, suara: o.suara ? 1 : 0, mulai: 0, pos: 0, lama: -1, habis: 0, sisa: 0, s: o.s || 'senang', papan: o.papan || null, lanjut: o.lanjut || 0, B: { s: '', L: H[0], W, N: H[0].length, hal: [0, H.length], fs, t: 0, d: 1e9 } }); b.pinSleep = false; b.bubble = tj.B; return 'ok';
  };
  // kotak balon jawabannya (piksel layar), supaya bisa diketuk
  const diBalon = (px, py) => { if (tj.m !== 3 || !tj.B) return false; const c = kotakB((z) => { z.bubble = tj.B; }); return !!c && px >= c[0] && py >= c[1] && px <= c[2] && py <= c[3]; };
  const balonKetuk = () => { if (tj.i < tj.hal.length - 1 && !(tj.suara && tj.mulai && !tj.habis)) { let q = 0; for (let i = 0; i <= tj.i; i++) q += tj.bobot[i]; tj.suara = 0; tj.t0 = tj.t - (q + 1e-3) * (1.4 + tj.huruf * 0.058); } else tjTutup(1); };

  // ------------------------------------------------------------ perintah dari menu, sama nomornya dengan versi Windows
  const free = () => b.grounded() && !b.drag, wake = () => { b.pinSleep = false; }, H = R.HELP, dogOn = () => { if (!b.dog.on) b.dogToggle(true); };
  const CMD = { 1: () => { wake(); b.order('gerak'); }, 2: () => { wake(); b.order('set'); }, 3: () => { wake(); b.order('campur'); }, 4: () => { b.cur.seen = false; b.feed(); }, 5: () => b.toggleMask(), 6: () => { b.noDoll = !b.noDoll; }, 7: () => { b.pinSleep = !b.pinSleep; if (b.pinSleep) { b.queue = []; if (free()) b.setAct('tidur'); } else if (b.act.n === 'tidur') { b.say('kaget'); b.setAct('regang', { react: 1 }); } }, 8: () => { st.quiet = !st.quiet; if (st.quiet) b.bubble = null; },
    9: () => { wake(); b.call((st.l + st.r) / 2); }, 10: () => { wake(); b.order('jam'); }, 11: () => { wake(); b.noDoll = false; b.order(H.pick(R.DUET)); }, 12: () => { wake(); b.order('viral'); }, 13: () => { wake(); dogOn(); b.order(H.pick(R.HDUET)); }, 14: () => b.dogToggle(), 15: () => b.dogBone(), 16: () => { wake(); b.cur.seen = false; b.dogPlay(); }, 17: () => { wake(); b.order('jelajah'); },
    18: () => { b.berikutnya(); }, 19: () => { mute = !mute; if (!mute) N.bunyi(0); }, 20: () => { R.LANG = 'id'; b.say('halo', 3); }, 21: () => { R.LANG = 'en'; b.say('halo', 3); }, 40: () => { b.catToggle(); }, 41: () => { wake(); if (!b.cat.on) b.catToggle(true); b.order(H.pick(R.KDUET)); }, 42: () => { wake(); if (!b.cat.on) b.catToggle(true); b.order('k_ikan'); } };
  // batas gerakan: 0 bebas, 1 sedang, 2 hemat, 3 baterainya hampir habis. sebab: 1 = dipilih Bimo, 2 = sudah dicas lagi, 10 dan 20 = sisa baterai
  Object.assign(R.SAY, { batas0: ['Yeay, bebas gerak!'], batas1: ['Gerak secukupnya ya'], batas2: ['Oke, aku hemat tenaga'], batas10: ['Baterainya tinggal {p}%, aku tidur dulu ya. Cas HP-nya!'], batas20: ['Baterainya tinggal {p}%, aku hemat tenaga ya'], batasCas: ['Makasih sudah dicas!'] });
  Object.assign(R.EN.EN, { batas0: ['Yay, free to move!'], batas1: ['Just enough moving, then'], batas2: ['Okay, saving energy'], batas10: ['Only {p}% battery left, I will nap. Please charge!'], batas20: ['Only {p}% battery left, saving energy'], batasCas: ['Thanks for charging!'] });
  globalThis.batas = function (tk, sebab, p) { b.batas(tk); gov.eco = tk >= 2 ? 1 : 0; gov.cool = 1; const k = sebab === 1 ? 'batas' + min(tk, 2) : sebab === 2 ? 'batasCas' : sebab === 10 || sebab === 20 ? 'batas' + sebab : ''; if (k && !tj.m && !uc.m && !b.card) { if (sebab === 1) b.touch = b.t; if (!st.quiet) { const s = R.isi(H.pick(R.SAYS(k)).replace('{p}', Math.round(p || 0))), besar = min(L.w, L.h) / D >= 600; b.bubble = s.length < 25 ? { s, t: 0, d: 4 } : Object.assign(balonB(s, besar ? 16 : 14, min(besar ? 260 : 200, (st.r - st.l) * 0.7)), { d: 6.5 }); } } if (tk === 3 && sebab && !tj.m && !uc.m) b.order('menguap'); /* turun dari dinding atau langit-langit, menguap, lalu tidur */ laju = 1; return 0; };
  globalThis.perintah = function (c) { hadir(); b.touch = b.t; if (CMD[c]) CMD[c](); kabarkan(); return 0; };
  globalThis.nama = function (t) { const l = R.NAMAR + '|' + R.NAMA; namai(JSON.parse(t)); if (l !== R.NAMAR + '|' + R.NAMA && !tj.m && !b.card) b.say('halo', 3); return ''; };
  // kostum: cara = 'auto' (menurut tanggal), 'biasa' (jas lab), atau nama kostum. ultah = bulan * 100 + hari
  globalThis.kostum = function (t) { const o = JSON.parse(t); b.kostumAtur(o.cara, o.ultah || 0); if (o.lihat) b.kostumSegera(); laju = 1; return ''; };
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // kalimat untuk halamannya: kostum hari ini dan yang berikutnya
  globalThis.kostumKini = function () { const w = N.wall(), u = b.kosUltah || 0, a = R.kostumHari(w, u), nm = (k) => R.tr(...R.KOSTUM[k].nama); for (let d = 1; d < 400; d++) { const k = R.kostumHari(w + d * 864e5, u); if (k && k !== a) { const t = new Date(w + d * 864e5); return (a ? R.tr('Hari ini ', 'Today: ') + nm(a) + '. ' : '') + R.tr('Berikutnya ', 'Next: ') + nm(k) + ', ' + t.getUTCDate() + ' ' + (R.LANG === 'en' ? MONTH : BULAN)[t.getUTCMonth()] + '.'; } } return ''; };
  globalThis.tinggi = function () { return b.scale * b.baseH; };
  globalThis.persen = function () { return b.scale * 100; };
  globalThis.ukuran = function (dp) { b.resize(dp / b.baseH); kabarkan(); return Math.round(b.scale * b.baseH); };
  // dia kelihatan menutupi sesuatu yang mau disentuh: minggir
  globalThis.kotak = function () { return (badan || [0, 0, 0, 0]).map(Math.round).join(); };
  // selama menunya terbuka dia menunggu di tempat
  // Jendelanya selebar layar sejak sebelum menunya muncul, jadi tidak ada jendela Rona yang baru dibuka lalu menutupi menunya
  globalThis.bening = function (v) { N.bening(v); return 0; };
  globalThis.siapMenu = function () { return W0.kini && W0.kini.besar && !W0.nanti && !W1.kini && !W1.nanti ? 1 : 0; };
  globalThis.menunya = function (v) { menuBuka = v ? 1 : 0; if (v && free() && !tj.m && b.act.n !== 'ingat' && b.act.n !== 'tidur') { const q = b.bubble; b.queue = []; b.setAct('diam', { react: 1 }); b.act.dur = 60; b.act.s = 0; if (b.bubble !== q) b.bubble = null; diamMenu = 1; } else if (!v && diamMenu) { diamMenu = 0; if (b.act.n === 'diam') b.act.dur = min(b.act.dur, b.act.t + 0.4); } return 0; };
  globalThis.minggir = function (px) { if (!free() || b.act.n === 'ingat' || b.press || tj.m) { W0.longgar = W1.longgar = 9; return 0; } /* tidak bisa minggir: jendelanya dirapatkan dulu, supaya ketukan berikutnya sampai ke aplikasi */ const x = px / D, k = b.x >= x ? 1 : -1, u = b.u, to = b.x + k * u * 2.4, s = to < st.r - u && to > st.l + u ? to : b.x - k * u * 3.4; b.pinSleep = false; b.queue = []; b.setAct('jalan', { to: M.clamp(s, st.l + u, st.r - u), run: 1, react: 1 }); return 1; };
  const flags = () => (b.mask > 0.5 ? 1 : 0) | (b.noDoll ? 2 : 0) | (b.pinSleep ? 4 : 0) | (st.quiet ? 8 : 0) | (R.LANG === 'en' ? 16 : 0) | (b.dog.on || masuk.some((m) => m[0] === 'dogToggle') ? 0 : 64) | (b.cat && !b.cat.on && !masuk.some((m) => m[0] === 'catToggle') ? 256 : 0) | (mute ? 128 : 0);
  let dulu = ''; const kabarkan = () => { const sc = b.act.n === 'ingat' && b.act.o !== null && b.act.o !== undefined ? b.act.o : b.scale, s = JSON.stringify({ f: flags(), h: Math.round(sc * b.baseH), x: Math.round((b.x - st.l) / max(st.r - st.l, 1) * 50) / 50, lihat: R.Ingat.seen }); if (s !== dulu) { dulu = s; N.kabari('keadaan', s); } };

  // ------------------------------------------------------------ pengingat
  // Daftarnya berubah: papan untuk kegiatan yang baru saja dihapus ikut ditutup, juga yang masih menunggu giliran
  const beresKartu = () => { const c = b.card, a = b.act; if (!c) return; const ada = (q) => R.Ingat.list.some((e) => (q.e.id ? e.id === q.e.id : !c.baru || (e.judul === q.e.judul && e.w === q.e.w))) || (!q.e.id && !c.baru);
    if (a.n === 'ingat') { if (a.st < 3 && !ada(c.L[c.i])) { a.st = 3; a.k = 0; a.quiet = 1; a.p3 = 0; } c.L = c.L.filter((q, i) => i <= c.i || ada(q)); return; } c.L = c.L.filter(ada); c.i = 0; if (!c.L.length) b.card = null; };
  globalThis.kabar = function (t) { const n = b.kabar(t); beresKartu(); return n; };
  globalThis.jawab = function (k) { R.Ingat.ok[k] = 1; if (uc.m) globalThis.ucapHabis(); const c = b.card; if (c && b.act.n === 'ingat' && c.L[c.i] && c.L[c.i].k === k) b.ingatOk(); else if (c) { c.L = c.L.filter((q, i) => i <= c.i || q.k !== k); } return 0; };
  globalThis.nanti = function (t) { const o = JSON.parse(t); R.Ingat.seen[o.k] = { n: 0, at: o.at }; const c = b.card; if (c && b.act.n === 'ingat' && c.L[c.i] && c.L[c.i].k === o.k && b.act.st < 3) { b.act.st = 4; b.act.k = 0; b.say('ingatNanti'); } return 0; };
  // contoh papan dari halaman aplikasi
  globalThis.coba = function (t) { const o = JSON.parse(t), w = N.wall(), e = R.Ingat.item({ number: 0, title: o.judul, body: o.isi }, w), n = R.Ingat.next(e, w); b.pinSleep = false; b.ingatkan([{ k: '', e, w: n === null ? R.Ingat.last(e, w) : n, kind: 'lihat' }]); return ''; };
  // pengingat yang tadi dibunyikan notifikasinya waktu Rona tidak kelihatan: papannya ditunjukkan, tanpa lonceng lagi
  globalThis.keluar = function (txt) { const I = R.Ingat, L = []; for (const k of JSON.parse(txt)) { const q = k.split('@'), e = I.list.find((x) => String(x.id) === q[0]); if (e && !I.ok[k]) L.push({ k, e, w: +q[1], kind: q[2] ? 'besok' : 'kini' }); } if (!L.length || b.card || tj.m) return ''; b.ingatkan(L.slice(0, 5), true); return 'ok'; };
  globalThis.perlu = function () { return b.card || b.sign || R.Ingat.due(N.wall()).length ? 1 : 0; };

  // ------------------------------------------------------------ ketahanan
  globalThis.pulih = function () { b.recover(); fkey = ''; b.letAll(); tarik = 0; antre.length = 0; return 0; };
  globalThis.regl = function () { r.regl(gl); kodeK = 0; siapkanKode(); fkey = ''; camK = 0; bersih(); return 0; };
  globalThis.info = function () { const T = globalThis.TT, n = max(T[2], 1); return 'detail ' + gov.level + (gov.lite ? 'r' : '') + (gov.half ? 'h' : '') + ' ' + r.E.w + 'x' + r.E.h + ' ' + b.act.n + ' boneka:' + b.da.n + ' husky:' + b.dog.act.n + ' ' + b.mode + ' x=' + Math.round(b.x) + ' y=' + Math.round(b.y) + ' tinggi=' + Math.round(b.u * 4.1) + ' pulih ' + (b.recovered || 0) + ' pisah ' + pisah + ' jendela ' + J.join('') + ' ganti ' + catat.ganti + ' keluar ' + catat.keluar + ' gagal ' + catat.gagal + ' lambat ' + catat.lambat + ' otak ' + (T[0] / n * 1000).toFixed(2) + ' gambar ' + (T[1] / n * 1000).toFixed(2) + ' ms laju ' + laju + ' batas ' + (b.bt ? b.bt.tk + (b.rehat ? 'r' : '') : 0) + (b.drag ? ' DIPEGANG' : ''); };
  globalThis.teknis = function () { return R.tr('Gambar', 'Picture') + ': ' + (gov.soft ? R.tr('tanpa kartu grafis', 'no graphics chip') : 'HD') + ', ' + R.tr('tingkat', 'level') + ' ' + gov.level + (gov.lite ? 'r' : '') + ', ' + r.E.w + ' x ' + r.E.h + ' px, ' + (gov.slow ? 30 : 60) + ' fps' + R.tr(', kini ', ', now ') + Math.round(60 / laju) + '\n' + R.tr('Batas gerakan', 'Movement limit') + ': ' + (b.bt ? b.bt.tk + (b.rehat ? R.tr(', istirahat', ', resting') : '') : 0) + '\n' + R.tr('Ukuran Rona', 'Rona height') + ': ' + Math.round(b.u * 4.1) + ' dp\n' + R.tr('Pulih otomatis', 'Self-recovered') + ': ' + (b.recovered || 0) + '\n' + R.tr('Jendela', 'Windows') + ': ' + catat.ganti + ', ' + catat.keluar + ', ' + catat.gagal; };
  globalThis.JENDELA = { W0, W1, W2, J, catat, B: () => [B0.vx, B0.vy, B1.vx, B1.vy].map((v) => Math.round(v)).join(), get pisah() { return pisah; }, get satu() { return satu; } };
  globalThis.kotakuji = function () { const o = [], a = (c, m) => { if (c) o.push(c.join() + ',' + m); }; if (satu) a(S_[0] && S_[1] ? gab(S_[0], S_[1]) : S_[0] || S_[1], 1); else { a(S_[0], 1); a(S_[1], 2); } return o.join(';'); };
  const KODE = 'rigid/shadow/SHADOW|rope/shadow/SHADOW|cloth/shadow/SHADOW|rigid/face|rigid/solid|rope/line|rope/skin|rope/solidrope|rigid/skin|cloth/skirt|rope/tail|rope/hair|rigid/outline/OUTLINE|rope/outline/OUTLINE|cloth/outline/OUTLINE SKIRT|rope/outline/OUTLINE HAIR|rigid/lens|rigid/face/THROUGH|rigid/fur|rope/fur|rigid/liquid|rigid/glass|rigid/gum|rigid/papan|rigid/kucing|rope/kucing'.split('|');
})();
