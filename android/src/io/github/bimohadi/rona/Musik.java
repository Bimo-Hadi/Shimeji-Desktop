package io.github.bimohadi.rona;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTimestamp;
import android.media.AudioTrack;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import java.io.IOException;
import java.nio.ByteBuffer;

/** Lagu-lagu Rona, diputar melingkar tanpa jeda. Selain bunyinya, kelas ini tahu persis sudah sampai ketukan ke berapa, supaya joget Rona jatuh di ketukannya.
 *  Semua fungsinya dipanggil dari benang utama. */
final class Musik {
    static final String[] NAMA = {"joget", "fokus", "santai", "tidur"};
    private static final double[] KETUK = {140, 74, 100, 66}; private static final int[] BERKAS = {R.raw.joget, R.raw.fokus, R.raw.santai, R.raw.tidur};
    static final int TANYA = 1, SELA = 2, JEDA = 4; // sebab musiknya ditahan: sedang tanya jawab, aplikasi lain sedang memakai suara, atau Bimo menekan jeda
    interface Pendengar { /** lagu = yang sedang terdengar, atau kosong */ void berubah(String lagu); }

    private final Context c; private final Pendengar l; private final AudioManager am; private final Handler h = new Handler(Looper.getMainLooper());
    private Pemutar p; private String lagu = ""; private int tahan; private boolean pelan; private float volume = 1, keras; private long habis; private AudioFocusRequest fokus; private PowerManager.WakeLock jaga; private String kabar = "";

    Musik(Context c, Pendengar l) { this.c = c.getApplicationContext(); this.l = l; am = this.c.getSystemService(AudioManager.class); }

    static int nomor(String n) { for (int i = 0; i < NAMA.length; i++) if (NAMA[i].equals(n)) return i; return -1; }
    /** lagu yang dipilih, walaupun sedang ditahan sebentar */
    String lagu() { return lagu; }
    double bpm() { int i = nomor(lagu); return i < 0 ? 120 : KETUK[i]; }
    /** sudah sampai mana, dalam milidetik sejak lagunya mulai. Boleh dipanggil dari benang mana pun */
    double letak() { Pemutar q = p; return q == null ? 0 : q.letak(); }

