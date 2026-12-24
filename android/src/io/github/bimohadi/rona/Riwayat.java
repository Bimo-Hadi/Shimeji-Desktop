package io.github.bimohadi.rona;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.os.Build;
import java.util.List;

/** Kenapa Rona terakhir kali berhenti, menurut catatan Android. Hanya untuk Info teknis. */
final class Riwayat {
    private Riwayat() { }
    static String akhir(Context c) {
        if (Build.VERSION.SDK_INT < 30) return ""; StringBuilder b = new StringBuilder();
        try { List<ApplicationExitInfo> l = c.getSystemService(ActivityManager.class).getHistoricalProcessExitReasons(null, 0, 3); for (ApplicationExitInfo i : l) b.append("exit ").append(i.getReason()).append('/').append(i.getStatus()).append(' ').append(new java.text.SimpleDateFormat("dd-MM HH:mm", java.util.Locale.ROOT).format(new java.util.Date(i.getTimestamp()))).append(i.getDescription() == null ? "" : " " + i.getDescription()).append('\n'); } catch (RuntimeException e) { return ""; } return b.toString();
    }
}
