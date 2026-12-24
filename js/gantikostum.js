// Berganti kostum: menyiapkan bentuknya sedikit-sedikit, berputar, lalu mengucapkan selamat. Tanggalnya ada di kostum.js.
(function () {
  'use strict';
  const M = R.M, T = R.KOSTUM, P = R.Rona.prototype;
  // ---------- mengganti kostum
  const B = R.Brain.prototype, ACT = R.ACT, { ease, bump, chance, pick } = R.HELP, sm = M.smooth, PI = Math.PI;
  Object.assign(R.SAY, { kos_natal: ['Selamat Natal, {n}!', 'Ho ho ho~', 'Jingle bells~'], kos_tahunbaru: ['Selamat Tahun Baru, {n}!', 'Tiga, dua, satu... yeay!'], kos_imlek: ['Gong xi fa cai, {n}!', 'Angpaonya mana?'], kos_valentine: ['Happy Valentine, {n}~', 'Cokelat buat {n}!'], kos_lebaran: ['Selamat Lebaran, {n}!', 'Mohon maaf lahir dan batin', 'Ada nastar nggak?'], kos_kartini: ['Selamat Hari Kartini!', 'Habis gelap, terbitlah terang'], kos_merdeka: ['Merdeka!', 'Dirgahayu Indonesia!'], kos_batik: ['Selamat Hari Batik, {n}!', 'Cinta batik~'], kos_halloween: ['Trick or treat!', 'Boo! Kaget?'], kos_ultah: ['Selamat ulang tahun, {n}!', 'Tiup lilinnya, {n}!'], kos_biasa: ['Balik ke jas lab~', 'Siap kerja lagi!'] });
  // semua bentuk yang dibutuhkan sebuah kostum
  P.kosNama = function (id) { const k = T[id], L = []; if (k) for (const t of ['rona', 'boneka', 'husky', 'kucing']) for (const n of (k[t].topi || []).concat(k[t].punggung || [])) if (!L.includes(n)) L.push(n); return L; };
  // menyiapkan satu bentuk setiap dipanggil, jadi gambarnya tidak tersendat. true = semuanya sudah siap
  P.kosSiap = function (id) { for (const n of this.kosNama(id)) if (!(this.KG && this.KG[n])) { this.kosGeo(n); return false; } return true; };
  // bentuk yang tidak dipakai lagi dibuang dari kartu grafis
  P.kosBersih = function (id) { const pakai = this.kosNama(id); for (const n in this.KG || {}) if (!pakai.includes(n)) { if (this.E.buang) this.E.buang(this.KG[n]); delete this.KG[n]; } };
  P.naikTopi = function () { return this.kos ? this.kos.rona.naik || 0 : 0; };
  ACT.gantiKostum = { start(z, a) { a.d = pick([-1, 1]); a.st = 0; a.k = 0; }, run(z, a, q, dt) {
    if (a.st === 0) { const s = z.r.kosSiap(a.id); q.pel[1] -= 0.16; q.hL = [-0.62, 0.86, 0.46]; q.hR = [0.62, 0.86, 0.46]; q.smile = 1; q.mo = 0.3; q.gy = 0.3; if (s && a.t > 0.35) { a.st = 1; a.k = 0; } return a.t < 6; }
    a.k += dt; if (a.st === 1) { const T1 = 1.25, u = Math.min(a.k / T1, 1); q.yaw = a.d * ease(u) * 4 * PI; q.spinYaw = 1; q.hL = [-0.80, 1.72, 0.10]; q.hR = [0.80, 1.72, 0.10]; q.oL = q.oR = 1; q.fL = [-0.10, 0, 0]; q.fR = [0.08, 0.14, -0.06]; q.hop = bump(u) * 0.16; q.smile = 1; q.open = 0; q.mo = 0.45; if (chance(dt * 26)) z.puff('spark', 1, (Math.random() - 0.5) * 2.2, 0.4 + Math.random() * 3.4, { s: 0.9, d: 0.7 }); if (u > 0.5 && !a.p) { a.p = 1; z.r.kosPakai(a.id); z.r.kosBersih(a.id); z.kosId = a.id; z.puff('ring', 1, 0, 1.6, { vx: 0, vy: 0, d: 0.5, s: 3.2 }); z.puff('star', 8, 0, 2.0); z.puff('smoke', 5, 0, 0.6, { s: 1.2 }); if (z.dog && z.dog.on) z.puff('spark', 3, (z.dog.x - z.x) / z.u, 0.9); if (z.cat && z.cat.on) z.puff('spark', 3, (z.cat.x - z.x) / z.u, 0.8); } a.last = q.yaw; if (u >= 1) { a.st = 2; a.k = 0; z.sp.yaw.y -= a.d * 4 * PI; z.sp.yaw.x = z.sp.yaw.y; if (!a.diam) z.say('kos_' + (a.id || 'biasa')); if (z.dog && z.dog.on && z.dog.mode === 'floor') z.dogAct('joget', { react: 1, dur: 2.4 }); if (z.cat && z.cat.on && z.cat.mode === 'floor') z.catAct('hoki', { react: 1 }); } return true; }
    const t = a.k, w = Math.sin(t * 7), k = sm(0, 0.35, t) * (1 - sm(2.1, 2.6, t)); q.pel[1] -= 0.05 * k; q.hL = M.mix3([-0.57, 1.05, 0.17], [-0.92, 1.66 + w * 0.05, 0.22], k); q.hR = M.mix3([0.57, 1.05, 0.17], [0.92, 1.66 - w * 0.05, 0.22], k); q.oL = q.oR = 1; q.hd[2] += w * 0.07 * k; q.hop = Math.max(Math.sin(t * 7), 0) * 0.05 * k; q.smile = 1; q.mo = 0.55; q.blush = 1.1; return t < 2.7; } };
  // id = nama kostum atau '' untuk jas lab. langsung = tanpa putaran, dipakai waktu baru muncul
  B.kostum = function (id, langsung) { id = T[id] ? id : ''; this.kosMau = id; if (id === (this.kosId || '')) return; if (langsung) { this.r.kosPakai(id); this.r.kosBersih(id); this.kosId = id; } };
  // dipanggil tiap langkah: berganti begitu Rona sedang santai di lantai, dan memilih sendiri menurut tanggal kalau disuruh otomatis
  B.kostumStep = function (dt) {
    if (this.kosCara === undefined) return; this.kosCd = (this.kosCd === undefined ? 0 : this.kosCd) - dt; if (this.kosCd < 0) { this.kosCd = 20; const w = this.h.wall ? this.h.wall() : Date.now() - new Date().getTimezoneOffset() * 6e4, id = this.kosCara === 'auto' ? R.kostumHari(w, this.kosUltah || 0) : this.kosCara === 'biasa' ? '' : this.kosCara; if (id !== this.kosMau) this.kostum(id, this.t < 0.5); if (id === (this.kosId || '')) this.kosSegera = 0; }
    if ((this.kosMau || '') !== (this.kosId || '') && this.act.n !== 'gantiKostum' && this.mode === 'floor' && !this.drag && !this.pull && !this.maskHeld && !this.card && !['ingat', 'dengar', 'pikir', 'jawab'].includes(this.act.n) && (this.kosSegera || !this.act.react && this.act.n !== 'tidur')) { this.interrupt('gantiKostum', { id: this.kosMau || '', diam: 0 }); this.kosSegera = 0; } };
  // dipilih sendiri oleh Bimo: dipakai sekarang juga, walaupun Rona sedang tidur, bergaya, atau memanjat
  B.kostumSegera = function () { this.pinSleep = false; this.touch = this.t; this.kosCd = -1; this.kosSegera = 1; if (this.mode !== 'floor' && this.mode !== 'air' && !this.drag && this.lepas) this.lepas(); };
  // cara: 'auto', 'biasa', atau nama kostum; ultah: bulan * 100 + hari, 0 kalau belum diisi
  B.kostumAtur = function (cara, ultah) { this.kosCara = cara === 'biasa' || T[cara] ? cara : 'auto'; if (ultah !== undefined) this.kosUltah = ultah; this.kosCd = -1; };
})();
