package io.github.bimohadi.rona;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Kartu kecil di bawah layar waktu Bimo bertanya. Latarnya tembus pandang, dan Rona berdiri di atas kartunya sambil mendengarkan. */
public final class Tanya extends Activity {
    private Setelan s; private Gaya g; private Dengar d; private boolean ketik, lanjut, terkirim, izinDiminta; private String tulisan = "", catatan = "";
    private FrameLayout akar; private LinearLayout kartu; private Lingkar mik; private TextView atas, bawah; private EditText kotak;
    static Tanya ini;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); ini = this; s = new Setelan(this); overridePendingTransition(0, 0); getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE); if (b != null) { ketik = b.getBoolean("ketik"); tulisan = b.getString("tulisan", ""); izinDiminta = b.getBoolean("izin"); } else { ketik = getIntent().getBooleanExtra("ketik", false); lanjut = getIntent().getBooleanExtra("lanjut", false); }
        if (Layanan.ini == null || !Layanan.ini.kelihatan() || !Kunci.ada(s)) { finish(); return; } if (!ketik && !bolehMik()) { if (izinDiminta) { ketik = true; catatan = tolakan(); } else { izinDiminta = true; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 5); } } susun();
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putBoolean("ketik", ketik); b.putBoolean("izin", izinDiminta); b.putString("tulisan", tulisan); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (i.getBooleanExtra("kirim", false)) cukup(); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); if (kartu != null) susun(); }
    @Override public void onRequestPermissionsResult(int k, String[] p, int[] h) { super.onRequestPermissionsResult(k, p, h); if (kartu == null) return; if (!bolehMik()) { ketik = true; catatan = tolakan(); } susun(); mulai(); }
    @Override protected void onResume() { super.onResume(); mulai(); }
    @Override protected void onPause() { super.onPause(); if (d != null) { d.batal(); d = null; if (!terkirim && !isChangingConfigurations()) finish(); } }
    @Override protected void onStop() { super.onStop(); if (!isChangingConfigurations()) finish(); }
    @Override protected void onDestroy() { beres(); super.onDestroy(); }
    @Override public void finish() { beres(); super.finish(); overridePendingTransition(0, 0); }
    /** langsung dibereskan begitu kartunya ditutup, tidak menunggu Android membuang halamannya */
    private boolean sudahBeres; private void beres() { if (sudahBeres) return; sudahBeres = true; if (ini == this) ini = null; if (d != null) { d.batal(); d = null; } if (Layanan.ini != null) { Layanan.ini.alas(0); if (!terkirim) Layanan.ini.batalTanya(); } }

    private String t(String id, String en) { return s.t(id, en); }
    private String tolakan() { return t("Mikrofonnya belum diizinkan, jadi ketik saja.", "The microphone is not allowed, so just type."); }
    private boolean bolehMik() { return Dengar.tiruan != null || checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED; }

    @SuppressLint("ClickableViewAccessibility") private void susun() {
        g = new Gaya(this); getWindow().getDecorView().setSystemUiVisibility(Build.VERSION.SDK_INT >= 27 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0); akar = new FrameLayout(this); akar.setOnClickListener(v -> finish()); akar.setContentDescription(t("Tutup", "Close"));
        kartu = g.datar(); int p = g.dp(12); kartu.setPadding(p, p, p, p); kartu.setBackground(g.kotak(Gaya.PUTIH, 30, Gaya.GARIS)); kartu.setElevation(g.dp(6)); kartu.setClickable(true); LinearLayout.LayoutParams k;
        if (ketik) {
            kotak = new EditText(this); kotak.setText(tulisan); kotak.setSelection(tulisan.length()); kotak.setHint(catatan.isEmpty() ? t("Mau tanya apa?", "What would you like to ask?") : catatan); kotak.setTextSize(17); kotak.setTextColor(Gaya.TINTA); kotak.setHintTextColor(0xff5f7196); kotak.setBackground(g.kotak(Gaya.LATAR, 20, 0xffb9d2f5)); kotak.setPadding(g.dp(16), g.dp(11), g.dp(16), g.dp(11)); kotak.setMinHeight(g.dp(50)); kotak.setMaxLines(4); kotak.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | InputType.TYPE_TEXT_FLAG_MULTI_LINE); kotak.setHorizontallyScrolling(false); kotak.setImeOptions(EditorInfo.IME_ACTION_SEND); kotak.setRawInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES); kotak.setOnEditorActionListener((v, a, e) -> { if (a == EditorInfo.IME_ACTION_SEND || e != null && e.getAction() == android.view.KeyEvent.ACTION_DOWN) { kirimTulisan(); return true; } return a == EditorInfo.IME_NULL; }); kartu.addView(kotak, Gaya.bagi(1));
            if (bolehMik()) { Lambang m = new Lambang(MIK, Gaya.MUDA, Gaya.BIRU_TUA); m.setContentDescription(t("Bicara saja", "Speak instead")); m.setOnClickListener(v -> { tulisan = kotak.getText().toString(); sembunyikanPapan(); ketik = false; susun(); mulai(); }); k = Gaya.lp(g.dp(50), g.dp(50)); k.leftMargin = g.dp(8); kartu.addView(m, k); } Lambang q = new Lambang(KIRIM, Gaya.BIRU, Gaya.PUTIH); q.setContentDescription(t("Kirim", "Send")); q.setOnClickListener(v -> kirimTulisan()); k = Gaya.lp(g.dp(50), g.dp(50)); k.leftMargin = g.dp(8); kartu.addView(q, k);
        } else {
            mik = new Lingkar(); mik.setContentDescription(t("Selesai bicara, kirim", "Done, send")); mik.setOnClickListener(v -> cukup()); kartu.addView(mik, Gaya.lp(g.dp(60), g.dp(60))); LinearLayout i = g.tegak(); atas = g.judul(t("Rona mendengarkan", "Rona is listening"), 18); bawah = g.teks(t("Ngomong saja, nanti berhenti sendiri.", "Just talk, it stops on its own."), 14, Gaya.TINTA2); i.addView(atas); i.addView(bawah); k = Gaya.bagi(1); k.leftMargin = g.dp(12); kartu.addView(i, k);
            Lambang q = new Lambang(PAPAN, Gaya.MUDA, Gaya.BIRU_TUA); q.setContentDescription(t("Ketik saja", "Type instead")); q.setOnClickListener(v -> { if (d != null) { d.batal(); d = null; } ketik = true; catatan = ""; susun(); mulai(); }); k = Gaya.lp(g.dp(50), g.dp(50)); k.leftMargin = g.dp(8); kartu.addView(q, k);
        }
        int w = Math.min(g.dp(560), getResources().getDisplayMetrics().widthPixels - g.dp(20)); FrameLayout.LayoutParams f = new FrameLayout.LayoutParams(w, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL); f.bottomMargin = g.dp(10); akar.addView(kartu, f); setContentView(akar);
        // Rona naik ke atas kartunya
        kartu.addOnLayoutChangeListener((v, a, b, c, e, a1, b1, c1, e1) -> { int[] o = new int[2]; v.getLocationOnScreen(o); android.util.DisplayMetrics m = new android.util.DisplayMetrics(); getWindowManager().getDefaultDisplay().getRealMetrics(m); if (Layanan.ini != null && !isFinishing()) Layanan.ini.alas(m.heightPixels - o[1]); });
    }

    private void mulai() {
        if (kartu == null || terkirim || isFinishing()) return; if (ketik) { if (Layanan.ini != null) Layanan.ini.dengar(false); kotak.requestFocus(); kotak.postDelayed(() -> { if (!isFinishing()) getSystemService(InputMethodManager.class).showSoftInput(kotak, 0); }, 180); return; } if (d != null || !bolehMik()) return; if (Layanan.ini != null) Layanan.ini.dengar(true);
        d = new Dengar(new Dengar.Pendengar() {
            @Override public void keras(float v, boolean bicara) { mik.keras(v); if (Layanan.ini != null) Layanan.ini.mik(v); }
            @Override public void selesai(byte[] wav) { d = null; kirim(wav, null); }
            @Override public void gagal(int sebab) { d = null; if (sebab == Dengar.MIKROFON) { ketik = true; catatan = t("Mikrofonnya sedang dipakai, jadi ketik saja.", "The microphone is busy, so just type."); susun(); mulai(); } else if (lanjut) finish(); else { atas.setText(t("Belum kedengaran", "I heard nothing")); bawah.setText(t("Ketuk lingkarannya untuk coba lagi.", "Tap the circle to try again.")); mik.keras(0); mik.setOnClickListener(v -> { susun(); mulai(); }); } }
        });
    }
    void cukup() { if (d != null) d.cukup(); }
    private void sembunyikanPapan() { getSystemService(InputMethodManager.class).hideSoftInputFromWindow(kotak.getWindowToken(), 0); }
    private void kirimTulisan() { String q = kotak.getText().toString().trim(); if (q.isEmpty()) return; sembunyikanPapan(); kirim(null, q.length() > 1500 ? q.substring(0, 1500) : q); }
    private void kirim(byte[] wav, String q) { if (terkirim) return; terkirim = true; if (Layanan.ini != null) Layanan.ini.proses(wav, q); finish(); }

    /** lingkaran biru yang membesar mengikuti suara */
    private final class Lingkar extends View { private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private float v, w; Lingkar() { super(Tanya.this); setClickable(true); setFocusable(true); } void keras(float x) { v = x; invalidate(); }
        @Override protected void onDraw(Canvas c) { w += (v - w) * 0.35f; float r = getWidth() / 2f; p.setStyle(Paint.Style.FILL); p.setColor(0x331f62d8); c.drawCircle(r, r, r * (0.72f + 0.28f * w), p); p.setColor(Gaya.BIRU); c.drawCircle(r, r, r * 0.70f, p); gambar(c, MIK, r, r, r * 0.70f, Gaya.PUTIH, p); if (Math.abs(v - w) > 0.01f) postInvalidateOnAnimation(); } }

    /** tombol bundar dengan lambang sederhana */
    private static final int MIK = 0, PAPAN = 1, KIRIM = 2;
    private final class Lambang extends View { private final int jenis, warna; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); Lambang(int jenis, int latar, int warna) { super(Tanya.this); this.jenis = jenis; this.warna = warna; setBackground(g.tekan(g.kotak(latar, 25), 25, 0x331f62d8)); setClickable(true); setFocusable(true); }
        @Override protected void onDraw(Canvas c) { Tanya.gambar(c, jenis, getWidth() / 2f, getHeight() / 2f, getWidth() * 0.42f, warna, p); } }

    static void gambar(Canvas c, int jenis, float x, float y, float r, int warna, Paint p) {
        p.setColor(warna); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setStrokeWidth(r * 0.15f);
        if (jenis == MIK) { p.setStyle(Paint.Style.FILL); c.drawRoundRect(new RectF(x - r * 0.24f, y - r * 0.66f, x + r * 0.24f, y + r * 0.16f), r * 0.24f, r * 0.24f, p); p.setStyle(Paint.Style.STROKE); c.drawArc(new RectF(x - r * 0.44f, y - r * 0.44f, x + r * 0.44f, y + r * 0.40f), 12, 156, false, p); c.drawLine(x, y + r * 0.40f, x, y + r * 0.64f, p); c.drawLine(x - r * 0.24f, y + r * 0.64f, x + r * 0.24f, y + r * 0.64f, p); }
        else if (jenis == PAPAN) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(r * 0.12f); c.drawRoundRect(new RectF(x - r * 0.68f, y - r * 0.44f, x + r * 0.68f, y + r * 0.44f), r * 0.16f, r * 0.16f, p); p.setStyle(Paint.Style.FILL); for (int b = 0; b < 2; b++) for (int k = 0; k < 4; k++) c.drawCircle(x + (k - 1.5f) * r * 0.30f, y + (b - 0.75f) * r * 0.27f, r * 0.07f, p); p.setStyle(Paint.Style.STROKE); c.drawLine(x - r * 0.28f, y + r * 0.24f, x + r * 0.28f, y + r * 0.24f, p); }
        else { p.setStyle(Paint.Style.FILL); Path q = new Path(); q.moveTo(x - r * 0.52f, y - r * 0.56f); q.lineTo(x + r * 0.68f, y); q.lineTo(x - r * 0.52f, y + r * 0.56f); q.lineTo(x - r * 0.34f, y + r * 0.10f); q.lineTo(x + r * 0.12f, y); q.lineTo(x - r * 0.34f, y - r * 0.10f); q.close(); c.drawPath(q, p); }
    }
}
