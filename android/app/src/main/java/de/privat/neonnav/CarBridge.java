package de.privat.neonnav;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

/** Verbindet die Handy-App (Capacitor) mit dem Android-Auto-Teil. */
final class CarBridge {
    private static final String PREFS = "neonnav";
    static final Handler MAIN = new Handler(Looper.getMainLooper());

    static volatile NeonSession session;

    private CarBridge() {}

    static boolean connected() {
        return session != null;
    }

    static boolean navigating() {
        NeonSession s = session;
        return s != null && s.navigating;
    }

    static String places(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("places", "{}");
    }

    static void setPlaces(Context c, String json) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("places", json).apply();
        MAIN.post(() -> {
            NeonSession s = session;
            if (s != null) s.refresh();
        });
    }

    static void toCar(String json) {
        NeonSession s = session;
        if (s != null) s.renderer.send(json);
    }

    static void toPhone(String json) {
        CarLinkPlugin p = CarLinkPlugin.instance;
        if (p != null) p.emit(json);
    }

    static void connectionChanged() {
        toPhone("{\"type\":\"car\",\"connected\":" + connected() + "}");
    }
}
