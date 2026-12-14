# NeonNav über Google Play installieren (interner Test, nur für dich)

Warum dieser Weg: Android Auto lässt Apps mit der Android-Auto-Programmbibliothek nur zu, wenn sie über Google Play installiert wurden. Der Schalter „Unbekannte Quellen“ gilt für solche Apps nicht. Im Protokoll steht dann `CAR.VALIDATOR: Package DENIED; failed all other checks`.
Ein **interner Test** in der Play Console ist der von Google vorgesehene Weg: Die App ist nicht öffentlich, nur eingetragene Tester (du selbst) sehen sie, und Google prüft sie vorher nicht.

## Was im Release-Paket liegt

| Datei | Wofür |
|---|---|
| `app-release.aab` | Die signierte App für Google Play (Version 1.1, Build 2) |
| `neonnav-upload.jks` + `SCHLUESSEL-PASSWORT.txt` | Dein Upload-Schlüssel. **Sicher aufbewahren**, z. B. im Passwort-Manager und auf einem USB-Stick. Er wird für jedes Update gebraucht. |
| `store/` | App-Symbol 512×512, Feature-Grafik 1024×500, drei Screenshots |

Datenschutzerklärung: als Claude-Seite veröffentlicht (Link im Chat). Sie muss **öffentlich** erreichbar sein, siehe Schritt 4.

---

## 1. Entwicklerkonto anlegen (einmalig)
1. https://play.google.com/console öffnen und mit deinem Google-Konto anmelden.
2. Kontotyp **„Für mich selbst“** (persönliches Konto) wählen.
3. Registrierungsgebühr bezahlen (einmalig 25 US-Dollar) und die Identitätsprüfung mit Ausweis abschließen. Die Prüfung kann einige Tage dauern.

## 2. App anlegen
1. **App erstellen**: Name `NeonNav`, Standardsprache **Deutsch**, Typ **App**, **Kostenlos**.
2. Die Erklärungen (Richtlinien, US-Exportgesetze) bestätigen und erstellen.

## 3. Internen Test einrichten und App hochladen
1. Links **Testen und veröffentlichen → Testen → Interner Test**.
2. Reiter **Tester**: eine E-Mail-Liste anlegen (z. B. „Ich“) und **die Google-Adresse eintragen, mit der dein Pixel im Play Store angemeldet ist**. Speichern.
3. **Neuen Release erstellen**.
   - Bei „App-Signatur“ die Signatur durch Google Play (Standard) bestätigen.
   - `app-release.aab` hochladen.
   - Release-Name: `1.1`. Versionshinweise z. B.: `Erste Version mit Android Auto`.
4. **Weiter → Speichern → Release veröffentlichen** (für den internen Test).
   Falls die Console vorher noch Pflichtangaben verlangt, kommen sie in Schritt 4.

## 4. Pflichtangaben („App-Inhalte“)
Unter **Richtlinien → App-Inhalte** (bzw. „Dashboard“ → Aufgaben):

- **Datenschutzerklärung**: Link zur NeonNav-Datenschutzseite.
  Vorher die Seite auf claude.ai öffnen → **Teilen** → **Öffentlich / Jeder mit dem Link** wählen und diesen Link einfügen.
- **App-Zugriff**: „Alle Funktionen sind ohne besonderen Zugriff verfügbar“.
- **Werbung**: Nein.
- **Inhaltsbewertung**: Fragebogen ausfüllen, Kategorie „Alle anderen App-Typen“, überall „Nein“.
- **Zielgruppe**: 18 Jahre und älter.
- **Datensicherheit** (Vorschlag, passend zur Datenschutzerklärung):
  - Werden Daten erhoben oder weitergegeben? **Ja**.
  - Werden Daten bei der Übertragung verschlüsselt? **Ja** (alle Dienste nutzen HTTPS).
  - Können Nutzer das Löschen anfordern? **Nein** (es gibt kein Konto, nichts wird beim Entwickler gespeichert).
  - Datentypen:
    - **Standort → Genauer Standort**: erhoben **und** weitergegeben, Zweck **App-Funktionalität**, erforderlich, kurzlebig verarbeitet. Grund: Start und Ziel gehen an den Routing-Dienst.
    - **App-Aktivitäten → Suchverlauf in der App**: erhoben und weitergegeben, Zweck App-Funktionalität, kurzlebig verarbeitet. Grund: Suchbegriffe gehen an den Suchdienst Photon.
- **Behörden-Apps, Finanzfunktionen, Gesundheit**: jeweils „Nein“ bzw. „keine“.

Der Standort wird nur im Vordergrund genutzt, eine Erklärung zum Hintergrund-Standort ist nicht nötig.

## 5. Android Auto freischalten
1. Links **Testen und veröffentlichen → Einstellungen → Erweiterte Einstellungen → Formfaktoren**.
2. **Formfaktor hinzufügen → Android Auto**, die Bedingungen für Android Auto akzeptieren.
3. Beim internen Test ist laut Google keine Formfaktor-Prüfung nötig. Falls die Console für Android Auto einen eigenen Release oder Kanal anbietet, dort denselben Release (`app-release.aab`) für den **internen Test** auswählen.

Die Menünamen in der Play Console ändern sich gelegentlich. Wenn etwas anders heißt, ist die Suche oben in der Console am schnellsten.

## 6. Auf dem Pixel installieren
1. **Die bisherige NeonNav deinstallieren.** Sie ist mit einem anderen Schlüssel signiert, und Google Play kann sie nicht ersetzen. Gespeicherte Orte gehen dabei verloren.
2. In der Play Console beim internen Test den **Link zur Teilnahme** kopieren und am Pixel öffnen (mit dem eingetragenen Google-Konto).
3. **Tester werden** antippen, dann **im Google Play Store herunterladen** und installieren. Es kann ein paar Minuten dauern, bis die App dort erscheint.
4. NeonNav öffnen und den Standort erlauben.
5. Android Auto beenden erzwingen (*Einstellungen → Apps → Android Auto*). NeonNav sollte jetzt unter **„Launcher anpassen“** stehen und auf dem Display erscheinen.

Kontrolle per PC (optional):
```
adb logcat -c
adb shell am force-stop com.google.android.projection.gearhead
(am Handy „Launcher anpassen“ öffnen)
adb logcat -d | findstr /i "neonnav"
```
Steht dort kein `Package DENIED` mehr, ist die App zugelassen.

## Updates
Für jede neue Version muss der **versionCode** in `android/app/build.gradle` erhöht und das AAB mit demselben Upload-Schlüssel neu gebaut werden. Danach im internen Test einen neuen Release mit der neuen Datei erstellen. Das Handy aktualisiert die App dann über den Play Store.

Bauen:
```
npm install
npx cap copy android            # Node 24+
cd android
./gradlew bundleRelease         # braucht android/keystore.properties (siehe unten)
```
`android/keystore.properties` (nicht im Repository):
```
storeFile=/pfad/zu/neonnav-upload.jks
storePassword=…
keyAlias=neonnav
keyPassword=…
```
