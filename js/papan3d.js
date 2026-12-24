// Papan kayu pengingat: tiga bilah kayu di atas satu tiang. Seratnya digambar di shader, tulisannya dari kanvas 2D.
(function () {
  'use strict';
  const M = R.M, S = R.Mesh.S, G = R.Mesh, P = R.Rona ? R.Rona.prototype : null;
  // dua bilah: yang lebar untuk nama kegiatan, yang sempit untuk waktunya, jadi tidak ada celah kayu yang mencoret tulisan
  const D = R.SignDim = { w: 3.30, h: 2.04, y: 2.46, x: 2.92, W: 800, H: 496, a: [1.65, 0.68, 0.34, 0.010], b: [1.47, 0.315, -0.70, -0.012] };
  R.buildSign = (O) => {
    const W = [0.87, 0.64, 0.40], h = 0.036, plank = (w, t, ph) => G.sdf((p) => S.box(p, [0, 0, 0], [w + 0.020 * Math.sin(p[1] * 9 + ph) - 0.012 * Math.cos(p[1] * 21 + ph), t + 0.008 * Math.sin(p[0] * 3.1 + ph), 0.052], 0.042), [-w - 0.10, -t - 0.08, -0.12], [w + 0.10, t + 0.08, 0.12], h, () => ({ c: W, m: 1 })); // ujungnya sedikit tidak rata seperti kayu yang digergaji tangan
    O.plank = plank(D.a[0], D.a[1], 0.6); O.plank2 = plank(D.b[0], D.b[1], 2.4);
    O.pole = G.sdf((p) => { const y = p[1], t = M.clamp((0.30 - y) / 0.30, 0, 1); return S.box(p, [0, 1.60, 0], [0.095 - 0.055 * t, 1.60, 0.070 - 0.035 * t], 0.030); }, [-0.16, -0.06, -0.14], [0.16, 3.28, 0.14], h, () => ({ c: M.mul(W, 0.94), m: 2 }));
  };
  if (!P) return;
  // q = {x, y: letak kaki papan (satuan, terhadap telapak Rona), k: ukuran 0..1+, r: miring, z, s: sisi}
  const mat = (q) => M.matMul(M.trs([q.x, q.y, q.z], 0, -q.s * 0.10, 0), M.trs([0, 0, 0], q.tilt || 0, 0, q.r || 0, q.k));
  P.signItems = function (add) {
    const q = this.sign; if (!q || !(q.k > 0.015)) return; const m0 = mat(q), ln = [0.30, 0.17, 0.10, 1];
    add(this.G.pole, 'papan', { b0: M.matMul(m0, M.trs([0, 0, -0.10], 0, 0, 0)), line: ln, cast: true, free: true, misc: [9, 0, 0, 0] });
    for (let i = 0; i < 2; i++) { const e = i ? D.b : D.a; add(i ? this.G.plank2 : this.G.plank, 'papan', { b0: M.matMul(m0, M.trs([0, D.y + e[2], i * 0.02], 0, 0, e[3])), line: ln, cast: true, free: true, misc: [i, e[2], 0, q.glow || 0], col: [D.w / 2, D.h / 2, 0, 0], col2: [e[0], e[1], 0, 0] }); }
  };
  // tulisan dilukis ulang hanya saat isinya berganti. up(o) mengunggah kanvasnya ke kartu grafis
  P.signSync = function (g, up) { const o = this.signO; if (!o || !this.sign || this.signDone === o) return; R.signPaint(g, o); up(o); this.signDone = o; };
  P.signExtent = function (s) { const q = this.sign; if (!q || !(q.k > 0.015)) return; const m0 = mat(q), at = (x, y) => M.pt(m0, [x, y, 0]); for (const a of [-1, 1]) for (const b of [-1, 1]) s(at(a * (D.w / 2 + 0.06), D.y + b * (D.h / 2 + 0.03)), 0.14); s(at(0, 0.02), 0.14); };
  // ---- tulisan di papan. o = {judul, waktu, kecil}
  const wrap = (g, t, w) => { const out = []; let l = ''; for (const k of t.split(/\s+/).filter(Boolean)) { let a = k; const n = l ? l + ' ' + a : a; if (g.measureText(n).width <= w) { l = n; continue; } if (l) { out.push(l); l = ''; } while (g.measureText(a).width > w && a.length > 1) { let c = a.length - 1; while (c > 1 && g.measureText(a.slice(0, c) + '-').width > w) c--; out.push(a.slice(0, c) + '-'); a = a.slice(c); } l = a; } if (l) out.push(l); return out; };
  R.signPaint = (g, o) => {
    const W = D.W, H = D.H, F = R.Overlay ? R.Overlay.font : '"Baloo 2", sans-serif', cx = W / 2, area = 331 - 44; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    let L, fs = 118; for (; fs > 40; fs -= 4) { g.font = '800 ' + fs + 'px ' + F; L = wrap(g, o.judul, W - 96); if (L.length <= (fs > 98 ? 1 : fs > 76 ? 2 : fs > 66 ? 3 : 4) && L.length * fs * 1.02 <= area) break; } if (L.length > 4) { L.length = 4; L[3] = L[3].replace(/.{1,3}$/, '…'); }
    const lh = fs * 1.02, y0 = 22 + area / 2 - (L.length - 1) * lh / 2 + fs * 0.03; g.font = '800 ' + fs + 'px ' + F; L.forEach((t, i) => { const y = y0 + i * lh; g.lineWidth = fs * 0.17; g.strokeStyle = 'rgba(255,240,214,.80)'; g.strokeText(t, cx, y); g.fillStyle = '#17306b'; g.fillText(t, cx, y); });
    // pita waktu bercat biru
    let f2 = 62; g.font = '700 ' + f2 + 'px ' + F; while (g.measureText(o.waktu).width > W - 220 && f2 > 30) { f2 -= 3; g.font = '700 ' + f2 + 'px ' + F; } const tw = g.measureText(o.waktu).width, bw = Math.min(tw + 84, W - 130), bh = 92, x = cx - bw / 2, y = 418 - bh / 2, r = 24; g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + bw - r, y); g.quadraticCurveTo(x + bw, y, x + bw, y + r); g.lineTo(x + bw, y + bh - r); g.quadraticCurveTo(x + bw, y + bh, x + bw - r, y + bh); g.lineTo(x + r, y + bh); g.quadraticCurveTo(x, y + bh, x, y + bh - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); g.fillStyle = '#1f55cf'; g.fill(); g.fillStyle = '#ffffff'; g.fillText(o.waktu, cx, y + bh / 2 + f2 * 0.04);
    if (o.kecil) { g.font = '700 40px ' + F; g.textAlign = 'right'; g.fillStyle = '#17306b'; const w = g.measureText(o.kecil).width; g.textAlign = 'center'; g.fillText(o.kecil, W - 78 - w / 2, 36); }
  };
})();
