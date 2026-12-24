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

/** Kunci Gemini milik Bimo. Disimpan terenkripsi di HP ini saja; kunci enkripsinya dijaga Android dan tidak bisa disalin keluar. */
final class Kunci {
    private static final String NAMA = "rona-gemini", ISI = "kunciGemini";
    private static String cadangan;
    private Kunci() { }

    static synchronized String baca(Setelan s) {
        if (cadangan != null) return cadangan; String t = s.isi(ISI, ""); if (t.isEmpty()) return cadangan = "";
        try { if (t.startsWith("p:")) return cadangan = new String(Base64.decode(t.substring(2), Base64.NO_WRAP), StandardCharsets.UTF_8); byte[] b = Base64.decode(t, Base64.NO_WRAP); Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, rahasia(), new GCMParameterSpec(128, b, 0, 12)); return cadangan = new String(c.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8); }
        catch (Exception e) { Log.w("Rona", "kunci tidak terbaca, perlu ditempel lagi: " + e.getClass().getSimpleName()); return cadangan = ""; }
    }

    static synchronized void simpan(Setelan s, String kunci) {
        cadangan = kunci; if (kunci.isEmpty()) { s.tulis(ISI, ""); return; } byte[] isi = kunci.getBytes(StandardCharsets.UTF_8);
        try { Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, rahasia()); byte[] iv = c.getIV(), k = c.doFinal(isi), o = new byte[12 + k.length]; System.arraycopy(iv, 0, o, 0, 12); System.arraycopy(k, 0, o, 12, k.length); s.tulis(ISI, Base64.encodeToString(o, Base64.NO_WRAP)); }
        catch (Exception e) { Log.w("Rona", "penyimpan kunci HP tidak bisa dipakai: " + e.getClass().getSimpleName()); s.tulis(ISI, "p:" + Base64.encodeToString(isi, Base64.NO_WRAP)); } // tetap hanya bisa dibaca aplikasi ini
    }

    static boolean ada(Setelan s) { return !baca(s).isEmpty(); }

    private static SecretKey rahasia() throws Exception {
        KeyStore k = KeyStore.getInstance("AndroidKeyStore"); k.load(null); if (k.containsAlias(NAMA)) return (SecretKey) k.getKey(NAMA, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); g.init(new KeyGenParameterSpec.Builder(NAMA, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build()); return g.generateKey();
    }
}
