package io.github.bimohadi.rona;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Semua obrolan dengan Rona: dibaca, dicari, disalin ke berkas, atau dihapus. */
public final class HalamanObrolan extends Activity implements Layanan.Perubahan {
    private static final int SATU_HALAMAN = 40, BERKAS = 3;
    private Setelan s; private Gaya g; private ScrollView gulir; private LinearLayout daftar; private TextView ukuran, lagi; private String kata = ""; private long terakhir; private String hari = ""; private int urut; private long banyakLalu = -1; private Sopan sopan;

    @Override protected void onCreate(Bundle b) { super.onCreate(b); s = new Setelan(this); sopan = new Sopan(this); if (b != null) kata = b.getString("kata", ""); susun(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putString("kata", kata); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); susun(); }
    @Override protected void onResume() { super.onResume(); sopan.depan(true); Layanan.pendengar.add(this); berubah(); }
    @Override protected void onPause() { sopan.depan(false); Layanan.pendengar.remove(this); super.onPause(); }
    private String t(String id, String en) { return s.t(id, en); }
    private Locale bahasa() { return s.inggris() ? Locale.ENGLISH : new Locale("id", "ID"); }

    private void susun() {
        g = new Gaya(this); getWindow().setStatusBarColor(Gaya.LATAR); getWindow().setNavigationBarColor(Build.VERSION.SDK_INT >= 27 ? Gaya.LATAR : 0xff17345f); getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 27 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
        gulir = new ScrollView(this); gulir.setBackgroundColor(Gaya.LATAR); gulir.setFillViewport(true); gulir.setFocusableInTouchMode(true); LinearLayout luar = g.tegak(), badan = g.tegak(); luar.setGravity(Gravity.CENTER_HORIZONTAL); int p = g.dp(16); badan.setPadding(p, g.dp(12), p, g.dp(28)); luar.addView(badan, Gaya.lp(g.dp(Math.min(getResources().getConfiguration().screenWidthDp, 640)), -2)); gulir.addView(luar, new ViewGroup.LayoutParams(-1, -2));
        LinearLayout r = g.datar(); TextView j = g.judul(t("Obrolan dengan Rona", "Chats with Rona"), 26); if (Build.VERSION.SDK_INT >= 28) j.setAccessibilityHeading(true); r.addView(j, Gaya.bagi(1)); r.addView(kecil(t("Tutup", "Close"), v -> finish())); badan.addView(r, g.lp(-1, -2, 0)); ukuran = g.teks("", 14, Gaya.TINTA2); badan.addView(ukuran, g.lp(-1, -2, 2));
        EditText e = new EditText(this); e.setText(kata); e.setHint(t("Cari di semua obrolan", "Search all chats")); e.setTextSize(16); e.setTextColor(Gaya.TINTA); e.setHintTextColor(0xff5f7196); e.setSingleLine(true); e.setInputType(InputType.TYPE_CLASS_TEXT); e.setImeOptions(EditorInfo.IME_ACTION_SEARCH); e.setBackground(g.kotak(Gaya.PUTIH, 16, 0xffb9d2f5)); e.setPadding(g.dp(14), g.dp(12), g.dp(14), g.dp(12)); e.setMinHeight(g.dp(50)); e.addTextChangedListener(new TextWatcher() { @Override public void beforeTextChanged(CharSequence a, int b, int c, int d) { } @Override public void onTextChanged(CharSequence a, int b, int c, int d) { } @Override public void afterTextChanged(Editable a) { String q = a.toString().trim(); if (q.equals(kata)) return; kata = q; gulir.removeCallbacks(cari); gulir.postDelayed(cari, 260); } }); badan.addView(e, g.lp(-1, -2, 12));
        LinearLayout k = g.datar(); k.addView(g.tombol(t("Simpan ke berkas", "Save to a file"), false, v -> simpan()), Gaya.bagi(1)); LinearLayout.LayoutParams o = Gaya.bagi(1); o.leftMargin = g.dp(10); k.addView(g.tombol(t("Hapus semua", "Delete all"), false, v -> hapusSemua()), o); badan.addView(k, g.lp(-1, -2, 10)); daftar = g.tegak(); badan.addView(daftar, g.lp(-1, -2, 6)); lagi = g.tombol(t("Tampilkan yang lebih lama", "Show older ones"), false, v -> muat(false)); lagi.setVisibility(View.GONE); badan.addView(lagi, g.lp(-1, -2, 12)); setContentView(gulir); banyakLalu = -1; muat(true);
    }
    private TextView kecil(String n, View.OnClickListener k) { TextView b = g.judul(n, 15); b.setTextColor(Gaya.BIRU_TUA); b.setPadding(g.dp(12), g.dp(13), g.dp(12), g.dp(13)); b.setBackground(g.tekan(g.kotak(0x00ffffff, 14), 14, 0x331f62d8)); b.setOnClickListener(k); return b; }
    private final Runnable cari = () -> muat(true);

