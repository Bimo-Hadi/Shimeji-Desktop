// Pembuat bentuk 3D: permukaan dari fungsi jarak (surface nets), selongsong berputar, dan irisan tali.
(function () {
  'use strict';
  const M = R.M, G = R.Mesh = {};
  // ---- fungsi jarak dasar
  const S = G.S = {};
  S.sph = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
  S.ell = (p, c, r) => {
    const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
    const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
    return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
  };
  S.cap = (p, a, b, r, r2) => {
    const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const h = M.clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (r2 === undefined ? r : r + (r2 - r) * h);
  };
  S.box = (p, c, b, r) => {
    const x = Math.abs(p[0] - c[0]) - b[0] + r, y = Math.abs(p[1] - c[1]) - b[1] + r, z = Math.abs(p[2] - c[2]) - b[2] + r;
    return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r;
  };
  S.smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  S.smax = (a, b, k) => -S.smin(-a, -b, k);
  S.rotX = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]]; };
  S.rotY = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]; };
  S.rotZ = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]]; };

  // ---- surface nets: ubah fungsi jarak jadi jaring segitiga halus
  // paint(p, n) mengembalikan {c:[r,g,b], ao, w, o, m}
  G.sdf = (f, lo, hi, h, paint) => {
    const nx = Math.ceil((hi[0] - lo[0]) / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 2, nz = Math.ceil((hi[2] - lo[2]) / h) + 2;
    const v = new Float32Array(nx * ny * nz).fill(1), B = 6, p = [0, 0, 0], rad = B * h * 0.87 * 1.35;
    for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
      p[0] = lo[0] + (bx + B / 2 - 0.5) * h; p[1] = lo[1] + (by + B / 2 - 0.5) * h; p[2] = lo[2] + (bz + B / 2 - 0.5) * h;
      const d = f(p), ez = Math.min(bz + B, nz), ey = Math.min(by + B, ny), ex = Math.min(bx + B, nx);
      const far = Math.abs(d) > rad;
      for (let z = bz; z < ez; z++) for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++) {
        if (far) v[x + nx * (y + ny * z)] = d;
        else { p[0] = lo[0] + x * h; p[1] = lo[1] + y * h; p[2] = lo[2] + z * h; v[x + nx * (y + ny * z)] = f(p); }
      }
    }
    const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
    const ed = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7], g = new Float32Array(8);
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const o = x + nx * (y + ny * z); let mask = 0;
      for (let k = 0; k < 8; k++) { g[k] = v[o + (k & 1) + ((k >> 1) & 1) * nx + (k >> 2) * nx * ny]; if (g[k] < 0) mask |= 1 << k; }
      if (mask === 0 || mask === 255) continue;
      let cx = 0, cy = 0, cz = 0, c = 0;
      for (let e = 0; e < 24; e += 2) {
        const a = ed[e], b = ed[e + 1]; if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
        const t = g[a] / (g[a] - g[b]);
        cx += (a & 1) + ((b & 1) - (a & 1)) * t; cy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; cz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++;
      }
      id[o] = P.length / 3; P.push(lo[0] + (x + cx / c) * h, lo[1] + (y + cy / c) * h, lo[2] + (z + cz / c) * h);
      const q = (a, b, c2, d, flip) => { if (flip) I.push(a, c2, b, a, d, c2); else I.push(a, b, c2, a, c2, d); };
      if (x > 0 && y > 0 && ((mask & 1) !== ((mask >> 4) & 1))) q(id[o], id[o - 1], id[o - 1 - nx], id[o - nx], (mask & 1) !== 0 ? false : true);
      if (x > 0 && z > 0 && ((mask & 1) !== ((mask >> 2) & 1))) q(id[o], id[o - 1], id[o - 1 - nx * ny], id[o - nx * ny], (mask & 1) !== 0 ? true : false);
      if (y > 0 && z > 0 && ((mask & 1) !== ((mask >> 1) & 1))) q(id[o], id[o - nx], id[o - nx - nx * ny], id[o - nx * ny], (mask & 1) !== 0 ? false : true);
    }
    const n = P.length / 3, m = G.alloc(n, I.length), e = h * 0.5;
    for (let i = 0; i < n; i++) {
      const q = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
      // geser titik sekali ke permukaan yang sebenarnya supaya halus
      let nrm = [f([q[0] + e, q[1], q[2]]) - f([q[0] - e, q[1], q[2]]), f([q[0], q[1] + e, q[2]]) - f([q[0], q[1] - e, q[2]]), f([q[0], q[1], q[2] + e]) - f([q[0], q[1], q[2] - e])];
      nrm = M.norm(nrm); const d = f(q); if (Math.abs(d) < h) { q[0] -= nrm[0] * d; q[1] -= nrm[1] * d; q[2] -= nrm[2] * d; }
      G.put(m, i, q, nrm, paint ? paint(q, nrm) : {});
    }
    m.idx.set(I); return m;
  };
  // Satu titik: posisi(3f) normal(3f) warna(4ub) tambahan(4ub: bobot tulang, ao, tebal garis, tanda bahan) = 32 byte
  G.alloc = (n, ni) => { const buf = new ArrayBuffer(n * 32); return { n, f: new Float32Array(buf), u: new Uint8Array(buf), idx: new Uint32Array(ni) }; };
  G.put = (m, i, p, nr, q) => {
    const f = m.f, u = m.u, o = i * 8, b = i * 32, c = q.c || [1, 1, 1];
    f[o] = p[0]; f[o + 1] = p[1]; f[o + 2] = p[2]; f[o + 3] = nr[0]; f[o + 4] = nr[1]; f[o + 5] = nr[2];
    u[b + 24] = M.clamp(c[0] * 255, 0, 255); u[b + 25] = M.clamp(c[1] * 255, 0, 255); u[b + 26] = M.clamp(c[2] * 255, 0, 255); u[b + 27] = q.a === undefined ? 255 : q.a * 255;
    u[b + 28] = (q.w || 0) * 255; u[b + 29] = (q.ao === undefined ? 1 : q.ao) * 255; u[b + 30] = (q.o === undefined ? 1 : q.o) * 255; u[b + 31] = q.m || 0;
  };
  // Permukaan parametrik f(u,v) -> posisi, dengan normal dari turunan.
  G.param = (f, nu, nv, wrapU, paint, flip) => {
    const cu = wrapU ? nu : nu + 1, n = cu * (nv + 1), m = G.alloc(n, nu * nv * 6); let k = 0; const e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), v0 = Math.max(v - e, 0), v1 = Math.min(v + e, 1);
      const du = M.sub(f(wrapU ? u + e : Math.min(u + e, 1), v), f(wrapU ? u - e : Math.max(u - e, 0), v));
      let dv = M.sub(f(u, v1), f(u, v0)), nr = M.cross(du, dv);
      if (M.len(nr) < 1e-9) { const vv = v < 0.5 ? v + 0.02 : v - 0.02; nr = M.cross(M.sub(f(u + e, vv), f(u - e, vv)), M.sub(f(u, vv + e), f(u, vv - e))); }
      nr = M.norm(nr); if (flip) nr = M.mul(nr, -1);
      G.put(m, j * cu + i, p, nr, paint ? paint(p, nr, u, v) : {});
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * cu + i, b = j * cu + (i + 1) % cu, c = a + cu, d = b + cu;
      if (flip) { m.idx[k++] = a; m.idx[k++] = c; m.idx[k++] = b; m.idx[k++] = b; m.idx[k++] = c; m.idx[k++] = d; }
      else { m.idx[k++] = a; m.idx[k++] = b; m.idx[k++] = c; m.idx[k++] = b; m.idx[k++] = d; m.idx[k++] = c; }
    }
    return m;
  };
  G.merge = (list) => {
    let n = 0, ni = 0; for (const m of list) { n += m.n; ni += m.idx.length; }
    const o = G.alloc(n, ni); let vo = 0, io = 0;
    for (const m of list) { o.u.set(m.u, vo * 32); for (let i = 0; i < m.idx.length; i++) o.idx[io + i] = m.idx[i] + vo; vo += m.n; io += m.idx.length; }
    return o;
  };
  G.transform = (m, mat) => { for (let i = 0; i < m.n; i++) { const o = i * 8, f = m.f, p = M.pt(mat, [f[o], f[o + 1], f[o + 2]]), n = M.norm(M.dir(mat, [f[o + 3], f[o + 4], f[o + 5]])); f[o] = p[0]; f[o + 1] = p[1]; f[o + 2] = p[2]; f[o + 3] = n[0]; f[o + 4] = n[1]; f[o + 5] = n[2]; } return m; };

  // ---- tali: banyak helai sekaligus. Titik menyimpan (melintang, tebal, t) dan (baris, lebar, tebal, id)
  // ropes: [{row, segs, sides, w(t), th(t), id, flat}]
  G.ropes = (list) => {
    let n = 0, ni = 0; for (const r of list) { n += (r.segs + 1) * r.sides; ni += r.segs * r.sides * 6; }
    const f = new Float32Array(n * 10), idx = new Uint32Array(ni); let vo = 0, io = 0;
    for (const r of list) {
      for (let j = 0; j <= r.segs; j++) { const t = j / r.segs, w = r.w(t), th = r.th(t);
        for (let i = 0; i < r.sides; i++) { const a = i / r.sides * Math.PI * 2, o = (vo + j * r.sides + i) * 10;
          f[o] = Math.cos(a); f[o + 1] = Math.sin(a); f[o + 2] = t; f[o + 3] = r.row; f[o + 4] = w; f[o + 5] = th; f[o + 6] = r.id === undefined ? 0 : r.id; f[o + 7] = r.off ? r.off(t) : 0; f[o + 8] = r.curv || 0; f[o + 9] = r.lift ? r.lift(t) : 0; if (r.map) f[o + 2] = r.map(t); } }
      for (let j = 0; j < r.segs; j++) for (let i = 0; i < r.sides; i++) {
        const a = vo + j * r.sides + i, b = vo + j * r.sides + (i + 1) % r.sides, c = a + r.sides, d = b + r.sides;
        idx[io++] = a; idx[io++] = c; idx[io++] = b; idx[io++] = b; idx[io++] = c; idx[io++] = d; }
      vo += (r.segs + 1) * r.sides;
    }
    return { n, f, idx, rope: true };
  };
  // ---- kain: kisi (u, v) saja, posisinya dihitung kartu grafis dari titik simulasi
  G.cloth = (nu, nv) => {
    const f = new Float32Array(nu * (nv + 1) * 2 + (nv + 1) * 2), cu = nu + 1, idx = new Uint32Array(nu * nv * 6); let k = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { f[(j * cu + i) * 2] = i / nu; f[(j * cu + i) * 2 + 1] = j / nv; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * cu + i, b = a + 1, c = a + cu, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
    return { n: cu * (nv + 1), f, idx, cloth: true };
  };
})();
