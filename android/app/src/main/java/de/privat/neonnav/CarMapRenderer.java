package de.privat.neonnav;

import android.annotation.SuppressLint;
import android.app.Presentation;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.view.Surface;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.SurfaceCallback;
import androidx.car.app.SurfaceContainer;
import androidx.webkit.WebViewAssetLoader;
import java.util.ArrayDeque;
import java.util.Locale;

/**
 * Zeichnet die Neon-Karte auf das Auto-Display: Die vorhandene Web-App läuft in einer
 * WebView, die auf einem virtuellen Bildschirm liegt, dessen Bild Android Auto anzeigt.
 */
class CarMapRenderer implements SurfaceCallback {

    private static final String URL = "https://appassets.androidplatform.net/assets/public/index.html#car";

    private final CarContext ctx;
    private final NeonSession session;
    private VirtualDisplay display;
    private Presentation presentation;
    private WebView web;
    private boolean ready;
    private final ArrayDeque<String> queue = new ArrayDeque<>();
    private float density = 1f;
    private int width, height;

    CarMapRenderer(CarContext ctx, NeonSession session) {
        this.ctx = ctx;
        this.session = session;
    }

    @Override
    public void onSurfaceAvailable(@NonNull SurfaceContainer sc) {
        Surface surface = sc.getSurface();
        if (surface == null) return;
        width = sc.getWidth();
        height = sc.getHeight();
        density = sc.getDpi() / 160f;
        if (display == null) {
            DisplayManager dm = ctx.getSystemService(DisplayManager.class);
            display = dm.createVirtualDisplay("NeonNavCar", width, height, sc.getDpi(), surface,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY);
            presentation = new Presentation(ctx, display.getDisplay());
            web = createWebView(presentation);
            presentation.setContentView(web);
            presentation.show();
        } else {
            display.resize(width, height, sc.getDpi());
            display.setSurface(surface);
        }
    }

    @Override
    public void onSurfaceDestroyed(@NonNull SurfaceContainer sc) {
        // Webansicht behalten, damit die laufende Navigation erhalten bleibt.
        if (display != null) display.setSurface(null);
    }

    @Override
    public void onVisibleAreaChanged(@NonNull Rect r) {
        send(String.format(Locale.US, "{\"type\":\"area\",\"l\":%.1f,\"t\":%.1f,\"r\":%.1f,\"b\":%.1f}",
            r.left / density, r.top / density, Math.max(0, width - r.right) / density, Math.max(0, height - r.bottom) / density));
    }

    @Override
    public void onStableAreaChanged(@NonNull Rect r) {}

    @Override
    public void onScroll(float dx, float dy) {
        send(String.format(Locale.US, "{\"type\":\"pan\",\"dx\":%.1f,\"dy\":%.1f}", dx / density, dy / density));
    }

    @Override
    public void onScale(float x, float y, float factor) {
        send(String.format(Locale.US, "{\"type\":\"scale\",\"x\":%.1f,\"y\":%.1f,\"s\":%.4f}", x / density, y / density, factor));
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private WebView createWebView(Presentation p) {
        WebView wv = new WebView(p.getContext());
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        wv.setBackgroundColor(0xFF07040A);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(ctx))
            .build();
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return loader.shouldInterceptRequest(req.getUrl());
            }
        });
        wv.addJavascriptInterface(new JsApi(), "NeonCar");
        wv.loadUrl(URL);
        return wv;
    }

    /** Nachricht an die Karten-Webansicht (aus jedem Thread). */
    void send(String json) {
        CarBridge.MAIN.post(() -> {
            if (!ready || web == null) {
                if (json.startsWith("{\"type\":\"pos\"")) queue.removeIf(q -> q.startsWith("{\"type\":\"pos\""));
                queue.add(json);
                return;
            }
            web.evaluateJavascript("window.carIn&&window.carIn(" + json + ")", null);
        });
    }

    void release() {
        CarBridge.MAIN.post(() -> {
            ready = false;
            if (presentation != null) presentation.dismiss();
            if (web != null) web.destroy();
            if (display != null) display.release();
            presentation = null;
            web = null;
            display = null;
        });
    }

    private class JsApi {
        @JavascriptInterface
        public void ready() {
            CarBridge.MAIN.post(() -> {
                ready = true;
                // Stil vom Handy übernehmen
                try {
                    String t = new org.json.JSONObject(CarBridge.places(ctx)).optString("theme", "");
                    if (!t.isEmpty() && web != null) web.evaluateJavascript(
                        "window.carIn&&window.carIn(" + new org.json.JSONObject().put("type", "theme").put("name", t) + ")", null);
                } catch (org.json.JSONException ignored) { }
                while (!queue.isEmpty() && web != null) {
                    web.evaluateJavascript("window.carIn&&window.carIn(" + queue.poll() + ")", null);
                }
            });
        }

        @JavascriptInterface
        public void speak(String text) {
            CarBridge.MAIN.post(() -> session.speak(text));
        }

        @JavascriptInterface
        public void event(String json) {
            CarBridge.MAIN.post(() -> session.onCarEvent(json));
        }
    }
}
