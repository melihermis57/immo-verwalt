# Mieterhöhungs-Schutzlogik — Design Spec

**Ziel:** Den Mieterhöhungs-Wizard so überarbeiten, dass er den Nutzer vor rechtlich fehlerhaften Mieterhöhungen schützt — als Berater, nicht als Polizei.

**Architektur:** Bestehenden 3-Step-Wizard erweitern um Historien-Abfrage, korrekte Kappungsgrenze-Berechnung (3-Jahres-Fenster), Fristen-Empfehlungen, Modernisierungs-Sonderlogik (§ 559 BGB), und rechtliche Informationen auf drei Ebenen (Tooltips, FAQ, Checkliste).

**Designphilosophie:** Berater-Ansatz. Die App berechnet alles korrekt und zeigt Empfehlungen — blockiert den Nutzer aber nie komplett (außer weichem Block bei Kappungsgrenze). Der Nutzer ist Eigentümer und weiß ggf. mehr als die App (z.B. persönliche Übergabe des Schreibens).

---

## 1. Wizard-Flow (überarbeitet)

### Step 1: Einheit + Mieter + Rechtsgrundlage

- Einheit auswählen (wie bisher)
- Mieter auswählen (wie bisher)
- **NEU:** Rechtsgrundlage auswählen (bisher in Step 2)
  - Mietspiegel (§ 558c BGB)
  - Sachverständigengutachten (§ 558a BGB)
  - Vergleichswohnungen (§ 558a BGB)
  - Modernisierungsumlage (§ 559 BGB)

### Historien-Abfrage (nur beim ersten Mal pro Einheit)

Wird angezeigt wenn für diese `unit_id` noch kein `rent_increase`-Eintrag existiert (weder aktiver noch historischer).

UI:
```
"Wann wurde die Miete für diese Einheit zuletzt erhöht?"

○ Vor mehr als 3 Jahren
○ Noch nie erhöht
○ Innerhalb der letzten 3 Jahre
    → [Datumspicker: Wann?]
    → [Eingabefeld: Von welchem Betrag?] → [Auf welchen Betrag?]
```

- Bei "Vor mehr als 3 Jahren" oder "Noch nie": Volles 20%/15%-Budget verfügbar, kein historischer Eintrag nötig.
- Bei "Innerhalb der letzten 3 Jahre": Datum + Beträge werden als `rent_increase` mit Status `"historical"` gespeichert.
- **Diskrepanz-Prüfung:** Wenn der eingegebene "Auf-Betrag" von der aktuellen Miete in der App abweicht, gelber Hinweis: "Die aktuelle Miete (X€) weicht von der letzten bekannten Erhöhung (Y€) ab. Gab es dazwischen eine weitere Erhöhung?"

### Step 2a: Neue Miete festlegen (Normal — § 558)

- Neue Miete eingeben (wie bisher)
- **NEU:** Kappungsgrenze korrekt berechnet:
  - Basis = Miete vor 3 Jahren (aus Historie oder aktuelle Miete)
  - Bisherige Erhöhungen im 3-Jahres-Fenster abgezogen
  - Verbleibendes Budget angezeigt
  - Prozentsatz je nach `tight_housing_market` der Immobilie (15% oder 20%)
- **NEU:** Empfohlenes Wirksamkeitsdatum:
  - Berechnung: MAX(Wartefrist-Ende, Überlegungsfrist-Ende + 7 Tage Postpuffer)
  - Wartefrist = letzte Erhöhung + 15 Monate
  - Überlegungsfrist = Beginn des 3. Kalendermonats nach heute
  - Angezeigt als "Empfohlenes Datum: [X]" mit aufklappbarer Erklärung
- Nutzer kann jedes Datum wählen
- Bei zu frühem Datum: gelber Hinweis "Dieses Datum liegt vor dem empfohlenen Mindestdatum. Das ist nur zulässig, wenn der Mieter das Schreiben bereits erhalten hat."
- **NEU:** Hinweis zur ortsüblichen Vergleichsmiete: "Die neue Miete darf die ortsübliche Vergleichsmiete nicht übersteigen (§ 558 Abs. 1 BGB). Prüfen Sie den Mietspiegel Ihrer Gemeinde."

### Step 2b: Modernisierungsumlage (§ 559)

Wird angezeigt wenn Rechtsgrundlage = "Modernisierung".

