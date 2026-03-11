# ImmoVerwalt - Implementation Plan

## Build Order (schrittweise, jeder Schritt testbar)

### Schritt 1: Projekt-Setup
- [ ] Next.js 14+ mit TypeScript initialisieren (`npx create-next-app@latest`)
- [ ] Tailwind CSS konfigurieren mit Custom-Theme (Brand-Farben, Spacing, Radius)
- [ ] Google Fonts (Inter + Playfair Display) einbinden
- [ ] Supabase-Projekt erstellen und Umgebungsvariablen einrichten
- [ ] Ordnerstruktur anlegen (app/, components/, lib/, types/)
- [ ] Basis-Layout mit Sidebar + Header erstellen
- [ ] ESLint + Prettier konfigurieren

### Schritt 2: Auth
- [ ] Supabase Auth einrichten (E-Mail + Passwort + Magic Link)
- [ ] Login-Seite erstellen (große Buttons, klare Beschriftung)
- [ ] Auth-Middleware für geschützte Routen
- [ ] User-Profil in Sidebar anzeigen

### Schritt 3: Datenbank
- [ ] Supabase-Migrationen für alle Tabellen erstellen
- [ ] Row Level Security Policies einrichten
- [ ] TypeScript-Types aus Supabase generieren
- [ ] Seed-Daten für Entwicklung (Renates Beispieldaten)

### Schritt 4: Dashboard
- [ ] Hero-Banner mit Begrüßung + KPIs (aus DB)
- [ ] Alert-System (Mieterhöhung, Vertragsende)
- [ ] Quick-Action-Buttons
- [ ] Immobilien-Karten mit Status-Pills
- [ ] Mini-Balkenchart (Mieteinnahmen 12 Monate)
- [ ] Nächste-Termine-Timeline

### Schritt 5: Immobilien-Verwaltung
- [ ] Immobilien-Liste (Card View)
- [ ] Immobilie anlegen/bearbeiten (Formular)
- [ ] Wohneinheiten-Verwaltung pro Immobilie
- [ ] Detail-Ansicht mit allen zugehörigen Daten

### Schritt 6: Mieter-Verwaltung
- [ ] Mieter-Liste mit Suchfunktion
- [ ] Mieter anlegen/bearbeiten
- [ ] Mieter einer Wohneinheit zuordnen
- [ ] Mieter-Detail mit Verträgen und Dokumenten

### Schritt 7: Dokumenten-Verwaltung
- [ ] Supabase Storage für Dateien konfigurieren
- [ ] Upload-Komponente (Drag & Drop + klassisch)
- [ ] Dokument-Kategorisierung (Typ, Mieter, Einheit)
- [ ] Dokumenten-Übersicht mit Suchfunktion
- [ ] PDF/Bild-Vorschau

### Schritt 8: Mieterhöhungsrechner
- [ ] Berechnung basierend auf manuellem Mietspiegel-Wert
- [ ] Kappungsgrenze (20%/3J oder 15%/3J) automatisch
- [ ] Formular für Mieterhöhung durchführen
- [ ] Status-Tracking (geplant/genehmigt/verschickt)

### Schritt 9: Kalender & Erinnerungen
- [ ] Kalenderansicht mit allen Fristen
- [ ] Erinnerungen erstellen/bearbeiten
- [ ] Wiederkehrende Erinnerungen
- [ ] Dashboard-Integration (nächste Termine)

### Schritt 10: Suchfunktion
- [ ] Globale Suche in Header
- [ ] Suche über Mieter, Dokumente, Adressen
- [ ] Ergebnisse mit Kategorien gruppiert

## Testing-Strategie
- Jeder Schritt wird nach Fertigstellung im Browser getestet
- Responsive-Tests: Desktop (1400px), Tablet (768px), Mobile (375px)
- Accessibility: WCAG AAA Kontrastprüfung, Keyboard-Navigation
- Seed-Daten ermöglichen sofortiges visuelles Testing

## Reihenfolge-Begründung
Setup → Auth → DB → Dashboard → Immobilien → Mieter → Dokumente → Mieterhöhung → Kalender → Suche

Jeder Schritt baut auf dem vorherigen auf. Das Dashboard ist früh dran, weil es als "North Star" dient und sofort Feedback ermöglicht.
