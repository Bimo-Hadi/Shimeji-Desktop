package io.github.bimohadi.rona;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.InputDevice;
import android.view.MotionEvent;

/** Hanya untuk APK percobaan: menyuruh Rona dari adb dan mencatat keadaannya. */
public final class Uji {
    public static void pasang(final Layanan l, final Panggung p) {
        BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
            final String js = i.getStringExtra("js"); if (js != null) p.post(() -> Log.i("RonaUji", "hasil " + Inti.tanya("eval", js)));
            String c2 = i.getStringExtra("cubit"); if (c2 != null) cubit(l, p, Float.parseFloat(c2)); int n = i.getIntExtra("suruh", 0); if (n > 0) l.suruh(n); if (i.hasExtra("menu")) l.bukaMenu();
        } };
        if (Build.VERSION.SDK_INT >= 33) l.registerReceiver(r, new IntentFilter("rona.uji"), Context.RECEIVER_EXPORTED); else l.registerReceiver(r, new IntentFilter("rona.uji"));
        final String[] gerak = {""}; final Handler h = new Handler(Looper.getMainLooper()); h.postDelayed(new Runnable() { @Override public void run() { if (Layanan.ini != l) return; h.postDelayed(this, 90); p.lihat(() -> { String g = Inti.tanya("eval", "brain.act.n"); if (g != null && !g.equals(gerak[0])) { gerak[0] = g; Log.i("RonaUji", "GERAK " + g); } }); } }, 500);
        h.postDelayed(new Runnable() { int n; long t = System.nanoTime(); @Override public void run() { if (Layanan.ini != l) return; h.postDelayed(this, 2000); int g = p.gambar; long w = System.nanoTime(); final double fps = (g - n) / ((w - t) / 1e9); n = g; t = w; p.lihat(() -> Log.i("RonaUji", String.format(java.util.Locale.ROOT, "%.1f fps | %s", fps, Inti.tanya("info", "")))); } }, 2000);
    }

    // dua jari tiruan di badan Rona, lewat jalur yang sama dengan sentuhan sungguhan
    private static void cubit(final Layanan l, final Panggung p, final float kali) {
        p.post(() -> { String[] k = Inti.tanya("kotak", "").split(","); final float x = (Float.parseFloat(k[0]) + Float.parseFloat(k[2])) / 2, y = Float.parseFloat(k[1]) * 0.6f + Float.parseFloat(k[3]) * 0.4f; new Handler(Looper.getMainLooper()).post(() -> {
            Jendela j = l.jendelaDi(x, y); if (j == null) { Log.i("RonaUji", "cubit: tidak ada jendela di " + x + "," + y); return; } long t = SystemClock.uptimeMillis(); float r = 30; kirim(l, j, t, t, MotionEvent.ACTION_DOWN, x, y, r, 1); kirim(l, j, t, t + 8, MotionEvent.ACTION_POINTER_DOWN | 1 << 8, x, y, r, 2);
            for (int i = 1; i <= 12; i++) kirim(l, j, t, t + 8 + i * 16, MotionEvent.ACTION_MOVE, x, y, r * (1 + (kali - 1) * i / 12), 2); kirim(l, j, t, t + 220, MotionEvent.ACTION_POINTER_UP | 1 << 8, x, y, r * kali, 2); kirim(l, j, t, t + 230, MotionEvent.ACTION_UP, x, y, r * kali, 1); p.post(() -> Log.i("RonaUji", "cubit selesai, tinggi " + Inti.panggil("tinggi")));
        }); });
    }
    private static void kirim(Layanan l, Jendela j, long t0, long t, int a, float x, float y, float r, int n) {
        MotionEvent.PointerProperties[] p = new MotionEvent.PointerProperties[n]; MotionEvent.PointerCoords[] c = new MotionEvent.PointerCoords[n]; for (int i = 0; i < n; i++) { p[i] = new MotionEvent.PointerProperties(); p[i].id = i; p[i].toolType = MotionEvent.TOOL_TYPE_FINGER; c[i] = new MotionEvent.PointerCoords(); c[i].x = x + (i == 0 ? -r : r); c[i].y = y; c[i].pressure = c[i].size = 1; }
        MotionEvent e = MotionEvent.obtain(t0, t, a, n, p, c, 0, 0, 1, 1, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0); l.sentuh(j, e); e.recycle();
    }
}