- Eingabefeld: "Gesamtkosten der Modernisierung (€)"
- Auto-Berechnung: 8% der Kosten ÷ 12 = monatliche Umlage
- Anzeige: "Erlaubte monatliche Erhöhung: +X€/Monat"
- Freitext: "Art der Maßnahme" (z.B. "Neue Fenster", "Fassadendämmung")
- **Hinweis Drittmittel (§ 559a):** "Haben Sie Fördermittel oder Zuschüsse erhalten? Diese müssen von den Modernisierungskosten abgezogen werden."
- **Hinweis Härtefall (§ 559 Abs. 4):** "Der Mieter kann bei finanzieller Härte der Modernisierungsumlage widersprechen. Informieren Sie sich ggf. rechtlich."
- Empfohlenes Datum: heute + 3 Monate + 7 Tage Puffer
- Keine Kappungsgrenze-Prüfung (§ 559 unterliegt nicht der Kappungsgrenze)

### Step 3: Zusammenfassung + Bestätigung

- Alle Daten im Überblick (wie bisher)
- **NEU:** Automatische Checkliste:
  - ✅ / ⚠️ Wartefrist eingehalten (15 Monate)
  - ✅ / ⚠️ Kappungsgrenze eingehalten (20%/15% in 3 Jahren)
  - ✅ / ⚠️ Empfohlenes Wirksamkeitsdatum
  - Hinweis: "Denken Sie an: Schreiben in Textform, Begründung beifügen"
- **Weicher Block bei Kappungsgrenze-Überschreitung (nur § 558):**
  - Button wird rot/orange
  - Text: "Trotzdem fortfahren — auf eigenes Risiko"
  - Checkbox: "Ich habe die rechtliche Zulässigkeit geprüft"
  - Erst nach Checkbox → Button aktiv
- **Bei Modernisierung:** Kein Kappungsgrenze-Block
- Disclaimer unter dem Button: "Diese Berechnung dient als Orientierung. Für rechtsverbindliche Auskünfte wenden Sie sich an einen Fachanwalt für Mietrecht."

---

## 2. Datenmodell-Änderungen

### `rent_increases`-Tabelle

- Neuer Status: `"historical"` neben planned/sent/accepted/rejected
- `RentIncreaseStatus` Type erweitern: `"planned" | "sent" | "accepted" | "rejected" | "historical"`
- Historische Einträge werden in der UI-Liste (`RentIncreaseList`) nicht angezeigt
- Historische Einträge werden nur intern für Kappungsgrenze-Berechnung verwendet

### `properties`-Tabelle

- Neues Feld: `tight_housing_market: boolean` (Default: `false`)
- Bestimmt ob 15% oder 20% Kappungsgrenze gilt
- Supabase-Migration: `ALTER TABLE properties ADD COLUMN tight_housing_market boolean DEFAULT false;`

### Type-Definitionen (`database.ts`)

- `RentIncreaseStatus` erweitern um `"historical"`
- `properties.Row/Insert/Update` um `tight_housing_market: boolean` erweitern

---

## 3. Validierungslogik

### Neue Funktion: `calculateRentIncreaseConstraints(unitId, userId)`

Datei: `src/lib/data/rent-increases.ts`

```
Eingaben:
- unit_id → current_rent, property.tight_housing_market
- Alle rent_increases für diese unit der letzten 3 Jahre
  (Status: accepted, sent, planned, historical)

Berechnet:
1. Kappungsgrenze:
   - rentThreeYearsAgo = ältester bekannter Stand vor 3 Jahren
     (aus historischen/akzeptierten Einträgen, oder current_rent falls keine Historie)
   - previousIncreasesTotal = Summe aller Erhöhungen (new_rent - old_rent) im 3-Jahres-Fenster
   - capPercent = tight_housing_market ? 15 : 20
   - remainingBudget = (rentThreeYearsAgo × capPercent/100) - previousIncreasesTotal
   - maxNewRent = currentRent + remainingBudget

2. Wartefrist:
   - lastIncreaseDate = jüngste increase_date für diese unit
   - Wenn keine: contract_start des Mieters
   - waitingPeriodEnd = lastIncreaseDate + 15 Monate

3. Empfohlenes Wirksamkeitsdatum (Normal § 558):
   - reflectionPeriodEnd = Beginn des 3. Kalendermonats nach heute
   - recommendedDate = MAX(waitingPeriodEnd, reflectionPeriodEnd + 7 Tage)

4. Empfohlenes Wirksamkeitsdatum (Modernisierung § 559):
   - recommendedDate = heute + 3 Monate + 7 Tage

Rückgabe:
{
  maxNewRent: number,
  remainingBudget: number,
  capPercent: 15 | 20,
  rentThreeYearsAgo: number,
  previousIncreasesTotal: number,
  recommendedDate: string,
  waitingPeriodEnd: string,
  hasHistory: boolean
}
```

### Server-seitige Validierung (Defense-in-Depth)

In `actions.ts` → `createRentIncrease()`:
- Kappungsgrenze serverseitig prüfen (gleiche Logik)
- Bei Überschreitung ohne legalBasis "modernisierung":
  - Prüfen ob `confirm_override: true` mitgesendet wurde
  - Wenn nicht → Error werfen
