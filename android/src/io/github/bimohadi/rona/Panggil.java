package io.github.bimohadi.rona;

import android.app.Activity;
import android.os.Bundle;

/** Rona sebagai asisten digital HP: tahan tombol home, lalu dia langsung mendengarkan. Halaman ini sendiri tidak pernah kelihatan. */
public final class Panggil extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); if (!Layanan.izin(this) || !Kunci.ada(new Setelan(this))) Utama.bukaTanya(this); else if (Layanan.ini != null && Layanan.ini.kelihatan()) Layanan.ini.tanya(false); else Layanan.perintah(this, Layanan.TANYA); finish(); overridePendingTransition(0, 0);
    }
}
