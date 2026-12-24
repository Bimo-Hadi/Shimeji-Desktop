package io.github.bimohadi.rona;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;

/** Ada internet atau tidak, menurut Android. */
final class Jaringan {
    private Jaringan() { }
    /** 0 = tidak tersambung ke mana pun, 1 = tersambung tapi belum terbukti ada internetnya, 2 = ada internet */
    static int ada(Context c) {
        try { ConnectivityManager m = c.getSystemService(ConnectivityManager.class); Network n = m.getActiveNetwork(); NetworkCapabilities q = n == null ? null : m.getNetworkCapabilities(n); return q == null || !q.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) ? 0 : q.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) ? 2 : 1; } catch (RuntimeException e) { return 1; }
    }
}
