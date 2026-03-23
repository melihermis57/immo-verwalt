# Dokument-Upload mit Datenextraktion — Design Spec (v3)

## Ziel

Nutzer lädt ein Dokument hoch und die App befüllt sich selbst. Weniger Tippen, weniger Fehler. Das Dokument ist der Shortcut für eine Aktion die der Nutzer sowieso machen will.

## Architektur

**Phase 1 (jetzt):** Lokale Text-Extraktion per `pdfjs-dist` + Regex-Patterns für deutsche Formate. Kein externer Service.

**Phase 2 (später):** Claude API (Haiku 4.5) mit nativem PDF-Support, Structured Outputs, EU-Datenresidenz. Gleiches Formular, gleicher Flow — nur mehr Felder vorausgefüllt.

**Designprinzip:** Das Formular wird einmal gebaut. Phase 1 und Phase 2 sind austauschbare "Befüller" für dieselben Felder. Der Nutzer merkt keinen Bruch beim Upgrade.

## Tech Stack

- `pdfjs-dist` (exact pinned version, z.B. `"4.0.379"`) — PDF-Text-Extraktion im Browser
  - **Worker-Strategie:** Worker-Datei nach `public/pdf.worker.min.mjs` kopieren via `postinstall`-Script in `package.json`. KEIN CDN — vermeidet CSP-Probleme mit den existierenden Security Headers.
  - `postinstall`-Script (Windows-kompatibel): `"postinstall": "node -e \"require('fs').copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs','public/pdf.worker.min.mjs')\""`
  - **Bundle-Optimierung:** `pdfjs-dist` per `await import('pdfjs-dist')` dynamisch laden — nur wenn User "Mietvertrag/Rechnung hochladen" klickt. Vermeidet 400-800KB auf dem initialen Page Load.
  - **Build-Variante:** `pdfjs-dist/legacy/build/pdf.mjs` verwenden für maximale Kompatibilität mit Next.js 16 Turbopack. Kein WASM nötig bei Legacy-Build.
- Regex-Patterns für: Datumsformate, Währungsbeträge, IBANs, PLZ, Zimmer, Stockwerk
- Existierende Dialog-Patterns (AddExpenseDialog, UploadDialog)

## DB-Migration (005_extraction_fields.sql)

```sql
-- Felder die der Spec braucht aber in der DB fehlen
ALTER TABLE units ADD COLUMN IF NOT EXISTS utilities_advance decimal;
ALTER TABLE units ADD COLUMN IF NOT EXISTS deposit decimal;

-- Provenance-Tracking für Dokumente
ALTER TABLE documents ADD COLUMN IF NOT EXISTS source text DEFAULT 'manual';
-- Values: 'manual', 'lease_extraction', 'invoice_extraction'

-- Phase 2 Vorbereitung
ALTER TABLE documents ADD COLUMN IF NOT EXISTS extraction_metadata jsonb;
```

---

## User Flows

### Flow 1: Mietvertrag hochladen → Immobilie + Unit + Tenant anlegen

**Einstiegspunkt:** Immobilien-Seite → "Immobilie anlegen"-Dialog

```
[+ Neue Immobilie]
  ├── [Manuell eingeben]          → bestehendes Formular (unverändert)
  └── [Mietvertrag hochladen]     → Upload → erweitertes Formular
       "Daten werden automatisch
        aus dem PDF übernommen"
```

**Upload-Bereich:**
- Drag-and-Drop Zone + klassischer File-Picker (Pattern von `UploadDialog.tsx`)
- `accept="application/pdf"`, max 10 MB
- Nach Upload: Spinner "Dokument wird gelesen..." (während pdfjs-dist arbeitet)
- Wenn Regex nichts findet: "Keine Daten erkannt. Bitte Felder manuell ausfüllen."

**Formular (max-h-[90vh] overflow-y-auto, Escape-Key zum Schließen):**

