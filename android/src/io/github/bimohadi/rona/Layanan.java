package io.github.bimohadi.rona;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowMetrics;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Rona yang melayang di atas aplikasi lain. */
public final class Layanan extends Service implements Panggung.Pendengar, Jendela.Induk, DisplayManager.DisplayListener {
    static final String TAMPIL = "tampil", SEMBUNYI = "sembunyi", TUTUP = "tutup", MENU = "menu", INGAT = "ingat", BUKA = "buka", TANYA = "tanya", MUSIK_BERHENTI = "musik-berhenti", MUSIK_JEDA = "musik-jeda", HANTU = "hantu";
    static final String KANAL = "rona", KANAL_INGAT = "pengingat", KANAL_KERAS = "pengingat-keras", KANAL_MUSIK = "musik";
    /** yang sedang berjalan, atau null. Hanya dipakai di benang utama */
    static Layanan ini;

    interface Perubahan { void berubah(); }
    static final List<Perubahan> pendengar = new ArrayList<>();
    static void kabarkan() { for (Perubahan p : new ArrayList<>(pendengar)) p.berubah(); }

    private final Handler h = new Handler(Looper.getMainLooper());
    private Setelan s;
    private WindowManager wm, ukur; /* ukur hanya untuk menanyakan ukuran layar */
    private Display layar;
    private Context kj;
    private Panggung p;
    private Menu menu;
    private final Jendela[] j = new Jendela[8];
    private View pengintip;
    private boolean siap, layarMati, terkunci, layarPenuh, tampil, pulang, berakhir;
    private int kibor;
    String sebabGagal;
    private String letakKini = "";
    private Penerang terang;

    /** Android 8.0 kadang telat mengaku izinnya sudah menyala, jadi di sana dicoba langsung dengan jendela kosong */
    static boolean izin(Context c) {
        if (Settings.canDrawOverlays(c)) return true; if (Build.VERSION.SDK_INT > 27) return false; WindowManager w = (WindowManager) c.getSystemService(WINDOW_SERVICE); View v = new View(c); try { w.addView(v, new WindowManager.LayoutParams(1, 1, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, android.graphics.PixelFormat.TRANSPARENT)); w.removeViewImmediate(v); return true; } catch (RuntimeException e) { return false; }
    }
    static void perintah(Context c, String apa) {
        Intent i = new Intent(c, Layanan.class).setAction(apa);
        try { c.startForegroundService(i); } catch (RuntimeException e) { android.util.Log.w("Rona", "layanan belum bisa dimulai", e); }
    }