    /** lama = milidetik sampai berhenti sendiri, 0 = terus. pendek = hanya sebentar, jadi musik aplikasi lain tidak dimatikan. false = tidak bisa */
    boolean putar(String n, long lama, boolean pendek) {
        int i = nomor(n); if (i < 0) return false; if (n.equals(lagu) && p != null && !p.berhenti) { aturHabis(lama); tahan &= ~(SELA | JEDA); terapkan(); return true; } buangPemutar(); lepasFokus();
        AudioAttributes a = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(); fokus = new AudioFocusRequest.Builder(pendek ? AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK : AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(a).setOnAudioFocusChangeListener(this::fokusBerubah, h).build(); if (am.requestAudioFocus(fokus) == AudioManager.AUDIOFOCUS_REQUEST_FAILED) { fokus = null; return false; }
        lagu = n; tahan &= ~(SELA | JEDA); pelan = false; keras = 0; if (jaga == null) { jaga = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rona:musik"); jaga.setReferenceCounted(false); } p = new Pemutar(BERKAS[i], a); p.start(); aturHabis(lama); terapkan(); return true;
    }
    private void aturHabis(long lama) { h.removeCallbacks(selesai); habis = lama > 0 ? SystemClock.elapsedRealtime() + lama : 0; if (lama > 0) h.postDelayed(selesai, lama); }
    /** menit yang tersisa, atau 0 kalau musiknya terus */
    int sisaMenit() { return habis == 0 ? 0 : (int) Math.max((habis - SystemClock.elapsedRealtime() + 59999) / 60000, 1); }
    private final Runnable selesai = this::berhenti;

    /** berhenti dengan mengecil pelan-pelan */
    void berhenti() { if (lagu.isEmpty()) return; lagu = ""; h.removeCallbacks(selesai); habis = 0; terapkan(); }
    /** berhenti sekarang juga */
    void tutup() { lagu = ""; h.removeCallbacksAndMessages(null); buangPemutar(); lepasFokus(); lepasJaga(); }
    void tahan(int sebab, boolean v) { int b = v ? tahan | sebab : tahan & ~sebab; if (b == tahan) return; tahan = b; terapkan(); }
    /** pengeras suaranya sedang dipakai lagu Rona, termasuk waktu mengecil sebelum berhenti */
    boolean terpasang() { return p != null && !p.jeda && !p.berhenti; }
    boolean dijeda() { return (tahan & JEDA) != 0; }
    void volume(float v) { volume = Math.min(Math.max(v, 0.05f), 1); if (p != null) naikTurun.run(); }

    private void fokusBerubah(int v) {
        if (v == AudioManager.AUDIOFOCUS_LOSS) berhenti(); else if (v == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) tahan(SELA, true); else if (v == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) { pelan = true; terapkan(); } else if (v == AudioManager.AUDIOFOCUS_GAIN) { pelan = false; tahan &= ~SELA; terapkan(); }
    }
    private boolean bunyi() { return !lagu.isEmpty() && tahan == 0; }
    private void terapkan() { String k = bunyi() ? lagu : ""; if (bunyi() && p != null) { p.jeda(false); if (jaga != null) jaga.acquire(4 * 3600000L); } h.removeCallbacks(naikTurun); h.post(naikTurun); if (!k.equals(kabar)) { kabar = k; l.berubah(k); } }
    // volumenya selalu naik dan turun pelan-pelan, tidak pernah melompat
    private final Runnable naikTurun = new Runnable() { @Override public void run() {
        h.removeCallbacks(this); Pemutar q = p; if (q == null) return; float t = !bunyi() ? 0 : pelan ? 0.16f : 1, d = t > keras ? 0.035f : pelan && t > 0 ? 0.12f : lagu.isEmpty() ? 0.022f : 0.10f; keras = Math.abs(t - keras) <= d ? t : keras + Math.signum(t - keras) * d; q.keras(keras * keras * volume); if (keras != t) { h.postDelayed(this, 25); return; }
        if (t > 0) return; if (lagu.isEmpty()) { buangPemutar(); lepasFokus(); } else q.jeda(true); lepasJaga(); } };
    private void lepasJaga() { if (jaga != null && jaga.isHeld()) jaga.release(); }
    private void lepasFokus() { if (fokus != null) { am.abandonAudioFocusRequest(fokus); fokus = null; } }
    private void buangPemutar() { h.removeCallbacks(naikTurun); Pemutar q = p; p = null; if (q != null) q.akhiri(); }

    /** membaca berkas OGG, mengulanginya dari awal tanpa jeda satu contoh pun, dan mengalirkannya ke pengeras suara */
    private final class Pemutar extends Thread {
        private final int id; private final AudioAttributes atribut; private volatile AudioTrack t; private volatile boolean berhenti, jeda; private volatile float gain; private volatile int hz = 44100; private final Object kunci = new Object();
        Pemutar(int id, AudioAttributes a) { super("Musik"); this.id = id; atribut = a; setDaemon(true); }

        void keras(float v) { gain = v; AudioTrack q = t; if (q != null) try { q.setVolume(v); } catch (IllegalStateException e) { /* sudah dilepas */ } }
        void jeda(boolean v) { synchronized (kunci) { if (jeda == v) return; jeda = v; AudioTrack q = t; if (q != null && !berhenti) try { if (v) q.pause(); else q.play(); } catch (IllegalStateException e) { /* sudah dilepas */ } kunci.notifyAll(); } }
        void akhiri() { synchronized (kunci) { berhenti = true; AudioTrack q = t; if (q != null) try { q.pause(); q.flush(); } catch (IllegalStateException e) { /* sudah dilepas */ } kunci.notifyAll(); } }
        private final AudioTimestamp cap = new AudioTimestamp();
        synchronized double letak() {
            AudioTrack q = t; if (q == null || berhenti) return 0; try { if (!jeda && q.getTimestamp(cap) && cap.framePosition > 0) { double u = (System.nanoTime() - cap.nanoTime) / 1e6; if (u > -500 && u < 5000) return cap.framePosition * 1000.0 / hz + u; } return Math.max((q.getPlaybackHeadPosition() & 0xffffffffL) * 1000.0 / hz - 60, 0); } catch (IllegalStateException e) { return 0; }
        }

        @Override public void run() {
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO); MediaExtractor x = new MediaExtractor(); MediaCodec d = null;
            try (AssetFileDescriptor a = c.getResources().openRawResourceFd(id)) {
                x.setDataSource(a.getFileDescriptor(), a.getStartOffset(), a.getLength()); MediaFormat f = x.getTrackFormat(0); x.selectTrack(0); hz = f.getInteger(MediaFormat.KEY_SAMPLE_RATE); int s = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT), topeng = s == 1 ? AudioFormat.CHANNEL_OUT_MONO : AudioFormat.CHANNEL_OUT_STEREO;
                int n = Math.max(AudioTrack.getMinBufferSize(hz, topeng, AudioFormat.ENCODING_PCM_16BIT), hz * 2 * s * 2 / 5); AudioTrack q = new AudioTrack.Builder().setAudioAttributes(atribut).setAudioFormat(new AudioFormat.Builder().setSampleRate(hz).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(topeng).build()).setBufferSizeInBytes(n).setTransferMode(AudioTrack.MODE_STREAM).build();
                String jenis = f.getString(MediaFormat.KEY_MIME); if (jenis == null) throw new IOException("jenis berkas"); d = MediaCodec.createDecoderByType(jenis); d.configure(f, null, null, 0); d.start(); synchronized (kunci) { t = q; q.setVolume(gain); if (!berhenti && !jeda) q.play(); }
                MediaCodec.BufferInfo b = new MediaCodec.BufferInfo(); boolean habisMasuk = false; int macet = 0;
                while (!berhenti) {
                    if (jeda) { synchronized (kunci) { while (jeda && !berhenti) kunci.wait(); } continue; }
                    if (!habisMasuk) { int i = d.dequeueInputBuffer(5000); if (i >= 0) { ByteBuffer m = d.getInputBuffer(i); int k = m == null ? -1 : x.readSampleData(m, 0); if (k < 0) { d.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); habisMasuk = true; } else { d.queueInputBuffer(i, 0, k, x.getSampleTime(), 0); x.advance(); } } }
                    int o = d.dequeueOutputBuffer(b, 8000); if (o < 0) { if (o == MediaCodec.INFO_TRY_AGAIN_LATER && ++macet > 600) throw new IOException("pembaca musik macet"); continue; } macet = 0;
                    if (b.size > 0) { ByteBuffer m = d.getOutputBuffer(o); if (m != null) { m.position(b.offset); m.limit(b.offset + b.size); while (m.hasRemaining() && !berhenti) { int k = q.write(m, m.remaining(), AudioTrack.WRITE_BLOCKING); if (k < 0) throw new IOException("pemutar musik " + k); if (k == 0 || jeda) synchronized (kunci) { while (jeda && !berhenti) kunci.wait(); if (k == 0 && !berhenti) kunci.wait(15); } } } }
                    boolean ujung = (b.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0; d.releaseOutputBuffer(o, false); if (ujung) { d.flush(); x.seekTo(0, MediaExtractor.SEEK_TO_CLOSEST_SYNC); habisMasuk = false; } // kembali ke awal lagu
                }
            } catch (IOException | RuntimeException e) { if (!berhenti) { Log.w("Rona", "musik berhenti", e); h.post(() -> { if (p == this) Musik.this.berhenti(); }); } } catch (InterruptedException e) { Log.i("Rona", "musik dihentikan"); } finally { synchronized (kunci) { berhenti = true; } AudioTrack q = t; t = null; if (q != null) q.release(); if (d != null) d.release(); x.release(); }
        }
    }
}