```
┌──────────────────────────────────────────┐
│  Mietvertrag hochgeladen ✓               │
│  Mietvertrag_Mueller.pdf (2.4 MB)        │
│                                          │
│  ── Immobilie ──                         │
│  [wenn properties.length > 0:]           │
│  (●) Neue Immobilie                      │
│  ( ) Bestehende → [Musterstr. 5    ▾]   │
│  [wenn properties.length === 0: kein     │
│   Toggle, direkt "Neue Immobilie"]       │
│                                          │
│  Bezeichnung:  [Berlin, 10115______]     │  ← Auto: PLZ+Stadt
│  Straße:       [___________________]     │
│  PLZ:          [10115______________]     │  ← Regex
│  Ort:          [Berlin_____________]     │  ← Regex
│  Typ:          [Mehrfamilienhaus  ▾]     │
│                                          │
│  ── Wohnung ──                           │
│  [wenn bestehende Immobilie gewählt +    │
│   Units vorhanden:]                      │
│  (●) Neue Wohnung                        │
│  ( ) Bestehende → [Whg 1. OG       ▾]   │
│                                          │
│  Bezeichnung:  [___________________]     │
│  Fläche (m²):  [65_________________]     │  ← Regex
│  Zimmer:       [3__________________]     │  ← Regex (NEU)
│  Stockwerk:    [2__________________]     │  ← Regex (NEU)
│  Kaltmiete:    [750,00_____________] €   │  ← Regex
│    └ "Erkannt aus: 'Kaltmiete: 750,00'"  │  ← Snippet (K3)
│                                          │
│  ── Mieter ──                            │
│  [wenn bestehende Unit gewählt +         │
│   Mieter vorhanden:]                     │
│  (●) Neuer Mieter                        │
│  ( ) Bestehender → [Max Müller     ▾]    │
│                                          │
│  Vorname:      [___________________]     │
│  Nachname:     [___________________]     │
│  Mietbeginn:   [01.03.2024________]      │  ← Regex
│    └ "(wird auch als Einzugsdatum        │
│       verwendet)"                        │
│  NK-Vorausz.:  [200,00_____________] €   │  ← Regex
│                                          │
│  ── Optionale Felder ──  [aufklappen ▾]  │
│  Kaution:         [2.250,00________] €   │  ← Regex
│  Vertragsende:    [_______________]      │  (befristete Verträge)
│  E-Mail:          [_______________]      │
│  Telefon:         [_______________]      │
│  Angespannter     [✓] ℹ                 │  ← Auto wenn PLZ matched
│    Wohnungsmarkt                         │
│                                          │
│  ── Zusammenfassung ──                   │
│  "Es werden angelegt:                    │
│   • Immobilie: Berlin, 10115             │
│   • Wohnung: 65m², 750€ Kaltmiete       │
│   • Mieter: (manuell eingeben)           │
│   • Dokument: Mietvertrag_Mueller.pdf"   │
│                                          │
│  [Alles anlegen]        [Abbrechen]      │
│                                          │
│  ℹ Felder mit blauem Rahmen wurden aus   │
│    dem Dokument erkannt. Bitte prüfen.   │
└──────────────────────────────────────────┘
```

**Was passiert bei "Alles anlegen":**
1. Duplikat-Check: Existiert eine Property mit gleicher PLZ+Stadt+Straße? → Hinweis: "Eine Immobilie mit dieser Adresse existiert bereits. Bestehende verwenden?"
2. Property erstellen (oder existierende verwenden)
3. Unit erstellen mit `status: "occupied"` (oder existierende verwenden)
4. Tenant erstellen (oder existierenden verknüpfen)
5. Dokument in Supabase Storage hochladen (Pfad: `{userId}/contracts/{timestamp}-{sanitizedName}`)
6. Document-Record in DB: `property_id`, `unit_id`, `tenant_id`, `category="contract"`, `source="lease_extraction"`, `title` auto-generiert aus Dateiname
7. Redirect zur Property-Detail-Seite

**Transaktions-Strategie:** Sequenziell. Bei Teilerfolg: Redirect zur Property-Detail-Seite + persistenter Toast: "Immobilie und Wohnung wurden angelegt. Mieter konnte nicht erstellt werden — bitte manuell hinzufügen." Bei komplettem Fehlschlag: Fehlermeldung im Dialog, kein Redirect. Bei Storage-Fehlschlag nach Entity-Erstellung: Entities bleiben, Toast "Dokument konnte nicht gespeichert werden."

**Nach Erfolg:** Optional "Noch einen Mietvertrag hochladen?" statt sofortigem Redirect, mit vorausgewählter gleicher Immobilie.

### Flow 2: Rechnung/Beleg hochladen → Expense anlegen

