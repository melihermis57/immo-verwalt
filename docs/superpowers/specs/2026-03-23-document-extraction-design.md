# Dokument-Upload mit Datenextraktion — Design Spec (v4 — AI-First)

## Ziel

Nutzer lädt ein Dokument hoch (PDF oder Foto) und die App befüllt sich selbst. Weniger Tippen, weniger Fehler. Das Dokument ist der Shortcut für eine Aktion die der Nutzer sowieso machen will.

## Architektur

**Ein Code-Pfad:** Gemini 3 Flash Vision AI liest jedes Dokument (PDF, JPG, PNG) nativ. Kein Regex, kein OCR, kein pdfjs-dist. AI versteht Kontext, Layout, Tabellen und sogar Handschrift.

**Designprinzip:** Upload → AI extrahiert → Formular vorausgefüllt → User bestätigt → Daten gespeichert.

## Tech Stack

- **Gemini 3 Flash** — Vision AI für Dokumenten-Extraktion
  - DocVQA: 93.1 (Top-Tier)
  - Liest PDF + JPG + PNG nativ (kein OCR-Preprocessing)
  - Structured Output (JSON Schema) garantiert
  - ~0,001€ pro Seite
  - API-Key wird serverseitig in `.env.local` gespeichert
- **`@google/generative-ai`** — Google AI SDK für Node.js (Server Actions)
- Existierende Dialog-Patterns (AddExpenseDialog, UploadDialog)
- Kein pdfjs-dist, kein tesseract.js, kein Regex

## DB-Migration (005_extraction_fields.sql)

```sql
ALTER TABLE units ADD COLUMN IF NOT EXISTS utilities_advance decimal;
ALTER TABLE units ADD COLUMN IF NOT EXISTS deposit decimal;

ALTER TABLE documents ADD COLUMN IF NOT EXISTS source text DEFAULT 'manual';
-- Values: 'manual', 'lease_extraction', 'invoice_extraction'

ALTER TABLE documents ADD COLUMN IF NOT EXISTS extraction_metadata jsonb;
-- Speichert: { model, confidence, extractedFields, duration_ms }
```

---

## User Flows

### Flow 1: Mietvertrag hochladen → Immobilie + Unit + Tenant anlegen

**Einstiegspunkt:** Immobilien-Seite

```
[+ Neue Immobilie]
  ├── [Manuell eingeben]          → bestehendes Formular (unverändert)
  └── [Mietvertrag hochladen]     → Upload → AI liest → Formular vorausgefüllt
       "Daten werden automatisch
        aus dem Dokument übernommen"
```

**Upload-Bereich:**
- Drag-and-Drop Zone + zwei Buttons auf Mobile:
  ```
  [Kamera-Icon]  Foto aufnehmen       ← capture="environment" (öffnet Kamera)
  [Ordner-Icon]  Datei auswählen      ← normaler File-Picker
  ```
- `accept="application/pdf,image/jpeg,image/png"`, max 10 MB
- Nach Upload: Ladebalken "Dokument wird analysiert..." (3-8 Sekunden)
- **Einfacher Qualitäts-Check** (Canvas-basiert, nur für Fotos):
  - Laplacian Variance < 50 → gelber Hinweis: "Foto ist etwas unscharf. Sie können es trotzdem verwenden."
  - Durchschnittliche Helligkeit < 40 → "Foto ist zu dunkel."
  - **Nie blockieren** — immer weiter lassen

**Formular (max-h-[90vh] overflow-y-auto, Escape-Key, Focus-Trap):**

