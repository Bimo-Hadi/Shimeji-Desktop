// Kanvas 2D tiruan di atas PlutoVG, cukup untuk lukisan wajah dan balon ucapan.
(function () {
  'use strict';
  const cache = new Map(), parse = (c) => { let v = cache.get(c); if (v) return v; if (c[0] === '#') { const h = c.length === 4 ? c.slice(1).split('').map((x) => x + x).join('') : c.slice(1); v = [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, 1]; } else { const m = c.slice(c.indexOf('(') + 1, c.indexOf(')')).split(',').map(Number); v = [m[0] / 255, m[1] / 255, m[2] / 255, m.length > 3 ? m[3] : 1]; } if (cache.size > 600) cache.clear(); cache.set(c, v); return v; };
  class Grad { constructor(t, v) { this.t = t; this.v = v; this.s = []; } addColorStop(o, c) { const p = parse(c); this.s.push(o, p[0], p[1], p[2], p[3]); } }
  const CAP = { butt: 0, round: 1, square: 2 }, JOIN = { miter: 0, round: 1, bevel: 2 };
  class Ctx {
    constructor(h) { this.h = h; this.st = []; this.reset(); }
    reset() { this.fillStyle = this.strokeStyle = '#000000'; this.lineWidth = 1; this.lineCap = 'butt'; this.lineJoin = 'miter'; this.globalAlpha = 1; this.font = '10px x'; this.textAlign = 'start'; this.textBaseline = 'alphabetic'; }
    save() { this.st.push([this.fillStyle, this.strokeStyle, this.lineWidth, this.lineCap, this.lineJoin, this.globalAlpha, this.font, this.textAlign, this.textBaseline]); N.c2save(this.h); }
    restore() { const s = this.st.pop(); if (!s) return; this.fillStyle = s[0]; this.strokeStyle = s[1]; this.lineWidth = s[2]; this.lineCap = s[3]; this.lineJoin = s[4]; this.globalAlpha = s[5]; this.font = s[6]; this.textAlign = s[7]; this.textBaseline = s[8]; N.c2restore(this.h); }
    setTransform(a, b, c, d, e, f) { N.c2set(this.h, a, b, c, d, e, f); } translate(x, y) { N.c2mul(this.h, 1, 0, 0, 1, x, y); } scale(x, y) { N.c2mul(this.h, x, 0, 0, y, 0, 0); } rotate(a) { const c = Math.cos(a), s = Math.sin(a); N.c2mul(this.h, c, s, -s, c, 0, 0); }
    beginPath() { N.c2begin(this.h); } closePath() { N.c2close(this.h); } moveTo(x, y) { N.c2move(this.h, x, y); } lineTo(x, y) { N.c2line(this.h, x, y); } quadraticCurveTo(a, b, c, d) { N.c2quad(this.h, a, b, c, d); } bezierCurveTo(a, b, c, d, e, f) { N.c2cubic(this.h, a, b, c, d, e, f); }
    ellipse(x, y, rx, ry, r, a0, a1) { N.c2ell(this.h, x, y, rx, ry, r, a0, a1); } arc(x, y, r, a0, a1) { N.c2ell(this.h, x, y, r, r, 0, a0, a1); }
    paint(s) { if (typeof s === 'string') { const c = parse(s); N.c2color(this.h, c[0], c[1], c[2], c[3] * this.globalAlpha); } else N.c2grad(this.h, s.t, s.v, s.s, this.globalAlpha); }
    fill() { this.paint(this.fillStyle); N.c2fill(this.h); } stroke() { this.paint(this.strokeStyle); N.c2stroke(this.h, this.lineWidth, CAP[this.lineCap], JOIN[this.lineJoin]); } clip() { N.c2clip(this.h); }
    fillRect(x, y, w, h) { this.paint(this.fillStyle); N.c2rect(this.h, x, y, w, h); } clearRect() { N.c2clear(this.h); }
    createLinearGradient(a, b, c, d) { return new Grad(0, [a, b, c, d]); } createRadialGradient(a, b, r0, c, d, r1) { return new Grad(1, [c, d, r1, a, b, r0]); }
    size() { const m = /([\d.]+)px/.exec(this.font); return m ? +m[1] : 10; } measureText(t) { return { width: N.c2measure(this.size(), t) }; }
    text(t, x, y) { const s = this.size(), w = this.textAlign === 'center' ? N.c2measure(s, t) / 2 : 0; N.c2text(this.h, s, t, x - w, y + (this.textBaseline === 'middle' ? s * 0.315 : 0)); }
    fillText(t, x, y) { this.text(t, x, y); this.paint(this.fillStyle); N.c2fill(this.h); N.c2begin(this.h); } strokeText(t, x, y) { this.text(t, x, y); this.paint(this.strokeStyle); N.c2stroke(this.h, this.lineWidth, 1, 1); N.c2begin(this.h); }
  }
  globalThis.Ctx2D = Ctx;
})();
