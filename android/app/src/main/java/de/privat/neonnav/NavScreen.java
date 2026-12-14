package de.privat.neonnav;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.Template;
import androidx.car.app.navigation.model.NavigationTemplate;
import androidx.core.graphics.drawable.IconCompat;
import org.json.JSONObject;

/** Hauptbildschirm im Auto: Karte mit Knöpfen. */
public class NavScreen extends Screen {

    private final NeonSession s;

    NavScreen(@NonNull CarContext c, NeonSession s) {
        super(c);
        this.s = s;
    }

    private Action text(String title, Runnable r) {
        return new Action.Builder().setTitle(title).setOnClickListener(r::run).build();
    }

    private Action icon(int res, Runnable r) {
        CarIcon i = new CarIcon.Builder(IconCompat.createWithResource(getCarContext(), res)).build();
        return new Action.Builder().setIcon(i).setOnClickListener(r::run).build();
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        ActionStrip.Builder strip = new ActionStrip.Builder();
        if (s.navigating) {
            strip.addAction(text("Beenden", () -> s.renderer.send("{\"type\":\"stop\"}")));
            strip.addAction(text(s.muted ? "Ton an" : "Ton aus", s::toggleMute));
        } else {
            JSONObject p = s.places();
            String profile = p.optString("profile", "car");
            JSONObject home = p.optJSONObject("home"), work = p.optJSONObject("work");
            if (home != null) strip.addAction(text("Zuhause", () -> s.startTo(home, profile)));
            if (work != null) strip.addAction(text("Arbeit", () -> s.startTo(work, profile)));
            strip.addAction(text("Ziele", () -> getScreenManager().push(new PlacesScreen(getCarContext(), s))));
        }
        ActionStrip mapStrip = new ActionStrip.Builder()
            .addAction(Action.PAN)
            .addAction(icon(R.drawable.ic_car_plus, () -> s.renderer.send("{\"type\":\"zoom\",\"d\":0.7}")))
            .addAction(icon(R.drawable.ic_car_minus, () -> s.renderer.send("{\"type\":\"zoom\",\"d\":-0.7}")))
            .addAction(icon(R.drawable.ic_car_center, () -> s.renderer.send("{\"type\":\"recenter\"}")))
            .build();
        return new NavigationTemplate.Builder()
            .setActionStrip(strip.build())
            .setMapActionStrip(mapStrip)
            .setBackgroundColor(CarColor.createCustom(0xFF07040A, 0xFF07040A))
            .build();
    }
}
