package de.privat.neonnav;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import androidx.annotation.NonNull;
import androidx.car.app.AppManager;
import androidx.car.app.Screen;
import androidx.car.app.Session;
import androidx.car.app.navigation.NavigationManager;
import androidx.car.app.navigation.NavigationManagerCallback;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;
import java.util.Locale;
import org.json.JSONObject;

/** Eine Android-Auto-Sitzung: Karte, Standort, Sprachansagen und Navigationsstatus. */
public class NeonSession extends Session implements DefaultLifecycleObserver {

    CarMapRenderer renderer;
    NavScreen screen;
    boolean navigating;
    boolean muted;

    private NavigationManager navManager;
    private TextToSpeech tts;
    private boolean ttsReady;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private LocationManager locationManager;
    private long lastGpsFix;
    private final LocationListener locationListener = this::onLocation;

    private static final AudioAttributes SPEECH = new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build();

    @NonNull
    @Override
    public Screen onCreateScreen(@NonNull Intent intent) {
        getLifecycle().addObserver(this);
        Context c = getCarContext();

        renderer = new CarMapRenderer(getCarContext(), this);
        getCarContext().getCarService(AppManager.class).setSurfaceCallback(renderer);

        navManager = getCarContext().getCarService(NavigationManager.class);
        navManager.setNavigationManagerCallback(new NavigationManagerCallback() {
            @Override
            public void onStopNavigation() {
                renderer.send("{\"type\":\"stop\"}");
            }
        });

        audio = c.getSystemService(AudioManager.class);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(SPEECH)
            .build();
        tts = new TextToSpeech(c, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (ttsReady) {
                tts.setLanguage(Locale.GERMANY);
                tts.setAudioAttributes(SPEECH);
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { audio.abandonAudioFocusRequest(focus); }
            @Override public void onError(String id) { audio.abandonAudioFocusRequest(focus); }
        });

        startLocation();
        screen = new NavScreen(getCarContext(), this);
        CarBridge.session = this;
        CarBridge.connectionChanged();
        return screen;
    }

    @Override
    public void onDestroy(@NonNull LifecycleOwner owner) {
        if (locationManager != null) locationManager.removeUpdates(locationListener);
        if (navigating) {
            try { navManager.navigationEnded(); } catch (Exception ignored) {}
            navigating = false;
            CarBridge.toPhone("{\"type\":\"nav\",\"active\":false}");
        }
        if (tts != null) tts.shutdown();
        if (renderer != null) renderer.release();
        if (CarBridge.session == this) CarBridge.session = null;
        CarBridge.connectionChanged();
    }

    void refresh() {
        if (screen != null) screen.invalidate();
    }

    // ── Standort ──
    private void startLocation() {
        Context c = getCarContext();
        if (ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            renderer.send("{\"type\":\"nogps\"}");
            return;
        }
        locationManager = c.getSystemService(LocationManager.class);
        try {
            locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 500, 0, locationListener, Looper.getMainLooper());
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 3000, 0, locationListener, Looper.getMainLooper());
            }
            Location last = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (last == null) last = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            if (last != null) onLocation(last);
        } catch (SecurityException e) {
            renderer.send("{\"type\":\"nogps\"}");
        }
    }

    private void onLocation(@NonNull Location l) {
        long now = System.currentTimeMillis();
        if (LocationManager.GPS_PROVIDER.equals(l.getProvider())) lastGpsFix = now;
        else if (now - lastGpsFix < 5000) return; // Netzwerkortung nur, solange kein GPS da ist
        try {
            JSONObject o = new JSONObject();
            o.put("type", "pos");
            o.put("lng", l.getLongitude());
            o.put("lat", l.getLatitude());
            o.put("speed", l.hasSpeed() ? l.getSpeed() : 0);
            if (l.hasBearing() && l.hasSpeed() && l.getSpeed() > 1) o.put("heading", l.getBearing());
            else o.put("heading", JSONObject.NULL);
            renderer.send(o.toString());
        } catch (Exception ignored) {}
    }

    // ── Sprachansagen ──
    void speak(String text) {
        if (muted || !ttsReady || text == null || text.isEmpty()) return;
        audio.requestAudioFocus(focus);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "nn" + System.nanoTime());
    }

    void toggleMute() {
        muted = !muted;
        if (muted && tts != null) tts.stop();
        refresh();
    }

    // ── Ereignisse aus der Karten-Webansicht ──
    void onCarEvent(String json) {
        try {
            JSONObject o = new JSONObject(json);
            if ("nav".equals(o.optString("type"))) {
                boolean active = o.optBoolean("active");
                if (active && !navigating) {
                    try { navManager.navigationStarted(); } catch (Exception ignored) {}
                } else if (!active && navigating) {
                    try { navManager.navigationEnded(); } catch (Exception ignored) {}
                }
                navigating = active;
                refresh();
            }
        } catch (Exception ignored) {}
        CarBridge.toPhone(json);
    }

    /** Navigation zu einem gespeicherten Ort starten (Zuhause, Arbeit, letzte Ziele). */
    void startTo(JSONObject place, String profile) {
        try {
            JSONObject label = new JSONObject();
            label.put("title", place.optString("title", "Ziel"));
            label.put("sub", place.optString("sub", ""));
            JSONObject cmd = new JSONObject();
            cmd.put("type", "start");
            cmd.put("dest", place.getJSONArray("p"));
            cmd.put("label", label);
            cmd.put("profile", profile == null || profile.isEmpty() ? "car" : profile);
            renderer.send(cmd.toString());
        } catch (Exception ignored) {}
    }

    JSONObject places() {
        try {
            return new JSONObject(CarBridge.places(getCarContext()));
        } catch (Exception e) {
            return new JSONObject();
        }
    }
}
