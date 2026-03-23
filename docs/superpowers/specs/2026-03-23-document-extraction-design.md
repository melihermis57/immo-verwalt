# Dokument-Upload mit Datenextraktion — Design Spec (v5.1 — AI-First, Final)

## Ziel

Nutzer lädt ein Dokument hoch (PDF oder Foto) und die App befüllt sich selbst. Weniger Tippen, weniger Fehler. Das Dokument ist der Shortcut für eine Aktion die der Nutzer sowieso machen will.

## Architektur

**Ein Code-Pfad:** Gemini 3 Flash Vision AI liest jedes Dokument (PDF, JPG, PNG) nativ. Kein Regex, kein OCR, kein pdfjs-dist. AI versteht Kontext, Layout, Tabellen und sogar Handschrift.

**Designprinzip:** Upload → AI extrahiert → Formular vorausgefüllt → User bestätigt → Daten gespeichert.

**Fallback:** Wenn AI nicht verfügbar (kein API Key, API down, Timeout) → Formular öffnet sich leer. Manuell weiter. Zero degradation.

## Tech Stack

- **Gemini 3 Flash** — Vision AI für Dokumenten-Extraktion
  - DocVQA: 93.1 (Top-Tier)
  - Liest PDF + JPG + PNG nativ (kein OCR-Preprocessing)
  - `responseSchema` für garantiert valides JSON auf Token-Ebene (kein JSON.parse-Risiko)
  - ~0,001€ pro Seite
  - Model-Name via `GEMINI_MODEL_NAME` Env-Var (Default: `gemini-3-flash`), nicht hardcoded
- **`@google/generative-ai`** — Google AI SDK für Node.js (Server Actions)
- Existierende Dialog-Patterns (AddExpenseDialog, UploadDialog)
- Kein pdfjs-dist, kein tesseract.js, kein Regex

## Konfiguration

```env
# .env.local
GEMINI_API_KEY=...
GEMINI_MODEL_NAME=gemini-3-flash    # Optional, default fallback
```

`.env.local.example` aktualisieren mit beiden Variablen.

## next.config.ts Änderungen

```typescript
// Kamera erlauben für Mobile-Foto-Upload (war: camera=())
{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }
```

## DB-Migration (005_extraction_fields.sql)

```sql
ALTER TABLE units ADD COLUMN IF NOT EXISTS utilities_advance decimal;
ALTER TABLE units ADD COLUMN IF NOT EXISTS deposit decimal;

ALTER TABLE documents ADD COLUMN IF NOT EXISTS source text DEFAULT 'manual';
-- Values: 'manual', 'lease_extraction', 'invoice_extraction'

ALTER TABLE documents ADD COLUMN IF NOT EXISTS extraction_metadata jsonb;
-- Speichert: { model, file_hash, extractedFields, duration_ms }
-- ACHTUNG: Keine IBANs oder sensible Bankdaten in extraction_metadata speichern!
```

## database.ts Typ-Ergänzungen

```typescript
// units.Row / Insert / Update:
utilities_advance: number | null;
deposit: number | null;

// documents.Row:
source: string;                           // 'manual' | 'lease_extraction' | 'invoice_extraction'
extraction_metadata: Record<string, unknown> | null;

// documents.Insert:
source?: string;
extraction_metadata?: Record<string, unknown> | null;
```

---

## User Flows

### Flow 0: Auto-Dokumenttyp-Erkennung (NEU)

Statt zwei separate Buttons ("Mietvertrag hochladen" / "Rechnung hochladen") gibt es **einen** Upload-Button pro Feature-Seite. Die AI erkennt den Dokumenttyp automatisch.

**Immobilien-Seite:**
```
[+ Neue Immobilie]
  ├── [Manuell eingeben]          → bestehendes Formular
  └── [Dokument hochladen]        → Upload → AI erkennt Typ → passendes Formular
       "Daten werden automatisch
        aus dem Dokument übernommen"
```

**Finanzen-Seite:**
```
[+ Neue Ausgabe]
  ├── [Manuell eingeben]          → bestehendes Formular
  └── [Dokument hochladen]        → Upload → AI erkennt Typ → passendes Formular
```

