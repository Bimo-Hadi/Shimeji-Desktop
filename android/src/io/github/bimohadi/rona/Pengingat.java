package io.github.bimohadi.rona;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Membaca kegiatan dari GitHub Issues, memasang alarm, dan memberi tahu. Waktunya dihitung oleh ingat.js yang sama dengan versi web dan Windows. */
final class Pengingat {
    static final String REPO = "Bimo-Hadi/Shimeji-Desktop", API = "https://api.github.com/repos/" + REPO + "/issues?state=open&per_page=100&creator=Bimo-Hadi", ISU = "https://github.com/" + REPO + "/issues", HALAMAN = "https://bimo-hadi.github.io/Shimeji-Desktop/";
    static final String ALARM = "io.github.bimohadi.rona.ALARM", SUDAH = "io.github.bimohadi.rona.SUDAH", NANTI = "io.github.bimohadi.rona.NANTI", GESER = "io.github.bimohadi.rona.GESER";
    private static final int KERJA = 7;
    private static final ExecutorService antre = Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "Pengingat"); t.setPriority(Thread.MIN_PRIORITY); return t; });
    private static final Handler utama = new Handler(Looper.getMainLooper());

    /** satu baris daftar */
    static final class Isi { int id; String judul, waktu, lengkap, ulang, url; boolean lewat, sudah; }
    static volatile List<Isi> daftar = new ArrayList<>();
    static volatile boolean terbaca, sedang;
    /** 0 = baik, 1 = tidak tersambung, 2 = dibatasi GitHub, 3 = repo tidak terbaca */
    static volatile int galat;
    static volatile long rajin;

    private Pengingat() { }

    static double kini() { long n = System.currentTimeMillis(); return n + TimeZone.getDefault().getOffset(n); }

    static void siapkanKanal(Context c) {
        Setelan s = new Setelan(c); NotificationManager n = c.getSystemService(NotificationManager.class);
        NotificationChannel a = new NotificationChannel(Layanan.KANAL, s.t("Rona di layar", "Rona on screen"), NotificationManager.IMPORTANCE_MIN); a.setShowBadge(false); a.setDescription(s.t("Selalu ada selama Rona tampil. Boleh disembunyikan.", "Shown while Rona is on screen. Safe to hide.")); n.createNotificationChannel(a);
        NotificationChannel b = new NotificationChannel(Layanan.KANAL_INGAT, s.t("Pengingat", "Reminders"), NotificationManager.IMPORTANCE_HIGH); b.setSound(Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + c.getPackageName() + "/" + R.raw.lonceng), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()); b.enableVibration(true); b.setVibrationPattern(new long[]{0, 140, 120, 140}); b.setDescription(s.t("Kegiatanmu dari GitHub, waktu Rona tidak kelihatan.", "Your plans from GitHub, while Rona is not visible.")); b.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); n.createNotificationChannel(b);
        NotificationChannel k = new NotificationChannel(Layanan.KANAL_KERAS, s.t("Pengingat, tetap bunyi", "Reminders, always ring"), NotificationManager.IMPORTANCE_HIGH); k.setSound(b.getSound(), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()); k.enableVibration(true); k.setVibrationPattern(new long[]{0, 140, 120, 140}); k.setDescription(s.t("Dipakai kalau pilihan tetap bunyi walau HP dibisukan dinyalakan.", "Used when always ring is turned on.")); k.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); n.createNotificationChannel(k);
    }

    // ------------------------------------------------------------------ membaca GitHub
    static void segarBilaLama(Context c, int menit) { long n = System.currentTimeMillis(), u = new Setelan(c).waktu("kabarWaktu"); if (n < rajin) menit = Math.min(menit, 1); if (n - u > menit * 60000L - 5000 || n < u) segar(c, null); }

    static void segar(Context c0, Runnable selesai) {
        final Context c = c0.getApplicationContext(); if (sedang) { if (selesai != null) utama.post(selesai); return; } sedang = true;
        antre.execute(() -> { try { baca(c); hitungDi(c, false); } catch (RuntimeException e) { Log.w("Rona", "pengingat", e); } finally { sedang = false; utama.post(() -> { Layanan.kabarkan(); if (selesai != null) selesai.run(); }); } });
    }

    private static void baca(Context c) {
        Setelan s = new Setelan(c); HttpURLConnection k = null;
        try {
            k = (HttpURLConnection) new URL(API).openConnection(); k.setConnectTimeout(9000); k.setReadTimeout(12000); k.setRequestProperty("Accept", "application/vnd.github+json"); k.setRequestProperty("User-Agent", "Rona-Shimeji-Desktop"); String et = s.isi("etag", ""); if (!et.isEmpty() && !s.isi("kabar", "").isEmpty()) k.setRequestProperty("If-None-Match", et);
            int kode = k.getResponseCode(); if (kode == 200) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; try (InputStream i = k.getInputStream()) { int n; while ((n = i.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 4 << 20) throw new IOException("terlalu besar"); } } String t = o.toString("UTF-8"); String r = ringkas(t); boolean beda = !r.equals(s.isi("kabar", "")); s.tulis("kabar", r); String e = k.getHeaderField("ETag"); s.tulis("etag", e == null ? "" : e); if (beda) utama.post(() -> { if (Layanan.ini != null) Layanan.ini.kabarBaru(r); }); }
            galat = kode == 200 || kode == 304 ? 0 : kode == 403 || kode == 429 ? 2 : kode == 404 ? 3 : 1; if (galat == 0) s.waktu("kabarWaktu", System.currentTimeMillis()); else s.waktu("kabarWaktu", System.currentTimeMillis() - 10 * 60000L);
        } catch (IOException | JSONException e) { galat = 1; Log.i("Rona", "GitHub belum terbaca: " + e); } finally { if (k != null) k.disconnect(); }
    }

    /** hanya bagian yang dipakai ingat.js, supaya yang disimpan di HP tetap kecil */
    private static String ringkas(String t) throws JSONException {
        JSONArray a = new JSONArray(t), o = new JSONArray();
        for (int i = 0; i < a.length(); i++) { JSONObject q = a.getJSONObject(i); if (q.has("pull_request")) continue; JSONObject u = q.optJSONObject("user"); String b = q.optString("body", ""); if (q.isNull("body")) b = ""; if (b.length() > 4000) b = b.substring(0, 4000); o.put(new JSONObject().put("number", q.optInt("number")).put("title", q.optString("title", "")).put("body", b).put("state", q.optString("state", "open")).put("created_at", q.optString("created_at", "")).put("html_url", q.optString("html_url", "")).put("user", new JSONObject().put("login", u == null ? "" : u.optString("login", "")))); }
        return o.toString();
    }

    // ------------------------------------------------------------------ menghitung jadwal
    static void hitung(Context c0, boolean alarm) { final Context c = c0.getApplicationContext(); antre.execute(() -> { try { hitungDi(c, alarm); } catch (RuntimeException e) { Log.w("Rona", "jadwal", e); } utama.post(Layanan::kabarkan); }); }
    static void hitungSekarang(Context c, boolean alarm) { hitungDi(c.getApplicationContext(), alarm); utama.post(Layanan::kabarkan); }

    private static synchronized void hitungDi(Context c, boolean alarm) {
        Setelan s = new Setelan(c); String kabar = s.isi("kabar", ""); if (kabar.isEmpty()) { terbaca = false; daftar = new ArrayList<>(); return; }
        try {
            Inti.siapkan(c.getAssets()); double now = kini(); JSONObject seen = new JSONObject(s.isi("lihat", "{}")); JSONObject q = new JSONObject().put("kabar", kabar).put("now", now).put("ok", new JSONArray(s.isi("ok", "[]"))).put("lihat", seen).put("en", s.inggris());
            String t = Inti.s(Inti.jadwal(Inti.b(q.toString()))); if (t == null) return; JSONObject r = new JSONObject(t); if (r.has("galat")) return;
            List<Isi> l = new ArrayList<>(); JSONArray a = r.getJSONArray("list"); for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); Isi x = new Isi(); x.id = o.getInt("id"); x.judul = o.getString("judul"); x.waktu = o.getString("waktu"); x.lengkap = o.getString("lengkap"); x.ulang = o.optString("ulang", ""); x.url = o.optString("url", ""); x.lewat = o.optInt("lewat") == 1; x.sudah = o.optInt("sudah") == 1; l.add(x); } daftar = l; terbaca = true;
            double next = r.getDouble("next"); JSONArray due = r.getJSONArray("due");
            if (due.length() > 0) next = ingatkan(c, s, due, seen, now, next);
            pasangAlarm(c, next, now);
        } catch (JSONException e) { Log.w("Rona", "jadwal tidak terbaca", e); }
    }

    /** kalau Rona sedang kelihatan, dia sendiri yang menancapkan papan. Kalau tidak, notifikasi yang berbunyi */
    private static double ingatkan(Context c, Setelan s, JSONArray due, JSONObject seen, double now, double next) throws JSONException {
        Layanan l = Layanan.ini; if (l != null && l.kelihatan()) { double t = now + 5 * 60000; return next == 0 || t < next ? t : next; }
        NotificationManager n = c.getSystemService(NotificationManager.class);
        for (int i = 0; i < Math.min(due.length(), 5); i++) { JSONObject d = due.getJSONObject(i); String k = d.getString("k"); int kali = seen.optJSONObject(k) == null ? 0 : seen.getJSONObject(k).optInt("n"); n.notify(k, 2, notif(c, s, d, k)); double at = now + 5 * 60000; seen.put(k, new JSONObject().put("n", kali + 1).put("at", at)); if (kali < 2 && (next == 0 || at < next)) next = at; }
        s.tulis("lihat", rapikan(seen, now).toString()); utama.post(() -> { if (new Setelan(c).pilih("keluar") && Layanan.izin(c)) Layanan.perintah(c, Layanan.INGAT); }); return next;
    }

    private static Notification notif(Context c, Setelan s, JSONObject d, String k) throws JSONException {
        PendingIntent buka = PendingIntent.getActivity(c, k.hashCode(), new Intent(c, Utama.class).setData(Uri.parse("rona:" + k)), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        boolean bunyi = !s.ada(Setelan.TANPA_BUNYI); Notification.Builder b = new Notification.Builder(c, s.pilih("tetapBunyi") ? Layanan.KANAL_KERAS : Layanan.KANAL_INGAT).setSmallIcon(R.drawable.kecil).setColor(0xff2f72e6).setContentTitle(d.getString("judul")).setContentText(d.getString("waktu")).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(buka).setShowWhen(true).setDeleteIntent(siar(c, GESER, k));
        if (!bunyi) b.setGroup("sepi" + k).setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY);
        b.addAction(new Notification.Action.Builder(null, s.t("Sudah", "Done"), siar(c, SUDAH, k)).build()); b.addAction(new Notification.Action.Builder(null, s.t("10 menit lagi", "In 10 minutes"), siar(c, NANTI, k)).build()); return b.build();
    }
    private static PendingIntent siar(Context c, String a, String k) { return PendingIntent.getBroadcast(c, 0, new Intent(c, Penerima.class).setAction(a).setData(Uri.parse("rona:" + k)).putExtra("k", k), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

    private static void pasangAlarm(Context c, double next, double now) {
        AlarmManager a = c.getSystemService(AlarmManager.class); PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Penerima.class).setAction(ALARM), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); if (next <= 0) { a.cancel(p); return; }
        long t = System.currentTimeMillis() + Math.max((long) (next - now), 1000); new Setelan(c).waktu("alarm", t);
        try { if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) { a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); return; } } catch (SecurityException e) { Log.w("Rona", e); }
        a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p);
    }

    static void pasangKerja(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class); if (j.getPendingJob(KERJA) != null) return;
        j.schedule(new JobInfo.Builder(KERJA, new ComponentName(c, Kerja.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(30 * 60000L).setPersisted(true).build());
    }

    // ------------------------------------------------------------------ jawaban
    static void sudah(Context c, String k, boolean dariNotif) {
        Setelan s = new Setelan(c); try { JSONArray a = new JSONArray(s.isi("ok", "[]")), o = new JSONArray(); int mulai = Math.max(a.length() - 199, 0); for (int i = mulai; i < a.length(); i++) if (!k.equals(a.getString(i))) o.put(a.getString(i)); o.put(k); s.tulis("ok", o.toString()); } catch (JSONException e) { s.tulis("ok", "[]"); }
        c.getSystemService(NotificationManager.class).cancel(k, 2); if (dariNotif && Layanan.ini != null) Layanan.ini.dijawab(k); hitung(c, false);
    }
    static void tunda(Context c, String k, int menit) {
        Setelan s = new Setelan(c); double at = kini() + menit * 60000.0; try { JSONObject o = new JSONObject(s.isi("lihat", "{}")); o.put(k, new JSONObject().put("n", 0).put("at", at)); s.tulis("lihat", o.toString()); } catch (JSONException e) { s.tulis("lihat", "{}"); }
        c.getSystemService(NotificationManager.class).cancel(k, 2); if (Layanan.ini != null) Layanan.ini.ditunda(k, at); hitung(c, false);
    }
    /** catatan Rona sendiri: pengingat mana yang sudah berapa kali ditunjukkan */
    static void lihat(Context c, JSONObject baru) { Setelan s = new Setelan(c); try { JSONObject o = new JSONObject(s.isi("lihat", "{}")); for (java.util.Iterator<String> i = baru.keys(); i.hasNext(); ) { String k = i.next(); o.put(k, baru.get(k)); } String t = rapikan(o, kini()).toString(); if (!t.equals(s.isi("lihat", "{}"))) { s.tulis("lihat", t); hitung(c, false); } } catch (JSONException e) { s.tulis("lihat", "{}"); } }
    private static JSONObject rapikan(JSONObject o, double now) throws JSONException { JSONObject r = new JSONObject(); for (java.util.Iterator<String> i = o.keys(); i.hasNext(); ) { String k = i.next(); JSONObject q = o.optJSONObject(k); if (q != null && q.optDouble("at") > now - 3 * 864e5) r.put(k, q); } return r; }

    /** alamat formulir GitHub yang sudah terisi, sama dengan yang dibuat halaman webnya */
    static Uri alamat(String judul, String tanggal, String jam, String ulang) {
        String isi = "Tanggal: " + tanggal + "\nJam: " + jam + "\nUlangi: " + ulang + "\n\nTutup issue ini kalau kegiatannya sudah selesai, nanti Rona berhenti mengingatkan.";
        return Uri.parse(ISU + "/new").buildUpon().appendQueryParameter("labels", "pengingat").appendQueryParameter("title", judul).appendQueryParameter("body", isi).build();
    }
}
