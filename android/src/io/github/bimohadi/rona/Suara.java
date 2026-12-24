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
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.Locale;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Satu ucapan Rona: suaranya diputar sambil mengalir masuk, dan keras lemahnya diteruskan supaya mulut Rona ikut bergerak. */
final class Suara {
    interface Pendengar { void mulut(float keras, float detik, float lama); void habis(boolean berbunyi); }
    private static final int HOP = 40; // milidetik tiap ukuran keras lemah
    private final Context c; private final Pendengar l; private final Handler h = new Handler(Looper.getMainLooper());
    private final LinkedBlockingQueue<byte[]> antre = new LinkedBlockingQueue<>(); private static final byte[] AKHIR = new byte[0];
    private AudioTrack t; private int hz; private float[] keras = new float[512]; private int nKeras, sisaN; private double sisaE; private long sampel; private byte ganjil; private boolean adaGanjil;
    private volatile boolean ditutup, berhenti; private boolean selesai, mulai; private AudioFocusRequest fokus; private long macet; private int letakLalu = -1;

    Suara(Context c, Pendengar l) { this.c = c.getApplicationContext(); this.l = l; }

    synchronized boolean berisi() { return sampel > 0; }
    /** potongan suara dari jaringan: PCM 16 bit satu saluran, atau berkas WAV */
    synchronized void isi(byte[] b, String jenis) {
        if (berhenti || ditutup) return; int o = 0, n = b.length; if (n > 44 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F') { int[] w = wav(b); if (w == null) return; siapkan(w[0]); o = w[1]; n = w[1] + w[2]; } else siapkan(laju(jenis)); if (t == null) return;
        byte[] d; if (adaGanjil) { d = new byte[n - o + 1]; d[0] = ganjil; System.arraycopy(b, o, d, 1, n - o); adaGanjil = false; } else if (o == 0 && n == b.length) d = b; else { d = new byte[n - o]; System.arraycopy(b, o, d, 0, n - o); }
        if ((d.length & 1) == 1) { ganjil = d[d.length - 1]; adaGanjil = true; byte[] q = new byte[d.length - 1]; System.arraycopy(d, 0, q, 0, q.length); d = q; } if (d.length == 0) return; ukur(d); sampel += d.length / 2; antre.add(d); if (!mulai) { mulai = true; h.post(this::putar); }
    }
    synchronized void tutup() { if (ditutup) return; ditutup = true; antre.add(AKHIR); if (!mulai) h.post(() -> akhiri(false)); }
    /** dihentikan sekarang juga */
    void diam() { synchronized (this) { if (berhenti) return; berhenti = true; antre.clear(); antre.add(AKHIR); } h.post(() -> akhiri(mulai)); }

    private static int laju(String j) { if (j != null) { int i = j.indexOf("rate="); if (i >= 0) { int v = 0; for (i += 5; i < j.length() && Character.isDigit(j.charAt(i)); i++) v = v * 10 + j.charAt(i) - '0'; if (v >= 8000 && v <= 48000) return v; } } return 24000; }
    /** {laju, awal data, panjang data} */
    private static int[] wav(byte[] b) { int i = 12, r = 24000, s = 1, z = 16; while (i + 8 <= b.length) { int n = b[i + 4] & 255 | (b[i + 5] & 255) << 8 | (b[i + 6] & 255) << 16 | (b[i + 7] & 255) << 24; if (b[i] == 'f' && b[i + 1] == 'm') { s = b[i + 10] & 255; r = b[i + 12] & 255 | (b[i + 13] & 255) << 8 | (b[i + 14] & 255) << 16; z = b[i + 22] & 255; } else if (b[i] == 'd' && b[i + 1] == 'a') { if (s != 1 || z != 16) return null; return new int[]{r, i + 8, n < 0 || n > b.length - i - 8 ? b.length - i - 8 : n}; } i += 8 + Math.max(n, 0) + (n & 1); } return null; }

    private void siapkan(int r) {
        if (t != null || berhenti) return; hz = r; int m = Math.max(AudioTrack.getMinBufferSize(r, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT), r / 2); try {
            AudioAttributes a = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
            t = new AudioTrack.Builder().setAudioAttributes(a).setAudioFormat(new AudioFormat.Builder().setSampleRate(r).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setBufferSizeInBytes(m).setTransferMode(AudioTrack.MODE_STREAM).build();
            AudioManager q = c.getSystemService(AudioManager.class); fokus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(a).setOnAudioFocusChangeListener(v -> { if (v == AudioManager.AUDIOFOCUS_LOSS || v == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) diam(); }, h).build(); q.requestAudioFocus(fokus);
        } catch (RuntimeException e) { Log.w("Rona", "suara tidak bisa diputar", e); t = null; }
    }

    private void ukur(byte[] d) { int per = hz * HOP / 1000; for (int i = 0; i + 1 < d.length; i += 2) { double v = (short) (d[i] & 255 | d[i + 1] << 8) / 32768.0; sisaE += v * v; if (++sisaN >= per) { double db = 10 * Math.log10(sisaE / sisaN + 1e-9); if (nKeras == keras.length) keras = java.util.Arrays.copyOf(keras, nKeras * 2); keras[nKeras++] = (float) Math.min(Math.max((db + 44) / 28, 0), 1); sisaE = 0; sisaN = 0; } } }

    private void putar() {
        final AudioTrack q = t; if (q == null || berhenti) { akhiri(false); return; } macet = System.nanoTime(); q.play(); new Thread(() -> { android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO); try { while (!berhenti) { byte[] d = antre.poll(25, TimeUnit.SECONDS); if (d == null || d == AKHIR) break; for (int o = 0; o < d.length && !berhenti; ) { int n = q.write(d, o, Math.min(d.length - o, 4096)); if (n <= 0) { berhenti = true; break; } o += n; } } } catch (InterruptedException | IllegalStateException e) { Log.i("Rona", "pemutar berhenti"); } ditutup = true;
            // ditutup dengan hening sepanjang penampungnya, jadi ujung kalimat (dan ucapan yang sangat pendek) pasti ikut terputar
            try { byte[] z = new byte[4096]; for (int o = 0; o < hz + 8192 && !berhenti; ) { int n = q.write(z, 0, z.length); if (n <= 0) break; o += n; } } catch (IllegalStateException e) { /* sudah dilepas */ } }, "Suara").start(); h.post(detak);
    }
    private final Runnable detak = new Runnable() { @Override public void run() {
        if (selesai || t == null) return; int p; try { p = t.getPlaybackHeadPosition(); } catch (IllegalStateException e) { akhiri(true); return; } float s = p / (float) hz, lama; float k; synchronized (Suara.this) { int i = (int) (s * 1000 / HOP); k = i < nKeras ? keras[i] : 0; lama = ditutup ? sampel / (float) hz : -1; }
        long n = System.nanoTime(); if (p != letakLalu) { letakLalu = p; macet = n; } if (lama >= 0 && s >= lama - 0.05f || n - macet > (ditutup ? 1.5e9 : 12e9)) { akhiri(true); return; } l.mulut(k, s, lama); h.postDelayed(this, 33); } };

    private void akhiri(boolean bunyi) {
        if (selesai) return; selesai = true; berhenti = true; h.removeCallbacks(detak); AudioTrack q = t; t = null; if (q != null) { try { q.pause(); q.flush(); } catch (IllegalStateException e) { /* belum sempat jalan */ } h.postDelayed(q::release, 400); } if (fokus != null) c.getSystemService(AudioManager.class).abandonAudioFocusRequest(fokus); l.habis(bunyi);
    }

    // ------------------------------------------------------------------ suara bawaan HP
    private static TextToSpeech mesin; private static boolean siap; private static int urut;
    /** membuat suara dengan mesin bawaan HP, lalu memutarnya lewat jalur yang sama */
    static void hp(final Context c0, final String teks, final boolean en, final Suara p) {
        final Context c = c0.getApplicationContext(); final Runnable ucap = () -> { final Locale b = en ? Locale.US : new Locale("id", "ID"); try {
            if (mesin.isLanguageAvailable(b) < TextToSpeech.LANG_AVAILABLE) { Log.i("Rona", "suara HP tidak punya bahasa " + b); p.tutup(); return; } mesin.setLanguage(b); mesin.setPitch(1.32f); mesin.setSpeechRate(1.04f); final File f = new File(c.getCacheDir(), "ucapan.wav"); final String id = "rona" + ++urut;
            mesin.setOnUtteranceProgressListener(new UtteranceProgressListener() { @Override public void onStart(String q) { } @Override public void onError(String q) { p.tutup(); } @Override public void onDone(String q) { if (!id.equals(q)) return; try (FileInputStream i = new FileInputStream(f)) { byte[] d = new byte[(int) Math.min(f.length(), 12 << 20)]; int o = 0, n; while (o < d.length && (n = i.read(d, o, d.length - o)) > 0) o += n; p.isi(d, ""); } catch (IOException e) { Log.w("Rona", "suara HP", e); } if (!f.delete()) f.deleteOnExit(); p.tutup(); } });
            if (mesin.synthesizeToFile(teks, new Bundle(), f, id) != TextToSpeech.SUCCESS) p.tutup(); } catch (RuntimeException e) { Log.w("Rona", "suara HP", e); p.tutup(); } };
        if (mesin != null && siap) { ucap.run(); return; } if (mesin != null) mesin.shutdown(); siap = false; try { mesin = new TextToSpeech(c, k -> new Handler(Looper.getMainLooper()).post(() -> { siap = k == TextToSpeech.SUCCESS; if (siap) ucap.run(); else { mesin = null; p.tutup(); } })); } catch (RuntimeException e) { mesin = null; p.tutup(); }
    }
    static void lepasMesin() { if (mesin != null) { mesin.shutdown(); mesin = null; siap = false; } }
}
