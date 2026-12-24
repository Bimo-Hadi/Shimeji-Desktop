package io.github.bimohadi.rona;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

/** Hanya untuk APK percobaan: menyuruh Rona dari adb dan mencatat keadaannya. */
public final class Uji {
    public static void pasang(Layanan l, Panggung p) {
        BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { String js = i.getStringExtra("js"); if (js != null) p.post(() -> Log.i("RonaUji", "hasil " + Inti.tanya("eval", js))); } };
        if (Build.VERSION.SDK_INT >= 33) l.registerReceiver(r, new IntentFilter("rona.uji"), Context.RECEIVER_EXPORTED); else l.registerReceiver(r, new IntentFilter("rona.uji"));
        Handler h = new Handler(Looper.getMainLooper()); h.postDelayed(new Runnable() { int n; long t = System.nanoTime(); @Override public void run() { if (Layanan.ini == null) return; h.postDelayed(this, 2000); int g = p.gambar; long w = System.nanoTime(); final double fps = (g - n) / ((w - t) / 1e9); n = g; t = w; p.post(() -> Log.i("RonaUji", String.format(java.util.Locale.ROOT, "%.1f fps | %s", fps, Inti.tanya("info", "")))); } }, 2000);
    }
}