- Wartefrist: Warnung loggen, aber nicht blockieren (Berater-Ansatz)

---

## 4. Gesetzes-Informationen

### Ebene 1: Tooltips im Wizard

Bestehende `LegalTooltip`-Komponente erweitern mit neuen Begriffen:
- **Kaltmiete** (bereits vorhanden)
- **Kappungsgrenze** (bereits vorhanden, Text aktualisieren für 15%/20%)
- **Wartefrist:** "Zwischen zwei Mieterhöhungen müssen mindestens 15 Monate liegen (§ 558 Abs. 1 BGB)."
- **Überlegungsfrist:** "Nach Zugang des Erhöhungsverlangens hat der Mieter bis zum Ende des übernächsten Monats Zeit zur Zustimmung (§ 558b BGB)."
- **Modernisierungsumlage:** "Nach einer Modernisierung dürfen jährlich bis zu 8% der Kosten auf die Miete umgelegt werden (§ 559 BGB)."
- **Härtefall:** "Der Mieter kann einer Modernisierungsumlage widersprechen, wenn sie eine unzumutbare Härte darstellt (§ 559 Abs. 4 BGB)."
- **Ortsübliche Vergleichsmiete:** "Die neue Miete darf die ortsübliche Vergleichsmiete nicht übersteigen. Den Mietspiegel erhalten Sie bei Ihrer Gemeinde."
- **Angespannter Wohnungsmarkt:** "In Gebieten mit angespanntem Wohnungsmarkt gilt eine reduzierte Kappungsgrenze von 15% statt 20%. Aktuell betrifft das u.a. Berlin, München, Hamburg, Frankfurt, Stuttgart, Köln, Düsseldorf, Leipzig und viele weitere Städte. Die Liste wird von den Landesregierungen festgelegt und kann sich ändern. Fragen Sie im Zweifel bei Ihrer Gemeinde nach."

### Ebene 2: FAQ-Bereich auf der Mieterhöhungs-Seite

Neue Komponente: `RentIncreaseFAQ.tsx` — Accordion mit 6 Abschnitten:

1. **"Wie oft darf ich die Miete erhöhen?"**
   § 558 Abs. 1 BGB: Zwischen zwei Erhöhungen müssen mindestens 15 Monate liegen. Die Miete muss seit mindestens 15 Monaten unverändert sein, bevor ein neues Erhöhungsverlangen gestellt werden kann.

2. **"Wie viel darf ich erhöhen?"**
   § 558 Abs. 3 BGB: Kappungsgrenze — die Miete darf innerhalb von 3 Jahren um maximal 20% steigen (in Gebieten mit angespanntem Wohnungsmarkt: 15%). Zusätzlich darf die neue Miete die ortsübliche Vergleichsmiete nicht übersteigen (§ 558 Abs. 1 BGB).

3. **"Was muss im Schreiben stehen?"**
   § 558a BGB: Das Erhöhungsverlangen muss in Textform (Brief oder E-Mail) erfolgen und begründet werden — z.B. durch Verweis auf den Mietspiegel, ein Sachverständigengutachten oder Vergleichswohnungen.

4. **"Wann wird die Erhöhung wirksam?"**
   § 558b BGB: Der Mieter hat bis zum Ende des übernächsten Monats nach Zugang Zeit, der Erhöhung zuzustimmen. Die neue Miete gilt dann ab dem Folgemonat. Beispiel: Schreiben geht im März zu → Zustimmungsfrist bis Ende Mai → neue Miete ab 1. Juni.

5. **"Was tun wenn der Mieter nicht zustimmt?"**
   § 558b Abs. 2 BGB: Wenn der Mieter nicht zustimmt, haben Sie 3 Monate nach Ablauf der Überlegungsfrist Zeit, beim Amtsgericht auf Zustimmung zu klagen. Nach Ablauf dieser Frist verfällt das Erhöhungsverlangen.

6. **"Was ist eine Modernisierungsumlage?"**
   § 559 BGB: Nach einer Modernisierung dürfen jährlich bis zu 8% der Modernisierungskosten auf die Miete umgelegt werden. Die Kappungsgrenze gilt hier nicht. Wichtig: Erhaltene Fördermittel müssen abgezogen werden (§ 559a BGB). Der Mieter kann bei finanzieller Härte widersprechen (§ 559 Abs. 4 BGB). Die Modernisierung muss 3 Monate vorher angekündigt werden.

### Ebene 3: Checkliste in Step 3

