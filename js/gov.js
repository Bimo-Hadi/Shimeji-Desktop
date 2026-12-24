// Penjaga kelancaran. Aturannya: gambar tetap HD. Kalau komputer berat, yang dikurangi dulu penghalusan ekstra, lalu bayangan dan fisika, lalu jumlah gambar per detik.
// Di komputer yang punya kartu grafis, gambar tidak pernah lebih kasar dari piksel layar. Dua tingkat terakhir hanya untuk komputer tanpa kartu grafis.
(function () {
  'use strict';
  // ss = pelipat resolusi menurut tinggi Rona di layar (di bawah 340, 620, 900, 1300 piksel, dan di atasnya), max = piksel terbanyak, ms = sampel penghalus tepi
  R.QUAL = [
    { ss: [2.00, 2.00, 1.50, 1.25, 1.00], max: 6.5e6, ms: 4 },
    { ss: [1.50, 1.50, 1.25, 1.00, 1.00], max: 5.0e6, ms: 4 },
    { ss: [1.25, 1.25, 1.00, 1.00, 1.00], max: 4.5e6, ms: 4 },
    { ss: [1.00, 1.00, 1.00, 1.00, 1.00], max: 4.5e6, ms: 4 },
    { ss: [1.00, 0.75, 0.625, 0.50, 0.375], max: 4.0e5, ms: 2 },
    { ss: [0.75, 0.625, 0.50, 0.375, 0.25], max: 2.4e5, ms: 0 },
  ];
  R.HD = 3; // tingkat terendah yang masih setajam layar
  const STEP = [2, 1.75, 1.5, 1.25, 1.125, 1, 0.875, 0.75, 0.625, 0.5, 0.375, 0.25];
  // pelipat resolusi untuk tinggi Rona h (piksel layar) dan luas bidang gambar area (piksel persegi)
  R.qualSS = (h, area, lv) => { const Q = R.QUAL[lv]; let s = Q.ss[h < 340 ? 0 : h < 620 ? 1 : h < 900 ? 2 : h < 1300 ? 3 : 4]; if (s * s * area > Q.max) for (const k of STEP) if (k <= s) { s = k; if (k * k * area <= Q.max) break; } return s; };
  // Bidang gambar yang mengikuti isi: membesar seketika, mengecil setelah beberapa saat supaya ukuran jendela tidak terus berganti.
  // Semua dalam piksel layar terhadap titik jangkar; q = kelipatan ukuran.
  R.Area = class {
    constructor(q, wait) { this.q = q; this.wait = wait || 0.9; this.a = null; this.t = 0; }
    fit(x0, y0, x1, y1, dt) { const q = this.q, f = Math.floor, c = Math.ceil, lim = 4096; x0 = Math.max(f(x0 / q) * q, -lim); y0 = Math.max(f(y0 / q) * q, -lim); x1 = Math.min(c(x1 / q) * q, lim); y1 = Math.min(c(y1 / q) * q, lim); const a = this.a; if (!a) return (this.a = [x0, y0, x1, y1]); if (x0 < a[0] || y0 < a[1] || x1 > a[2] || y1 > a[3]) { a[0] = Math.min(a[0], x0); a[1] = Math.min(a[1], y0); a[2] = Math.max(a[2], x1); a[3] = Math.max(a[3], y1); this.t = 0; } const big = (a[2] - a[0]) * (a[3] - a[1]), now = (x1 - x0) * (y1 - y0); if (big > now * 1.12 + 2 * q * q) { this.t += dt; if (this.t > this.wait || big > now * 5) { a[0] = x0; a[1] = y0; a[2] = x1; a[3] = y1; this.t = 0; } } else this.t = 0; return a; }
  };
  R.Gov = class {
    // soft = tidak ada kartu grafis, semuanya dihitung prosesor
    constructor(soft) { this.soft = !!soft; this.top = soft ? R.QUAL.length - 1 : R.HD; this.lv = soft ? 4 : 0; this.half = 0; this.lite = soft ? 1 : 0; this.eco = 0; this.cpu = 0; this.gpu = 0; this.late = 1; this.n = 0; this.hasG = false; this.cool = 1.5; this.wait = 6; this.ok = 0; this.t = 0; this.up = -999; this.before = 0; this.flat = 0; this.keep = 0; this.calm = 0; }
    get level() { return Math.max(this.lv, this.eco ? 2 : 0); }
    get slow() { return !!(this.half || this.eco); } // true = setengah laju
    get sub() { return this.soft ? 2 : this.lite ? 3 : 4; }
    get sh() { return this.soft ? 512 : 1024; } // ukuran peta bayangan; bayangannya sendiri selalu dihitung tiap gambar
    // cpu dan gpu = milidetik kerja per gambar (gpu boleh tidak diketahui), iv = jarak antar gambar yang terjadi, step = jarak yang diinginkan
    push(cpu, gpu, iv, step) {
      if (!(iv > 0) || iv > 1600 || !(step > 0) || !(cpu >= 0)) return false; const dt = iv / 1000; this.t += dt; if (this.cool > 0) { this.cool -= dt; this.n = 0; if (this.cool > 4) { this.calm = iv < step * 1.25 ? this.calm + dt : 0; if (this.calm > 6) { this.calm = this.cool = 0; this.wait = Math.min(this.wait, 12); } } return false; } // jeda panjang berakhir begitu keadaan tenang enam detik
      const a = this.n < 10 ? 1 / (this.n + 1) : Math.min(dt * 2, 0.5); this.n++; this.cpu += (cpu - this.cpu) * a; if (gpu >= 0) { this.gpu += (gpu - this.gpu) * a; this.hasG = true; } this.late += (Math.min(iv / step, 8) - this.late) * a;
      if (this.n < (this.late > 3 ? 5 : 24)) return false; const c = this.cpu, g = this.hasG ? this.gpu : 0, heavy = this.late > 1.30 || c > 0.90 * step || g > 0.85 * step;
      const change = () => { this.cool = 0.6; this.ok = 0; return true; };
      if (heavy) {
        // dua kali diringankan tapi tidak menolong: sebabnya di luar Rona, jadi kembalikan
        if (this.before) { this.flat = this.late > this.before * 0.92 ? this.flat + 1 : 0; this.before = 0; if (this.flat >= 2 && !this.hasG && !this.soft) { this.lv = this.keep; this.lite = 0; this.flat = 0; change(); this.ext = Math.min((this.ext || 40) * 2, 1200); this.cool = this.ext; return true; } }
        if (this.t - this.up < 30) { this.wait = Math.min(this.wait * 2, 600); this.up = -999; this.fail = this.t; }
        if (!this.flat) this.keep = this.lv; this.before = this.late;
        if (this.lv < this.top && (this.soft || !this.hasG || g > 0.42 * step)) { this.lv = Math.min(this.lv + (this.soft && this.late > 2.2 ? 2 : 1), this.top); return change(); }
        if (!this.lite && (!this.hasG || c > 0.35 * step)) { this.lite = 1; return change(); }
        if (!this.half && (this.soft || !this.hasG || c > 0.42 * step || g > 0.42 * step)) { this.half = 1; return change(); }
        this.before = 0; this.cool = 5; return false;
      }
      this.before = 0; this.flat = 0; if (this.late < 1.15) {
        const can = this.half ? c < 0.27 * step && g < 0.27 * step : this.lite && !this.soft ? c < 0.45 * step : this.lv > (this.soft ? 3 : 0) && g < 0.38 * step && (!this.soft || c < 0.38 * step);
        if (can) { this.ok += dt; if (this.ok > this.wait) { if (this.half) this.half = 0; else if (this.lite && !this.soft) this.lite = 0; else this.lv--; this.up = this.t; return change(); } } else this.ok = 0;
      } else this.ok = 0;
      if (this.wait > 6 && this.t - (this.fail || 0) > 900) this.wait = 6; return false;
    }
  };
})();
