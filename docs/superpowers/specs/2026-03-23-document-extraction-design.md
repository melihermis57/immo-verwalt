# Dokument-Upload mit Datenextraktion — Design Spec

## Ziel

Nutzer lädt ein Dokument hoch und die App befüllt sich selbst. Weniger Tippen, weniger Fehler. Das Dokument ist der Shortcut für eine Aktion die der Nutzer sowieso machen will.

## Architektur

**Phase 1 (jetzt):** Lokale Text-Extraktion per `pdfjs-dist` + Regex-Patterns für deutsche Formate. Kein externer Service.

**Phase 2 (später):** Claude API (Haiku 4.5) mit nativem PDF-Support, Structured Outputs, EU-Datenresidenz. Gleiches Formular, gleicher Flow — nur mehr Felder vorausgefüllt.

**Designprinzip:** Das Formular wird einmal gebaut. Phase 1 und Phase 2 sind austauschbare "Befüller" für dieselben Felder. Der Nutzer merkt keinen Bruch beim Upgrade.

## Tech Stack

- `pdfjs-dist@4.x` — PDF-Text-Extraktion im Browser
  - Worker-Strategie: `GlobalWorkerOptions.workerSrc` zeigt auf CDN (`cdnjs.cloudflare.com/ajax/libs/pdf.js/4.x/pdf.worker.min.mjs`). Kein Webpack/Turbopack-Config nötig.
  - Alternativ: Worker-Datei nach `public/pdf.worker.min.mjs` kopieren via postinstall-Script
- Regex-Patterns für: Datumsformate (`DD.MM.YYYY`), Währungsbeträge (`X.XXX,XX EUR`/`€`), IBANs, PLZ
- Existierende Formular-Komponenten (PropertyForm, AddUnitDialog, AddExpenseDialog)

---

## User Flows

### Flow 1: Mietvertrag hochladen → Immobilie + Unit + Tenant anlegen

**Einstiegspunkt:** Immobilien-Seite → "Immobilie anlegen"-Dialog

Aktuell:
```
[+ Neue Immobilie] → Formular (Name, Adresse, Typ, Notizen)
```

Neu:
```
[+ Neue Immobilie]
  ├── [Manuell eingeben]     → bestehendes Formular (unverändert)
  └── [Mietvertrag hochladen] → Upload → erweitertes Formular
```

**Erweitertes Formular nach Upload:**

```
┌─────────────────────────────────────────┐
│  Mietvertrag hochgeladen ✓              │
│  Mietvertrag_Mueller.pdf (2.4 MB)       │
│                                         │
│  ── Immobilie ──                        │
│  Bezeichnung:  [____________________]   │
│  Straße:       [____________________]   │
│  PLZ:          [10115_______________]   │  ← Regex-Vorschlag
│  Ort:          [Berlin______________]   │  ← Regex-Vorschlag
│  Typ:          [Mehrfamilienhaus  ▾]    │
│                                         │
│  ── Wohnung ──                          │
│  Bezeichnung:  [Wohnung 3. OG links____]│
│  Fläche (m²):  [65________________]     │  ← Regex-Vorschlag
│  Kaltmiete:    [750,00_____________] €  │  ← Regex-Vorschlag
│                                         │
│  ── Mieter ──                           │
│  Vorname:      [Max__________________]  │
│  Nachname:     [Müller_______________]  │
│  Mietbeginn:   [01.03.2024__________]   │  ← Regex-Vorschlag
│  NK-Vorausz.:  [200,00_____________] €  │  ← Regex-Vorschlag
│                                         │
│  ── Optionale Felder ──  [aufklappen ▾] │
│  Kündigungsfrist: [3 Monate__________]  │
│  Kaution:         [2.250,00________] €  │  ← Regex-Vorschlag
│  Angespannter     [☐] ℹ                │
│    Wohnungsmarkt                        │
│                                         │
│  [Alles anlegen]        [Abbrechen]     │
│                                         │
│  ℹ Felder mit Rahmen wurden aus dem     │
│    Dokument erkannt. Bitte prüfen.      │
└─────────────────────────────────────────┘
```

**Was passiert bei "Alles anlegen":**
1. Property wird erstellt (oder existierende ausgewählt)
2. Unit wird erstellt
3. Tenant wird erstellt
4. Dokument wird in Supabase Storage hochgeladen (Pfad: `{userId}/{timestamp}-{sanitizedName}`) und in der `documents`-Tabelle verknüpft (`property_id`, `unit_id`, `tenant_id`, `category="contract"`)
5. Redirect zur Property-Detail-Seite

