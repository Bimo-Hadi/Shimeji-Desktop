package io.github.bimohadi.rona;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.drawable.StateListDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Warna, huruf, dan bentuk yang sama di halaman aplikasi dan di menu. */
final class Gaya {
    static final int TINTA = 0xff17306b, TINTA2 = 0xff4a628f, BIRU = 0xff1f62d8, BIRU_TUA = 0xff184fb2, MUDA = 0xffe9f2ff, GARIS = 0xffd3e4fb, LATAR = 0xfff3f8ff, PUTIH = 0xffffffff, KAYU = 0xffb9854f;
    private static Typeface tebal;
    final Context c;
    private final float d;

    Gaya(Context c) { this.c = c; d = c.getResources().getDisplayMetrics().density; if (tebal == null) tebal = Typeface.createFromAsset(c.getAssets(), "huruf.ttf"); }

    int dp(float v) { return Math.round(v * d); }
    static Typeface tebal() { return tebal; }

    GradientDrawable kotak(int warna, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(warna); g.setCornerRadius(dp(r)); return g; }
    GradientDrawable kotak(int warna, float r, int garis) { GradientDrawable g = kotak(warna, r); g.setStroke(dp(1), garis); return g; }
    Drawable tekan(Drawable isi, float r, int riak) { return new RippleDrawable(ColorStateList.valueOf(riak), isi, kotak(Color.WHITE, r)); }
    /** latar tombol yang bisa menyala (aktif) dan padam */
    Drawable dua(int padam, int nyala, float r) { StateListDrawable s = new StateListDrawable(); s.addState(new int[]{android.R.attr.state_activated}, kotak(nyala, r)); s.addState(new int[]{-android.R.attr.state_enabled}, kotak(0xffe6ebf3, r)); s.addState(new int[]{}, kotak(padam, r)); return tekan(s, r, 0x331f62d8); }
    static ColorStateList duaWarna(int padam, int nyala) { return new ColorStateList(new int[][]{{android.R.attr.state_activated}, {-android.R.attr.state_enabled}, {}}, new int[]{nyala, 0xff8a97ad, padam}); }

    TextView teks(CharSequence t, float sp, int warna) { TextView v = new TextView(c); v.setText(t); v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); v.setTextColor(warna); v.setLineSpacing(0, 1.12f); return v; }
    TextView judul(CharSequence t, float sp) { TextView v = teks(t, sp, TINTA); v.setTypeface(tebal); v.setIncludeFontPadding(false); v.setLineSpacing(0, 1f); return v; }
    TextView tombol(CharSequence t, boolean utama, View.OnClickListener k) {
        TextView v = teks(t, 16, utama ? PUTIH : BIRU_TUA); v.setTypeface(tebal); v.setGravity(Gravity.CENTER); v.setIncludeFontPadding(false); v.setMinHeight(dp(48)); v.setPadding(dp(18), dp(8), dp(18), dp(8));
        v.setBackground(utama ? tekan(kotak(BIRU, 24), 24, 0x44ffffff) : tekan(kotak(MUDA, 24), 24, 0x331f62d8)); v.setClickable(true); v.setFocusable(true); v.setOnClickListener(k); return v;
    }
    /** kotak tanya yang sama gayanya dengan halamannya. lain boleh null, misalnya tombol Hapus */
    android.app.Dialog tanya(String tentang, View isi, String batal, String ya, final Runnable jika, String lain, final Runnable jikaLain) {
        final android.app.Dialog q = new android.app.Dialog(c); q.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE); LinearLayout k = tegak(); k.setBackground(kotak(PUTIH, 26)); k.setPadding(dp(22), dp(24), dp(22), dp(18)); k.addView(judul(tentang, 20)); k.addView(isi, lp(-1, -2, 12));
        LinearLayout b = datar(); b.addView(tombol(batal, false, v -> q.dismiss()), bagi(1)); LinearLayout.LayoutParams p = bagi(1); p.leftMargin = dp(10); b.addView(tombol(ya, true, v -> { q.dismiss(); jika.run(); }), p); k.addView(b, lp(-1, -2, 20));
        if (lain != null) { TextView t = teks(lain, 15, BIRU_TUA); t.setTypeface(tebal); t.setGravity(Gravity.CENTER); t.setMinHeight(dp(44)); t.setBackground(tekan(null, 22, 0x331f62d8)); t.setClickable(true); t.setFocusable(true); t.setOnClickListener(v -> { q.dismiss(); jikaLain.run(); }); k.addView(t, lp(-1, -2, 6)); }
        q.setContentView(k); android.view.Window w = q.getWindow(); if (w != null) { w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT)); w.setLayout(Math.min(dp(360), c.getResources().getDisplayMetrics().widthPixels - dp(40)), ViewGroup.LayoutParams.WRAP_CONTENT); } q.show(); return q;
    }
    LinearLayout tegak() { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.VERTICAL); return l; }
    LinearLayout datar() { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    static LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    LinearLayout.LayoutParams lp(int w, int h, float atas) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h); p.topMargin = dp(atas); return p; }
    static LinearLayout.LayoutParams bagi(float b) { return new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, b); }
}
