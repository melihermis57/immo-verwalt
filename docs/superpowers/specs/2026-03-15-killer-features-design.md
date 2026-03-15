# ImmoVerwalt — Killer-Features Design Spec

## Kontext

Gap-Analyse zwischen PRD und aktuellem Codestand ergab 8 fehlende Features. Alle wurden vom User freigegeben und in 3 Wellen priorisiert.

**Zielgruppe:** Absolute Technik-Anfänger (Senioren 65+), 1-10 Wohnungen
**Produktvision:** Komplettlösung — digitaler Ordner + aktiver Assistent + Dokumentgenerator

## Welle 1: Smart Dashboard + Globale Suche + Finanzen

### 1.1 Smart Dashboard (Redesign)

**Layout:** Weißer Header (wie aktuell) + kompakte Listenzeilen statt große Kacheln.

**Header:**
- Links: "PORTFOLIO" (Label) + Name des Nutzers (fett)
- Rechts: Glocken-Icon als Button mit Border, Badge-Count für ungelesene Benachrichtigungen

**Quick Stats Bar:**
- Weiße Karte mit Border, 3 Spalten: Gesamtmiete/Monat | X/Y Vermietet | Anzahl Objekte
- Gesamtmiete in `success`-Farbe (oklch 0.45 0.12 145)

**Immobilien-Liste:**
- Section-Label "IMMOBILIEN" in muted-foreground
- Pro Immobilie eine kompakte Zeile (nicht Kachel):
  - Links: Farbdot (grün/gelb/rot je nach Status)
  - Mitte: Name (fett) + Typ/Stadt (muted), optional ⚠/❗ Badge mit Count
  - Rechts: Miete/Monat (fett) + Belegung (X/Y)
  - Chevron-Icon am Ende
- Zeilen mit Warning: `border-left: 4px solid warning`
- Zeilen mit Urgent: `border-left: 4px solid urgent`

**Status-Logik:**
- Grün: Alle Einheiten vermietet, keine auslaufenden Verträge
- Gelb: Vertrag läuft in 90 Tagen aus ODER Einheit leer
- Rot: Vertrag läuft in 30 Tagen aus ODER Mieterhöhung möglich

**Offene Punkte pro Immobilie (Attention Count):**
- Leerstehende Einheiten
- Auslaufende Verträge (< 90 Tage)
- Mögliche Mieterhöhungen (letzte Erhöhung > 15 Monate)

**Benachrichtigungs-Panel (Glocke):**
- Dropdown-Panel bei Klick auf Glocke
- Header: "Benachrichtigungen" + "Alle gelesen" Link
- Pro Benachrichtigung: Icon + Titel + Details + Zeitstempel
- Typen: Vertragsende, Mieterhöhung möglich, Termin, Leerstand
- Ungelesene haben leichten Hintergrund

**Termine-Sektion:**
- Section-Label "NÄCHSTE TERMINE"
- Kompakte Liste wie aktuell, max 3 Einträge
- Icon pro Typ (Wrench, FileText, Calendar) + Titel + Datum

### 1.2 Globale Suche

**Suchleiste:**
- Unterhalb des Headers im Dashboard, immer sichtbar
- Such-Icon links, Placeholder "Mieter, Immobilie, Dokument suchen…"
- Border mit border-color, focus: primary ring

**Suchergebnisse:**
- Gruppiert nach Typ: MIETER, DOKUMENTE, TERMINE
- Mieter: Avatar (Initialen-Circle in primary) + Name (Match fett) + Adresse
- Dokumente: File-Icon + Titel (Match fett) + Kategorie-Badge + Immobilie
- Termine: Calendar-Icon + Titel + Datum
- Sofort-Suche beim Tippen (client-side mit Server-Action)

**Technisch:**
- Neue Server Action: `searchGlobal(query)` → sucht in tenants (first_name, last_name), documents (title), events (title), properties (name, street)
- Suche via `ilike` auf allen relevanten Feldern
- Ergebnisse als gruppiertes Objekt zurückgeben

### 1.3 Finanz-Übersicht

**Navigation:** "Miete" Tab wird zu "Finanzen" umbenannt.

**Finanzen-Seite enthält:**

1. **Gesamteinnahmen-Karte:**
   - Große Zahl in success-Farbe (Summe aller current_rent von vermieteten Einheiten)
   - Darunter: "X von Y Wohnungen vermietet · Z leer"

2. **Pro Immobilie aufgeschlüsselt:**
   - Liste: Name + Belegung + Miete/Monat
   - Sortiert nach Miete absteigend

3. **Leerstand-Warnung:**
   - Karte mit warning-Border für jede leere Einheit
   - Zeigt: Adresse + "leer seit X Monaten" + entgangene Miete (Monate × letzte bekannte Miete)

4. **Export-Button:**
   - "Übersicht exportieren (CSV / PDF)"
   - CSV: Tabelle mit Immobilie, Einheit, Mieter, Miete, Status
   - PDF: Formatierte Zusammenfassung (Phase 2 Feature, Button schon sichtbar aber "Kommt bald")

5. **Mieterhöhungsrechner:**
   - Unterhalb der Finanz-Übersicht als eigener Bereich
   - Oder als Tab/Toggle: "Übersicht | Mieterhöhung"

## Welle 2: PDF-Generator + Drag&Drop + Mieter-Verknüpfung

### 2.1 PDF-Generator (Mieterhöhungsschreiben)