**Ablauf:**
1. User lädt Dokument hoch (PDF/Foto)
2. Client uploaded File zu Supabase Storage → erhält `file_path`
3. Client ruft `classifyAndExtractAction(file_path, mimeType)` auf
4. Server Action liest File aus Storage, sendet an Gemini
5. Gemini klassifiziert (Mietvertrag/Rechnung/Sonstiges) UND extrahiert in einem Call
6. Bei "Mietvertrag" → Lease-Formular mit vorausgefüllten Feldern
7. Bei "Rechnung" → Expense-Formular mit vorausgefüllten Feldern
8. Bei "Sonstiges" → Hinweis "Dokumenttyp nicht erkannt. Möchten Sie es als Mietvertrag oder Rechnung behandeln?" + manuelle Auswahl

### Flow 1: Mietvertrag → Immobilie + Unit + Tenant anlegen

**Upload-Bereich:**
- Drag-and-Drop Zone + auf Mobile: zwei große Buttons:
  ```
  [Kamera-Icon]  Foto aufnehmen       ← capture="environment"
  [Ordner-Icon]  Datei auswählen      ← normaler File-Picker
  ```
- `accept="application/pdf,image/jpeg,image/png"`, max 10 MB
- **Qualitäts-Check** (Canvas-basiert, nur für Fotos):
  - Laplacian Variance < 50 → "Foto ist etwas unscharf."
  - Durchschnittliche Helligkeit < 40 → "Foto ist zu dunkel."
  - Nie blockieren — immer weiter
- Ladebalken: "Dokument wird analysiert..." (3-8s, max 15s Timeout)
- **Abbrechen-Button** während der Analyse → ignoriert Response, resettet Dialog

**Formular (max-h-[90vh] overflow-y-auto, Escape-Key, Focus-Trap):**

```
┌──────────────────────────────────────────────────────────────────┐
│  [Dokument-Preview]              │  Mietvertrag analysiert ✓     │
│  ┌────────────────────┐          │  Mietvertrag_Mueller.pdf      │
│  │                    │          │  12 Felder erkannt             │
│  │   [PDF/Bild        │          │                                │
│  │    Vorschau]       │          │  ── Immobilie ──               │
│  │                    │          │  [Toggle Neue/Bestehende]      │
│  │                    │          │                                │
│  └────────────────────┘          │  Bezeichnung: [Musterstr 5...]│
│  [Dokument ausblenden]           │  Straße:      [Musterstr 5___]│
│                                  │  PLZ:         [10115_________]│
│  Desktop: Side-by-side           │  Ort:         [Berlin________]│
│  Mobile: Collapsible oben        │  Typ:         [Mehrfam...  ▾]│
│                                  │                                │
│                                  │  ── Wohnung ──                │
│                                  │  ...                           │
│                                  │  Kaltmiete:   [750,00_____] € │
│                                  │   └ "Erkannt: 'Nettokalt..."  │
│                                  │  ⚠ NK-Vorausz: [200,00__] €   │
│                                  │   └ "Unsicher — bitte prüfen" │
│                                  │                                │
│                                  │  ── Zusammenfassung ──        │
│                                  │  [Alles anlegen]  [Abbrechen] │
└──────────────────────────────────────────────────────────────────┘
```

Mobile: Dokument-Preview als einklappbarer Bereich oben, Formular darunter.

**Toggles (Neue/Bestehende):**
- `properties.length === 0` → kein Toggle, direkt "Neue Immobilie"
- Bei Bestehender Immobilie + extrahierte Adresse matched bestehende → auto-select
- Kaskaden-Reset: Property-Toggle ändert → Unit+Mieter reset zu "Neu"

**Optionale Felder (eingeklappt):**
Kaution, Vertragsende, E-Mail, Telefon, Kündigungsfrist, Angespannter Wohnungsmarkt (auto aus PLZ)

**Zusammenfassung vor "Alles anlegen":**
"Es werden angelegt: Immobilie X, Wohnung Y (65m², 750€), Mieter Z ab 01.03.2024, Dokument: file.pdf"

