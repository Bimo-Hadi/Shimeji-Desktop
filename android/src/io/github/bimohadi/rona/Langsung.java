package io.github.bimohadi.rona;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Ngobrol langsung dengan Gemini Live. Satu sambungan dibiarkan terbuka: suara Bimo mengalir ke sana sambil dia bicara, dan suara jawabannya mengalir balik sambil dipikirkan.
 *  Semua kabarnya sampai di benang utama. */
final class Langsung {
    static String alamat = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";
    private static final String[] MODEL = {"gemini-3.8-live", "gemini-2.5-flash-native-audio-latest"};
    interface Pendengar {
        /** yang tertangkap dari suara Bimo sejauh ini */ void dengar(String t);
        /** jawaban sejauh ini */ void kata(String t);
        void suara(byte[] d, String jenis);
        /** Gemini minta sesuatu dikerjakan di HP ini. Hasilnya dikirim lewat hasil() */ void tugas(String id, String nama, JSONObject isi);
        void selesai();
        /** sambungannya tidak bisa dipakai lagi */ void putus(int kode, String sebab);
    }
    private static int cara, model; private static long libur; private static String sebabLibur = "";
    private final Handler h = new Handler(Looper.getMainLooper()); private final LinkedBlockingQueue<String> kirim = new LinkedBlockingQueue<>(); private final String kunci, petunjuk, penyuara; private volatile Pendengar l; private volatile Kabel k; private volatile boolean siap, tutup, giliran; private final long lahir = SystemClock.elapsedRealtime(); private volatile long dipakai = lahir;
    private final java.io.ByteArrayOutputStream kumpul = new java.io.ByteArrayOutputStream(); private final StringBuilder dengar = new StringBuilder(), kata = new StringBuilder(); private volatile boolean mulai; private int nSuara, nTugas;

    /** baru saja gagal atau jatahnya habis: untuk sementara pakai cara biasa */
    static boolean bisa() { return SystemClock.elapsedRealtime() > libur; }
    static String keterangan() { return bisa() ? "siap, cara " + cara + "." + model : "istirahat " + (libur - SystemClock.elapsedRealtime()) / 1000 + " dtk: " + sebabLibur; }
    static void istirahat(long ms, String sebab) { libur = Math.max(libur, SystemClock.elapsedRealtime() + ms); sebabLibur = sebab; }
    static void cobaLagi() { libur = 0; }

    Langsung(Context c, String petunjuk, Pendengar l) { Setelan s = new Setelan(c); kunci = Kunci.baca(s); penyuara = s.isi("penyuara", "Leda"); this.petunjuk = petunjuk; this.l = l; Thread t = new Thread(this::jalan, "Langsung"); t.setDaemon(true); t.start(); }
    void pendengar(Pendengar l) { this.l = l; }
    /** Bimo sudah mulai bicara tapi belum selesai */
    boolean menggantung() { return mulai; }
    boolean siap() { return siap && !tutup; } boolean hidup() { return !tutup; }
    /** sudah berapa lama tidak dipakai, dalam milidetik */
    long nganggur() { return giliran ? 0 : SystemClock.elapsedRealtime() - dipakai; } long umur() { return SystemClock.elapsedRealtime() - lahir; }
    /** suara yang belum sempat terkirim, dalam pesan (masing-masing seperdelapan detik) */
    int tunggakan() { return kirim.size(); }

    // ------------------------------------------------------------------ dari HP ke Gemini
    private static final int SEPOTONG = Dengar.HZ / 8 * 2;
    /** suara Bimo, boleh dari benang mana pun */
    synchronized void suara(short[] d, int awal, int n) {
        if (tutup) return; if (!mulai) { mulai = true; mulaiGiliran(); antre("{\"realtimeInput\":{\"activityStart\":{}}}"); } for (int i = 0; i < n; i++) { short v = d[awal + i]; kumpul.write(v); kumpul.write(v >> 8); } if (kumpul.size() >= SEPOTONG) kirimKumpulan();
    }
    private void kirimKumpulan() { if (kumpul.size() == 0) return; antre("{\"realtimeInput\":{\"audio\":{\"mimeType\":\"audio/pcm;rate=16000\",\"data\":\"" + Base64.encodeToString(kumpul.toByteArray(), Base64.NO_WRAP) + "\"}}}"); kumpul.reset(); }
    /** Bimo selesai bicara, sekarang giliran Gemini */
    synchronized void akhir() { if (!mulai) return; kirimKumpulan(); mulai = false; antre("{\"realtimeInput\":{\"activityEnd\":{}}}"); }
    /** pertanyaan yang diketik */
    synchronized void tulis(String t) { mulaiGiliran(); try { antre(new JSONObject().put("realtimeInput", new JSONObject().put("text", t)).toString()); } catch (JSONException e) { Log.w("Rona", e); } }
    void hasil(String id, String nama, String isi) { try { antre(new JSONObject().put("toolResponse", new JSONObject().put("functionResponses", new JSONArray().put(new JSONObject().put("id", id).put("name", nama).put("response", new JSONObject().put("result", isi))))).toString()); } catch (JSONException e) { Log.w("Rona", e); } }
    private void mulaiGiliran() { giliran = true; dipakai = SystemClock.elapsedRealtime(); synchronized (dengar) { dengar.setLength(0); kata.setLength(0); nSuara = nTugas = 0; } }
    private void antre(String t) { dipakai = SystemClock.elapsedRealtime(); kirim.add(t); }
    void tutup() { if (tutup) return; tutup = true; kirim.add(""); final Kabel q = k; if (q != null) new Thread(q::tutup, "Langsung tutup").start(); }