Automatisch aus `calculateRentIncreaseConstraints()` generiert:
- ✅ "Wartefrist eingehalten (15 Monate seit letzter Erhöhung)" / ⚠️ "Wartefrist möglicherweise nicht eingehalten"
- ✅ "Kappungsgrenze eingehalten (X% in 3 Jahren)" / ⚠️ "Kappungsgrenze überschritten"
- ✅ "Wirksamkeitsdatum liegt nach empfohlenem Datum" / ⚠️ "Datum liegt vor dem empfohlenen Mindestdatum"
- ℹ️ "Denken Sie an: Schreiben in Textform versenden, Begründung beifügen (§ 558a BGB)"

---

## 5. Notification-Logik

Datei: `src/lib/data/notifications.ts`

Aktuell: Zeigt "Mieterhöhung möglich" wenn letzte Erhöhung > 15 Monate her (nur App-interne Daten).

Änderung:
- Historische Erhöhungen (`status = "historical"`) in die Berechnung einbeziehen
- Wenn historische Daten vorhanden: korrekte 15-Monate-Berechnung
- Wenn keine Historie für eine Einheit vorhanden: Text anpassen zu "Prüfen Sie, ob eine Mieterhöhung möglich ist"
- Link zum Mieterhöhungs-Wizard

---

## 6. Brief-Generator

Datei: `src/components/mieterhohung/GenerateLetterButton.tsx`

Erweiterungen:
- **Überlegungsfrist** im Brief nennen: "Sie haben bis zum [berechnetes Datum] Zeit, der Erhöhung zuzustimmen."
- **Rechtsgrundlage** korrekt formulieren:
  - mietspiegel → "gemäß qualifiziertem Mietspiegel nach § 558c BGB"
  - gutachten → "gemäß Sachverständigengutachten nach § 558a Abs. 2 Nr. 1 BGB"
  - vergleichswohnungen → "unter Benennung von Vergleichswohnungen nach § 558a Abs. 2 Nr. 3 BGB"
  - modernisierung → "als Modernisierungsumlage nach § 559 BGB"
- **Bei Modernisierung:** Härtefall-Hinweis (§ 559 Abs. 4 BGB)
- **Kein Disclaimer im Brief selbst** — der Brief bleibt professionell
- Disclaimer nur in der App-UI (Step 3 + FAQ)

---

## 7. Angespannter Wohnungsmarkt — Immobilien-Einstellung

### Property-Bearbeiten-Dialog

Neuer Toggle im Immobilien-Bearbeiten-Formular:

```
[ ] Angespannter Wohnungsmarkt (15% Kappungsgrenze)

ℹ️ "In Gebieten mit angespanntem Wohnungsmarkt gilt eine reduzierte
Kappungsgrenze von 15% statt 20%. Aktuell betrifft das u.a. Berlin,
München, Hamburg, Frankfurt, Stuttgart, Köln, Düsseldorf, Leipzig und
viele weitere Städte. Die Liste wird von den Landesregierungen
festgelegt und kann sich ändern. Fragen Sie im Zweifel bei Ihrer
Gemeinde nach oder prüfen Sie die aktuelle Mieterschutzverordnung
Ihres Bundeslandes."
```

---

## 8. Betroffene Dateien

| Datei | Änderung |
|-------|----------|
| `supabase/migrations/` | Neue Migration: `tight_housing_market` boolean auf properties, `historical` Status |
| `src/types/database.ts` | `tight_housing_market` auf properties Row/Insert/Update, `"historical"` in RentIncreaseStatus |
| `src/lib/data/rent-increases.ts` | Neue Funktion `calculateRentIncreaseConstraints()`, historische Einträge speichern |
| `src/components/mieterhohung/RentIncreaseWizard.tsx` | Komplett überarbeitet: Historien-Abfrage, Step 2a/2b Split, Checkliste, weicher Block |
| `src/app/mieterhohung/actions.ts` | Server-seitige Kappungsgrenze-Validierung, `confirm_override` Parameter |
| `src/components/mieterhohung/RentIncreaseList.tsx` | Historische Einträge filtern |
| `src/components/mieterhohung/GenerateLetterButton.tsx` | Fristen + Rechtsgrundlage im PDF |
| `src/components/mieterhohung/RentIncreaseFAQ.tsx` | Neue Komponente: 6 Accordion-Abschnitte |
| `src/components/shared/LegalTooltip.tsx` | 6 neue Tooltip-Texte |
| `src/lib/data/notifications.ts` | Historische Erhöhungen berücksichtigen |
| `src/app/mieterhohung/page.tsx` | FAQ-Bereich einbinden |
| Immobilien-Bearbeiten-Dialog | Toggle für angespannten Wohnungsmarkt |

---

## 9. Nicht im Scope

- Automatischer PLZ-Abgleich für angespannten Wohnungsmarkt
- Mietspiegel-Datenbank / API-Anbindung
- Ortsübliche Vergleichsmiete automatisch prüfen (nur Hinweistext)
- Staffelmiete / Indexmiete (andere Erhöhungsformen)
- E-Mail-Versand des Schreibens (Phase 2)