**Einstiegspunkt:** Finanzen-Seite

```
[+ Neue Ausgabe]
  ├── [Manuell eingeben]          → bestehendes Formular (unverändert)
  └── [Rechnung hochladen]        → Upload → vorausgefülltes Formular
       "Betrag und Datum werden
        automatisch erkannt"
```

**Formular:**

```
┌──────────────────────────────────────────┐
│  Rechnung hochgeladen ✓                  │
│  Handwerker_Rechnung_2026.pdf            │
│                                          │
│  Titel:        [Handwerker_Rechnung_2026]│  ← aus Dateiname
│  Betrag:       [1.250,00___________] €   │  ← Regex
│    └ "Erkannt aus: '1.250,00 EUR'"       │  ← Snippet
│  Datum:        [15.02.2026_________]     │  ← Regex
│  Beschreibung: [___________________]     │
│  Kategorie:    [Reparatur/Wartung  ▾]    │
│  Immobilie:    [Musterstraße 5     ▾]    │
│  Umlagefähig:  [✓]                       │
│                                          │
│  [Speichern]            [Abbrechen]      │
└──────────────────────────────────────────┘
```

**Storage-Pfad:** `{userId}/receipts/{timestamp}-{sanitizedName}` (konsistent mit bestehendem `ReceiptUpload` Pattern).

**Document-Record:** Wird zusätzlich in `documents`-Tabelle erstellt (`category="invoice"`, `source="invoice_extraction"`), damit das Dokument auch auf der Dokumente-Seite suchbar ist.

### Flow 3: Dokument-Seite (Hinweis auf Feature-Seiten)

Die Dokumente-Seite bleibt unverändert — reiner Upload ohne Extraktion. **NEU:** Wenn der Nutzer Kategorie "Vertrag" wählt, erscheint ein Hinweis:

> "Tipp: Auf der Immobilien-Seite können Sie einen Mietvertrag hochladen und die Daten werden automatisch übernommen."

Gleicher Hinweis bei Kategorie "Rechnung" → zeigt auf Finanzen-Seite.

---

## Regex-Extraktion (Phase 1)

### Unterstützte Patterns

```typescript
// Deutsche Datumsformate
/(\d{1,2})\.(\d{1,2})\.(\d{4})/g
// "01.03.2024", "1.3.2024"
// Post-Regex: Validierung ob gültiges Datum (kein 31.02.)

// Währungsbeträge — Betrag VOR Symbol
/(\d{1,3}(?:\.\d{3})*(?:,\d{2})?(?:,-)?)\s*(?:EUR|Euro|€)/gi
// "750,00 EUR", "1.250,00 €", "750,00€", "750,- EUR", "750 Euro"

// Währungsbeträge — Symbol VOR Betrag
/(?:EUR|€)\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)/gi
// "EUR 750,00", "€ 1.250,00"

// Kaltmiete nach Schlüsselwort (inkl. Nettokaltmiete)
/(?:Nettokaltmiete|Kaltmiete|Nettomiete|Grundmiete|Mietzins)[:\s]*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?(?:,-)?)\s*(?:EUR|Euro|€)?/gi

// Warmmiete (für Auto-Berechnung NK = Warmmiete - Kaltmiete)
/(?:Warmmiete|Bruttomiete|Gesamtmiete)[:\s]*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?(?:,-)?)\s*(?:EUR|Euro|€)?/gi

// Nebenkosten-Vorauszahlung
/(?:Nebenkosten|Betriebskosten|Vorauszahlung|Nebenkostenvorauszahlung)[:\s]*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)\s*(?:EUR|Euro|€)?/gi

// Kaution
/(?:Kaution|Sicherheitsleistung|Mietkaution)[:\s]*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)\s*(?:EUR|Euro|€)?/gi

// Fläche
/(\d{2,4}(?:,\d{1,2})?)\s*(?:m²|m2|qm|Quadratmeter)/gi

// Zimmer (NEU) — inkl. "3-Zimmer-Wohnung" mit Hyphen
/(\d{1,2}(?:,5)?)[\s-]*(?:Zimmer|Zi\.|Räume)/gi

// Stockwerk (NEU)
/(\d{1,2})\.\s*(?:OG|Obergeschoss|Etage|Stock(?:werk)?)/gi
// Plus Sonderfall: /(Erdgeschoss|EG)/gi → floor = 0

// PLZ + Ort (inkl. mehrteilige Stadtnamen, stoppt bei Komma/Newline)
/(\d{5})[ \t]+([A-ZÄÖÜa-zäöüß-]+(?:[ \t(\/][A-ZÄÖÜa-zäöüß-]+){0,3})/g
// Nutzt [ \t] statt \s um Newlines auszuschließen
// "10115 Berlin", "79098 Freiburg im Breisgau", "65843 Sulzbach (Taunus)"

// IBAN
/DE\d{2}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{2}/g
```

