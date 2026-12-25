package io.github.bimohadi.rona;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Menu yang muncul waktu Rona ditekan lama. Letaknya di dekat Rona, tapi tidak menutupinya. */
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
    static final int HANTU = 1 << 20;
    private static final Object[][] ISI = {
        {1, "Gerakan acak", "Random move", 0}, {12, "Joget viral", "Viral dance", 0}, {17, "Jelajah layar", "Explore", 0}, {3, "Percobaan lab", "Lab experiment", 0},
        {11, "Main boneka", "Puppet play", 0}, {13, "Main husky", "Husky play", 0}, {41, "Main kucing", "Cat play", 0}, {16, "Lempar bola", "Throw a ball", 0}, {4, "Kasih camilan", "Give a snack", 0},
        {15, "Kasih tulang", "Give a bone", 0}, {42, "Kasih ikan", "Give a fish", 0}, {43, "Ganti kostum", "Change outfit", 0}, {10, "Lihat jam", "Check the time", 0}, {5, "Kacamata lab", "Lab goggles", Setelan.KACAMATA}, {7, "Tidur", "Sleep", Setelan.TIDUR},
        {18, "Pengingat terdekat", "Next reminder", 0}, {60, "Tambah pengingat", "Add a reminder", 0}, {96, "Sebutkan jadwal", "Read my schedule", 0}, {95, "Transparan", "See-through", HANTU}, {70, "Pengaturan", "Settings", 0}, {50, "Sembunyikan", "Hide", 0},
    };
    private static final int TEPI = 10;
    private boolean rapat;
    /** tinggi menu dengan n tombol sebaris. Kalau tempatnya sempit, tombolnya dirapatkan dulu sebelum menunya terpaksa digulir */
    private int tinggi(int n) { return g.dp((ISI.length + n - 1) / n * (rapat ? 45 : 51) + (rapat ? 114 : 124) + musik(n) + 2 * TEPI); }
    /** tinggi bagian musik. Di menu yang sempit, tulisan Musik ada di atas tombolnya */
    private static int musik(int kolom) { return kolom > 2 ? 54 : 78; }
    /** lebar menu dengan n tombol sebaris. Di HP, tiga tombol sebaris (atau enam kalau layarnya miring) dirapatkan selebar layarnya, jadi lebih banyak yang terlihat tanpa digulir */
    private int lebar(int n, int maks) { int w = g.dp(n * 128 + 28 + 2 * TEPI); return w > maks && (n == 3 && maks >= g.dp(376) || n == 6 && maks >= g.dp(700)) ? maks : w; }

    /** aman = bagian layar yang bebas dari bilah sistem, badan = kotak Rona, atau null kalau menu dibuka dari notifikasi */
    @SuppressLint("ClickableViewAccessibility")
    void buka(Rect aman, Rect badan, int bit, String lagu) {
        tutup(); int sela = g.dp(4); if (badan == null || badan.isEmpty()) badan = new Rect(aman.centerX(), aman.bottom, aman.centerX() + 1, aman.bottom + 1);
        // susunan yang dicoba berurutan, sampai ada yang muat tanpa menutupi Rona: di atas kepalanya, di bawah kakinya, atau di sampingnya
        int[] pilihan = aman.width() >= g.dp(600) ? new int[]{4, 3, 6, 2} : new int[]{3, 2}; int kolom = pilihan[0], x = 0, y = 0, lebar = 0, tinggi = 0; boolean muat = false;
        rapat = false; for (int ke = 0; ke < 2 && !muat; ke++) for (int n : pilihan) { rapat = ke == 1;
            int w = lebar(n, aman.width()), t = tinggi(n) + g.dp(6); if (w > aman.width()) { if (n != 2) continue; w = aman.width(); }
            int tengah = Math.min(Math.max(badan.centerX() - w / 2, aman.left), aman.right - w), datar = Math.min(Math.max(badan.centerY() - t / 2, aman.top), aman.bottom - t);
            if (badan.top - sela - t >= aman.top) { x = tengah; y = badan.top - sela - t; muat = true; }
            else if (badan.bottom + sela + t <= aman.bottom) { x = tengah; y = badan.bottom + sela; muat = true; }
            else if (t <= aman.height() && badan.left - sela - w >= aman.left) { x = badan.left - sela - w; y = datar; muat = true; }
            else if (t <= aman.height() && badan.right + sela + w <= aman.right) { x = badan.right + sela; y = datar; muat = true; }
            if (muat) { kolom = n; lebar = w; tinggi = t; break; }
        }
        // tidak ada yang muat utuh: dipakai tempat kosong yang paling luas dan menunya bisa digulir. Menutupi Rona hanya kalau dia hampir sebesar layar
        if (!muat) {
            int[][] r = {{aman.left, aman.top, aman.right, badan.top - sela}, {aman.left, badan.bottom + sela, aman.right, aman.bottom}, {aman.left, aman.top, badan.left - sela, aman.bottom}, {badan.right + sela, aman.top, aman.right, aman.bottom}}; long luas = 0;
            for (int i = 0; i < 4; i++) { int w = r[i][2] - r[i][0], t = r[i][3] - r[i][1], n = 0; for (int q : new int[]{6, 4, 3, 2}) if (lebar(q, w) <= w) { n = q; break; } if (n == 0 && w >= Math.min(g.dp(280), aman.width())) n = 2; if (n == 0 || t < g.dp(190)) continue; int lw = Math.min(lebar(n, w), w), lt = Math.min(tinggi(n), t); if ((long) lw * lt <= luas) continue; luas = (long) lw * lt; kolom = n; lebar = lw; tinggi = lt; x = Math.min(Math.max(badan.centerX() - lw / 2, r[i][0]), r[i][2] - lw); y = i == 0 ? r[i][3] - lt : i == 1 ? r[i][1] : Math.min(Math.max(badan.centerY() - lt / 2, r[i][1]), r[i][3] - lt); muat = true; }
        }
        if (!muat) { kolom = pilihan[0]; lebar = Math.min(lebar(kolom, aman.width()), aman.width()); tinggi = Math.min(tinggi(kolom), aman.height()); x = Math.min(Math.max(badan.centerX() - lebar / 2, aman.left), aman.right - lebar); y = Math.max(Math.min(badan.top - sela - tinggi, aman.bottom - tinggi), aman.top); }

        LinearLayout k = g.tegak(); k.setPadding(g.dp(12), g.dp(12), g.dp(12), g.dp(12)); k.setBackground(g.kotak(Gaya.PUTIH, 24, Gaya.GARIS)); k.setElevation(g.dp(5)); k.setClipToOutline(true);
        TextView q0 = g.tombol(s.t("Tanya Rona", "Ask Rona"), true, v -> { tutup(); l.suruh(80); }); q0.setMinHeight(g.dp(rapat ? 42 : 46)); k.addView(q0, g.lp(-1, -2, 0));
        LinearLayout baris = null; for (int i = 0; i < ISI.length; i++) { if (i % kolom == 0) { baris = g.datar(); k.addView(baris, g.lp(-1, -2, rapat ? 5 : 7)); } LinearLayout.LayoutParams p = Gaya.bagi(1); if (i % kolom > 0) p.leftMargin = g.dp(7); baris.addView(pil(ISI[i], bit), p); }
        for (int i = ISI.length; i % kolom != 0; i++) { LinearLayout.LayoutParams p = Gaya.bagi(1); p.leftMargin = g.dp(7); baris.addView(new View(c), p); }
        // musik: sekali tekan menyala, tekan lagi berhenti
        LinearLayout m = g.datar(); TextView jm = g.judul(s.t("Musik", "Music"), 15); if (kolom > 2) { m.setPadding(g.dp(8), 0, 0, 0); m.addView(jm, Gaya.lp(g.dp(lebar < g.dp(430) ? 76 : 112), -2)); } else { jm.setPadding(g.dp(8), 0, 0, 0); k.addView(jm, g.lp(-1, -2, 12)); } String[][] nm = {{"Joget", "Dance"}, {"Fokus", "Focus"}, {"Santai", "Chill"}, {"Tidur", "Sleep"}}; for (int i = 0; i < 4; i++) { final int n = 90 + i; TextView v = g.judul(s.t(nm[i][0], nm[i][1]), 14); v.setGravity(Gravity.CENTER); v.setMaxLines(1); v.setMinHeight(g.dp(44)); v.setPadding(g.dp(2), g.dp(4), g.dp(2), g.dp(4)); v.setBackground(g.dua(Gaya.MUDA, Gaya.BIRU, 15)); v.setTextColor(Gaya.duaWarna(Gaya.TINTA, Gaya.PUTIH)); v.setActivated(Musik.NAMA[i].equals(lagu)); v.setContentDescription(Layanan.judulLagu(s, Musik.NAMA[i])); v.setClickable(true); v.setOnClickListener(q -> { tutup(); l.suruh(n); }); LinearLayout.LayoutParams p = Gaya.bagi(1); if (i > 0) p.leftMargin = g.dp(5); m.addView(v, p); } k.addView(m, g.lp(-1, -2, kolom > 2 ? 10 : 6));
        LinearLayout u = g.datar(); u.addView(g.judul(s.t("Ukuran", "Size"), 15), Gaya.bagi(1)); ukuran = g.judul("", 15); ukuran.setGravity(Gravity.CENTER); u.addView(bulat("−", s.t("Perkecil", "Smaller"), 1 / 1.18)); u.addView(ukuran, Gaya.lp(g.dp(72), -2)); u.addView(bulat("+", s.t("Perbesar", "Bigger"), 1.18)); u.setPadding(g.dp(8), 0, 0, 0); k.addView(u, g.lp(-1, -2, 10)); angka();
        final ScrollView gulir = new ScrollView(c); gulir.setVerticalScrollBarEnabled(false); gulir.setScrollBarStyle(View.SCROLLBARS_INSIDE_OVERLAY); gulir.setScrollBarSize(g.dp(4)); gulir.setClipToPadding(false); final int tepi = g.dp(TEPI); gulir.setPadding(tepi, tepi, tepi, tepi); gulir.addView(k);
        akar = new FrameLayout(c) { @Override public boolean dispatchTouchEvent(MotionEvent e) { int a = e.getActionMasked(), t = tepi - g.dp(2); if (a == MotionEvent.ACTION_OUTSIDE || a == MotionEvent.ACTION_DOWN && (e.getX() < t || e.getX() > getWidth() - t || e.getY() < t && !gulir.canScrollVertically(-1) || e.getY() > getHeight() - t && !gulir.canScrollVertically(1))) { tutup(); return true; } return super.dispatchTouchEvent(e); } }; akar.addView(gulir); // pinggiran bening di sekeliling menunya juga dihitung sebagai di luar
        // tulisan yang lebih besar (pengaturan huruf HP) bisa membuat tombolnya lebih tinggi dari perkiraan
        gulir.measure(View.MeasureSpec.makeMeasureSpec(lebar, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)); int nyata = gulir.getMeasuredHeight(); if (y + tinggi <= badan.top) { nyata = Math.min(nyata, badan.top - sela - aman.top); y = badan.top - sela - nyata; } else if (y >= badan.bottom) nyata = Math.min(nyata, aman.bottom - y); tinggi = Math.min(nyata, aman.height()); y = Math.max(Math.min(y, aman.bottom - tinggi), aman.top); if (tinggi < gulir.getMeasuredHeight()) { gulir.setVerticalScrollBarEnabled(true); gulir.setScrollbarFadingEnabled(false); } // tidak muat semua: kelihatan bahwa menunya bisa digulir

        WindowManager.LayoutParams p = new WindowManager.LayoutParams(lebar, tinggi, x, y, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, Jendela.BENDERA, PixelFormat.TRANSLUCENT); Jendela.dasar(p); p.setTitle("Rona menu");
        k.setAlpha(0); k.setScaleX(.92f); k.setScaleY(.92f); k.setPivotX(Math.min(Math.max(badan.centerX() - x, 0), lebar)); k.setPivotY(Math.min(Math.max(badan.centerY() - y, 0), tinggi));
        try { wm.addView(akar, p); terbuka = true; k.animate().alpha(1).scaleX(1).scaleY(1).setDuration(130).start(); } catch (RuntimeException e) { akar = null; l.menuTertutup(); l.ditolak(e); }
    }

    private View pil(Object[] o, int bit) {
        final int n = (Integer) o[0], b = (Integer) o[3]; TextView v = g.teks(s.t((String) o[1], (String) o[2]), 15, Gaya.TINTA); v.setTypeface(Gaya.tebal()); v.setIncludeFontPadding(false); v.setLineSpacing(0, .92f); v.setGravity(Gravity.CENTER); v.setMinHeight(g.dp(rapat ? 40 : 44)); v.setMaxLines(2); v.setPadding(g.dp(6), g.dp(rapat ? 2 : 4), g.dp(6), g.dp(rapat ? 2 : 4));
        v.setBackground(g.dua(Gaya.MUDA, Gaya.BIRU, 15)); v.setTextColor(Gaya.duaWarna(Gaya.TINTA, Gaya.PUTIH)); v.setActivated(b != 0 && (bit & b) != 0); v.setClickable(true); v.setOnClickListener(q -> { tutup(); l.suruh(n); }); return v;
    }
    private View bulat(String t, String ket, double kali) { TextView v = g.judul(t, 22); v.setGravity(Gravity.CENTER); v.setTextColor(Gaya.BIRU_TUA); v.setBackground(g.tekan(g.kotak(Gaya.MUDA, 22), 22, 0x331f62d8)); v.setContentDescription(ket); v.setClickable(true); v.setLayoutParams(Gaya.lp(g.dp(44), g.dp(44))); v.setOnClickListener(q -> { l.ukuranKali(kali); v.postDelayed(this::angka, 260); }); return v; }
    private void angka() { if (ukuran == null) return; l.tinggiKini(t -> { if (ukuran != null) ukuran.setText(t); }); }

    void tutup() { if (akar == null) return; terbuka = false; ukuran = null; try { wm.removeViewImmediate(akar); } catch (RuntimeException e) { /* sudah tidak ada */ } akar = null; l.menuTertutup(); }
}
