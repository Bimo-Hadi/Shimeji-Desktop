package io.github.bimohadi.rona;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Base64;
import android.util.Log;

/** Hanya untuk APK percobaan: mengisi daftar pengingat contoh, juga waktu Rona sedang tidak tampil. */
public final class UjiTerima extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String k = i.getStringExtra("kabar"); Setelan s = new Setelan(c); if (k != null) { String t = new String(Base64.decode(k, Base64.DEFAULT), java.nio.charset.StandardCharsets.UTF_8); s.tulis("kabar", t); s.tulis("etag", ""); s.waktu("kabarWaktu", System.currentTimeMillis()); Pengingat.terbaca = true; Pengingat.hitung(c, false); if (Layanan.ini != null) Layanan.ini.kabarBaru(t); }
        Log.i("RonaUji", "simpanan ok=" + s.isi("ok", "[]") + " lihat=" + s.isi("lihat", "{}") + " alarm=" + (s.waktu("alarm") - System.currentTimeMillis()) / 1000 + " aktif=" + s.aktif() + " layanan=" + (Layanan.ini != null));
    }
}