### Extraktions-Strategie

1. `pdfjs-dist` lädt PDF im Browser und extrahiert Text (max 20 Seiten)
2. Regex-Patterns laufen über den Gesamttext
3. Bei mehreren Treffern: kontextbasierte Priorisierung
   - Keyword-Match > generischer Match ("Kaltmiete: 750" > loses "750 EUR")
   - Erster Datumstreffer nach "Mietbeginn"/"Vertragsbeginn" > beliebiges Datum
4. **Snippet-Tracking:** Für jedes extrahierte Feld wird der Quell-Textausschnitt gespeichert (z.B. "Erkannt aus: 'Nettokaltmiete: 750,00 EUR'"). Wird unter dem Feld angezeigt → Nutzer sieht WOHER der Wert stammt.
5. **Warmmiete-Decomposition:** Wenn sowohl Kaltmiete als auch Warmmiete gefunden → NK = Warmmiete - Kaltmiete automatisch berechnen. Wenn NUR Warmmiete → Kaltmiete-Feld leer lassen mit Hinweis: "Nur Warmmiete erkannt (X€). Bitte Kaltmiete manuell eintragen."
6. **Auto-Property-Name:** Wenn PLZ + Stadt extrahiert → Bezeichnung automatisch "PLZ Stadt" vorfüllen
7. **Auto-Angespannter-Wohnungsmarkt:** PLZ/Stadt gegen bekannte Liste prüfen (Berlin, München, Hamburg, Frankfurt, Stuttgart, Köln, Düsseldorf, Leipzig etc.) → Checkbox automatisch setzen
8. Vorausgefüllte Felder: blauer Rahmen + `aria-description="Aus Dokument erkannt"` + Snippet darunter
9. Nutzer kann jedes Feld überschreiben

### Was NICHT extrahiert wird (Phase 1)

- Mieter-Name (zu viele Falsch-Treffer bei Regex)
- Straßenname (zu variabel: "Musterstr.", "Musterstraße", "Am Mühlenweg 12a")
- Kündigungsfrist (zu variabel formuliert)
- Mietvertragstyp (Staffel/Index/regulär)
- Beschreibungen / Freitext

In Phase 2 (AI) werden auch diese befüllt.

---

## Komponentenstruktur

### Neue Dateien

| Datei | Zweck |
|-------|-------|
| `src/lib/pdf-extract.ts` | PDF-Text-Extraktion + Regex-Patterns (pure functions, kein Framework) |
| `src/lib/__tests__/pdf-extract.test.ts` | Unit Tests für alle Regex-Patterns |
| `src/components/immobilien/LeaseUploadDialog.tsx` | Mietvertrag-Upload + erweitertes Formular |
| `src/components/finanzen/InvoiceUploadDialog.tsx` | Rechnung-Upload + vorausgefülltes Expense-Formular |
| `src/components/shared/ExtractedField.tsx` | Shared Wrapper: blauer Rahmen + Snippet + aria-description |
| `supabase/migrations/005_extraction_fields.sql` | Neue DB-Felder |

### Modifizierte Dateien

| Datei | Änderung |
|-------|----------|
| `src/app/immobilien/page.tsx` | Zweiten Button "Mietvertrag hochladen" |
| `src/app/finanzen/page.tsx` | Zweiten Button "Rechnung hochladen" |
| `src/app/immobilien/actions.ts` | Neue Action `createFromLease()` (siehe Action-Spezifikation unten) |
| `src/app/finanzen/actions.ts` | Neue Action `createExpenseFromInvoice()` (siehe Action-Spezifikation unten) |
| `src/types/database.ts` | Neue Felder: `units.utilities_advance`, `units.deposit`, `documents.source`, `documents.extraction_metadata` |
| `src/components/dokumente/UploadDialog.tsx` | Hinweis bei Kategorie "Vertrag"/"Rechnung" |
| `package.json` | `pdfjs-dist` (pinned) + `postinstall`-Script |

