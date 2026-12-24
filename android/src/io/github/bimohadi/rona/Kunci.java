package io.github.bimohadi.rona;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.util.Log;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Kunci Gemini dan izin GitHub milik Bimo. Disimpan terenkripsi di HP ini saja; kunci enkripsinya dijaga Android dan tidak bisa disalin keluar. */
final class Kunci {
    static final String GEMINI = "kunciGemini", GITHUB = "kunciGithub"; private static final String NAMA = "rona-gemini";
    private static final java.util.Map<String, String> cadangan = new java.util.HashMap<>();
    private Kunci() { }

    static String baca(Setelan s) { return baca(s, GEMINI); }
    static synchronized String baca(Setelan s, String mana) {
        String ada = cadangan.get(mana); if (ada != null) return ada; ada = buka(s.isi(mana, "")); cadangan.put(mana, ada); return ada;
    }
    private static String buka(String t) {
        if (t.isEmpty()) return "";
        try { if (t.startsWith("p:")) return new String(Base64.decode(t.substring(2), Base64.NO_WRAP), StandardCharsets.UTF_8); byte[] b = Base64.decode(t, Base64.NO_WRAP); Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, rahasia(), new GCMParameterSpec(128, b, 0, 12)); return new String(c.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8); }
        catch (Exception e) { Log.w("Rona", "kunci tidak terbaca, perlu ditempel lagi: " + e.getClass().getSimpleName()); return ""; }
    }

    static void simpan(Setelan s, String kunci) { simpan(s, GEMINI, kunci); }
    static synchronized void simpan(Setelan s, String mana, String kunci) {
        cadangan.put(mana, kunci); if (kunci.isEmpty()) { s.tulis(mana, ""); return; } byte[] isi = kunci.getBytes(StandardCharsets.UTF_8);
        try { Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, rahasia()); byte[] iv = c.getIV(), k = c.doFinal(isi), o = new byte[12 + k.length]; System.arraycopy(iv, 0, o, 0, 12); System.arraycopy(k, 0, o, 12, k.length); s.tulis(mana, Base64.encodeToString(o, Base64.NO_WRAP)); }
        catch (Exception e) { Log.w("Rona", "penyimpan kunci HP tidak bisa dipakai: " + e.getClass().getSimpleName()); s.tulis(mana, "p:" + Base64.encodeToString(isi, Base64.NO_WRAP)); } // tetap hanya bisa dibaca aplikasi ini
    }

    static boolean ada(Setelan s) { return !baca(s).isEmpty(); }
    static boolean github(Setelan s) { return !baca(s, GITHUB).isEmpty(); }

    private static SecretKey rahasia() throws Exception {
        KeyStore k = KeyStore.getInstance("AndroidKeyStore"); k.load(null); if (k.containsAlias(NAMA)) return (SecretKey) k.getKey(NAMA, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); g.init(new KeyGenParameterSpec.Builder(NAMA, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build()); return g.generateKey();
    }
}