**Was passiert bei "Alles anlegen":**
1. Duplikat-Check (PLZ+Stadt+Straße)
2. Property erstellen/verwenden
3. Unit erstellen (status: "occupied")/verwenden
4. Tenant erstellen/verknüpfen
5. Document-Record (source, extraction_metadata OHNE IBAN/sensible Daten)
6. **Auto-Kalender-Event:** Wenn contractEnd extrahiert → Event `contract_expiry` mit `reminder_days: 90`
7. Redirect + Erfolgs-Toast

**Transaktions-Strategie:** Sequenziell. Teilerfolg: Redirect + persistenter Toast was fehlt.
**Nach Erfolg:** "Noch ein Dokument hochladen?" mit vorausgewählter Immobilie.

### Flow 2: Rechnung → Expense anlegen

Gleiches Upload-Pattern. Formular:

```
┌──────────────────────────────────────────┐
│  Rechnung analysiert ✓                   │
│  Handwerker_Rechnung_2026.pdf            │
│  6 Felder erkannt                        │
│                                          │
│  Titel:        [Rohrreinigung Küche____] │  ← AI
│  Betrag:       [1.250,00___________] €   │  ← AI + Snippet
│  Datum:        [15.02.2026_________]     │  ← AI
│  Beschreibung: [Rohrreinigung + ...]     │  ← AI
│  Kategorie:    [Reparatur/Wartung  ▾]    │  ← AI (Enum-Match)
│  Immobilie:    [Musterstraße 5     ▾]    │
│  Umlagefähig:  [✓]                       │  ← AI
│                                          │
│  [Speichern]            [Abbrechen]      │
└──────────────────────────────────────────┘
```

Storage: `{userId}/receipts/{timestamp}-{sanitizedName}`. Document-Record auch in `documents`-Tabelle.

### Flow 3: Dokument-Seite (Hinweis)

Unverändert. Bei Kategorie "Vertrag" → Tipp auf Immobilien-Seite. Bei "Rechnung" → Tipp auf Finanzen-Seite.

---

## AI-Extraktion

### File-Upload-Strategie (C1 Fix)

**Problem:** Next.js Server Actions haben 1MB Body-Limit. PDFs/Fotos sind 2-10MB.

**Lösung:** Zwei-Schritt-Prozess:
1. **Client** uploaded File direkt zu Supabase Storage (wie `ReceiptUpload.tsx`)
2. **Client** ruft `classifyAndExtractAction(filePath, mimeType)` Server Action auf
3. **Server Action** liest File aus Supabase Storage zurück
4. **Server Action** sendet an Gemini, returnt ExtractedData

Kein File geht durch die Server Action FormData. Nur der `filePath` String.

### Gemini Integration

