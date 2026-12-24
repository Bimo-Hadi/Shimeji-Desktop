package io.github.bimohadi.rona;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteException;
import android.database.sqlite.SQLiteOpenHelper;
import android.util.Log;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Semua tanya jawab dengan Rona, disimpan di database di HP ini saja. Semua fungsinya boleh dipanggil dari benang mana pun, sebaiknya bukan benang utama. */
final class Obrolan extends SQLiteOpenHelper {
    static final class Isi { long id, w; boolean suara; String tanya, jawab; }
    private static final String BERKAS = "obrolan.db"; private static Obrolan ini; private final Context c;
    private static final java.util.concurrent.ExecutorService kerja = java.util.concurrent.Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "Obrolan"); t.setPriority(Thread.MIN_PRIORITY); t.setDaemon(true); return t; });
    /** membaca dan menulis dari benang utama lewat sini */
    static void jalan(Runnable r) { kerja.execute(r); }
    static synchronized Obrolan buka(Context c) { if (ini == null) ini = new Obrolan(c.getApplicationContext()); return ini; }
    private Obrolan(Context c) { super(c, BERKAS, null, 2); this.c = c; }

    @Override public void onCreate(SQLiteDatabase d) { d.execSQL("CREATE TABLE obrolan(_id INTEGER PRIMARY KEY AUTOINCREMENT, w INTEGER NOT NULL, suara INTEGER NOT NULL, tanya TEXT NOT NULL, jawab TEXT NOT NULL)"); d.execSQL("CREATE INDEX obrolan_w ON obrolan(w)"); onUpgrade(d, 1, 2); }
    /** tabel ingatan dipakai Ingatan.java */
    @Override public void onUpgrade(SQLiteDatabase d, int a, int b) { if (a < 2) d.execSQL("CREATE TABLE ingatan(_id INTEGER PRIMARY KEY AUTOINCREMENT, w INTEGER NOT NULL, isi TEXT NOT NULL)"); }

    void catat(long w, boolean suara, String tanya, String jawab) { try { ContentValues v = new ContentValues(); v.put("w", w); v.put("suara", suara ? 1 : 0); v.put("tanya", tanya); v.put("jawab", jawab); getWritableDatabase().insertOrThrow("obrolan", null, v); } catch (SQLiteException e) { Log.w("Rona", "obrolan tidak tersimpan", e); } }

    private List<Isi> baca(String sql, String... a) { List<Isi> l = new ArrayList<>(); try (Cursor q = getReadableDatabase().rawQuery(sql, a)) { while (q.moveToNext()) { Isi x = new Isi(); x.id = q.getLong(0); x.w = q.getLong(1); x.suara = q.getInt(2) == 1; x.tanya = q.getString(3); x.jawab = q.getString(4); l.add(x); } } catch (SQLiteException e) { Log.w("Rona", "obrolan tidak terbaca", e); } return l; }
    private static final String KOLOM = "SELECT _id, w, suara, tanya, jawab FROM obrolan ";
    private static String pola(String k) { return "%" + k.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"; }

    /** untuk halaman obrolan: yang terbaru dulu. sebelum = nomor terakhir yang sudah tampil, atau 0 */
    List<Isi> daftar(String kata, long sebelum, int n) { String b = sebelum > 0 ? String.valueOf(sebelum) : String.valueOf(Long.MAX_VALUE); return kata.isEmpty() ? baca(KOLOM + "WHERE _id < ? ORDER BY _id DESC LIMIT " + n, b) : baca(KOLOM + "WHERE _id < ? AND (tanya LIKE ? ESCAPE '\\' OR jawab LIKE ? ESCAPE '\\') ORDER BY _id DESC LIMIT " + n, b, pola(kata), pola(kata)); }
    long banyak() { try (Cursor q = getReadableDatabase().rawQuery("SELECT COUNT(*) FROM obrolan", null)) { return q.moveToFirst() ? q.getLong(0) : 0; } catch (SQLiteException e) { return 0; } }
    long ukuran() { long n = 0; for (String x : new String[]{"", "-wal", "-journal"}) { File f = c.getDatabasePath(BERKAS + x); if (f.exists()) n += f.length(); } return n; }
    void hapus(long id) { try { getWritableDatabase().delete("obrolan", "_id = ?", new String[]{String.valueOf(id)}); } catch (SQLiteException e) { Log.w("Rona", "hapus obrolan", e); } }
    void hapusSemua() { try { SQLiteDatabase d = getWritableDatabase(); d.delete("obrolan", null, null); d.execSQL("VACUUM"); } catch (SQLiteException e) { Log.w("Rona", "hapus obrolan", e); } }

    // kata umum yang tidak membantu mencari
    private static final Set<String> UMUM = new HashSet<>(Arrays.asList(("yang untuk dengan dari pada adalah atau juga saja sama kalau kalo karena jadi bisa akan sudah udah belum masih lagi tadi kemarin kemaren waktu dulu nanti sekarang besok hari jam itu ini apa siapa kapan mana dimana kenapa mengapa gimana bagaimana berapa kamu aku saya kita kami dia mereka tolong coba dong deh sih kok lho nih tuh banget sangat lebih paling semua ada tidak nggak enggak gak bukan mau ingin pengen soal tentang obrolan ngobrol bilang tanya nanya jawab ingat inget rona bimo jelaskan sebutkan kasih buat bikin seperti kayak misalnya "
        + "what when where which who whom why how this that these those with have has had about from into your you mine they them then than there here would could should will can does did was were are the and for not but tell told asked said remember please yesterday today tomorrow").split(" ")));
    private static final int KUTIP = 240;

    /** potongan obrolan lama yang berhubungan dengan sebuah kalimat, atau dari tanggal yang disebut (YYYY-MM-DD). sebelum = hanya yang lebih lama dari waktu ini */
    List<Isi> mirip(String t, long sebelum, int n) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\b(\\d{4})-(\\d{2})-(\\d{2})\\b").matcher(t); long a = 0, z = sebelum; if (m.find()) { Calendar k = Calendar.getInstance(); k.clear(); k.set(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)) - 1, Integer.parseInt(m.group(3))); a = k.getTimeInMillis(); z = Math.min(z, a + 864L * 100000); t = t.replace(m.group(), " "); }
        Set<String> kata = new LinkedHashSet<>(); for (String q : t.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")) if (q.length() >= 3 && !UMUM.contains(q) && kata.size() < 8) kata.add(q); if (kata.isEmpty() && a == 0) return new ArrayList<>();
        StringBuilder s = new StringBuilder(); List<String> p = new ArrayList<>(); for (String q : kata) { s.append(s.length() == 0 ? "" : " + ").append("(tanya LIKE ? ESCAPE '\\' OR jawab LIKE ? ESCAPE '\\')"); p.add(pola(q)); p.add(pola(q)); } if (s.length() == 0) s.append("1"); int perlu = kata.size() > 4 ? 2 : 1; p.add(String.valueOf(a)); p.add(String.valueOf(z));
        return baca("SELECT _id, w, suara, tanya, jawab FROM (SELECT *, (" + s + ") AS skor FROM obrolan WHERE w >= CAST(? AS INTEGER) AND w < CAST(? AS INTEGER)) WHERE skor >= " + perlu + " ORDER BY skor DESC, _id DESC LIMIT " + n, p.toArray(new String[0]));
    }
    private static String pendek(String t) { t = t.replaceAll("\\s+", " ").trim(); return t.length() > KUTIP ? t.substring(0, KUTIP) + "..." : t; }
    static String kutip(List<Isi> l, Locale b) { StringBuilder o = new StringBuilder(); SimpleDateFormat f = new SimpleDateFormat("EEEE d MMMM yyyy HH.mm", b); for (Isi x : l) o.append("\n[").append(f.format(new Date(x.w))).append("] Bimo: ").append(pendek(x.tanya)).append(" | Kamu: ").append(pendek(x.jawab)); return o.toString(); }

    /** semuanya sebagai tulisan biasa, yang lama dulu */
    void salin(OutputStream o, String aku, String kamu, Locale b) throws IOException {
        SimpleDateFormat f = new SimpleDateFormat("EEEE, d MMMM yyyy, HH.mm", b); try (Cursor q = getReadableDatabase().rawQuery("SELECT w, tanya, jawab FROM obrolan ORDER BY _id", null)) { while (q.moveToNext()) o.write((f.format(new Date(q.getLong(0))) + "\n" + aku + ": " + q.getString(1) + "\n" + kamu + ": " + q.getString(2) + "\n\n").getBytes(StandardCharsets.UTF_8)); } catch (SQLiteException e) { throw new IOException(e); }
    }
}
