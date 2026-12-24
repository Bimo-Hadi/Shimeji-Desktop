package io.github.bimohadi.rona;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Base64;
import android.util.Log;

/** Hanya untuk APK percobaan: mengisi daftar pengingat contoh, juga waktu Rona sedang tidak tampil. */
public final class UjiTerima extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String k = i.getStringExtra("kabar"); Setelan s = new Setelan(c); if (k != null) { String t = new String(Base64.decode(k, Base64.DEFAULT), java.nio.charset.StandardCharsets.UTF_8); s.tulis("kabar", t); s.tulis("etag", ""); s.waktu("kabarWaktu", System.currentTimeMillis()); Pengingat.terbaca = true; Pengingat.hitung(c, false); if (Layanan.ini != null) Layanan.ini.kabarBaru(t); }
        String gh = i.getStringExtra("github"); if (gh != null) { Pengingat.dasar = gh; if (i.hasExtra("izin")) Kunci.simpan(s, Kunci.GITHUB, i.getStringExtra("izin")); Log.i("RonaUji", "github " + gh + " izin " + Kunci.github(s)); return; }
        if (i.hasExtra("sopan")) { if (Layanan.ini != null) Layanan.ini.sopan(i.getBooleanExtra("sopan", false)); return; }
        if (i.getBooleanExtra("ketik", false)) { if (Layanan.ini != null) Layanan.ini.tanya(true); return; }
        if (i.getBooleanExtra("segar", false)) { Pengingat.segar(c, () -> Log.i("RonaUji", "GitHub dibaca, galat " + Pengingat.galat)); return; }
        if (i.getBooleanExtra("daftar", false)) { StringBuilder b = new StringBuilder("daftar"); for (Pengingat.Isi x : Pengingat.daftar) b.append(" | ").append(x.id).append(' ').append(x.judul).append(' ').append(x.lengkap).append(' ').append(x.ulang).append(x.tertunda ? " tertunda" : "").append(x.lewat ? " lewat" : ""); Log.i("RonaUji", b.toString()); return; }
        String g = i.getStringExtra("gemini"); if (g != null) { Gemini.dasar = g; String q = i.getStringExtra("kunci"); if (q != null) Kunci.simpan(s, q); if (i.getBooleanExtra("mik", false)) Dengar.tiruan = suaraOrang(); Log.i("RonaUji", "gemini " + g + " kunci " + Kunci.baca(s).length()); return; }
        Log.i("RonaUji", "simpanan ok=" + s.isi("ok", "[]") + " lihat=" + s.isi("lihat", "{}") + " alarm=" + (s.waktu("alarm") - System.currentTimeMillis()) / 1000 + " aktif=" + s.aktif() + " layanan=" + (Layanan.ini != null));
    }

    // suara orang tiruan: sunyi 0,6 detik, bicara 2,4 detik dengan irama suku kata, lalu sunyi
    private static Dengar.Sumber suaraOrang() { return new Dengar.Sumber() { long n; long mulai = System.nanoTime(); double f; final java.util.Random r = new java.util.Random(4);
        @Override public int baca(short[] b, int k) { if (n == 0) mulai = System.nanoTime(); for (int i = 0; i < k; i++, n++) { double t = n / 16000.0, a = t > 0.6 && t < 3.0 ? Math.pow(Math.max(Math.sin((t - 0.6) * 2 * Math.PI * 2.3), 0), 0.5) * 0.25 : 0; f += 150.0 / 16000; double v = 0; for (int h = 1; h < 9; h++) v += Math.sin(2 * Math.PI * f * h) / h; b[i] = (short) (Math.max(Math.min(v * a + r.nextGaussian() * 0.0015, 1), -1) * 32000); } long tunggu = (long) (n / 16000.0 * 1e9) - (System.nanoTime() - mulai); if (tunggu > 0) try { Thread.sleep(tunggu / 1000000, (int) (tunggu % 1000000)); } catch (InterruptedException e) { return -1; } return k; }
        @Override public void tutup() { n = 0; f = 0; mulai = System.nanoTime(); Dengar.tiruan = suaraOrang(); } }; }
}