```
┌──────────────────────────────────────────┐
│  Mietvertrag analysiert ✓                │
│  Mietvertrag_Mueller.pdf (2.4 MB)        │
│  12 Felder erkannt                       │
│                                          │
│  ── Immobilie ──                         │
│  [wenn properties.length > 0:]           │
│  (●) Neue Immobilie                      │
│  ( ) Bestehende → [Musterstr. 5    ▾]   │
│  [wenn properties.length === 0: kein     │
│   Toggle, direkt "Neue Immobilie"]       │
│                                          │
│  Bezeichnung:  [Musterstraße 5, Berlin]  │  ← AI
│  Straße:       [Musterstraße 5_________] │  ← AI
│  PLZ:          [10115______________]     │  ← AI
│  Ort:          [Berlin_____________]     │  ← AI
│  Typ:          [Mehrfamilienhaus  ▾]     │
│                                          │
│  ── Wohnung ──                           │
│  [Toggle Neue/Bestehende wenn möglich]   │
│                                          │
│  Bezeichnung:  [3. OG links_______]     │  ← AI
│  Fläche (m²):  [65_________________]    │  ← AI
│  Zimmer:       [3__________________]    │  ← AI
│  Stockwerk:    [3__________________]    │  ← AI
│  Kaltmiete:    [750,00_____________] €  │  ← AI
│    └ "Erkannt: 'Nettokaltmiete: 750€'"  │  ← Snippet
│                                          │
│  ── Mieter ──                            │
│  [Toggle Neue/Bestehende wenn möglich]   │
│                                          │
│  Vorname:      [Max________________]    │  ← AI
│  Nachname:     [Müller_____________]    │  ← AI
│  Mietbeginn:   [01.03.2024________]     │  ← AI
│    └ "(wird auch als Einzugsdatum        │
│       verwendet)"                        │
│  NK-Vorausz.:  [200,00_____________] €  │  ← AI
│                                          │
│  ── Optionale Felder ──  [aufklappen ▾]  │
│  Kaution:         [2.250,00________] €  │  ← AI
│  Vertragsende:    [_______________]     │
│  E-Mail:          [max@mueller.de__]    │  ← AI
│  Telefon:         [0170-1234567____]    │  ← AI
│  Kündigungsfrist: [3 Monate________]    │  ← AI
│  Angespannter     [✓] ℹ                │  ← Auto (PLZ-Liste)
│    Wohnungsmarkt                         │
│                                          │
│  ── Zusammenfassung ──                   │
│  "Es werden angelegt:                    │
│   • Immobilie: Musterstraße 5, Berlin    │
│   • Wohnung: 3. OG links, 65m², 750€    │
│   • Mieter: Max Müller ab 01.03.2024     │
│   • Dokument: Mietvertrag_Mueller.pdf"   │
│                                          │
│  [Alles anlegen]        [Abbrechen]      │
│                                          │
│  ℹ Felder mit blauem Rahmen wurden aus   │
│    dem Dokument erkannt. Bitte prüfen.   │
│  ⚠ Orange Felder sind unsicher —         │
│    bitte besonders sorgfältig prüfen.    │
└──────────────────────────────────────────┘
```

**Was passiert bei "Alles anlegen":**
1. Duplikat-Check: Existiert Property mit gleicher PLZ+Stadt+Straße? → Hinweis mit Option bestehende zu nutzen
2. Property erstellen (oder existierende)
3. Unit erstellen mit `status: "occupied"` (oder existierende)
4. Tenant erstellen (oder bestehenden verknüpfen)
5. Dokument in Supabase Storage (Pfad: `{userId}/contracts/{timestamp}-{sanitizedName}`)
6. Document-Record in DB mit `source="lease_extraction"`, `extraction_metadata` (Model, Confidence, Dauer)
7. Redirect zur Property-Detail-Seite

**Transaktions-Strategie:** Sequenziell. Bei Teilerfolg: Redirect + persistenter Toast mit Details was fehlt. Bei komplettem Fehlschlag: Fehlermeldung im Dialog. Bei Storage-Fehlschlag: Entities bleiben, Toast "Dokument konnte nicht hochgeladen werden."

**Nach Erfolg:** "Noch einen Mietvertrag hochladen?" mit vorausgewählter gleicher Immobilie.

### Flow 2: Rechnung/Beleg hochladen → Expense anlegen

**Einstiegspunkt:** Finanzen-Seite

```
[+ Neue Ausgabe]
  ├── [Manuell eingeben]          → bestehendes Formular (unverändert)
  └── [Rechnung hochladen]        → Upload → AI liest → Formular vorausgefüllt
       "Betrag und Datum werden
        automatisch erkannt"
```

**Formular:**

```
┌──────────────────────────────────────────┐
│  Rechnung analysiert ✓                   │
│  Handwerker_Rechnung_2026.pdf            │
│  6 Felder erkannt                        │
│                                          │
│  Titel:        [Rohrreinigung Küche____] │  ← AI
│  Betrag:       [1.250,00___________] €   │  ← AI
│    └ "Erkannt: 'Rechnungsbetrag: 1.250'" │
│  Datum:        [15.02.2026_________]     │  ← AI
│  Beschreibung: [Rohrreinigung + Dich...]  │  ← AI
│  Kategorie:    [Reparatur/Wartung  ▾]    │  ← AI (Keyword-basiert)
│  Immobilie:    [Musterstraße 5     ▾]    │
│  Umlagefähig:  [✓]                       │  ← AI
│                                          │
│  [Speichern]            [Abbrechen]      │
└──────────────────────────────────────────┘
```

**Storage-Pfad:** `{userId}/receipts/{timestamp}-{sanitizedName}`

