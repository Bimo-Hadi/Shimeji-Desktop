package io.github.bimohadi.rona;

import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Suara pengingat: Rona menyebut kegiatannya, lalu huskynya menyahut. Suaranya direkam lebih dulu selagi ada internet dan disimpan di HP ini,
 *  jadi waktu pengingatnya bunyi tidak perlu menunggu dan tidak butuh internet. Kalau rekamannya belum ada, dipakai suara bawaan HP. */
final class Ucapan {
    /** r = yang dibacakan Rona, h = yang dibacakan huskynya, tulis = yang tampil di balon Rona */
    static final class Isi { final String r, h, tulis; Isi(String r, String h, String tulis) { this.r = r; this.h = h; this.tulis = tulis; } }
    interface Pendengar { void mulai(Isi i); /** siapa: 0 = Rona, 1 = husky */ void mulut(float keras, int siapa); void habis(); }
    private static final int SEHARI = 6, TERDEKAT = 4; private static final long JAUH = 36 * 3600000L; // paling banyak 6 rekaman Gemini sehari, untuk 4 pengingat terdekat dalam 36 jam
    private static final ExecutorService kerja = Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "Ucapan"); t.setPriority(Thread.MIN_PRIORITY); t.setDaemon(true); return t; });
    private static final Handler utama = new Handler(Looper.getMainLooper());
    private static final Map<String, Long> terakhir = new HashMap<>(); private static Suara kini; private static String kunciKini = ""; private static Isi isiKini; private static Pendengar penonton; private static volatile CountDownLatch sibuk; private static volatile boolean antre; private static volatile long gagal;
    private Ucapan() { }

    // ------------------------------------------------------------------ kalimatnya
    private static final String[] KINI = {"{n}, waktunya {j}! Jadwalnya jam {t}.", "Halo {n}! Jam {t} ada {j}. Yuk, siap-siap!", "{n}, jam {t} ada {j}. Jangan sampai lupa ya!"}, KINI_E = {"{n}, it is time for {j}! It is scheduled at {t}.", "Hi {n}! At {t} you have {j}. Let's get ready!", "{n}, {j} is at {t}. Do not forget!"},
        HARI = {"{n}, hari ini ada {j}. Jangan sampai lupa ya!", "Halo {n}! Hari ini waktunya {j}."}, HARI_E = {"{n}, you have {j} today. Do not forget!", "Hi {n}! Today is the day for {j}."},
        BESOK = {"{n}, besok jam {t} ada {j}. Siap-siap ya!", "Halo {n}! Besok jam {t} ada {j}. Jangan lupa ya!"}, BESOK_E = {"{n}, tomorrow at {t} you have {j}. Get ready!", "Hi {n}! {j} is tomorrow at {t}. Do not forget!"}, BESOKH = {"{n}, besok ada {j}. Siap-siap ya!"}, BESOKH_E = {"{n}, you have {j} tomorrow. Get ready!"},
        SAHUT = {"Guk guk! Jangan sampai telat ya!", "Guk! Ayo, aku temani!", "Guk guk! Semangat, {n}!", "Guk! Kamu pasti bisa!"}, SAHUT_E = {"Woof woof! Don't be late!", "Woof! Come on, I will go with you!", "Woof woof! You can do it, {n}!", "Woof! I believe in you!"}, SAHUTB = {"Guk! Tidurnya jangan malam-malam ya!", "Guk guk! Aku ikut semangat!"}, SAHUTB_E = {"Woof! Do not stay up too late!", "Woof woof! I am excited too!"};
    /** w = waktunya sebagai jam dinding, sama dengan jadwal.js */
    static Isi susun(Setelan s, String judul, double w, boolean jam, boolean besok) {
        boolean en = s.inggris(); Calendar k = Calendar.getInstance(TimeZone.getTimeZone("UTC")); k.setTimeInMillis((long) w); int a = k.get(Calendar.HOUR_OF_DAY), b = k.get(Calendar.MINUTE); String j = judul.trim(); if (j.length() > 80) j = j.substring(0, 80).trim();
        if (j.length() > 1 && Character.isUpperCase(j.charAt(0)) && Character.isLowerCase(j.charAt(1))) j = j.substring(0, 1).toLowerCase(Locale.ROOT) + j.substring(1); int n = Math.abs(judul.hashCode() % 997); String[] q = besok ? jam ? en ? BESOK_E : BESOK : en ? BESOKH_E : BESOKH : jam ? en ? KINI_E : KINI : en ? HARI_E : HARI, h = besok ? en ? SAHUTB_E : SAHUTB : en ? SAHUT_E : SAHUT;
        String p = q[n % q.length].replace("{n}", Nama.satu(s, Nama.BIMO)), angka = String.format(Locale.ROOT, en ? "%02d:%02d" : "%02d.%02d", a, b); String lisan = p.replace("{t}", Kata.jam(a, b, en)).replace("{j}", j).replace(".m..", ".m."), tulis = p.replace("{t}", angka).replace("{j}", j); return new Isi(besar(lisan), h[n / 3 % h.length].replace("{n}", Nama.satu(s, Nama.BIMO)), besar(tulis));
    }
    private static String besar(String t) { return t.isEmpty() ? t : t.substring(0, 1).toUpperCase(Locale.ROOT) + t.substring(1); }

    // ------------------------------------------------------------------ berkasnya: <sandi>-g-<milidetik huskynya mulai>.wav, g = suara Gemini, p = suara HP
    private static File folder(Context c) { File f = new File(c.getFilesDir(), "ucapan"); if (!f.isDirectory() && !f.mkdirs()) Log.w("Rona", "folder ucapan"); return f; }
    private static String sandi(Setelan s, Isi i) { long h = 0xcbf29ce484222325L; for (char q : (s.isi("penyuara", "Leda") + "|" + Gemini.SUARA_HUSKY + "|" + i.r + "|" + i.h).toCharArray()) { h ^= q; h *= 0x100000001b3L; } return String.format(Locale.ROOT, "%016x", h); }
    private static File cari(Context c, String sandi) { File[] l = folder(c).listFiles(); File o = null; if (l != null) for (File f : l) if (f.getName().startsWith(sandi) && f.getName().endsWith(".wav") && (o == null || f.getName().contains("-g-"))) o = f; return o; }
    private static boolean gemini(File f) { return f != null && f.getName().contains("-g-"); }
    private static void simpan(Context c, String sandi, boolean g, int ms, byte[] d) { File f = new File(folder(c), sandi + (g ? "-g-" : "-p-") + ms + ".wav"), t = new File(folder(c), sandi + ".baru"); try (FileOutputStream o = new FileOutputStream(t)) { o.write(d); } catch (IOException e) { Log.w("Rona", "simpan ucapan", e); return; } File lama = cari(c, sandi); if (!t.renameTo(f)) Log.w("Rona", "simpan ucapan"); else if (lama != null && !lama.equals(f) && !lama.delete()) lama.deleteOnExit(); }
    private static byte[] baca(File f) { byte[] b = new byte[(int) Math.min(f.length(), 8 << 20)]; try (FileInputStream i = new FileInputStream(f)) { int o = 0, n; while (o < b.length && (n = i.read(b, o, b.length - o)) > 0) o += n; return o == b.length && o > 44 ? b : null; } catch (IOException e) { return null; } }
    private static int milidetik(File f) { String n = f.getName(); try { return Integer.parseInt(n.substring(n.lastIndexOf('-') + 1, n.length() - 4)); } catch (RuntimeException e) { return Integer.MAX_VALUE; } }

    // ------------------------------------------------------------------ menyiapkan rekaman
    static void siapkan(Context c0) { if (antre) return; antre = true; final Context c = c0.getApplicationContext(); utama.postDelayed(() -> kerja.execute(() -> { antre = false; siapkanDi(c); }), 1500); }
    static void siapkanLalu(Context c0, final Runnable selesai) { final Context c = c0.getApplicationContext(); kerja.execute(() -> { siapkanDi(c); utama.post(selesai); }); }

    private static final class Acara { double w; Isi i; boolean pribadi; }
    /** yang akan dibunyikan dalam waktu dekat, berurutan */
    private static List<Acara> acara(Setelan s) {
        List<Acara> l = new ArrayList<>(); double n = Pengingat.kini(), hari = 864e5; for (Pengingat.Isi x : Pengingat.daftar) { if (x.lewat || x.sudah) continue; double b = Math.floor(x.w / hari) * hari - hari + 7 * 36e5; for (int k = 0; k < 2; k++) { double w = k == 0 ? x.w : b; if (k == 1 && x.ulang.equals("hari") || w < n - 20 * 60000 || w > n + JAUH) continue; Acara a = new Acara(); a.w = w; a.i = susun(s, x.judul, x.w, x.jam, k == 1); a.pribadi = x.pribadi; l.add(a); } }
        java.util.Collections.sort(l, (a, b) -> Double.compare(a.w, b.w)); return l.size() > TERDEKAT ? new ArrayList<>(l.subList(0, TERDEKAT)) : l;
    }
    private static String hariIni() { return new SimpleDateFormat("yyyyMMdd", Locale.ROOT).format(new Date()); }
    private static int terpakai(Setelan s) { String t = s.isi("ucapanHari", ""), h = hariIni() + ":"; if (!t.startsWith(h)) return 0; try { return Integer.parseInt(t.substring(h.length())); } catch (NumberFormatException e) { return 0; } }
    static boolean pakaiGemini(Setelan s) { return Kunci.ada(s) && s.isi("suara", "gemini").equals("gemini"); }

    private static void siapkanDi(Context c) {
        try {
            Setelan s = new Setelan(c); boolean ya = s.pilih("ucapkan") && !s.ada(Setelan.TANPA_BUNYI); Set<String> perlu = new HashSet<>();
            if (ya) for (Acara a : acara(s)) { String q = sandi(s, a.i); if (!perlu.add(q)) continue; File f = cari(c, q); if (gemini(f)) continue; if (!a.pribadi && buatGemini(c, s, a.i, q)) continue; if (f == null) buatHp(c, s, a.i, q); }
            utama.post(Layanan::kabarkan); perlu.add(sandi(s, contoh(s))); File[] l = folder(c).listFiles(); if (l != null) for (File f : l) if (!perlu.contains(f.getName().split("[-.]")[0]) && System.currentTimeMillis() - f.lastModified() > (ya ? JAUH : 0) && !f.delete()) f.deleteOnExit();
        } catch (RuntimeException e) { Log.w("Rona", "menyiapkan ucapan", e); }
    }
    private static boolean buatGemini(Context c, Setelan s, Isi i, String sandi) {
        long n = SystemClock.elapsedRealtime(); if (!pakaiGemini(s) || terpakai(s) >= SEHARI || Jaringan.ada(c) == 0 || gagal > 0 && n - gagal < 8 * 60000) return false; int[] k = new int[1]; byte[] d = Gemini.rekam(s, i.r, i.h, k); if (k[0] != Gemini.BAIK) gagal = n; if (d == null) return false; gagal = 0; s.tulis("ucapanHari", hariIni() + ":" + (terpakai(s) + 1)); simpan(c, sandi, true, batas(d, i.r.length(), i.h.length()), d); return true;
    }
    private static void buatHp(final Context c, final Setelan s, final Isi i, String sandi) {
        final CountDownLatch t = new CountDownLatch(1); final Object[] o = new Object[2]; utama.post(() -> rakitHp(c, s, i, (d, ms) -> { o[0] = d; o[1] = ms; t.countDown(); })); try { if (!t.await(35, TimeUnit.SECONDS)) return; } catch (InterruptedException e) { return; } if (o[0] != null) simpan(c, sandi, false, (Integer) o[1], (byte[]) o[0]);
    }

    /** Milidetik waktu huskynya mulai bicara. Dicari jeda hening yang memisahkan dua tinggi suara, dibantu perkiraan dari panjang kalimatnya */
    static int batas(byte[] wav, int huruf0, int huruf1) {
        int[] w = Suara.wav(wav); if (w == null) return Integer.MAX_VALUE; int per = w[0] / 50, n = w[2] / 2 / per; if (n < 20) return Integer.MAX_VALUE; double[] db = new double[n]; double maks = -90; for (int i = 0; i < n; i++) { double e = 0; for (int k = 0; k < per; k++) { double v = contoh(wav, w[1], i * per + k); e += v * v; } db[i] = 10 * Math.log10(e / per + 1e-9); maks = Math.max(maks, db[i]); }
        double sunyi = Math.max(maks - 36, -62); int a = 0, z = n - 1; while (a < z && db[a] < sunyi) a++; while (z > a && db[z] < sunyi) z--; double kira = a + (z - a) * (double) huruf0 / Math.max(huruf0 + huruf1, 1); double[] f = new double[n]; for (int i = a; i <= z; i++) f[i] = db[i] > maks - 22 ? nada(wav, w, i * per) : 0;
        double nilai = -1e9; int hasil = (int) Math.round(kira); for (int i = a; i < z; ) { if (db[i] >= sunyi) { i++; continue; } int j = i; while (j < z && db[j] < sunyi) j++; if (j - i >= 5) { double v = 4 * pisah(f, a, i, j, z) + 0.5 * Math.min((j - i) * 0.02, 0.8) - 0.35 * Math.abs((i + j) / 2.0 - kira) * 0.02; if (v > nilai) { nilai = v; hasil = j; } } i = j; } return Math.max(hasil * 20 - 30, 0);
    }
    private static double contoh(byte[] b, int awal, int i) { int q = awal + i * 2; return q + 1 >= b.length ? 0 : (short) (b[q] & 255 | b[q + 1] << 8) / 32768.0; }
    /** tinggi nada (log2 Hz) di sekitar satu titik lewat autokorelasi, atau 0 kalau bukan suara bernada */
    private static double nada(byte[] b, int[] w, int di) {
        int lompat = Math.max(w[0] / 8000, 1), hz = w[0] / lompat, n = hz / 25, l0 = hz / 420, l1 = hz / 75; double[] x = new double[n + l1]; for (int i = 0; i < x.length; i++) x[i] = contoh(b, w[1], di + i * lompat); double e0 = 1e-9, puncak = 0; int di2 = 0; for (int i = 0; i < n; i++) e0 += x[i] * x[i]; double[] r = new double[l1 + 1];
        for (int l = l0; l <= l1; l++) { double s = 0, e = 1e-9; for (int i = 0; i < n; i++) { s += x[i] * x[i + l]; e += x[i + l] * x[i + l]; } r[l] = s / Math.sqrt(e0 * e); if (r[l] > puncak) puncak = r[l]; } if (puncak < 0.55) return 0; for (int l = l0 + 1; l < l1; l++) if (r[l] > puncak * 0.88 && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { di2 = l; break; } return di2 == 0 ? 0 : Math.log((double) hz / di2) / Math.log(2);
    }
    /** seberapa jelas nadanya terbelah dua di jeda ini, 0 sampai 1 */
    private static double pisah(double[] f, int a, int i, int j, int z) {
        double s0 = 0, s1 = 0, q = 0; int n0 = 0, n1 = 0; for (int k = a; k <= z; k++) { if (f[k] == 0) continue; q += f[k] * f[k]; if (k < i) { s0 += f[k]; n0++; } else if (k >= j) { s1 += f[k]; n1++; } } if (n0 < 8 || n1 < 5) return 0; double m0 = s0 / n0, m1 = s1 / n1, m = (s0 + s1) / (n0 + n1), total = q - (n0 + n1) * m * m; if (Math.abs(m0 - m1) < 0.16 || total <= 0) return 0; return Math.min((n0 * (m0 - m) * (m0 - m) + n1 * (m1 - m) * (m1 - m)) / total, 1);
    }

    interface Jadi { void jadi(byte[] wav, int ms); }
    /** dua kalimat dengan suara bawaan HP, digabung jadi satu. Dipanggil dari benang utama */
    private static void rakitHp(final Context c, final Setelan s, final Isi i, final Jadi j) {
        final boolean en = s.inggris(); Suara.sintesis(c, i.r, en, 0, a -> { final int[] w = a == null ? null : Suara.wav(a); if (w == null) { j.jadi(null, 0); return; } Suara.sintesis(c, i.h, en, 1, b -> { int[] v = b == null ? null : Suara.wav(b); byte[] x = v == null ? new byte[0] : ubahLaju(b, v[1], v[2], v[0], w[0]); int sela = w[0] / 5 * 2; byte[] o = new byte[w[2] + sela + x.length]; System.arraycopy(a, w[1], o, 0, w[2]); System.arraycopy(x, 0, o, w[2] + sela, x.length); j.jadi(Suara.jadiWav(o, w[0]), (int) ((w[2] / 2L + sela / 2) * 1000 / w[0])); }); });
    }
    private static byte[] ubahLaju(byte[] b, int awal, int n, int dari, int ke) { if (dari == ke) { byte[] o = new byte[n & ~1]; System.arraycopy(b, awal, o, 0, o.length); return o; } int m = (int) ((long) (n / 2) * ke / dari); byte[] o = new byte[m * 2]; for (int i = 0; i < m; i++) { double p = (double) i * dari / ke; int k = Math.min((int) p, n / 2 - 1), l = Math.min(k + 1, n / 2 - 1); double f = p - k; int v = (int) Math.round((short) (b[awal + k * 2] & 255 | b[awal + k * 2 + 1] << 8) * (1 - f) + (short) (b[awal + l * 2] & 255 | b[awal + l * 2 + 1] << 8) * f); o[i * 2] = (byte) v; o[i * 2 + 1] = (byte) (v >> 8); } return o; }

    // ------------------------------------------------------------------ mengucapkan
    /** pengingat boleh dan bisa terdengar: mengikuti volume notifikasi, mode senyap, dan jangan ganggu. Dengan "tetap bunyi", mengikuti volume alarm */
    static boolean boleh(Context c, Setelan s) {
        if (!s.pilih("ucapkan") || s.ada(Setelan.TANPA_BUNYI)) return false; AudioManager a = c.getSystemService(AudioManager.class); if (s.pilih("tetapBunyi")) return a.getStreamVolume(AudioManager.STREAM_ALARM) > 0;
        int f = c.getSystemService(NotificationManager.class).getCurrentInterruptionFilter(); return a.getRingerMode() == AudioManager.RINGER_MODE_NORMAL && a.getStreamVolume(AudioManager.STREAM_NOTIFICATION) > 0 && (f == NotificationManager.INTERRUPTION_FILTER_ALL || f == NotificationManager.INTERRUPTION_FILTER_UNKNOWN);
    }
    static boolean sedang() { return kini != null; }
    /** Rona baru muncul waktu pengingat ini sedang diucapkan: mulutnya langsung ikut bergerak. false = yang sedang diucapkan bukan ini */
    static boolean tonton(String kunci, Pendengar l) { if (kini == null || isiKini == null || !kunciKini.equals(kunci)) return false; penonton = l; l.mulai(isiKini); return true; }

    /** false = tidak jadi, karena pengingat ini baru saja diucapkan atau ada ucapan lain. Dipanggil dari benang utama */
    static boolean ucapkan(Context c0, final Setelan s, String kunci, final Isi i, final Pendengar l) {
        final Context c = c0.getApplicationContext(); long n = SystemClock.elapsedRealtime(); Long t = terakhir.get(kunci); if (kini != null || t != null && n - t < 60000) return false; if (terakhir.size() > 60) terakhir.clear(); terakhir.put(kunci, n); kunciKini = kunci; isiKini = null; penonton = null;
        final Suara[] w = new Suara[1]; final int[] ms = {0}; w[0] = kini = new Suara(c, s.pilih("tetapBunyi") ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION_EVENT, new Suara.Pendengar() { @Override public void mulut(float keras, float detik, float lama) { int q = detik * 1000 < ms[0] ? 0 : 1; l.mulut(keras, q); if (penonton != null) penonton.mulut(keras, q); } @Override public void habis(boolean b) { if (kini == w[0]) { kini = null; isiKini = null; } Pendengar q = penonton; penonton = null; l.habis(); if (q != null) q.habis(); } });
        final Jadi main = (d, m) -> { if (kini != w[0]) return; if (d == null) { w[0].tutup(); return; } ms[0] = m; isiKini = i; if (s.ada(Setelan.TANPA_HUSKY)) d = potong(d, m); l.mulai(i); w[0].isi(d, ""); w[0].tutup(); };
        kerja.execute(() -> { File f = cari(c, sandi(s, i)); final byte[] d = f == null ? null : baca(f); final int m = f == null ? 0 : milidetik(f); if (f != null && !f.setLastModified(System.currentTimeMillis())) Log.i("Rona", "ucapan"); utama.post(() -> { if (d != null) main.jadi(d, m); else rakitHp(c, s, i, main); }); }); return true;
    }
    private static byte[] potong(byte[] d, int ms) { int[] w = Suara.wav(d); if (w == null) return d; int n = (int) Math.min((long) ms * w[0] / 1000 * 2, w[2]) & ~1; byte[] o = new byte[n]; System.arraycopy(d, w[1], o, 0, n); return Suara.jadiWav(o, w[0]); }
    static void diam() { Suara q = kini; if (q != null) q.diam(); }

    /** Waktu Rona tidak kelihatan (layar mati atau disembunyikan): suaranya menyusul bunyi notifikasinya. HP-nya dijaga tetap bangun sampai selesai bicara */
    static void menyusul(Context c0, final JSONArray due) {
        final Context c = c0.getApplicationContext(); final Setelan s = new Setelan(c); if (!boleh(c, s)) return; final CountDownLatch t = new CountDownLatch(1); sibuk = t; final PowerManager.WakeLock k = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rona:ucapan"); k.setReferenceCounted(false); k.acquire(45000);
        utama.postDelayed(() -> berurutan(c, s, due, 0, () -> { if (k.isHeld()) k.release(); t.countDown(); }), 1700);
    }
    private static void berurutan(final Context c, final Setelan s, final JSONArray due, final int n, final Runnable selesai) {
        if (n >= Math.min(due.length(), 2)) { selesai.run(); return; } final Runnable lanjut = () -> berurutan(c, s, due, n + 1, selesai); try { JSONObject d = due.getJSONObject(n); boolean ya = ucapkan(c, s, d.getString("k"), susun(s, d.getString("judul"), d.getDouble("w"), d.optInt("jam") == 1, d.optInt("besok") == 1), new Pendengar() { @Override public void mulai(Isi i) { } @Override public void mulut(float k, int q) { } @Override public void habis() { utama.postDelayed(lanjut, 450); } }); if (!ya) lanjut.run(); } catch (JSONException e) { lanjut.run(); }
    }
    /** menahan penerima alarm sampai ucapannya selesai, supaya aplikasinya tidak ditutup Android di tengah kalimat */
    static void tunggu(long ms) { CountDownLatch t = sibuk; if (t != null) try { t.await(ms, TimeUnit.MILLISECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

    // ------------------------------------------------------------------ contoh dan keterangan untuk halaman pengaturan
    private static Isi contoh(Setelan s) { return susun(s, s.t("Seminar proposal", "Thesis seminar"), 9 * 36e5, true, false); }
    /** kabar: 0 = sedang disiapkan, 1 = mulai bunyi, 2 = selesai, 3 = tidak bisa */
    interface Kabar { void isi(int k); }
    static void dengarkanContoh(Context c0, final Kabar k) {
        final Context c = c0.getApplicationContext(); final Setelan s = new Setelan(c); final Isi i = contoh(s); if (kini != null) { diam(); k.isi(2); return; } k.isi(0); terakhir.remove("contoh");
        kerja.execute(() -> { String q = sandi(s, i); if (!gemini(cari(c, q))) { gagal = 0; buatGemini(c, s, i, q); } utama.post(() -> { final boolean[] bunyi = {false}; if (!ucapkan(c, s, "contoh", i, new Pendengar() { @Override public void mulai(Isi x) { bunyi[0] = true; k.isi(1); } @Override public void mulut(float a, int b) { } @Override public void habis() { k.isi(bunyi[0] ? 2 : 3); } })) k.isi(3); }); });
    }
    /** {yang sudah direkam Gemini, yang perlu} */
    static int[] siap(Context c) { Setelan s = new Setelan(c); int[] o = new int[2]; for (Acara a : acara(s)) { if (a.pribadi) continue; o[1]++; if (gemini(cari(c, sandi(s, a.i)))) o[0]++; } return o; }
}
