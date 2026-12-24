// Matematika kecil: vektor, matriks 4x4 (kolom dulu), acak, dan pegas orde dua.
var R = globalThis.R = globalThis.R || {};
(function () {
  'use strict';
  const M = R.M = {};
  M.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  M.lerp = (a, b, t) => a + (b - a) * t;
  M.smooth = (a, b, x) => { const t = M.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  M.add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  M.sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  M.mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  M.mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  M.dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  M.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  M.len = (a) => Math.hypot(a[0], a[1], a[2]);
  M.norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  M.mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  M.ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  M.matMul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) {
      const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
      o[c * 4] = a[0] * x + a[4] * y + a[8] * z + a[12] * w;
      o[c * 4 + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * w;
      o[c * 4 + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * w;
      o[c * 4 + 3] = a[3] * x + a[7] * y + a[11] * z + a[15] * w;
    }
    return o;
  };
  // Rotasi urutan Y (hadap) lalu X (angguk) lalu Z (miring), ditambah posisi.
  M.trs = (p, rx, ry, rz, s) => {
    s = s === undefined ? 1 : s;
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    return [
      (cy * cz + sy * sx * sz) * s, (cx * sz) * s, (-sy * cz + cy * sx * sz) * s, 0,
      (-cy * sz + sy * sx * cz) * s, (cx * cz) * s, (sy * sz + cy * sx * cz) * s, 0,
      (sy * cx) * s, (-sx) * s, (cy * cx) * s, 0,
      p[0], p[1], p[2], 1];
  };
  M.scaleM = (m, x, y, z) => [m[0] * x, m[1] * x, m[2] * x, 0, m[4] * y, m[5] * y, m[6] * y, 0, m[8] * z, m[9] * z, m[10] * z, 0, m[12], m[13], m[14], 1];
  M.pt = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  M.dir = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
  // Kebalikan matriks kaku berskala seragam.
  M.invRigid = (m) => {
    const s2 = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], k = 1 / s2;
    const a = m[0] * k, b = m[4] * k, c = m[8] * k, d = m[1] * k, e = m[5] * k, f = m[9] * k, g = m[2] * k, h = m[6] * k, i = m[10] * k;
    const x = m[12], y = m[13], z = m[14];
    return [a, b, c, 0, d, e, f, 0, g, h, i, 0, -(a * x + d * y + g * z), -(b * x + e * y + h * z), -(c * x + f * y + i * z), 1];
  };
  M.persp = (fovy, asp, n, f) => { const t = 1 / Math.tan(fovy / 2), d = 1 / (n - f); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * d, -1, 0, 0, 2 * f * n * d, 0]; };
  M.ortho = (l, r, b, t, n, f) => [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1];
  M.look = (e, c, u) => {
    const z = M.norm(M.sub(e, c)), x = M.norm(M.cross(u, z)), y = M.cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -M.dot(x, e), -M.dot(y, e), -M.dot(z, e), 1];
  };
  // Matriks dari tiga sumbu dan posisi.
  M.basis = (x, y, z, p, s) => { s = s || 1; return [x[0] * s, x[1] * s, x[2] * s, 0, y[0] * s, y[1] * s, y[2] * s, 0, z[0] * s, z[1] * s, z[2] * s, 0, p[0], p[1], p[2], 1]; };

  // Acak berbenih, dipakai saat membentuk model supaya hasilnya selalu sama.
  M.rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // Pegas orde dua: f = kecepatan, z = redaman, r = dorongan awal. Dipakai di semua sendi supaya halus.
  M.Spring = class {
    constructor(v, f, z, r) { this.y = v; this.v = 0; this.x = v; this.set(f || 3, z === undefined ? 0.7 : z, r || 0); }
    set(f, z, r) { const w = 2 * Math.PI * f; this.k1 = z / (Math.PI * f); this.k2 = 1 / (w * w); this.k3 = r * z / w; }
    step(dt, x) {
      if (!(x - x === 0)) x = this.x - this.x === 0 ? this.x : 0; if (!(this.y - this.y === 0 && this.v - this.v === 0)) { this.y = this.x = x; this.v = 0; } // angka rusak tidak diteruskan
      const xd = (x - this.x) / dt; this.x = x;
      const k2 = Math.max(this.k2, 1.1 * (dt * dt / 4 + dt * this.k1 / 2), dt * this.k1); // batas ketiga mencegah getaran bolak-balik tiap gambar saat pegasnya kaku atau komputernya lambat
      this.y += dt * this.v;
      this.v += dt * (x + this.k3 * xd - this.y - this.k1 * this.v) / k2;
      return this.y;
    }
    snap(x) { this.x = this.y = x; this.v = 0; }
  };
  M.hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  M.css = (c, a) => 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + (a === undefined ? 1 : a) + ')';
})();