**Document-Record:** Auch in `documents`-Tabelle (`category="invoice"`, `source="invoice_extraction"`).

### Flow 3: Dokument-Seite (Hinweis)

Dokumente-Seite bleibt unverändert. Bei Kategorie "Vertrag" → Hinweis auf Immobilien-Seite. Bei "Rechnung" → Hinweis auf Finanzen-Seite.

---

## AI-Extraktion

### Gemini 3 Flash Integration

**Server-seitig** in Next.js Server Actions. API Key bleibt auf dem Server.

```typescript
// src/lib/document-extract.ts

import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ model: "gemini-3-flash" });

export async function extractLeaseData(
  fileBuffer: Buffer,
  mimeType: string
): Promise<ExtractedLeaseData> {
  const result = await model.generateContent({
    contents: [{
      role: "user",
      parts: [
        {
          inlineData: {
            mimeType,
            data: fileBuffer.toString("base64"),
          },
        },
        {
          text: `Analysiere dieses deutsche Mietvertragsdokument und extrahiere alle verfügbaren Daten.
Antworte AUSSCHLIESSLICH als JSON im folgenden Schema.
Setze Felder auf null wenn die Information nicht im Dokument steht.
Füge für jedes gefundene Feld einen kurzen Textausschnitt als Beleg bei.

{
  "propertyName": string | null,
  "street": string | null,
  "zipCode": string | null,
  "city": string | null,
  "unitName": string | null,
  "areaSqm": number | null,
  "rooms": number | null,
  "floor": number | null,
  "coldRent": number | null,
  "warmRent": number | null,
  "utilitiesAdvance": number | null,
  "deposit": number | null,
  "tenantFirstName": string | null,
  "tenantLastName": string | null,
  "contractStart": "DD.MM.YYYY" | null,
  "contractEnd": "DD.MM.YYYY" | null,
  "email": string | null,
  "phone": string | null,
  "noticePeriod": string | null,
  "leaseType": "regular" | "staffel" | "index" | null,
  "snippets": { [field]: "Textausschnitt aus dem Dokument" },
  "confidence": { [field]: 0.0-1.0 }
}`
        }
      ],
    }],
    generationConfig: {
      responseMimeType: "application/json",
    },
  });

  const json = JSON.parse(result.response.text());
  return transformToExtractedData(json);
}
```

### Confidence-System

Gemini liefert pro Feld einen Confidence-Score (0.0-1.0):
- **≥ 0.85** → blauer Rahmen (sicher extrahiert)
- **0.5–0.84** → oranger Rahmen + "⚠ Unsicher — bitte prüfen"
- **< 0.5** → Feld wird NICHT vorausgefüllt (zu riskant)

### Handschrift

Gemini 3 Flash liest:
- Gedruckter Text: ~99% Genauigkeit
- Druckbuchstaben: ~90-95%
- Normale Handschrift: ~80-90%
- Kursiv/Senioren-Handschrift: ~60-75%

Handschriftliche Felder bekommen automatisch niedrigere Confidence → orange markiert → User prüft.

---

## Komponentenstruktur

### Neue Dateien

| Datei | Zweck |
|-------|-------|
| `src/lib/document-extract.ts` | Gemini API Integration + Typen (Server-only) |
| `src/lib/__tests__/document-extract.test.ts` | Tests mit Mock-Responses |
| `src/components/immobilien/LeaseUploadDialog.tsx` | Mietvertrag-Upload + vorausgefülltes Formular |
| `src/components/finanzen/InvoiceUploadDialog.tsx` | Rechnung-Upload + vorausgefülltes Expense-Formular |
| `src/components/shared/ExtractedField.tsx` | Shared Wrapper: blauer/oranger Rahmen + Snippet |
| `supabase/migrations/005_extraction_fields.sql` | Neue DB-Felder |

### Modifizierte Dateien

| Datei | Änderung |
|-------|----------|
| `src/app/immobilien/page.tsx` | Button "Mietvertrag hochladen" |
| `src/app/finanzen/page.tsx` | Button "Rechnung hochladen" |
| `src/app/immobilien/actions.ts` | `createFromLease()` + `extractLeaseAction()` |
| `src/app/finanzen/actions.ts` | `createExpenseFromInvoice()` + `extractInvoiceAction()` |
| `src/types/database.ts` | Neue Felder: `units.utilities_advance`, `units.deposit`, `documents.source`, `documents.extraction_metadata` |
| `src/components/dokumente/UploadDialog.tsx` | Hinweis bei Kategorie "Vertrag"/"Rechnung" |
| `package.json` | `@google/generative-ai` |
| `.env.local` | `GEMINI_API_KEY` |

