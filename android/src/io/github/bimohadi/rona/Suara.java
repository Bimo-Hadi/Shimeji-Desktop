package io.github.bimohadi.rona;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.MissingResourceException;
import java.util.Set;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Satu ucapan: suaranya diputar sambil mengalir masuk, dan keras lemahnya diteruskan supaya mulut Rona ikut bergerak.
 *  Kalau internetnya pelan, suaranya ditabung dulu secukupnya, jadi sekali mulai bicara tidak tersendat. */
final class Suara {
    interface Pendengar { void mulut(float keras, float detik, float lama); void habis(boolean berbunyi); }
    private static final int HOP = 40; // milidetik tiap ukuran keras lemah
    private static final float TABUNG = 0.9f; // detik suara yang paling sedikit ditabung sebelum mulai bicara
    private final Context c; private final Pendengar l; private final int guna; private final Handler h = new Handler(Looper.getMainLooper());
    private final LinkedBlockingQueue<byte[]> antre = new LinkedBlockingQueue<>(); private static final byte[] AKHIR = new byte[0];
    private AudioTrack t; private int hz; private float[] keras = new float[512]; private int nKeras, sisaN; private double sisaE; private long sampel; private byte ganjil; private boolean adaGanjil;
    private volatile boolean ditutup, berhenti; private boolean selesai, mulai; private AudioFocusRequest fokus; private long macet; private int letakLalu = -1;
    private volatile float perkiraan = 9; private long pertama; private double awal; private volatile boolean berbunyi;

    Suara(Context c, Pendengar l) { this(c, AudioAttributes.USAGE_ASSISTANT, l); }
    /** guna = AudioAttributes.USAGE_..., menentukan pengatur volume mana yang dipakai */
    Suara(Context c, int guna, Pendengar l) { this.c = c.getApplicationContext(); this.guna = guna; this.l = l; }

    synchronized boolean berisi() { return sampel > 0; }
    /** suaranya sudah mulai terdengar */
    boolean berbunyi() { return berbunyi; }
    /** perkiraan panjang ucapannya, untuk menghitung berapa yang perlu ditabung dulu */
    void perkiraan(float detik) { perkiraan = Math.max(detik, 1); }

