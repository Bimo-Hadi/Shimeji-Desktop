package io.github.bimohadi.rona;

import android.content.Context;
import android.content.SharedPreferences;

/** Pilihan Bimo dan keadaan Rona yang disimpan di HP ini. */
final class Setelan {
    // bit keadaan Rona, sama dengan versi Windows
    static final int KACAMATA = 1, TANPA_BONEKA = 2, TIDUR = 4, TANPA_BALON = 8, INGGRIS = 16, HEMAT = 32, TANPA_HUSKY = 64, TANPA_BUNYI = 128, TANPA_KUCING = 256;
    private final SharedPreferences p;

    Setelan(Context c) { p = c.getApplicationContext().getSharedPreferences("rona", Context.MODE_PRIVATE); }

    boolean aktif() { return p.getBoolean("aktif", false); }
    void aktif(boolean v) { p.edit().putBoolean("aktif", v).apply(); }
    int bit() { return p.getInt("bit", 0); }
    void bit(int v) { p.edit().putInt("bit", v).apply(); }
    boolean ada(int b) { return (bit() & b) != 0; }
    void ubah(int b, boolean v) { bit(v ? bit() | b : bit() & ~b); }
    boolean inggris() { return ada(INGGRIS); }
    /** seberapa banyak Rona bergerak sendiri: 0 bebas, 1 sedang, 2 hemat. "Hemat baterai" yang menyala di versi sebelumnya menjadi hemat */
    int batas() { return p.getInt("batas", ada(HEMAT) ? 2 : 1); }
    void batas(int v) { p.edit().putInt("batas", v).apply(); }
    /** tinggi Rona dalam dp, 0 = ukuran bawaan */
    int tinggi() { return p.getInt("tinggi", 0); }
    void tinggi(int v) { p.edit().putInt("tinggi", v).apply(); }
    float letak() { return p.getFloat("letak", 0.5f); }
    void letak(float v) { p.edit().putFloat("letak", v).apply(); }
    /** lantai dinaikkan berapa dp dari bawah layar */
    int angkat() { return p.getInt("angkat", 0); }
    void angkat(int v) { p.edit().putInt("angkat", v).apply(); }
    boolean pilih(String k) { return p.getBoolean(k, bawaan(k)); }
    void pilih(String k, boolean v) { p.edit().putBoolean(k, v).apply(); }
    private static boolean bawaan(String k) { return !"tetapBunyi".equals(k) && !"sudahTanya".equals(k) && !"bacaBalon".equals(k) && !"hantu".equals(k); }
    int angka(String k, int d) { return p.getInt(k, d); }
    void angka(String k, int d, int v) { if (v != angka(k, d)) p.edit().putInt(k, v).apply(); }
    String isi(String k, String d) { return p.getString(k, d); }
    void tulis(String k, String v) { p.edit().putString(k, v).apply(); }
    long waktu(String k) { return p.getLong(k, 0); }
    void waktu(String k, long v) { p.edit().putLong(k, v).apply(); }
    /** tulisan dalam bahasa yang dipilih, dengan nama-nama yang dipilih Bimo. {app} = nama aplikasinya, yang selalu Rona */
    String t(String id, String en) { return Nama.pasang(this, inggris() ? en : id); }
}