### `pdf-extract.ts` — Interface

```typescript
export interface ExtractedLeaseData {
  // Immobilie
  propertyName?: string;      // Phase 1: auto aus PLZ+Stadt. Phase 2: AI
  street?: string;            // Phase 2 only
  zipCode?: string;           // Phase 1: Regex
  city?: string;              // Phase 1: Regex
  tightHousingMarket?: boolean; // Phase 1: Auto aus PLZ/Stadt-Liste
  // Unit
  unitName?: string;          // Phase 2
  areaSqm?: number;           // Phase 1: Regex
  rooms?: number;             // Phase 1: Regex (NEU)
  floor?: number;             // Phase 1: Regex (NEU)
  coldRent?: number;          // Phase 1: Regex
  warmRent?: number;          // Phase 1: Regex (für NK-Berechnung)
  utilitiesAdvance?: number;  // Phase 1: Regex oder auto (Warm-Kalt)
  deposit?: number;           // Phase 1: Regex
  // Mieter
  tenantFirstName?: string;   // Phase 2
  tenantLastName?: string;    // Phase 2
  contractStart?: string;     // Phase 1: Regex (DD.MM.YYYY)
  contractEnd?: string;       // Phase 2 (befristete Verträge)
  email?: string;             // Phase 2
  phone?: string;             // Phase 2
  noticePeriod?: string;      // Phase 2
  leaseType?: string;         // Phase 2 (regular/staffel/index)
  // Meta
  extractedFields: string[];  // Welche Felder extrahiert (JSON-serialisierbar!)
  snippets: Record<string, string>; // Quell-Textausschnitt pro Feld
}

export interface ExtractedInvoiceData {
  title?: string;             // Phase 1: aus Dateiname
  amount?: number;            // Phase 1: Regex
  date?: string;              // Phase 1: Regex (DD.MM.YYYY)
  description?: string;       // Phase 2
  category?: string;          // Phase 2 (Keyword-Heuristik denkbar)
  isRecoverable?: boolean;    // Phase 2
  iban?: string;              // Phase 1: Regex
  extractedFields: string[];
  snippets: Record<string, string>;
}

export async function extractTextFromPdf(file: File): Promise<string>;
export function extractLeaseData(text: string): ExtractedLeaseData;
export function extractInvoiceData(text: string): ExtractedInvoiceData;
```

**Feld-Mapping:**
- `contractStart` → `move_in_date` UND `contract_start` (Phase 1 Annahme: identisch). Formular zeigt Hinweis: "Wird auch als Einzugsdatum verwendet."
- `propertyName` → auto-generiert aus `"{city}, {zipCode}"` wenn extrahiert
- `unit.status` → wird automatisch auf `"occupied"` gesetzt wenn Tenant erstellt wird
- `document.title` → auto-generiert aus Dateiname (ohne Extension)

### `ExtractedField` — Props Interface

```typescript
interface ExtractedFieldProps {
  children: React.ReactNode;       // Wraps <Label> + <Input> pair
  fieldName: string;               // Key in extractedFields array
  snippet?: string;                // Quell-Text z.B. "Kaltmiete: 750,00 EUR"
  extractedFields: string[];       // Gesamtliste extrahierter Felder
}
```
- Wenn `fieldName` in `extractedFields`: blauer Rahmen + Snippet darunter + `aria-description`
- Wenn User den Wert ändert: blauer Rahmen bleibt, Snippet bleibt sichtbar
- Phase 2 erweitert um `confidence?: number` → orange Rahmen bei `< 0.85`

### Server Actions — Spezifikation

**`createFromLease(formData: FormData): Promise<{ propertyId: string; error?: string }>`**

File-Upload passiert **client-seitig** direkt zu Supabase Storage (wie `ReceiptUpload`). Die Action erhält nur den `file_path` String, nicht die Datei selbst. Vermeidet Next.js Body-Size-Limit (1MB Default).