    /** potongan suara dari jaringan: PCM 16 bit satu saluran, atau berkas WAV */
    synchronized void isi(byte[] b, String jenis) {
        if (berhenti || ditutup) return; int o = 0, n = b.length; if (n > 44 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F') { int[] w = wav(b); if (w == null) return; siapkan(w[0]); o = w[1]; n = w[1] + w[2]; } else siapkan(laju(jenis)); if (t == null) return;
        byte[] d; if (adaGanjil) { d = new byte[n - o + 1]; d[0] = ganjil; System.arraycopy(b, o, d, 1, n - o); adaGanjil = false; } else if (o == 0 && n == b.length) d = b; else { d = new byte[n - o]; System.arraycopy(b, o, d, 0, n - o); }
        if ((d.length & 1) == 1) { ganjil = d[d.length - 1]; adaGanjil = true; byte[] q = new byte[d.length - 1]; System.arraycopy(d, 0, q, 0, q.length); d = q; } if (d.length == 0) return; ukur(d); sampel += d.length / 2; antre.add(d); if (pertama == 0) { pertama = SystemClock.elapsedRealtime(); awal = sampel / (double) hz; }
        cobaMulai();
    }
    /** semua suaranya sudah masuk */
    synchronized void tutup() { if (ditutup) return; ditutup = true; antre.add(AKHIR); if (sampel == 0) h.post(() -> akhiri(false)); else cobaMulai(); }
    /** dihentikan sekarang juga */
    void diam() { synchronized (this) { if (berhenti) return; berhenti = true; antre.clear(); antre.add(AKHIR); } h.post(() -> akhiri(mulai)); }

    /** Mulai bicara begitu sisanya pasti sempat masuk sebelum suaranya habis: dihitung dari cepatnya suara yang sudah datang */
    private synchronized void cobaMulai() {
        if (mulai || berhenti || t == null || sampel == 0) return; double ada = sampel / (double) hz, lama = (SystemClock.elapsedRealtime() - pertama) / 1000.0; boolean cukup = ditutup;
        if (!cukup && ada >= TABUNG && lama >= 0.3) { double cepat = (ada - awal) / lama, sisa = Math.max(perkiraan - ada, 0.6); cukup = sisa / Math.max(cepat, 0.05) * 1.25 + 0.3 <= ada + sisa; }
        if (!cukup) { h.removeCallbacks(cekMulai); h.postDelayed(cekMulai, 120); return; } mulai = true; h.post(this::putar);
    }
    private final Runnable cekMulai = this::cobaMulai;

    private static int laju(String j) { if (j != null) { int i = j.indexOf("rate="); if (i >= 0) { int v = 0; for (i += 5; i < j.length() && Character.isDigit(j.charAt(i)); i++) v = v * 10 + j.charAt(i) - '0'; if (v >= 8000 && v <= 48000) return v; } } return 24000; }
    /** {laju, awal data, panjang data} dari berkas WAV 16 bit satu saluran, atau null */
    static int[] wav(byte[] b) { int i = 12, r = 24000, s = 1, z = 16; while (i + 8 <= b.length) { int n = b[i + 4] & 255 | (b[i + 5] & 255) << 8 | (b[i + 6] & 255) << 16 | (b[i + 7] & 255) << 24; if (b[i] == 'f' && b[i + 1] == 'm') { s = b[i + 10] & 255; r = b[i + 12] & 255 | (b[i + 13] & 255) << 8 | (b[i + 14] & 255) << 16; z = b[i + 22] & 255; } else if (b[i] == 'd' && b[i + 1] == 'a') { if (s != 1 || z != 16) return null; return new int[]{r, i + 8, n < 0 || n > b.length - i - 8 ? b.length - i - 8 : n}; } i += 8 + Math.max(n, 0) + (n & 1); } return null; }
    /** PCM 16 bit satu saluran menjadi berkas WAV */
    static byte[] jadiWav(byte[] d, int hz) { byte[] o = new byte[44 + d.length]; System.arraycopy(new byte[]{'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'A', 'V', 'E', 'f', 'm', 't', ' ', 16, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 16, 0, 'd', 'a', 't', 'a', 0, 0, 0, 0}, 0, o, 0, 44); tulis4(o, 4, 36 + d.length); tulis4(o, 24, hz); tulis4(o, 28, hz * 2); tulis4(o, 40, d.length); System.arraycopy(d, 0, o, 44, d.length); return o; }
    private static void tulis4(byte[] o, int i, int v) { o[i] = (byte) v; o[i + 1] = (byte) (v >> 8); o[i + 2] = (byte) (v >> 16); o[i + 3] = (byte) (v >> 24); }

    private void siapkan(int r) {
        if (t != null || berhenti) return; hz = r; int m = Math.max(AudioTrack.getMinBufferSize(r, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT), r / 2); try {
            AudioAttributes a = new AudioAttributes.Builder().setUsage(guna).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
            t = new AudioTrack.Builder().setAudioAttributes(a).setAudioFormat(new AudioFormat.Builder().setSampleRate(r).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setBufferSizeInBytes(m).setTransferMode(AudioTrack.MODE_STREAM).build();
            fokus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(a).setOnAudioFocusChangeListener(v -> { if (v == AudioManager.AUDIOFOCUS_LOSS || v == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) diam(); }, h).build();
        } catch (RuntimeException e) { Log.w("Rona", "suara tidak bisa diputar", e); t = null; }
    }

    private void ukur(byte[] d) { int per = hz * HOP / 1000; for (int i = 0; i + 1 < d.length; i += 2) { double v = (short) (d[i] & 255 | d[i + 1] << 8) / 32768.0; sisaE += v * v; if (++sisaN >= per) { double db = 10 * Math.log10(sisaE / sisaN + 1e-9); if (nKeras == keras.length) keras = java.util.Arrays.copyOf(keras, nKeras * 2); keras[nKeras++] = (float) Math.min(Math.max((db + 44) / 28, 0), 1); sisaE = 0; sisaN = 0; } } }

    private void putar() {
        final AudioTrack q = t; if (q == null || berhenti) { akhiri(false); return; } c.getSystemService(AudioManager.class).requestAudioFocus(fokus); macet = System.nanoTime(); berbunyi = true; try { q.play(); } catch (IllegalStateException e) { akhiri(false); return; }
        new Thread(() -> { android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO); try { while (!berhenti) { byte[] d = antre.poll(); if (d == null) d = tabungLagi(); if (d == null || d == AKHIR) break; for (int o = 0; o < d.length && !berhenti; ) { int n = q.write(d, o, Math.min(d.length - o, 4096)); if (n <= 0) { berhenti = true; break; } o += n; } } } catch (InterruptedException | IllegalStateException e) { Log.i("Rona", "pemutar berhenti"); } ditutup = true;
            // ditutup dengan hening sepanjang penampungnya, jadi ujung kalimat (dan ucapan yang sangat pendek) pasti ikut terputar
            try { byte[] z = new byte[4096]; for (int o = 0; o < hz + 8192 && !berhenti; ) { int n = q.write(z, 0, z.length); if (n <= 0) break; o += n; } } catch (IllegalStateException e) { /* sudah dilepas */ } }, "Suara").start(); h.post(detak);
    }
    /** Tabungannya habis di tengah jalan karena internetnya melambat: ditunggu sampai cukup lagi, jadi hanya ada satu jeda, bukan tersendat-sendat */
    private byte[] tabungLagi() throws InterruptedException {
        byte[] d = antre.poll(25, TimeUnit.SECONDS); if (d == null || d == AKHIR || ditutup) return d; List<byte[]> l = new ArrayList<>(); l.add(d); int n = d.length; boolean habis = false; long batas = SystemClock.elapsedRealtime() + 6000;
        while (!berhenti && n < hz * 2 * 1.3 && SystemClock.elapsedRealtime() < batas) { byte[] q = antre.poll(1, TimeUnit.SECONDS); if (q == null) continue; if (q == AKHIR) { habis = true; break; } l.add(q); n += q.length; }
        byte[] o = new byte[n]; int i = 0; for (byte[] q : l) { System.arraycopy(q, 0, o, i, q.length); i += q.length; } if (habis) antre.add(AKHIR); return o;
    }
    private final Runnable detak = new Runnable() { @Override public void run() {
        if (selesai || t == null) return; int p; try { p = t.getPlaybackHeadPosition(); } catch (IllegalStateException e) { akhiri(true); return; } float s = p / (float) hz, lama; float k; long n = System.nanoTime(); if (p != letakLalu) { letakLalu = p; macet = n; } synchronized (Suara.this) { int i = (int) (s * 1000 / HOP); k = i < nKeras && n - macet < 1.6e8 ? keras[i] : 0; lama = ditutup ? sampel / (float) hz : -1; }
        if (lama >= 0 && s >= lama - 0.05f || n - macet > (ditutup ? 1.5e9 : 26e9)) { akhiri(true); return; } l.mulut(k, s, lama); h.postDelayed(this, 33); } };

    private void akhiri(boolean bunyi) {
        if (selesai) return; selesai = true; berhenti = true; h.removeCallbacks(detak); h.removeCallbacks(cekMulai); AudioTrack q = t; t = null; if (q != null) { try { q.pause(); q.flush(); } catch (IllegalStateException e) { /* belum sempat jalan */ } h.postDelayed(q::release, 400); } if (fokus != null) c.getSystemService(AudioManager.class).abandonAudioFocusRequest(fokus); l.habis(bunyi);
    }

    // ------------------------------------------------------------------ suara bawaan HP
    // Dipakai kalau suara Gemini tidak ada. Dipilih suara terbaik yang terpasang, bukan yang bawaan, dan suara lain lagi untuk huskynya
    interface Berkas { /** null = tidak bisa. Dipanggil di benang utama */ void jadi(byte[] wav); }
    private static final String GOOGLE = "com.google.android.tts";
    private static TextToSpeech mesin; private static boolean siap, coba2; private static int urut; private static long sejakMesin; private static final Map<String, Object[]> tunggu = new HashMap<>(); private static final List<Runnable> nanti = new ArrayList<>(); private static final Handler utama = new Handler(Looper.getMainLooper());

    /** membuat suara dengan mesin bawaan HP, lalu memutarnya lewat jalur yang sama */
    static void hp(final Context c, final String teks, final boolean en, final Suara p) { sintesis(c, teks, en, 0, d -> { if (d != null) p.isi(d, ""); p.tutup(); }); }

    /** siapa: 0 = Rona, 1 = huskynya. Hanya dipanggil dari benang utama */
    static void sintesis(final Context c0, final String teks, final boolean en, final int siapa, final Berkas b) {
        final Context c = c0.getApplicationContext(); final boolean[] sudah = {false}; final Berkas k = d -> { if (sudah[0]) return; sudah[0] = true; b.jadi(d); }; utama.postDelayed(() -> k.jadi(null), 15000); final Runnable buat = () -> buat(c, teks, en, siapa, k);
        if (mesin != null && siap) { buat.run(); return; } nanti.add(buat); if (mesin == null || SystemClock.elapsedRealtime() - sejakMesin > 12000) nyalakan(c, coba2 || !ada(c) ? null : GOOGLE, en);
    }
    private static boolean ada(Context c) { try { return c.getPackageManager().getApplicationInfo(GOOGLE, 0).enabled; } catch (android.content.pm.PackageManager.NameNotFoundException e) { return false; } }
    private static void nyalakan(final Context c, final String paket, final boolean en) {
        siap = false; sejakMesin = SystemClock.elapsedRealtime(); final TextToSpeech[] m = new TextToSpeech[1]; try { m[0] = mesin = new TextToSpeech(c, k -> utama.post(() -> { if (mesin != m[0] || m[0] == null) return; boolean ok = k == TextToSpeech.SUCCESS; try { ok = ok && m[0].isLanguageAvailable(en ? Locale.US : new Locale("id", "ID")) >= TextToSpeech.LANG_AVAILABLE; } catch (RuntimeException e) { ok = false; }
            if (!ok && paket != null) { coba2 = true; m[0].shutdown(); nyalakan(c, null, en); return; } siap = k == TextToSpeech.SUCCESS; if (siap) m[0].setOnUtteranceProgressListener(DENGAR); else { m[0].shutdown(); mesin = null; } List<Runnable> l = new ArrayList<>(nanti); nanti.clear(); for (Runnable r : l) r.run(); }), paket); } catch (RuntimeException e) { Log.w("Rona", "mesin suara HP", e); mesin = null; List<Runnable> l = new ArrayList<>(nanti); nanti.clear(); for (Runnable r : l) r.run(); }
    }
    private static final UtteranceProgressListener DENGAR = new UtteranceProgressListener() {
        @Override public void onStart(String q) { } @Override public void onError(String q) { selesai(q, false); } @Override public void onError(String q, int k) { selesai(q, false); } @Override public void onStop(String q, boolean i) { selesai(q, false); } @Override public void onDone(String q) { selesai(q, true); }
        private void selesai(String q, boolean ok) { final Object[] o; synchronized (tunggu) { o = tunggu.remove(q); } if (o == null) return; File f = (File) o[0]; byte[] d = null; if (ok) try (FileInputStream i = new FileInputStream(f)) { byte[] b = new byte[(int) Math.min(f.length(), 12 << 20)]; int a = 0, n; while (a < b.length && (n = i.read(b, a, b.length - a)) > 0) a += n; if (a > 44) d = b; } catch (IOException e) { Log.w("Rona", "suara HP", e); } if (!f.delete()) f.deleteOnExit(); final byte[] w = d; utama.post(() -> ((Berkas) o[1]).jadi(w)); } };
    private static void buat(Context c, String teks, boolean en, int siapa, Berkas b) {
        TextToSpeech m = mesin; if (m == null || !siap) { b.jadi(null); return; } Locale l = en ? Locale.US : new Locale("id", "ID"); String id = "rona" + ++urut; try {
            if (m.isLanguageAvailable(l) < TextToSpeech.LANG_AVAILABLE) { Log.i("Rona", "suara HP tidak punya bahasa " + l); b.jadi(null); return; } Voice v = pilihan(c, m, l, siapa); if (v == null || m.setVoice(v) != TextToSpeech.SUCCESS) m.setLanguage(l); boolean beda = siapa == 0 || v != null && v != pilihan(c, m, l, 0); m.setPitch(siapa == 0 ? 1.14f : beda ? 0.88f : 0.72f); m.setSpeechRate(siapa == 0 ? 1.04f : 1.12f);
            File f = new File(c.getCacheDir(), id + ".wav"); synchronized (tunggu) { tunggu.put(id, new Object[]{f, b}); } if (m.synthesizeToFile(Kata.lisan(teks, en), new Bundle(), f, id) != TextToSpeech.SUCCESS) { synchronized (tunggu) { tunggu.remove(id); } b.jadi(null); } } catch (RuntimeException e) { Log.w("Rona", "suara HP", e); synchronized (tunggu) { tunggu.remove(id); } b.jadi(null); }
    }
    /** suara dengan mutu tertinggi untuk bahasa itu. Tanpa internet, yang butuh jaringan dilewati */
    private static Voice pilihan(Context c, TextToSpeech m, Locale b, int siapa) {
        Set<Voice> s; try { s = m.getVoices(); } catch (RuntimeException e) { return null; } if (s == null) return null; final boolean net = Jaringan.ada(c) == 2; List<Voice> l = new ArrayList<>(); String i3 = tiga(b);
        for (Voice v : s) if (v != null && v.getLocale() != null && i3.equals(tiga(v.getLocale())) && (v.getFeatures() == null || !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) && (net || !v.isNetworkConnectionRequired())) l.add(v); if (l.isEmpty()) return null;
        java.util.Collections.sort(l, (x, y) -> { int q = Boolean.compare(y.getLocale().getCountry().equals(b.getCountry()), x.getLocale().getCountry().equals(b.getCountry())); if (q == 0) q = Integer.compare(y.getQuality(), x.getQuality()); if (q == 0) q = Boolean.compare(x.isNetworkConnectionRequired(), y.isNetworkConnectionRequired()); return q != 0 ? q : x.getName().compareTo(y.getName()); });
        if (siapa == 0) return l.get(0); String a = dasar(l.get(0).getName()); for (Voice v : l) if (!dasar(v.getName()).equals(a) && !v.getName().contains("language")) return v; return l.get(0);
    }
    private static String dasar(String n) { return n.replaceAll("-(local|network)$", ""); }
    private static String tiga(Locale b) { try { return b.getISO3Language(); } catch (MissingResourceException e) { return b.getLanguage(); } }
    static void lepasMesin() { if (mesin != null) { mesin.shutdown(); mesin = null; siap = false; } }
}