**Integration:** Button "Brief erstellen" im Mieterhöhungsrechner wenn Status = "planned".

**Vorausgefüllte Daten:**
- Absender: Nutzer-Profil (Name, Adresse → neues Feld in profiles)
- Empfänger: Mieter (Name + Adresse der Einheit)
- Alte Miete, neue Miete, Erhöhungsdatum
- Rechtliche Grundlage (Mietspiegel, Gutachten, etc.)

**Technisch:**
- Server Action generiert PDF mit einer Library (z.B. `@react-pdf/renderer` oder `jspdf`)
- PDF folgt §558 BGB Formvorgaben
- Download als Blob oder signierte URL

**Weitere Vorlagen (spätere Iteration):**
- Mietbestätigung
- Kündigungsbestätigung
- Nebenkostenabrechnung

### 2.2 Drag & Drop Upload

**Änderungen am Upload-Dialog:**
- Große Drop-Zone oben: gestrichelte Border in primary, Upload-Icon, "Dokument hierher ziehen"
- Darunter "oder klicken zum Auswählen"
- Dateiformat-Hinweis: "PDF, JPG, PNG · max. 10 MB"

**Technisch:**
- `onDragOver`, `onDragLeave`, `onDrop` Event-Handler
- Visual Feedback: Border wird solid + Hintergrund ändert sich beim Hover
- Nach Drop → Datei wird angezeigt, Formular öffnet sich

### 2.3 Dokument-Mieter-Verknüpfung

**Änderungen am Upload-Formular:**
- Neues Dropdown "Mieter" (optional) → gefiltert nach ausgewählter Immobilie
- Wenn Immobilie gewählt → zeigt nur Mieter dieser Immobilie
- Speichert `tenant_id` in documents-Tabelle (neues Feld)

**DB-Änderung:**
- `ALTER TABLE documents ADD COLUMN tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL;`

## Welle 3: Wizards + Onboarding + Tooltips

### 3.1 Onboarding-Wizard

**Trigger:** Erste Anmeldung (wenn 0 Immobilien vorhanden).

**3 Schritte:**
1. "Willkommen! Legen Sie Ihre erste Immobilie an" → Name, Adresse, Typ
2. "Fügen Sie Ihre erste Wohnung hinzu" → Name, Fläche, Miete
3. "Wer wohnt dort?" → Mieter-Daten (optional, überspringbar)

**UI:**
- Schritt-Indikator oben (1-2-3 Kreise mit Linien)
- "Überspringen" Button links, "Weiter →" rechts
- Großer Text, viel Platz, keine Überladung

**Technisch:**
- Client-side State Machine (3 Steps)
- Nutzt bestehende Server Actions (addProperty, addUnit, addTenant)
- Flag in localStorage oder profiles-Tabelle: `onboarding_completed`

### 3.2 Geführte Wizards

**Wo:** Mieterhöhung durchführen (3 Schritte statt ein großes Formular)

**Fortschrittsbalken:** 3 Segmente, gefüllt = grün, leer = muted

**Schritte:**
1. Wohnung + Mieter auswählen (mit aktueller Miete)
2. Neue Miete eingeben (mit Tipp-Box: max. Erhöhung erklärt)
3. Zusammenfassung + Bestätigung

**Tipp-Boxen:**
- Grüner Hintergrund (success/5), Glühbirnen-Icon
- Einfache Sprache: "Die Miete darf maximal um 20% steigen. Das wären hier 130€ mehr."

### 3.3 Tooltips für Fachbegriffe

**Darstellung:**
- Fachbegriff unterstrichen (dashed) in primary-Farbe + ⓘ Icon
- Klick → Tooltip als dunkle Box darunter
- Große Schrift, einfache Sprache, "Tippen zum Schließen"

**Begriffe mit Erklärungen:**
- **Kappungsgrenze:** "Die Miete darf innerhalb von 3 Jahren um maximal 20% steigen. In manchen Städten nur 15%."
- **Mietspiegel:** "Eine Übersicht der üblichen Mieten in Ihrer Stadt. Wird von der Gemeinde erstellt."
- **Mieterhöhung nach §558 BGB:** "Das Gesetz erlaubt eine Mieterhöhung bis zur ortsüblichen Vergleichsmiete."
- **Kaltmiete:** "Die Miete ohne Nebenkosten wie Heizung, Wasser oder Müll."
- **Nebenkostenabrechnung:** "Die jährliche Abrechnung der Betriebskosten, die der Mieter zusätzlich zur Miete zahlt."

**Technisch:**
- Wiederverwendbare `<Tooltip term="kappungsgrenze">Kappungsgrenze</Tooltip>` Komponente
- Begriffe + Erklärungen als Dictionary in einer separaten Datei
- Click-Handler togglet Visibility, Escape/Klick außerhalb schließt

## Design-Prinzipien (durchgängig)

- **Weißer Header** mit shadow-sm, wie bestehend
- **Borders statt Schatten** für Karten/Zeilen (1.5px solid border-color)
- **oklch Farbsystem** aus globals.css: primary, success, warning, urgent
- **Mindestschrift 16px** (1rem), Standard 18px (1.125rem)
- **Touch-Target 48px** Minimum für alle interaktiven Elemente
- **Farbkodierung:** Grün = OK, Gelb = Achtung, Rot = Dringend
- **Kompakte Listenzeilen** statt große Kacheln wo möglich
- **Section-Labels** in Caps, muted-foreground, letter-spacing
