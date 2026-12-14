package de.privat.neonnav;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import org.json.JSONArray;
import org.json.JSONObject;

/** Liste der gespeicherten und zuletzt genutzten Ziele. */
public class PlacesScreen extends Screen {

    private final NeonSession s;

    PlacesScreen(@NonNull CarContext c, NeonSession s) {
        super(c);
        this.s = s;
    }

    private void add(ItemList.Builder list, JSONObject place, String prefix, String profile) {
        if (place == null || place.optJSONArray("p") == null) return;
        String title = place.optString("title", "Ziel");
        Row.Builder row = new Row.Builder().setTitle(prefix == null ? title : prefix + ": " + title);
        String sub = place.optString("sub", "");
        if (!sub.isEmpty()) row.addText(sub);
        row.setOnClickListener(() -> {
            s.startTo(place, profile);
            getScreenManager().pop();
        });
        list.addItem(row.build());
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        JSONObject p = s.places();
        String profile = p.optString("profile", "car");
        ItemList.Builder list = new ItemList.Builder();
        add(list, p.optJSONObject("home"), "Zuhause", profile);
        add(list, p.optJSONObject("work"), "Arbeit", profile);
        JSONArray recent = p.optJSONArray("recent");
        int max = 6 - (p.optJSONObject("home") != null ? 1 : 0) - (p.optJSONObject("work") != null ? 1 : 0);
        if (recent != null) {
            for (int i = 0; i < recent.length() && i < max; i++) add(list, recent.optJSONObject(i), null, profile);
        }
        list.setNoItemsMessage("Noch keine Ziele. Bitte zuerst am Handy ein Ziel suchen.");
        return new ListTemplate.Builder()
            .setSingleList(list.build())
            .setTitle("Ziele")
            .setHeaderAction(Action.BACK)
            .build();
    }
}