```
Params via FormData:
  file_path, file_name
  property_mode: "new" | "existing", property_id?
  property_name, street, zip_code, city, type, tight_housing_market, notes
  unit_mode: "new" | "existing", unit_id?
  unit_name, area_sqm, rooms, floor, current_rent, utilities_advance, deposit
  tenant_mode: "new" | "existing", tenant_id?
  first_name, last_name, contract_start, contract_end, email, phone

Ablauf:
  1. Auth-Check
  2. Property erstellen oder bestehende verwenden (verify ownership)
  3. Unit erstellen (status: "occupied") oder bestehende verwenden
  4. Tenant erstellen oder bestehenden verknüpfen
  5. Document-Record erstellen (source="lease_extraction")
  6. revalidatePath, return { propertyId }
  Bei Teilerfolg: return { propertyId, error: "Details..." }
```

**`createExpenseFromInvoice(formData: FormData): Promise<void>`**

```
Params: file_path, file_name, title, amount, expense_date, category,
        property_id, description, is_recoverable

Ablauf:
  1. Auth-Check
  2. INSERT expenses (receipt_path = file_path)
  3. INSERT documents (source="invoice_extraction")
  4. revalidatePath
```

### Kaskaden-Reset bei Toggle-Wechsel

- Property-Toggle ändert sich → Unit + Mieter resettet zu "Neu", Dropdowns ausgeblendet
- Unit-Toggle ändert sich → Mieter resettet zu "Neu"

### Nebenkosten-Disambiguation

Bei mehreren "Vorauszahlung"-Matches:
- Priorisiere "Nebenkosten"/"Betriebskosten" Keyword → Gesamtbetrag
- Ignoriere Einzelposten ("Vorauszahlung Heizkosten", "Vorauszahlung Wasser")
- Wenn nur Einzelposten: KEINEN Wert vorfüllen (Fehlerrisiko)

---

## Phase 2 Upgrade-Pfad

Wenn AI aktiviert wird, ändert sich nur der Befüller:

```typescript
// Phase 1
const text = await extractTextFromPdf(file);
const data = extractLeaseData(text);

// Phase 2 (drop-in replacement)
const data = await extractLeaseDataWithAI(file);
```

Gleiches Interface. Gleiche Formulare. Gleiche Actions.

### Zusätzlich in Phase 2

- Mehr Felder vorausgefüllt (Name, Straße, Kündigungsfrist, Vertragstyp)
- `confidence: Record<string, number>` pro Feld
- Felder mit `confidence < 0.85`: orange statt blau markiert
- Ladebalken: "Dokument wird analysiert..." (3-8 Sekunden)
- Einmalige DSGVO-Einwilligung
- `extractedFields`-State: `"manual" | "extracted" | "extracted-uncertain"` (additive Erweiterung, kein Refactor)

---

## Fehlerbehandlung

| Situation | Verhalten |
|-----------|----------|
| **Passwortgeschütztes PDF** | Spezifischer `PasswordRequired` Error von pdfjs-dist → "Diese PDF-Datei ist passwortgeschützt. Bitte entfernen Sie den Schutz und versuchen es erneut." Formular öffnet sich trotzdem (leer). |
| **Gescanntes PDF (kein Text)** | `extractTextFromPdf` gibt leeren String → "Wir konnten keine Textdaten in diesem Dokument finden. Bitte füllen Sie die Felder manuell aus. Das Dokument wird trotzdem gespeichert." |
| **Leeres / korruptes PDF** | Try/catch → "Die Datei konnte nicht gelesen werden. Bitte prüfen Sie die Datei." |
| **Datei zu groß (>10 MB)** | Client-seitig vor Upload → "Datei zu groß (max. 10 MB)." |
| **Kein PDF** | `accept="application/pdf"` auf Input. Phase 2 erweitert auf Bilder. |
| **PDF >20 Seiten** | Nur erste 20 Seiten → Hinweis: "Nur die ersten 20 Seiten wurden analysiert." |
| **Regex findet nichts** | Formular leer + Hinweis: "Keine Daten erkannt. Bitte Felder manuell ausfüllen." |
| **Partial Creation** | Redirect zur Property-Detail-Seite + persistenter Toast was fehlt |
| **Storage-Upload fehlgeschlagen** | Entities bleiben bestehen, Toast: "Dokument konnte nicht hochgeladen werden. Sie können es später auf der Dokumente-Seite nachreichen." |
| **Duplikat-Adresse** | Vor Insert: Check auf gleiche PLZ+Stadt+Straße → Warnung mit Option bestehende zu nutzen |

