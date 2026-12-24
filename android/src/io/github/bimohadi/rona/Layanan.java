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
import android.media.MediaPlayer;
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
    static final String TAMPIL = "tampil", SEMBUNYI = "sembunyi", TUTUP = "tutup", MENU = "menu", INGAT = "ingat", BUKA = "buka", TANYA = "tanya";
    static final String KANAL = "rona", KANAL_INGAT = "pengingat", KANAL_KERAS = "pengingat-keras";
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
        terang = new Penerang(); IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_USER_PRESENT); f.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED); f.addAction(Intent.ACTION_TIMEZONE_CHANGED); f.addAction(Intent.ACTION_TIME_CHANGED); registerReceiver(terang, f);
        Inti.siapkan(getAssets()); zona(); layarMati = !getSystemService(PowerManager.class).isInteractive(); terkunci = getSystemService(KeyguardManager.class).isKeyguardLocked(); if (terkunci) h.postDelayed(cekLagi, 700);
        if (!izin(this)) { sebabGagal = null; h.post(this::stopSelf); return; }
        siapkanJendela(); p = new Panggung(this); if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) uji(); hemat(); p.mulai(this::atur); intip(); h.postDelayed(rutin, 60000);
    }

    @Override public int onStartCommand(Intent i, int f, int id) {
        depan(); String a = i == null || i.getAction() == null ? TAMPIL : i.getAction();
        if (!izin(this)) { stopSelf(); return START_NOT_STICKY; }
        switch (a) {
            case SEMBUNYI: s.aktif(false); pulang = false; break;
            case TUTUP: s.aktif(false); pulang = false; tutupSemua(); return START_NOT_STICKY;
            case MENU: s.aktif(true); h.postDelayed(this::bukaMenu, tampil ? 0 : 900); break;
            case TANYA: s.aktif(true); h.postDelayed(() -> tanya(false), tampil ? 0 : 1200); break;
            case INGAT: if (!s.aktif() && s.pilih("keluar")) pulang = true; break;
            default: if (i != null || s.aktif()) s.aktif(true); else { stopSelf(); return START_NOT_STICKY; } pulang = false;
        }
        segarkan(); if (!s.aktif() && !pulang) tutupSemua(); Ubin.perbarui(this); kabarkan(); return START_STICKY;
    }

    // jendela Rona dipasang lebih dulu, tersembunyi. Jendela yang dipasang belakangan berada di atasnya, jadi menunya tidak pernah tertutup Rona
    private void siapkanJendela() { for (int i = 0; i < 6; i++) if (j[i] == null) { j[i] = new Jendela(kj, wm, i, this); j[i].pasang(); } }

    // alat uji hanya ada di APK percobaan, tidak ikut di APK yang dibagikan
    private void uji() { try { Class.forName("io.github.bimohadi.rona.Uji").getMethod("pasang", Layanan.class, Panggung.class).invoke(null, this, p); } catch (ReflectiveOperationException e) { android.util.Log.i("Rona", "tanpa alat uji"); } }
    private void tutupSemua() { berakhir = true; segarkan(); h.postDelayed(this::stopSelf, 120); }

    @Override public void onDestroy() {
        ini = null; h.removeCallbacksAndMessages(null); if (menu != null) menu.tutup(); if (terang != null) unregisterReceiver(terang); getSystemService(DisplayManager.class).unregisterDisplayListener(this);
        if (p != null) { p.akhiri(); p = null; } for (Jendela q : j) if (q != null) q.buang(); if (pengintip != null) try { wm.removeViewImmediate(pengintip); } catch (RuntimeException e) { /* sudah tidak ada */ }
        if (lonceng != null) { lonceng.release(); lonceng = null; } pembaca.shutdown(); diamkan(); Suara.lepasMesin(); if (Tanya.ini != null) Tanya.ini.finish(); Ubin.perbarui(this); kabarkan(); super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }

    private PendingIntent niat(String a, int k) { return PendingIntent.getForegroundService(this, k, new Intent(this, Layanan.class).setAction(a), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

    private void depan() {
        PendingIntent u = PendingIntent.getActivity(this, 0, new Intent(this, Utama.class), PendingIntent.FLAG_IMMUTABLE); boolean t = s.aktif() || pulang;
        Notification.Builder b = new Notification.Builder(this, KANAL).setSmallIcon(R.drawable.kecil).setColor(0xff2f72e6).setContentTitle(t ? s.t("Rona ada di layarmu", "Rona is on your screen") : s.t("Rona sedang sembunyi", "Rona is hiding")).setContentText(s.t("Tekan lama Rona untuk membuka menunya", "Press and hold Rona to open her menu")).setContentIntent(u).setOngoing(true).setShowWhen(false);
        b.addAction(new Notification.Action.Builder(null, s.t("Menu", "Menu"), niat(MENU, 1)).build()); b.addAction(new Notification.Action.Builder(null, s.t("Sembunyikan", "Hide"), niat(SEMBUNYI, 2)).build());
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(1, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, b.build()); } catch (RuntimeException e) { android.util.Log.w("Rona", "notifikasi layanan ditolak", e); }
    }

    // ------------------------------------------------------------------ kapan Rona terlihat
    void segarkan() {
        boolean v = !berakhir && siap && sebabGagal == null && izin(this) && !layarMati && !terkunci && (s.aktif() || pulang) && !(layarPenuh && s.pilih("layarPenuh"));
        if (v == tampil || p == null) return; tampil = v;
        if (v) { kibor = 0; letakBerubah(); p.jalan(true); p.muncul(); h.removeCallbacks(cekKibor); h.post(cekKibor); } else { if (menu != null) menu.tutup(); if (layarMati || terkunci) p.jalan(false); else { p.sembunyi(); p.jalan(false); } }
        if (v) h.postDelayed(cekPulang, 2500); else { diamkan(); if (Tanya.ini != null) Tanya.ini.finish(); } kabarkan();
    }
    boolean kelihatan() { return tampil; }

    // keluar sebentar untuk mengingatkan, lalu sembunyi lagi
    private final Runnable cekPulang = new Runnable() { @Override public void run() { if (!pulang || p == null) return; p.post(() -> { final boolean perlu = Inti.panggil("perlu") > 0; h.post(() -> { if (!pulang) return; if (perlu) h.postDelayed(cekPulang, 1500); else { pulang = false; segarkan(); if (!s.aktif()) tutupSemua(); } }); }); } };

    private final class Penerang extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            String a = String.valueOf(i.getAction());
            switch (a) {
                case Intent.ACTION_SCREEN_OFF: case Intent.ACTION_SCREEN_ON: case Intent.ACTION_USER_PRESENT: cekLayar(); break;
                case PowerManager.ACTION_POWER_SAVE_MODE_CHANGED: hemat(); break;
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
    private void hemat() { if (p != null) p.hemat(getSystemService(PowerManager.class).isPowerSaveMode()); }
    static void zona() { long n = System.currentTimeMillis(); Inti.zona(TimeZone.getDefault().getOffset(n)); }

    private final Runnable rutin = new Runnable() { @Override public void run() {
        h.postDelayed(this, 60000); zona(); if (!izin(Layanan.this)) { stopSelf(); return; } cekLayar(); Pengingat.segarBilaLama(Layanan.this, 15);
        // benang gambar macet lama: mulai ulang prosesnya, layanan ini dihidupkan lagi oleh Android
        if (tampil && p != null && siap && System.nanoTime() - p.detak > 25e9) { android.util.Log.e("Rona", "benang gambar macet"); android.os.Process.killProcess(android.os.Process.myPid()); }
    } };

    // ------------------------------------------------------------------ ukuran layar
    private String atur() {
        try {
            JSONObject o = letak(); boolean tab = Math.min(o.getInt("w"), o.getInt("h")) / o.getDouble("d") >= 600; int bit = s.bit();
            o.put("en", s.inggris()).put("f", bit).put("tinggi", s.tinggi() > 0 ? s.tinggi() : o.getInt("dasar")).put("x", s.letak()).put("papan", tab ? 230 : 185).put("lahir", 1);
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
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); if (menu != null) menu.tutup(); letakBerubah(); }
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
    private final Runnable cekKibor = new Runnable() { @Override public void run() { h.removeCallbacks(this); if (!tampil || dibaca || ini != Layanan.this) return; dibaca = true; pembaca.execute(() -> { final int k = bacaKibor(); h.post(() -> { dibaca = false; if (!tampil) return; if (k != kibor) { kibor = k; letakBerubah(); } if (tanyaKibor != null) h.postDelayed(cekKibor, 450); }); }); } };

    private void penuh(boolean v) { if (v == layarPenuh) return; layarPenuh = v; h.removeCallbacks(tunda); h.postDelayed(tunda, v ? 250 : 500); }
    private final Runnable tunda = this::segarkan;

    // ------------------------------------------------------------------ permintaan dari benang gambar
    @Override public void siap() { h.post(() -> { siap = true; sebabGagal = null; letakBerubah(); segarkan(); }); }
    @Override public void gagal(String sebab) { h.post(() -> { sebabGagal = sebab == null ? "?" : sebab; s.tulis("galat", sebabGagal); segarkan(); kabarkan(); stopSelf(); }); }
    @Override public void buka(int i, int x, int y, int w, int t) { h.post(() -> { if (p == null || berakhir && !tampil) return; if (j[i] == null) j[i] = new Jendela(kj, wm, i, this); j[i].tembus(tembus, alfa); j[i].buka(x, y, w, t); }); }
    @Override public void tutup(int i) { h.post(() -> { if (j[i] != null) j[i].tutup(); else if (p != null) p.jendelaBebas(i); }); }
    @Override public Panggung panggung() { return p; }
    @Override public void ditolak(RuntimeException e) { android.util.Log.w("Rona", "jendela ditolak", e); if (!izin(this)) stopSelf(); }

    @Override public void kabari(String apa, String isi) { h.post(() -> { switch (apa) {
        case "keadaan": try { JSONObject o = new JSONObject(isi); int f = o.getInt("f"); s.bit(f); s.tinggi(o.getInt("h")); s.letak((float) o.getDouble("x")); JSONObject l = o.optJSONObject("lihat"); if (l != null && l.length() > 0) Pengingat.lihat(this, l); kabarkan(); } catch (JSONException e) { android.util.Log.w("Rona", e); } break;
        case "jawab": Pengingat.sudah(this, isi, false); break;
        case "tanya": if (isi.equals("kirim")) { if (Tanya.ini != null) Tanya.ini.cukup(); } else if (isi.equals("lanjut")) tanya(diketik, true); else diamkan(); break;
        case "ucap": if (s.pilih("bacaBalon") && suara == null && Tanya.ini == null) bacaBiasa(isi); break;
        case "ulang": s.tulis("galat", isi); if (menu != null) menu.tutup(); for (Jendela q : j) if (q != null) q.buang(); for (int i = 0; i < j.length; i++) j[i] = null; siap = tampil = false; siapkanJendela(); break;
        default: } }); }

    private MediaPlayer lonceng;
    @Override public void bunyi(int n) { h.post(() -> { try { if (lonceng != null) lonceng.release(); boolean t = s.pilih("tetapBunyi"); lonceng = MediaPlayer.create(this, R.raw.lonceng, new AudioAttributes.Builder().setUsage(t ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(), 0); if (lonceng != null) { lonceng.setOnCompletionListener(m -> { m.release(); if (lonceng == m) lonceng = null; }); lonceng.start(); } if (n == 0) getar(2); } catch (RuntimeException e) { android.util.Log.w("Rona", e); } }); }
    @Override public void getar(int k) { h.post(() -> { Vibrator v = getSystemService(Vibrator.class); if (v == null || !v.hasVibrator()) return; try { v.vibrate(k == 2 ? VibrationEffect.createWaveform(new long[]{0, 90, 120, 90}, -1) : VibrationEffect.createOneShot(k == 1 ? 26 : 14, k == 1 ? 120 : 70)); } catch (RuntimeException e) { android.util.Log.w("Rona", e); } }); }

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
    private void tembus(boolean v) { if (tembus == v) return; tembus = v; h.removeCallbacks(pudar); pudar.run(); }
    private final Runnable pudar = new Runnable() { @Override public void run() { float t = tembus ? BENING : 1; alfa = Math.abs(t - alfa) < 0.11f ? t : alfa + Math.signum(t - alfa) * 0.1f; for (Jendela q : j) if (q != null) q.tembus(tembus || alfa < 1, alfa); if (p != null) p.angka("bening", alfa); if (alfa != t) h.postDelayed(this, 28); } };

    // ------------------------------------------------------------------ tanya jawab dengan Gemini
    private Suara suara; private int alas; private boolean diketik;
    void tanya(boolean ketik) { tanya(ketik, false); }
    /** lanjut = Rona tadi bertanya balik, jadi mikrofonnya menyala lagi untuk jawaban Bimo. Kalau Bimo diam, kartunya menutup sendiri */
    private void tanya(boolean ketik, boolean lanjut) {
        if (!Kunci.ada(s)) { Utama.bukaTanya(this); return; } if (!tampil || Tanya.ini != null) return; diamkan();
        try { startActivity(new Intent(this, Tanya.class).putExtra("ketik", ketik).putExtra("lanjut", lanjut).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); } catch (RuntimeException e) { android.util.Log.w("Rona", "kartu pertanyaan", e); }
    }
    /** Rona berdiri di atas kartu pertanyaan setinggi ini dari bawah layar, 0 = kembali ke lantai */
    void alas(int px) { if (px == alas) return; alas = px; letakBerubah(); }
    void dengar(boolean suaranya) { if (p != null) p.angka("tanyaMulai", suaranya ? 1 : 0); }
    void mik(float v) { if (p != null) p.angka("tanyaMik", v); }
    void batalTanya() { Gemini.batal(); if (p != null) p.angka("tanyaBatal"); }
    private void diamkan() { Gemini.batal(); Suara q = suara; suara = null; if (q != null) q.diam(); }

    void proses(byte[] wav, String tulisan) {
        diamkan(); if (p == null) return; diketik = wav == null; p.angka("tanyaPikir"); Gemini.tanya(this, wav, tulisan, j -> { if (p == null || !tampil) return; if (j.kode != Gemini.BAIK) { jawabRona(keluhan(j.kode), "sedih", false); return; }
            if (j.hapus.isEmpty()) { sampaikan(j); return; } final int[] sisa = {j.hapus.size(), 0}; // dihapus dulu, baru dijawab, supaya jawabannya tidak bohong kalau gagal
            for (int n : j.hapus) Pengingat.tutup(this, n, ok -> { if (!ok) sisa[1]++; if (--sisa[0] > 0) return; if (sisa[1] > 0) { j.teks = j.catat.isEmpty() ? s.t("Belum bisa kuhapus. Coba tekan Selesai di halamanku ya.", "I could not remove it. Please press Done on my page.") : s.t("Yang baru sudah kucatat, tapi yang lama belum bisa kuhapus. Tekan Selesai di halamanku ya.", "The new one is saved, but I could not remove the old one. Please press Done on my page."); j.suasana = "sedih"; } sampaikan(j); }); });
    }
    private void sampaikan(final Gemini.Jawaban j) {
        if (p == null || !tampil) return; final JSONObject papan = catat(j); String m = s.isi("suara", "gemini"); boolean bunyi = !m.equals("diam") && volume() > 0; jawabRona(j.teks, j.suasana, bunyi, papan, j.lanjut); if (!bunyi) return; final Suara q = suara = pemutar();
        if (m.equals("hp")) Suara.hp(this, j.teks, s.inggris(), q); else Gemini.bacakan(this, j.teks, j.suasana, q, (kode, r) -> { if (kode != Gemini.BAIK && suara == q) Suara.hp(this, j.teks, s.inggris(), q); });
    }
    private int volume() { return getSystemService(android.media.AudioManager.class).getStreamVolume(android.media.AudioManager.STREAM_MUSIC); }
    private String keluhan(int k) { switch (k) {
        case Gemini.KUNCI: return s.t("Kunci Gemini-nya ditolak Google. Cek lagi di halaman pengaturanku ya.", "Google rejected the Gemini key. Please check it on my settings page.");
        case Gemini.JARINGAN: return s.t("Internetnya belum nyambung. Coba lagi sebentar lagi ya.", "No internet right now. Please try again in a moment.");
        case Gemini.JATAH: return s.t("Jatah gratis Gemini hari ini habis. Besok siang penuh lagi.", "Today's free Gemini quota is used up. It refills tomorrow.");
        case Gemini.DITOLAK: return s.t("Yang itu nggak bisa dijawab Gemini. Coba tanya yang lain ya.", "Gemini could not answer that one. Try asking something else.");
        default: return s.t("Gemini lagi gangguan. Coba tanya lagi ya.", "Gemini is having trouble. Please ask again."); } }
    /** pengingat yang diminta lewat suara. Yang pertama ditunjukkan di papan kayunya sesudah Rona selesai bicara, supaya kelihatan kalau salah dengar */
    private JSONObject catat(Gemini.Jawaban j) {
        JSONObject papan = null;
        for (String[] q : j.catat) { Pengingat.tambah(this, q[0], q[1], q[2], q[3], !q[4].isEmpty(), null); if (papan == null) try { papan = new JSONObject().put("judul", q[0]).put("isi", "Tanggal: " + q[1] + "\nJam: " + q[2] + "\nUlangi: " + q[3]); } catch (JSONException e) { android.util.Log.w("Rona", e); } } return papan;
    }
    private void jawabRona(String t, String suasana, boolean bunyi) { jawabRona(t, suasana, bunyi, null, false); }
    private void jawabRona(String t, String suasana, boolean bunyi, JSONObject papan, boolean lanjut) { if (p != null) try { p.teks("tanyaJawab", new JSONObject().put("t", t).put("s", suasana).put("suara", bunyi ? 1 : 0).put("papan", papan).put("lanjut", lanjut ? 1 : 0).toString()); } catch (JSONException e) { android.util.Log.w("Rona", e); } }
    private Suara pemutar() {
        final Suara[] w = new Suara[1]; return w[0] = new Suara(this, new Suara.Pendengar() {
            @Override public void mulut(float keras, float detik, float lama) { if (p != null) p.angka("tanyaSuara", keras, detik, lama); }
            @Override public void habis(boolean berbunyi) { if (suara == w[0]) suara = null; if (p != null) p.angka("tanyaHabis", berbunyi ? 1 : 0); } });
    }
    /** balon biasa dan pengingat ikut dibacakan, memakai suara bawaan HP supaya jatah Gemini tidak terpakai */
    private void bacaBiasa(String t) { if (volume() == 0) return; Suara q = suara = pemutar(); Suara.hp(this, t.replaceAll("[~*]", ""), s.inggris(), q); }
    void contohSuara() { if (p == null || !tampil) return; diamkan(); String t = s.t("Halo Bimo! Ini suaraku. Mau tanya apa hari ini?", "Hi Bimo! This is my voice. What would you like to ask today?"); jawabRona(t, "semangat", true); final Suara q = suara = pemutar(); if (s.isi("suara", "gemini").equals("hp") || !Kunci.ada(s)) Suara.hp(this, t, s.inggris(), q); else Gemini.bacakan(this, t, "semangat", q, (kode, r) -> { if (kode != Gemini.BAIK && suara == q) Suara.hp(this, t, s.inggris(), q); }); }

    // ------------------------------------------------------------------ menu
    private boolean membuka;
    void bukaMenu() { if (!tampil || p == null || membuka || menu != null && menu.terbuka()) return; sopan = false; tembus(false); if (menu == null) menu = new Menu(kj, wm, this, s); membuka = true; p.angka("menunya", 1); bukaMenu(0); }
    /** menunya baru dipasang sesudah jendela Rona siap, supaya selalu berada di atasnya */
    private void bukaMenu(final int n) {
        if (!tampil || p == null) { membuka = false; return; } p.post(() -> { final boolean siap = n > 45 || Inti.panggil("siapMenu") > 0; final String[] k = siap ? Inti.tanya("kotak", "").split(",") : null; h.post(() -> { if (!siap) { h.postDelayed(() -> bukaMenu(n + 1), 16); return; } membuka = false; if (!tampil || menu == null) { menuTertutup(); return; }
            DisplayMetrics m = new DisplayMetrics(); layar.getRealMetrics(m); Rect r = tepi(m); int d = Math.round(4 * m.density); Rect aman = new Rect(r.left + d, r.top, m.widthPixels - r.right - d, m.heightPixels - r.bottom), badan = null; try { badan = new Rect(Integer.parseInt(k[0]), Integer.parseInt(k[1]), Integer.parseInt(k[2]), Integer.parseInt(k[3])); } catch (RuntimeException e) { /* belum pernah digambar */ } menu.buka(aman, badan, s.bit()); }); });
    }
    void menuTertutup() { if (p != null) p.angka("menunya", 0); }

    /** nomor perintah sama dengan versi Windows */
    void suruh(int n) {
        if (n == 50) { s.aktif(false); pulang = false; segarkan(); tutupSemua(); return; }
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
