package io.github.bimohadi.rona;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DatePickerDialog;
import android.app.NotificationManager;
import android.app.TimePickerDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Halaman aplikasi: memanggil Rona, mengisi pengingat, dan mengatur tampilannya. */
public final class Utama extends Activity implements Layanan.Perubahan {
    private static final String ISI = "isi", KE_TANYA = "tanya";
    private Setelan s;
    private Gaya g;
    private ScrollView gulir;
    private LinearLayout kGithub, kIzin, kDaftar, kNotif, kBaterai, kTanya, isiTanya, formulir;
    private TextView status, tombolUtama, statusBaca, tTanggal, tJam, tInfo, bukaFormulir;
    private SeekBar bUkuran;
    private TextView nUkuran;
    private boolean menunggu, terbuka, menggeser, mengetik, didepan;
    private String judul = "";
    private Calendar kapan;
    private int ulang;
    private final TextView[] pilUlang = new TextView[4];

    static void bukaIsi(Context c, boolean isi) { Intent i = new Intent(c, Utama.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra(ISI, isi); try { c.startActivity(i); } catch (RuntimeException e) { android.util.Log.w("Rona", e); } }

    static void bukaTanya(Context c) { Intent i = new Intent(c, Utama.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra(KE_TANYA, true); try { c.startActivity(i); } catch (RuntimeException e) { android.util.Log.w("Rona", e); } }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); s = new Setelan(this); Pengingat.siapkanKanal(this); Pengingat.pasangKerja(this);
        kapan = Calendar.getInstance(); kapan.add(Calendar.HOUR_OF_DAY, 1); kapan.set(Calendar.MINUTE, 0); if (b != null) { judul = b.getString("judul", ""); kapan.setTimeInMillis(b.getLong("kapan", kapan.getTimeInMillis())); ulang = b.getInt("ulang"); terbuka = b.getBoolean("terbuka"); menunggu = b.getBoolean("menunggu"); }
        if (getIntent().getBooleanExtra(ISI, false)) terbuka = true; susun(); getWindow().getDecorView().getViewTreeObserver().addOnGlobalLayoutListener(this::cekKetik); if (b == null) tujuan(getIntent()); if (s.aktif() && Layanan.izin(this) && Layanan.ini == null) Layanan.perintah(this, Layanan.TAMPIL);
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putString("judul", judul); b.putLong("kapan", kapan.getTimeInMillis()); b.putInt("ulang", ulang); b.putBoolean("terbuka", terbuka); b.putBoolean("menunggu", menunggu); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (i.getBooleanExtra(ISI, false) && !terbuka) bukaForm(true); tujuan(i); }
    /** langsung ke bagian yang diminta dari menu Rona */
    private void tujuan(Intent i) { final View v = i.getBooleanExtra(KE_TANYA, false) ? kTanya : i.getBooleanExtra(ISI, false) ? formulir : null; if (v != null) gulir.postDelayed(() -> gulir.smoothScrollTo(0, Math.max(atas(v) - g.dp(v == kTanya ? 14 : 60), 0)), 120); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); int y = gulir.getScrollY(); susun(); gulir.post(() -> gulir.scrollTo(0, y)); }
    @Override protected void onResume() { super.onResume(); didepan = true; Layanan.pendengar.add(this); if (menunggu && Layanan.izin(this)) { menunggu = false; tampilkan(true); } Pengingat.hitung(this, false); Pengingat.segarBilaLama(this, 1); berubah(); }
    @Override protected void onPause() { didepan = mengetik = false; if (Layanan.ini != null) Layanan.ini.sopan(false); Layanan.pendengar.remove(this); super.onPause(); }

    private String t(String id, String en) { return s.t(id, en); }
    private int atas(View v) { int y = 0; for (View q = v; q != null && q != gulir; q = (View) q.getParent()) y += q.getTop(); return y; }

    // ------------------------------------------------------------------ susunan halaman
    private void susun() {
        g = new Gaya(this); getWindow().setStatusBarColor(Gaya.LATAR); getWindow().setNavigationBarColor(Build.VERSION.SDK_INT >= 27 ? Gaya.LATAR : 0xff17345f); getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 27 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
        float w = getResources().getConfiguration().screenWidthDp; boolean lebar = w >= 680; gulir = new ScrollView(this); gulir.setBackgroundColor(Gaya.LATAR); gulir.setFillViewport(true); gulir.setFocusableInTouchMode(true);
        LinearLayout luar = g.tegak(); luar.setGravity(Gravity.CENTER_HORIZONTAL); int isi = (int) Math.min(w, lebar ? 1040 : 560); LinearLayout badan = lebar ? new LinearLayout(this) : g.tegak(); int p = g.dp(lebar ? 24 : 16); badan.setPadding(p, g.dp(8), p, g.dp(28)); luar.addView(badan, Gaya.lp(g.dp(isi), -2)); gulir.addView(luar, new ViewGroup.LayoutParams(-1, -2));
        // isi halaman menghindari lubang kamera waktu layarnya miring
        if (Build.VERSION.SDK_INT >= 28) gulir.setOnApplyWindowInsetsListener((v, i) -> { android.view.DisplayCutout c = i.getDisplayCutout(); luar.setPadding(c == null ? 0 : Math.max(c.getSafeInsetLeft() - i.getSystemWindowInsetLeft(), 0), 0, c == null ? 0 : Math.max(c.getSafeInsetRight() - i.getSystemWindowInsetRight(), 0), 0); return v.onApplyWindowInsets(i); });
        LinearLayout kiri = g.tegak(), kanan = lebar ? g.tegak() : kiri; if (lebar) { badan.addView(kiri, Gaya.bagi(1)); LinearLayout.LayoutParams q = Gaya.bagi(1); q.leftMargin = g.dp(20); badan.addView(kanan, q); } else badan.addView(kiri, Gaya.lp(-1, -2));
        kepala(kiri); izin(kiri); pengingat(kiri); tanya(kiri); tampilan(kanan); perilaku(kanan); lain(kanan); setContentView(gulir); berubah();
    }

    /** Selama papan ketiknya terbuka untuk isian di halaman ini, Rona jadi bening dan tidak menghalangi. Dilihat dari jendelanya langsung, karena bagian dalamnya tidak selalu diberi tahu */
    private void cekKetik() {
        android.view.WindowInsets i = getWindow().getDecorView().getRootWindowInsets(); if (i == null || g == null) return; boolean k = didepan && (Build.VERSION.SDK_INT >= 30 ? i.isVisible(android.view.WindowInsets.Type.ime()) : i.getSystemWindowInsetBottom() > g.dp(160)) && getCurrentFocus() instanceof EditText;
        if (k == mengetik) return; mengetik = k; if (Layanan.ini != null) Layanan.ini.sopan(k);
    }

    private LinearLayout kartu(LinearLayout induk, String judul) { LinearLayout k = g.tegak(); k.setBackground(g.kotak(Gaya.PUTIH, 24, Gaya.GARIS)); int p = g.dp(18); k.setPadding(p, p, p, p); if (judul != null) { TextView j = g.judul(judul, 20); if (Build.VERSION.SDK_INT >= 28) j.setAccessibilityHeading(true); k.addView(j); } induk.addView(k, g.lp(-1, -2, 14)); return k; }

    private void kepala(LinearLayout l) {
        ImageView g1 = new ImageView(this); g1.setImageResource(R.drawable.sampul); g1.setAdjustViewBounds(true); g1.setScaleType(ImageView.ScaleType.FIT_CENTER); g1.setClipToOutline(true); g1.setBackground(g.kotak(0xffd5e8ff, 28)); g1.setContentDescription(t("Rona melambaikan tangan, ditemani boneka dan husky", "Rona waving, with her puppet and her husky")); l.addView(g1, g.lp(-1, -2, 6));
        TextView j = g.judul("Rona", 38); if (Build.VERSION.SDK_INT >= 28) j.setAccessibilityHeading(true); l.addView(j, g.lp(-2, -2, 16)); status = g.teks("", 16, Gaya.TINTA2); l.addView(status, g.lp(-1, -2, 2));
        tombolUtama = g.tombol("", true, v -> { if (!Layanan.izin(this)) mintaIzin(); else tampilkan(!(s.aktif() && Layanan.ini != null)); }); tombolUtama.setTextSize(18); tombolUtama.setMinHeight(g.dp(56)); l.addView(tombolUtama, g.lp(-1, -2, 14));
    }

    private void izin(LinearLayout l) {
        kIzin = kartu(l, t("Butuh satu izin dulu", "One permission first")); kIzin.addView(g.teks(t("Supaya bisa berjalan di atas aplikasi lain, Rona perlu izin tampil di atas. Tekan tombol di atas, cari Rona di daftarnya, lalu nyalakan. Setelah itu kembali ke sini.", "To walk on top of your other apps, Rona needs the appear on top permission. Press the button above, find Rona in the list, turn it on, then come back here."), 15.5f, Gaya.TINTA2), g.lp(-1, -2, 6));
    }

    private void pengingat(LinearLayout l) {
        LinearLayout k = kartu(l, t("Pengingat", "Reminders")); statusBaca = g.teks("", 14, Gaya.TINTA2); k.addView(statusBaca, g.lp(-1, -2, 4)); kDaftar = g.tegak(); k.addView(kDaftar, g.lp(-1, -2, 6));
        kNotif = g.tegak(); kNotif.setBackground(g.kotak(0xfffff4e2, 16)); int p = g.dp(14); kNotif.setPadding(p, p, p, p); kNotif.addView(g.teks(t("Izinkan notifikasi supaya pengingat tetap bunyi waktu layar mati.", "Allow notifications so reminders still ring when the screen is off."), 15, 0xff5b3a10)); TextView b = g.tombol(t("Izinkan notifikasi", "Allow notifications"), true, v -> mintaNotif()); kNotif.addView(b, g.lp(-2, -2, 10)); k.addView(kNotif, g.lp(-1, -2, 12));
        LinearLayout r = g.datar(); bukaFormulir = g.tombol("", false, v -> bukaForm(!terbuka)); r.addView(bukaFormulir, Gaya.bagi(1)); TextView u = g.tombol(t("Baca ulang", "Refresh"), false, v -> { statusBaca.setText(t("Membaca GitHub...", "Reading GitHub...")); Pengingat.segar(this, null); }); LinearLayout.LayoutParams q = Gaya.lp(-2, -2); q.leftMargin = g.dp(10); r.addView(u, q); k.addView(r, g.lp(-1, -2, 14)); form(k); kGithub = g.tegak(); k.addView(kGithub, g.lp(-1, -2, 14)); isiGithub();
    }

    // ------------------------------------------------------------------ menyimpan ke GitHub tanpa membuka peramban
    private static final String BUAT_IZIN = "https://github.com/settings/personal-access-tokens/new?name=Rona%20pengingat&description=Rona%20menyimpan%20pengingat%20sebagai%20issue%20di%20Shimeji-Desktop&target_name=Bimo-Hadi&expires_in=366&issues=write";
    private boolean githubTerbuka; private String izinKetik = "";
    private void isiGithub() {
        kGithub.removeAllViews(); if (Kunci.github(s)) { LinearLayout r = g.datar(); r.addView(g.teks(t("GitHub tersambung. Pengingat baru, juga yang lewat suara, langsung tersimpan di sana. Yang pribadi tetap di HP ini.", "GitHub is connected. New reminders, spoken ones too, are saved there right away. Private ones stay on this phone."), 14, Gaya.TINTA2), Gaya.bagi(1)); r.addView(kecil(t("Putuskan", "Disconnect"), v -> { Kunci.simpan(s, Kunci.GITHUB, ""); segarkanForm(); })); kGithub.addView(r); return; }
        if (!s.isi("izinHabis", "").isEmpty()) kGithub.addView(g.teks(t("Izin GitHub yang lama sudah tidak berlaku, jadi perlu dibuat lagi.", "The old GitHub token no longer works, so please create a new one."), 14, 0xff9a3412), g.lp(-1, -2, 0));
        if (!githubTerbuka) { kGithub.addView(g.tombol(t("Sambungkan GitHub", "Connect GitHub"), false, v -> { githubTerbuka = true; isiGithub(); }), g.lp(-1, -2, kGithub.getChildCount() == 0 ? 0 : 8)); kGithub.addView(g.teks(t("Supaya pengingat, juga yang lewat suara, langsung tersimpan tanpa membuka GitHub.", "So reminders, spoken ones too, are saved without opening GitHub."), 14, Gaya.TINTA2), g.lp(-1, -2, 6)); return; }
        kGithub.addView(g.judul(t("Sambungkan GitHub", "Connect GitHub"), 16)); kGithub.addView(g.teks(t("1. Tekan Buat izin. GitHub terbuka dengan isian yang hampir lengkap.\n2. Di Repository access, pilih Only select repositories, lalu Shimeji-Desktop.\n3. Pastikan Issues tertulis Read and write.\n4. Tekan Generate token, salin, lalu tempel di sini.", "1. Press Create access. GitHub opens with most of it filled in.\n2. Under Repository access, choose Only select repositories, then Shimeji-Desktop.\n3. Make sure Issues says Read and write.\n4. Press Generate token, copy it, then paste it here."), 15, Gaya.TINTA2), g.lp(-1, -2, 4)); kGithub.addView(g.tombol(t("Buat izin", "Create access"), true, v -> buka(Uri.parse(BUAT_IZIN), peramban())), g.lp(-1, -2, 12));
        final EditText e = rahasia(izinKetik, t("Tempel izinnya di sini", "Paste the token here"), v -> izinKetik = v); kGithub.addView(e, g.lp(-1, -2, 10)); final TextView kabar = g.teks("", 14, 0xff9a3412); kabar.setVisibility(View.GONE); LinearLayout r = g.datar(); r.addView(g.tombol(t("Tempel", "Paste"), false, v -> { if (!tempel(e)) { kabar.setText(t("Belum ada yang disalin.", "Nothing copied yet.")); kabar.setVisibility(View.VISIBLE); } }), Gaya.bagi(1));
        final TextView p = g.tombol(t("Simpan", "Save"), false, null); p.setOnClickListener(v -> { String k = izinKetik.replaceAll("\\s", ""); kabar.setVisibility(View.VISIBLE); if (k.length() < 20) { kabar.setText(t("Izinnya belum lengkap.", "That token looks incomplete.")); return; } kabar.setText(t("Mencoba izinnya...", "Trying the token...")); p.setEnabled(false); Kunci.simpan(s, Kunci.GITHUB, k); Pengingat.cobaIzin(this, (kode, rinci) -> { if (isDestroyed()) return; p.setEnabled(true); if (kode == Gemini.BAIK || kode == Gemini.JARINGAN) { izinKetik = ""; githubTerbuka = false; segarkanForm(); Toast.makeText(this, kode == Gemini.BAIK ? t("GitHub tersambung.", "GitHub is connected.") : t("Disimpan, tapi belum bisa dicoba. Cek internetmu.", "Saved, but could not be tested. Check your internet."), Toast.LENGTH_LONG).show(); return; } Kunci.simpan(s, Kunci.GITHUB, ""); kabar.setText(kode == Gemini.KUNCI ? t("Izin ini ditolak GitHub. Salin ulang, pastikan utuh.", "GitHub rejected this token. Copy it again and make sure it is complete.") : t("Izin ini belum boleh menulis di Shimeji-Desktop. Cek lagi langkah 2 dan 3.", "This token may not write to Shimeji-Desktop yet. Check steps 2 and 3.")); }); }); LinearLayout.LayoutParams q = Gaya.bagi(1); q.leftMargin = g.dp(10); r.addView(p, q); kGithub.addView(r, g.lp(-1, -2, 10)); kGithub.addView(kabar, g.lp(-1, -2, 8)); kGithub.addView(g.tombol(t("Batal", "Cancel"), false, v -> { githubTerbuka = false; izinKetik = ""; isiGithub(); }), g.lp(-1, -2, 8));
    }
    /** tombol di isian ikut berubah sesudah GitHub tersambung atau diputus */
    private void segarkanForm() { int y = gulir.getScrollY(); susun(); gulir.post(() -> gulir.scrollTo(0, y)); }
    private interface Tulis { void isi(String v); }
    private EditText rahasia(String isi, String petunjuk, final Tulis y) { EditText e = new EditText(this); e.setText(isi); e.setHint(petunjuk); e.setTextSize(16); e.setTextColor(Gaya.TINTA); e.setHintTextColor(0xff5f7196); e.setSingleLine(true); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS); e.setTypeface(android.graphics.Typeface.DEFAULT); e.setImeOptions(EditorInfo.IME_ACTION_DONE); e.setBackground(g.kotak(Gaya.LATAR, 14, 0xffb9d2f5)); e.setPadding(g.dp(14), g.dp(12), g.dp(14), g.dp(12)); e.setMinHeight(g.dp(50)); e.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO); e.addTextChangedListener(new TextWatcher() { @Override public void beforeTextChanged(CharSequence a, int b, int c, int d) { } @Override public void onTextChanged(CharSequence a, int b, int c, int d) { y.isi(a.toString()); } @Override public void afterTextChanged(Editable a) { } }); return e; }
    private boolean tempel(EditText e) { android.content.ClipData c = getSystemService(android.content.ClipboardManager.class).getPrimaryClip(); CharSequence q = c == null || c.getItemCount() == 0 ? null : c.getItemAt(0).coerceToText(this); if (q == null || q.toString().trim().isEmpty()) return false; e.setText(q.toString().trim()); return true; }
    private void simpanLangsung(EditText e, boolean hanyaHp) {
        String j = judul.trim(); if (j.isEmpty()) { simpan(e, null); return; } Date d = kapan.getTime(); if (ulang == 0 && d.getTime() < System.currentTimeMillis()) { Toast.makeText(this, t("Waktunya sudah lewat", "That time has passed"), Toast.LENGTH_SHORT).show(); return; }
        Pengingat.tambah(this, j, new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(d), new SimpleDateFormat("HH.mm", Locale.ROOT).format(d), ULANGI[ulang], hanyaHp, diGithub -> { if (isDestroyed()) return; Toast.makeText(this, diGithub ? t("Tersimpan di GitHub.", "Saved to GitHub.") : hanyaHp ? t("Tersimpan di HP ini.", "Saved on this phone.") : Pengingat.galatIzin() == 401 ? t("Izin GitHub-nya sudah tidak berlaku. Disimpan di HP ini dulu.", "The GitHub token no longer works. Saved on this phone for now.") : Pengingat.galatIzin() == 403 || Pengingat.galatIzin() == 404 ? t("Izin GitHub-nya kurang, jadi disimpan di HP ini dulu.", "The GitHub token lacks access, so it is saved on this phone for now.") : t("GitHub belum tersambung, jadi disimpan di HP ini dulu dan dikirim menyusul.", "GitHub could not be reached, so it is saved here and sent later."), Toast.LENGTH_LONG).show(); }); judul = ""; e.setText(""); bukaForm(false);
    }
    private static final String[] ULANGI = {"Tidak", "Tiap hari", "Tiap minggu", "Tiap bulan"};

    @SuppressLint("SetTextI18n") private void form(LinearLayout k) {
        formulir = g.tegak(); k.addView(formulir, g.lp(-1, -2, 16)); formulir.addView(label(t("Kegiatan", "What")));
        EditText e = new EditText(this); e.setText(judul); e.setHint(t("Misalnya: Seminar proposal", "For example: Thesis seminar")); e.setTextSize(17); e.setTextColor(Gaya.TINTA); e.setHintTextColor(0xff7d8fb0); e.setBackground(g.kotak(Gaya.LATAR, 14, 0xffb9d2f5)); e.setPadding(g.dp(14), g.dp(12), g.dp(14), g.dp(12)); e.setMinHeight(g.dp(50)); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES); e.setImeOptions(EditorInfo.IME_ACTION_DONE); e.setId(R.id.kegiatan);
        e.addTextChangedListener(new TextWatcher() { @Override public void beforeTextChanged(CharSequence a, int b, int c, int d) { } @Override public void onTextChanged(CharSequence a, int b, int c, int d) { judul = a.toString(); } @Override public void afterTextChanged(Editable a) { } }); formulir.addView(e, g.lp(-1, -2, 4));
        LinearLayout r = g.datar(); LinearLayout a = g.tegak(), b = g.tegak(); a.addView(label(t("Tanggal", "Date"))); tTanggal = isian(v -> new DatePickerDialog(this, (q, y, m, d) -> { kapan.set(y, m, d); tulisWaktu(); }, kapan.get(Calendar.YEAR), kapan.get(Calendar.MONTH), kapan.get(Calendar.DAY_OF_MONTH)).show()); a.addView(tTanggal, g.lp(-1, -2, 4)); b.addView(label(t("Jam", "Time"))); tJam = isian(v -> new TimePickerDialog(this, (q, h, m) -> { kapan.set(Calendar.HOUR_OF_DAY, h); kapan.set(Calendar.MINUTE, m); tulisWaktu(); }, kapan.get(Calendar.HOUR_OF_DAY), kapan.get(Calendar.MINUTE), true).show()); b.addView(tJam, g.lp(-1, -2, 4));
        r.addView(a, Gaya.bagi(1.6f)); LinearLayout.LayoutParams p = Gaya.bagi(1); p.leftMargin = g.dp(10); r.addView(b, p); formulir.addView(r, g.lp(-1, -2, 12)); tulisWaktu();
        formulir.addView(label(t("Ulangi", "Repeat")), g.lp(-2, -2, 12)); String[] n = {t("Sekali", "Once"), t("Tiap hari", "Daily"), t("Tiap minggu", "Weekly"), t("Tiap bulan", "Monthly")}; LinearLayout baris = null;
        for (int i = 0; i < 4; i++) { if (i % 2 == 0) { baris = g.datar(); formulir.addView(baris, g.lp(-1, -2, i == 0 ? 4 : 8)); } final int m = i; TextView v = g.judul(n[i], 15); v.setGravity(Gravity.CENTER); v.setMinHeight(g.dp(44)); v.setBackground(g.dua(Gaya.MUDA, Gaya.BIRU, 14)); v.setTextColor(Gaya.duaWarna(Gaya.TINTA, Gaya.PUTIH)); v.setClickable(true); v.setOnClickListener(q -> { ulang = m; nyalakanUlang(); }); pilUlang[i] = v; LinearLayout.LayoutParams o = Gaya.bagi(1); if (i % 2 == 1) o.leftMargin = g.dp(8); baris.addView(v, o); } nyalakanUlang();
        final boolean sambung = Kunci.github(s); formulir.addView(g.tombol(sambung ? t("Simpan", "Save") : t("Simpan ke GitHub", "Save to GitHub"), true, v -> { if (Kunci.github(s)) simpanLangsung(e, false); else simpan(e, null); }), g.lp(-1, -2, 16)); formulir.addView(g.tombol(t("Simpan di HP ini saja", "Save on this phone only"), false, v -> simpanLangsung(e, true)), g.lp(-1, -2, 8)); formulir.addView(g.tombol(t("Coba lihat papannya", "Preview the sign"), false, v -> coba()), g.lp(-1, -2, 8)); if (!sambung && ada(GITHUB)) formulir.addView(g.tombol(t("Simpan lewat aplikasi GitHub", "Save with the GitHub app"), false, v -> simpan(e, GITHUB)), g.lp(-1, -2, 8));
        formulir.addView(g.teks(sambung ? t("Tersimpan ke GitHub, jadi laptop dan perangkat lain ikut mengingatkan. Repo-mu publik; untuk hal pribadi, pilih simpan di HP ini saja.", "Saved to GitHub, so your laptop and other devices remind you too. Your repo is public; for private things, save on this phone only.") : t("GitHub terbuka dengan isian yang sudah lengkap, tinggal tekan Create. Repo-mu publik; untuk hal pribadi, pilih simpan di HP ini saja.", "GitHub opens with everything filled in, just press Create. Your repo is public; for private things, save on this phone only."), 14, Gaya.TINTA2), g.lp(-1, -2, 10)); bukaForm(terbuka);
    }
    private TextView label(String t) { return g.judul(t, 14); }
    private TextView isian(View.OnClickListener k) { TextView v = g.teks("", 17, Gaya.TINTA); v.setGravity(Gravity.CENTER_VERTICAL); v.setMinHeight(g.dp(50)); v.setPadding(g.dp(14), g.dp(8), g.dp(14), g.dp(8)); v.setBackground(g.tekan(g.kotak(Gaya.LATAR, 14, 0xffb9d2f5), 14, 0x331f62d8)); v.setClickable(true); v.setFocusable(true); v.setOnClickListener(k); return v; }
    private Locale bahasa() { return s.inggris() ? Locale.ENGLISH : new Locale("id", "ID"); }
    private void tulisWaktu() { if (tTanggal == null || tJam == null) return; Date d = kapan.getTime(); tTanggal.setText(new SimpleDateFormat("EEE, d MMM yyyy", bahasa()).format(d)); tJam.setText(new SimpleDateFormat(s.inggris() ? "HH:mm" : "HH.mm", Locale.ROOT).format(d)); }
    private void nyalakanUlang() { for (int i = 0; i < 4; i++) if (pilUlang[i] != null) pilUlang[i].setActivated(i == ulang); }
    private void bukaForm(boolean v) { terbuka = v; formulir.setVisibility(v ? View.VISIBLE : View.GONE); bukaFormulir.setText(v ? t("Tutup isian", "Close form") : t("Tambah pengingat", "Add a reminder")); }

    // ------------------------------------------------------------------ tanya jawab dengan Gemini
    private boolean gantiKunci; private String kunciKetik = "";
    private void tanya(LinearLayout l) {
        kTanya = kartu(l, t("Tanya Rona", "Ask Rona")); kTanya.addView(g.teks(t("Ketuk Rona dua kali, lalu ngomong atau ketik. Google Gemini yang menjawab, tulisannya muncul di balon Rona dan dibacakan. Bisa juga membuat pengingat, misalnya: ingatkan aku besok jam 9 ada seminar.", "Double-tap Rona, then talk or type. Google Gemini answers, in her speech bubble and out loud. It can set reminders too, for example: remind me about the seminar tomorrow at 9."), 15, Gaya.TINTA2), g.lp(-1, -2, 6)); isiTanya = g.tegak(); kTanya.addView(isiTanya, g.lp(-1, -2, 0)); isiTanya();
    }
    private void isiTanya() {
        isiTanya.removeAllViews(); final boolean ada = Kunci.ada(s); if (!ada || gantiKunci) {
            isiTanya.addView(g.judul(t("Pasang kunci Gemini-mu", "Add your Gemini key"), 16), g.lp(-1, -2, 14)); isiTanya.addView(g.teks(t("Gratis, sekali saja. Tekan Buat kunci, masuk dengan akun Google-mu, tekan Create API key, salin, lalu tempel di sini.", "Free, and only once. Press Create key, sign in with your Google account, press Create API key, copy it, then paste it here."), 15, Gaya.TINTA2), g.lp(-1, -2, 4)); isiTanya.addView(g.tombol(t("Buat kunci", "Create key"), !ada, v -> buka(Uri.parse(Gemini.BUAT_KUNCI), null)), g.lp(-1, -2, 12));
            final EditText e = rahasia(kunciKetik, t("Tempel kuncinya di sini", "Paste the key here"), v -> kunciKetik = v); isiTanya.addView(e, g.lp(-1, -2, 10));
            final TextView kabar = g.teks("", 14, 0xff9a3412); kabar.setVisibility(View.GONE); LinearLayout r = g.datar(); r.addView(g.tombol(t("Tempel", "Paste"), false, v -> { if (!tempel(e)) { kabar.setText(t("Belum ada yang disalin.", "Nothing copied yet.")); kabar.setVisibility(View.VISIBLE); } }), Gaya.bagi(1));
            TextView p = g.tombol(t("Simpan", "Save"), ada, null); p.setOnClickListener(v -> { final String k = kunciKetik.replaceAll("\\s", ""); if (k.length() < 20) { kabar.setText(t("Kuncinya belum lengkap.", "That key looks incomplete.")); kabar.setVisibility(View.VISIBLE); return; } kabar.setText(t("Mencoba kuncinya...", "Trying the key...")); kabar.setVisibility(View.VISIBLE); p.setEnabled(false); Gemini.coba(k, (kode, rinci) -> { if (isDestroyed()) return; p.setEnabled(true); if (kode == Gemini.KUNCI) { kabar.setText(t("Kunci ini ditolak Google. Salin ulang dari halaman tadi, pastikan utuh.", "Google rejected this key. Copy it again and make sure it is complete.")); return; } Kunci.simpan(s, k); kunciKetik = ""; gantiKunci = false; isiTanya(); Toast.makeText(this, kode == Gemini.BAIK ? t("Kuncinya cocok. Ketuk Rona dua kali untuk bertanya.", "The key works. Double-tap Rona to ask.") : t("Disimpan, tapi belum bisa dicoba. Cek internetmu.", "Saved, but could not be tested. Check your internet."), Toast.LENGTH_LONG).show(); }); }); LinearLayout.LayoutParams q = Gaya.bagi(1); q.leftMargin = g.dp(10); r.addView(p, q); isiTanya.addView(r, g.lp(-1, -2, 10)); isiTanya.addView(kabar, g.lp(-1, -2, 8)); if (ada) isiTanya.addView(g.tombol(t("Batal", "Cancel"), false, v -> { gantiKunci = false; kunciKetik = ""; isiTanya(); }), g.lp(-1, -2, 8));
        } else {
            String k = Kunci.baca(s); LinearLayout r = g.datar(); r.addView(g.teks(t("Kunci terpasang, berakhiran ", "Key saved, ending in ") + k.substring(Math.max(k.length() - 4, 0)), 15, Gaya.TINTA), Gaya.bagi(1)); r.addView(kecil(t("Ganti", "Change"), v -> { gantiKunci = true; isiTanya(); })); r.addView(kecil(t("Hapus", "Remove"), v -> { Kunci.simpan(s, ""); Gemini.lupakan(); isiTanya(); })); isiTanya.addView(r, g.lp(-1, -2, 8));
        }
        isiTanya.addView(label(t("Suara", "Voice")), g.lp(-2, -2, 14)); pilihan(isiTanya, new String[][]{{"gemini", t("Gemini", "Gemini")}, {"hp", t("Suara HP", "Phone voice")}, {"diam", t("Tanpa suara", "Text only")}}, 3, s.isi("suara", "gemini"), v -> { s.tulis("suara", v); isiTanya(); });
        if (s.isi("suara", "gemini").equals("gemini")) { isiTanya.addView(label(t("Warna suara", "Voice character")), g.lp(-2, -2, 14)); String[][] n = new String[Gemini.PENYUARA.length][]; for (int i = 0; i < n.length; i++) n[i] = new String[]{Gemini.PENYUARA[i][0], s.inggris() ? Gemini.PENYUARA[i][2] : Gemini.PENYUARA[i][1]}; pilihan(isiTanya, n, 3, s.isi("penyuara", "Leda"), v -> { s.tulis("penyuara", v); isiTanya(); }); isiTanya.addView(g.teks(t("Jatah suara Gemini gratis terbatas tiap hari. Kalau habis, Rona memakai suara HP.", "Free Gemini voice is limited each day. After that Rona uses the phone voice."), 14, Gaya.TINTA2), g.lp(-1, -2, 8)); }
        if (!s.isi("suara", "gemini").equals("diam")) isiTanya.addView(g.tombol(t("Dengarkan contohnya", "Hear a sample"), false, v -> { if (Layanan.ini == null || !Layanan.ini.kelihatan()) Toast.makeText(this, t("Tampilkan Rona dulu", "Show Rona first"), Toast.LENGTH_SHORT).show(); else Layanan.ini.contohSuara(); }), g.lp(-1, -2, 12));
        garis(isiTanya); saklar(isiTanya, t("Ketuk dua kali untuk bertanya", "Double-tap to ask"), null, s.pilih("ketukTanya"), v -> s.pilih("ketukTanya", v)); saklar(isiTanya, t("Bacakan balon biasa juga", "Read ordinary bubbles too"), t("Pakai suara HP, jadi tidak memakai jatah Gemini.", "Uses the phone voice, so no Gemini quota."), s.pilih("bacaBalon"), v -> s.pilih("bacaBalon", v));
        isiTanya.addView(g.teks(t("Yang dikirim ke Google: pertanyaanmu, jam sekarang, dan daftar pengingatmu. Di paket gratis, Google boleh memakainya untuk memperbaiki produknya dan bisa dibaca petugasnya, jadi jangan tanyakan hal rahasia. Kuncinya disimpan di HP ini saja.", "Sent to Google: your question, the current time, and your reminder list. On the free plan Google may use it to improve its products and reviewers may read it, so do not ask about anything confidential. The key stays on this phone."), 14, Gaya.TINTA2), g.lp(-1, -2, 8));
    }
    private TextView kecil(String n, View.OnClickListener k) { TextView b = g.judul(n, 15); b.setTextColor(Gaya.BIRU_TUA); b.setPadding(g.dp(12), g.dp(13), g.dp(12), g.dp(13)); b.setBackground(g.tekan(g.kotak(0x00ffffff, 14), 14, 0x331f62d8)); b.setOnClickListener(k); return b; }
    private interface Pilih { void isi(String v); }
    private void pilihan(LinearLayout l, String[][] n, int kolom, String kini, final Pilih y) { LinearLayout baris = null; for (int i = 0; i < n.length; i++) { if (i % kolom == 0) { baris = g.datar(); l.addView(baris, g.lp(-1, -2, i == 0 ? 4 : 8)); } final String k = n[i][0]; TextView v = g.judul(n[i][1], 15); v.setGravity(Gravity.CENTER); v.setMinHeight(g.dp(44)); v.setPadding(g.dp(6), g.dp(4), g.dp(6), g.dp(4)); v.setBackground(g.dua(Gaya.MUDA, Gaya.BIRU, 14)); v.setTextColor(Gaya.duaWarna(Gaya.TINTA, Gaya.PUTIH)); v.setActivated(k.equals(kini)); v.setClickable(true); v.setOnClickListener(q -> y.isi(k)); LinearLayout.LayoutParams o = Gaya.bagi(1); if (i % kolom > 0) o.leftMargin = g.dp(8); baris.addView(v, o); } }

    private void tampilan(LinearLayout l) {
        LinearLayout k = kartu(l, t("Tampilan", "Look")); LinearLayout r = g.datar(); r.addView(g.teks(t("Ukuran", "Size"), 16, Gaya.TINTA), Gaya.bagi(1)); nUkuran = g.judul("", 15); r.addView(nUkuran); k.addView(r, g.lp(-1, -2, 10)); bUkuran = geser(1000, v -> { int dp = keDp(v); nUkuran.setText(persen(dp)); s.tinggi(dp); if (Layanan.ini != null) Layanan.ini.ukuran(dp); }); bUkuran.setContentDescription(t("Ukuran Rona", "Rona size")); k.addView(bUkuran, g.lp(-1, -2, 2));
        LinearLayout q = g.datar(); q.addView(g.teks(t("Tinggi lantai", "Floor height"), 16, Gaya.TINTA), Gaya.bagi(1)); final int tinggiLayar = getResources().getConfiguration().screenHeightDp; TextView n = g.judul(Math.round(s.angkat() * 100f / tinggiLayar) + "%", 15); q.addView(n); k.addView(q, g.lp(-1, -2, 10)); int maks = (int) (getResources().getConfiguration().screenHeightDp * 0.5f); SeekBar a = geser(maks, v -> { n.setText(Math.round(v * 100f / tinggiLayar) + "%"); s.angkat(v); if (Layanan.ini != null) Layanan.ini.lantai(); }); a.setProgress(Math.min(s.angkat(), maks)); a.setContentDescription(t("Tinggi lantai", "Floor height")); k.addView(a, g.lp(-1, -2, 2)); k.addView(g.teks(t("Naikkan kalau Rona menutupi tombol di bawah layar.", "Raise it if Rona covers buttons at the bottom of the screen."), 14, Gaya.TINTA2));
        garis(k); saklar(k, "Husky", null, !s.ada(Setelan.TANPA_HUSKY), v -> bit(Setelan.TANPA_HUSKY, !v, 14)); saklar(k, t("Boneka mini", "Mini puppet"), null, !s.ada(Setelan.TANPA_BONEKA), v -> bit(Setelan.TANPA_BONEKA, !v, 6)); saklar(k, t("Balon ucapan", "Speech bubbles"), null, !s.ada(Setelan.TANPA_BALON), v -> bit(Setelan.TANPA_BALON, !v, 8));
    }
    private void perilaku(LinearLayout l) {
        LinearLayout k = kartu(l, t("Kebiasaan Rona", "How Rona behaves"));
        saklar(k, t("Mengalah waktu kamu mengetik", "Step back while you type"), t("Rona jadi agak bening dan sentuhanmu tembus ke aplikasi di bawahnya.", "Rona turns slightly see-through and your taps go to the app below."), s.pilih("tembusOtomatis"), v -> s.pilih("tembusOtomatis", v));
        saklar(k, t("Sembunyi waktu layar penuh", "Hide in full screen"), t("Untuk video dan gim.", "For videos and games."), s.pilih("layarPenuh"), v -> { s.pilih("layarPenuh", v); if (Layanan.ini != null) Layanan.ini.segarkan(); });
        saklar(k, t("Muncul lagi setelah HP dinyalakan", "Come back after a restart"), null, s.pilih("otomatis"), v -> s.pilih("otomatis", v));
        saklar(k, t("Keluar kalau ada pengingat", "Come out for reminders"), t("Walaupun sedang disembunyikan.", "Even while hidden."), s.pilih("keluar"), v -> s.pilih("keluar", v));
        saklar(k, t("Bunyi pengingat", "Reminder sound"), null, !s.ada(Setelan.TANPA_BUNYI), v -> bit(Setelan.TANPA_BUNYI, !v, 19)); saklar(k, t("Tetap bunyi walau dibisukan", "Ring even when muted"), t("Seperti alarm.", "Like an alarm."), s.pilih("tetapBunyi"), v -> s.pilih("tetapBunyi", v));
        saklar(k, t("Hemat baterai", "Battery saver"), t("Gerakannya 30 gambar per detik.", "Moves at 30 frames per second."), s.ada(Setelan.HEMAT), v -> { s.ubah(Setelan.HEMAT, v); if (Layanan.ini != null) Layanan.ini.suruh(v ? 31 : 30); });
    }
    private void lain(LinearLayout l) {
        kBaterai = kartu(l, t("Supaya tidak dimatikan HP", "Keep Rona running")); kBaterai.addView(g.teks(t("Beberapa HP menutup aplikasi yang lama berjalan. Izinkan Rona jalan terus supaya pengingat selalu tepat waktu.", "Some phones close apps that run for a long time. Let Rona keep running so reminders stay on time."), 15, Gaya.TINTA2), g.lp(-1, -2, 6)); kBaterai.addView(g.tombol(t("Izinkan jalan terus", "Allow"), false, v -> baterai()), g.lp(-2, -2, 12));
        LinearLayout k = kartu(l, t("Bahasa", "Language")), r = g.datar(); String[] n = {"Indonesia", "English"}; for (int i = 0; i < 2; i++) { final boolean en = i == 1; TextView v = g.judul(n[i], 16); v.setGravity(Gravity.CENTER); v.setMinHeight(g.dp(46)); v.setBackground(g.dua(Gaya.MUDA, Gaya.BIRU, 15)); v.setTextColor(Gaya.duaWarna(Gaya.TINTA, Gaya.PUTIH)); v.setActivated(en == s.inggris()); v.setClickable(true); v.setOnClickListener(q -> ganti(en)); LinearLayout.LayoutParams p = Gaya.bagi(1); if (i == 1) p.leftMargin = g.dp(8); r.addView(v, p); } k.addView(r, g.lp(-1, -2, 12));
        LinearLayout m = kartu(l, t("Bantuan", "Help")); m.addView(g.teks(t("Tarik badan Rona untuk mengangkatnya, lepas sambil mengayun untuk melempar. Usap kepalanya, cubit dua jari untuk mengubah ukuran, tekan lama untuk membuka menu, dan ketuk dua kali untuk bertanya.", "Drag Rona to pick her up and swing to throw. Stroke her head, pinch to resize, press and hold for the menu, and double-tap to ask."), 15, Gaya.TINTA2), g.lp(-1, -2, 6));
        m.addView(g.tombol(t("Info teknis", "Technical info"), false, v -> info()), g.lp(-2, -2, 12)); tInfo = g.teks("", 13, Gaya.TINTA2); tInfo.setTextIsSelectable(true); tInfo.setVisibility(View.GONE); m.addView(tInfo, g.lp(-1, -2, 10));
    }

    // ------------------------------------------------------------------ bagian kecil
    private interface Angka { void isi(int v); } private interface Ya { void isi(boolean v); }
    private SeekBar geser(int maks, Angka a) { SeekBar b = new SeekBar(this); b.setMax(maks); b.setMinimumHeight(g.dp(44)); b.setPadding(g.dp(16), g.dp(12), g.dp(16), g.dp(12)); b.setProgressTintList(ColorStateList.valueOf(Gaya.BIRU)); b.setThumbTintList(ColorStateList.valueOf(Gaya.BIRU)); b.setProgressBackgroundTintList(ColorStateList.valueOf(0xff9dbbe6)); b.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() { @Override public void onProgressChanged(SeekBar q, int v, boolean u) { if (u) a.isi(v); } @Override public void onStartTrackingTouch(SeekBar q) { menggeser = true; } @Override public void onStopTrackingTouch(SeekBar q) { menggeser = false; } }); return b; }
    private void garis(LinearLayout k) { View v = new View(this); v.setBackgroundColor(Gaya.GARIS); k.addView(v, g.lp(-1, g.dp(1), 14)); }
    @SuppressLint("UseSwitchCompatOrMaterialCode") private void saklar(LinearLayout k, String n, String ket, boolean v, Ya y) {
        LinearLayout r = g.datar(), t = g.tegak(); t.addView(g.teks(n, 16, Gaya.TINTA)); if (ket != null) t.addView(g.teks(ket, 14, Gaya.TINTA2)); r.setMinimumHeight(g.dp(52)); r.setPadding(0, g.dp(6), 0, g.dp(6)); r.addView(t, Gaya.bagi(1)); Switch w = new Switch(this); w.setChecked(v); w.setContentDescription(n); w.setThumbTintList(new ColorStateList(new int[][]{{android.R.attr.state_checked}, {}}, new int[]{Gaya.BIRU, 0xfff4f6fa})); w.setTrackTintList(new ColorStateList(new int[][]{{android.R.attr.state_checked}, {}}, new int[]{0xff8db8f5, 0xff8a97ad})); w.setOnCheckedChangeListener((q, a) -> y.isi(a)); LinearLayout.LayoutParams p = Gaya.lp(-2, -2); p.leftMargin = g.dp(12); r.addView(w, p); r.setOnClickListener(q -> w.toggle()); k.addView(r, g.lp(-1, -2, k.getChildCount() == 1 ? 6 : 0)); }
    /** perintah membalik keadaan, jadi hanya dikirim kalau keadaannya memang berbeda */
    private void bit(int b, boolean v, int perintah) { boolean beda = s.ada(b) != v; s.ubah(b, v); if (beda && Layanan.ini != null) Layanan.ini.suruh(perintah); }
    private int maksUkuran() { return (int) (getResources().getConfiguration().screenHeightDp * 0.92f); }
    private int keDp(int v) { return (int) Math.round(16 * Math.pow(maksUkuran() / 16.0, v / 1000.0)); }
    private int dariDp(int dp) { return (int) Math.round(1000 * Math.log(Math.max(dp, 16) / 16.0) / Math.log(maksUkuran() / 16.0)); }

    // ------------------------------------------------------------------ keadaan terbaru
    @Override public void berubah() {
        if (status == null) return; boolean izin = Layanan.izin(this), a = s.aktif() && Layanan.ini != null && izin; String gagal = Layanan.ini != null ? Layanan.ini.sebabGagal : null; if (gagal == null && s.aktif() && !s.isi("galat", "").isEmpty() && Layanan.ini == null && izin) gagal = s.isi("galat", "");
        kIzin.setVisibility(izin ? View.GONE : View.VISIBLE); tombolUtama.setText(!izin ? t("Buka pengaturan izin", "Open permission settings") : a ? t("Sembunyikan Rona", "Hide Rona") : t("Tampilkan Rona", "Show Rona"));
        status.setText(gagal != null ? t("Rona gagal dimulai. Buka Info teknis di bawah, lalu salin isinya supaya bisa dicek.", "Rona could not start. Open Technical info below and copy it so it can be checked.") : !izin ? t("Teman kecil yang jalan-jalan di layarmu.", "A little friend who wanders around your screen.") : a ? t("Lagi jalan-jalan di layarmu. Tekan lama badannya untuk menu.", "Wandering around your screen. Press and hold her for the menu.") : t("Sedang sembunyi. Panggil kapan saja.", "Hiding right now. Call her any time."));
        if (!menggeser) { int u = s.tinggi() > 0 ? s.tinggi() : bawaan(); bUkuran.setProgress(dariDp(u)); nUkuran.setText(persen(u)); }
        kNotif.setVisibility(bolehNotif() ? View.GONE : View.VISIBLE); kBaterai.setVisibility(getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()) ? View.GONE : View.VISIBLE); daftar();
    }
    private String persen(int dp) { return Math.round(dp * 100f / bawaan()) + "%"; }
    private int bawaan() { Configuration c = getResources().getConfiguration(); int d = c.smallestScreenWidthDp >= 600 ? 170 : 124; return c.screenHeightDp < 420 ? Math.min(d, 112) : d; }

    private void daftar() {
        List<Pengingat.Isi> l = Pengingat.daftar; kDaftar.removeAllViews(); long w = s.waktu("kabarWaktu"); int n = 0;
        for (Pengingat.Isi x : l) { if (x.lewat || n >= 8) continue; n++; LinearLayout r = g.datar(), q = g.tegak(); TextView j = g.judul(x.judul, 17); q.addView(j); String u = x.ulang.equals("hari") ? t(", tiap hari", ", daily") : x.ulang.equals("minggu") ? t(", tiap minggu", ", weekly") : x.ulang.equals("bulan") ? t(", tiap bulan", ", monthly") : ""; q.addView(g.teks((x.sudah ? t("Sudah. ", "Done. ") : "") + x.waktu + u + (!x.diHp() ? "" : x.tertunda ? t(", belum terkirim ke GitHub", ", not on GitHub yet") : t(", hanya di HP ini", ", on this phone only")), 15, Gaya.TINTA2)); r.addView(q, Gaya.bagi(1)); if (x.diHp() && Kunci.github(s)) { TextView w1 = kecil(t("Kirim", "Send"), null); w1.setContentDescription(t("Kirim ke GitHub: ", "Send to GitHub: ") + x.judul); w1.setOnClickListener(v -> { w1.setEnabled(false); Pengingat.kirim(this, x.id, ok -> { if (isDestroyed()) return; w1.setEnabled(true); Toast.makeText(this, ok ? t("Tersimpan di GitHub.", "Saved to GitHub.") : t("Belum bisa dikirim. Cek internetmu.", "Could not send it. Check your internet."), Toast.LENGTH_SHORT).show(); }); }); r.addView(w1); }
            TextView b = kecil(t("Selesai", "Done"), null); b.setContentDescription(t("Selesai: ", "Done: ") + x.judul); b.setOnClickListener(v -> { b.setEnabled(false); if (x.diHp() || Kunci.github(s)) Pengingat.tutup(this, x.id, ok -> { if (isDestroyed()) return; b.setEnabled(true); if (!ok) Toast.makeText(this, t("Belum bisa ditutup. Cek internetmu.", "Could not close it. Check your internet."), Toast.LENGTH_SHORT).show(); }); else { b.setEnabled(true); Pengingat.rajin = System.currentTimeMillis() + 600000; buka(Uri.parse(x.url), null); } }); r.addView(b); r.setPadding(0, g.dp(8), 0, g.dp(8)); if (kDaftar.getChildCount() > 0) { View v = new View(this); v.setBackgroundColor(Gaya.GARIS); kDaftar.addView(v, Gaya.lp(-1, g.dp(1))); } kDaftar.addView(r); }
        String jam = w > 0 ? new SimpleDateFormat(s.inggris() ? "HH:mm" : "HH.mm", Locale.ROOT).format(new Date(w)) : ""; statusBaca.setText(Pengingat.sedang ? t("Membaca GitHub...", "Reading GitHub...") : Pengingat.galat == 2 ? t("GitHub sedang membatasi permintaan. Dicoba lagi nanti.", "GitHub is limiting requests. Trying again later.") : Pengingat.galat == 3 ? t("Repo pengingatnya belum bisa dibaca.", "The reminder repo cannot be read.") : Pengingat.galat == 1 ? t("Belum tersambung ke GitHub. Dicoba lagi otomatis.", "Not connected to GitHub. Trying again automatically.") : !Pengingat.terbaca ? t("Belum pernah dibaca.", "Not read yet.") : n == 0 ? t("Belum ada pengingat. Isi yang pertama, nanti Rona yang mengingatkan.", "No reminders yet. Add the first one and Rona will remind you.") : t("Dibaca dari GitHub pukul " + jam + ". Tekan Selesai kalau sudah beres.", "Read from GitHub at " + jam + ". Press Done when finished."));
    }

    // ------------------------------------------------------------------ tindakan
    private void tampilkan(boolean v) { s.tulis("galat", ""); s.aktif(v); Layanan.perintah(this, v ? Layanan.TAMPIL : Layanan.SEMBUNYI); if (v && !bolehNotif() && !s.pilih("sudahTanya")) { s.pilih("sudahTanya", true); mintaNotif(); } berubah(); }
    private void mintaIzin() { menunggu = true; try { startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))); } catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION)); } }
    private boolean bolehNotif() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
    private void mintaNotif() { if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && s.waktu("tanyaNotif") < 2) { s.waktu("tanyaNotif", s.waktu("tanyaNotif") + 1); requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1); } else try { startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); } catch (ActivityNotFoundException e) { rincian(); } }
    @Override public void onRequestPermissionsResult(int k, String[] p, int[] h) { super.onRequestPermissionsResult(k, p, h); berubah(); if (Layanan.ini != null) Layanan.perintah(this, s.aktif() ? Layanan.TAMPIL : Layanan.SEMBUNYI); }
    @SuppressLint("BatteryLife") private void baterai() { try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); } catch (ActivityNotFoundException e) { rincian(); } }
    private void rincian() { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
    private void ganti(boolean en) { if (en == s.inggris()) return; s.ubah(Setelan.INGGRIS, en); if (Layanan.ini != null) Layanan.ini.bahasa(en); Pengingat.siapkanKanal(this); Pengingat.hitung(this, false); int y = gulir.getScrollY(); susun(); gulir.post(() -> gulir.scrollTo(0, y)); }

    private static final String GITHUB = "com.github.android";
    private boolean ada(String paket) { try { getPackageManager().getPackageInfo(paket, 0); return true; } catch (PackageManager.NameNotFoundException e) { return false; } }
    private String peramban() { android.content.pm.ResolveInfo r = getPackageManager().resolveActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com")).addCategory(Intent.CATEGORY_BROWSABLE), PackageManager.MATCH_DEFAULT_ONLY); return r == null || r.activityInfo == null || "android".equals(r.activityInfo.packageName) ? null : r.activityInfo.packageName; }
    private void buka(Uri u, String paket) { Intent i = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE); if (paket != null) i.setPackage(paket); try { startActivity(i); } catch (ActivityNotFoundException e) { try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException x) { Toast.makeText(this, t("Tidak ada peramban di HP ini", "No browser on this phone"), Toast.LENGTH_LONG).show(); } } }
    private void simpan(EditText e, String paket) {
        String j = judul.trim(); if (j.isEmpty()) { e.requestFocus(); InputMethodManager m = getSystemService(InputMethodManager.class); m.showSoftInput(e, 0); Toast.makeText(this, t("Tulis dulu kegiatannya", "Write what it is first"), Toast.LENGTH_SHORT).show(); return; }
        Date d = kapan.getTime(); Pengingat.rajin = System.currentTimeMillis() + 600000; String u = ULANGI[ulang]; buka(Pengingat.alamat(j, new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(d), new SimpleDateFormat("HH.mm", Locale.ROOT).format(d), u), paket != null ? paket : peramban());
    }
    private void coba() { if (Layanan.ini == null || !s.aktif()) { Toast.makeText(this, t("Tampilkan Rona dulu", "Show Rona first"), Toast.LENGTH_SHORT).show(); return; } Date d = kapan.getTime(); Layanan.ini.coba(judul.trim().isEmpty() ? t("Contoh kegiatan", "Sample plan") : judul.trim(), new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(d), new SimpleDateFormat("HH.mm", Locale.ROOT).format(d)); }

    private void info() {
        if (tInfo.getVisibility() == View.VISIBLE) { tInfo.setVisibility(View.GONE); return; } String v; try { v = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { v = "?"; }
        final String a = "Rona " + v + "\n" + Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE + " (" + Build.VERSION.SDK_INT + ")\n" + Build.SUPPORTED_ABIS[0] + ", " + getResources().getDisplayMetrics().widthPixels + " x " + getResources().getDisplayMetrics().heightPixels + ", " + getResources().getDisplayMetrics().densityDpi + " dpi\n" + Riwayat.akhir(this) + (s.isi("galat", "").isEmpty() ? "" : t("Galat terakhir: ", "Last error: ") + s.isi("galat", "") + "\n"); tInfo.setText(a); tInfo.setVisibility(View.VISIBLE); if (Layanan.ini != null) Layanan.ini.info(q -> tInfo.setText(a + q));
    }
}
