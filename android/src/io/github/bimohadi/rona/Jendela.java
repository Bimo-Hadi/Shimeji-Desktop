package io.github.bimohadi.rona;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.PixelFormat;
import android.os.Build;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;

/** Satu jendela melayang kecil. Dibuka di satu letak, dipakai, lalu ditutup; tidak pernah digeser waktu sedang tampil. Semua di benang utama. */
final class Jendela implements SurfaceHolder.Callback {
    interface Induk { Panggung panggung(); void sentuh(Jendela j, MotionEvent e); void ditolak(RuntimeException e); }

    final int no;
    private final Induk induk;
    private final WindowManager wm;
    private final FrameLayout akar;
    private final SurfaceView sv;
    final WindowManager.LayoutParams lp;
    private boolean ditambah, buka, menutup, adaMuka;
    /** ada jari yang mulai menyentuh di jendela ini dan belum diangkat */
    boolean dipegang;

    @SuppressLint("ClickableViewAccessibility")
    Jendela(Context c, WindowManager wm, int no, Induk induk) {
        this.no = no; this.induk = induk; this.wm = wm;
        lp = new WindowManager.LayoutParams(1, 1, 0, 0, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, BENDERA, PixelFormat.TRANSLUCENT); dasar(lp); lp.setTitle("Rona " + no);
        akar = new FrameLayout(c) {
            @Override public boolean dispatchTouchEvent(MotionEvent e) { induk.sentuh(Jendela.this, e); return true; }
            @Override public boolean dispatchHoverEvent(MotionEvent e) { induk.sentuh(Jendela.this, e); return true; }
        };
        akar.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        sv = new SurfaceView(c); sv.setZOrderOnTop(true); sv.getHolder().setFormat(PixelFormat.TRANSLUCENT); sv.getHolder().addCallback(this); akar.addView(sv, new FrameLayout.LayoutParams(-1, -1));
    }

    static final int BENDERA = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH;

    /** letak dihitung dari pojok layar yang sebenarnya, tidak digeser bilah status, bilah navigasi, atau lubang kamera */
    static void dasar(WindowManager.LayoutParams lp) {
        lp.gravity = Gravity.TOP | Gravity.LEFT; lp.windowAnimations = 0;
        if (Build.VERSION.SDK_INT >= 30) { lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS; lp.setFitInsetsTypes(0); }
        else if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    }

    /** bening = agak tembus pandang dan sentuhannya diteruskan ke aplikasi di bawahnya */
    private void sifat(boolean tembus, float bening) { if (tembus) lp.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; else lp.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; lp.alpha = bening; }
    void tembus(boolean v, float bening) { boolean dulu = (lp.flags & WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE) != 0; if (dulu == v && lp.alpha == bening) return; sifat(v, bening); if (ditambah && buka) pakai(); }

    /** dipasang dalam keadaan tersembunyi */
    void pasang() { akar.setVisibility(View.GONE); pakai(); }

    void buka(int x, int y, int w, int h) {
        lp.x = x; lp.y = y; lp.width = w; lp.height = h; buka = true; menutup = false; akar.setVisibility(View.VISIBLE); pakai();
    }

    private void pakai() { try { if (!ditambah) { wm.addView(akar, lp); ditambah = true; } else wm.updateViewLayout(akar, lp); } catch (RuntimeException e) { ditambah = false; buka = false; induk.ditolak(e); } }

    void tutup() { if (!buka) { bebas(); return; } menutup = true; if (!dipegang) sembunyikan(); }
    private void sembunyikan() { buka = false; menutup = false; akar.setVisibility(View.GONE); if (!adaMuka) akar.post(this::bebas); }
    private void bebas() { Panggung p = induk.panggung(); if (p != null) p.jendelaBebas(no); }
    /** jari sudah diangkat: jendela yang tadi menunggu boleh ditutup */
    void dilepas() { dipegang = false; if (menutup) sembunyikan(); }

    void buang() { buka = menutup = dipegang = false; if (ditambah) { ditambah = false; try { wm.removeViewImmediate(akar); } catch (RuntimeException e) { /* sudah tidak ada */ } } }
    boolean terbuka() { return buka; }

    @Override public void surfaceCreated(SurfaceHolder s) { adaMuka = true; }
    @Override public void surfaceChanged(SurfaceHolder s, int f, int w, int h) { Panggung p = induk.panggung(); if (!buka || menutup || p == null) return; int[] o = new int[2]; sv.getLocationOnScreen(o); p.jendelaAda(no, s.getSurface(), o[0], o[1], w, h); }
    @Override public void surfaceDestroyed(SurfaceHolder s) { adaMuka = false; Panggung p = induk.panggung(); if (p == null) return; p.jendelaHilang(no); if (!buka) bebas(); }
}
