package io.github.bimohadi.rona;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarm pengingat, tombol di notifikasi, dan HP yang baru dinyalakan. */
public final class Penerima extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction()), k = i.getStringExtra("k"); Setelan s = new Setelan(c);
        switch (a) {
            case Pengingat.SUDAH: case Pengingat.GESER: if (k != null) Pengingat.sudah(c, k, true); break;
            case Pengingat.NANTI: if (k != null) Pengingat.tunda(c, k, 10); break;
            case Intent.ACTION_BOOT_COMPLETED: case Intent.ACTION_MY_PACKAGE_REPLACED:
                Pengingat.siapkanKanal(c); Pengingat.pasangKerja(c); if (s.aktif() && (s.pilih("otomatis") || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) && Layanan.izin(c)) Layanan.perintah(c, Layanan.BUKA); kerjakan(c); break;
            case Pengingat.ALARM: case Intent.ACTION_TIME_CHANGED: case Intent.ACTION_TIMEZONE_CHANGED: kerjakan(c); break;
            default:
        }
    }
    private void kerjakan(Context c) { final PendingResult r = goAsync(); final Context q = c.getApplicationContext(); new Thread(() -> { try { Pengingat.hitungSekarang(q, true); Ucapan.tunggu(28000); } finally { r.finish(); } }, "Alarm").start(); }
}
