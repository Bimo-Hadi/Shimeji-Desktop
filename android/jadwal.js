// perintah = {kabar: isi dari GitHub, now, ok: [kunci yang sudah dijawab], lihat: {kunci: {n, at}}, en}
// hasil = {n, due: [yang perlu diingatkan sekarang], next: kapan harus bangun lagi (0 = tidak ada), list: [daftar terdekat]}
globalThis.jadwal = function (perintah) {
  'use strict'; const q = JSON.parse(perintah), I = R.Ingat, DAY = 864e5, now = q.now, day0 = (w) => Math.floor(w / DAY) * DAY; if (q.en) R.LANG = 'en'; const l = I.parse(q.kabar, now); if (!l) return '{"galat":1}'; I.list = l; for (const k of q.ok || []) I.ok[k] = 1; Object.assign(I.seen, q.lihat || {});
  const due = I.due(now).map((c) => ({ k: c.k, judul: c.e.judul, waktu: I.when(c.e, c.w, now), kind: c.kind, w: c.w, url: c.e.url })); let next = Infinity; const bangun = (w) => { if (w > now && w < next) next = w; };
  for (const e of l) { const n = I.next(e, now); if (n !== null) { bangun(n); if (e.ulang !== 'hari' && !I.ok[e.id + '@' + n + '@besok']) bangun(day0(n) - DAY + 7 * 36e5); } const a = I.last(e, now); for (const k of [a !== null && day0(a) === day0(now) ? e.id + '@' + a : '', n !== null ? e.id + '@' + n + '@besok' : '']) { const s = k && !I.ok[k] && I.seen[k]; if (s && s.n < 3) bangun(s.at); } }
  // yang masih berlaku: semua yang akan datang, dan yang jatuh hari ini
  const list = l.map((e) => { const a = I.last(e, now), n = I.next(e, now), hari = a !== null && day0(a) === day0(now), w = hari && !(n !== null && day0(n) === day0(now)) && !I.ok[e.id + '@' + a] ? a : n === null ? a : n; return { id: e.id, judul: e.judul, w, waktu: I.when(e, w, now), lengkap: I.full(e, w), ulang: e.ulang, url: e.url, lewat: n === null && !hari ? 1 : 0, sudah: hari && I.ok[e.id + '@' + a] ? 1 : 0 }; }).sort((x, y) => x.lewat - y.lewat || x.w - y.w);
  return JSON.stringify({ n: l.length, due, next: isFinite(next) ? next : 0, list });
};
