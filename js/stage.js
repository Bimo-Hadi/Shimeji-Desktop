// Panggung web: menaruh Rona di halaman (atau di lapisan bening desktop), meneruskan kursor, dan mengatur ukuran.
(function () {
  'use strict';
  const M = R.M;
  class Stage {
    // opt: {root, bounds(), platforms(), onMenu(x, y), quiet}
    constructor(opt) {
      this.o = opt; const mk = (id) => { const c = document.createElement('canvas'); c.id = id; c.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:transform;transform-origin:0 0'; opt.root.appendChild(c); return c; };
      this.gc = mk('rona-3d'); this.oc = mk('rona-2d'); this.ic = mk('rona-camilan'); this.octx = this.oc.getContext('2d'); this.ictx = this.ic.getContext('2d'); this.ic.style.display = 'none';
      const gl = this.gc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' }); if (!gl) throw new Error('WebGL2 tidak tersedia'); this.gl = gl;
      this.gc.width = this.gc.height = 704; this.r = new R.Rona(gl, 704, 704); this.fc = document.createElement('canvas'); this.fc.width = R.Face.W; this.fc.height = R.Face.H; this.fg = this.fc.getContext('2d');
      const self = this; this.host = { bounds: () => opt.bounds(), ruang: () => (opt.ruang ? opt.ruang() : null), platforms: () => opt.platforms(), get quiet() { return !!self.quiet; }, hour: () => new Date().getHours(), time: () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds() + d.getMilliseconds() / 1000]; }, wall: () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()); }, bunyi: () => { if (!self.mute) self.bunyi(); }, ingatOk: (k) => { if (self.onOk) self.onOk(k); } }; this.b = new R.Brain(this.r, this.host); this.b.baseH = opt.height || 250; this.b.u = this.b.baseH / 4.1;
      { const x = gl.getExtension('WEBGL_debug_renderer_info'), n = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; this.gov = new R.Gov(/swiftshader|llvmpipe|softpipe|basic render|software/i.test(n)); } this.lost = false; document.addEventListener('visibilitychange', () => { this.last = 0; }); this.bad = []; this.gc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); this.gc.addEventListener('webglcontextrestored', () => { this.r.regl(gl); this.fkey = ''; this.lost = false; this.last = 0; }); this.area = new R.Area(32); this.area2 = new R.Area(64, 2); this.last = 0; this.fkey = ''; this.mouse = null; this.over = false; this.resizeFrom = null;
    }
    // satu bingkai yang aman: kalau ada yang salah, Rona pulih sendiri dan halaman tetap jalan. false = benar-benar tidak bisa lanjut
    safe(now) {
      if (this.lost) return true; try { this.frame(now); return true; } catch (e) {
        const B = this.bad = this.bad.filter((t) => now - t < 10000); B.push(now); if (B.length < 3) console.error(e); if (this.gl.isContextLost()) { this.lost = true; return true; }
        try { this.b.recover(); } catch (x) { console.error(x); } if (B.length === 12) { try { this.r.regl(this.gl); this.fkey = ''; } catch (x) { console.error(x); } } return B.length < 40; }
    }
    frame(now) {
      const iv = this.last ? now - this.last : 16; if (this.gov.slow && this.last && iv < 27) return; const dt = this.last ? Math.min(iv / 1000, 0.05) : 0.016; this.last = now; const b = this.b; if (dt < 0.001) return; const c0 = performance.now(); b.sub = this.gov.sub; this.r.E.shSize(this.gov.sh);
      if (this.mouse && this.mouse.t !== this.mt) { b.cursor(this.mouse.x, this.mouse.y, Math.max((this.mouse.t - (this.mt || this.mouse.t - 16)) / 1000, 0.004)); this.mt = this.mouse.t; } else if (this.mouse) b.cursor(this.mouse.x, this.mouse.y, dt);
      b.step(dt); const r = this.r, u = b.u, H = R.VIEW / 2 * u, d = Math.min(window.devicePixelRatio || 1, 2.5), ax = Math.round(b.x), ay = Math.round(b.y), px = (e) => e.toFixed(2) + 'px'; r.spu = u * d; r.prep();
      // bidang gambar mengikuti isi, jadi tidak ada batas kotak
      const e = r.extent(), fy = r.vp[13] / r.vp[15], A = this.area.fit(e[0] * H + b.x - ax - 8, (fy - e[3]) * H + b.y - ay - 8, e[2] * H + b.x - ax + 8, (fy - e[1]) * H + b.y - ay + 8, dt), w = A[2] - A[0], h = A[3] - A[1], ss = R.qualSS(u * 4.1 * d, w * h * d * d, this.gov.level), pw = Math.round(w * d * ss), ph = Math.round(h * d * ss);
      if (pw !== this.gc.width || ph !== this.gc.height) { this.gc.width = pw; this.gc.height = ph; } r.E.w = pw; r.E.h = ph; r.ppu = u * d * ss; r.view(ax + A[0], ay + A[1], ax + A[2], ay + A[3], b.x, b.y, u, b.clipY);
      const fw = u * d < 150 ? 640 : 960; if (fw !== this.fc.width) { R.Face.size(fw); this.fc.width = R.Face.W; this.fc.height = R.Face.H; this.fkey = ''; }
      if (r.sign) { const c = this.sc || (this.sc = Object.assign(document.createElement('canvas'), { width: R.SignDim.W, height: R.SignDim.H })); r.signSync(c.getContext('2d'), () => r.E.setSign(c)); } const k = R.Face.key(r.faceSt); r.render(() => { if (k !== this.fkey) { this.fkey = ''; R.Face.paint(this.fg, r.faceSt); r.E.setFace(this.fc, R.Face.W, R.Face.H); this.fkey = k; } });
      const gs = this.gc.style; gs.width = w + 'px'; gs.height = h + 'px'; gs.transform = 'translate3d(' + (ax + A[0]) + 'px,' + (ay + A[1]) + 'px,0)'; this.box = { x: ax + A[0], y: ay + A[1], w, h };
      const act = R.Overlay.active(b); if (act || this.wasAct) { const g = this.octx, q = this.o.bounds(); if (act) { const L = { l: q.l - b.x, r: q.r - b.x, t: (q.t || 0) - b.y }, x = R.Overlay.extent(g, b, u, L), B = this.area2.fit(x[0] + b.x - ax - 6, x[1] + b.y - ay - 6, x[2] + b.x - ax + 6, x[3] + b.y - ay + 6, dt), ow = B[2] - B[0], oh = B[3] - B[1], ox = ax + B[0], oy = ay + B[1], cw = Math.round(ow * d), ch = Math.round(oh * d); if (cw !== this.oc.width || ch !== this.oc.height) { this.oc.width = cw; this.oc.height = ch; } g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.setTransform(d, 0, 0, d, 0, 0); const os = this.oc.style; os.width = px(ow); os.height = px(oh); os.transform = 'translate3d(' + ox + 'px,' + oy + 'px,0)'; R.Overlay.draw(g, b, ow, oh, u, b.y - oy, { l: q.l - ox, r: q.r - ox, t: (q.t || 0) - oy }, b.x - ox); } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.oc.width, this.oc.height); } } this.wasAct = act;
      const it = b.item, c = this.ic; if (it) { const z = b.u * 0.62, d = window.devicePixelRatio || 1; if (c.width !== Math.round(z * d)) { c.width = c.height = Math.round(z * d); c.style.width = c.style.height = z + 'px'; } const g = this.ictx; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, z, z); R.Overlay.snack(g, z / 2, z / 2, z * 0.42); c.style.display = ''; c.style.transform = 'translate3d(' + (it.x - z / 2) + 'px,' + (it.y - z / 2) + 'px,0)'; } else if (c.style.display !== 'none') c.style.display = 'none';
      // ukur kelancaran: jarak antar bingkai dan waktu kerja; jeda panjang (tab disembunyikan) tidak dihitung
      if (b.act.n !== 'tidur') this.gov.push(performance.now() - c0, NaN, iv, this.gov.slow ? 1000 / 30 : 1000 / 60);
    }
    // lonceng pengingat: empat nada lembut. Peramban baru mengizinkan bunyi setelah halaman diklik sekali
    bunyi() { try { const A = this.ac || (this.ac = new (window.AudioContext || window.webkitAudioContext)()); if (A.state === 'suspended') A.resume().catch(() => { }); const t0 = A.currentTime + 0.03; [659.26, 830.61, 987.77, 1318.51].forEach((f, i) => { for (const [k, v, d] of [[1, 0.16, 0.9], [2.76, 0.035, 0.35], [5.4, 0.012, 0.14]]) { const o = A.createOscillator(), g = A.createGain(), t = t0 + i * 0.16; o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(g).connect(A.destination); o.start(t); o.stop(t + d + 0.05); } }); } catch (e) { } }
    // masukan: koordinat dalam ruang panggung
    point(x, y, t) { this.mouse = { x, y, t: t || performance.now() }; }
    hit(x, y) { return this.b.hit(x, y); }
    down(x, y) { this.point(x, y); this.b.cursor(x, y, 0.016); return this.b.down(x, y); }
    move(x, y) { this.point(x, y); this.b.cursor(x, y, 0.016); this.b.move(x, y); }
    up(x, y) { this.b.up(x, y); }
    wheel(dy) { this.b.resize(this.b.scale * Math.exp(-M.clamp(dy, -120, 120) * 0.0016)); }
    // potret kepala untuk ikon aplikasi
    icon(px) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), r = px * 0.22; g.beginPath(); g.moveTo(r, 0); g.arcTo(px, 0, px, px, r); g.arcTo(px, px, 0, px, r); g.arcTo(0, px, 0, 0, r); g.arcTo(0, 0, px, 0, r); g.closePath(); const gr = g.createLinearGradient(0, 0, 0, px); gr.addColorStop(0, '#eaf6ff'); gr.addColorStop(1, '#6fb4ff'); g.fillStyle = gr; g.fill(); g.clip(); const R0 = this.r, hc = R0.mats.hc, n = Math.max(px, 256), u = n / 2.84; this.gc.width = this.gc.height = R0.E.w = R0.E.h = n; R0.view((hc[0] - 1.42) * u, -(hc[1] + 0.10 + 1.42) * u, (hc[0] + 1.42) * u, -(hc[1] + 0.10 - 1.42) * u, 0, 0, u); R0.render(null); g.drawImage(this.gc, 0, 0, px, px); return c.toDataURL('image/png'); }
  }
  R.Stage = Stage;
})();
