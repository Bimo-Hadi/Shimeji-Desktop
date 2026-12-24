package io.github.bimohadi.rona;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Hanya untuk APK percobaan: aplikasi lain tiruan untuk mencoba mengetik, layar penuh, dan sentuhan yang tembus. */
public final class UjiLayar extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); String m = String.valueOf(getIntent().getStringExtra("mode")); LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setBackgroundColor(m.startsWith("penuh") ? 0xff101820 : 0xfffffdf6);
        if (getIntent().hasExtra("arah")) setRequestedOrientation("miring".equals(getIntent().getStringExtra("arah")) ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        TextView t = new TextView(this); t.setText("Aplikasi contoh: " + m); t.setTextSize(20); t.setTextColor(m.startsWith("penuh") ? 0xffffffff : 0xff333333); t.setPadding(40, 60, 40, 20); l.addView(t); EditText e = new EditText(this); e.setHint("ketik di sini"); e.setTextSize(20); e.setPadding(40, 30, 40, 30); if (m.startsWith("ketik")) l.addView(e);
        TextView w = new TextView(this); w.setGravity(Gravity.CENTER); w.setText("isi"); w.setTextColor(0xff888888); l.addView(w, new LinearLayout.LayoutParams(-1, 0, 1)); if (m.equals("ketik")) getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE); setContentView(l);
        if (m.startsWith("penuh")) l.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override protected void onNewIntent(android.content.Intent i) { super.onNewIntent(i); setIntent(i); recreate(); }
    @Override public boolean dispatchTouchEvent(MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_DOWN) Log.i("RonaUji", "SAMPAI " + Math.round(e.getRawX()) + "," + Math.round(e.getRawY()) + " tertutup=" + ((e.getFlags() & MotionEvent.FLAG_WINDOW_IS_OBSCURED) != 0)); return super.dispatchTouchEvent(e); }
}
