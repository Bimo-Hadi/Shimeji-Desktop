// Batas gerakan, supaya baterai awet. Sesudah bergerak sebentar tanpa diajak main, Rona, husky, dan bonekanya istirahat. Makin lama didiamkan, makin lama istirahatnya,
// sampai akhirnya mereka tertidur. Begitu disentuh, diajak bicara, atau ada pengingat, mereka langsung aktif lagi.
(function () {
  'use strict';
  const M = R.M, B = R.Brain.prototype, ACT = R.ACT, DOG = R.DOG, { rnd, pick, wpick, chance, sit, prone } = R.HELP, sm = M.smooth;
  // Semuanya detik. gerak = lama bergerak di antara dua istirahat, main = lama bergerak sesudah disentuh, rehat = istirahat pertama, maks = istirahat terlama, kantuk = didiamkan berapa lama sampai tertidur
  const T = R.BATAS = [null,
    { gerak: [16, 26], main: [30, 45], rehat: [40, 65], maks: 300, kantuk: 240 }, // 1 = sedang
    { gerak: [7, 11], main: [14, 20], rehat: [80, 120], maks: 600, kantuk: 80 }, // 2 = hemat
    { gerak: [0, 0], main: [5, 8], rehat: [600, 600], maks: 600, kantuk: 0 }]; // 3 = baterainya hampir habis: tidur saja
  const antara = (r) => rnd(r[0], r[1]);
  Object.assign(R.SAY, { rehat: ['Istirahat dulu ya~', 'Duduk bentar, {n}', 'Capek dikit~'] }); if (R.EN) Object.assign(R.EN.EN, { rehat: ['Short break~', 'Sitting down for a bit, {n}', 'A little tired~'] });

  /** tk = 0 bebas, 1 sedang, 2 hemat, 3 hampir habis */
  B.batas = function (tk) { tk = T[tk] ? tk : 0; const l = this.bt; if ((l ? l.tk : 0) === tk) return; if (!tk) { this.bangunkan(); this.bt = null; return; } const K = T[tk]; this.bt = { tk, sisa: l ? Math.min(l.sisa, antara(K.gerak)) : antara(K.main), rehat: l && l.rehat > 0 ? Math.min(l.rehat, K.maks) : 0, n: l ? l.n : 0, dari: l ? l.dari : this.t }; };
  /** istirahatnya selesai sekarang juga */
  B.bangunkan = function () { const bt = this.bt, D = this.dog, C = this.cat, a = this.act, d = this.da; if (bt) bt.rehat = 0; if (C && C.act.diam) C.act.dur = Math.min(C.act.dur, C.act.t + rnd(0.2, 0.9)); if (a && a.diam) a.dur = Math.min(a.dur, a.t + 0.2); if (D && D.act.diam) D.act.dur = Math.min(D.act.dur, D.act.t + rnd(0.2, 0.9)); if (d && d.diam) d.dur = Math.min(d.dur, d.t + rnd(0.2, 0.9)); };
  /** baru muncul lagi di layar: bergerak sebentar, lalu istirahat seperti biasa */
  B.segar = function () { const bt = this.bt; if (!bt) return; this.bangunkan(); bt.sisa = antara(T[bt.tk].gerak); bt.n = 0; bt.dari = this.t; };
  B.batasStep = function (dt) {
    const bt = this.bt, K = T[bt.tk]; if (this.t - this.touch < 0.4 || this.card || this.drag || this.pull || this.maskHeld || this.sibuk) { if (bt.rehat > 0) this.bangunkan(); bt.sisa = antara(K.main); bt.n = 0; bt.dari = this.t; return; }
    if (bt.rehat > 0) { const D = this.dog; if (this.blinkT > 0) this.blinkT += dt * 0.45; if (D && D.bl > 0) D.bl += dt * 0.55; if (this.cat && this.cat.bl > 0) this.cat.bl += dt * 0.55; if (this.dbT > 0.2) this.dbT += dt * 0.55; /* berkedip lebih jarang */ bt.rehat -= dt; if (bt.rehat <= 0) { bt.sisa = antara(K.gerak); this.bangunkan(); } } else bt.sisa -= dt;
  };
  Object.defineProperty(B, 'rehat', { get() { return !!(this.bt && this.bt.rehat > 0); } });
  // semuanya sedang istirahat atau tidur dan tidak ada balon atau benda yang bergerak, jadi gambarnya cukup sesekali dihitung
  Object.defineProperty(B, 'tenang', { get() { const c = (a) => !!(a && a.diam), D = this.dog, K = this.cat; return this.rehat && c(this.act) && (this.noDoll || c(this.da)) && (!D || !D.on || c(D.act)) && (!K || !K.on || c(K.act)) && !this.bubble && !this.card && !this.press && !this.drag && (this.act.n === 'tidur' || !this.fx.length); } });

  const next0 = B.next; B.next = function () {
    const bt = this.bt, q0 = this.queue[0]; if (!bt || this.mode !== 'floor' || this.card || this.pinSleep || q0 && q0[0] === 'jam') return next0.call(this);
    if (bt.rehat <= 0 && bt.sisa > 0) { if (this.act.diam && this.act.n === 'tidur' && !q0) return this.setAct('regang'); return next0.call(this); } // bangun tidur: menggeliat dulu
    const K = T[bt.tk], ph = this.phase(), malam = ph === 'larut' || ph === 'dini'; if (bt.rehat <= 0) { bt.rehat = Math.min(antara(K.rehat) * Math.pow(1.5, bt.n), K.maks); bt.n++; bt.malam = malam && chance(0.5); if (bt.n === 1 && bt.tk < 3) this.say('rehat', 0, 0.35); }
    this.queue.length = 0; const tidur = this.t - bt.dari > K.kantuk || bt.malam; this.setAct(tidur ? 'tidur' : 'rehat'); this.act.diam = 1; this.act.dur = Math.max(tidur ? bt.rehat : Math.min(bt.rehat, rnd(18, 34)), 4);
  };
  const dog0 = B.dogNext; if (dog0) B.dogNext = function () { const bt = this.bt, D = this.dog; if (!bt || bt.rehat <= 0 || D.next) return dog0.call(this); this.dogAct(this.act.n === 'tidur' || chance(0.3) ? 'tidur' : 'rehat'); D.act.diam = 1; D.act.dur = Math.max(Math.min(bt.rehat, rnd(20, 44)), 4); };
  const doll0 = B.dollNext; if (doll0) B.dollNext = function () { const bt = this.bt; if (!bt || bt.rehat <= 0) return doll0.call(this); this.dollAct(this.act.n === 'tidur' ? 'tidur' : pick(['diam', 'duduk'])); this.da.diam = 1; this.da.dur = Math.max(this.act.n === 'tidur' ? bt.rehat : Math.min(bt.rehat, rnd(20, 44)), 4); };

  // Pose istirahat hampir tidak bergerak: hanya bernapas, berkedip, dan sesekali menengok. Semakin tenang gerakannya, semakin jarang gambarnya perlu dihitung
  const lihat = (a, dt, L) => { a.w = (a.w === undefined ? rnd(2, 5) : a.w) - dt; if (a.w < 0) { a.w = antara(L); a.lx = chance(0.4) ? 0 : rnd(-0.7, 0.7); a.ly = rnd(-0.2, 0.3); } return [a.lx || 0, a.ly || 0]; };
  const ekor = (z, a, q) => { if (q.prone) return; if (!a.ek) a.ek = q.tail[0]; q.tail[0] = a.ek; q.tail[2] -= Math.sin(z.t * 1.7) * 0.18; q.tail[3] -= Math.sin(z.t * 0.9) * 0.14; };
  ACT.rehat = { start(z, a) { a.d = pick([-1, 1]); a.s = wpick([[0, 3], [1, 2.4], [2, 2]]); }, run(z, a, q, dt) {
    const on = !!(z.ground && z.ground.id !== 'floor'), l = lihat(a, dt, [5, 11]);
    if (a.s === 2 && !on) { prone(z, a, q, a.d); q.fL = [-0.17, 0.50, -1.24]; q.fR = [0.17, 0.72, -1.20]; } else { sit(z, a, q, on); ekor(z, a, q); if (!on) { q.fLr = -0.60; q.fRr = -0.66; if (a.s === 0) { q.hL = [-0.34, 1.62, 0.70]; q.hR = [0.34, 1.62, 0.70]; q.hd[0] += 0.10; } } }
    q.look = 0; q.gx = l[0]; q.gy = l[1]; q.hd[1] += l[0] * 0.26; q.hd[0] += l[1] * 0.12; q.mouth = 'cat'; return a.t < a.dur; } };
  const tidur0 = ACT.tidur.run; ACT.tidur.run = function (z, a, q, dt) { const v = tidur0.call(this, z, a, q, dt); if (a.diam) { ekor(z, a, q); if (q.prone) { q.fL[2] = -1.22; q.fR[2] = -1.22; } } return v; };
  if (R.DOLL) { const duduk0 = R.DOLL.duduk.run; R.DOLL.duduk.run = function (z, a, d, w, dt) { if (!a.diam) return duduk0.call(this, z, a, d, w, dt); const t = a.t; a.t = 0; duduk0.call(this, z, a, d, w, dt); a.t = t; d.yaw = a.sd * 0.2; return t < a.dur; }; } // kakinya tidak diayun
  if (DOG) DOG.rehat = { start(z, D, a) { a.dur = 20; a.s = pick([-1, 1]); a.k = rnd(5, 12); }, run(z, D, a, q, dt) { const v = DOG.baring.run(z, D, a, q, dt), l = lihat(a, dt, [6, 13]); a.k -= dt; if (a.k < -0.9) a.k = rnd(12, 26); const g = a.k < 0; q.wagA = g ? 0.24 : 0; q.wagF = g ? 1.8 : 0.4; q.earL = q.earR = g ? 0.25 : 0.12; q.look = 0; q.gx = l[0]; q.gy = l[1]; q.hd[1] += l[0] * 0.5; return v; } };
  if (DOG) { const tidur1 = DOG.tidur.run; DOG.tidur.run = function (z, D, a, q, dt) { const v = tidur1.call(this, z, D, a, q, dt); if (a.diam) { q.wagA = 0; q.earL = q.earR = 0.45 * sm(0, 1.4, a.t); } return v; }; }
  // kucing putihnya, kalau ada
  const CAT = R.CAT, cat0 = B.catNext; if (CAT && cat0) {
    B.catNext = function () { const bt = this.bt, D = this.cat; if (!bt || bt.rehat <= 0 || D.next) return cat0.call(this); this.catAct(this.act.n === 'tidur' || chance(0.35) ? 'tidur' : 'rehat'); D.act.diam = 1; D.act.dur = Math.max(this.act.n === 'tidur' ? bt.rehat : Math.min(bt.rehat, rnd(20, 44)), 4); };
    CAT.rehat = { start(z, D, a) { a.dur = 20; a.s = pick([-1, 1]); }, run(z, D, a, q, dt) { const v = CAT.roti.run(z, D, a, q, dt), l = lihat(a, dt, [6, 13]); q.hd[0] -= Math.sin(a.t * 0.8) * 0.02; q.earL = q.earR = 0; q.wagA = 0; q.look = 0; q.gx = l[0]; q.gy = l[1]; q.hd[1] += l[0] * 0.45; return v; } };
    const tidur2 = CAT.tidur.run; CAT.tidur.run = function (z, D, a, q, dt) { const v = tidur2.call(this, z, D, a, q, dt); if (a.diam) { q.wagA = 0; q.earL = q.earR = 0; if (a.z < 1.7 && a.z > 1.6) a.z = 9; } return v; };
  }
})();
