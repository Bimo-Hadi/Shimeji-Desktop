package io.github.bimohadi.rona;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Hal-hal tentang Bimo yang diingat Rona: dibaca, ditambah, diubah, dan dihapus. */
public final class HalamanIngatan extends Activity implements Layanan.Perubahan {
    private Setelan s; private Gaya g; private Sopan sopan; private LinearLayout daftar; private TextView jumlah, galat, semua; private EditText baru; private String ketikan = "", ubahan = ""; private long diubah; private String tampil = "";

    @Override protected void onCreate(Bundle b) { super.onCreate(b); s = new Setelan(this); sopan = new Sopan(this); if (b != null) { ketikan = b.getString("ketikan", ""); ubahan = b.getString("ubahan", ""); diubah = b.getLong("diubah"); } susun(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putString("ketikan", ketikan); b.putString("ubahan", ubahan); b.putLong("diubah", diubah); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); susun(); }
    @Override protected void onResume() { super.onResume(); sopan.depan(true); Layanan.pendengar.add(this); berubah(); }
    @Override protected void onPause() { sopan.depan(false); Layanan.pendengar.remove(this); super.onPause(); }
    private String t(String id, String en) { return s.t(id, en); }

    private void susun() {
        g = new Gaya(this); tampil = "?"; getWindow().setStatusBarColor(Gaya.LATAR); getWindow().setNavigationBarColor(Build.VERSION.SDK_INT >= 27 ? Gaya.LATAR : 0xff17345f); getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 27 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
        ScrollView gulir = new ScrollView(this); gulir.setBackgroundColor(Gaya.LATAR); gulir.setFillViewport(true); gulir.setFocusableInTouchMode(true); LinearLayout luar = g.tegak(), badan = g.tegak(); luar.setGravity(Gravity.CENTER_HORIZONTAL); int p = g.dp(16); badan.setPadding(p, g.dp(12), p, g.dp(28)); luar.addView(badan, Gaya.lp(g.dp(Math.min(getResources().getConfiguration().screenWidthDp, 640)), -2)); gulir.addView(luar, new ViewGroup.LayoutParams(-1, -2));
        LinearLayout r = g.datar(); TextView j = g.judul(t("Ingatan Rona", "Rona's memory"), 26); if (Build.VERSION.SDK_INT >= 28) j.setAccessibilityHeading(true); r.addView(j, Gaya.bagi(1)); r.addView(kecil(t("Tutup", "Close"), v -> finish())); badan.addView(r, g.lp(-1, -2, 0)); jumlah = g.teks("", 15, Gaya.TINTA2); badan.addView(jumlah, g.lp(-1, -2, 2));
        if (!Ingatan.nyala(s)) { LinearLayout m = g.tegak(); int q = g.dp(14); m.setPadding(q, q, q, q); m.setBackground(g.kotak(0xfffff4e0, 18, 0xfff0d9a8)); m.addView(g.teks(t("Ingatannya sedang dimatikan, jadi yang di bawah ini tidak dipakai.", "Memory is off, so nothing below is being used."), 15, Gaya.TINTA)); m.addView(g.tombol(t("Nyalakan", "Turn on"), true, v -> { s.pilih("ingatTentang", true); Layanan.ingatanBaru(); susun(); }), g.lp(-1, -2, 10)); badan.addView(m, g.lp(-1, -2, 12)); }
        baru = isian(ketikan, t("Misalnya: aku lebih suka jawaban singkat", "For example: I prefer short answers"), v -> { ketikan = v; galat.setVisibility(View.GONE); }); badan.addView(baru, g.lp(-1, -2, 12)); galat = g.teks("", 14, 0xff9a3412); galat.setVisibility(View.GONE);
        badan.addView(g.tombol(t("Tambah ingatan", "Add a memory"), true, v -> { final String q = ketikan; if (q.trim().isEmpty()) { baru.requestFocus(); return; } simpan(() -> Ingatan.tambah(this, q), galat, () -> { ketikan = ""; baru.setText(""); }); }), g.lp(-1, -2, 10)); badan.addView(galat, g.lp(-1, -2, 8));
        badan.addView(g.teks(t("Semuanya ikut dikirim ke Gemini waktu kamu bertanya, jadi jangan tulis kata sandi atau rahasia lain di sini.", "All of this is sent to Gemini when you ask something, so do not write passwords or other secrets here."), 14, Gaya.TINTA2), g.lp(-1, -2, 10));
        daftar = g.tegak(); badan.addView(daftar, g.lp(-1, -2, 6)); semua = g.tombol(t("Hapus semua", "Delete all"), false, v -> hapusSemua()); semua.setVisibility(View.GONE); badan.addView(semua, g.lp(-1, -2, 16)); setContentView(gulir); berubah();
    }
    private TextView kecil(String n, View.OnClickListener k) { TextView b = g.judul(n, 15); b.setTextColor(Gaya.BIRU_TUA); b.setPadding(g.dp(12), g.dp(13), g.dp(12), g.dp(13)); b.setBackground(g.tekan(g.kotak(0x00ffffff, 14), 14, 0x331f62d8)); b.setOnClickListener(k); return b; }
    private interface Tulis { void isi(String v); } private interface Tugas { int jalan(); }
    private EditText isian(String isi, String petunjuk, final Tulis w) {
        EditText e = new EditText(this); e.setText(isi); e.setHint(petunjuk); e.setTextSize(16); e.setTextColor(Gaya.TINTA); e.setHintTextColor(0xff5f7196); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | InputType.TYPE_TEXT_FLAG_MULTI_LINE); e.setImeOptions(EditorInfo.IME_FLAG_NO_EXTRACT_UI); e.setMaxLines(5); e.setFilters(new InputFilter[]{new InputFilter.LengthFilter(Ingatan.PANJANG)}); e.setBackground(g.kotak(Gaya.PUTIH, 16, 0xffb9d2f5)); e.setPadding(g.dp(14), g.dp(12), g.dp(14), g.dp(12)); e.setMinHeight(g.dp(50));
        e.addTextChangedListener(new TextWatcher() { @Override public void beforeTextChanged(CharSequence a, int b, int c, int d) { } @Override public void onTextChanged(CharSequence a, int b, int c, int d) { } @Override public void afterTextChanged(Editable a) { w.isi(a.toString()); } }); return e;
    }
    private void tutupKetik() { View f = getCurrentFocus(); InputMethodManager m = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE); if (f != null && m != null) { m.hideSoftInputFromWindow(f.getWindowToken(), 0); f.clearFocus(); } }

    /** menyimpan di benang latar. Kalau tidak bisa, sebabnya ditulis di bawah isiannya */
    private void simpan(Tugas k, TextView kabar, Runnable berhasil) { Obrolan.jalan(() -> { final int q = k.jalan(); runOnUiThread(() -> { if (isDestroyed()) return; if (q == Ingatan.BAIK) { kabar.setVisibility(View.GONE); tutupKetik(); berhasil.run(); Layanan.ingatanBaru(); berubah(); } else { kabar.setText(Ingatan.kabar(s, q)); kabar.setVisibility(View.VISIBLE); } }); }); }

    @Override public void berubah() { Obrolan.jalan(() -> { final List<Ingatan.Isi> l = Ingatan.semua(this); runOnUiThread(() -> { if (!isDestroyed()) isi(l); }); }); }
    private void isi(List<Ingatan.Isi> l) {
        StringBuilder b = new StringBuilder().append(diubah); for (Ingatan.Isi x : l) b.append('|').append(x.id).append(x.teks); if (b.toString().equals(tampil)) return; tampil = b.toString();
        jumlah.setText(l.isEmpty() ? t("Belum ada. Tulis di bawah, atau bilang ke Rona: inget ya, aku suka matcha.", "Nothing yet. Write below, or tell Rona: remember that I like matcha.") : l.size() + t(" hal tentang kamu. Disimpan di HP ini.", l.size() == 1 ? " thing about you. Kept on this phone." : " things about you. Kept on this phone.")); semua.setVisibility(l.size() > 1 ? View.VISIBLE : View.GONE);
        daftar.removeAllViews(); for (int i = l.size() - 1; i >= 0; i--) tambah(l.get(i)); // yang terbaru di atas
    }
    private void tambah(final Ingatan.Isi x) {
        final LinearLayout k = g.tegak(); k.setBackground(g.kotak(Gaya.PUTIH, 20, Gaya.GARIS)); k.setPadding(g.dp(16), g.dp(14), g.dp(8), g.dp(6)); LinearLayout r = g.datar();
        if (x.id == diubah) {
            final EditText e = isian(ubahan, "", v -> ubahan = v); final TextView salah = g.teks("", 14, 0xff9a3412); salah.setVisibility(View.GONE); LinearLayout.LayoutParams q = g.lp(-1, -2, 0); q.rightMargin = g.dp(8); k.addView(e, q); k.addView(salah, g.lp(-1, -2, 6)); r.addView(new View(this), Gaya.bagi(1));
            r.addView(kecil(t("Batal", "Cancel"), v -> { diubah = 0; tutupKetik(); berubah(); })); r.addView(kecil(t("Simpan", "Save"), v -> { final String w = ubahan; simpan(() -> Ingatan.ubah(this, x.id, w), salah, () -> diubah = 0); })); e.post(() -> { if (!e.isAttachedToWindow() || e.hasFocus()) return; e.requestFocus(); e.setSelection(e.length()); InputMethodManager m = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE); if (m != null) m.showSoftInput(e, 0); });
        } else {
            TextView a = g.teks(x.teks, 16, Gaya.TINTA); a.setTextIsSelectable(true); LinearLayout.LayoutParams q = g.lp(-1, -2, 0); q.rightMargin = g.dp(8); k.addView(a, q); r.addView(g.teks(new SimpleDateFormat("d MMM yyyy", s.inggris() ? Locale.ENGLISH : new Locale("id", "ID")).format(new Date(x.w)), 14, Gaya.TINTA2), Gaya.bagi(1));
            TextView u = kecil(t("Ubah", "Edit"), v -> { diubah = x.id; ubahan = x.teks; berubah(); }); u.setContentDescription(t("Ubah: ", "Edit: ") + x.teks); r.addView(u); final TextView d = kecil(t("Hapus", "Delete"), null); d.setContentDescription(t("Hapus: ", "Delete: ") + x.teks);
            d.setOnClickListener(v -> { if (d.getTag() == null) { d.setTag(1); d.setText(t("Yakin?", "Sure?")); d.postDelayed(() -> { d.setTag(null); d.setText(t("Hapus", "Delete")); }, 4000); return; } k.setVisibility(View.GONE); Obrolan.jalan(() -> { Ingatan.hapus(this, x.id); runOnUiThread(Layanan::ingatanBaru); }); }); r.addView(d);
        }
        k.addView(r, g.lp(-1, -2, 2)); daftar.addView(k, g.lp(-1, -2, 10));
    }
    private void hapusSemua() { new AlertDialog.Builder(this).setTitle(t("Hapus semua ingatan?", "Delete all memories?")).setMessage(t("Rona akan lupa semua yang ada di daftar ini, dan tidak bisa dikembalikan. Obrolan dan pengingatmu tidak ikut terhapus.", "Rona will forget everything on this list, and it cannot be restored. Your chats and reminders are not affected.")).setNegativeButton(t("Batal", "Cancel"), null).setPositiveButton(t("Hapus semua", "Delete all"), (d, w) -> { diubah = 0; Obrolan.jalan(() -> { Ingatan.hapusSemua(this); runOnUiThread(Layanan::ingatanBaru); }); }).show(); }
}