    @Override public void berubah() { Obrolan.jalan(() -> { final long n = Obrolan.buka(this).banyak(), z = Obrolan.buka(this).ukuran(); runOnUiThread(() -> { if (isDestroyed()) return; boolean baru = banyakLalu >= 0 && n > banyakLalu; banyakLalu = n; ukuran.setText(n == 0 ? t("Belum ada obrolan. Ketuk Rona dua kali untuk mulai.", "No chats yet. Double-tap Rona to start.") : String.format(bahasa(), t("%1$d obrolan, %2$s. Hanya ada di HP ini.", "%1$d chats, %2$s. Only on this phone."), n, besar(this, z, s.inggris()))); if (baru && kata.isEmpty() && gulir.getScrollY() < g.dp(400)) muat(true); }); }); }
    static String besar(android.content.Context c, long z, boolean en) { return z < 1 << 20 ? Math.max(z / 1024, 1) + " KB" : String.format(en ? Locale.ENGLISH : new Locale("id", "ID"), "%.1f MB", z / 1048576.0); }

    private void muat(final boolean awal) {
        if (awal) { terakhir = 0; hari = ""; } final int u = ++urut; final long sebelum = terakhir; final String q = kata; Obrolan.jalan(() -> { final List<Obrolan.Isi> l = Obrolan.buka(this).daftar(q, sebelum, SATU_HALAMAN); runOnUiThread(() -> {
            if (isDestroyed() || u != urut) return; if (awal) daftar.removeAllViews(); for (Obrolan.Isi x : l) tambah(x); if (!l.isEmpty()) terakhir = l.get(l.size() - 1).id; lagi.setVisibility(l.size() == SATU_HALAMAN ? View.VISIBLE : View.GONE); if (awal && l.isEmpty() && !q.isEmpty()) daftar.addView(g.teks(t("Nggak ada obrolan yang cocok.", "No chats match."), 16, Gaya.TINTA2), g.lp(-1, -2, 18)); }); });
    }
    private String namaHari(long w) { Calendar a = Calendar.getInstance(), b = Calendar.getInstance(); b.setTimeInMillis(w); for (int i = 0; i < 2; i++) { if (a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR)) return i == 0 ? t("Hari ini", "Today") : t("Kemarin", "Yesterday"); a.add(Calendar.DAY_OF_YEAR, -1); } return new SimpleDateFormat("EEEE, d MMMM yyyy", bahasa()).format(new Date(w)); }
    private void tambah(final Obrolan.Isi x) {
        String h = namaHari(x.w); if (!h.equals(hari)) { hari = h; daftar.addView(g.judul(h, 16), g.lp(-1, -2, 18)); } final LinearLayout k = g.tegak(); k.setBackground(g.kotak(Gaya.PUTIH, 20, Gaya.GARIS)); int p = g.dp(12); k.setPadding(p, p, p, p);
        TextView a = g.teks(x.tanya, 16, Gaya.PUTIH), b = g.teks(x.jawab, 16, Gaya.TINTA); a.setTextIsSelectable(true); b.setTextIsSelectable(true); a.setBackground(g.kotak(Gaya.BIRU, 16)); b.setBackground(g.kotak(Gaya.MUDA, 16)); a.setPadding(g.dp(13), g.dp(9), g.dp(13), g.dp(9)); b.setPadding(g.dp(13), g.dp(9), g.dp(13), g.dp(9)); LinearLayout.LayoutParams q = Gaya.lp(-2, -2), w = Gaya.lp(-2, -2); q.gravity = Gravity.END; q.leftMargin = g.dp(36); w.topMargin = g.dp(8); w.rightMargin = g.dp(36); k.addView(a, q); k.addView(b, w);
        LinearLayout r = g.datar(); r.addView(g.teks(new SimpleDateFormat(s.inggris() ? "HH:mm" : "HH.mm", Locale.ROOT).format(new Date(x.w)) + (x.suara ? t(", lewat suara", ", by voice") : t(", diketik", ", typed")), 14, Gaya.TINTA2), Gaya.bagi(1)); final TextView d = kecil(t("Hapus", "Delete"), null); d.setContentDescription(t("Hapus obrolan: ", "Delete chat: ") + x.tanya); d.setOnClickListener(v -> { if (d.getTag() == null) { d.setTag(1); d.setText(t("Yakin?", "Sure?")); d.postDelayed(() -> { d.setTag(null); d.setText(t("Hapus", "Delete")); }, 4000); return; } k.setVisibility(View.GONE); Gemini.lupakan(); Obrolan.jalan(() -> { Obrolan.buka(this).hapus(x.id); runOnUiThread(this::berubah); }); }); r.addView(d); k.addView(r, g.lp(-1, -2, 2)); daftar.addView(k, g.lp(-1, -2, 8));
    }

    private void hapusSemua() { if (banyakLalu <= 0) return; new AlertDialog.Builder(this).setTitle(t("Hapus semua obrolan?", "Delete all chats?")).setMessage(t("Semuanya hilang dari HP ini dan tidak bisa dikembalikan. Pengingatmu tidak ikut terhapus.", "Everything is removed from this phone and cannot be restored. Your reminders are not affected.")).setNegativeButton(t("Batal", "Cancel"), null).setPositiveButton(t("Hapus semua", "Delete all"), (d, w) -> { Gemini.lupakan(); Obrolan.jalan(() -> { Obrolan.buka(this).hapusSemua(); runOnUiThread(() -> { if (isDestroyed()) return; berubah(); muat(true); Layanan.kabarkan(); }); }); }).show(); }
    private void simpan() { if (banyakLalu <= 0) return; try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain").putExtra(Intent.EXTRA_TITLE, "Obrolan " + Nama.satu(s, Nama.RONA) + " " + new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date()) + ".txt"), BERKAS); } catch (ActivityNotFoundException e) { Toast.makeText(this, t("HP ini tidak punya aplikasi berkas.", "This phone has no files app."), Toast.LENGTH_LONG).show(); } }
    @Override protected void onActivityResult(int k, int hasil, Intent i) {
        super.onActivityResult(k, hasil, i); if (k != BERKAS || hasil != RESULT_OK || i == null || i.getData() == null) return; final Uri u = i.getData(); Obrolan.jalan(() -> { boolean ok; try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) throw new IOException("berkas"); Obrolan.buka(this).salin(o, Nama.satu(s, Nama.BIMO), Nama.satu(s, Nama.RONA), bahasa()); ok = true; } catch (IOException | RuntimeException e) { android.util.Log.w("Rona", "simpan obrolan", e); ok = false; } final boolean q = ok; runOnUiThread(() -> Toast.makeText(this, q ? t("Obrolannya tersimpan.", "Chats saved.") : t("Belum bisa disimpan di sana.", "Could not save there."), Toast.LENGTH_LONG).show()); });
    }
}
