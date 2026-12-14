# NeonNav – private Navi-App im Neon-Stil

## Installieren (Android)
1. `NeonNav.apk` aufs Handy kopieren und antippen.
2. Installation aus unbekannter Quelle erlauben (einmalig, für den Dateimanager oder Browser).
3. Beim ersten Start den Standortzugriff erlauben.

## Bedienung
- **Ziel suchen:** Adresse oder Ort oben eingeben. Alternativ lange auf die Karte drücken.
- **AUTO / RAD / FUSS:** Fortbewegungsart umschalten.
- **Navigation starten:** Abbiegehinweise, Sprachansagen, Ankunftszeit, automatische Neuberechnung.
- **SIM:** simuliert die Fahrt entlang der Route (1× / 4×), praktisch zum Testen zu Hause.
- **TON:** Sprachansagen an/aus. **◎:** Karte wieder auf die eigene Position zentrieren.

- **Zuhause / Arbeit:** in der Routenvorschau „Als Zuhause“ bzw. „Als Arbeit“ antippen, danach oben per Knopf erreichbar.

## Android Auto (Smart Display)
Selbst installierte Apps zeigt Android Auto nur an, wenn „Unbekannte Quellen“ erlaubt ist:
1. Am Handy: Einstellungen → Android Auto öffnen (bei manchen Handys: Einstellungen → Verbundene Geräte → Verbindungseinstellungen → Android Auto).
2. Ganz unten zehnmal auf **Version** tippen und den Entwicklermodus bestätigen.
3. Oben rechts im Drei-Punkte-Menü **Entwicklereinstellungen** öffnen und **Unbekannte Quellen** aktivieren.
4. Handy mit dem Display verbinden. NeonNav erscheint im App-Menü von Android Auto. Falls nicht: unter Android Auto → „Launcher anpassen“ einblenden.

Im Auto: Ziel am Handy wählen und „Im Auto starten“ antippen. Alternativ auf dem Display über „Zuhause“, „Arbeit“ oder „Ziele“ starten.
Die Ansagen laufen über die Lautsprecher des Autos.

## Dienste (kostenlos, ohne Konto)
- Karte: OpenStreetMap-Daten über OpenFreeMap (`tiles.openfreemap.org`)
- Routing: OSRM-Server der FOSSGIS (`routing.openstreetmap.de`)
- Adresssuche: Photon (`photon.komoot.io`)

Alle drei sind Community-Angebote. Für private Nutzung sind sie in Ordnung, für Dauerlast nicht gedacht.

## Aufbau
- `www/`: die App (HTML/CSS/JS, MapLibre GL). `mapstyle.js` enthält alle Kartenfarben.
- `android/`: Capacitor-Projekt, das die App als Android-App verpackt. Der Android-Auto-Teil liegt in `android/app/src/main/java/de/privat/neonnav/` (CarAppService, Karte über eine WebView auf einem virtuellen Bildschirm).

## Neu bauen
```
npm install
npx cap copy android          # benötigt Node 24+
cd android && ./gradlew assembleDebug
```