### Interfaces

```typescript
export interface ExtractedLeaseData {
  // Immobilie
  propertyName?: string;
  street?: string;
  zipCode?: string;
  city?: string;
  tightHousingMarket?: boolean;   // Auto aus PLZ-Liste
  // Unit
  unitName?: string;
  areaSqm?: number;
  rooms?: number;
  floor?: number;
  coldRent?: number;
  warmRent?: number;
  utilitiesAdvance?: number;
  deposit?: number;
  // Mieter
  tenantFirstName?: string;
  tenantLastName?: string;
  contractStart?: string;         // DD.MM.YYYY
  contractEnd?: string;
  email?: string;
  phone?: string;
  noticePeriod?: string;
  leaseType?: string;             // regular/staffel/index
  // Meta
  extractedFields: string[];      // JSON-serialisierbar
  snippets: Record<string, string>;
  confidence: Record<string, number>;
}

export interface ExtractedInvoiceData {
  title?: string;
  amount?: number;
  date?: string;                  // DD.MM.YYYY
  description?: string;
  category?: string;
  isRecoverable?: boolean;
  iban?: string;
  extractedFields: string[];
  snippets: Record<string, string>;
  confidence: Record<string, number>;
}
```

### `ExtractedField` — Props

```typescript
interface ExtractedFieldProps {
  children: React.ReactNode;
  fieldName: string;
  snippet?: string;
  confidence?: number;
  extractedFields: string[];
}
```
- `confidence ≥ 0.85`: blauer Rahmen + Snippet
- `confidence 0.5-0.84`: oranger Rahmen + Snippet + "⚠ Unsicher"
- `confidence < 0.5 oder nicht in extractedFields`: kein Rahmen (manuell)
- User ändert Wert: Rahmen bleibt, Snippet bleibt

### Server Actions

**`extractLeaseAction(formData: FormData): Promise<ExtractedLeaseData>`**

```
1. Auth-Check
2. File aus FormData lesen (< 10MB)
3. Gemini API Call mit Dokument + Lease-Prompt
4. JSON parsen, Confidence filtern (< 0.5 → null)
5. Auto: tightHousingMarket aus PLZ-Liste
6. Auto: propertyName aus Street+City wenn beides vorhanden
7. Return ExtractedLeaseData
```

**`createFromLease(formData: FormData): Promise<{ propertyId: string; error?: string }>`**

File-Upload passiert **client-seitig** direkt zu Supabase Storage. Action erhält nur `file_path`.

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
  2. Property erstellen oder bestehende (verify ownership)
  3. Unit erstellen (status: "occupied") oder bestehende
  4. Tenant erstellen oder bestehenden verknüpfen
  5. Document-Record (source="lease_extraction", extraction_metadata)
  6. revalidatePath, return { propertyId }
  Bei Teilerfolg: return { propertyId, error: "Details..." }