    // ------------------------------------------------------------------ sambungannya
    private void jalan() {
        IOException g = null; int coba = 0; long batas = SystemClock.elapsedRealtime() + 9000;
        while (!tutup && coba++ < 6 && SystemClock.elapsedRealtime() < batas) {
            Kabel q = null; try { q = Kabel.buka(alamat + "?key=" + kunci, 5000); k = q; if (tutup) { q.tutup(); return; } q.kirim(pembuka()); final Kabel r = q; r.dengar(this::terima); return; }
            catch (Kabel.Ditolak e) { g = e; String t = String.valueOf(e.getMessage()).toLowerCase(Locale.ROOT); if (siap || tutup) break; if (t.contains("api key") || e.kode == 401 || e.kode == 403) { istirahat(600000, "kunci"); break; } if (t.contains("quota") || t.contains("exhausted") || e.kode == 429) { istirahat(30 * 60000, "jatah"); break; }
                if ((t.contains("not found") || t.contains("not supported") || t.contains("models/") || e.kode == 404) && model < MODEL.length - 1 && !t.contains("payload")) model++; else if (cara < 2 && (e.kode == 1007 || e.kode == 1008 || e.kode == 1003 || e.kode == 400)) cara++; else if (coba > 2) break; }
            catch (IOException | RuntimeException e) { g = e instanceof IOException ? (IOException) e : new IOException(e); if (siap || tutup) break; try { Thread.sleep(300L * coba); } catch (InterruptedException x) { break; } }
            finally { if (q != null && !siap) q.tutup(); }
        }
        final boolean sudahSiap = siap; if (tutup) return; tutup = true; kirim.add(""); final int kode = g instanceof Kabel.Ditolak ? ((Kabel.Ditolak) g).kode : 0; final String sebab = String.valueOf(g).replace(kunci.isEmpty() ? "\n" : kunci, "..."); Log.i("Rona", "obrolan langsung putus: " + sebab); if (!sudahSiap) istirahat(120000, sebab); h.post(() -> { Pendengar p = l; if (p != null) p.putus(kode, sebab); });
    }
    private void menulis() { try { while (!tutup) { String t = kirim.poll(20, TimeUnit.SECONDS); if (t == null) continue; if (t.isEmpty() || tutup) return; k.kirim(t); } } catch (IOException e) { Log.i("Rona", "kirim langsung: " + e); final Kabel q = k; if (q != null) q.tutup(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

    private String pembuka() throws IOException {
        try {
            JSONObject suara = new JSONObject().put("voiceConfig", new JSONObject().put("prebuiltVoiceConfig", new JSONObject().put("voiceName", penyuara))); JSONObject s = new JSONObject().put("model", "models/" + MODEL[model]); if (cara < 2) s.put("generationConfig", new JSONObject().put("responseModalities", new JSONArray().put("AUDIO")).put("speechConfig", suara)); else s.put("responseModalities", new JSONArray().put("AUDIO")).put("speechConfig", suara);
            s.put("systemInstruction", new JSONObject().put("parts", new JSONArray().put(new JSONObject().put("text", petunjuk)))).put("tools", new JSONArray().put(new JSONObject().put("functionDeclarations", alat(cara == 0)))).put("realtimeInputConfig", new JSONObject().put("automaticActivityDetection", new JSONObject().put("disabled", true))).put("inputAudioTranscription", new JSONObject()).put("outputAudioTranscription", new JSONObject()); return new JSONObject().put("setup", s).toString();
        } catch (JSONException e) { throw new IOException(e); }
    }
    private static JSONObject isian(String jenis, String ket) throws JSONException { return new JSONObject().put("type", jenis).put("description", ket); }
    private static JSONObject satu(String nama, String ket, JSONObject isi, boolean tunggu, String... perlu) throws JSONException { JSONArray p = new JSONArray(); for (String q : perlu) p.put(q); JSONObject o = new JSONObject().put("name", nama).put("description", ket).put("parameters", new JSONObject().put("type", "OBJECT").put("properties", isi).put("required", p)); if (tunggu) o.put("behavior", "BLOCKING"); return o; }
    /** yang bisa dikerjakan Rona di HP ini atas permintaan Bimo */
    private static JSONArray alat(boolean t) throws JSONException {
        return new JSONArray().put(satu("catat_pengingat", "Mencatat satu pengingat. Hanya dipakai kalau tanggal dan jamnya sudah jelas.", new JSONObject().put("judul", isian("STRING", "nama kegiatannya saja, tanpa waktu")).put("tanggal", isian("STRING", "YYYY-MM-DD")).put("jam", isian("STRING", "HH.MM, 24 jam")).put("ulangi", isian("STRING", "sekali, hari, minggu, atau bulan")).put("pribadi", isian("BOOLEAN", "true kalau isinya pribadi atau Bimo bilang rahasia")), t, "judul", "tanggal", "jam"))
            .put(satu("hapus_pengingat", "Menghapus atau membatalkan satu pengingat.", new JSONObject().put("nomor", isian("INTEGER", "nomor di dalam kurung siku dari daftar pengingat")), t, "nomor"))
            .put(satu("setel_musik", "Menyetel atau menghentikan musik.", new JSONObject().put("musik", isian("STRING", "joget, fokus, santai, tidur, berhenti, lanjut, jeda, berikut, sebelum, atau cari")).put("menit", isian("INTEGER", "lamanya, 0 kalau tidak disebut")).put("judul", isian("STRING", "judul lagu atau penyanyi, hanya untuk cari")), t, "musik"))
            .put(satu("ganti_nama", "Mengganti nama.", new JSONObject().put("siapa", isian("STRING", "rona, husky, boneka, kucing, atau bimo")).put("nama", isian("STRING", "nama barunya")), t, "siapa", "nama"))
            .put(satu("lakukan", "Melakukan satu tingkah di layar HP Bimo.", new JSONObject().put("tingkah", isian("STRING", "salah satu dari: " + Gemini.TINGKAH)), t, "tingkah"))
            .put(satu("simpan_ingatan", "Mengingat satu hal tentang Bimo untuk seterusnya.", new JSONObject().put("isi", isian("STRING", "satu kalimat pendek yang jelas tanpa melihat obrolan ini")), t, "isi"))
            .put(satu("hapus_ingatan", "Melupakan satu hal tentang Bimo.", new JSONObject().put("nomor", isian("INTEGER", "angka sesudah huruf i di dalam kurung siku dari daftar yang kamu ingat")), t, "nomor"))
            .put(satu("cari_obrolan", "Membuka catatan obrolan lama dengan Bimo di HP ini.", new JSONObject().put("kata", isian("STRING", "dua sampai lima kata kunci, atau tanggal YYYY-MM-DD")), t, "kata"));
    }

    // ------------------------------------------------------------------ dari Gemini ke HP
    private void kabari(final java.util.function.Consumer<Pendengar> f) { h.post(() -> { Pendengar p = l; if (p != null && !tutup) f.accept(p); }); }
    private void terima(String t) {
        try {
            JSONObject o = new JSONObject(t); if (o.has("setupComplete")) { siap = true; Log.i("Rona", "obrolan langsung siap dalam " + umur() + " ms, " + MODEL[model] + " cara " + cara); Thread w = new Thread(this::menulis, "Langsung kirim"); w.setDaemon(true); w.start(); }
            JSONObject a = o.optJSONObject("toolCall"); JSONArray f = a == null ? null : a.optJSONArray("functionCalls"); if (f != null) { dipakai = SystemClock.elapsedRealtime(); for (int i = 0; i < f.length(); i++) { nTugas++; JSONObject q = f.getJSONObject(i); final String id = q.optString("id"), n = q.optString("name"); final JSONObject isi = q.optJSONObject("args") == null ? new JSONObject() : q.getJSONObject("args"); kabari(p -> p.tugas(id, n, isi)); } }
            JSONObject c = o.optJSONObject("serverContent"); if (c == null) return; dipakai = SystemClock.elapsedRealtime();
            JSONObject x = c.optJSONObject("inputTranscription"); if (x != null && !x.optString("text").isEmpty()) { final String q; synchronized (dengar) { q = dengar.append(x.getString("text")).toString(); } kabari(p -> p.dengar(q.trim())); }
            x = c.optJSONObject("outputTranscription"); if (x != null && !x.optString("text").isEmpty()) { final String q; synchronized (dengar) { q = kata.append(x.getString("text")).toString(); } kabari(p -> p.kata(q)); }
            x = c.optJSONObject("modelTurn"); JSONArray b = x == null ? null : x.optJSONArray("parts"); for (int i = 0; b != null && i < b.length(); i++) { JSONObject d = b.getJSONObject(i).optJSONObject("inlineData"); if (d == null) continue; final byte[] y = Base64.decode(d.getString("data"), Base64.DEFAULT); final String j = d.optString("mimeType"); if (y.length < 2) continue; nSuara++; kabari(p -> p.suara(y, j)); }
            if (c.optBoolean("turnComplete") || c.optBoolean("interrupted")) { final boolean ada; synchronized (dengar) { ada = nSuara > 0 || kata.length() > 0; } if (ada) { giliran = false; kabari(Pendengar::selesai); } else if (nTugas > 0) h.postDelayed(() -> { Pendengar p = l; final boolean diam; synchronized (dengar) { diam = nSuara == 0 && kata.length() == 0; } if (p != null && !tutup && giliran && diam) { giliran = false; p.selesai(); } }, 3500); } // tugasnya dikerjakan tanpa berkata apa-apa
        } catch (JSONException e) { Log.w("Rona", "pesan langsung tidak terbaca: " + (t.length() > 160 ? t.substring(0, 160) : t)); }
    }
}
