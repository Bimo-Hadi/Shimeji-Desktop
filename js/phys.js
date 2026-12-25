// Fisika: partikel dengan batas jarak (position based dynamics), pegas implisit, dan tabrakan kapsul.
// Dipakai untuk rambut, rok, ekor, tali hoodie, pita topeng, dan benang boneka.
(function () {
  'use strict';
  class Phys {
    constructor(n, nc) {
      this.n = 0; this.nc = 0; this.cap = n; this.ccap = nc;
      this.P = new Float32Array(n * 3); this.V = new Float32Array(n * 3); this.O = new Float32Array(n * 3); this.T = new Float32Array(n * 3);
      // W massa balik, K kekuatan pegas ke bentuk asal (rad/dtk), Z redaman pegas, D hambatan udara, G gravitasi, A pengaruh angin, B topeng tabrakan, S jarak kulit
      for (const k of ['W', 'K', 'Z', 'D', 'G', 'A', 'S', 'U']) this[k] = new Float32Array(n); this.cg = new Float32Array([0, 1, 0]); // U = 1: kain yang tetap jatuh searah badan (cg) walaupun badan terbalik
      this.B = new Int32Array(n);
      this.ca = new Int32Array(nc); this.cb = new Int32Array(nc); this.cr = new Float32Array(nc); this.cs = new Float32Array(nc); this.ct = new Int32Array(nc);
      this.La = new Int32Array(nc >> 1); this.Lb = new Int32Array(nc >> 1); this.Lr = new Float32Array(nc >> 1); this.nL = 0; // rantai yang tidak boleh melar
      this.col = new Float32Array(32 * 8); this.cbit = new Int32Array(32); this.ncol = 0; this.floor = 0; this.time = 0;
      this.wind = [0, 0, 0]; this.gust = new Float32Array(8); // titik angin kursor: x y z, vx vy vz, jari-jari, kuat
    }
    add(p, o) {
      const i = this.n++, k = i * 3; if (i >= this.cap) throw new Error('partikel penuh');
      this.P[k] = this.O[k] = this.T[k] = p[0]; this.P[k + 1] = this.O[k + 1] = this.T[k + 1] = p[1]; this.P[k + 2] = this.O[k + 2] = this.T[k + 2] = p[2];
      this.W[i] = o.w === undefined ? 1 : o.w; this.K[i] = o.k || 0; this.Z[i] = o.z === undefined ? 0.6 : o.z; this.D[i] = o.d === undefined ? 0.6 : o.d; this.G[i] = o.g === undefined ? 1 : o.g; this.A[i] = o.a === undefined ? 1 : o.a; this.B[i] = o.b || 0; this.S[i] = o.s || 0; this.U[i] = o.u || 0;
      return i;
    }
    link(a, b, s, rest, type) {
      const c = this.nc++, i = a * 3, j = b * 3; if (c >= this.ccap) throw new Error('batas penuh');
      this.ca[c] = a; this.cb[c] = b; this.cs[c] = s === undefined ? 1 : s; this.ct[c] = type || 0;
      this.cr[c] = rest !== undefined && rest !== null ? rest : Math.hypot(this.P[i] - this.P[j], this.P[i + 1] - this.P[j + 1], this.P[i + 2] - this.P[j + 2]); return c;
    }
    // Rantai dari pangkal ke ujung (helai rambut, ekor, lipatan kain): tiap ruas paling panjang mx kali ukuran aslinya, secepat apa pun dia bergerak.
    chain(ids, mx, len) { for (let n = 1; n < ids.length; n++) { const a = ids[n - 1], b = ids[n], i = a * 3, j = b * 3, c = this.nL++; if (c >= this.La.length) throw new Error('rantai penuh'); this.La[c] = a; this.Lb[c] = b; this.Lr[c] = (len ? len(n) : Math.hypot(this.P[i] - this.P[j], this.P[i + 1] - this.P[j + 1], this.P[i + 2] - this.P[j + 2])) * mx; } }
    clearCol() { this.ncol = 0; }
    capsule(a, b, r, bit) { const c = this.ncol++, k = c * 8, f = this.col; f[k] = a[0]; f[k + 1] = a[1]; f[k + 2] = a[2]; f[k + 3] = b[0]; f[k + 4] = b[1]; f[k + 5] = b[2]; f[k + 6] = r; this.cbit[c] = bit; }
    // Geser seluruh titik saat badan pindah di layar, supaya rambut dan kain tertinggal lalu menyusul.
    shift(x, y, z) { const P = this.P, O = this.O, n = this.n; for (let i = 0, k = 0; i < n; i++, k += 3) { P[k] -= x; P[k + 1] -= y; P[k + 2] -= z; O[k] -= x; O[k + 1] -= y; O[k + 2] -= z; } }
    step(dt, sub, iters) {
      const h = dt / sub, P = this.P, V = this.V, O = this.O, T = this.T, n = this.n, W = this.W, K = this.K, Z = this.Z, D = this.D, G = this.G, A = this.A, S = this.S, B = this.B, gu = this.gust, col = this.col;
      const U = this.U, c0 = this.cg[0], c1 = this.cg[1], c2 = this.cg[2]; const g = -11.5, w = this.wind, gr2 = gu[6] * gu[6];
      for (let s = 0; s < sub; s++) {
        this.time += h; const t = this.time;
        for (let i = 0, k = 0; i < n; i++, k += 3) {
          O[k] = P[k]; O[k + 1] = P[k + 1]; O[k + 2] = P[k + 2];
          if (W[i] === 0) { P[k] = T[k]; P[k + 1] = T[k + 1]; P[k + 2] = T[k + 2]; continue; }
          let vx = V[k], vy = V[k + 1], vz = V[k + 2], x = P[k], y = P[k + 1], z = P[k + 2];
          const a = A[i], dr = 1 / (1 + D[i] * h);
          const n1 = Math.sin(t * 2.1 + x * 2.3 + y * 1.7), n2 = Math.sin(t * 3.3 + y * 2.9 - z * 2.1);
          const gi = G[i] * g; vx += h * a * (w[0] + n1 * 0.55); vz += h * a * (w[2] + n2 * 0.55); if (U[i] > 0) { vx += h * gi * c0; vy += h * (gi * c1 + a * (w[1] + n2 * 0.22)); vz += h * gi * c2; } else vy += h * (gi + a * (w[1] + n2 * 0.22));
          if (gu[7] > 0) { const dx = x - gu[0], dy = y - gu[1], dz = (z - gu[2]) * 0.6, q = dx * dx + dy * dy + dz * dz; if (q < gr2) { const f = 1 - q / gr2, m = gu[7] * f * f * a * h; vx += (gu[3] + dx * 0.9) * m; vy += (gu[4] + dy * 0.6) * m; vz += (gu[5] - 0.3 * Math.abs(gu[3])) * m; } }
          vx *= dr; vy *= dr; vz *= dr;
          const o = K[i];
          if (o > 0) { const f = 1 + 2 * h * Z[i] * o, oo = o * o, ho = h * oo, hh = h * ho, di = 1 / (f + hh), px = x, py = y, pz = z;
            x = (f * px + h * vx + hh * T[k]) * di; y = (f * py + h * vy + hh * T[k + 1]) * di; z = (f * pz + h * vz + hh * T[k + 2]) * di; }
          else { x += h * vx; y += h * vy; z += h * vz; }
          P[k] = x; P[k + 1] = y; P[k + 2] = z;
        }
        const nc = this.nc, ca = this.ca, cb = this.cb, cr = this.cr, cs = this.cs, ct = this.ct;
        for (let it = 0; it < iters; it++) for (let c = 0; c < nc; c++) {
          const a = ca[c], b = cb[c], i = a * 3, j = b * 3, wa = W[a], wb = W[b], ws = wa + wb; if (ws === 0) continue;
          const dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
          if (ct[c] === 1 && l < cr[c]) continue; if (ct[c] === 2 && l > cr[c]) continue;
          const m = (l - cr[c]) / l * cs[c] / ws, ma = m * wa, mb = m * wb;
          P[i] += dx * ma; P[i + 1] += dy * ma; P[i + 2] += dz * ma; P[j] -= dx * mb; P[j + 1] -= dy * mb; P[j + 2] -= dz * mb;
        }
        const La = this.La, Lb = this.Lb, Lr = this.Lr; for (let c = 0, m = this.nL; c < m; c++) { const j = Lb[c]; if (W[j] === 0) continue; const a = La[c] * 3, b = j * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], l2 = dx * dx + dy * dy + dz * dz, r = Lr[c]; if (l2 > r * r) { const f = r / Math.sqrt(l2); P[b] = P[a] + dx * f; P[b + 1] = P[a + 1] + dy * f; P[b + 2] = P[a + 2] + dz * f; } }
        for (let i = 0, k = 0; i < n; i++, k += 3) {
          if (W[i] === 0) { V[k] = V[k + 1] = V[k + 2] = 0; continue; }
          let fr = 1; const bit = B[i];
          if (bit) { const sk = S[i];
            for (let c = 0; c < this.ncol; c++) { if (!(this.cbit[c] & bit)) continue; const q = c * 8, ax = col[q], ay = col[q + 1], az = col[q + 2], bx = col[q + 3] - ax, by = col[q + 4] - ay, bz = col[q + 5] - az, r = col[q + 6] + sk;
              const px = P[k] - ax, py = P[k + 1] - ay, pz = P[k + 2] - az, bb = bx * bx + by * by + bz * bz; let u = bb > 1e-8 ? (px * bx + py * by + pz * bz) / bb : 0; u = u < 0 ? 0 : u > 1 ? 1 : u;
              const dx = px - bx * u, dy = py - by * u, dz = pz - bz * u, d2 = dx * dx + dy * dy + dz * dz;
              if (d2 < r * r) { const d = Math.sqrt(d2) + 1e-9, m = r / d; P[k] = ax + bx * u + dx * m; P[k + 1] = ay + by * u + dy * m; P[k + 2] = az + bz * u + dz * m; fr = 0.90; } }
            const fy = this.floor + sk; if ((bit & 256) && P[k + 1] < fy) { P[k + 1] = fy; fr = 0.7; } }
          const ih = fr / h; let vx = (P[k] - O[k]) * ih, vy = (P[k + 1] - O[k + 1]) * ih, vz = (P[k + 2] - O[k + 2]) * ih; const sp = vx * vx + vy * vy + vz * vz;
          if (!(sp < 1e10)) { P[k] = T[k]; P[k + 1] = T[k + 1]; P[k + 2] = T[k + 2]; V[k] = V[k + 1] = V[k + 2] = 0; this.rescued = (this.rescued || 0) + 1; continue; } // angka rusak: kembalikan ke bentuk asal
          if (sp > 900) { const m = 30 / Math.sqrt(sp); vx *= m; vy *= m; vz *= m; }
          V[k] = vx; V[k + 1] = vy; V[k + 2] = vz;
        }
      }
    }
    reset() { this.P.set(this.T); this.O.set(this.T); this.V.fill(0); }
  }
  R.Phys = Phys;
  // Dua pekerjaan berulang yang paling sering dipanggil; aplikasi Windows menggantinya dengan versi C.
  R.K = {
    // T[id] = mat * rest
    xform(m, rest, ids, T) { const a = m[0], b = m[4], c = m[8], d = m[12], e = m[1], f = m[5], g = m[9], h = m[13], i = m[2], j = m[6], k = m[10], l = m[14]; for (let n = 0, q = 0; n < ids.length; n++, q += 3) { const o = ids[n] * 3, x = rest[q], y = rest[q + 1], z = rest[q + 2]; T[o] = a * x + b * y + c * z + d; T[o + 1] = e * x + f * y + g * z + h; T[o + 2] = i * x + j * y + k * z + l; } },
    // batas titik-titik ids di layar (e = [kiri, bawah, kanan, atas] dalam NDC), r = jari-jari dikali fokus
    extent(P, ids, v, r, e) { const a = v[0], b = v[4], c = v[8], d = v[12], f = v[1], g = v[5], h = v[9], i = v[13], j = v[3], k = v[7], l = v[11], m = v[15]; let x0 = e[0], y0 = e[1], x1 = e[2], y1 = e[3]; for (let n = 0; n < ids.length; n++) { const o = ids[n] * 3, x = P[o], y = P[o + 1], z = P[o + 2], w = 1 / (j * x + k * y + l * z + m), X = (a * x + b * y + c * z + d) * w, Y = (f * x + g * y + h * z + i) * w, q = r * w; if (X - q < x0) x0 = X - q; if (Y - q < y0) y0 = Y - q; if (X + q > x1) x1 = X + q; if (Y + q > y1) y1 = Y + q; } e[0] = x0; e[1] = y0; e[2] = x1; e[3] = y1; },
    // salin deretan partikel ke baris tekstur simpul: spec = [baris, id pertama, banyak, ...]
    rows(P, N, NW, spec) { for (let s = 0; s < spec.length; s += 3) { let o = spec[s] * NW * 4, k = spec[s + 1] * 3; for (let i = 0; i < spec[s + 2]; i++, o += 4, k += 3) { N[o] = P[k]; N[o + 1] = P[k + 1]; N[o + 2] = P[k + 2]; N[o + 3] = 1; } } },
  };
})();