```

**`extractInvoiceAction(formData: FormData): Promise<ExtractedInvoiceData>`**

Wie extractLeaseAction, aber mit Rechnung-spezifischem Prompt.

**`createExpenseFromInvoice(formData: FormData): Promise<void>`**

```
1. Auth-Check
2. INSERT expenses (receipt_path = file_path)
3. INSERT documents (source="invoice_extraction", extraction_metadata)
4. revalidatePath
```

### Kaskaden-Reset

- Property-Toggle wechselt → Unit + Mieter reset zu "Neu"
- Unit-Toggle wechselt → Mieter reset zu "Neu"

---

## Fehlerbehandlung

| Situation | Verhalten |
|-----------|----------|
| **Gemini API Error / Timeout** | "Dokument konnte nicht analysiert werden. Bitte Felder manuell ausfüllen." Formular öffnet leer. Dokument wird trotzdem gespeichert. |
| **Gemini liefert ungültiges JSON** | Fallback: Formular leer + gleicher Hinweis |
| **Foto zu unscharf** | Gelber Hinweis (nie blockieren): "Foto ist etwas unscharf." |
| **Foto zu dunkel** | Gelber Hinweis: "Foto ist zu dunkel." |
| **Datei zu groß (>10 MB)** | Client-seitig: "Datei zu groß (max. 10 MB)." |
| **Kein API Key konfiguriert** | Formular öffnet leer + Hinweis: "Automatische Erkennung nicht verfügbar." Manuell weiter. |
| **Partial Creation** | Redirect + persistenter Toast mit Details |
| **Duplikat-Adresse** | Check + Warnung mit Option bestehende zu nutzen |

**Wichtig:** Das Feature funktioniert IMMER — auch wenn die AI ausfällt. Der User kann jedes Feld manuell ausfüllen. AI ist ein Bonus, keine Voraussetzung.

---

## Barrierefreiheit

- Alle Felder: `min-h-[48px]`, `text-base`, `<Label>` mit `htmlFor`
- `<ExtractedField>`: blauer/oranger Rahmen + `aria-description="Aus Dokument erkannt: [snippet]"`
- Dialog: `max-h-[90vh] overflow-y-auto`, Escape-Key, Focus-Trap
- Section-Headers sticky beim Scrollen
- Mobile: "Foto aufnehmen" + "Datei auswählen" als separate große Buttons (56px+)
- Upload: Drag-and-Drop + klassischer Picker
- Button-Subtexte: "Daten werden automatisch erkannt"
- Fehlermeldungen: deutsch, inline, nicht-blockierend
- Optionale Felder eingeklappt
- Bestätigungs-Zusammenfassung vor "Alles anlegen"
- Qualitäts-Hinweise für Fotos (unscharf/dunkel) — nie blockierend

---

## Nicht im Scope (bewusst)

- Nebenkostenabrechnung-Extraktion (verschiedene Formate pro Hausverwaltung)
- Mieterhöhungsschreiben-Import
- Kündigungsschreiben-Erkennung
- Volltextsuche über Dokumentinhalte
- Batch-Upload (aber "Noch einen hochladen?" existiert)
- Nachtrag-Flow (Mietänderung für bestehende Unit)
- Re-Extraktion aus bereits hochgeladenen Dokumenten
- Word/DOCX-Support
- Offline-Extraktion (braucht Internet für Gemini API)

---

## Design-Entscheidungen

| # | Entscheidung | Begründung |
|---|-------------|-----------|
| D1 | **AI-First, kein Regex** | AI ist bei allem besser: Kontext, Handschrift, Layout, Tabellen. Regex-Wartung entfällt. |
| D2 | **Gemini 3 Flash** | Beste Preis/Leistung (DocVQA 93.1, ~0,001€/Seite). Bester bei Scans. |
| D3 | **PDF + JPG + PNG akzeptiert** | Senioren fotografieren Dokumente. AI liest beides nativ. |
| D4 | Extraction auf Feature-Seiten, nicht Dokumente-Seite | Nutzer denkt "Immobilie anlegen" nicht "Dokument hochladen" |
| D5 | "Manuell eingeben" bleibt immer verfügbar | Kein Nutzer wird gezwungen, AI zu nutzen |
| D6 | Optionale Felder eingeklappt | Max 3 Aktionen pro Screen (PRD) |
| D7 | Snippet + Confidence pro Feld | Nutzer sieht woher der Wert stammt + wie sicher die AI ist |
| D8 | Sequenzielle Erstellung mit Error-Messaging | Kein falsches Atomizitäts-Versprechen |
| D9 | `extractedFields: string[]` statt `Set<string>` | JSON-serialisierbar |
| D10 | Duplikat-Check vor Property-Erstellung | Verhindert Doppel-Immobilien |
| D11 | Bestehende Immobilie/Unit/Mieter auswählbar | Unterstützt Mehrfamilienhäuser |
| D12 | Bestätigungs-Zusammenfassung | Senior sieht was passiert bevor er klickt |
| D13 | Auto-Angespannter-Wohnungsmarkt aus PLZ | Hoher Impact für Mieterhöhungs-Schutzlogik |
| D14 | Storage: Contracts `{userId}/contracts/`, Receipts `{userId}/receipts/` | Konsistent mit existierenden Patterns |
| D15 | `source` + `extraction_metadata` auf documents | Provenance + Debugging |
| D16 | Qualitäts-Feedback für Fotos (Canvas-basiert) | Hilft Senioren bessere Fotos zu machen, blockiert nie |
| D17 | AI-Fallback = manuelles Formular | Feature funktioniert immer, auch ohne API |
| D18 | Mobile: separate Buttons "Foto aufnehmen" / "Datei auswählen" | `capture="environment"` öffnet Kamera nativ auf Mobile |

## Fallback-Strategie (kein API Key / API down)

Wenn `GEMINI_API_KEY` nicht konfiguriert oder API nicht erreichbar:
- Upload funktioniert trotzdem
- Formular öffnet sich leer
- Hinweis: "Automatische Erkennung ist nicht verfügbar. Bitte Felder manuell ausfüllen."
- Alle Felder manuell ausfüllbar
- **Zero degradation** — das Feature ist ein "Alles-in-einem-Schritt" Dialog, auch ohne AI wertvoll