```typescript
// src/lib/document-extract.ts

import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const modelName = process.env.GEMINI_MODEL_NAME || "gemini-3-flash";

// Unified Response Schema — enthält ALLE Felder für Lease + Invoice (C1 Fix)
// Gemini füllt nur relevante Felder, Rest bleibt null
const documentSchema = {
  type: SchemaType.OBJECT,
  properties: {
    // Klassifizierung
    documentType: { type: SchemaType.STRING, enum: ["mietvertrag", "rechnung", "sonstiges"] },
    // Lease-Felder (null bei Rechnungen)
    propertyName: { type: SchemaType.STRING, nullable: true },
    street: { type: SchemaType.STRING, nullable: true },
    zipCode: { type: SchemaType.STRING, nullable: true },
    city: { type: SchemaType.STRING, nullable: true },
    unitName: { type: SchemaType.STRING, nullable: true },
    areaSqm: { type: SchemaType.NUMBER, nullable: true },
    rooms: { type: SchemaType.NUMBER, nullable: true },
    floor: { type: SchemaType.NUMBER, nullable: true },
    coldRent: { type: SchemaType.NUMBER, nullable: true },
    warmRent: { type: SchemaType.NUMBER, nullable: true },
    utilitiesAdvance: { type: SchemaType.NUMBER, nullable: true },
    deposit: { type: SchemaType.NUMBER, nullable: true },
    tenantFirstName: { type: SchemaType.STRING, nullable: true },
    tenantLastName: { type: SchemaType.STRING, nullable: true },
    contractStart: { type: SchemaType.STRING, nullable: true },
    contractEnd: { type: SchemaType.STRING, nullable: true },
    email: { type: SchemaType.STRING, nullable: true },
    phone: { type: SchemaType.STRING, nullable: true },
    noticePeriod: { type: SchemaType.STRING, nullable: true },
    // Invoice-Felder (null bei Mietverträgen)
    invoiceTitle: { type: SchemaType.STRING, nullable: true },
    invoiceAmount: { type: SchemaType.NUMBER, nullable: true },
    invoiceDate: { type: SchemaType.STRING, nullable: true },
    invoiceDescription: { type: SchemaType.STRING, nullable: true },
    invoiceCategory: { type: SchemaType.STRING, nullable: true,
      enum: ["repair","insurance","tax","management","maintenance","utilities","energy","financing","other"] },
    invoiceIsRecoverable: { type: SchemaType.BOOLEAN, nullable: true },
    // Meta (I4 Fix: Gemini gibt diese als flache Objekte zurück,
    // die TypeScript-Seite baut sie in Record<string,string|number> um)
    snippets: { type: SchemaType.OBJECT, properties: {}, additionalProperties: true },
    confidence: { type: SchemaType.OBJECT, properties: {}, additionalProperties: true },
  },
  required: ["documentType"],
};

export async function classifyAndExtract(
  fileBuffer: Buffer,
  mimeType: string,
  ownerName: string
): Promise<ExtractedLeaseData | ExtractedInvoiceData> {
  const model = genAI.getGenerativeModel({ model: modelName });

  // MIME-Type Validierung (S1 Fix — server-seitig, nicht nur client)
  const allowedMimes = ["application/pdf", "image/jpeg", "image/png"];
  if (!allowedMimes.includes(mimeType)) {
    throw new Error("Ungültiger Dateityp. Nur PDF, JPG und PNG erlaubt.");
  }

  // 15s Timeout via Promise.race (C2 Fix — SDK unterstützt kein AbortController)
  const geminiCall = model.generateContent({
    contents: [{
      role: "user",
      parts: [
        { inlineData: { mimeType, data: fileBuffer.toString("base64") } },
        { text: buildPrompt(ownerName) },
      ],
    }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: documentSchema,  // Unified Schema (Lease + Invoice)
    },
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Timeout: Analyse hat zu lange gedauert")), 15000)
  );

  const result = await Promise.race([geminiCall, timeoutPromise]);
  const json = JSON.parse(result.response.text());
  return transformToExtractedData(json);
}
```

### Prompt (V2 + V4 Fixes — One-Shot Beispiel + Owner-Name)

```typescript
function buildPrompt(ownerName: string): string {
  return `Du bist ein Spezialist für die Analyse deutscher Immobiliendokumente.

KONTEXT: Der Vermieter (Eigentümer) heißt: ${ownerName}.
Extrahiere die MIETER-Daten (die andere Vertragspartei), NICHT die Vermieter-Daten.

SCHRITT 1: Klassifiziere das Dokument:
- "mietvertrag" (Mietvertrag, Pachtvertrag, Nachtrag)
- "rechnung" (Rechnung, Beleg, Quittung, Mahnung)
- "sonstiges" (alles andere)

SCHRITT 2: Extrahiere alle verfügbaren Daten.
Setze Felder auf null wenn die Information nicht im Dokument steht.
Füge für jedes gefundene Feld einen kurzen Textausschnitt als Beleg bei.
Gib pro Feld einen Confidence-Score (0.0-1.0) an.

WICHTIG für Mietverträge:
- "Kaltmiete"/"Nettokaltmiete"/"Grundmiete" = coldRent (OHNE Nebenkosten)
- "Warmmiete"/"Bruttomiete"/"Gesamtmiete" = warmRent (MIT Nebenkosten)
- Verwechsle NICHT Kaltmiete und Warmmiete!
- Alle Beträge als Zahl OHNE Tausenderpunkt: 1.250,00 EUR → 1250.00
- Datumsformat: DD.MM.YYYY

