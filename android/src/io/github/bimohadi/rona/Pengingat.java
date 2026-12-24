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
    /** nomor pengingat yang hanya ada di HP ini dimulai dari sini, jauh di atas nomor issue */
    static final int LOKAL = 900001;
    private static final int KERJA = 7;
    private static final ExecutorService antre = Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "Pengingat"); t.setPriority(Thread.MIN_PRIORITY); return t; });
    private static final Handler utama = new Handler(Looper.getMainLooper());

    /** satu baris daftar */
    static final class Isi { int id; String judul, waktu, lengkap, ulang, url; boolean lewat, sudah; boolean diHp() { return id >= LOKAL; } }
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
        antre.execute(() -> { try { baca(c); kirimTertunda(c); hitungDi(c, false); } catch (RuntimeException e) { Log.w("Rona", "pengingat", e); } finally { sedang = false; utama.post(() -> { Layanan.kabarkan(); if (selesai != null) selesai.run(); }); } });
    }

    private static void baca(Context c) {
        Setelan s = new Setelan(c); HttpURLConnection k = null;
        try {
            k = (HttpURLConnection) new URL(API).openConnection(); k.setConnectTimeout(9000); k.setReadTimeout(12000); k.setRequestProperty("Accept", "application/vnd.github+json"); k.setRequestProperty("User-Agent", "Rona-Shimeji-Desktop"); String izin = Kunci.baca(s, Kunci.GITHUB); if (!izin.isEmpty()) k.setRequestProperty("Authorization", "Bearer " + izin); String et = s.isi("etag", ""); if (!et.isEmpty() && !s.isi("kabar", "").isEmpty()) k.setRequestProperty("If-None-Match", et);
            int kode = k.getResponseCode(); if (kode == 200) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; try (InputStream i = k.getInputStream()) { int n; while ((n = i.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 4 << 20) throw new IOException("terlalu besar"); } } String t = o.toString("UTF-8"); String r = ringkas(t); boolean beda = !r.equals(s.isi("kabar", "")); s.tulis("kabar", r); String e = k.getHeaderField("ETag"); s.tulis("etag", e == null ? "" : e); if (beda) kabarkan(s); }
            if (kode == 401 && !izin.isEmpty()) { Kunci.simpan(s, Kunci.GITHUB, ""); Log.w("Rona", "izin GitHub sudah tidak berlaku"); } galat = kode == 200 || kode == 304 ? 0 : kode == 403 || kode == 429 ? 2 : kode == 404 ? 3 : 1; if (galat == 0) s.waktu("kabarWaktu", System.currentTimeMillis()); else s.waktu("kabarWaktu", System.currentTimeMillis() - 10 * 60000L);
        } catch (IOException | JSONException e) { galat = 1; Log.i("Rona", "GitHub belum terbaca: " + e); } finally { if (k != null) k.disconnect(); }
    }

    /** hanya bagian yang dipakai ingat.js, supaya yang disimpan di HP tetap kecil */
    private static String ringkas(String t) throws JSONException {
        JSONArray a = new JSONArray(t), o = new JSONArray();
        for (int i = 0; i < a.length(); i++) { JSONObject q = a.getJSONObject(i); if (q.has("pull_request")) continue; JSONObject u = q.optJSONObject("user"); String b = q.optString("body", ""); if (q.isNull("body")) b = ""; if (b.length() > 4000) b = b.substring(0, 4000); o.put(new JSONObject().put("number", q.optInt("number")).put("title", q.optString("title", "")).put("body", b).put("state", q.optString("state", "open")).put("created_at", q.optString("created_at", "")).put("html_url", q.optString("html_url", "")).put("user", new JSONObject().put("login", u == null ? "" : u.optString("login", "")))); }
        return o.toString();
    }

    /** yang dari GitHub ditambah yang hanya ada di HP ini */
    static String semua(Setelan s) {
        String a = s.isi("kabar", ""), b = s.isi("lokal", "[]"); if (b.equals("[]")) return a; try { JSONArray o = a.isEmpty() ? new JSONArray() : new JSONArray(a), l = new JSONArray(b); for (int i = 0; i < l.length(); i++) o.put(l.getJSONObject(i)); return o.toString(); } catch (JSONException e) { Log.w("Rona", "catatan di HP", e); return a; }
    }
    private static void kabarkan(Setelan s) { final String t = semua(s); utama.post(() -> { if (Layanan.ini != null && !t.isEmpty()) Layanan.ini.kabarBaru(t); }); }

    // ------------------------------------------------------------------ menambah dan menutup
    interface Hasil { void selesai(boolean diGithub); }
    /** disimpan di GitHub kalau izinnya ada. Kalau tidak ada atau internetnya mati, disimpan di HP ini dan tetap berbunyi */
    static void tambah(Context c0, final String judul, final String tanggal, final String jam, final String ulang, final boolean hanyaHp, final Hasil h) {
        final Context c = c0.getApplicationContext(); antre.execute(() -> { Setelan s = new Setelan(c); boolean ada = Kunci.github(s) && !hanyaHp, jadi = false; try { String isi = isian(tanggal, jam, ulang); jadi = ada && kirimSatu(s, judul, isi); if (!jadi) { JSONArray l = new JSONArray(s.isi("lokal", "[]")); int n = LOKAL; for (int i = 0; i < l.length(); i++) n = Math.max(n, l.getJSONObject(i).getInt("number") + 1); l.put(new JSONObject().put("number", n).put("title", judul).put("body", isi).put("state", "open").put("created_at", "").put("html_url", "").put("user", new JSONObject().put("login", "Bimo-Hadi")).put("kirim", ada ? 1 : 0)); s.tulis("lokal", l.toString()); } } catch (JSONException e) { Log.w("Rona", "tambah", e); } kabarkan(s); hitungDi(c, false); final boolean q = jadi; utama.post(() -> { Layanan.kabarkan(); if (h != null) h.selesai(q); }); });
    }
    private static String isian(String tanggal, String jam, String ulang) { return "Tanggal: " + tanggal + "\nJam: " + jam + "\nUlangi: " + ulang + "\n\nTutup issue ini kalau kegiatannya sudah selesai, nanti Rona berhenti mengingatkan."; }

    private static int galatIzin; /** 0 = baik, 401 = izinnya salah, 403 atau 404 = izinnya kurang */
    static int galatIzin() { return galatIzin; }
    private static JSONObject github(Setelan s, String cara, String jalur, JSONObject badan) throws IOException, JSONException {
        HttpURLConnection k = (HttpURLConnection) new URL(dasar + jalur).openConnection(); try { k.setConnectTimeout(9000); k.setReadTimeout(15000); if (cara.equals("PATCH")) { try { k.setRequestMethod("PATCH"); } catch (java.net.ProtocolException e) { k.setRequestMethod("POST"); k.setRequestProperty("X-HTTP-Method-Override", "PATCH"); } } else k.setRequestMethod(cara); k.setRequestProperty("Authorization", "Bearer " + Kunci.baca(s, Kunci.GITHUB)); k.setRequestProperty("Accept", "application/vnd.github+json"); k.setRequestProperty("X-GitHub-Api-Version", "2022-11-28"); k.setRequestProperty("User-Agent", "Rona-Shimeji-Desktop"); if (badan != null) { byte[] b = badan.toString().getBytes(StandardCharsets.UTF_8); k.setDoOutput(true); k.setRequestProperty("Content-Type", "application/json; charset=utf-8"); k.setFixedLengthStreamingMode(b.length); k.getOutputStream().write(b); k.getOutputStream().close(); }
            int kode = k.getResponseCode(); galatIzin = kode < 300 ? 0 : kode; if (kode >= 300) { Log.w("Rona", "GitHub menolak: " + kode); return null; } ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] q = new byte[8192]; int n; try (InputStream i = k.getInputStream()) { while ((n = i.read(q)) > 0) o.write(q, 0, n); } return new JSONObject(o.toString("UTF-8")); } finally { k.disconnect(); }
    }
    static String dasar = "https://api.github.com/repos/" + REPO;
    private static boolean kirimSatu(Setelan s, String judul, String isi) { try { JSONObject o = github(s, "POST", "/issues", new JSONObject().put("title", judul).put("body", isi).put("labels", new JSONArray().put("pengingat"))); if (o == null) return false; JSONArray a = new JSONArray(s.isi("kabar", "[]").isEmpty() ? "[]" : s.isi("kabar", "[]")), r = new JSONArray(ringkas(new JSONArray().put(o).toString())); if (r.length() > 0) a.put(r.getJSONObject(0)); s.tulis("kabar", a.toString()); s.tulis("etag", ""); return true; } catch (IOException | JSONException e) { Log.i("Rona", "belum terkirim ke GitHub: " + e); return false; } }
    /** yang tadi belum terkirim karena internetnya mati, dikirim menyusul */
    private static void kirimTertunda(Context c) { Setelan s = new Setelan(c); if (!Kunci.github(s) || galat != 0) return; try { JSONArray l = new JSONArray(s.isi("lokal", "[]")), sisa = new JSONArray(); boolean ubah = false; for (int i = 0; i < l.length(); i++) { JSONObject o = l.getJSONObject(i); if (o.optInt("kirim") == 1 && kirimSatu(s, o.getString("title"), o.getString("body"))) ubah = true; else sisa.put(o); } if (ubah) { s.tulis("lokal", sisa.toString()); kabarkan(s); } } catch (JSONException e) { Log.w("Rona", "kirim", e); } }

    /** selesai atau dibatalkan. false = harus ditutup sendiri di GitHub, karena izinnya belum ada */
    static void tutup(Context c0, final int id, final Hasil h) {
        final Context c = c0.getApplicationContext(); antre.execute(() -> { Setelan s = new Setelan(c); boolean jadi = false; String mana = id >= LOKAL ? "lokal" : "kabar"; try { if (id >= LOKAL || Kunci.github(s) && github(s, "PATCH", "/issues/" + id, new JSONObject().put("state", "closed")) != null) { JSONArray a = new JSONArray(s.isi(mana, "[]")), o = new JSONArray(); for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).getInt("number") != id) o.put(a.getJSONObject(i)); s.tulis(mana, o.toString()); s.tulis("etag", ""); jadi = true; for (android.service.notification.StatusBarNotification q : c.getSystemService(NotificationManager.class).getActiveNotifications()) if (q.getTag() != null && q.getTag().startsWith(id + "@")) c.getSystemService(NotificationManager.class).cancel(q.getTag(), q.getId()); } } catch (IOException | JSONException e) { Log.i("Rona", "belum bisa ditutup: " + e); } if (jadi) { kabarkan(s); hitungDi(c, false); } final boolean q = jadi; utama.post(() -> { Layanan.kabarkan(); if (h != null) h.selesai(q); }); });
    }
    /** mencoba izin GitHub yang baru ditempel */
    static void cobaIzin(Context c0, final Gemini.Kode h) { final Setelan s = new Setelan(c0.getApplicationContext()); antre.execute(() -> { int k; try { k = github(s, "GET", "", null) != null ? Gemini.BAIK : galatIzin == 401 ? Gemini.KUNCI : Gemini.GANGGUAN; } catch (IOException | JSONException e) { k = Gemini.JARINGAN; } final int q = k; utama.post(() -> h.selesai(q, "")); }); }

    // ------------------------------------------------------------------ menghitung jadwal
    static void hitung(Context c0, boolean alarm) { final Context c = c0.getApplicationContext(); antre.execute(() -> { try { hitungDi(c, alarm); } catch (RuntimeException e) { Log.w("Rona", "jadwal", e); } utama.post(Layanan::kabarkan); }); }
    static void hitungSekarang(Context c, boolean alarm) { hitungDi(c.getApplicationContext(), alarm); utama.post(Layanan::kabarkan); }

    private static synchronized void hitungDi(Context c, boolean alarm) {
        Setelan s = new Setelan(c); String kabar = semua(s); if (kabar.isEmpty()) { terbaca = false; daftar = new ArrayList<>(); return; }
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
        String isi = isian(tanggal, jam, ulang);
        return Uri.parse(ISU + "/new").buildUpon().appendQueryParameter("labels", "pengingat").appendQueryParameter("title", judul).appendQueryParameter("body", isi).build();
    }
}
