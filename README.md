# 🐌 Halbzeuglager – Running Snail Racing Team

Lagerdatenbank für das Halbzeug des Running Snail Racing Teams (OTH Amberg-Weiden).

- **Übersicht** nach Werkstoff gruppiert und nach Form und Abmessungen sortiert, mit Suche (`6082 Ø20`, `Rohr 25x1,5`, `Regal 3`, `HZ-0012` …) und Filtern.
- **Neues Halbzeug anlegen**: Form, Werkstoff, Maße, Menge und Lagerort eingeben → *Speichern & QR-Code erstellen* → Etikett drucken und aufkleben.
- **Entnahme per QR-Code**: Etikett mit der normalen Handykamera scannen → die Seite des Halbzeugs öffnet sich → entnommene Menge eintragen → Bestand wird aktualisiert.
- **Zugang und Inventur-Korrektur** sowie ein **Verlauf** aller Buchungen (wer, wann, wie viel, wofür).

Die App ist eine reine Web-Seite (HTML/JavaScript ohne Build-Schritt), die auf **GitHub Pages** läuft. Die Daten liegen in einer **Supabase**-Datenbank (kostenloser Tarif reicht). Nur angemeldete Teammitglieder können Daten lesen oder ändern; der Code im öffentlichen Repo enthält keine Lagerdaten.

## Ausprobieren ohne Datenbank (Demo-Modus)

Solange in `js/config.js` nichts eingetragen ist, läuft die App im Demo-Modus und speichert nur im eigenen Browser:

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Einrichtung (einmalig, ca. 15 Minuten)

### 1. Supabase-Projekt anlegen

1. Auf <https://supabase.com> ein Konto anlegen (z. B. mit dem Team-GitHub-Account) und ein neues Projekt erstellen. Region: *Central EU (Frankfurt)*.
2. Im Projekt links **SQL Editor** öffnen, den kompletten Inhalt von [`supabase/schema.sql`](supabase/schema.sql) einfügen und **Run** klicken.
3. **Authentication → Sign In / Providers**: *Allow new users to sign up* **ausschalten**. Sonst könnte sich jeder selbst ein Konto anlegen und die Daten sehen.
4. **Authentication → Users → Add user → Create new user**: für jedes Teammitglied E-Mail und Passwort anlegen (*Auto Confirm User* anhaken). Alternativ *Send invitation*.
5. **Project Settings → API**: *Project URL* und den *anon public* Key kopieren.

### 2. Zugangsdaten eintragen

In [`js/config.js`](js/config.js) die beiden Werte eintragen und committen:

```js
export const SUPABASE_URL = 'https://xxxxxxxx.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOi...';
```

Der *anon* Key ist dafür gedacht, öffentlich im Browser zu stehen. Den *service_role* Key **niemals** eintragen.

### 3. GitHub Pages einschalten

Im Repo **Settings → Pages → Build and deployment**: *Deploy from a branch*, Branch `main`, Ordner `/ (root)`. Nach ein bis zwei Minuten ist die App erreichbar unter

`https://nicksiebert1.github.io/Datenbank_Running_Snail/`

Diese Adresse steckt in jedem QR-Code. Wenn sich die Adresse später ändert (anderer Repo-Name, eigene Domain), funktionieren bereits gedruckte Etiketten nicht mehr – also vor dem ersten Druck festlegen.

## Etiketten drucken

Das Etikett ist 70 × 36 mm groß (QR-Code, Nummer `HZ-0001`, Abmessung, Werkstoff, Form, Lagerort). Es lässt sich auf normalem Papier oder auf Etikettendruckern ausdrucken; im Druckdialog ggf. Papierformat und Skalierung (100 %) prüfen. Für Metall im Werkstattalltag sind laminierte oder Polyester-Etiketten am haltbarsten.

## Mengen

- Stangen, Rohre, Profile: Bestand als **Länge in mm**. Bei der Entnahme die abgesägte Länge inkl. Sägeschnitt eintragen.
- Platten und Sonstiges: Bestand in **Stück** (Einheit beim Anlegen umstellbar).

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Übersicht, Suche, Filter |
| `neu.html` | Halbzeug anlegen / bearbeiten |
| `halbzeug.html` | Detailseite (Ziel des QR-Codes): Entnahme, Zugang, Korrektur, Etikett, Verlauf |
| `login.html` | Anmeldung |
| `js/db.js` | Datenzugriff (Supabase oder Demo-Modus) |
| `js/common.js` | Formen, Maße, Sortierung, Suche, QR-Code |
| `js/vendor/qrcode.js` | [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) |
| `supabase/schema.sql` | Tabellen, Buchungsfunktion, Zugriffsrechte |