BEISPIEL:
Dokumenttext: "...Nettokaltmiete beträgt 750,00 EUR... Vorauszahlung auf Betriebskosten: 200,00 EUR... Kaution in Höhe von 2.250,00 EUR..."
Ergebnis: { "coldRent": 750.00, "utilitiesAdvance": 200.00, "deposit": 2250.00, "warmRent": 950.00 }

WICHTIG für Rechnungen:
- Kategorie MUSS einer dieser Werte sein:
  "repair" (Reparatur, Handwerker, Sanitär, Elektriker)
  "insurance" (Gebäudeversicherung, Haftpflicht)
  "tax" (Grundsteuer, Steuerbescheid)
  "management" (Hausverwaltung, Verwaltergebühr)
  "maintenance" (Wartung, Schornsteinfeger, TÜV)
  "utilities" (Wasser, Abwasser, Müll)
  "energy" (Strom, Gas, Heizöl, Fernwärme)
  "financing" (Kredit, Zinsen, Tilgung)
  "other" (alles andere)
- isRecoverable: true wenn auf Mieter umlagefähig (Betriebskosten nach BetrKV)`;
}
```

### `transformToExtractedData` (I4 Fix — Deutsche Zahlenformate)

```typescript
function transformToExtractedData(json: Record<string, unknown>): ExtractedLeaseData {
  const extractedFields: string[] = [];
  const snippets: Record<string, string> = json.snippets as Record<string, string> || {};
  const confidence: Record<string, number> = json.confidence as Record<string, number> || {};

  // Felder mit confidence < 0.5 → null setzen UND aus extractedFields entfernen
  for (const [key, value] of Object.entries(json)) {
    if (value !== null && key !== "snippets" && key !== "confidence" && key !== "documentType") {
      if ((confidence[key] ?? 1.0) >= 0.5) {
        extractedFields.push(key);
      } else {
        json[key] = null; // zu unsicher → nicht vorausfüllen
      }
    }
  }

  // Sanity Checks — nullen UND aus extractedFields entfernen (I2 Fix)
  function sanityNull(field: string, min: number, max: number) {
    if (json[field] != null && ((json[field] as number) < min || (json[field] as number) > max)) {
      json[field] = null;
      const idx = extractedFields.indexOf(field);
      if (idx >= 0) extractedFields.splice(idx, 1);
    }
  }
  sanityNull("coldRent", 50, 10000);
  sanityNull("warmRent", 50, 15000);
  sanityNull("utilitiesAdvance", 10, 5000);
  sanityNull("areaSqm", 5, 500);
  sanityNull("rooms", 1, 20);
  sanityNull("deposit", 50, 50000);
  sanityNull("invoiceAmount", 1, 500000);

  // Auto: tightHousingMarket aus PLZ/Stadt
  const tightMarketCities = ["berlin", "münchen", "hamburg", "frankfurt", "stuttgart",
    "köln", "düsseldorf", "leipzig", "dresden", "hannover", "nürnberg", "freiburg"];
  const city = (json.city as string || "").toLowerCase();
  const tightHousingMarket = tightMarketCities.some(c => city.includes(c));

  // Auto: propertyName aus Street + City
  const propertyName = json.street && json.city
    ? `${json.street}, ${json.city}`
    : json.city || undefined;

  return {
    ...json,
    propertyName,
    tightHousingMarket,
    extractedFields,
    snippets,
    confidence,
  } as ExtractedLeaseData;
}
```

### Content-Hash Cache (V5)

```typescript
// Vor Gemini-Call: Duplikat-Check
const hash = crypto.createHash("sha256").update(fileBuffer).digest("hex");
const cached = await supabase
  .from("documents")
  .select("extraction_metadata")
  .eq("owner_id", userId)
  .contains("extraction_metadata", { file_hash: hash })
  .limit(1)
  .maybeSingle();

if (cached?.data?.extraction_metadata?.result) {
  return cached.data.extraction_metadata.result as ExtractedLeaseData;
}
// file_hash wird in extraction_metadata gespeichert nach erfolgreichem Extract
```