**Transaktions-Strategie:** Supabase hat keine Client-seitigen Multi-Table-Transactions. Wir akzeptieren partielle Erstellung mit klarem Error-Messaging: Wenn z.B. Tenant-Insert fehlschlägt nachdem Property + Unit erstellt wurden, zeigt die App: "Immobilie und Wohnung wurden angelegt, aber der Mieter konnte nicht erstellt werden. Bitte manuell hinzufügen." Kein stilles Verschlucken. Für Phase 2+ kann ein Supabase RPC (PostgreSQL-Funktion) echte Atomizität liefern.

**Existierende Immobilie:** `LeaseUploadDialog` erhält `properties: Property[]` als Prop (wie `AddExpenseDialog`). Oben im Formular ein Toggle:

```
(●) Neue Immobilie anlegen
( ) Bestehende Immobilie auswählen → [Dropdown mit Immobilien ▾]
```

Bei "Bestehende": Immobilie-Felder (Name, Adresse, Typ) werden ausgeblendet. Es werden nur Unit + Tenant + Dokument angelegt. Zusätzlich kann bei bestehender Immobilie auch eine bestehende Unit ausgewählt werden (Dropdown), dann nur Tenant + Dokument.

### Flow 2: Rechnung/Beleg hochladen → Expense anlegen

**Einstiegspunkt:** Finanzen-Seite → "Ausgabe erfassen"-Dialog

Aktuell:
```
[+ Neue Ausgabe] → Formular (Betrag, Datum, Kategorie, Immobilie, Beschreibung)
```

Neu:
```
[+ Neue Ausgabe]
  ├── [Manuell eingeben]        → bestehendes Formular (unverändert)
  └── [Rechnung hochladen]      → Upload → vorausgefülltes Formular
```

**Formular nach Upload:**

```
┌─────────────────────────────────────────┐
│  Rechnung hochgeladen ✓                 │
│  Handwerker_Rechnung_2026.pdf           │
│                                         │
│  Betrag:       [1.250,00___________] €  │  ← Regex-Vorschlag
│  Datum:        [15.02.2026_________]    │  ← Regex-Vorschlag
│  Beschreibung: [____________________]   │
│  Kategorie:    [Reparatur/Wartung  ▾]   │
│  Immobilie:    [Musterstraße 5     ▾]   │
│  Umlagefähig:  [✓]                      │
│                                         │
│  [Speichern]            [Abbrechen]     │
└─────────────────────────────────────────┘
```

### Flow 3: Dokument-Seite Upload (unverändert)

Die Dokumente-Seite bleibt wie sie ist — reiner Upload ohne Datenextraktion. Der Nutzer der "nur ein Dokument ablegen will" wird nicht mit Formularen belästigt.

Die Extraction-Flows leben **auf den jeweiligen Feature-Seiten** (Immobilien, Finanzen), nicht auf der Dokumente-Seite.

---

## Regex-Extraktion (Phase 1)

### Unterstützte Patterns

```typescript
// Deutsche Datumsformate
/(\d{1,2})\.(\d{1,2})\.(\d{4})/g
// "01.03.2024", "1.3.2024"

// Währungsbeträge
/(\d{1,3}(?:\.\d{3})*,\d{2})\s*(?:EUR|€)/g
// "750,00 EUR", "1.250,00 €", "750,00€"

// Auch ohne EUR/€ nach Schlüsselwort
/(?:Kaltmiete|Nettomiete|Grundmiete|Mietzins)[:\s]*(\d{1,3}(?:\.\d{3})*,\d{2})/gi

// Nebenkosten-Vorauszahlung
/(?:Nebenkosten|Betriebskosten|Vorauszahlung)[:\s]*(\d{1,3}(?:\.\d{3})*,\d{2})/gi

// Kaution
/(?:Kaution|Sicherheitsleistung)[:\s]*(\d{1,3}(?:\.\d{3})*,\d{2})/gi

// Fläche
/(\d{2,4}(?:,\d{1,2})?)\s*(?:m²|qm|Quadratmeter)/gi

// PLZ + Ort (für Adresse, inkl. mehrteilige Stadtnamen wie "Bad Soden")
/(\d{5})\s+([A-ZÄÖÜa-zäöüß-]+(?:\s+[A-ZÄÖÜa-zäöüß-]+){0,3})/g

// IBAN
/DE\d{2}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{2}/g
```

### Extraktions-Strategie

