package io.github.bimohadi.rona;

import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

/** Mendengarkan pertanyaan lewat mikrofon sampai Bimo berhenti bicara. Rekamannya hanya ada di memori dan dibuang sesudah dikirim. */
final class Dengar {
    interface Pendengar { void keras(float v, boolean bicara); void selesai(byte[] wav); void gagal(int sebab); }
    /** menerima suaranya sambil direkam, sejak kata pertamanya. Dipanggil di benang perekam */
    interface Alir { void potong(short[] d, int awal, int n); }
    static final int SEPI = 1, MIKROFON = 2;
    static final int HZ = 16000; private static final int N = HZ / 50; // satu potong = 20 milidetik
    /** pengganti mikrofon, hanya dipakai APK percobaan */
    interface Sumber { int baca(short[] b, int n); void tutup(); }
    static Sumber tiruan;
    private volatile boolean jalan = true, kirim; private final Handler h = new Handler(Looper.getMainLooper());

    /** alir boleh null. sabar = berapa detik hening yang dianggap selesai bicara */
    Dengar(final Pendengar l, final Alir alir, final float sabar) { Thread t = new Thread(() -> rekam(l, alir, Math.round(sabar * HZ / N)), "Dengar"); t.setPriority(Thread.MAX_PRIORITY); t.start(); }
    /** cukup, kirim yang sudah terekam */
    void cukup() { kirim = true; }
    void batal() { jalan = false; }

    @SuppressWarnings("MissingPermission") private void rekam(final Pendengar l, final Alir alir, final int sabar) {
        Sumber s = tiruan; if (s == null) { AudioRecord a = null; try { a = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, HZ, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(AudioRecord.getMinBufferSize(HZ, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), HZ)); if (a.getState() != AudioRecord.STATE_INITIALIZED) throw new IllegalStateException("tidak siap"); a.startRecording(); if (a.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) throw new IllegalStateException("tidak merekam"); } catch (RuntimeException e) { Log.w("Rona", "mikrofon: " + e.getMessage()); if (a != null) a.release(); h.post(() -> { if (jalan) l.gagal(MIKROFON); }); return; }
            final AudioRecord q = a; s = new Sumber() { @Override public int baca(short[] b, int n) { return q.read(b, 0, n); } @Override public void tutup() { try { q.stop(); } catch (IllegalStateException e) { /* sudah berhenti */ } q.release(); } }; }
        short[] semua = new short[HZ * 26], b = new short[N]; int isi = 0, mulai = -1, akhir = 0, ramai = 0, sunyi = 0; double lantai = -60; boolean bicara = false; int k = 0, terkirim = -1;
        try { while (jalan && isi + N <= semua.length) {
            int n = s.baca(b, N); if (n <= 0) { if (n < 0 || !jalan) break; continue; } double e = 0; for (int i = 0; i < n; i++) { e += (double) b[i] * b[i]; semua[isi + i] = b[i]; } isi += n; double db = 10 * Math.log10(e / n / 1073741824.0 + 1e-9); if (++k < 4) { lantai = k == 1 ? db : Math.min(lantai, db); continue; }
            // batasnya mengikuti kebisingan ruangan
            double batas = Math.max(lantai + 10, -47); boolean ada = db > batas; if (!ada || mulai < 0) lantai += db < lantai ? (db - lantai) * 0.3 : Math.min(db - lantai, 6) * (mulai < 0 ? 0.03 : 0.008); ramai = ada ? Math.min(ramai + 1, 8) : Math.max(ramai - 1, 0); if (!bicara && ramai >= 5) { bicara = true; if (mulai < 0) mulai = Math.max(isi - N * 20, 0); } if (db > batas - 3) sunyi = 0; else sunyi++; if (bicara) { if (sunyi == 0) akhir = isi; if (sunyi > 25) bicara = false; }
            if (alir != null && mulai >= 0) { if (terkirim < 0) terkirim = mulai; if (isi > terkirim) { alir.potong(semua, terkirim, isi - terkirim); terkirim = isi; } }
            if (k % 2 == 0) { final float v = (float) Math.min(Math.max((db - Math.max(lantai, -62)) / 34, 0), 1); final boolean w = bicara; h.post(() -> { if (jalan) l.keras(v, w); }); }
            if (kirim && mulai < 0 && isi < HZ * 3 / 5) kirim = false; if (kirim || mulai >= 0 && sunyi > sabar || mulai < 0 && isi > HZ * 7) break;
        } } catch (RuntimeException e) { Log.w("Rona", "rekaman", e); } finally { s.tutup(); }
        if (!jalan) return; if (mulai < 0 && !(kirim && isi > HZ / 2)) { h.post(() -> { if (jalan) l.gagal(SEPI); }); return; } if (mulai < 0) { mulai = 0; akhir = isi; } if (alir != null && isi > Math.max(terkirim, mulai)) alir.potong(semua, Math.max(terkirim, mulai), isi - Math.max(terkirim, mulai)); final byte[] w = wav(semua, mulai, Math.min(Math.max(akhir + HZ / 4, mulai + HZ / 2), isi)); h.post(() -> { if (jalan) l.selesai(w); });
    }

    static byte[] wav(short[] d, int a, int z) {
        int n = (z - a) * 2; byte[] o = new byte[44 + n]; tulis(o, 0, "RIFF"); empat(o, 4, 36 + n); tulis(o, 8, "WAVEfmt "); empat(o, 16, 16); o[20] = 1; o[22] = 1; empat(o, 24, HZ); empat(o, 28, HZ * 2); o[32] = 2; o[34] = 16; tulis(o, 36, "data"); empat(o, 40, n); for (int i = 0; i < z - a; i++) { o[44 + i * 2] = (byte) d[a + i]; o[45 + i * 2] = (byte) (d[a + i] >> 8); } return o;
    }
    private static void tulis(byte[] o, int i, String s) { for (int k = 0; k < s.length(); k++) o[i + k] = (byte) s.charAt(k); }
    private static void empat(byte[] o, int i, int v) { for (int k = 0; k < 4; k++) o[i + k] = (byte) (v >> 8 * k); }
}