### Rate Limiting (C3 Fix)

Max **20 Extraktionen pro User pro Tag**. Enforced via Counter in extraction_metadata oder separater Check:

```typescript
const today = new Date().toISOString().split("T")[0];
const { count } = await supabase
  .from("documents")
  .select("id", { count: "exact", head: true })
  .eq("owner_id", userId)
  .gte("uploaded_at", today)
  .not("source", "eq", "manual");

if ((count ?? 0) >= 20) {
  throw new Error("Tageslimit für automatische Erkennung erreicht (max. 20 pro Tag).");
}
```

---

## Komponentenstruktur

### Neue Dateien

| Datei | Zweck |
|-------|-------|
| `src/lib/document-extract.ts` | Gemini API Integration, transformToExtractedData, buildPrompt |
| `src/lib/__tests__/document-extract.test.ts` | Tests mit Mock-Responses |
| `src/components/immobilien/LeaseUploadDialog.tsx` | Mietvertrag-Upload + Formular |
| `src/components/finanzen/InvoiceUploadDialog.tsx` | Rechnung-Upload + Formular |
| `src/components/shared/ExtractedField.tsx` | Shared Wrapper |
| `src/components/shared/DocumentPreview.tsx` | PDF/Bild-Preview (embed/img) |
| `supabase/migrations/005_extraction_fields.sql` | DB-Felder |

### Modifizierte Dateien

| Datei | Änderung |
|-------|----------|
| `src/app/immobilien/page.tsx` | Button "Dokument hochladen" |
| `src/app/finanzen/page.tsx` | Button "Dokument hochladen" |
| `src/app/immobilien/actions.ts` | `classifyAndExtractAction()`, `createFromLease()` |
| `src/app/finanzen/actions.ts` | `createExpenseFromInvoice()` |
| `src/types/database.ts` | 4 neue Felder (siehe oben) |
| `src/components/dokumente/UploadDialog.tsx` | Hinweis bei Kategorie "Vertrag"/"Rechnung" |
| `next.config.ts` | `camera=(self)` in Permissions-Policy |
| `.env.local.example` | `GEMINI_API_KEY`, `GEMINI_MODEL_NAME` |
| `package.json` | `@google/generative-ai` |

### Interfaces

```typescript
export interface ExtractedLeaseData {
  documentType: "mietvertrag";
  propertyName?: string;
  street?: string;
  zipCode?: string;
  city?: string;
  tightHousingMarket?: boolean;
  unitName?: string;
  areaSqm?: number;
  rooms?: number;
  floor?: number;
  coldRent?: number;
  warmRent?: number;
  utilitiesAdvance?: number;
  deposit?: number;
  tenantFirstName?: string;
  tenantLastName?: string;
  contractStart?: string;
  contractEnd?: string;
  email?: string;
  phone?: string;
  noticePeriod?: string;
  extractedFields: string[];
  snippets: Record<string, string>;
  confidence: Record<string, number>;
}

export interface ExtractedInvoiceData {
  documentType: "rechnung";
  title?: string;
  amount?: number;
  date?: string;
  description?: string;
  category?: string;    // ExpenseCategory enum value
  isRecoverable?: boolean;
  extractedFields: string[];
  snippets: Record<string, string>;
  confidence: Record<string, number>;
}
// IBAN wird NICHT in Interface/Datenbank gespeichert (I7 Fix)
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
- `confidence ≥ 0.85 + in extractedFields`: blauer Rahmen + Snippet
- `confidence 0.5-0.84 + in extractedFields`: oranger Rahmen + Snippet + "⚠ Unsicher"
- Nicht in `extractedFields`: kein Rahmen (manuell/nicht gefunden)

### `DocumentPreview` — Komponente

```typescript
interface DocumentPreviewProps {
  file: File;
  className?: string;
}
```
- PDF: `<embed src={objectURL} type="application/pdf" />`
- Bilder: `<img src={objectURL} />`
- Desktop: Side-by-side neben Formular
- Mobile: Einklappbar oben ("Dokument anzeigen/ausblenden")

### Server Actions

**`classifyAndExtractAction(filePath: string, mimeType: string): Promise<ExtractedLeaseData | ExtractedInvoiceData>`**

```
1. Auth-Check
2. Rate-Limit Check (max 20/Tag)
3. File aus Supabase Storage lesen → Buffer
4. Content-Hash prüfen → cached? Return cached
5. Owner-Name aus Profil laden
6. Gemini API Call mit responseSchema + 15s Timeout
7. transformToExtractedData (Sanity Checks, Auto-PLZ, Auto-PropertyName)
8. Return result
```

**`createFromLease(formData: FormData): Promise<{ propertyId: string; error?: string }>`**

```
Params: file_path, file_name, extraction_hash,
  property_mode, property_id?, property_name, street, zip_code, city, type,
  tight_housing_market, notes,
  unit_mode, unit_id?, unit_name, area_sqm, rooms, floor, current_rent,
  utilities_advance, deposit,
  tenant_mode, tenant_id?, first_name, last_name, contract_start,
  contract_end, email, phone
  // I1 Fix: move_in_date = contract_start (DB-Pflichtfeld für tenants.Insert)

