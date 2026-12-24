package io.github.bimohadi.rona;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Nama Rona, huskynya, bonekanya, kucingnya, dan panggilan Bimo. Semuanya bisa diganti; di dalam kode selalu ditulis dengan nama aslinya. */
final class Nama {
    static final int RONA = 0, HUSKY = 1, BONEKA = 2, BIMO = 3, KUCING = 4, BANYAK = 5, MAKS = 16;
    static final String[] ASLI = {"Rona", "Salju", "Pip", "Bimo", "Awan"};
    private static final String[] KUNCI = {"namaRona", "namaHusky", "namaBoneka", "namaBimo", "namaKucing"};
    private static final Pattern CARI = Pattern.compile("\\{app\\}|\\b(?:Rona|Salju|Bimo|Awan)\\b(?!-Hadi)");
    private static volatile String[] kini;
    private Nama() { }

    static String[] semua(Setelan s) { String[] a = kini; if (a == null) { a = new String[BANYAK]; for (int i = 0; i < BANYAK; i++) { String v = s.isi(KUNCI[i], ""); a[i] = v.isEmpty() ? ASLI[i] : v; } kini = a; } return a; }
    static String satu(Setelan s, int i) { return semua(s)[i]; }

    /** hanya huruf Latin, angka, spasi, titik, petik, dan tanda hubung, supaya muat di balon dan bisa diucapkan */
    static String rapikan(String t) {
        StringBuilder b = new StringBuilder(); for (int i = 0; i < t.length(); ) { int c = t.codePointAt(i); i += Character.charCount(c); if (c == 0x2019) c = '\''; boolean ya = Character.isLetter(c) && c < 0x250 || c >= '0' && c <= '9' || c == '.' || c == '\'' || c == '-'; if (ya) b.appendCodePoint(c); else if (b.length() > 0 && b.charAt(b.length() - 1) != ' ') b.append(' '); }
        String r = b.toString().trim(); return r.length() > MAKS ? r.substring(0, MAKS).trim() : r;
    }
    /** false = nama itu tidak bisa dipakai */
    static boolean simpan(Setelan s, int i, String t) { String r = rapikan(t); if (r.isEmpty() || !r.matches(".*\\p{L}.*")) return false; s.tulis(KUNCI[i], r.equals(ASLI[i]) ? "" : r); kini = null; return true; }

    /** mengganti nama asli di sebuah tulisan dengan nama pilihan Bimo */
    static String pasang(Setelan s, String t) {
        Matcher m = CARI.matcher(t); if (!m.find()) return t; String[] a = semua(s); StringBuffer b = new StringBuffer(); do { String q = m.group(); m.appendReplacement(b, Matcher.quoteReplacement(q.equals("Rona") ? a[RONA] : q.equals("Salju") ? a[HUSKY] : q.equals("Bimo") ? a[BIMO] : q.equals("Awan") ? a[KUCING] : "Rona")); } while (m.find()); return m.appendTail(b).toString();
    }
}
