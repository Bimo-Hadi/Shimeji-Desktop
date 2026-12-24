package io.github.bimohadi.rona;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** Tombol Rona di panel cepat: sekali ketuk untuk memanggil atau menyembunyikannya. */
public final class Ubin extends TileService {
    static void perbarui(Context c) { try { requestListeningState(c, new ComponentName(c, Ubin.class)); } catch (RuntimeException e) { /* tombolnya belum dipasang */ } }
    @Override public void onStartListening() { Tile t = getQsTile(); if (t == null) return; Setelan s = new Setelan(this); boolean a = s.aktif() && Layanan.izin(this) && Layanan.ini != null; t.setState(a ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE); t.setLabel(Nama.satu(s, Nama.RONA)); if (Build.VERSION.SDK_INT >= 29) t.setSubtitle(a ? s.t("Di layar", "On screen") : s.t("Sembunyi", "Hidden")); t.updateTile(); }
    @SuppressWarnings("deprecation") @android.annotation.SuppressLint("StartActivityAndCollapseDeprecated")
    @Override public void onClick() {
        Setelan s = new Setelan(this); if (!Layanan.izin(this)) { Intent i = new Intent(this, Utama.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE)); else startActivityAndCollapse(i); return; }
        Layanan.perintah(this, s.aktif() && Layanan.ini != null ? Layanan.SEMBUNYI : Layanan.TAMPIL);
    }
}
