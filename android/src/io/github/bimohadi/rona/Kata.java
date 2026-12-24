package io.github.bimohadi.rona;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Angka dan jam yang ditulis dengan kata, supaya terdengar wajar waktu diucapkan. */
final class Kata {
    private static final String[] ID = {"nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"};
    private static final String[] EN = {"zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"}, PULUH = {"", "", "twenty", "thirty", "forty", "fifty"};
    private static final Pattern JAM = Pattern.compile("\\b(jam|pukul|at) (\\d{1,2})[.:](\\d{2})\\b(?! ?(?:pagi|siang|sore|malam|am\\b|pm\\b))", Pattern.CASE_INSENSITIVE), JAM2 = Pattern.compile("\\b(jam|pukul) (\\d{1,2})[.:](\\d{2})\\b", Pattern.CASE_INSENSITIVE);
    private Kata() { }

    static String angka(int n, boolean en) {
        if (en) return n < 20 ? EN[n] : PULUH[n / 10] + (n % 10 == 0 ? "" : " " + EN[n % 10]); return n < 12 ? ID[n] : n < 20 ? ID[n - 10] + " belas" : ID[n / 10] + " puluh" + (n % 10 == 0 ? "" : " " + ID[n % 10]);
    }
    private static String dua(int h) { return angka(h % 12 == 0 ? 12 : h % 12, false); }
    /** 9, 0 = sembilan pagi; 13, 30 = setengah dua siang; 18, 45 = tujuh kurang lima belas malam */
    static String jam(int h, int m, boolean en) {
        if (en) return angka(h % 12 == 0 ? 12 : h % 12, true) + (m == 0 ? "" : " " + (m < 10 ? "oh " : "") + angka(m, true)) + (h < 12 ? " a.m." : " p.m.");
        String w = h < 1 ? "malam" : h < 4 ? "dini hari" : h < 11 ? "pagi" : h < 15 ? "siang" : h < 18 ? "sore" : "malam"; return (m == 0 ? dua(h) : m == 30 ? "setengah " + dua(h + 1) : m == 45 ? dua(h + 1) + " kurang lima belas" : dua(h) + " lewat " + angka(m, false)) + " " + w;
    }
    /** kalimat untuk dibacakan: jam 09.00 menjadi jam sembilan pagi */
    static String lisan(String t, boolean en) {
        for (int k = 0; k < 2; k++) { Matcher m = (k == 0 ? JAM : JAM2).matcher(t); StringBuffer b = new StringBuffer(); while (m.find()) { int h = Integer.parseInt(m.group(2)), n = Integer.parseInt(m.group(3)); String q = h > 23 || n > 59 ? m.group() : m.group(1) + " " + (k == 0 ? jam(h, n, m.group(1).equalsIgnoreCase("at")) : n == 0 ? dua(h) : n == 30 ? "setengah " + dua(h + 1) : dua(h) + " lewat " + angka(n, false)); m.appendReplacement(b, Matcher.quoteReplacement(q)); } t = m.appendTail(b).toString(); }
        return t.replaceAll("[~*_]+", "").replace(" & ", en ? " and " : " dan ").replace(".m..", ".m.");
    }
}
