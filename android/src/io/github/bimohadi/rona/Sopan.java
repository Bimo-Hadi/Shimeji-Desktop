package io.github.bimohadi.rona;

import android.app.Activity;
import android.os.Build;
import android.view.WindowInsets;
import android.widget.EditText;

/** Selama papan ketik terbuka di halaman aplikasi ini, Rona jadi bening dan tidak menghalangi isiannya. */
final class Sopan {
    private final Activity a; private boolean ketik, depan;
    Sopan(Activity a) { this.a = a; a.getWindow().getDecorView().getViewTreeObserver().addOnGlobalLayoutListener(this::cek); }
    void depan(boolean v) { depan = v; if (v) cek(); else { ketik = false; if (Layanan.ini != null) Layanan.ini.sopan(false); } }
    private void cek() {
        WindowInsets i = a.getWindow().getDecorView().getRootWindowInsets(); if (i == null) return; boolean k = depan && (Build.VERSION.SDK_INT >= 30 ? i.isVisible(WindowInsets.Type.ime()) : i.getSystemWindowInsetBottom() > 160 * a.getResources().getDisplayMetrics().density) && a.getCurrentFocus() instanceof EditText;
        if (k == ketik) return; ketik = k; if (Layanan.ini != null) Layanan.ini.sopan(k);
    }
}