    // ------------------------------------------------------------------ hidup
    @Override public void onCreate() {
        super.onCreate(); ini = this; s = new Setelan(this); Pengingat.siapkanKanal(this); depan();
        layar = getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
        Context d = createDisplayContext(layar); kj = Build.VERSION.SDK_INT >= 30 ? d.createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null) : d;
        kj.setTheme(R.style.Tema); ukur = (WindowManager) kj.getSystemService(WINDOW_SERVICE);
        wm = (WindowManager) d.getSystemService(WINDOW_SERVICE); // Android 12 salah menyusun jendela yang dipasang lewat konteks jendela: menunya berada di bawah Rona
        getSystemService(DisplayManager.class).registerDisplayListener(this, h);
        terang = new Penerang(); IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_USER_PRESENT); f.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED); for (String a : new String[]{Intent.ACTION_POWER_CONNECTED, Intent.ACTION_POWER_DISCONNECTED, Intent.ACTION_BATTERY_LOW, Intent.ACTION_BATTERY_OKAY}) f.addAction(a); f.addAction(Intent.ACTION_TIMEZONE_CHANGED); f.addAction(Intent.ACTION_TIME_CHANGED); registerReceiver(terang, f);
        Inti.siapkan(getAssets()); zona(); layarMati = !getSystemService(PowerManager.class).isInteractive(); terkunci = getSystemService(KeyguardManager.class).isKeyguardLocked(); if (terkunci) h.postDelayed(cekLagi, 700);
        if (!izin(this)) { sebabGagal = null; h.post(this::stopSelf); return; }
        if (s.pilih("hantu")) { tembus = true; alfa = kadar(); } siapkanJendela(); p = new Panggung(this); if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) uji(); s.batas(s.batas()); bacaBaterai(); p.mulai(this::atur); intip(); h.postDelayed(rutin, 60000); pantauLagu();
    }

    @Override public int onStartCommand(Intent i, int f, int id) {
        depan(); if (berakhir) { berakhir = false; h.removeCallbacks(tamat); } String a = i == null || i.getAction() == null ? TAMPIL : i.getAction();
        if (!izin(this)) { stopSelf(); return START_NOT_STICKY; }
        if (a.equals(MUSIK_BERHENTI) || a.equals(MUSIK_JEDA)) { if (musik != null) { if (a.equals(MUSIK_JEDA)) musik.tahan(Musik.JEDA, !musik.dijeda()); else musik.berhenti(); } if (!s.aktif() && !pulang) tutupSemua(); return START_STICKY; }
        if (a.equals(HANTU)) { s.pilih("hantu", !s.pilih("hantu")); segarkanHantu(); if (!s.aktif() && !pulang) tutupSemua(); return START_STICKY; }
        switch (a) {
            case SEMBUNYI: s.aktif(false); pulang = false; if (musik != null) musik.berhenti(); break;
            case TUTUP: s.aktif(false); pulang = false; if (musik != null) musik.berhenti(); tutupSemua(); return START_NOT_STICKY;
            case MENU: s.aktif(true); h.postDelayed(this::bukaMenu, tampil ? 0 : 900); break;
            case TANYA: s.aktif(true); h.post(() -> tanyaBegituTampil(0)); break;
            case INGAT: if (!s.aktif() && s.pilih("keluar")) pulang = true; break;
            default: if (i != null || s.aktif()) s.aktif(true); else { stopSelf(); return START_NOT_STICKY; } pulang = false;
        }
        segarkan(); if (!s.aktif() && !pulang) tutupSemua(); Ubin.perbarui(this); kabarkan(); return START_STICKY;
    }

    // jendela Rona dipasang lebih dulu, tersembunyi. Jendela yang dipasang belakangan berada di atasnya, jadi menunya tidak pernah tertutup Rona
    private void siapkanJendela() { for (int i = 0; i < 6; i++) if (j[i] == null) { j[i] = new Jendela(kj, wm, i, this); j[i].pasang(); } }

    // alat uji hanya ada di APK percobaan, tidak ikut di APK yang dibagikan
    private void uji() { try { Class.forName("io.github.bimohadi.rona.Uji").getMethod("pasang", Layanan.class, Panggung.class).invoke(null, this, p); } catch (ReflectiveOperationException e) { android.util.Log.i("Rona", "tanpa alat uji"); } }
    /** menunggu sebentar kalau masih ada yang diucapkan atau musiknya sedang mengecil */
    private void tutupSemua() { berakhir = true; segarkan(); h.removeCallbacks(tamat); h.postDelayed(tamat, Ucapan.sedang() ? 9000 : musik != null && !musik.lagu().isEmpty() ? 1500 : 120); } private final Runnable tamat = this::stopSelf;

    @Override public void onDestroy() {
        ini = null; h.removeCallbacksAndMessages(null); if (menu != null) menu.tutup(); if (terang != null) unregisterReceiver(terang); getSystemService(DisplayManager.class).unregisterDisplayListener(this);
        if (p != null) { p.akhiri(); p = null; } for (Jendela q : j) if (q != null) q.buang(); if (pengintip != null) try { wm.removeViewImmediate(pengintip); } catch (RuntimeException e) { /* sudah tidak ada */ }
        if (lonceng != null) { lonceng.release(); lonceng = null; } pembaca.shutdown(); if (musik != null) { musik.tutup(); musik = null; } lepasTanya(); notifMusik(); if (dengarLain != null) { getSystemService(AudioManager.class).unregisterAudioPlaybackCallback(dengarLain); dengarLain = null; } diamkan(); tutupLangsung(); Ucapan.diam(); if (!Ucapan.sedang()) Suara.lepasMesin(); if (Tanya.ini != null) Tanya.ini.finish(); Ubin.perbarui(this); kabarkan(); super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }

    private PendingIntent niat(String a, int k) { return PendingIntent.getForegroundService(this, k, new Intent(this, Layanan.class).setAction(a), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

    private void depan() {
        PendingIntent u = PendingIntent.getActivity(this, 0, new Intent(this, Utama.class), PendingIntent.FLAG_IMMUTABLE); boolean t = s.aktif() || pulang;
        Notification.Builder b = new Notification.Builder(this, KANAL).setSmallIcon(R.drawable.kecil).setColor(0xff2f72e6).setContentTitle(t ? s.t("Rona ada di layarmu", "Rona is on your screen") : s.t("Rona sedang sembunyi", "Rona is hiding")).setContentText(s.pilih("hantu") ? s.t("Mode transparan: semua sentuhan tembus ke aplikasi di belakangnya", "See-through mode: every touch goes to the app behind") : s.t("Tekan lama Rona untuk membuka menunya", "Press and hold Rona to open her menu")).setContentIntent(u).setOngoing(true).setShowWhen(false);
        b.addAction(new Notification.Action.Builder(null, s.t("Menu", "Menu"), niat(MENU, 1)).build()); b.addAction(new Notification.Action.Builder(null, s.pilih("hantu") ? s.t("Bisa disentuh", "Touchable") : s.t("Transparan", "See-through"), niat(HANTU, 3)).build()); b.addAction(new Notification.Action.Builder(null, s.t("Sembunyikan", "Hide"), niat(SEMBUNYI, 2)).build());
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(1, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, b.build()); } catch (RuntimeException e) { android.util.Log.w("Rona", "notifikasi layanan ditolak", e); }
    }

    // ------------------------------------------------------------------ kapan Rona terlihat
    void segarkan() {
        boolean v = !berakhir && siap && sebabGagal == null && izin(this) && !layarMati && !terkunci && (s.aktif() || pulang) && !(layarPenuh && s.pilih("layarPenuh"));
        if (v == tampil || p == null) return; tampil = v;
        if (v) { kibor = 0; letakBerubah(); p.jalan(true); p.muncul(); kirimMusik(); h.removeCallbacks(cekKibor); h.post(cekKibor); } else { if (menu != null) menu.tutup(); if (layarMati || terkunci) p.jalan(false); else { p.sembunyi(); p.jalan(false); } }
        if (v) { h.postDelayed(this::tunjukkanIngat, 1100); h.postDelayed(cekPulang, 2500); } else { diamkan(); tutupLangsung(); if (Tanya.ini != null) Tanya.ini.finish(); } kabarkan();
    }
    boolean kelihatan() { return tampil; }

    // keluar sebentar untuk mengingatkan, lalu sembunyi lagi
    private final Runnable cekPulang = new Runnable() { @Override public void run() { if (!pulang || p == null) return; p.post(() -> { final boolean perlu = Inti.panggil("perlu") > 0; h.post(() -> { if (!pulang) return; if (perlu) h.postDelayed(cekPulang, 1500); else { pulang = false; segarkan(); if (!s.aktif()) tutupSemua(); } }); }); } };

    private final class Penerang extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            String a = String.valueOf(i.getAction());
            switch (a) {
                case Intent.ACTION_SCREEN_OFF: case Intent.ACTION_SCREEN_ON: case Intent.ACTION_USER_PRESENT: cekLayar(); break;
                case PowerManager.ACTION_POWER_SAVE_MODE_CHANGED: bacaBaterai(); break;
                case Intent.ACTION_POWER_CONNECTED: case Intent.ACTION_POWER_DISCONNECTED: case Intent.ACTION_BATTERY_LOW: case Intent.ACTION_BATTERY_OKAY: h.removeCallbacks(baterai); h.postDelayed(baterai, 1200); break;
                default: zona(); Pengingat.hitung(Layanan.this, false);
            }
            if (Intent.ACTION_USER_PRESENT.equals(a) || Intent.ACTION_SCREEN_ON.equals(a)) Pengingat.segarBilaLama(Layanan.this, 15);
        }
    }
    // Layar menyala atau mati, terkunci atau tidak. Selama layarnya menyala tapi masih terkunci, dilihat lagi sebentar-sebentar, jadi Rona pasti muncul lagi begitu kuncinya dibuka
    private final Runnable cekLagi = this::cekLayar;
    private void cekLayar() {
        h.removeCallbacks(cekLagi); layarMati = !getSystemService(PowerManager.class).isInteractive(); terkunci = getSystemService(KeyguardManager.class).isKeyguardLocked(); segarkan(); if (!layarMati && terkunci) h.postDelayed(cekLagi, 700);
    }

    // ------------------------------------------------------------------ batas gerakan dan baterai
    private int persen = 100, suhu; private volatile int batasKini = -1; private boolean dicas = true, sedikit, panas; private final Runnable baterai = this::bacaBaterai;
    private void bacaBaterai() {
        Intent i = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); if (i != null) { int n = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), m = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100); persen = n < 0 || m <= 0 ? 100 : Math.round(n * 100f / m); dicas = i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0; suhu = i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0); } // suhunya sepersepuluh derajat
        sesuaikan(false);
    }
    /** Rona bergerak sebanyak yang dipilih Bimo. Kalau baterainya tinggal sedikit, HP-nya panas, atau mode hemat HP menyala, dia ikut berhemat. Baterai tinggal 10%: tidur saja */
    private void sesuaikan(boolean dipilih) {
        sedikit = !dicas && persen <= (sedikit ? 22 : 20); panas = suhu >= (panas ? 410 : 430); int mau = s.batas(), t = mau, lalu = batasKini; if (sedikit || panas || getSystemService(PowerManager.class).isPowerSaveMode()) t = Math.max(t, 2); if (!dicas && persen <= 10) t = 3;
        if (t == lalu && !dipilih) return; batasKini = t; int kabar = dipilih ? t == mau ? 1 : sedikit ? 20 : 0 : lalu < 0 ? 0 : t == 3 ? 10 : sedikit && lalu < 2 ? 20 : lalu == 3 && dicas ? 2 : 0; if (p != null) p.angka("batas", t, kabar, persen);
    }
    void batas(int v) { s.batas(v); sesuaikan(true); }
    /** pilihan kostum atau tanggal ulang tahunnya berubah. lihat = Bimo baru memilihnya, jadi dipakai sekarang juga */
    void kostum(boolean lihat) { if (p != null) try { p.teks("kostum", new JSONObject().put("cara", Kostum.pilihan(s)).put("ultah", Kostum.ultah(s)).put("lihat", lihat ? 1 : 0).toString()); } catch (JSONException e) { android.util.Log.w("Rona", e); } kabarkan(); }
    void kostumKini(final Jawaban r) { if (p != null) p.lihat(() -> { final String t = Inti.tanya("kostumKini", ""); h.post(() -> r.isi(t == null ? "" : t)); }); }

    static void zona() { long n = System.currentTimeMillis(); Inti.zona(TimeZone.getDefault().getOffset(n)); }

    private final Runnable rutin = new Runnable() { @Override public void run() {
        h.postDelayed(this, 60000); zona(); bacaBaterai(); if (!izin(Layanan.this)) { stopSelf(); return; } cekLayar(); Pengingat.segarBilaLama(Layanan.this, 15);
        // benang gambar macet lama: mulai ulang prosesnya, layanan ini dihidupkan lagi oleh Android. Di awal, HP yang pelan diberi waktu lebih untuk menyiapkan kartu grafisnya
        if (tampil && p != null && siap && System.nanoTime() - p.detak > (p.gambar < 120 ? 120e9 : 25e9)) { android.util.Log.e("Rona", "benang gambar macet"); android.os.Process.killProcess(android.os.Process.myPid()); }
    } };

    // ------------------------------------------------------------------ ukuran layar
    private String atur() {
        try {
            JSONObject o = letak(); boolean tab = Math.min(o.getInt("w"), o.getInt("h")) / o.getDouble("d") >= 600; int bit = s.bit();
            o.put("en", s.inggris()).put("f", bit).put("tinggi", s.tinggi() > 0 ? s.tinggi() : o.getInt("dasar")).put("x", s.letak()).put("papan", tab ? 230 : 185).put("lahir", 1).put("batas", Math.max(batasKini, 0)).put("nama", namanya()).put("kostum", Kostum.pilihan(s)).put("ultah", Kostum.ultah(s));
            o.put("ss", new JSONArray(o.getDouble("d") >= 2.4 ? "[[1.25,1.25,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1]]" : "[[2,1.5,1.25,1,1],[1.5,1.25,1,1,1],[1.25,1,1,1,1],[1,1,1,1,1]]"));
            o.put("ok", new JSONArray(s.isi("ok", "[]"))).put("lihat", new JSONObject(s.isi("lihat", "{}"))); String k = Pengingat.semua(s); if (!k.isEmpty()) o.put("kabar", k); return o.toString();
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    /** ukuran layar dan daerah yang aman, dalam piksel */
    private JSONObject letak() throws JSONException {
        DisplayMetrics m = new DisplayMetrics(); layar.getRealMetrics(m); int w = m.widthPixels, t = m.heightPixels; Rect r = tepi(m); double d = getResources().getConfiguration().densityDpi / 160.0; if (d < 0.5) d = m.density;
        boolean tab = Math.min(w, t) / d >= 600; int dasar = tab ? 170 : 124; if (t / d < 440) dasar = Math.min(dasar, 112); int angkat = Math.max(s.angkat(), 0); angkat = (int) Math.min(angkat, t / d * 0.5);
        return new JSONObject().put("d", d).put("w", w).put("h", t).put("l", r.left).put("t", r.top).put("r", w - r.right).put("b", t - Math.max(r.bottom + kibor, alas)).put("angkat", kibor > 0 || alas > 0 ? 0 : angkat).put("dasar", dasar);
    }

    private Rect tepi(DisplayMetrics m) {
        if (Build.VERSION.SDK_INT >= 30) { WindowMetrics q = ukur.getCurrentWindowMetrics(); android.graphics.Insets i = q.getWindowInsets().getInsetsIgnoringVisibility(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); return new Rect(i.left, i.top, i.right, i.bottom); }
        Point u = new Point(); layar.getSize(u); Rect r = new Rect(0, dimensi("status_bar_height"), 0, 0); int dx = m.widthPixels - u.x, dy = m.heightPixels - u.y;
        if (dx > 0) { if (layar.getRotation() == android.view.Surface.ROTATION_270 && Build.VERSION.SDK_INT >= 25) r.left = dx; else r.right = dx; } if (dy > 0) r.bottom = Math.min(dy, Math.max(dimensi("navigation_bar_height"), 0)); return r;
    }
    private int dimensi(String n) { int id = getResources().getIdentifier(n, "dimen", "android"); return id > 0 ? getResources().getDimensionPixelSize(id) : 0; }

    void letakBerubah() { if (p == null) return; p.layar(layar.getRefreshRate()); try { String o = letak().toString(); if (o.equals(letakKini)) return; letakKini = o; p.teks("atur", o); } catch (JSONException e) { throw new IllegalStateException(e); } }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); boolean m = menu != null && menu.terbuka(); if (menu != null) menu.tutup(); letakBerubah(); if (m) { h.removeCallbacks(menuLagi); h.postDelayed(menuLagi, 320); } }
    /** di tablet, menutup panel notifikasi juga mengubah ukuran layarnya. Menu yang baru dibuka dari notifikasi harus tetap ada sesudahnya */
    private final Runnable menuLagi = this::bukaMenu;
    @Override public void onDisplayAdded(int id) { } @Override public void onDisplayRemoved(int id) { }
    @Override public void onDisplayChanged(int id) { if (id != Display.DEFAULT_DISPLAY) return; letakBerubah(); cekLayar(); }

    // Jendela kosong selebar satu piksel di tepi layar, hanya untuk tahu kapan bilah status hilang (video, gim) dan kapan ukuran bilah berubah
    private void intip() {
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(1, WindowManager.LayoutParams.MATCH_PARENT, 0, 0, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, Jendela.BENDERA & ~WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH & ~WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, android.graphics.PixelFormat.TRANSLUCENT); Jendela.dasar(lp); lp.alpha = 0f; lp.setTitle("Rona intip");
        pengintip = new View(kj) { @Override public WindowInsets onApplyWindowInsets(WindowInsets i) { bilah(i); return i; } };
        if (Build.VERSION.SDK_INT < 30) pengintip.setOnSystemUiVisibilityChangeListener(v -> penuh((v & (View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION)) == (View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION) || (v & View.SYSTEM_UI_FLAG_FULLSCREEN) != 0));
        try { wm.addView(pengintip, lp); } catch (RuntimeException e) { pengintip = null; ditolak(e); }
    }
    private void bilah(WindowInsets i) { if (Build.VERSION.SDK_INT >= 30) { penuh(!i.isVisible(WindowInsets.Type.statusBars())); } h.post(this::letakBerubah); }

    // Tinggi papan ketik, supaya Rona berdiri di atasnya dan tidak menutupi hurufnya. Android 12 ke bawah masih mau memberi tahu; versi yang lebih baru selalu menjawab 0, dan di sana Rona mengalah jadi bening
    private volatile java.lang.reflect.Method tanyaKibor; private boolean kiborDicoba;
    private int bacaKibor() {
        if (!kiborDicoba) { kiborDicoba = true; try { tanyaKibor = android.view.inputmethod.InputMethodManager.class.getMethod("getInputMethodWindowVisibleHeight"); } catch (NoSuchMethodException | RuntimeException e) { tanyaKibor = null; } } if (tanyaKibor == null) return 0;
        try { Object o = tanyaKibor.invoke(getSystemService(android.view.inputmethod.InputMethodManager.class)); return o instanceof Integer ? Math.max((Integer) o, 0) : 0; } catch (ReflectiveOperationException | RuntimeException e) { tanyaKibor = null; return 0; }
    }
    private final java.util.concurrent.ExecutorService pembaca = java.util.concurrent.Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "Kibor"); t.setDaemon(true); return t; }); private boolean dibaca;
    /** ditanyakan di benang lain, jadi kalau sistemnya sedang sibuk, Rona dan sentuhan tidak ikut tertahan */
    private final Runnable cekKibor = new Runnable() { @Override public void run() { h.removeCallbacks(this); if (!tampil || dibaca || ini != Layanan.this) return; dibaca = true; pembaca.execute(() -> { final int k = bacaKibor(); h.post(() -> { dibaca = false; if (!tampil) return; if (k != kibor) { kibor = k; letakBerubah(); } if (tanyaKibor != null) h.postDelayed(cekKibor, p != null && p.tenang ? 1500 : 450); }); }); } };

    private void penuh(boolean v) { if (v == layarPenuh) return; layarPenuh = v; h.removeCallbacks(tunda); h.postDelayed(tunda, v ? 250 : 500); }
    private final Runnable tunda = this::segarkan;

    // ------------------------------------------------------------------ permintaan dari benang gambar
    @Override public void siap() { h.post(() -> { siap = true; sebabGagal = null; if (alfa < 1 && p != null) p.angka("bening", alfa); letakBerubah(); segarkan(); }); }
    @Override public void gagal(String sebab) { h.post(() -> { sebabGagal = sebab == null ? "?" : sebab; s.tulis("galat", sebabGagal); segarkan(); kabarkan(); stopSelf(); }); }
    @Override public void buka(int i, int x, int y, int w, int t) { h.post(() -> { if (p == null || berakhir && !tampil) return; if (j[i] == null) j[i] = new Jendela(kj, wm, i, this); j[i].tembus(tembus, alfa); j[i].buka(x, y, w, t); }); }
    @Override public void tutup(int i) { h.post(() -> { if (j[i] != null) j[i].tutup(); else if (p != null) p.jendelaBebas(i); }); }
    @Override public Panggung panggung() { return p; }
    @Override public void ditolak(RuntimeException e) { android.util.Log.w("Rona", "jendela ditolak", e); if (!izin(this)) stopSelf(); }

    @Override public void kabari(String apa, String isi) { h.post(() -> { switch (apa) {
        case "keadaan": try { JSONObject o = new JSONObject(isi); int f = o.getInt("f"); s.bit(f); s.tinggi(o.getInt("h")); s.letak((float) o.getDouble("x")); JSONObject l = o.optJSONObject("lihat"); if (l != null && l.length() > 0) Pengingat.lihat(this, l); kabarkan(); } catch (JSONException e) { android.util.Log.w("Rona", e); } break;
        case "jawab": Pengingat.sudah(this, isi, false); break;
        case "tanya": if (isi.equals("kirim")) { if (Tanya.ini != null) Tanya.ini.cukup(); } else if (isi.equals("lanjut")) tanya(diketik, true); else diamkan(); break;
        case "ucap": if (s.pilih("bacaBalon") && suara == null && Tanya.ini == null && !Ucapan.sedang()) bacaBiasa(isi); break;
        case "ucapkan": ucapkan(isi); break;
        case "papan": if (menu != null) menu.tutup(); break;
        case "ulang": s.tulis("galat", isi); if (menu != null) menu.tutup(); for (Jendela q : j) if (q != null) q.buang(); for (int i = 0; i < j.length; i++) j[i] = null; siap = tampil = false; siapkanJendela(); h.postDelayed(this::kirimMusik, 1500); break;
        default: } }); }

    private MediaPlayer lonceng;
    @Override public void bunyi(int n) { h.post(() -> { try { if (lonceng != null) lonceng.release(); boolean t = s.pilih("tetapBunyi"); lonceng = MediaPlayer.create(this, R.raw.lonceng, new AudioAttributes.Builder().setUsage(t ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(), 0); if (lonceng != null) { lonceng.setOnCompletionListener(m -> { m.release(); if (lonceng == m) lonceng = null; }); lonceng.start(); } if (n == 0) getar(2); } catch (RuntimeException e) { android.util.Log.w("Rona", e); } }); }
    @Override public void getar(int k) { h.post(() -> { Vibrator v = getSystemService(Vibrator.class); if (v == null || !v.hasVibrator()) return; try { v.vibrate(k == 2 ? VibrationEffect.createWaveform(new long[]{0, 90, 120, 90}, -1) : VibrationEffect.createOneShot(k == 1 ? 26 : 14, k == 1 ? 120 : 70)); } catch (RuntimeException e) { android.util.Log.w("Rona", e); } }); }

    // ------------------------------------------------------------------ mengucapkan pengingat
    private Ucapan.Pendengar mulutnya() { return new Ucapan.Pendengar() {
        @Override public void mulai(Ucapan.Isi i) { if (p != null) try { p.teks("ucapMulai", new JSONObject().put("r", i.tulis).put("h", i.h).toString()); } catch (JSONException e) { android.util.Log.w("Rona", e); } }
        @Override public void mulut(float keras, int siapa) { if (p != null) p.angka("ucapSuara", keras, siapa); }
        @Override public void habis() { if (p != null) p.angka("ucapHabis"); } }; }
    /** loncengnya dulu, lalu Rona menyebut kegiatannya dan huskynya menyahut */
    private void ucapkan(String isi) {
        try { JSONObject o = new JSONObject(isi); final String k = o.getString("k"); final Ucapan.Pendengar l = mulutnya(); if (Ucapan.sedang() && Ucapan.tonton(k, l)) { getar(2); return; } if (hantu()) { ikutBicara(k, l, 0); return; } bunyi(0); // waktu transparan, loncengnya sudah dibunyikan notifikasinya
            if (suara != null || Tanya.ini != null || !Ucapan.boleh(this, s)) return; final Ucapan.Isi i = Ucapan.susun(s, o.getString("judul"), o.getDouble("w"), o.optInt("jam") == 1, o.optInt("besok") == 1);
            h.postDelayed(() -> { if (p != null && tampil && suara == null && Tanya.ini == null) Ucapan.ucapkan(this, s, k, i, l); }, 1300);
        } catch (JSONException e) { android.util.Log.w("Rona", e); bunyi(0); }
    }
    /** Rona baru muncul lagi, dan tadi ada pengingat yang bunyi waktu dia tidak kelihatan */
    private void tunjukkanIngat() { if (p == null || !tampil) return; List<String> k = Pengingat.tadiBerbunyi(); if (k.isEmpty()) return; p.teks("keluar", new JSONArray(k).toString()); ikutBicara(k.get(0), mulutnya(), 10); }
    private void ikutBicara(final String k, final Ucapan.Pendengar l, final int n) { if (p == null || n > 14 || Ucapan.tonton(k, l)) return; h.postDelayed(() -> ikutBicara(k, l, n + 1), 250); }

    // ------------------------------------------------------------------ musik
    private Musik musik; private MediaSession sesi; private String terdengar = ""; private boolean laguLain; private AudioManager.AudioPlaybackCallback dengarLain;
    private Musik pemusik() { if (musik == null) { musik = new Musik(this, n -> { terdengar = n; kirimMusik(); h.removeCallbacks(cocokkanKetuk); if (!n.isEmpty()) h.postDelayed(cocokkanKetuk, 1600); notifMusik(); kabarkan(); }); musik.volume(s.angka("musikVolume", 70) / 100f); } return musik; }
    /** menit 0 = terus sampai dihentikan, kecuali musik tidur yang berhenti sendiri */
    boolean setelMusik(String n, int menit) { if (menit <= 0 && n.equals("tidur")) menit = s.angka("musikTidur", 30); return pemusik().putar(n, Math.min(menit, 600) * 60000L, false); }
    void hentikanMusik() { if (musik != null) musik.berhenti(); }
    String lagu() { return musik == null ? "" : musik.lagu(); }
    int sisaMusik() { return musik == null ? 0 : musik.sisaMenit(); }
    void volumeMusik(int v) { if (musik != null) musik.volume(v / 100f); }
    /** Rona diberi tahu lagunya dan persis sudah sampai mana, dihitung di benang gambar supaya jogetnya tepat di ketukan */
    private void kirimMusik() { final Musik m = musik; final String n = terdengar.isEmpty() ? laguLain && s.pilih("ikutLagu") ? "hp" : "" : terdengar; if (p != null) p.post(() -> { try { Inti.teks("musik", Inti.b(new JSONObject().put("n", n).put("bpm", m == null ? 120 : m.bpm()).put("pos", m == null || n.equals("hp") ? 0 : m.letak()).toString())); } catch (JSONException e) { android.util.Log.w("Rona", e); } }); }
    private final Runnable cocokkanKetuk = new Runnable() { @Override public void run() { if (terdengar.isEmpty()) return; kirimMusik(); h.postDelayed(this, 15000); } };
    /** kalau aplikasi lain sedang memutar lagu, Rona ikut joget. Yang dilihat hanya jenis suaranya, bukan isinya */
    private void pantauLagu() {
        final AudioManager a = getSystemService(AudioManager.class); dengarLain = new AudioManager.AudioPlaybackCallback() { @Override public void onPlaybackConfigChanged(List<AudioPlaybackConfiguration> l) { lihatLagu(l); } }; try { a.registerAudioPlaybackCallback(dengarLain, h); lihatLagu(a.getActivePlaybackConfigurations()); } catch (RuntimeException e) { dengarLain = null; }
    }
    private void lihatLagu(List<AudioPlaybackConfiguration> l) { int n = 0; for (AudioPlaybackConfiguration q : l) if (q.getAudioAttributes().getUsage() == AudioAttributes.USAGE_MEDIA && q.getAudioAttributes().getContentType() == AudioAttributes.CONTENT_TYPE_MUSIC) n++; boolean v = n > (musik != null && musik.terpasang() ? 1 : 0); if (v == laguLain) return; laguLain = v; if (terdengar.isEmpty()) kirimMusik(); }
    void segarkanLagu() { kirimMusik(); }
    static String judulLagu(Setelan s, String n) { switch (n) { case "joget": return s.t("Musik joget", "Dance music"); case "fokus": return s.t("Musik fokus belajar", "Focus music"); case "santai": return s.t("Musik santai", "Chill music"); case "tidur": return s.t("Musik tidur", "Sleep music"); default: return s.t("Musik", "Music"); } }
    /** tombol jeda dan berhenti di panel notifikasi, layar kunci, dan headset */
    private void notifMusik() {
        NotificationManager n = getSystemService(NotificationManager.class); String g = lagu(); if (g.isEmpty()) { n.cancel(3); if (sesi != null) { sesi.setActive(false); sesi.release(); sesi = null; } return; } boolean jeda = musik.dijeda();
        try {
            if (sesi == null) { sesi = new MediaSession(this, "Rona"); sesi.setCallback(new MediaSession.Callback() { @Override public void onPlay() { if (musik != null) musik.tahan(Musik.JEDA, false); } @Override public void onPause() { if (musik != null) musik.tahan(Musik.JEDA, true); } @Override public void onStop() { hentikanMusik(); } }, h); sesi.setActive(true); }
            String judul = judulLagu(s, g), nama = Nama.satu(s, Nama.RONA); sesi.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, judul).putString(MediaMetadata.METADATA_KEY_ARTIST, nama).build()); sesi.setPlaybackState(new PlaybackState.Builder().setState(jeda ? PlaybackState.STATE_PAUSED : PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1).setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP).build());
            Notification.Builder b = new Notification.Builder(this, KANAL_MUSIK).setSmallIcon(R.drawable.kecil).setColor(0xff2f72e6).setContentTitle(judul).setContentText(nama).setOngoing(!jeda).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, Utama.class), PendingIntent.FLAG_IMMUTABLE)).setDeleteIntent(niat(MUSIK_BERHENTI, 8));
            b.addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, jeda ? R.drawable.lanjut : R.drawable.jeda), jeda ? s.t("Lanjut", "Play") : s.t("Jeda", "Pause"), niat(MUSIK_JEDA, 6)).build()); b.addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, R.drawable.berhenti), s.t("Berhenti", "Stop"), niat(MUSIK_BERHENTI, 7)).build()); b.setStyle(new Notification.MediaStyle().setMediaSession(sesi.getSessionToken()).setShowActionsInCompactView(0, 1)); n.notify(3, b.build());
        } catch (RuntimeException e) { android.util.Log.w("Rona", "tombol musik", e); }
    }
    /** perintah untuk aplikasi musik lain, sama dengan tombol di headset */
    private void tombolMedia(int k) { AudioManager a = getSystemService(AudioManager.class); long t = SystemClock.uptimeMillis(); a.dispatchMediaKeyEvent(new android.view.KeyEvent(t, t, android.view.KeyEvent.ACTION_DOWN, k, 0)); a.dispatchMediaKeyEvent(new android.view.KeyEvent(t, t, android.view.KeyEvent.ACTION_UP, k, 0)); }
    /** false = tidak ada aplikasi musik yang bisa mencari lagu */
    private boolean cariLagu(String judul) {
        Intent i = new Intent(android.provider.MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).putExtra(android.provider.MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*").putExtra(android.app.SearchManager.QUERY, judul).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); try { startActivity(i); return true; } catch (RuntimeException e) { android.util.Log.i("Rona", "tanpa aplikasi musik: " + e.getClass().getSimpleName()); return false; }
    }

    // ------------------------------------------------------------------ nama
    private JSONArray namanya() { JSONArray a = new JSONArray(); for (String q : Nama.semua(s)) a.put(q); return a; }
    /** nama yang baru diganti langsung dipakai di balon, menu, notifikasi, dan rekaman pengingat */
    void namaBaru() { if (p != null) p.teks("nama", namanya().toString()); depan(); notifMusik(); if (menu != null) { menu.tutup(); menu = null; } Ubin.perbarui(this); if (!lgAktif) tutupLangsung(); }
    /** pilihan suaranya diganti: sambungan yang lama tidak dipakai lagi */
    void suaraBaru() { if (!lgAktif) tutupLangsung(); }
    /** ingatannya diubah di halaman Ingatan: yang sudah dihapus tidak boleh masih teringat dari obrolan barusan */
    static void ingatanBaru() { Gemini.lupakan(); if (ini != null) ini.suaraBaru(); kabarkan(); }

    // ------------------------------------------------------------------ jari
    private final float[][] titik = new float[12][]; private int jumlah; private float cubit; private boolean lepasDulu; private float x0, y0; private boolean geser, kena, dobel; private long ketukLalu; private float xk, yk;
    private static float ax(MotionEvent e, int i) { return Build.VERSION.SDK_INT >= 29 ? e.getRawX(i) : e.getX(i) + e.getRawX() - e.getX(); }
    private static float ay(MotionEvent e, int i) { return Build.VERSION.SDK_INT >= 29 ? e.getRawY(i) : e.getY(i) + e.getRawY() - e.getY(); }

    private final Runnable lama = () -> { if (p == null || geser) return; final float x = x0, y = y0; p.post(() -> { if (Inti.panggil("sentuh", 6, x, y, 0, 0) > 0) h.post(() -> { lepasDulu = true; getar(1); bukaMenu(); }); }); };

    @Override public void sentuh(Jendela q, MotionEvent e) {
        if (p == null) return; int a = e.getActionMasked(), i = e.getActionIndex(), id = Math.min(e.getPointerId(i), 9); double t = e.getEventTime() / 1000.0;
        if (a == MotionEvent.ACTION_OUTSIDE) { sentuhLuar(e.getDownTime()); return; }
        if (a == MotionEvent.ACTION_HOVER_MOVE || a == MotionEvent.ACTION_HOVER_ENTER) { p.angka("sentuh", 5, e.getRawX(), e.getRawY(), t, 0); return; }
        float x = ax(e, i), y = ay(e, i);
        switch (a) {
            case MotionEvent.ACTION_DOWN: case MotionEvent.ACTION_POINTER_DOWN:
                q.dipegang = true; if (menu != null) menu.tutup(); jumlah = Math.min(jumlah + 1, 2);
                if (jumlah == 1) { lepasDulu = geser = kena = false; x0 = x; y0 = y; dobel = e.getEventTime() - ketukLalu < 330 && Math.hypot(x - xk, y - yk) < 56 * getResources().getDisplayMetrics().density; titik[0] = new float[]{x, y, q.no * 16 + id}; h.postDelayed(lama, 460); final float fx = x, fy = y; p.post(() -> { final boolean kosong = Inti.panggil("sentuh", 0, fx, fy, t, 0) < 1; h.post(() -> { if (kosong) { h.removeCallbacks(lama); lepasDulu = true; } else { kena = true; } }); if (kosong) Inti.panggil("minggir", fx); }); }
                else { h.removeCallbacks(lama); titik[1] = new float[]{x, y, q.no * 16 + id}; cubit = jarak(); }
                break;
            case MotionEvent.ACTION_MOVE:
                for (int k = 0; k < e.getPointerCount(); k++) { int n = q.no * 16 + Math.min(e.getPointerId(k), 9); for (int b = 0; b < 2; b++) if (titik[b] != null && titik[b][2] == n) { titik[b][0] = ax(e, k); titik[b][1] = ay(e, k); } }
                if (jumlah == 2 && titik[0] != null && titik[1] != null && cubit > 0) { float d = jarak(); if (d > 0 && Math.abs(d / cubit - 1) > 0.004) { p.angka("sentuh", 4, 0, 0, t, d / cubit); cubit = d; lepasDulu = true; } }
                else if (titik[0] != null && titik[0][2] == q.no * 16 + Math.min(e.getPointerId(0), 9)) { if (!geser && Math.hypot(titik[0][0] - x0, titik[0][1] - y0) > 6 * getResources().getDisplayMetrics().density) { geser = true; h.removeCallbacks(lama); } if (!lepasDulu) p.angka("sentuh", 2, titik[0][0], titik[0][1], t, 0); }
                break;
            case MotionEvent.ACTION_UP: case MotionEvent.ACTION_POINTER_UP: case MotionEvent.ACTION_CANCEL:
                h.removeCallbacks(lama); boolean batal = a == MotionEvent.ACTION_CANCEL; boolean utama = titik[0] != null && titik[0][2] == q.no * 16 + id;
                if (batal) { jumlah = 0; titik[0] = titik[1] = null; p.angka("sentuh", 3, 0, 0, t, 0); } else { jumlah = Math.max(jumlah - 1, 0); cubit = 0; if (utama && !lepasDulu) { p.angka("sentuh", 1, x, y, t, 0); ketuk(x, y, e.getEventTime()); } else if (jumlah == 0) p.angka("sentuh", 3, 0, 0, t, 0); if (utama) { lepasDulu = true; titik[0] = null; } else titik[1] = null; if (jumlah == 0) titik[0] = titik[1] = null; }
                if (a != MotionEvent.ACTION_POINTER_UP) q.dilepas(); break;
            default:
        }
    }
    /** jendela yang sedang tampil di titik itu */
    Jendela jendelaDi(float x, float y) { for (int i = j.length - 1; i >= 0; i--) { Jendela q = j[i]; if (q != null && q.terbuka() && x >= q.lp.x && y >= q.lp.y && x < q.lp.x + q.lp.width && y < q.lp.y + q.lp.height) return q; } return null; }
    /** ketuk dua kali di badan Rona = bertanya */
    private void ketuk(float x, float y, long kapan) { if (geser) { ketukLalu = 0; return; } if (dobel && s.pilih("ketukTanya") && (Kunci.ada(s) || ajak())) { ketukLalu = 0; tanya(false); return; } ketukLalu = kapan; xk = x; yk = y; }
    /** belum ada kunci Gemini: Rona mengajak memasangnya, paling banyak dua kali, sesudah itu ketukan cepat kembali jadi colekan biasa */
    private boolean ajak() { long n = s.waktu("ajakTanya"); if (n < 2) { s.waktu("ajakTanya", n + 1); jawabRona(s.t("Mau tanya-tanya? Pasang dulu kunci Gemini-mu di halaman pengaturanku ya.", "Want to ask me things? Add your Gemini key on my settings page first."), "senang", false); } return false; }
    private float jarak() { return titik[0] == null || titik[1] == null ? 0 : (float) Math.hypot(titik[0][0] - titik[1][0], titik[0][1] - titik[1][1]); }

    // Bimo sedang sibuk mengetik atau menggulir di aplikasi lain: Rona jadi bening dan sentuhannya diteruskan, sampai jarinya tenang lagi.
    // Android 12 ke atas hanya meneruskan sentuhan kalau jendela yang bertumpuk paling banyak menutupi 80%. Tiga jendela 40% menutupi 78%
    private static final float BENING = 0.4f;
    private boolean tembus; private float alfa = 1; private final long[] luar = new long[3]; private int nLuar; private long luarTerakhir;
    private void sentuhLuar(long turun) {
        if (turun == luarTerakhir) return; luarTerakhir = turun; h.removeCallbacks(cekKibor); h.postDelayed(cekKibor, 120); if (!s.pilih("tembusOtomatis") || jumlah > 0 || menu != null && menu.terbuka()) return;
        long n = SystemClock.uptimeMillis(), lamaLuar = luar[nLuar % 3]; luar[nLuar++ % 3] = n; if (tembus || lamaLuar > 0 && n - lamaLuar < 2600) { tembus(true); h.removeCallbacks(padat); h.postDelayed(padat, 2600); }
    }
    private boolean sopan; /** selama Bimo mengisi tulisan di halaman Rona */
    void sopan(boolean v) { sopan = v; h.removeCallbacks(padat); if (v) tembus(true); else h.postDelayed(padat, 300); }
    private final Runnable padat = () -> { if (!sopan) tembus(false); };
    /** mode transparan: selalu bening, dan tidak ada sentuhan yang ditangkap Rona */
    boolean hantu() { return s.pilih("hantu"); }
    private float kadar() { return hantu() ? Math.min(Math.max(s.angka("kadarBening", 40), 15), 55) / 100f : BENING; } // paling tinggi 55%, supaya dua jendela yang bertumpuk sebentar tetap di bawah batas 80%
    void segarkanHantu() { h.removeCallbacks(padat); tembus = hantu() || sopan; h.removeCallbacks(pudar); pudar.run(); depan(); kabarkan(); }
    private void tembus(boolean v) { v = v || hantu(); if (tembus == v) return; tembus = v; h.removeCallbacks(pudar); pudar.run(); }
    private final Runnable pudar = new Runnable() { @Override public void run() { float t = tembus ? kadar() : 1; alfa = Math.abs(t - alfa) < 0.11f ? t : alfa + Math.signum(t - alfa) * 0.1f; for (Jendela q : j) if (q != null) q.tembus(tembus || alfa < 1, alfa); if (p != null) p.angka("bening", alfa); if (alfa != t) h.postDelayed(this, 28); } };

    // ------------------------------------------------------------------ tanya jawab dengan Gemini
    private Suara suara; private int alas; private boolean diketik;
    void tanya(boolean ketik) { tanya(ketik, false); }
    /** dipanggil dari tombol HP waktu Rona masih sembunyi: ditunggu sampai dia muncul */
    private void tanyaBegituTampil(final int n) { if (tampil) tanya(false); else if (n < 40) h.postDelayed(() -> tanyaBegituTampil(n + 1), 80); }
    /** lanjut = Rona tadi bertanya balik, jadi mikrofonnya menyala lagi untuk jawaban Bimo. Kalau Bimo diam, kartunya menutup sendiri */
    private void tanya(boolean ketik, boolean lanjut) {
        if (!Kunci.ada(s)) { Utama.bukaTanya(this); return; } if (!tampil || Tanya.ini != null) return; diamkan();
        try { startActivity(new Intent(this, Tanya.class).putExtra("ketik", ketik).putExtra("lanjut", lanjut).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); } catch (RuntimeException e) { android.util.Log.w("Rona", "kartu pertanyaan", e); }
    }
    /** Rona berdiri di atas kartu pertanyaan setinggi ini dari bawah layar, 0 = kembali ke lantai */
    void alas(int px) { if (px == alas) return; alas = px; letakBerubah(); }
    void dengar(boolean suaranya) { mulaiTanya(); siapkanLangsung(); if (p != null) p.angka("tanyaMulai", suaranya ? 1 : 0); }
    void mik(float v) { if (p != null) p.angka("tanyaMik", v); }
    void batalTanya() { Gemini.batal(); if (lg != null && lg.menggantung()) tutupLangsung(); lepasTanya(); if (p != null) p.angka("tanyaBatal"); }
    private void diamkan() { if (lgAktif) tutupLangsung(); Gemini.batal(); if (kenal != null) { kenal.batal(); kenal = null; } h.removeCallbacks(kelamaan); Suara q = suara; suara = null; if (q != null) q.diam(); jalankanSesudah(); }
    // Selama tanya jawab, musik Rona dan musik aplikasi lain berhenti dulu, supaya suara Bimo dan jawabannya jelas
    private AudioFocusRequest hening; private Kenali kenal;
    private void mulaiTanya() { if (musik != null) musik.tahan(Musik.TANYA, true); if (hening != null) return; hening = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()).setOnAudioFocusChangeListener(v -> { }, h).build(); getSystemService(AudioManager.class).requestAudioFocus(hening); }
    private void lepasTanya() { if (hening != null) { getSystemService(AudioManager.class).abandonAudioFocusRequest(hening); hening = null; } if (musik != null) musik.tahan(Musik.TANYA, false); }
    /** yang dikerjakan sesudah Rona selesai bicara, misalnya menyetel musik */
    private Runnable sesudah; private void lalu(final Runnable r) { final Runnable a = sesudah; sesudah = a == null ? r : () -> { a.run(); r.run(); }; } private void jalankanSesudah() { Runnable r = sesudah; sesudah = null; if (r != null) h.post(r); }

    void proses(final byte[] wav, final String tulisan) {
        diamkan(); if (p == null) return; mulaiTanya(); diketik = wav == null; p.angka("tanyaPikir"); if (lg == null || !lg.hidup()) { biasa(wav, tulisan); return; } if (wav != null) { prosesLangsung(wav, null); return; }
        Obrolan.jalan(() -> { final Gemini.Jawaban j = Luring.jawab(this, tulisan, true); h.post(() -> { if (p == null || !tampil) lepasTanya(); else if (j != null) kerjakan(j, false, tulisan); else if (lg != null && lg.hidup()) prosesLangsung(null, tulisan); else biasa(null, tulisan); }); }); // jam, musik, dan semacamnya tidak perlu ditanyakan ke Gemini
    }
    /** cara biasa: satu pertanyaan, satu jawaban, lalu dibacakan. Datanya jauh lebih kecil daripada obrolan langsung, jadi dipakai juga waktu internetnya jelek */
    private void biasa(final byte[] wav, final String tulisan) {
        Gemini.tanya(this, wav, tulisan, j -> { if (p == null || !tampil) { lepasTanya(); return; }
            if (j.kode == Gemini.BAIK) { kerjakan(j, wav != null, tulisan); return; }
            // internetnya mati di tengah jalan: rekamannya dicoba dikenali HP ini sendiri, supaya pengingat dan musik tetap bisa
            if (wav != null && (j.kode == Gemini.MATI || j.kode == Gemini.JARINGAN) && Kenali.bisaRekaman(this)) { kenal = new Kenali(this, s.inggris(), wav, new Kenali.Hasil() { @Override public void keras(float v) { } @Override public void gagal() { kenal = null; jawabRona(keluhan(j.kode), "sedih", false); } @Override public void teks(final String t) { kenal = null; tanpaInternet(t, j.kode); } }); return; }
            jawabRona(keluhan(j.kode), "sedih", false); });
    }
    // ------------------------------------------------------------------ ngobrol langsung (Gemini Live)
    private Langsung lg; private boolean lgAktif, lgBisu; private Suara lgSuara; private Gemini.Jawaban lgJ; private byte[] lgWav; private String lgTulisan, lgTeks = "", lgHasil = ""; private int lgTugas;
    private boolean bolehLangsung() { return s.pilih("langsung") && s.isi("suara", "gemini").equals("gemini") && Kunci.ada(s) && Langsung.bisa() && volume() > 0 && Jaringan.ada(this) == 2; }
    /** Disambungkan begitu kartu pertanyaannya terbuka, jadi sudah siap sebelum Bimo selesai bicara. Sambungan yang baru dipakai dibiarkan terbuka untuk pertanyaan berikutnya */
    private void siapkanLangsung() {
        if (!bolehLangsung()) { tutupLangsung(); return; } if (lg != null && lg.hidup() && lg.umur() < 8 * 60000 && lg.nganggur() < 95000) return; tutupLangsung(); lg = new Langsung(this, Gemini.petunjukLangsung(this, s), lgDengar); h.removeCallbacks(lgNganggur); h.postDelayed(lgNganggur, 100000);
    }
    private final Runnable lgNganggur = new Runnable() { @Override public void run() { if (lg == null) return; if (!lgAktif && Tanya.ini == null && lg.nganggur() > 95000) tutupLangsung(); else h.postDelayed(this, 30000); } };
    private void tutupLangsung() { lgAktif = false; h.removeCallbacks(lgLama); lgSuara = null; lgWav = null; if (lg != null) { lg.pendengar(null); lg.tutup(); lg = null; } }
    /** suara Bimo mengalir ke sini selama direkam. null = tidak sedang memakai obrolan langsung */
    Dengar.Alir alir() { Langsung q = lg; return q == null || !q.hidup() ? null : q::suara; }

    private void prosesLangsung(byte[] wav, String tulisan) {
        lgAktif = true; lgBisu = false; lgSuara = null; lgWav = wav; lgTulisan = tulisan; lgTeks = lgHasil = ""; lgTugas = 0; lgJ = new Gemini.Jawaban(); lgJ.kode = Gemini.BAIK; if (tulisan != null) { lgJ.dengar = tulisan; lg.tulis(tulisan); } else lg.akhir(); tungguLangsung(lg.siap() ? 7500 : 5000);
    }
    private void tungguLangsung(long ms) { h.removeCallbacks(lgLama); h.postDelayed(lgLama, ms); }
    private final Runnable lgLama = () -> { if (!lgAktif) return; if (lgTeks.isEmpty() && lgSuara == null) mundur("terlalu lama, belum terkirim " + (lg == null ? 0 : lg.tunggakan())); else selesaiLangsung(); };
    /** obrolan langsungnya macet atau putus sebelum menjawab: pertanyaan yang sama dikerjakan dengan cara biasa */
    private void mundur(String sebab) {
        android.util.Log.i("Rona", "kembali ke cara biasa: " + sebab); byte[] w = lgWav; String t = lgTulisan, hasil = lgHasil; Gemini.Jawaban j = lgJ; tutupLangsung(); Langsung.istirahat(90000, sebab); if (hasil.isEmpty()) { biasa(w, t); return; } j.teks = hasil; j.luring = true; lapor(j, w != null); // sudah ada yang dikerjakan: cukup dilaporkan, supaya tidak dikerjakan dua kali
    }
    private void lapor(Gemini.Jawaban j, boolean lisan) { List<String[]> c = new ArrayList<>(j.catat); j.catat.clear(); lgPapan = c.isEmpty() ? null : papan(c.get(0)); sampaikan(j, lisan); }
    private JSONObject lgPapan;
    private void kirimKata(boolean selesai, boolean lanjut) { if (p != null) try { p.teks("tanyaAlir", new JSONObject().put("t", lgTeks).put("s", Gemini.suasana(lgTeks)).put("selesai", selesai ? 1 : 0).put("papan", selesai && !lgJ.catat.isEmpty() ? papan(lgJ.catat.get(0)) : null).put("lanjut", lanjut ? 1 : 0).toString()); } catch (JSONException e) { android.util.Log.w("Rona", e); } }

    private final Langsung.Pendengar lgDengar = new Langsung.Pendengar() {
        @Override public void dengar(String t) { if (lgAktif) lgJ.dengar = t; }
        @Override public void kata(String t) { if (!lgAktif) return; tungguLangsung(12000); lgTeks = Gemini.rapi(t); if (!lgBisu) kirimKata(false, false); }
        @Override public void suara(byte[] d, String jenis) {
            if (!lgAktif || lgBisu) return; tungguLangsung(12000); if (lgSuara == null) { lgSuara = suara = pemutar(); lgSuara.perkiraan(5); if (lgTeks.isEmpty()) kirimKata(false, false); } else if (suara != lgSuara) { lgBisu = true; return; } lgSuara.isi(d, jenis);
        }
        @Override public void tugas(String id, String nama, JSONObject isi) { if (lgAktif) { tungguLangsung(15000); kerjakanTugas(id, nama, isi); } }
        @Override public void selesai() { if (lgAktif && lgTugas == 0) selesaiLangsung(); }
        @Override public void putus(int kode, String sebab) { if (lgAktif) { if (lgSuara != null && lgSuara.berisi()) selesaiLangsung(); else mundur(sebab); } if (lg != null && !lg.hidup()) lg = null; }
    };
    private void selesaiLangsung() {
        h.removeCallbacks(lgLama); lgAktif = false; final Suara q = lgSuara; lgSuara = null; final byte[] w = lgWav; lgWav = null; Gemini.Jawaban j = lgJ; if (lgTeks.isEmpty() && q == null) { j.teks = lgHasil.isEmpty() ? s.t("Oke, sudah ya!", "Okay, done!") : lgHasil; j.luring = true; lapor(j, w != null); return; }
        j.teks = lgTeks; if (j.dengar.isEmpty()) j.dengar = s.t("(suara yang tidak tertangkap)", "(speech that was not caught)"); if (!lgTeks.isEmpty()) { if (!j.rahasia) Gemini.ingat(j.dengar, j); simpanObrolan(j, w != null); }
        kirimKata(true, w != null && j.catat.isEmpty() && sesudah == null && s.pilih("ngobrolTerus")); if (q != null && q == suara) q.tutup(); else if (q == null) { lepasTanya(); if (p != null) p.angka("tanyaHabis", 0); h.postDelayed(this::jalankanSesudah, 500); }
    }
    /** Gemini minta sesuatu dikerjakan di HP ini. Dijawab apa adanya, supaya Rona tidak bilang sudah padahal belum */
    private void kerjakanTugas(final String id, final String nama, JSONObject o) {
        final Langsung q = lg; if (q == null) return; final Gemini.Jawaban j = new Gemini.Jawaban(); lgTugas++; switch (nama) {
            case "catat_pengingat": Gemini.perintah("PENGINGAT: " + o.optString("judul").replaceAll("[|\n]", " ") + " | " + o.optString("tanggal").trim() + " | " + o.optString("jam").trim() + " | " + o.optString("ulangi", "sekali") + (o.optBoolean("pribadi") ? " | pribadi" : ""), j); if (j.catat.isEmpty()) { jawabTugas(q, id, nama, j.lewat ? "gagal: waktunya sudah lewat, tanyakan waktu yang baru" : "gagal: tanggal atau jamnya tidak terbaca, tanyakan lagi", ""); return; }
                String[] c = j.catat.get(0); Pengingat.tambah(this, c[0], c[1], c[2], c[3], !c[4].isEmpty(), null); lgJ.catat.add(c); jawabTugas(q, id, nama, "berhasil: " + c[0] + ", " + c[1] + " jam " + c[2] + (c[3].equals("Tidak") ? "" : ", " + c[3].toLowerCase(Locale.ROOT)) + (c[4].isEmpty() ? "" : ", disimpan di HP ini saja"), s.t("Sudah kucatat ya: ", "Noted: ") + c[0] + "."); return;
            case "hapus_pengingat": final int n = o.optInt("nomor"); Pengingat.tutup(this, n, ok -> jawabTugas(q, id, nama, ok ? "berhasil dihapus" : "gagal: nomornya tidak ada, atau GitHub belum tersambung. Minta Bimo menekan Selesai di halaman Rona", ok ? s.t("Pengingatnya sudah kuhapus.", "The reminder is removed.") : "")); return;
            case "setel_musik": Gemini.perintah("MUSIK: " + o.optString("musik").trim() + (o.optString("judul").isEmpty() ? o.optInt("menit") > 0 ? " | " + o.optInt("menit") : "" : " | " + o.optString("judul").replaceAll("[|\n]", " ")), j); if (j.musik.isEmpty()) { jawabTugas(q, id, nama, "gagal: musiknya tidak dikenal", ""); return; } Runnable lagu = laguDiminta(j); if (lagu != null) lalu(lagu); jawabTugas(q, id, nama, lagu == null ? "gagal: " + j.teks : "berhasil, mulai sesudah kamu selesai bicara", lagu == null ? "" : s.t("Siap!", "Sure!")); return;
            case "lakukan": Runnable r = tingkah(o.optString("tingkah")); if (r != null) lalu(r); jawabTugas(q, id, nama, r == null ? "gagal: itu tidak ada di daftar yang bisa kamu lakukan" : "berhasil, mulai sesudah kamu selesai bicara", r == null ? "" : s.t("Siap!", "Sure!")); return;
            case "ganti_nama": Gemini.perintah("NAMA: " + o.optString("siapa").trim() + " | " + o.optString("nama"), j); boolean ok = false; for (String[] x : j.nama) ok = Nama.simpan(s, Integer.parseInt(x[0]), x[1]); if (ok) { namaBaru(); kabarkan(); } jawabTugas(q, id, nama, ok ? "berhasil, sekarang namanya " + j.nama.get(0)[1] : "gagal: namanya harus memakai huruf Latin, paling panjang 16 huruf", ok ? s.t("Namanya sudah kuganti.", "The name is changed.") : ""); return;
            case "simpan_ingatan": final String hal = o.optString("isi"); Obrolan.jalan(() -> { final int k = Ingatan.nyala(s) ? Ingatan.tambah(this, hal) : -1; final long nm = k == Ingatan.BAIK || k == Ingatan.SUDAH ? Ingatan.nomor(this, hal) : 0; h.post(() -> { if (k == Ingatan.RAHASIA && lgJ != null) lgJ.rahasia = true; kabarkan(); jawabTugas(q, id, nama, k == Ingatan.BAIK ? "berhasil diingat, nomornya i" + nm : k == Ingatan.SUDAH ? "berhasil: itu memang sudah kamu ingat, nomornya i" + nm : "gagal: " + (k < 0 ? Ingatan.mati(s) : Ingatan.kabar(s, k)), k == Ingatan.BAIK || k == Ingatan.SUDAH ? s.t("Oke, kuingat ya.", "Okay, I will remember.") : k < 0 ? Ingatan.mati(s) : Ingatan.kabar(s, k)); }); }); return;
            case "hapus_ingatan": final long no = o.optLong("nomor", -1); Obrolan.jalan(() -> { final boolean ya = Ingatan.hapus(this, no); h.post(() -> { kabarkan(); jawabTugas(q, id, nama, ya ? "berhasil dilupakan" : "gagal: nomornya tidak ada di daftar yang kamu ingat", ya ? s.t("Oke, sudah kulupakan.", "Okay, forgotten.") : ""); }); }); return;
            case "cari_obrolan": final String kata = o.optString("kata"); Obrolan.jalan(() -> { final String d = s.pilih("ingatObrolan") ? Obrolan.kutip(Obrolan.buka(this).mirip(kata, System.currentTimeMillis(), 6), s.inggris() ? Locale.ENGLISH : new Locale("id", "ID")) : ""; h.post(() -> jawabTugas(q, id, nama, d.isEmpty() ? "tidak ada obrolan lama yang cocok" : d.trim(), "")); }); return;
            default: jawabTugas(q, id, nama, "gagal: tidak dikenal", ""); }
    }
    /** laporan = yang disampaikan Rona sendiri kalau sambungannya keburu putus */
    private void jawabTugas(Langsung q, String id, String nama, String isi, String laporan) { lgTugas = Math.max(lgTugas - 1, 0); if (!laporan.isEmpty()) lgHasil = lgHasil.isEmpty() ? laporan : lgHasil + " " + laporan; if (q == lg) q.hasil(id, nama, isi); }

    /** dari pengenal suara HP: hanya perintah sederhana yang bisa dikerjakan */
    void tanpaInternet(final String t, final int sebab) { if (p == null) return; mulaiTanya(); diketik = false; p.angka("tanyaPikir"); Obrolan.jalan(() -> { final Gemini.Jawaban j = Luring.jawab(this, t, false); h.post(() -> { if (p == null || !tampil) { lepasTanya(); return; } if (j == null) jawabRona(s.t("Yang kudengar: ", "I heard: ") + t + ". " + keluhan(sebab), "sedih", false); else kerjakan(j, true, t); }); }); }
    private void kerjakan(final Gemini.Jawaban j, final boolean lisan, final String tulisan) {
        if (j.dengar.isEmpty() && tulisan != null) j.dengar = tulisan;
        if (!j.ingat.isEmpty() || !j.lupa.isEmpty()) { Obrolan.jalan(() -> { final String x = Ingatan.kerjakan(this, s, j); h.post(() -> { j.ingat.clear(); j.lupa.clear(); if (!x.isEmpty()) { j.teks = x; j.suasana = "bingung"; } kabarkan(); kerjakan(j, lisan, null); }); }); return; }
        if (j.hapus.isEmpty()) { sampaikan(j, lisan); return; } final int[] sisa = {j.hapus.size(), 0}; // dihapus dulu, baru dijawab, supaya jawabannya tidak bohong kalau gagal
        for (int n : j.hapus) Pengingat.tutup(this, n, ok -> { if (!ok) sisa[1]++; if (--sisa[0] > 0) return; if (sisa[1] > 0) { j.teks = j.catat.isEmpty() ? s.t("Belum bisa kuhapus. Coba tekan Selesai di halamanku ya.", "I could not remove it. Please press Done on my page.") : s.t("Yang baru sudah kucatat, tapi yang lama belum bisa kuhapus. Tekan Selesai di halamanku ya.", "The new one is saved, but I could not remove the old one. Please press Done on my page."); j.suasana = "sedih"; } sampaikan(j, lisan); });
    }
    private void sampaikan(final Gemini.Jawaban j, boolean lisan) {
        if (p == null || !tampil) { lepasTanya(); return; } if (!j.tingkah.isEmpty() && j.teks.isEmpty()) { lepasTanya(); p.angka("tanyaBatal"); Runnable r = tingkah(j.tingkah); if (r != null) r.run(); return; } // perintah sederhana: langsung dikerjakan
        for (String[] q : j.nama) Nama.simpan(s, Integer.parseInt(q[0]), q[1]); if (!j.nama.isEmpty()) { namaBaru(); kabarkan(); } { Runnable r = laguDiminta(j); if (r != null) sesudah = r; r = j.tingkah.isEmpty() ? null : tingkah(j.tingkah); if (r != null) lalu(r); } JSONObject q0 = lgPapan; lgPapan = null; final JSONObject papan = q0 != null ? q0 : catat(j); simpanObrolan(j, lisan);
        String m = s.isi("suara", "gemini"); boolean bunyi = !m.equals("diam") && volume() > 0; jawabRona(j.teks, j.suasana, bunyi, papan, j.lanjut); if (!bunyi) { h.postDelayed(this::jalankanSesudah, 500); return; } final Suara q = suara = pemutar(); q.perkiraan(j.teks.length() * 0.074f + 0.6f);
        if (m.equals("hp") || j.luring || !Kunci.ada(s)) { Suara.hp(this, j.teks, s.inggris(), q); return; } gantiHp = j.teks; h.removeCallbacks(kelamaan); h.postDelayed(kelamaan, 11000); Gemini.bacakan(this, j.teks, j.suasana, q, (kode, r) -> { if (kode != Gemini.BAIK && suara == q && !q.berbunyi()) pakaiSuaraHp(j.teks); });
    }
    // Suara Gemini-nya belum juga siap karena internetnya pelan: dibacakan dengan suara HP saja, jadi Bimo tidak menunggu lama
    private String gantiHp = ""; private final Runnable kelamaan = () -> { Suara q = suara; if (q != null && !q.berbunyi()) pakaiSuaraHp(gantiHp); };
    private void pakaiSuaraHp(String t) { h.removeCallbacks(kelamaan); Suara lama = suara, q = suara = pemutar(); if (lama != null) lama.diam(); Gemini.batal(); Suara.hp(this, t, s.inggris(), q); }
    /** musik yang diminta disetel sesudah Rona selesai menjawab. Jawabannya disesuaikan kalau ternyata tidak bisa */
    private Runnable laguDiminta(final Gemini.Jawaban j) {
        switch (j.musik) {
            case "": return null;
            case "berhenti": { boolean ada = !lagu().isEmpty(); return () -> { if (ada) hentikanMusik(); else if (laguLain) tombolMedia(android.view.KeyEvent.KEYCODE_MEDIA_PAUSE); }; }
            case "lanjut": return () -> { if (!lagu().isEmpty()) musik.tahan(Musik.JEDA, false); else tombolMedia(android.view.KeyEvent.KEYCODE_MEDIA_PLAY); };
            case "jeda": return () -> { if (!lagu().isEmpty()) musik.tahan(Musik.JEDA, true); else tombolMedia(android.view.KeyEvent.KEYCODE_MEDIA_PAUSE); };
            case "berikut": return () -> tombolMedia(android.view.KeyEvent.KEYCODE_MEDIA_NEXT);
            case "sebelum": return () -> tombolMedia(android.view.KeyEvent.KEYCODE_MEDIA_PREVIOUS);
            case "cari": { Intent i = new Intent(android.provider.MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH); if (getPackageManager().resolveActivity(i, 0) == null) { j.teks = s.t("Belum ada aplikasi musik yang bisa kusuruh di HP ini. Kalau mau, kusetel musikku sendiri: joget, fokus, santai, atau tidur.", "No music app on this phone takes requests from me. I can play my own music instead: dance, focus, chill, or sleep."); j.suasana = "bingung"; return null; } hentikanMusik(); return () -> { if (!cariLagu(j.lagu)) jawabRona(s.t("Aplikasi musiknya nggak bisa dibuka.", "The music app could not be opened."), "sedih", false); }; }
            default: if (volume() == 0) { j.teks += s.t(" Volume medianya masih nol, naikkan dulu ya.", " The media volume is at zero, turn it up first."); } return () -> setelMusik(j.musik, j.menit);
        }
    }
    private void simpanObrolan(Gemini.Jawaban j, final boolean lisan) { if (j.dengar.isEmpty() || j.rahasia || !s.pilih("ingatObrolan")) return; final long w = System.currentTimeMillis(); final String a = j.dengar, b = j.teks; Obrolan.jalan(() -> { Obrolan.buka(this).catat(w, lisan, a, b); h.post(Layanan::kabarkan); }); }
    private int volume() { return getSystemService(android.media.AudioManager.class).getStreamVolume(android.media.AudioManager.STREAM_MUSIC); }
    private String keluhan(int k) { switch (k) {
        case Gemini.KUNCI: return s.t("Kunci Gemini-nya ditolak Google. Cek lagi di halaman pengaturanku ya.", "Google rejected the Gemini key. Please check it on my settings page.");
        case Gemini.JARINGAN: return s.t("Sudah kucoba beberapa kali, tapi sambungan ke Google putus terus. Coba lagi sebentar lagi ya.", "I tried a few times, but the connection to Google keeps dropping. Please try again in a moment.");
        case Gemini.MATI: return s.t("HP-mu lagi nggak ada internet. Tanpa internet aku masih bisa bikin pengingat, setel musik, sama lihat jam dan jadwal.", "Your phone has no internet right now. Without it I can still set reminders, play music, and tell you the time and your schedule.");
        case Gemini.JATAH: return s.t("Jatah gratis Gemini hari ini habis. Besok siang penuh lagi.", "Today's free Gemini quota is used up. It refills tomorrow.");
        case Gemini.DITOLAK: return s.t("Yang itu nggak bisa dijawab Gemini. Coba tanya yang lain ya.", "Gemini could not answer that one. Try asking something else.");
        default: return s.t("Gemini lagi gangguan. Coba tanya lagi ya.", "Gemini is having trouble. Please ask again."); } }
    /** pengingat yang diminta lewat suara. Yang pertama ditunjukkan di papan kayunya sesudah Rona selesai bicara, supaya kelihatan kalau salah dengar */
    private JSONObject catat(Gemini.Jawaban j) {
        for (String[] q : j.catat) Pengingat.tambah(this, q[0], q[1], q[2], q[3], !q[4].isEmpty(), null); return j.catat.isEmpty() ? null : papan(j.catat.get(0));
    }
    private static JSONObject papan(String[] q) { try { return new JSONObject().put("judul", q[0]).put("isi", "Tanggal: " + q[1] + "\nJam: " + q[2] + "\nUlangi: " + q[3]); } catch (JSONException e) { return null; } }
    private void jawabRona(String t, String suasana, boolean bunyi) { jawabRona(t, suasana, bunyi, null, false); }
    private void jawabRona(String t, String suasana, boolean bunyi, JSONObject papan, boolean lanjut) { if (!bunyi) lepasTanya(); if (p != null) try { p.teks("tanyaJawab", new JSONObject().put("t", t).put("s", suasana).put("suara", bunyi ? 1 : 0).put("papan", papan).put("lanjut", lanjut ? 1 : 0).toString()); } catch (JSONException e) { android.util.Log.w("Rona", e); } }
    private Suara pemutar() {
        final Suara[] w = new Suara[1]; return w[0] = new Suara(this, new Suara.Pendengar() {
            @Override public void mulut(float keras, float detik, float lama) { if (p != null && suara == w[0]) p.angka("tanyaSuara", keras, detik, lama); }
            @Override public void habis(boolean berbunyi) { if (suara != null && suara != w[0]) return; suara = null; h.removeCallbacks(kelamaan); lepasTanya(); if (p != null) p.angka("tanyaHabis", berbunyi ? 1 : 0); jalankanSesudah(); } });
    }
    /** balon biasa dan pengingat ikut dibacakan, memakai suara bawaan HP supaya jatah Gemini tidak terpakai */
    private void bacaBiasa(String t) { if (volume() == 0) return; Suara q = suara = pemutar(); Suara.hp(this, t, s.inggris(), q); }
    void contohSuara() { if (p == null || !tampil) return; diamkan(); final String t = s.t("Halo Bimo! Ini suaraku. Mau tanya apa hari ini?", "Hi Bimo! This is my voice. What would you like to ask today?"); jawabRona(t, "semangat", true); final Suara q = suara = pemutar(); q.perkiraan(4); if (s.isi("suara", "gemini").equals("hp") || !Kunci.ada(s)) Suara.hp(this, t, s.inggris(), q); else { gantiHp = t; h.postDelayed(kelamaan, 11000); Gemini.bacakan(this, t, "semangat", q, (kode, r) -> { if (kode != Gemini.BAIK && suara == q && !q.berbunyi()) pakaiSuaraHp(t); }); } }

    // ------------------------------------------------------------------ menu
    private boolean membuka;
    void bukaMenu() { if (!tampil || p == null || membuka || menu != null && menu.terbuka()) return; sopan = false; tembus(false); if (menu == null) menu = new Menu(kj, wm, this, s); membuka = true; sejakMenu = SystemClock.uptimeMillis(); p.angka("menunya", 1); bukaMenu(0); } private long sejakMenu;
    /** menunya baru dipasang sesudah jendela Rona siap, supaya selalu berada di atasnya */
    private void bukaMenu(final int n) {
        if (!tampil || p == null) { membuka = false; return; } p.post(() -> { final boolean siap = SystemClock.uptimeMillis() - sejakMenu > 700 || Inti.panggil("siapMenu") > 0; final String[] k = siap ? Inti.tanya("kotak", "").split(",") : null; h.post(() -> { if (!siap) { h.postDelayed(() -> bukaMenu(n + 1), 16); return; } membuka = false; if (!tampil || menu == null) { menuTertutup(); return; }
            DisplayMetrics m = new DisplayMetrics(); layar.getRealMetrics(m); Rect r = tepi(m); int d = Math.round(4 * m.density); Rect aman = new Rect(r.left + d, r.top, m.widthPixels - r.right - d, m.heightPixels - r.bottom), badan = null; try { badan = new Rect(Integer.parseInt(k[0]), Integer.parseInt(k[1]), Integer.parseInt(k[2]), Integer.parseInt(k[3])); } catch (RuntimeException e) { /* belum pernah digambar */ } menu.buka(aman, badan, s.bit() | (hantu() ? Menu.HANTU : 0), lagu()); }); });
    }
    void menuTertutup() { if (p != null) p.angka("menunya", 0); }

    /** nomor perintah sama dengan versi Windows */
    /** tingkah yang bisa diminta lewat suara atau tulisan, atau null kalau tidak dikenal */
    private Runnable tingkah(String t) {
        final String k = t.trim().toLowerCase(Locale.ROOT); if (k.startsWith("kostum") || k.equals("jas lab")) { final String q = k.equals("kostum") ? Kostum.berikut(Kostum.pilihan(s)) : Kostum.cari(k); return q == null ? null : () -> { s.tulis("kostum", q); kostum(true); }; }
        final int n; switch (k) { case "joget": n = 12; break; case "gerak": n = 1; break; case "jelajah": n = 17; break; case "lab": n = 3; break; case "boneka": n = 11; break; case "husky": n = 13; break; case "bola": n = 16; break; case "camilan": n = 4; break; case "tulang": n = 15; break; case "kucing": n = 41; break; case "ikan": n = 42; break; case "kacamata": n = 5; break; case "papan": n = 18; break; case "sembunyi": n = 50; break;
            case "tidur": return () -> { if (!s.ada(Setelan.TIDUR)) suruh(7); }; case "bangun": return () -> { if (s.ada(Setelan.TIDUR)) suruh(7); }; case "transparan": return () -> { if (!hantu()) suruh(95); }; case "padat": return () -> { if (hantu()) suruh(95); }; case "hemat": n = 31; break; case "sedang": n = 32; break; case "bebas": n = 30; break; default: return null; }
        return () -> suruh(n);
    }
    void suruh(int n) {
        if (n == 50) { s.aktif(false); pulang = false; hentikanMusik(); segarkan(); tutupSemua(); return; }
        if (n == 95) { s.pilih("hantu", !hantu()); segarkanHantu(); if (hantu()) jawabRona(s.t("Sekarang aku transparan dan nggak bisa disentuh. Kembalikan lewat notifikasi atau halamanku ya.", "I am see-through and untouchable now. Turn it back in the notification or on my page."), "senang", false); return; }
        if (n == 96) { diamkan(); Obrolan.jalan(() -> { final Gemini.Jawaban j = Luring.jawab(this, s.inggris() ? "what's my schedule" : "jadwalku apa aja", false); h.post(() -> { if (p == null || !tampil || j == null) return; mulaiTanya(); p.angka("tanyaPikir"); sampaikan(j, true); }); }); return; }
        if (n == 43) { s.tulis("kostum", Kostum.berikut(Kostum.pilihan(s))); kostum(true); return; }
        if (n >= 30 && n < 33) { batas(n == 30 ? 0 : n == 31 ? 2 : 1); return; }
        if (n >= 90 && n < 94) { String q = Musik.NAMA[n - 90]; if (q.equals(lagu())) hentikanMusik(); else if (setelMusik(q, 0) && volume() == 0) jawabRona(s.t("Musiknya sudah kusetel, tapi volume medianya masih nol.", "The music is on, but the media volume is at zero."), "bingung", false); return; }
        if (n == 12 && s.pilih("musikJoget") && lagu().isEmpty() && !laguLain && volume() > 0 && pemusik().putar("joget", 64 * 60000L / 140, true)) return; // 64 ketukan, jadi berhentinya pas di akhir bagian lagunya
        if (n == 80) { tanya(false); return; } if (n == 60) { Utama.bukaIsi(this, true); return; } if (n == 70) { Utama.bukaIsi(this, false); return; }
        if (p != null) p.angka("perintah", n);
    }
    void ukuran(int dp) { if (p != null) p.angka("ukuran", dp); }
    void ukuranKali(double k) { if (p != null) p.post(() -> Inti.panggil("sentuh", 4, 0, 0, 0, k)); }
    void coba(String judul, String tanggal, String jam) { if (p != null) try { p.teks("coba", new JSONObject().put("judul", judul).put("isi", "Tanggal: " + tanggal + "\nJam: " + jam).toString()); } catch (JSONException e) { android.util.Log.w("Rona", e); } }
    void tinggiKini(Jawaban r) { if (p != null) p.post(() -> { final String t = Math.round(Inti.panggil("persen")) + "%"; h.post(() -> r.isi(t)); }); }
    void bahasa(boolean en) { if (p != null) p.angka("perintah", en ? 21 : 20); depan(); if (menu != null) { menu.tutup(); menu = null; } }
    void lantai() { letakBerubah(); }
    void kabarBaru(String kabar) { if (p != null) p.teks("kabar", kabar); }
    void dijawab(String k) { if (p != null) p.teks("jawab", k); }
    void ditunda(String k, double at) { if (p != null) try { p.teks("nanti", new JSONObject().put("k", k).put("at", at).toString()); } catch (JSONException e) { android.util.Log.w("Rona", e); } }

    String teknis(Setelan q) { return String.format(Locale.ROOT, "%s", sebabGagal == null ? "-" : sebabGagal); }
    interface Jawaban { void isi(String t); }
    void info(Jawaban r) { if (p == null) { r.isi(""); return; } p.post(() -> { final String t = Inti.s(Inti.grafis()) + "\n" + Inti.tanya("teknis", "") + "\n" + Inti.tanya("info", ""); h.post(() -> r.isi(t)); }); }
}
