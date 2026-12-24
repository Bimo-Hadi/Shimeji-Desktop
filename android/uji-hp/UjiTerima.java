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
        if (i.getBooleanExtra("ingatan", false)) { final Context q = c; Obrolan.jalan(() -> { StringBuilder b = new StringBuilder("ingatan " + (Ingatan.nyala(new Setelan(q)) ? "nyala" : "mati")); for (Ingatan.Isi x : Ingatan.semua(q)) b.append(" | ").append(x.id).append(' ').append(x.teks); Log.i("RonaUji", b.toString()); }); return; }
        String gh = i.getStringExtra("github"); if (gh != null) { Pengingat.dasar = gh; if (i.hasExtra("izin")) Kunci.simpan(s, Kunci.GITHUB, i.getStringExtra("izin")); Log.i("RonaUji", "github " + gh + " izin " + Kunci.github(s)); return; }
        if (i.hasExtra("sopan")) { if (Layanan.ini != null) Layanan.ini.sopan(i.getBooleanExtra("sopan", false)); return; }
        if (i.getBooleanExtra("ketik", false)) { if (Layanan.ini != null) Layanan.ini.tanya(true); return; }
        if (i.getBooleanExtra("segar", false)) { Pengingat.segar(c, () -> Log.i("RonaUji", "GitHub dibaca, galat " + Pengingat.galat)); return; }
        if (i.getBooleanExtra("daftar", false)) { StringBuilder b = new StringBuilder("daftar"); for (Pengingat.Isi x : Pengingat.daftar) b.append(" | ").append(x.id).append(' ').append(x.judul).append(' ').append(x.lengkap).append(' ').append(x.ulang).append(x.tertunda ? " tertunda" : "").append(x.lewat ? " lewat" : ""); Log.i("RonaUji", b.toString()); return; }
        String lv = i.getStringExtra("live"); if (lv != null) { Langsung.alamat = lv; Langsung.cobaLagi(); if (Layanan.ini != null) Layanan.ini.suaraBaru(); Log.i("RonaUji", "live " + lv); return; }
        String mu = i.getStringExtra("musik"); if (mu != null) { if (Layanan.ini != null) { if (mu.equals("berhenti")) Layanan.ini.hentikanMusik(); else Log.i("RonaUji", "musik " + mu + " " + Layanan.ini.setelMusik(mu, i.getIntExtra("menit", 0))); } return; }
        String tl = i.getStringExtra("tulis"); if (tl != null) { if (Layanan.ini != null) { Layanan.ini.dengar(false); Layanan.ini.proses(null, new String(Base64.decode(tl, Base64.DEFAULT), java.nio.charset.StandardCharsets.UTF_8)); } return; }
        String lt = i.getStringExtra("letak"); if (lt != null) { try { java.lang.reflect.Field f = Layanan.class.getDeclaredField("menu"), a = Menu.class.getDeclaredField("akar"); f.setAccessible(true); a.setAccessible(true); Object m = f.get(Layanan.ini); android.view.View v = m == null ? null : cariTulisan((android.view.View) a.get(m), lt); if (v == null) Log.i("RonaUji", "letak tidak ada: " + lt); else { int[] o = new int[2]; v.getLocationOnScreen(o); Log.i("RonaUji", "letak " + (o[0] + v.getWidth() / 2) + " " + (o[1] + v.getHeight() / 2) + " " + lt); } } catch (Exception e) { Log.i("RonaUji", "letak gagal " + e); } return; }
        if (i.getBooleanExtra("rekam", false)) { Ucapan.siapkan(c); return; }
        if (i.getBooleanExtra("ukurmusik", false)) { new Thread(() -> ukurMusik(c)).start(); return; }
        if (i.getBooleanExtra("keadaan", false)) { final Context q = c; Obrolan.jalan(() -> { StringBuilder b = new StringBuilder("keadaan nama=" + String.join("/", Nama.semua(new Setelan(q))) + " lagu=" + (Layanan.ini == null ? "-" : Layanan.ini.lagu() + " sisa " + Layanan.ini.sisaMusik()) + " obrolan=" + Obrolan.buka(q).banyak() + " hantu=" + new Setelan(q).pilih("hantu") + " ucap=" + Ucapan.sedang() + " langsung=" + Langsung.keterangan() + " rekaman="); java.io.File[] f = new java.io.File(q.getFilesDir(), "ucapan").listFiles(); if (f != null) for (java.io.File x : f) b.append(x.getName().substring(0, 4)).append(x.getName().substring(16)).append(':').append(x.length()).append(' '); for (Obrolan.Isi x : Obrolan.buka(q).daftar("", 0, 2)) b.append(" | ").append(x.suara ? "suara " : "ketik ").append(x.tanya).append(" => ").append(x.jawab); Log.i("RonaUji", b.toString()); }); return; }
        String g = i.getStringExtra("gemini"); if (g != null) { Gemini.dasar = g; String q = i.getStringExtra("kunci"); if (q != null) Kunci.simpan(s, q); if (i.getBooleanExtra("mik", false)) Dengar.tiruan = suaraOrang(); if (!i.getBooleanExtra("live2", false)) { Langsung.alamat = g.replace("http://", "ws://").replace("v1beta/", "ws/x"); s.pilih("langsung", i.getBooleanExtra("lgs", false)); } Log.i("RonaUji", "gemini " + g + " kunci " + Kunci.baca(s).length()); return; }
        Log.i("RonaUji", "simpanan ok=" + s.isi("ok", "[]") + " lihat=" + s.isi("lihat", "{}") + " alarm=" + (s.waktu("alarm") - System.currentTimeMillis()) / 1000 + " aktif=" + s.aktif() + " layanan=" + (Layanan.ini != null));
    }

    private static android.view.View cariTulisan(android.view.View v, String t) {
        if (v == null) return null; if (t.contentEquals(v.getContentDescription() == null ? "" : v.getContentDescription()) || v instanceof android.widget.TextView && t.contentEquals(((android.widget.TextView) v).getText())) return v; if (v instanceof android.view.ViewGroup) for (int i = 0; i < ((android.view.ViewGroup) v).getChildCount(); i++) { android.view.View q = cariTulisan(((android.view.ViewGroup) v).getChildAt(i), t); if (q != null) return q; } return null;
    }

    /** jumlah contoh suara dalam tiga putaran, harus sama persis setiap putarannya */
    private static void ukurMusik(Context c) {
        int[] id = {R.raw.joget, R.raw.fokus, R.raw.santai, R.raw.tidur}; for (int n = 0; n < 4; n++) { StringBuilder b = new StringBuilder("ukur " + Musik.NAMA[n]); android.media.MediaExtractor x = new android.media.MediaExtractor(); try (android.content.res.AssetFileDescriptor a = c.getResources().openRawResourceFd(id[n])) {
            x.setDataSource(a.getFileDescriptor(), a.getStartOffset(), a.getLength()); android.media.MediaFormat f = x.getTrackFormat(0); x.selectTrack(0); android.media.MediaCodec d = android.media.MediaCodec.createDecoderByType(f.getString(android.media.MediaFormat.KEY_MIME)); d.configure(f, null, null, 0); d.start(); android.media.MediaCodec.BufferInfo q = new android.media.MediaCodec.BufferInfo(); long byteN = 0, jumlah = 0, t0 = System.nanoTime(); int putaran = 0; boolean habis = false; int[] ujung = new int[4], kepala = new int[4];
            while (putaran < 3) { if (!habis) { int k = d.dequeueInputBuffer(5000); if (k >= 0) { int m = x.readSampleData(d.getInputBuffer(k), 0); if (m < 0) { d.queueInputBuffer(k, 0, 0, 0, 4); habis = true; } else { d.queueInputBuffer(k, 0, m, x.getSampleTime(), 0); x.advance(); } } } int o = d.dequeueOutputBuffer(q, 5000); if (o < 0) continue; if (q.size > 0) { java.nio.ByteBuffer y = d.getOutputBuffer(o); y.order(java.nio.ByteOrder.LITTLE_ENDIAN); if (byteN == 0) kepala[putaran] = y.getShort(q.offset); ujung[putaran] = y.getShort(q.offset + q.size - 4); byteN += q.size; } boolean u = (q.flags & 4) != 0; d.releaseOutputBuffer(o, false); if (u) { b.append(' ').append(byteN / 4).append(" (").append(kepala[putaran]).append("..").append(ujung[putaran]).append(')'); byteN = 0; putaran++; d.flush(); x.seekTo(0, 2); habis = false; } }
            b.append(" dalam ").append((System.nanoTime() - t0) / 1000000).append(" ms"); d.release(); } catch (Exception e) { b.append(" GAGAL ").append(e); } x.release(); Log.i("RonaUji", b.toString()); }
    }

    // suara orang tiruan: sunyi 0,6 detik, bicara 2,4 detik dengan irama suku kata, lalu sunyi
    private static Dengar.Sumber suaraOrang() { return new Dengar.Sumber() { long n; long mulai = System.nanoTime(); double f; final java.util.Random r = new java.util.Random(4);
        @Override public int baca(short[] b, int k) { if (n == 0) mulai = System.nanoTime(); for (int i = 0; i < k; i++, n++) { double t = n / 16000.0, a = t > 0.6 && t < 3.0 ? Math.pow(Math.max(Math.sin((t - 0.6) * 2 * Math.PI * 2.3), 0), 0.5) * 0.25 : 0; f += 150.0 / 16000; double v = 0; for (int h = 1; h < 9; h++) v += Math.sin(2 * Math.PI * f * h) / h; b[i] = (short) (Math.max(Math.min(v * a + r.nextGaussian() * 0.0015, 1), -1) * 32000); } long tunggu = (long) (n / 16000.0 * 1e9) - (System.nanoTime() - mulai); if (tunggu > 0) try { Thread.sleep(tunggu / 1000000, (int) (tunggu % 1000000)); } catch (InterruptedException e) { return -1; } return k; }
        @Override public void tutup() { n = 0; f = 0; mulai = System.nanoTime(); Dengar.tiruan = suaraOrang(); } }; }
}
