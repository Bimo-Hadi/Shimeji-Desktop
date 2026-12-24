package io.github.bimohadi.rona;

import java.util.Locale;

/** Kostum hari spesial. Pilihannya: auto (menurut tanggal), biasa (jas lab), atau salah satu dari sepuluh kostum. */
final class Kostum {
    static final String AUTO = "auto", BIASA = "biasa";
    /** nama di mesinnya, nama Indonesia, nama Inggris, lalu kata lain yang sering diucapkan */
    static final String[][] ISI = {
        {"natal", "Natal", "Christmas", "christmas xmas santa sinterklas"}, {"tahunbaru", "Tahun Baru", "New Year", "new year"}, {"imlek", "Imlek", "Lunar New Year", "lunar cina chinese"}, {"valentine", "Valentine", "Valentine", "valentin"},
        {"lebaran", "Lebaran", "Eid", "eid idul fitri idulfitri"}, {"kartini", "Hari Kartini", "Kartini Day", "kebaya"}, {"merdeka", "17 Agustus", "Independence Day", "agustusan kemerdekaan independence 17an"}, {"batik", "Hari Batik", "Batik Day", ""},
        {"halloween", "Halloween", "Halloween", "helowin halowin"}, {"ultah", "Ulang tahun", "Birthday", "birthday"}};
    private static final int[] HARI = {31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
    private Kostum() { }

    static String pilihan(Setelan s) { String k = s.isi("kostum", AUTO); return k.equals(AUTO) || k.equals(BIASA) || nomor(k) >= 0 ? k : AUTO; }
    static int nomor(String k) { for (int i = 0; i < ISI.length; i++) if (ISI[i][0].equals(k)) return i; return -1; }
    static String nama(Setelan s, String k) { int i = nomor(k); return k.equals(AUTO) ? s.t("Otomatis", "Automatic") : i < 0 ? s.t("Jas lab", "Lab coat") : s.t(ISI[i][1], ISI[i][2]); }
    /** kostum sesudah k, untuk tombol Ganti kostum di menu: sepuluh kostum bergiliran, lalu jas lab */
    static String berikut(String k) { int i = nomor(k); return i < 0 ? ISI[0][0] : i + 1 < ISI.length ? ISI[i + 1][0] : BIASA; }
    /** dari kata-kata bebas, misalnya "kostum tahun baru" atau "jas lab". null kalau tidak dikenal */
    static String cari(String t) {
        String q = " " + t.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim() + " "; if (q.contains(" otomatis ") || q.contains(" auto ") || q.contains(" automatic ")) return AUTO; if (q.contains(" jas ") || q.contains(" biasa ") || q.contains(" lab ") || q.contains(" coat ")) return BIASA;
        for (String[] k : ISI) { if (q.contains(" " + k[0] + " ") || q.contains(" " + k[1].toLowerCase(Locale.ROOT) + " ") || q.contains(" " + k[2].toLowerCase(Locale.ROOT) + " ") || q.contains(" " + k[1].toLowerCase(Locale.ROOT).replace("hari ", "") + " ")) return k[0]; }
        for (String[] k : ISI) for (String w : k[3].split(" ")) if (w.length() > 3 && q.contains(" " + w + " ")) return k[0]; return null;
    }
    /** ulang tahun Bimo: bulan * 100 + hari, atau 0 kalau belum diisi */
    static int ultah(Setelan s) { int u = s.angka("ultah", 0), b = u / 100, h = u % 100; return b >= 1 && b <= 12 && h >= 1 && h <= HARI[b - 1] ? u : 0; }
    static int panjangBulan(int b) { return HARI[b - 1]; }
}