1. `pdfjs-dist` lädt PDF im Browser und extrahiert Text aller Seiten
2. Regex-Patterns laufen über den Gesamttext
3. Bei mehreren Treffern: heuristische Priorisierung
   - "Kaltmiete: 750,00" > ein loses "750,00" im Text
   - Erster Datumstreffer nach "Mietbeginn" > beliebiges Datum
4. Vorausgefüllte Felder bekommen einen visuellen Indikator (z.B. blauer Rahmen + kleines Icon)
5. Nutzer kann jedes Feld überschreiben

### Was NICHT extrahiert wird (Phase 1)

- Mieter-Name (zu viele Falsch-Treffer bei Regex)
- Kündigungsfrist (zu variabel formuliert)
- Mietvertragstyp (Staffel/Index/regulär)
- Beschreibungen / Freitext

Diese Felder bleiben leer und der Nutzer füllt sie manuell aus. In Phase 2 (AI) werden auch diese befüllt.

---

## Komponentenstruktur

### Neue Dateien

| Datei | Zweck |
|-------|-------|
| `src/lib/pdf-extract.ts` | PDF-Text-Extraktion + Regex-Patterns (pure functions, kein Framework) |
| `src/components/immobilien/LeaseUploadDialog.tsx` | Mietvertrag-Upload + erweitertes Formular |
| `src/components/finanzen/InvoiceUploadDialog.tsx` | Rechnung-Upload + vorausgefülltes Expense-Formular |

### Modifizierte Dateien

| Datei | Änderung |
|-------|----------|
| `src/app/immobilien/page.tsx` | Zweiten Button "Mietvertrag hochladen" neben "Neue Immobilie" |
| `src/app/finanzen/page.tsx` | Zweiten Button "Rechnung hochladen" neben "Neue Ausgabe" |
| `src/app/immobilien/actions.ts` | Neue Action `createFromLease()`: erstellt Property + Unit + Tenant + Document in einem Call |
| `src/app/finanzen/actions.ts` | Neue Action `createExpenseFromInvoice()`: erstellt Expense + Document in einem Call |
| `package.json` | `pdfjs-dist` als neue Dependency |

### `pdf-extract.ts` — Interface

```typescript
export interface ExtractedLeaseData {
  // Immobilie
  propertyName?: string;      // Phase 2
  street?: string;            // Phase 1: nicht extrahierbar, Phase 2: AI
  zipCode?: string;           // Phase 1: Regex
  city?: string;              // Phase 1: Regex
  // Unit
  unitName?: string;          // Phase 2
  areaSqm?: number;           // Phase 1: Regex
  coldRent?: number;          // Phase 1: Regex
  // Mieter
  tenantFirstName?: string;   // Phase 2
  tenantLastName?: string;    // Phase 2
  contractStart?: string;     // Phase 1: Regex (DD.MM.YYYY) — wird für move_in_date UND contract_start verwendet
  utilitiesAdvance?: number;  // Phase 1: Regex
  deposit?: number;           // Phase 1: Regex
  noticePeriod?: string;      // Phase 2
  leaseType?: string;         // Phase 2 (regular/staffel/index)
  // Meta
  extractedFields: Set<string>; // Welche Felder wurden extrahiert (für visuellen Indikator)
}

export interface ExtractedInvoiceData {
  amount?: number;            // Phase 1: Regex
  date?: string;              // Phase 1: Regex (DD.MM.YYYY)
  description?: string;       // Phase 2
  iban?: string;              // Phase 1: Regex
  extractedFields: Set<string>;
}

export async function extractTextFromPdf(file: File): Promise<string>;
export function extractLeaseData(text: string): ExtractedLeaseData;
export function extractInvoiceData(text: string): ExtractedInvoiceData;
```

**Feld-Mapping:** `contractStart` wird in Phase 1 für sowohl `move_in_date` als auch `contract_start` im Tenant verwendet (Annahme: identisch). In Phase 2 können separate Felder extrahiert werden.

Alle Funktionen sind pure (kein State, kein Side-Effect). Unit-testbar. In Phase 2 wird ein `extractLeaseDataWithAI(file: File): Promise<ExtractedLeaseData>` hinzugefügt das dasselbe Interface zurückgibt — die UI ändert sich null.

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

Gleiches `ExtractedLeaseData`-Interface. Die Formulare, Actions und UI bleiben identisch.

### Zusätzlich in Phase 2

