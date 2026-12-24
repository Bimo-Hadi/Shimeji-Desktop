package io.github.bimohadi.rona;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteException;
import android.util.Log;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** Hal-hal tentang Bimo yang diingat Rona, misalnya topik skripsinya atau minuman kesukaannya. Tersimpan di database di HP ini; semuanya bisa dilihat, diubah, dan dihapus di halaman Ingatan.
 *  Isinya ikut dikirim ke Gemini bersama pertanyaan, jadi kata sandi dan nomor penting tidak pernah dicatat. */
final class Ingatan {
    static final class Isi { long id, w; String teks; }
    static final int BAIK = 0, SUDAH = 1, RAHASIA = 2, PENUH = 3, GAGAL = 4, MAKS = 100, PANJANG = 220;
    private static volatile List<Isi> kini;
    private Ingatan() { }

    static boolean nyala(Setelan s) { return s.pilih("ingatTentang"); }

    /** yang paling lama dicatat ada di depan */
    static synchronized List<Isi> semua(Context c) {
        List<Isi> l = kini; if (l != null) return l; l = new ArrayList<>(); try (Cursor q = Obrolan.buka(c).getReadableDatabase().rawQuery("SELECT _id, w, isi FROM ingatan ORDER BY _id", null)) { while (q.moveToNext()) { Isi x = new Isi(); x.id = q.getLong(0); x.w = q.getLong(1); x.teks = q.getString(2); l.add(x); } } catch (SQLiteException e) { Log.w("Rona", "ingatan tidak terbaca", e); return l; }
        return kini = Collections.unmodifiableList(l);
    }

    // yang tidak pernah dicatat, walaupun diminta
    private static final Pattern SANDI = Pattern.compile("(?i)\\b(password|passcode|passphrase|kata ?sandi|sandi (wifi|hp|laptop|email|akun|atm|bank|komputer|gmail|ig|instagram)|cvv|cvc|otp|api ?key|private key|seed phrase|recovery code)(nya|ku|mu)?\\b"),
        PIN = Pattern.compile("(?i)\\bpin(nya|ku)?\\b.{0,40}\\d{4,}"), NOMOR = Pattern.compile("(?i)\\b(rekening|norek|rek|kartu|ktp|nik|paspor|passport|sim|npwp|card|account)(nya|ku)?\\b.{0,40}(\\d[ .-]?){6,}"), DERET = Pattern.compile("(\\d[ .-]?){14,}");
    static boolean rahasia(String t) { return SANDI.matcher(t).find() || PIN.matcher(t).find() || NOMOR.matcher(t).find() || DERET.matcher(t).find(); }

    static String rapikan(String t) {
        t = t.replaceAll("[*_`#]+", "").replaceAll("\\s+", " ").trim(); if (t.length() > PANJANG) { int k = t.lastIndexOf(' ', PANJANG); t = t.substring(0, k > PANJANG / 2 ? k : PANJANG).trim(); } if (t.isEmpty()) return t; int a = t.codePointAt(0); return new StringBuilder().appendCodePoint(Character.toUpperCase(a)).append(t, Character.charCount(a), t.length()).toString();
    }
    private static String inti(String t) { return t.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim(); }

    static synchronized int tambah(Context c, String isi) {
        String t = rapikan(isi); if (inti(t).isEmpty()) return GAGAL; if (rahasia(t)) return RAHASIA; List<Isi> l = semua(c); for (Isi x : l) if (inti(x.teks).equals(inti(t))) return SUDAH; if (l.size() >= MAKS) return PENUH;
        try { ContentValues v = new ContentValues(); v.put("w", System.currentTimeMillis()); v.put("isi", t); Obrolan.buka(c).getWritableDatabase().insertOrThrow("ingatan", null, v); kini = null; return BAIK; } catch (SQLiteException e) { Log.w("Rona", "ingatan tidak tersimpan", e); return GAGAL; }
    }
    /** nomor sebuah ingatan, atau 0 */
    static long nomor(Context c, String isi) { String t = inti(rapikan(isi)); for (Isi x : semua(c)) if (inti(x.teks).equals(t)) return x.id; return 0; }
    static synchronized int ubah(Context c, long id, String isi) {
        String t = rapikan(isi); if (inti(t).isEmpty()) return GAGAL; if (rahasia(t)) return RAHASIA; for (Isi x : semua(c)) if (x.id != id && inti(x.teks).equals(inti(t))) return SUDAH;
        try { ContentValues v = new ContentValues(); v.put("w", System.currentTimeMillis()); v.put("isi", t); int n = Obrolan.buka(c).getWritableDatabase().update("ingatan", v, "_id = ?", new String[]{String.valueOf(id)}); kini = null; return n == 1 ? BAIK : GAGAL; } catch (SQLiteException e) { Log.w("Rona", "ingatan tidak tersimpan", e); return GAGAL; }
    }
    static synchronized boolean hapus(Context c, long id) { try { int n = Obrolan.buka(c).getWritableDatabase().delete("ingatan", "_id = ?", new String[]{String.valueOf(id)}); kini = null; return n == 1; } catch (SQLiteException e) { Log.w("Rona", "hapus ingatan", e); return false; } }
    static synchronized void hapusSemua(Context c) { try { Obrolan.buka(c).getWritableDatabase().delete("ingatan", null, null); } catch (SQLiteException e) { Log.w("Rona", "hapus ingatan", e); } kini = null; }

    /** untuk petunjuk Gemini, dengan nomornya supaya bisa diminta dilupakan */
    static String daftar(Context c, Setelan s) { if (!nyala(s)) return ""; StringBuilder b = new StringBuilder(); for (Isi x : semua(c)) b.append("\n[i").append(x.id).append("] ").append(x.teks); return b.toString(); }

    static String kabar(Setelan s, int k) { switch (k) {
        case RAHASIA: return s.t("Yang seperti itu nggak kusimpan, soalnya ingatanku ikut dikirim ke Google waktu kamu bertanya. Simpan di tempat yang aman ya.", "I do not keep things like that, because my memory is sent to Google along with your questions. Please keep it somewhere safe.");
        case PENUH: return s.t("Ingatanku sudah penuh. Hapus yang lama dulu di halaman ingatanku ya.", "My memory is full. Please delete some old ones on my memory page first.");
        case SUDAH: return s.t("Yang itu sudah kuingat.", "I already remember that.");
        default: return s.t("Belum bisa kusimpan. Coba lagi ya.", "I could not save it. Please try again."); } }
    static String mati(Setelan s) { return s.t("Ingatanku lagi kamu matikan. Nyalakan dulu di halamanku ya.", "My memory is turned off. Please turn it on, on my page, first."); }

    /** mencatat dan melupakan yang diminta di sebuah jawaban. Hasilnya kalimat pengganti kalau ada yang tidak berhasil, atau kosong. Dipanggil dari benang latar */
    static String kerjakan(Context c, Setelan s, Gemini.Jawaban j) {
        if (!nyala(s)) return mati(s); boolean ada = false, baru = false; int buruk = BAIK; for (long id : j.lupa) ada |= hapus(c, id); for (String t : j.ingat) { int k = tambah(c, t); if (k == BAIK || k == SUDAH) baru = true; else buruk = k; }
        if (buruk == RAHASIA) { j.rahasia = true; Gemini.lupakan(); } if (buruk != BAIK) return kabar(s, buruk); return !j.lupa.isEmpty() && !ada && !baru ? s.t("Itu memang nggak ada di ingatanku.", "I have nothing like that in my memory.") : "";
    }
}
