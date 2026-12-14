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

## Dienste (kostenlos, ohne Konto)
- Karte: OpenStreetMap-Daten über OpenFreeMap (`tiles.openfreemap.org`)
- Routing: OSRM-Server der FOSSGIS (`routing.openstreetmap.de`)
- Adresssuche: Photon (`photon.komoot.io`)

Alle drei sind Community-Angebote. Für private Nutzung sind sie in Ordnung, für Dauerlast nicht gedacht.

## Aufbau
- `www/`: die App (HTML/CSS/JS, MapLibre GL). `mapstyle.js` enthält alle Kartenfarben.
- `android/`: Capacitor-Projekt, das die App als Android-App verpackt.

## Neu bauen
```
npm install
npx cap copy android          # benötigt Node 24+
cd android && ./gradlew assembleDebug
```
