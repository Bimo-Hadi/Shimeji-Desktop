package io.github.bimohadi.rona;

import android.content.res.AssetManager;
import android.view.Surface;
import java.nio.charset.StandardCharsets;

/** Jembatan ke inti Rona yang ditulis dalam C (jni/). Selain jadwal(), semuanya hanya boleh dipanggil dari benang gambar. */
final class Inti {
    static { System.loadLibrary("rona"); }

    private Inti() { }

    static native void siapkan(AssetManager a);
    static native void zona(double ms);
    static native boolean mulai(Panggung p, byte[] atur);
    static native void henti();
    static native int bingkai(double dt, double cpu, double nyata, double langkah);
    static native double angka(String fn, double[] a);
    static native byte[] teks(String fn, byte[] isi);
    static native byte[] jadwal(byte[] perintah);
    static native void jendelaAda(int i, Surface s, int x, int y, int w, int h);
    static native void jendelaHilang(int i);
    static native void jendelaBebas(int i);
    static native byte[] galat();
    static native byte[] grafis();
    static native int pulih();

    static byte[] b(String s) { return s.getBytes(StandardCharsets.UTF_8); }
    static String s(byte[] b) { return b == null ? null : new String(b, StandardCharsets.UTF_8); }
    static double panggil(String fn, double... a) { return angka(fn, a); }
    static String tanya(String fn, String isi) { return s(teks(fn, b(isi))); }
}