- `ExtractedLeaseData` wird erweitert um: `tenantFirstName`, `tenantLastName`, `noticePeriod`, `leaseType`
- Confidence-Score pro Feld: `confidence: Record<string, number>`
- Felder mit `confidence < 0.85` werden orange statt blau markiert
- Ladebalken: "Dokument wird analysiert..." (3-8 Sekunden)
- Einmalige DSGVO-Einwilligung beim ersten Mal

---

## Fehlerbehandlung

| Situation | Verhalten |
|-----------|----------|
| **Passwortgeschütztes PDF** | `pdfjs-dist` wirft Error → "Diese PDF-Datei ist geschützt. Bitte entfernen Sie den Passwortschutz und versuchen es erneut." Formular öffnet sich trotzdem (leer). |
| **Gescanntes PDF (nur Bilder, kein Text)** | `extractTextFromPdf` gibt leeren String zurück → "Keine Textdaten gefunden. Bitte Felder manuell ausfüllen." Formular öffnet sich leer. In Phase 2 übernimmt Claude Vision. |
| **Leeres / korruptes PDF** | Try/catch → "Die Datei konnte nicht gelesen werden. Bitte prüfen Sie die Datei." |
| **Datei zu groß (>10 MB)** | Client-seitige Prüfung vor Upload → "Datei zu groß (max. 10 MB)." |
| **Kein PDF (JPG/PNG hochgeladen)** | Upload-Input akzeptiert nur `accept="application/pdf"`. Phase 1 = nur PDF. Phase 2 (Claude Vision) kann auch Bilder. |
| **PDF sehr groß (>50 Seiten)** | Nur die ersten 20 Seiten extrahieren. Hinweis: "Nur die ersten 20 Seiten wurden analysiert." |
| **Regex findet nichts** | Formular öffnet sich komplett leer. Kein Fehler — der Nutzer füllt manuell aus. |

---

## Barrierefreiheit

- Alle Formularfelder: `min-h-[48px]`, `text-base`, `<Label>` mit `htmlFor`
- Vorausgefüllte Felder: visueller Indikator + `aria-description="Aus Dokument erkannt"`
- Upload-Button: `min-h-[48px]`, klarer Text, kein Fachjargon
- Fehlermeldungen: deutsch, verständlich, kein Tech-Sprech
- Formulare folgen dem PRD-Prinzip "max 3 Aktionen pro Screen" — optionale Felder sind eingeklappt

---

## Nicht im Scope (bewusst)

- Nebenkostenabrechnung-Extraktion (zu komplex für Phase 1, verschiedene Formate)
- Mieterhöhungsschreiben-Import (historische Daten manuell oder Phase 2)
- Kündigungsschreiben-Erkennung (seltener Use Case)
- Volltextsuche über Dokumentinhalte (Phase 2/3)
- OCR für Fotos/Scans (Phase 2 — Claude Vision liest nativ)
- Batch-Upload (mehrere Dokumente auf einmal)

---

## Design-Entscheidungen

| # | Entscheidung | Begründung |
|---|-------------|-----------|
| D1 | Extraction-Flows auf Feature-Seiten, nicht Dokumente-Seite | Der Nutzer denkt "Immobilie anlegen" nicht "Dokument hochladen" |
| D2 | "Manuell eingeben" bleibt immer verfügbar | Kein Nutzer wird gezwungen, ein Dokument hochzuladen |
| D3 | Optionale Felder eingeklappt | Max 3 Aktionen pro Screen (PRD) |
| D4 | Gleiches Interface für Phase 1 + 2 | Drop-in Replacement, kein UX-Bruch |
| D5 | Kein AI in Phase 1 | Null DSGVO-Risiko, null Kosten, null externe Abhängigkeit |
| D6 | `pdfjs-dist` statt `pdf-parse` | Läuft im Browser, kein Server-Roundtrip für Text-Extraktion |
| D7 | Vorausgefüllte Felder visuell markiert | Nutzer weiß was die App "geraten" hat vs. was er selbst eingetragen hat |
| D8 | Eine Server Action für alles (Property+Unit+Tenant+Doc) | Sequenziell mit klarem Error-Messaging bei Teilerfolg. Echte Atomizität via Supabase RPC in Phase 2. |
| D9 | Upload-Input in Phase 1 nur PDF | Fotos/Scans brauchen OCR → Phase 2 (Claude Vision) |
| D10 | `extractedFields: Set<string>` im Interface | Saubere Unterscheidung extrahiert vs. manuell für UI-Indikatoren und Phase 2 Confidence |
