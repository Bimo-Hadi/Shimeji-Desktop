package io.github.bimohadi.rona;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.PixelFormat;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Menu yang muncul waktu Rona ditekan lama. */
final class Menu {
    private final Context c;
    private final WindowManager wm;
    private final Layanan l;
    private final Setelan s;
    private final Gaya g;
    private FrameLayout akar;
    private TextView ukuran;
    private boolean terbuka;

    Menu(Context c, WindowManager wm, Layanan l, Setelan s) { this.c = c; this.wm = wm; this.l = l; this.s = s; g = new Gaya(c); }
    boolean terbuka() { return terbuka; }

    // nomor perintah, tulisan Indonesia, Inggris, bit keadaan yang membuatnya menyala (0 = tidak ada)
    private static final Object[][] ISI = {
        {1, "Gerakan acak", "Random move", 0}, {12, "Joget viral", "Viral dance", 0}, {17, "Jelajah layar", "Explore", 0}, {3, "Percobaan lab", "Lab experiment", 0},
        {11, "Main boneka", "Puppet play", 0}, {13, "Main husky", "Husky play", 0}, {16, "Lempar bola", "Throw a ball", 0}, {4, "Kasih camilan", "Give a snack", 0},
        {15, "Kasih tulang", "Give a bone", 0}, {10, "Lihat jam", "Check the time", 0}, {5, "Kacamata lab", "Lab goggles", Setelan.KACAMATA}, {7, "Tidur", "Sleep", Setelan.TIDUR},
        {18, "Pengingat terdekat", "Next reminder", 0}, {60, "Tambah pengingat", "Add a reminder", 0}, {70, "Pengaturan", "Settings", 0}, {50, "Sembunyikan", "Hide", 0},
    };

    @SuppressLint("ClickableViewAccessibility")
    void buka(float x, float y, int bit, Display layar) {
        tutup(); DisplayMetrics m = new DisplayMetrics(); layar.getRealMetrics(m); float d = m.density; int kolom = m.widthPixels / d >= 560 ? 4 : 2, lebar = Math.min(g.dp(kolom == 4 ? 540 : 300), m.widthPixels - g.dp(16)), tepi = g.dp(14);
        LinearLayout k = g.tegak(); k.setPadding(g.dp(12), g.dp(12), g.dp(12), g.dp(12)); k.setBackground(g.kotak(Gaya.PUTIH, 24, Gaya.GARIS)); k.setElevation(g.dp(8)); k.setClipToOutline(true);
        LinearLayout baris = null; for (int i = 0; i < ISI.length; i++) { if (i % kolom == 0) { baris = g.datar(); k.addView(baris, g.lp(-1, -2, i == 0 ? 0 : 7)); } LinearLayout.LayoutParams p = Gaya.bagi(1); if (i % kolom > 0) p.leftMargin = g.dp(7); baris.addView(pil(ISI[i], bit), p); }
        LinearLayout u = g.datar(); u.addView(g.judul(s.t("Ukuran", "Size"), 15), Gaya.bagi(1)); ukuran = g.judul("", 15); ukuran.setGravity(Gravity.CENTER); u.addView(bulat("−", s.t("Perkecil", "Smaller"), 1 / 1.18)); u.addView(ukuran, Gaya.lp(g.dp(72), -2)); u.addView(bulat("+", s.t("Perbesar", "Bigger"), 1.18)); u.setPadding(g.dp(8), 0, 0, 0); k.addView(u, g.lp(-1, -2, 10)); angka();
        ScrollView gulir = new ScrollView(c); gulir.setVerticalScrollBarEnabled(false); gulir.setClipToPadding(false); gulir.setPadding(tepi, tepi, tepi, tepi); gulir.addView(k);
        akar = new FrameLayout(c) { @Override public boolean dispatchTouchEvent(MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_OUTSIDE) { tutup(); return true; } return super.dispatchTouchEvent(e); } }; akar.addView(gulir);
        gulir.measure(View.MeasureSpec.makeMeasureSpec(lebar, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)); int atas = g.dp(30), bawah = g.dp(48), tinggi = Math.min(gulir.getMeasuredHeight(), m.heightPixels - atas - bawah);
        if (x < 0) { x = m.widthPixels / 2f; y = m.heightPixels - bawah; } int px = Math.round(Math.min(Math.max(x - lebar / 2f, 0), m.widthPixels - lebar)), py = Math.round(y - tinggi - g.dp(34)); if (py < atas) py = Math.min(Math.max(atas, Math.round(y - tinggi / 2f)), m.heightPixels - bawah - tinggi);
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(lebar, tinggi, px, py, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, Jendela.BENDERA, PixelFormat.TRANSLUCENT); Jendela.dasar(p); p.setTitle("Rona menu");
        k.setAlpha(0); k.setScaleX(.92f); k.setScaleY(.92f); k.setPivotX(x - px); k.setPivotY(y > py + tinggi / 2f ? tinggi : 0);
        try { wm.addView(akar, p); terbuka = true; k.animate().alpha(1).scaleX(1).scaleY(1).setDuration(130).start(); } catch (RuntimeException e) { akar = null; l.ditolak(e); }
    }

    private View pil(Object[] o, int bit) {
        final int n = (Integer) o[0], b = (Integer) o[3]; TextView v = g.teks(s.t((String) o[1], (String) o[2]), 15, Gaya.TINTA); v.setTypeface(Gaya.tebal()); v.setIncludeFontPadding(false); v.setGravity(Gravity.CENTER); v.setMinHeight(g.dp(44)); v.setMaxLines(2); v.setPadding(g.dp(8), g.dp(6), g.dp(8), g.dp(6));
        v.setBackground(g.dua(Gaya.MUDA, Gaya.BIRU, 15)); v.setTextColor(Gaya.duaWarna(Gaya.TINTA, Gaya.PUTIH)); v.setActivated(b != 0 && (bit & b) != 0); v.setClickable(true); v.setOnClickListener(q -> { tutup(); l.suruh(n); }); return v;
    }
    private View bulat(String t, String ket, double kali) { TextView v = g.judul(t, 22); v.setGravity(Gravity.CENTER); v.setTextColor(Gaya.BIRU_TUA); v.setBackground(g.tekan(g.kotak(Gaya.MUDA, 22), 22, 0x331f62d8)); v.setContentDescription(ket); v.setClickable(true); v.setLayoutParams(Gaya.lp(g.dp(44), g.dp(44))); v.setOnClickListener(q -> { l.ukuranKali(kali); v.postDelayed(this::angka, 260); }); return v; }
    private void angka() { if (ukuran == null) return; l.tinggiKini(t -> { if (ukuran != null) ukuran.setText(t); }); }

    void tutup() { if (akar == null) return; terbuka = false; ukuran = null; try { wm.removeViewImmediate(akar); } catch (RuntimeException e) { /* sudah tidak ada */ } akar = null; }
}
