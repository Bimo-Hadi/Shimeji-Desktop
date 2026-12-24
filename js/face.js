// Lukisan wajah: mata, bulu mata, alis, mulut, rona pipi. Digambar ke kanvas lalu ditempel ke kepala 3D.
(function () {
  'use strict';
  const M = R.M, F = R.Face = {};
  F.W = 640; F.H = 504; F.RECT = [-0.95, -0.95, 1.9, 1.496]; // x, y, lebar, tinggi dalam satuan kepala
  F.size = (w) => { F.W = w; F.H = Math.round(w * 0.7875); }; // kanvas wajah dibesarkan saat Rona besar supaya tetap tajam
  const U = 45, EX = 18.9, EY = 6.4; // 45 satuan lukis = 1 satuan kepala
  F.U = U; F.EX = EX; F.EY = EY;
  const mixp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // Kelopak atas dan bawah sebagai kurva Bezier [x0,y0,x1,y1,x2,y2,x3,y3]
  const UO = [-10.0, 1.6, -7.6, -13.6, 5.2, -18.6, 11.9, -3.6], LO = [-10.0, 1.6, -8.0, 14.8, 7.6, 16.6, 11.9, -3.6];
  const DC = [-9.6, 3.6, -6.4, 9.8, 6.0, 10.2, 11.6, 1.2], UC = [-9.8, 5.2, -5.6, -5.6, 5.8, -6.4, 11.2, 3.2];
  F.lids = (open, smile, tilt) => { const c = mixp(DC, UC, smile), o = M.clamp(open, 0, 1.12); if (tilt) { c[1] -= 3.4 * tilt; c[3] -= 2.2 * tilt; c[5] += 1.8 * tilt; c[7] += 5.0 * tilt; } const u = mixp(c, UO, o), h = o < 1 ? 4 * o * (1 - o) * (1 - 0.75 * M.clamp(-(tilt || 0) * 1.6, 0, 1)) : 0; u[1] -= 2.0 * h; u[3] -= 3.6 * h; u[5] -= 0.4 * h; u[7] += 2.7 * h; return [u, mixp(c, LO, o)]; }; // h: kelopak setengah turun melengkung lembut, tidak miring seperti marah
  const bz = F.bz = (c, t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, d = 3 * s * t * t, e = t * t * t; return [a * c[0] + b * c[2] + d * c[4] + e * c[6], a * c[1] + b * c[3] + d * c[5] + e * c[7]]; };
  const ell = (g, x, y, rx, ry, rot) => { g.beginPath(); g.ellipse(x, y, Math.max(rx, 0.01), Math.max(ry, 0.01), rot || 0, 0, Math.PI * 2); };
  const taper = (g, pts, w0, w1, w2) => { // garis yang tebalnya berubah
    const n = pts.length, L = [], Q = [];
    for (let i = 0; i < n; i++) { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)], t = i / (n - 1), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; const w = (t < 0.5 ? M.lerp(w0, w1, t * 2) : M.lerp(w1, w2, t * 2 - 1)) / 2; L.push([pts[i][0] - dy / l * w, pts[i][1] + dx / l * w]); Q.push([pts[i][0] + dy / l * w, pts[i][1] - dx / l * w]); }
    g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]); for (let i = n - 1; i >= 0; i--) g.lineTo(Q[i][0], Q[i][1]); g.closePath(); g.fill();
  };
  const LASH = '#3a1c14', LASH2 = '#7d4026';

  function eye(g, side, st) {
    const op = side < 0 ? st.open[0] : st.open[1], sm = st.smile, L = F.lids(op, sm, st.lt || 0), u = L[0], l = L[1];
    g.save(); g.translate(side * EX, EY); g.scale(side, 1);
    const crossed = st.style === 'x' || st.style === 'swirl';
    if (crossed) {
      g.strokeStyle = LASH; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
      if (st.style === 'x') { g.moveTo(8, -6.5); g.lineTo(-6.5, 1.5); g.lineTo(8, 9); g.stroke(); }
      else { for (let i = 0; i <= 46; i++) { const a = i / 46 * Math.PI * 5.2 + st.t * 6, r = 0.8 + i / 46 * 9; const x = Math.cos(a) * r, y = 1 + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
      g.restore(); return;
    }
    if (op > 0.06) {
      g.save(); g.beginPath(); g.moveTo(u[0], u[1]); g.bezierCurveTo(u[2], u[3], u[4], u[5], u[6], u[7]); g.bezierCurveTo(l[4], l[5], l[2], l[3], l[0], l[1]); g.closePath(); g.clip();
      let gr = g.createLinearGradient(0, -12, 0, 12); gr.addColorStop(0, '#d5c6cf'); gr.addColorStop(0.34, '#f8f4f6'); gr.addColorStop(1, '#ffffff'); g.fillStyle = gr; g.fillRect(-14, -18, 28, 36);
      const gx = (st.gx * 2.7 - (st.cross || 0) * 3.4 * side) * side + 0.5, gy = st.gy * 2.2 - 0.6, k = st.iris; const rx = 8.7 * k, ry = 11.3 * k;
      g.save(); g.translate(gx, gy);
      ell(g, 0, 0, rx, ry); g.save(); g.clip();
      gr = g.createLinearGradient(0, -ry, 0, ry); gr.addColorStop(0, '#4b1a0a'); gr.addColorStop(0.3, '#93390c'); gr.addColorStop(0.58, '#e9791a'); gr.addColorStop(0.82, '#ffc045'); gr.addColorStop(1, '#ffeb9c'); g.fillStyle = gr; g.fillRect(-rx, -ry, rx * 2, ry * 2);
      // serat iris
      g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + 0.1, c = Math.cos(a), s = Math.sin(a), r0 = 0.46, r1 = 0.80 + 0.12 * ((i * 7) % 3) / 2; g.strokeStyle = s > -0.2 ? 'rgba(255,238,170,0.34)' : 'rgba(255,170,90,0.20)'; g.lineWidth = 0.55; g.beginPath(); g.moveTo(c * rx * r0, s * ry * r0); g.lineTo(c * rx * r1, s * ry * r1); g.stroke(); }
      // pantulan terang di bawah, bayangan kelopak di atas
      gr = g.createRadialGradient(0, ry * 0.78, 0.5, 0, ry * 0.78, rx * 1.05); gr.addColorStop(0, 'rgba(255,250,196,0.95)'); gr.addColorStop(0.45, 'rgba(255,226,120,0.45)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(-rx, -ry, rx * 2, ry * 2);
      gr = g.createLinearGradient(0, -ry, 0, ry * 0.1); gr.addColorStop(0, 'rgba(34,8,6,0.72)'); gr.addColorStop(1, 'rgba(34,8,6,0)'); g.fillStyle = gr; g.fillRect(-rx, -ry, rx * 2, ry * 1.2);
      // cincin khas bunglon
      g.strokeStyle = 'rgba(255,214,122,0.55)'; g.lineWidth = 0.75; ell(g, 0, 0.3, rx * 0.60, ry * 0.60); g.stroke();
      g.restore();
      g.strokeStyle = '#34110a'; g.lineWidth = 1.15; ell(g, 0, 0, rx - 0.4, ry - 0.4); g.stroke();
      // pupil
      if (st.style === 'star') { g.fillStyle = '#fff7c9'; star(g, 0, 0, 5.6, 2.1, 5, -Math.PI / 2); g.fill(); }
      else if (st.style === 'heart') { g.fillStyle = '#ff5f57'; heart(g, 0, 0.6, 4.6); g.fill(); }
      else { gr = g.createRadialGradient(0, 0, 0.4, 0, 0, 4.8 * k); gr.addColorStop(0, '#1d0705'); gr.addColorStop(0.72, '#260a06'); gr.addColorStop(1, 'rgba(38,10,6,0)'); g.fillStyle = gr; ell(g, 0, 0, 3.7 * k, 5.2 * k); g.fill(); }
      // kilau: arah cahaya sama untuk kedua mata
      const hx = -2.9 * side, sn = st.shine === undefined ? 1 : st.shine, w = Math.min(sn, 1.35); if (st.glow > 0.05) { const q = g.createRadialGradient(0, 0, 0.5, 0, 0, rx); q.addColorStop(0, 'rgba(255,244,170,' + 0.95 * st.glow + ')'); q.addColorStop(0.5, 'rgba(255,150,40,' + 0.65 * st.glow + ')'); q.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = q; ell(g, 0, 0, rx, ry); g.fill(); g.fillStyle = '#2a0803'; ell(g, 0, 0, 1.3 * k, 6.2 * k); g.fill(); } g.fillStyle = '#ffffff'; if (sn > 0.05) {
      ell(g, hx, -4.6, 2.75 * w, 3.7 * w, -0.35 * side); g.fill(); ell(g, hx * 0.35 + 3.2 * side, 5.4, 1.5, 1.8, 0); g.fill(); ell(g, hx + 6.0 * side, -6.0, 0.8, 0.95, 0); g.fill();
      g.fillStyle = 'rgba(214,240,255,0.55)'; ell(g, 3.6 * side, 1.2, 0.8, 1.7, 0.3 * side); g.fill(); if (sn > 1.15) { g.fillStyle = 'rgba(255,255,255,0.9)'; ell(g, hx - 1.0 * side, 2.6, 1.0, 1.2, 0); g.fill(); ell(g, 0.6 * side, 7.6, 1.9, 0.9, 0); g.fill(); } }
      g.restore();
      // bayangan lembut kelopak pada bola mata
      g.strokeStyle = 'rgba(70,24,18,0.30)'; g.lineWidth = 4.6; g.beginPath(); g.moveTo(u[0], u[1] + 1); g.bezierCurveTo(u[2], u[3] + 1.4, u[4], u[5] + 1.4, u[6], u[7] + 1); g.stroke();
      g.restore();
      // sudut dalam dan garis bawah
      g.strokeStyle = 'rgba(150,70,48,0.75)'; g.lineWidth = 0.95; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 8; i++) { const p = bz(l, 0.34 + i / 8 * 0.58); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke();
      g.fillStyle = LASH2; for (const q of [[0.70, 2.3, 0.62], [0.82, 2.9, 0.42]]) { const p = bz(l, q[0]); taper(g, [p, [p[0] + Math.cos(q[2]) * q[1] * 0.6, p[1] + Math.sin(q[2] + 0.5) * q[1] * 0.6], [p[0] + Math.cos(q[2]) * q[1], p[1] + Math.sin(q[2]) * q[1]]], 1.1, 0.7, 0.1); }
      // lipatan kelopak
      const c0 = M.clamp((op - 0.25) * 1.6, 0, 1); g.strokeStyle = 'rgba(176,92,66,' + (0.75 * c0) + ')'; g.lineWidth = 0.95; g.beginPath(); for (let i = 0; i <= 10; i++) { const p = bz(u, 0.16 + i / 10 * 0.70), dy = -3.5 - 0.7 * Math.sin(i / 10 * Math.PI); if (i) g.lineTo(p[0] + 0.5, p[1] + dy); else g.moveTo(p[0] + 0.5, p[1] + dy); } g.stroke();
    }
    // garis bulu mata atas: tebal di tengah, melancip ke luar
    const N = 16, A = [], B = []; const cl = 1 - M.clamp(op * 2.2, 0, 1);
    for (let i = 0; i <= N; i++) { const t = i / N, p = bz(u, t), a = bz(u, Math.max(t - 0.02, 0)), b = bz(u, Math.min(t + 0.02, 1)), dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.hypot(dx, dy) || 1; const w = M.lerp((0.45 + 3.75 * M.smooth(0.06, 0.52, t)) * (1 - 0.30 * M.smooth(0.82, 1, t)), 2.5 * Math.pow(Math.sin(Math.PI * (0.08 + t * 0.84)), 0.6), cl); A.push([p[0] - dy / ln * -0.35, p[1] + dx / ln * 0.35]); B.push([p[0] + dy / ln * w, p[1] - dx / ln * w]); }
    const e = bz(u, 1), out = [e[0] + 3.6, e[1] - M.lerp(3.9, sm > 0.5 ? -1.2 : 1.6, cl)];
    const gr2 = g.createLinearGradient(0, -14, 0, 6); gr2.addColorStop(0, LASH); gr2.addColorStop(1, LASH2); g.fillStyle = gr2; g.beginPath(); g.moveTo(A[0][0], A[0][1]); for (let i = 1; i <= N; i++) g.lineTo(A[i][0], A[i][1]); g.lineTo(out[0], out[1]); for (let i = N; i >= 0; i--) g.lineTo(B[i][0], B[i][1]); g.closePath(); g.fill();
    g.restore();
  }
  const star = F.star = (g, x, y, r, r2, n, a0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r2 : r; if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
  const heart = F.heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.15, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.8, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); g.closePath(); };

  function brow(g, side, st) {
    const h = st.brow[0], a = st.brow[1], lop = (st.bl || 0) * side, bi = (st.bi || 0) - a * 0.9, bo = (st.bo || 0) + a * 0.25 + Math.max(lop, 0) * 0.9; // positif = naik
    g.save(); g.translate(side * EX, EY - 17.6 - h * 3.2); g.scale(side, 1); const y = (t) => -(M.lerp(bi, bo, t) * 4.6), pinch = Math.max(-bi, 0) * 1.6;
    g.fillStyle = M.css(st.browCol, 0.94); taper(g, [[-7.6 - pinch, 1.5 + y(0)], [-4 - pinch * 0.7, -0.3 + y(0.2)], [0.5, -1.3 + y(0.46)], [5.5, -0.9 + y(0.74)], [10.2, 1.3 + y(1)]], 1.5, 2.4, 0.4); g.restore();
  }
  function mouth(g, st) {
    const m = st.mouth, o = st.mo; g.save(); g.translate(st.mx || 0, 24.6); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#a14536'; g.lineWidth = 1.45;
    const w = st.mw || 1;
    if (m === 'au') {
      const tr = st.tr ? Math.sin(st.t * 38) * 0.35 * st.tr : 0, c = st.mc, wx = 5.6 * w * (1 + tr * 0.06), sk = st.ms || 0, up = st.up || 0, h = o * 9.2, yl = -c * 1.9 + Math.max(sk, 0) * 0 + (sk < 0 ? sk * 2.6 : 0), yr = -c * 1.9 - (sk > 0 ? sk * 2.6 : 0), top = c * 1.5 - up * 1.8 + tr * 0.4, bot = c * 2.6 + h + tr * 0.5;
      const lipT = (n) => { g.bezierCurveTo(-wx * 0.45, top + (c > 0 ? 0.6 : -0.6) * n, wx * 0.45, top + (c > 0 ? 0.6 : -0.6) * n, wx, yr); };
      if (o < 0.07) { g.beginPath(); g.moveTo(-wx, yl); g.bezierCurveTo(-wx * 0.42, c * 2.9 + tr, wx * 0.42, c * 2.9 + tr, wx, yr); g.stroke(); if (Math.abs(sk) > 0.3) { const q = sk > 0 ? 1 : -1; g.lineWidth = 1; g.beginPath(); g.moveTo(q * wx - q * 0.6, (q > 0 ? yr : yl) - 1.3); g.lineTo(q * wx + q * 0.8, (q > 0 ? yr : yl) + 0.7); g.stroke(); } if (c > 0.5) { g.lineWidth = 1; g.beginPath(); g.moveTo(-wx - 0.7, yl - 0.7); g.lineTo(-wx + 0.4, yl + 0.5); g.moveTo(wx + 0.7, yr - 0.7); g.lineTo(wx - 0.4, yr + 0.5); g.stroke(); } if (c < -0.4) { g.lineWidth = 1; g.beginPath(); g.moveTo(-2, 4.6); g.quadraticCurveTo(0, 3.8, 2, 4.6); g.stroke(); } }
      else { const pth = () => { g.beginPath(); g.moveTo(-wx, yl); lipT(1); g.bezierCurveTo(wx * 0.92, bot * 0.78 + yr * 0.2, wx * 0.5, bot, 0, bot); g.bezierCurveTo(-wx * 0.5, bot, -wx * 0.92, bot * 0.78 + yl * 0.2, -wx, yl); g.closePath(); }; g.save(); pth(); g.clip(); const gr = g.createLinearGradient(0, -2, 0, bot + 1); gr.addColorStop(0, '#5e161c'); gr.addColorStop(1, '#a93639'); g.fillStyle = gr; g.fillRect(-14, -8, 28, bot + 14);
        if (st.mt > 0.3) { g.fillStyle = '#fffdf8'; g.fillRect(-14, -8, 28, bot + 14); g.strokeStyle = 'rgba(120,60,60,0.55)'; g.lineWidth = 0.7; const my = (top + bot) / 2; g.beginPath(); g.moveTo(-14, my - c * 1.6); g.quadraticCurveTo(0, my + c * 1.6, 14, my - c * 1.6); g.stroke(); for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * wx * 0.235, -6); g.lineTo(i * wx * 0.225, bot + 2); g.stroke(); } if (st.fang > 0.3) { g.fillStyle = '#5e161c'; for (let i = -5; i <= 5; i++) { const x = i * wx * 0.19; g.beginPath(); g.moveTo(x - wx * 0.085, my + c); g.lineTo(x, top - 1); g.lineTo(x + wx * 0.085, my + c); g.closePath(); g.fill(); } } }
        else { if (o > 0.28) { g.fillStyle = '#ff8f86'; ell(g, 0, bot * 0.99, wx * 0.62, (bot - top) * 0.36); g.fill(); } g.fillStyle = '#fffdf8'; if (c > -0.25) { g.beginPath(); g.moveTo(-wx, yl - 3); g.lineTo(-wx, yl); g.bezierCurveTo(-wx * 0.45, top + 1.5, wx * 0.45, top + 1.5, wx, yr); g.lineTo(wx, yr - 3); g.closePath(); g.fill(); } const fn = (q) => { g.beginPath(); g.moveTo(q * wx * 0.34, top); g.lineTo(q * wx * 0.52, top + 3.4); g.lineTo(q * wx * 0.72, top - 0.6); g.closePath(); g.fill(); }; if (c > -0.2) fn(1); if (st.fang > 0.3) fn(-1); }
        g.restore(); g.strokeStyle = '#a14536'; g.lineWidth = 1.45; pth(); g.stroke(); }
      if (st.drool > 0.3) { g.fillStyle = 'rgba(178,226,255,0.95)'; g.strokeStyle = 'rgba(80,150,205,0.9)'; g.lineWidth = 0.7; const dy = 3.2 + Math.sin(st.t * 3) * 0.9; g.beginPath(); g.moveTo(wx - 1.5, yr + 0.5); g.quadraticCurveTo(wx + 1.3, yr + dy, wx - 0.6, yr + dy + 2.2); g.quadraticCurveTo(wx - 2.5, yr + dy, wx - 1.5, yr + 0.5); g.closePath(); g.fill(); g.stroke(); }
    }
    else if (m === 'smile' && o < 0.08) { g.beginPath(); g.moveTo(-5.6 * w, -0.9); g.bezierCurveTo(-3.4 * w, 2.5, 3.4 * w, 2.5, 5.6 * w, -0.9); g.stroke(); g.lineWidth = 1; g.beginPath(); g.moveTo(-6.3 * w, -1.5); g.lineTo(-5.2 * w, -0.4); g.moveTo(6.3 * w, -1.5); g.lineTo(5.2 * w, -0.4); g.stroke(); }
    else if (m === 'smile') {
      const h = 2 + o * 8.4, ww = 5.4 * w + o * 1.3; const p = () => { g.beginPath(); g.moveTo(-ww, -1.3); g.bezierCurveTo(-ww * 0.4, 0.2, ww * 0.4, 0.2, ww, -1.3); g.bezierCurveTo(ww * 0.95, h * 0.72, ww * 0.5, h, 0, h); g.bezierCurveTo(-ww * 0.5, h, -ww * 0.95, h * 0.72, -ww, -1.3); g.closePath(); };
      g.save(); p(); g.clip(); const gr = g.createLinearGradient(0, -1, 0, h); gr.addColorStop(0, '#6d1d22'); gr.addColorStop(1, '#b23c3c'); g.fillStyle = gr; g.fillRect(-12, -3, 24, h + 5); g.fillStyle = '#ff958a'; ell(g, 0, h * 0.98, ww * 0.66, h * 0.46); g.fill(); g.fillStyle = '#ffb7ab'; ell(g, -0.8, h * 0.80, ww * 0.26, h * 0.12); g.fill();
      g.fillStyle = '#fffdf8'; g.beginPath(); g.moveTo(-ww, -1.6); g.bezierCurveTo(-ww * 0.4, 1.4, ww * 0.4, 1.4, ww, -1.6); g.lineTo(ww, -4); g.lineTo(-ww, -4); g.closePath(); g.fill(); g.beginPath(); g.moveTo(ww * 0.34, -0.4); g.lineTo(ww * 0.52, 2.5); g.lineTo(ww * 0.72, -0.8); g.closePath(); g.fill(); g.restore(); p(); g.stroke();
    }
    else if (m === 'cat') { g.beginPath(); g.moveTo(-5.4, -0.8); g.bezierCurveTo(-4.8, 2.6, -0.9, 2.6, 0, -0.4); g.bezierCurveTo(0.9, 2.6, 4.8, 2.6, 5.4, -0.8); g.stroke(); }
    else if (m === 'smirk') { g.beginPath(); g.moveTo(-4.4, 1.0); g.bezierCurveTo(-1.6, 2.6, 3.0, 1.8, 6.0, -1.9); g.stroke(); g.lineWidth = 1; g.beginPath(); g.moveTo(5.4, -2.7); g.lineTo(6.8, -1.2); g.stroke(); g.fillStyle = '#fffdf8'; g.beginPath(); g.moveTo(2.0, 1.3); g.lineTo(3.1, 3.5); g.lineTo(4.2, 0.4); g.closePath(); g.fill(); g.lineWidth = 0.7; g.stroke(); }
    else if (m === 'o') { const r = 1.7 + o * 3.1; g.fillStyle = '#7a2327'; ell(g, 0, 1.2, r * 0.88, r); g.fill(); g.stroke(); }
    else if (m === 'pout') { g.beginPath(); g.moveTo(-3.6, 2.2); g.bezierCurveTo(-1.6, -0.6, 1.6, -0.6, 3.6, 2.2); g.stroke(); }
    else if (m === 'wavy') { g.beginPath(); g.moveTo(-6, 0.6); g.bezierCurveTo(-4.6, -1.8, -3.2, -1.8, -2, 0.6); g.bezierCurveTo(-0.8, 3, 0.8, 3, 2, 0.6); g.bezierCurveTo(3.2, -1.8, 4.6, -1.8, 6, 0.6); g.stroke(); }
    else if (m === 'bleh') { g.fillStyle = '#ff8d84'; g.beginPath(); g.moveTo(-0.6, 1.2); g.bezierCurveTo(-0.8, 7.2, 5.2, 7.2, 4.6, 0.8); g.closePath(); g.fill(); g.lineWidth = 0.9; g.stroke(); g.beginPath(); g.moveTo(2, 1.8); g.lineTo(2, 4.4); g.stroke(); g.lineWidth = 1.45; g.beginPath(); g.moveTo(-5.4, -0.9); g.bezierCurveTo(-3, 2.4, 3, 2.4, 5.8, -1.1); g.stroke(); }
    else if (m === 'chew') { const c = Math.sin(st.t * 16) * 0.8; g.beginPath(); g.moveTo(-3.2, c * 0.4); g.bezierCurveTo(-1, 1.6 + c, 1, 1.6 + c, 3.2, c * 0.4); g.stroke(); }
    g.restore();
  }
  // Kunci keadaan wajah: kalau tidak berubah, lukisan lama dipakai lagi supaya ringan
  F.key = (st) => { const r = (v, k) => Math.round(v * k); return [r(st.open[0], 40), r(st.open[1], 40), r(st.smile, 12), st.style, r(st.gx, 40), r(st.gy, 40), r(st.iris, 40), r(st.brow[0], 16), r(st.brow[1], 16), st.mouth, r(st.mo, 30), r(st.blush, 14), r(st.sweat, 8), r(st.vein, 8), r(st.mw || 1, 20), r(st.browCol[0], 30), r(st.browCol[1], 30), st.style === 'swirl' || st.mouth === 'chew' || st.tears > 0.05 || st.tr > 0.05 || st.drool > 0.3 ? r(st.t, 30) : 0, r(st.mc || 0, 20), r(st.ms || 0, 12), r(st.mt || 0, 4), r(st.fang || 0, 4), r(st.up || 0, 8), r(st.nose || 0, 8), r(st.bi || 0, 16), r(st.bo || 0, 16), r(st.bl || 0, 10), r(st.shine === undefined ? 1 : st.shine, 10), r(st.glow || 0, 10), r(st.gloom || 0, 12), r(st.pale || 0, 8), r(st.red || 0, 8), r(st.puff || 0, 8), r(st.tears || 0, 10), r(st.cross || 0, 10), r(st.lt || 0, 12), st.drool > 0.3 ? 1 : 0].join(); };
  F.paint = (g, st) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, F.W, F.H); const k = F.W / (F.RECT[2] * U);
    g.setTransform(k, 0, 0, k, -F.RECT[0] * U * k, (F.RECT[1] + F.RECT[3]) * U * k); // titik nol = pusat kepala, y ke bawah
    for (const s of [-1, 1]) { const x = s * 27.2, y = 18.6, b = st.blush; const gr = g.createRadialGradient(x, y, 0.5, x, y, 9.2); gr.addColorStop(0, 'rgba(255,112,92,' + 0.62 * b + ')'); gr.addColorStop(0.55, 'rgba(255,124,102,' + 0.32 * b + ')'); gr.addColorStop(1, 'rgba(255,130,110,0)'); g.save(); g.translate(x, y); g.scale(1, 0.62); g.translate(-x, -y); g.fillStyle = gr; ell(g, x, y, 9.4, 9.4); g.fill(); g.restore();
      if (b > 0.35) { g.strokeStyle = 'rgba(232,84,70,' + 0.55 * M.clamp((b - 0.35) * 1.6, 0, 1) + ')'; g.lineWidth = 0.9; g.lineCap = 'round'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 3 + 0.9, y - 1.5); g.lineTo(x + i * 3 - 0.9, y + 1.5); g.stroke(); } } }
    if (st.red > 0.02) { const gr = g.createRadialGradient(0, 8, 6, 0, 8, 40); gr.addColorStop(0, 'rgba(255,84,64,' + 0.34 * st.red + ')'); gr.addColorStop(1, 'rgba(255,84,64,0)'); g.fillStyle = gr; g.fillRect(-42, -30, 84, 74); }
    if (st.pale > 0.02) { const gr = g.createLinearGradient(0, -30, 0, 26); gr.addColorStop(0, 'rgba(96,128,214,' + 0.60 * st.pale + ')'); gr.addColorStop(1, 'rgba(150,180,240,0)'); g.fillStyle = gr; g.fillRect(-42, -34, 84, 62); }
    if (st.gloom > 0.02) { const gr = g.createLinearGradient(0, -30, 0, 24); gr.addColorStop(0, 'rgba(20,22,70,' + 0.88 * st.gloom + ')'); gr.addColorStop(0.62, 'rgba(36,36,96,' + 0.55 * st.gloom + ')'); gr.addColorStop(1, 'rgba(50,50,120,0)'); g.fillStyle = gr; g.fillRect(-42, -36, 84, 62); g.strokeStyle = 'rgba(14,16,58,' + 0.55 * st.gloom + ')'; g.lineWidth = 0.9; for (let i = 0; i < 9; i++) { const x = -30 + i * 7.5; g.beginPath(); g.moveTo(x, -26); g.lineTo(x, -12 + ((i * 5) % 7)); g.stroke(); } }
    if (st.puff > 0.02) { for (const q of [-1, 1]) { g.strokeStyle = 'rgba(206,112,84,' + 0.75 * st.puff + ')'; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(q * 11, 21.5); g.quadraticCurveTo(q * 14.6, 26, q * 11.6, 30.5); g.stroke(); const gr = g.createRadialGradient(q * 19, 24, 1, q * 19, 24, 11); gr.addColorStop(0, 'rgba(255,196,170,' + 0.7 * st.puff + ')'); gr.addColorStop(1, 'rgba(255,196,170,0)'); g.fillStyle = gr; ell(g, q * 19, 24, 11, 9); g.fill(); } }
    if (st.nose > 0.05) { g.strokeStyle = 'rgba(196,98,72,' + 0.8 * Math.min(st.nose, 1) + ')'; g.lineWidth = 0.95; g.lineCap = 'round'; for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(q * (2.4 + i * 0.6), 11.4 + i * 2.4); g.lineTo(q * (5.4 + i * 0.6), 9.6 + i * 2.6); g.stroke(); } }
    g.strokeStyle = 'rgba(206,112,84,0.85)'; g.lineWidth = 1.15; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.7, 16.2); g.lineTo(0.8, 16.7); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.5)'; ell(g, -0.6, 14.6, 0.8, 0.6); g.fill();
    mouth(g, st); eye(g, -1, st); eye(g, 1, st); brow(g, -1, st); brow(g, 1, st);
    if (st.tears > 0.05) { for (const q of [-1, 1]) { const T = st.tears, x = q * (EX + 3), y0 = EY + 11; g.fillStyle = 'rgba(172,226,255,' + 0.92 * Math.min(T * 1.4, 1) + ')'; g.strokeStyle = 'rgba(74,146,214,' + 0.9 * Math.min(T * 1.4, 1) + ')'; g.lineWidth = 0.8; ell(g, x - q * 1, y0 - 0.6, 5.2 * T, 1.9 * T); g.fill(); g.stroke(); const n = T > 0.75 ? 2 : 1; for (let i = 0; i < n; i++) { const u = (st.t * 0.75 + i * 0.5 + (q > 0 ? 0.23 : 0)) % 1, yy = y0 + 1 + u * 17, xx = x + q * (1.5 - u * 5.5), r = 1.9 * T * Math.sin(Math.PI * Math.min(u * 1.15 + 0.12, 1)); g.beginPath(); g.moveTo(xx, yy - r * 2.1); g.bezierCurveTo(xx + r * 1.2, yy - r * 0.2, xx + r * 1.1, yy + r, xx, yy + r); g.bezierCurveTo(xx - r * 1.1, yy + r, xx - r * 1.2, yy - r * 0.2, xx, yy - r * 2.1); g.closePath(); g.fill(); g.stroke(); } } }
    if (st.sweat > 0) { g.fillStyle = 'rgba(178,232,255,' + st.sweat + ')'; g.strokeStyle = 'rgba(74,150,196,' + st.sweat + ')'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(33, -14); g.bezierCurveTo(37, -7, 37.4, -3.4, 33.6, -3.2); g.bezierCurveTo(29.8, -3.2, 30, -8, 33, -14); g.closePath(); g.fill(); g.stroke(); }
    if (st.vein > 0) { g.strokeStyle = 'rgba(230,70,60,' + st.vein + ')'; g.lineWidth = 1.7; g.save(); g.translate(-29, -15); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(1.4, 4.2); g.bezierCurveTo(1.8, 1.8, 1.8, 1.8, 4.2, 1.4); g.stroke(); } g.restore(); }
  };
})();