---

## Barrierefreiheit

- Alle Formularfelder: `min-h-[48px]`, `text-base`, `<Label>` mit `htmlFor`
- `<ExtractedField>` Wrapper: blauer Rahmen + `aria-description="Aus Dokument erkannt: [snippet]"`
- Dialog: `max-h-[90vh] overflow-y-auto`, Escape-Key schließt, Focus-Trap
- Section-Headers sticky beim Scrollen (Immobilie / Wohnung / Mieter)
- Upload: Drag-and-Drop Zone + klassischer Picker, `min-h-[48px]`, kein Fachjargon
- Button-Subtexte: "Mietvertrag hochladen" → darunter: "Daten werden automatisch aus dem PDF übernommen"
- Fehlermeldungen: deutsch, verständlich, inline (nicht Toast — bleibt sichtbar)
- Optionale Felder eingeklappt (PRD: max 3 Aktionen pro Screen)
- Bestätigungs-Zusammenfassung vor "Alles anlegen"

---

## Nicht im Scope (bewusst)

- Nebenkostenabrechnung-Extraktion (verschiedene Formate pro Hausverwaltung)
- Mieterhöhungsschreiben-Import (historische Daten manuell oder Phase 2)
- Kündigungsschreiben-Erkennung (seltener Use Case)
- Volltextsuche über Dokumentinhalte (Phase 2/3)
- OCR für Fotos/Scans (Phase 2 — Claude Vision)
- Batch-Upload (mehrere Dokumente auf einmal — aber "Noch einen hochladen?" Flow existiert)
- Nachtrag-Flow (Mietänderung für bestehende Unit — separates Feature)
- Re-Extraktion aus bereits hochgeladenen Dokumenten
- Word/DOCX-Support

---

## Design-Entscheidungen

| # | Entscheidung | Begründung |
|---|-------------|-----------|
| D1 | Extraction-Flows auf Feature-Seiten, nicht Dokumente-Seite | Der Nutzer denkt "Immobilie anlegen" nicht "Dokument hochladen" |
| D2 | "Manuell eingeben" bleibt immer verfügbar | Kein Nutzer wird gezwungen, ein Dokument hochzuladen |
| D3 | Optionale Felder eingeklappt | Max 3 Aktionen pro Screen (PRD) |
| D4 | Gleiches Interface für Phase 1 + 2 | Drop-in Replacement, kein UX-Bruch |
| D5 | Kein AI in Phase 1 | Null DSGVO-Risiko, null Kosten, null externe Abhängigkeit |
| D6 | `pdfjs-dist` Worker in `public/` statt CDN | Vermeidet CSP-Konflikte mit existierenden Security Headers |
| D7 | Snippet-Anzeige unter extrahierten Feldern | Nutzer sieht woher der Wert stammt → verhindert blinde Bestätigung |
| D8 | Sequenzielle Erstellung mit klarem Error-Messaging | Kein falsches Atomizitäts-Versprechen. Supabase RPC für Phase 2. |
| D9 | Phase 1 nur PDF | Fotos/Scans brauchen OCR → Phase 2 (Claude Vision) |
| D10 | `extractedFields: string[]` statt `Set<string>` | Sets serialisieren nicht zu JSON → bricht Phase 2 Server/Client |
| D11 | Duplikat-Check vor Property-Erstellung | Verhindert identische Immobilien bei mehrfachem Upload |
| D12 | Bestehende Immobilie/Unit/Mieter auswählbar | Verhindert Duplikate, unterstützt Mehrfamilienhäuser |
| D13 | Bestätigungs-Zusammenfassung vor "Alles anlegen" | Senior sieht was passiert bevor er klickt |
| D14 | Auto-Angespannter-Wohnungsmarkt aus PLZ | Hoher Impact für Mieterhöhungs-Schutzlogik, null Extra-Aufwand für Nutzer |
| D15 | Storage-Pfade konsistent mit existierenden Patterns | Contracts: `{userId}/contracts/`, Receipts: `{userId}/receipts/` |
| D16 | `source`-Spalte auf documents | Provenance-Tracking für Phase 2 Debugging + Analytics |
