package io.github.bimohadi.rona;

import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.view.Choreographer;
import android.view.Surface;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Benang gambar: menjalankan otak, fisika, dan gambar Rona seirama layar. */
final class Panggung implements Choreographer.FrameCallback {
    interface Pendengar { void buka(int i, int x, int y, int w, int h); void tutup(int i); void bunyi(int n); void getar(int k); void kabari(String apa, String isi); void gagal(String sebab); void siap(); }

    private final Pendengar l;
    private final Handler h;
    private Choreographer c;
    private boolean hidup, jalan, dipasang;
    private long lalu, lahir;
    private int laju = 1, ulang; // digambar tiap berapa irama layar 60 Hz: 1 = 60 gambar per detik, 12 = 5 waktu tertidur
    private double cpu = 4;
    private volatile float hz = 60;
    volatile boolean tenang;
    volatile long detak;
    volatile int gambar;
    private Jaga jaga;
    private String atur;

    /** membuat bahan untuk memulai lagi setelah gangguan */
    interface Jaga { String atur(); }

    Panggung(Pendengar l) {
        this.l = l;
        final CountDownLatch siap = new CountDownLatch(1); final Handler[] o = new Handler[1];
        Thread t = new Thread(null, () -> { Looper.prepare(); o[0] = new Handler(Looper.myLooper()); siap.countDown(); Process.setThreadPriority(Process.THREAD_PRIORITY_DISPLAY); Looper.loop(); }, "Rona", 8 << 20);
        t.setDaemon(true); t.start();
        try { siap.await(); } catch (InterruptedException e) { throw new IllegalStateException(e); }
        h = o[0];
    }

    void mulai(Jaga j) { jaga = j; h.post(this::nyalakan); }

    private void nyalakan() {
        if (hidup) return;
        atur = jaga.atur(); lahir = System.nanoTime();
        if (!Inti.mulai(this, Inti.b(atur))) { l.gagal(Inti.s(Inti.galat())); return; }
        hidup = true; c = Choreographer.getInstance(); lalu = 0; l.siap(); pasang(0);
    }

    /** true = bergerak, false = berhenti menggambar (layar mati, disembunyikan) */
    void jalan(boolean v) { h.post(() -> { if (jalan == v) return; jalan = v; lalu = 0; laju = 1; tenang = false; pasang(0); }); }

    void sembunyi() { h.post(() -> { if (hidup) Inti.panggil("sembunyi"); }); }
    void muncul() { h.post(() -> { if (hidup) Inti.panggil("muncul"); }); }
    void layar(float hz) { this.hz = hz < 30 ? 60 : hz; }
    void post(Runnable r) { h.post(() -> { if (!hidup) return; r.run(); segera(); }); }
    /** melihat keadaannya saja, tanpa membangunkannya */
    void lihat(Runnable r) { h.post(() -> { if (hidup) r.run(); }); }
    /** yang baru diminta langsung terlihat, walaupun Rona sedang jarang digambar */
    private void segera() { if (laju < 3 || !jalan) return; laju = 1; if (dipasang) { c.removeFrameCallback(this); dipasang = false; } pasang(0); }
    void angka(String fn, double... a) { post(() -> Inti.angka(fn, a)); }
    void teks(String fn, String isi) { post(() -> Inti.teks(fn, Inti.b(isi))); }

    void akhiri() {
        final CountDownLatch s = new CountDownLatch(1);
        h.post(() -> { jalan = false; if (hidup) { hidup = false; Inti.henti(); } s.countDown(); h.post(() -> Looper.myLooper().quitSafely()); });
        try { s.await(1500, TimeUnit.MILLISECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    // ---- permukaan jendela, dipanggil dari benang utama
    void jendelaAda(int i, Surface s, int x, int y, int w, int t) { h.post(() -> { if (hidup && s.isValid()) Inti.jendelaAda(i, s, x, y, w, t); }); }
    /** menunggu sampai benang gambar benar-benar melepas permukaannya */
    void jendelaHilang(int i) { final CountDownLatch s = new CountDownLatch(1); h.postAtFrontOfQueue(() -> { try { if (hidup) Inti.jendelaHilang(i); } finally { s.countDown(); } }); try { s.await(600, TimeUnit.MILLISECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }
    void jendelaBebas(int i) { h.post(() -> { if (hidup) Inti.jendelaBebas(i); }); }

    private int langkahVsync() { return Math.max(Math.round(hz / 60f), 1) * laju; }
    private void pasang(long tunda) { if (dipasang || !hidup || !jalan) return; dipasang = true; if (tunda > 0) c.postFrameCallbackDelayed(this, tunda); else c.postFrameCallback(this); }

    @Override public void doFrame(long t) {
        dipasang = false; if (!hidup || !jalan) return;
        double p = 1e9 / hz; int k = langkahVsync();
        if (lalu != 0 && t - lalu < (k - 0.5) * p) { pasang(0); return; }
        double langkah = k / hz, nyata = lalu == 0 ? langkah : (t - lalu) / 1e9; lalu = t; detak = System.nanoTime();
        // jarak antar gambar dibulatkan ke irama layar, jadi gerakannya tidak bergetar karena pewaktu yang goyah
        double dt = Math.min(Math.max(Math.rint(nyata * hz) / hz, 1 / hz), Math.max(0.05, langkah * 1.3));
        long a = System.nanoTime(); int r = Inti.bingkai(dt, cpu, nyata, langkah); cpu = (System.nanoTime() - a) / 1e6; gambar++;
        if (r < 0) { ulangi(); return; }
        // Sampai gambar berikutnya prosesornya boleh tidur, tidak dibangunkan di setiap irama layar
        laju = Math.min(Math.max(r, 1), 12); tenang = laju > 4; k = langkahVsync(); pasang(k > 1 ? Math.max((long) ((k - 1) * p / 1e6 - (System.nanoTime() - t) / 1e6) - 5, 0) : 0);
    }

    // galat berulang: semuanya dimulai lagi di tempat yang sama. Kalau terlalu sering, Rona berhenti dan memberi tahu
    private void ulangi() {
        String g = Inti.s(Inti.galat()); hidup = false; Inti.henti(); if (System.nanoTime() - lahir > 300e9) ulang = 0;
        if (++ulang > 3) { l.gagal(g); return; } l.kabari("ulang", g); h.postDelayed(this::nyalakan, 400);
    }

    // ---- dipanggil dari C, di benang gambar
    @SuppressWarnings("unused") void buka(int i, int x, int y, int w, int t) { l.buka(i, x, y, w, t); }
    @SuppressWarnings("unused") void tutup(int i) { l.tutup(i); }
    @SuppressWarnings("unused") void bunyi(int n) { l.bunyi(n); }
    @SuppressWarnings("unused") void getar(int k) { l.getar(k); }
    @SuppressWarnings("unused") void kabari(byte[] apa, byte[] isi) { l.kabari(Inti.s(apa), Inti.s(isi)); }
}