Ablauf:
  1. Auth + Idempotenz-Check (extraction_hash)
  2. Duplikat-Check (PLZ+Stadt+Straße)
  3. Property erstellen/verwenden
  4. Unit erstellen (status: "occupied")/verwenden
  5. Tenant erstellen/verknüpfen (move_in_date = contract_start)
  6. Document-Record (source, extraction_metadata mit file_hash)
  7. Auto-Event: wenn contractEnd → events INSERT contract_expiry (reminder_days: 90)
  8. revalidatePath, return { propertyId }
```

**`createExpenseFromInvoice(formData: FormData): Promise<void>`**

```
Params: file_path, file_name, title, amount, expense_date, category,
  property_id, description, is_recoverable

Ablauf:
  1. Auth
  2. INSERT expenses (receipt_path = file_path)
  3. INSERT documents (source="invoice_extraction")
  4. revalidatePath
```

---

## Datenschutz

Dokumente werden zur Analyse an Google Gemini API gesendet. Der Upload-Dialog zeigt einen einmaligen Hinweis:

> "Ihre Dokumente werden zur automatischen Erkennung an einen KI-Service (Google) gesendet. Die Daten werden dort nicht dauerhaft gespeichert. [Mehr erfahren] [Verstanden]"

Bei "Verstanden" → Preference wird in localStorage gespeichert, Hinweis erscheint nicht mehr.

Für SaaS-Betrieb erforderlich (nicht im Scope dieser Implementierung):
- Google AI DPA (Data Processing Agreement)
- DPIA-Dokumentation
- Datenschutzerklärung aktualisieren

---

## Fehlerbehandlung

| Situation | Verhalten |
|-----------|----------|
| **Gemini Timeout (>15s)** | AbortController → "Analyse hat zu lange gedauert. Bitte Felder manuell ausfüllen." |
| **Gemini API Error / 5xx** | "Dokument konnte nicht analysiert werden. Bitte Felder manuell ausfüllen." |
| **Gemini Rate Limit (429)** | Einmal retry nach 2s. Bei erneutem 429: Fallback zu leerem Formular. |
| **Gemini Content Safety Filter** | "Das Dokument konnte nicht verarbeitet werden. Bitte Felder manuell ausfüllen." |
| **Kein API Key** | Formular öffnet leer + "Automatische Erkennung nicht verfügbar." |
| **Tageslimit erreicht (20/Tag)** | "Tageslimit erreicht. Bitte Felder manuell ausfüllen." |
| **Foto unscharf** | Gelber Hinweis (nie blockieren) |
| **Foto zu dunkel** | Gelber Hinweis (nie blockieren) |
| **Datei >10 MB** | Client-seitig: "Datei zu groß (max. 10 MB)." |
| **Duplikat (gleicher Hash)** | Cached Result verwenden + Hinweis "Dieses Dokument wurde bereits analysiert." |
| **Partial Creation** | Redirect + Toast mit Details |
| **Duplikat-Adresse** | Warnung + Option bestehende Immobilie zu nutzen |
| **Dokumenttyp "sonstiges"** | "Typ nicht erkannt. Möchten Sie es als Mietvertrag oder Rechnung behandeln?" |

---

## Barrierefreiheit

- Alle Felder: `min-h-[48px]`, `text-base`, `<Label>` mit `htmlFor`
- `<ExtractedField>`: blauer/oranger Rahmen + `aria-description`
- Dialog: `max-h-[90vh] overflow-y-auto`, Escape-Key, Focus-Trap
- Section-Headers sticky
- Mobile: "Foto aufnehmen" + "Datei auswählen" als separate Buttons (56px+)
- Drag-and-Drop + klassischer Picker
- Fehlermeldungen: deutsch, inline, nie blockierend
- Optionale Felder eingeklappt
- Zusammenfassung vor Bestätigung
- Abbrechen-Button während AI-Analyse
- Dokument-Preview neben Formular (Desktop: side-by-side, Mobile: einklappbar)

---

## Nicht im Scope

- Nebenkostenabrechnung-Extraktion
- Mieterhöhungsschreiben-Import
- Kündigungsschreiben-Erkennung
- Volltextsuche über Dokumentinhalte
- Batch-Upload (aber "Noch ein Dokument?" existiert)
- Nachtrag-Flow
- Re-Extraktion aus bereits hochgeladenen Dokumenten
- Word/DOCX-Support
- Offline-Extraktion
- Streaming/Progressive Feld-Befüllung (Phase 2 Optimierung)
- Learning from User Corrections

---

## Design-Entscheidungen

| # | Entscheidung | Begründung |
|---|-------------|-----------|
| D1 | AI-First, kein Regex | AI besser bei allem: Kontext, Handschrift, Tabellen. Ein Code-Pfad. |
| D2 | Gemini 3 Flash | Beste Preis/Leistung. Model-Name konfigurierbar via Env-Var. |
| D3 | PDF + JPG + PNG | Senioren fotografieren Dokumente. AI liest beides nativ. |
| D4 | `responseSchema` statt JSON-im-Prompt | Garantiert valides JSON auf Token-Ebene. Kein JSON.parse-Risiko. |
| D5 | One-Shot Beispiel im Prompt | Lehrt Kalt/Warmmiete-Unterscheidung — häufigster Fehler. |
| D6 | Owner-Name im Prompt | Verhindert Vermieter/Mieter-Verwechslung. |
| D7 | Auto-Dokumenttyp-Erkennung | Ein Button statt zwei. Weniger kognitive Last. |
| D8 | Client-seitig zu Storage → filePath an Server Action | Umgeht 1MB Body-Limit von Server Actions. |
| D9 | 15s Timeout + AbortController | Verhindert endloses Warten. |
| D10 | Sanity-Checks nach Extraction | LLM-Confidence ist unzuverlässig. Harte Grenzwerte fangen Ausreißer. |
| D11 | Content-Hash Cache | Verhindert doppelte API-Calls bei wiederholtem Upload. |
| D12 | Rate Limit 20/Tag | Kostenschutz gegen Missbrauch. |
| D13 | IBAN nicht persistieren | Sensible Bankdaten nur transient im Formular, nie in DB. |
| D14 | Auto-Kalender-Event aus contractEnd | Upload → alles angelegt inkl. Erinnerung. Magisches Gefühl. |
| D15 | Dokument-Preview neben Formular | Nutzer kann Werte visuell verifizieren ohne Dokument separat zu öffnen. |
| D16 | Datenschutz-Hinweis bei erstem Upload | DSGVO-Transparenz ohne jeden Upload zu nerven. |
| D17 | camera=(self) statt camera=() | Erlaubt Mobile-Kamera für Foto-Upload. |
| D18 | Fallback = manuelles Formular | Feature funktioniert immer, auch ohne API. |
| D19 | Idempotenz via extraction_hash | Verhindert Doppel-Erstellung bei Double-Click. |
| D20 | Closed-Enum Categories im Invoice-Prompt | Gemini mappt direkt auf ExpenseCategory — kein Post-Processing. |
