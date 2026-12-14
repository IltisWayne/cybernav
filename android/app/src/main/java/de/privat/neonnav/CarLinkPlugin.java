package de.privat.neonnav;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Schnittstelle der Handy-Oberfläche zum Auto-Display. */
@CapacitorPlugin(name = "CarLink")
public class CarLinkPlugin extends Plugin {

    static volatile CarLinkPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
    }

    void emit(String json) {
        JSObject o = new JSObject();
        o.put("json", json);
        notifyListeners("car", o);
    }

    @PluginMethod
    public void send(PluginCall call) {
        if (!CarBridge.connected()) {
            call.reject("Kein Auto-Display verbunden");
            return;
        }
        CarBridge.toCar(call.getString("json", "{}"));
        call.resolve();
    }

    @PluginMethod
    public void setPlaces(PluginCall call) {
        CarBridge.setPlaces(getContext(), call.getString("json", "{}"));
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("connected", CarBridge.connected());
        r.put("nav", CarBridge.navigating());
        call.resolve(r);
    }
}
