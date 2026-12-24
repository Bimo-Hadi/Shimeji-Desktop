package io.github.bimohadi.rona;

import android.content.Context;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Perintah sederhana yang dikerjakan di HP ini tanpa internet: jam, jadwal, pengingat, musik, dan tingkah Rona. Kalimatnya dibaca oleh jadwal.js. */
final class Luring {
    private Luring() { }
    /** null = tidak dimengerti. pasti = hanya yang jelas dan tidak butuh Gemini (jam, musik, tingkah), dipakai selagi internetnya ada */
    static Gemini.Jawaban jawab(Context c, String kalimat, boolean pasti) {
        try {
            Setelan s = new Setelan(c); Inti.siapkan(c.getAssets()); JSONArray d = new JSONArray(); for (Pengingat.Isi x : Pengingat.daftar) d.put(new JSONObject().put("id", x.id).put("judul", x.judul).put("w", x.w).put("jam", x.jam ? 1 : 0).put("lewat", x.lewat ? 1 : 0).put("sudah", x.sudah ? 1 : 0));
            String t = Inti.s(Inti.jadwal(Inti.b(new JSONObject().put("luring", kalimat).put("now", Pengingat.kini()).put("en", s.inggris() ? 1 : 0).put("nama", Nama.satu(s, Nama.RONA)).put("daftar", d).toString()))); if (t == null) return null; JSONObject o = new JSONObject(t); String apa = o.optString("apa"); if (apa.isEmpty() || pasti && !apa.matches("jam|musik|tingkah")) return null;
            Gemini.Jawaban j = new Gemini.Jawaban(); j.kode = Gemini.BAIK; j.luring = true; j.teks = Nama.pasang(s, o.optString("teks")); j.lanjut = o.optInt("lanjut") == 1; j.suasana = apa.equals("tanya") ? "bingung" : "senang"; j.musik = o.optString("musik"); j.menit = o.optInt("menit"); j.tingkah = o.optString("tingkah"); if (o.has("hapus")) j.hapus.add(o.getInt("hapus"));
            JSONObject k = o.optJSONObject("catat"); if (k != null) j.catat.add(new String[]{k.getString("judul"), k.getString("tanggal"), k.getString("jam"), k.getString("ulang"), ""}); return j;
        } catch (JSONException | RuntimeException e) { Log.w("Rona", "perintah tanpa internet", e); return null; }
    }
}
