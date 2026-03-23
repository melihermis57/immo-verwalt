# Document Extraction Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users upload a document (PDF/photo) and the app auto-fills property, unit, tenant, or expense data using Gemini 3 Flash Vision AI.

**Architecture:** Client uploads file to Supabase Storage, server action reads it back and sends to Gemini API with a unified schema (lease + invoice fields). Gemini classifies the document type and extracts structured data in one call. The form pre-fills with extracted values (blue=confident, orange=uncertain). User confirms, then entities are created sequentially.

**Tech Stack:** Gemini 3 Flash (`@google/generative-ai`), Next.js 16 Server Actions, Supabase Storage + PostgreSQL, TypeScript, Tailwind CSS

**Spec:** `docs/superpowers/specs/2026-03-23-document-extraction-design.md` (v5.1)

---

## File Structure

| File | Responsibility |
|------|---------------|
| **Create:** `supabase/migrations/005_extraction_fields.sql` | DB migration: units.utilities_advance, units.deposit, documents.source, documents.extraction_metadata |
| **Create:** `src/lib/document-extract.ts` | Gemini API integration: classifyAndExtract(), buildPrompt(), transformToExtractedData(), types |
| **Create:** `src/lib/__tests__/document-extract.test.ts` | Unit tests for transformToExtractedData, sanity checks, field mapping |
| **Create:** `src/components/shared/ExtractedField.tsx` | Shared UI wrapper: blue/orange border + snippet + aria-description |
| **Create:** `src/components/shared/DocumentPreview.tsx` | PDF/image preview: embed/img with responsive layout |
| **Create:** `src/components/shared/FileUploadZone.tsx` | Shared drag-and-drop + camera/file buttons + quality check |
| **Create:** `src/components/immobilien/LeaseUploadDialog.tsx` | Lease upload dialog: upload → extract → form → create entities |
| **Create:** `src/components/finanzen/InvoiceUploadDialog.tsx` | Invoice upload dialog: upload → extract → form → create expense |
| **Modify:** `src/types/database.ts` | Add 4 new fields to units + documents types |
| **Modify:** `src/app/immobilien/actions.ts` | Add classifyAndExtractAction(), createFromLease() |
| **Modify:** `src/app/finanzen/actions.ts` | Add createExpenseFromInvoice() |
| **Modify:** `src/app/immobilien/page.tsx` | Add "Dokument hochladen" button |
| **Modify:** `src/app/finanzen/page.tsx` | Add "Dokument hochladen" button |
| **Modify:** `src/components/dokumente/UploadDialog.tsx` | Add hint when category is "Vertrag" or "Rechnung" |
| **Modify:** `next.config.ts` | Change camera=() to camera=(self) |
| **Modify:** `.env.local.example` | Add GEMINI_API_KEY, GEMINI_MODEL_NAME |
| **Modify:** `package.json` | Add @google/generative-ai |

---

## Chunk 1: Infrastructure (Tasks 1-3)

### Task 1: DB Migration + TypeScript Types

**Files:**
- Create: `supabase/migrations/005_extraction_fields.sql`
- Modify: `src/types/database.ts`

- [ ] **Step 1: Create migration file**

```sql
-- supabase/migrations/005_extraction_fields.sql

-- New fields for lease extraction
ALTER TABLE units ADD COLUMN IF NOT EXISTS utilities_advance decimal;
ALTER TABLE units ADD COLUMN IF NOT EXISTS deposit decimal;

-- Provenance tracking for documents
ALTER TABLE documents ADD COLUMN IF NOT EXISTS source text DEFAULT 'manual';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS extraction_metadata jsonb;
```

- [ ] **Step 2: Apply migration**

Run: `npx supabase db push`
Expected: Migration applied successfully

- [ ] **Step 3: Update database.ts — add units fields**

In `src/types/database.ts`, find the `units` Row/Insert/Update types and add:
```typescript
utilities_advance: number | null;
deposit: number | null;
```
Add to Row (required), Insert (optional with `?`), and Update (optional with `?`).

- [ ] **Step 4: Update database.ts — add documents fields**

In `src/types/database.ts`, find the `documents` Row/Insert/Update types and add:
```typescript
// Row:
source: string;
extraction_metadata: Record<string, unknown> | null;

// Insert:
source?: string;
extraction_metadata?: Record<string, unknown> | null;

// Update:
source?: string;
extraction_metadata?: Record<string, unknown> | null;
```

- [ ] **Step 5: Build to verify types compile**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/005_extraction_fields.sql src/types/database.ts
git commit -m "feat: add DB fields for document extraction (utilities_advance, deposit, source, extraction_metadata)"
```

---

### Task 2: Install dependencies + config changes

**Files:**
- Modify: `package.json`
- Modify: `next.config.ts`
- Modify: `.env.local.example`

- [ ] **Step 1: Install Google AI SDK**

Run: `npm install @google/generative-ai`

- [ ] **Step 2: Update .env.local.example**

Add to `.env.local.example`:
```
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL_NAME=gemini-2.0-flash
```

- [ ] **Step 3: Fix Permissions-Policy in next.config.ts**

Change `camera=()` to `camera=(self)` in the Permissions-Policy header:
```typescript
{
  key: "Permissions-Policy",
  value: "camera=(self), microphone=(), geolocation=()",
},
```

- [ ] **Step 4: Build to verify**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json next.config.ts .env.local.example
git commit -m "chore: add @google/generative-ai, allow camera, update env example"
```

---

### Task 3: Document extraction core module + tests

**Files:**
- Create: `src/lib/document-extract.ts`
- Create: `src/lib/__tests__/document-extract.test.ts`

- [ ] **Step 1: Write tests for transformToExtractedData**

```typescript
// src/lib/__tests__/document-extract.test.ts
import { describe, it, expect } from "vitest";
import { transformToExtractedData } from "../document-extract";

describe("transformToExtractedData", () => {
  it("extracts lease fields with high confidence", () => {
    const raw = {
      documentType: "mietvertrag",
      coldRent: 750,
      zipCode: "10115",
      city: "Berlin",
      snippets: { coldRent: "Kaltmiete: 750,00 EUR", zipCode: "10115", city: "Berlin" },
      confidence: { coldRent: 0.95, zipCode: 0.99, city: 0.99 },
    };
    const result = transformToExtractedData(raw);
    expect(result.coldRent).toBe(750);
    expect(result.extractedFields).toContain("coldRent");
    expect(result.extractedFields).toContain("zipCode");
    expect(result.tightHousingMarket).toBe(true); // Berlin
    expect(result.propertyName).toBe("Berlin"); // no street
  });

  it("nulls fields with confidence < 0.5", () => {
    const raw = {
      documentType: "mietvertrag",
      coldRent: 750,
      email: "test@test.de",
      snippets: {},
      confidence: { coldRent: 0.9, email: 0.3 },
    };
    const result = transformToExtractedData(raw);
    expect(result.coldRent).toBe(750);
    expect(result.email).toBeNull();
    expect(result.extractedFields).toContain("coldRent");
    expect(result.extractedFields).not.toContain("email");
  });

  it("sanity-checks rent out of range", () => {
    const raw = {
      documentType: "mietvertrag",
      coldRent: 50000, // unreasonable
      snippets: {},
      confidence: { coldRent: 0.95 },
    };
    const result = transformToExtractedData(raw);
    expect(result.coldRent).toBeNull();
    expect(result.extractedFields).not.toContain("coldRent");
  });

  it("sanity-checks area out of range", () => {
    const raw = {
      documentType: "mietvertrag",
      areaSqm: 1, // too small
      snippets: {},
      confidence: { areaSqm: 0.9 },
    };
    const result = transformToExtractedData(raw);
    expect(result.areaSqm).toBeNull();
  });

  it("auto-generates propertyName from street + city", () => {
    const raw = {
      documentType: "mietvertrag",
      street: "Musterstraße 5",
      city: "Berlin",
      snippets: {},
      confidence: { street: 0.9, city: 0.9 },
    };
    const result = transformToExtractedData(raw);
    expect(result.propertyName).toBe("Musterstraße 5, Berlin");
  });

  it("detects tight housing market from city", () => {
    const cases = [
      { city: "München", expected: true },
      { city: "hamburg", expected: true },
      { city: "Kleindorf", expected: false },
    ];
    for (const { city, expected } of cases) {
      const result = transformToExtractedData({
        documentType: "mietvertrag", city, snippets: {}, confidence: { city: 0.9 },
      });
      expect(result.tightHousingMarket).toBe(expected);
    }
  });

  it("handles invoice document type", () => {
    const raw = {
      documentType: "rechnung",
      invoiceTitle: "Rohrreinigung",
      invoiceAmount: 1250,
      invoiceDate: "15.02.2026",
      invoiceCategory: "repair",
      invoiceIsRecoverable: true,
      snippets: { invoiceAmount: "1.250,00 EUR" },
      confidence: { invoiceTitle: 0.9, invoiceAmount: 0.95, invoiceDate: 0.9, invoiceCategory: 0.8, invoiceIsRecoverable: 0.7 },
    };
    const result = transformToExtractedData(raw);
    expect(result.documentType).toBe("rechnung");
    expect(result.extractedFields).toContain("invoiceAmount");
  });

  it("handles empty/null response gracefully", () => {
    const raw = {
      documentType: "sonstiges",
      snippets: {},
      confidence: {},
    };
    const result = transformToExtractedData(raw);
    expect(result.documentType).toBe("sonstiges");
    expect(result.extractedFields).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/__tests__/document-extract.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Create document-extract.ts**

```typescript
// src/lib/document-extract.ts
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import crypto from "crypto";

// --- Types ---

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
  category?: string;
  isRecoverable?: boolean;
  extractedFields: string[];
  snippets: Record<string, string>;
  confidence: Record<string, number>;
}

export type ExtractedData = ExtractedLeaseData | ExtractedInvoiceData | { documentType: "sonstiges"; extractedFields: string[]; snippets: Record<string, string>; confidence: Record<string, number> };

// --- Schema ---

const documentSchema = {
  type: SchemaType.OBJECT,
  properties: {
    documentType: { type: SchemaType.STRING, enum: ["mietvertrag", "rechnung", "sonstiges"] },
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
    invoiceTitle: { type: SchemaType.STRING, nullable: true },
    invoiceAmount: { type: SchemaType.NUMBER, nullable: true },
    invoiceDate: { type: SchemaType.STRING, nullable: true },
    invoiceDescription: { type: SchemaType.STRING, nullable: true },
    invoiceCategory: { type: SchemaType.STRING, nullable: true },
    invoiceIsRecoverable: { type: SchemaType.BOOLEAN, nullable: true },
    snippets: { type: SchemaType.OBJECT, properties: {}, additionalProperties: true },
    confidence: { type: SchemaType.OBJECT, properties: {}, additionalProperties: true },
  },
  required: ["documentType"],
};

// --- Prompt ---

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
Füge für jedes gefundene Feld einen kurzen Textausschnitt als Beleg in "snippets" bei.
Gib pro Feld einen Confidence-Score (0.0-1.0) in "confidence" an.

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
- Nutze die invoiceXxx Felder (invoiceTitle, invoiceAmount, invoiceDate, invoiceDescription, invoiceCategory, invoiceIsRecoverable)
- invoiceCategory MUSS einer dieser Werte sein:
  "repair" (Reparatur, Handwerker, Sanitär, Elektriker)
  "insurance" (Gebäudeversicherung, Haftpflicht)
  "tax" (Grundsteuer, Steuerbescheid)
  "management" (Hausverwaltung, Verwaltergebühr)
  "maintenance" (Wartung, Schornsteinfeger, TÜV)
  "utilities" (Wasser, Abwasser, Müll)
  "energy" (Strom, Gas, Heizöl, Fernwärme)
  "financing" (Kredit, Zinsen, Tilgung)
  "other" (alles andere)
- invoiceIsRecoverable: true wenn auf Mieter umlagefähig (Betriebskosten nach BetrKV)`;
}

// --- Transform ---

const TIGHT_MARKET_CITIES = [
  "berlin", "münchen", "hamburg", "frankfurt", "stuttgart",
  "köln", "düsseldorf", "leipzig", "dresden", "hannover",
  "nürnberg", "freiburg",
];

export function transformToExtractedData(json: Record<string, unknown>): ExtractedData {
  const extractedFields: string[] = [];
  const snippets = (json.snippets as Record<string, string>) || {};
  const confidence = (json.confidence as Record<string, number>) || {};
  const metaKeys = new Set(["snippets", "confidence", "documentType"]);

  // Build extractedFields from non-null values with sufficient confidence
  for (const [key, value] of Object.entries(json)) {
    if (value != null && !metaKeys.has(key)) {
      if ((confidence[key] ?? 1.0) >= 0.5) {
        extractedFields.push(key);
      } else {
        json[key] = null;
      }
    }
  }

  // Sanity checks — null out AND remove from extractedFields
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

  // Auto: tightHousingMarket
  const city = ((json.city as string) || "").toLowerCase();
  const tightHousingMarket = TIGHT_MARKET_CITIES.some((c) => city.includes(c));

  // Auto: propertyName
  const propertyName =
    json.street && json.city
      ? `${json.street}, ${json.city}`
      : (json.city as string) || undefined;

  return {
    ...json,
    documentType: (json.documentType as string) || "sonstiges",
    propertyName,
    tightHousingMarket,
    extractedFields,
    snippets,
    confidence,
  } as ExtractedData;
}

// --- Gemini API ---

const ALLOWED_MIMES = ["application/pdf", "image/jpeg", "image/png"];

export async function classifyAndExtract(
  fileBuffer: Buffer,
  mimeType: string,
  ownerName: string
): Promise<ExtractedData> {
  if (!ALLOWED_MIMES.includes(mimeType)) {
    throw new Error("Ungültiger Dateityp. Nur PDF, JPG und PNG erlaubt.");
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("NO_API_KEY");
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const modelName = process.env.GEMINI_MODEL_NAME || "gemini-2.0-flash";
  const model = genAI.getGenerativeModel({ model: modelName });

  const geminiCall = model.generateContent({
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType, data: fileBuffer.toString("base64") } },
          { text: buildPrompt(ownerName) },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: documentSchema,
    },
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("TIMEOUT")), 15000)
  );

  const result = await Promise.race([geminiCall, timeoutPromise]);
  const text = result.response.text();
  const json = JSON.parse(text);
  return transformToExtractedData(json);
}

// --- Utilities ---

export function computeFileHash(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/__tests__/document-extract.test.ts`
Expected: ALL PASS

- [ ] **Step 5: Build to verify**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
git add src/lib/document-extract.ts src/lib/__tests__/document-extract.test.ts
git commit -m "feat: add Gemini document extraction module with tests"
```

---

## Chunk 2: Shared UI Components (Tasks 4-6)

### Task 4: ExtractedField component

**Files:**
- Create: `src/components/shared/ExtractedField.tsx`

- [ ] **Step 1: Create ExtractedField**

```typescript
// src/components/shared/ExtractedField.tsx
"use client";

interface ExtractedFieldProps {
  children: React.ReactNode;
  fieldName: string;
  snippet?: string;
  confidence?: number;
  extractedFields: string[];
}

export function ExtractedField({
  children,
  fieldName,
  snippet,
  confidence,
  extractedFields,
}: ExtractedFieldProps) {
  const isExtracted = extractedFields.includes(fieldName);
  if (!isExtracted) return <>{children}</>;

  const isUncertain = confidence != null && confidence < 0.85;
  const borderColor = isUncertain ? "border-warning" : "border-primary";
  const label = isUncertain ? "Unsicher erkannt" : "Aus Dokument erkannt";

  return (
    <div
      className={`rounded-lg border-2 ${borderColor} p-1`}
      aria-description={`${label}: ${snippet || ""}`}
    >
      {children}
      {snippet && (
        <p className={`mt-1 text-sm ${isUncertain ? "text-warning" : "text-muted-foreground"}`}>
          {isUncertain && "⚠ "}Erkannt: &ldquo;{snippet}&rdquo;
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Build to verify**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/ExtractedField.tsx
git commit -m "feat: add ExtractedField component with confidence indicators"
```

---

### Task 5: DocumentPreview component

**Files:**
- Create: `src/components/shared/DocumentPreview.tsx`

- [ ] **Step 1: Create DocumentPreview**

```typescript
// src/components/shared/DocumentPreview.tsx
"use client";

import { useState, useMemo } from "react";
import { Eye, EyeOff } from "lucide-react";

interface DocumentPreviewProps {
  file: File;
  className?: string;
}

export function DocumentPreview({ file, className = "" }: DocumentPreviewProps) {
  const [visible, setVisible] = useState(true);
  const objectUrl = useMemo(() => URL.createObjectURL(file), [file]);

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        className="mb-2 flex min-h-[48px] items-center gap-2 text-base font-medium text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        {visible ? "Dokument ausblenden" : "Dokument anzeigen"}
      </button>
      {visible && (
        <div className="overflow-hidden rounded-xl border">
          {file.type === "application/pdf" ? (
            <embed
              src={objectUrl}
              type="application/pdf"
              className="h-[400px] w-full"
              title="Dokument-Vorschau"
            />
          ) : (
            <img
              src={objectUrl}
              alt="Dokument-Vorschau"
              className="max-h-[400px] w-full object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Build to verify**

Run: `npx next build`

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/DocumentPreview.tsx
git commit -m "feat: add DocumentPreview component for PDF/image display"
```

---

### Task 6: FileUploadZone component

**Files:**
- Create: `src/components/shared/FileUploadZone.tsx`

- [ ] **Step 1: Create FileUploadZone**

```typescript
// src/components/shared/FileUploadZone.tsx
"use client";

import { useState, useRef, type DragEvent } from "react";
import { Upload, Camera, FolderOpen, FileUp, AlertTriangle } from "lucide-react";

interface FileUploadZoneProps {
  onFileSelected: (file: File) => void;
  accept?: string;
  maxSizeMB?: number;
}

function checkImageQuality(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    if (!file.type.startsWith("image/")) { resolve(null); return; }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(null); return; }
      const w = Math.min(img.width, 200);
      const h = Math.min(img.height, 200);
      canvas.width = w; canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;

      // Brightness check
      let totalBrightness = 0;
      for (let i = 0; i < data.length; i += 4) {
        totalBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
      }
      const avgBrightness = totalBrightness / (w * h);
      if (avgBrightness < 40) { resolve("Foto ist zu dunkel. Sie können es trotzdem verwenden."); return; }
      if (avgBrightness > 220) { resolve("Foto ist zu hell. Sie können es trotzdem verwenden."); return; }

      // Simple blur check via edge detection variance
      let variance = 0;
      const gray = new Float32Array(w * h);
      for (let i = 0; i < gray.length; i++) {
        gray[i] = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
      }
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const laplacian =
            -gray[(y - 1) * w + x] - gray[y * w + (x - 1)] +
            4 * gray[y * w + x] -
            gray[(y + 1) * w + x] - gray[y * w + (x + 1)];
          variance += laplacian * laplacian;
        }
      }
      variance /= ((w - 2) * (h - 2));
      if (variance < 50) { resolve("Foto ist etwas unscharf. Sie können es trotzdem verwenden."); return; }

      resolve(null);
    };
    img.src = URL.createObjectURL(file);
  });
}

export function FileUploadZone({
  onFileSelected,
  accept = "application/pdf,image/jpeg,image/png",
  maxSizeMB = 10,
}: FileUploadZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setError(null);
    setWarning(null);

    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`Datei zu groß (max. ${maxSizeMB} MB).`);
      return;
    }

    const qualityWarning = await checkImageQuality(file);
    if (qualityWarning) setWarning(qualityWarning);

    setSelectedFile(file);
    onFileSelected(file);
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  return (
    <div className="space-y-3">
      {/* Drag and drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragging(false); }}
        onDrop={handleDrop}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? "border-primary bg-primary/5" :
          selectedFile ? "border-success bg-success/5" :
          "border-border hover:border-primary/50"
        }`}
      >
        {selectedFile ? (
          <div>
            <FileUp className="mx-auto mb-2 h-8 w-8 text-success" />
            <p className="font-semibold text-success">{selectedFile.name}</p>
            <p className="text-base text-muted-foreground">
              {(selectedFile.size / 1024).toFixed(0)} KB
            </p>
          </div>
        ) : (
          <div>
            <Upload className="mx-auto mb-2 h-8 w-8 text-primary" />
            <p className="font-semibold text-primary">Dokument hierher ziehen</p>
            <p className="text-base text-muted-foreground">PDF, JPG oder PNG · max. {maxSizeMB} MB</p>
          </div>
        )}
      </div>

      {/* Camera + File buttons (mobile-friendly) */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-border px-4 py-3 text-base font-medium text-muted-foreground hover:border-primary hover:text-primary"
        >
          <Camera className="h-5 w-5" />
          Foto aufnehmen
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-border px-4 py-3 text-base font-medium text-muted-foreground hover:border-primary hover:text-primary"
        >
          <FolderOpen className="h-5 w-5" />
          Datei auswählen
        </button>
      </div>

      {/* Hidden file inputs */}
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} className="hidden" />
      <input ref={fileInputRef} type="file" accept={accept}
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} className="hidden" />

      {/* Warnings / Errors */}
      {warning && (
        <div className="flex items-center gap-2 rounded-lg bg-warning/10 p-3 text-base text-warning">
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
          {warning}
        </div>
      )}
      {error && (
        <p className="text-base text-urgent">{error}</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Build to verify**

Run: `npx next build`

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/FileUploadZone.tsx
git commit -m "feat: add FileUploadZone with drag-drop, camera, quality check"
```

---

## Chunk 3: Server Actions (Tasks 7-8)

### Task 7: Extraction server action (immobilien)

**Files:**
- Modify: `src/app/immobilien/actions.ts`

- [ ] **Step 1: Add classifyAndExtractAction to immobilien/actions.ts**

Add at the end of the file:

```typescript
export async function classifyAndExtractAction(filePath: string, mimeType: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Rate limit: max 20/day
  const today = new Date().toISOString().split("T")[0];
  const { count } = await supabase
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .gte("uploaded_at", today)
    .not("source", "eq", "manual");
  if ((count ?? 0) >= 20) throw new Error("RATE_LIMIT");

  // Download file from storage
  const { data: fileData, error: dlError } = await supabase.storage
    .from("documents")
    .download(filePath);
  if (dlError || !fileData) throw new Error("Datei konnte nicht geladen werden.");

  const buffer = Buffer.from(await fileData.arrayBuffer());

  // Check content hash cache
  const { computeFileHash, classifyAndExtract } = await import("@/lib/document-extract");
  const hash = computeFileHash(buffer);
  const { data: cached } = await supabase
    .from("documents")
    .select("extraction_metadata")
    .eq("owner_id", user.id)
    .contains("extraction_metadata", { file_hash: hash })
    .limit(1)
    .maybeSingle();

  if (cached?.extraction_metadata?.result) {
    return { ...(cached.extraction_metadata.result as Record<string, unknown>), _cached: true, _hash: hash };
  }

  // Get owner name for prompt
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", user.id)
    .single();
  const ownerName = profile
    ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim()
    : "Eigentümer";

  const startTime = Date.now();
  const result = await classifyAndExtract(buffer, mimeType, ownerName);
  const duration = Date.now() - startTime;

  return { ...result, _hash: hash, _duration: duration };
}
```

- [ ] **Step 2: Add createFromLease action**

Add at the end of the file:

```typescript
export async function createFromLease(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const filePath = formData.get("file_path") as string;
  const fileName = formData.get("file_name") as string;
  const extractionHash = formData.get("extraction_hash") as string;
  const propertyMode = formData.get("property_mode") as string;
  const unitMode = formData.get("unit_mode") as string;
  const tenantMode = formData.get("tenant_mode") as string;

  let propertyId = formData.get("property_id") as string;
  let unitId = formData.get("unit_id") as string;
  let tenantId = formData.get("tenant_id") as string;
  let error: string | undefined;

  try {
    // 1. Property
    if (propertyMode === "new") {
      const { data, error: propErr } = await supabase.from("properties").insert({
        owner_id: user.id,
        name: formData.get("property_name") as string,
        street: formData.get("street") as string || null,
        zip_code: formData.get("zip_code") as string || null,
        city: formData.get("city") as string || null,
        type: (formData.get("type") as string) || "apartment",
        tight_housing_market: formData.get("tight_housing_market") === "on",
        notes: formData.get("notes") as string || null,
      }).select("id").single();
      if (propErr) throw propErr;
      propertyId = data.id;
    }
  } catch (e) {
    throw new Error("Immobilie konnte nicht erstellt werden.");
  }

  try {
    // 2. Unit
    if (unitMode === "new") {
      const { data, error: unitErr } = await supabase.from("units").insert({
        property_id: propertyId,
        owner_id: user.id,
        name: formData.get("unit_name") as string || "Wohnung",
        area_sqm: Number(formData.get("area_sqm")) || null,
        rooms: Number(formData.get("rooms")) || null,
        floor: Number(formData.get("floor")) || null,
        current_rent: Number(formData.get("current_rent")) || null,
        utilities_advance: Number(formData.get("utilities_advance")) || null,
        deposit: Number(formData.get("deposit")) || null,
        status: "occupied",
      }).select("id").single();
      if (unitErr) throw unitErr;
      unitId = data.id;
    }
  } catch {
    error = "Wohnung konnte nicht erstellt werden. Bitte manuell hinzufügen.";
  }

  try {
    // 3. Tenant
    if (tenantMode === "new" && unitId) {
      const contractStart = formData.get("contract_start") as string || null;
      const { data, error: tenErr } = await supabase.from("tenants").insert({
        unit_id: unitId,
        owner_id: user.id,
        first_name: formData.get("first_name") as string || "",
        last_name: formData.get("last_name") as string || "",
        email: formData.get("email") as string || null,
        phone: formData.get("phone") as string || null,
        contract_start: contractStart,
        contract_end: formData.get("contract_end") as string || null,
        move_in_date: contractStart, // I1 Fix: same as contract_start
      }).select("id").single();
      if (tenErr) throw tenErr;
      tenantId = data.id;

      // Set unit status to occupied
      await supabase.from("units").update({ status: "occupied" }).eq("id", unitId);
    }
  } catch {
    error = (error || "") + " Mieter konnte nicht erstellt werden. Bitte manuell hinzufügen.";
  }

  // 4. Document record
  try {
    const title = fileName?.replace(/\.[^.]+$/, "") || "Mietvertrag";
    await supabase.from("documents").insert({
      owner_id: user.id,
      property_id: propertyId || null,
      unit_id: unitId || null,
      tenant_id: tenantId || null,
      category: "contract",
      title,
      file_path: filePath,
      file_size: 0,
      mime_type: "application/pdf",
      source: "lease_extraction",
      extraction_metadata: { file_hash: extractionHash },
    });
  } catch {
    error = (error || "") + " Dokument konnte nicht verknüpft werden.";
  }

  // 5. Auto calendar event
  const contractEnd = formData.get("contract_end") as string;
  if (contractEnd && propertyId) {
    try {
      await supabase.from("events").insert({
        owner_id: user.id,
        property_id: propertyId,
        title: `Vertragsende: ${formData.get("first_name")} ${formData.get("last_name")}`,
        event_date: contractEnd,
        event_type: "contract_expiry",
        reminder_days: 90,
      });
    } catch { /* non-critical */ }
  }

  revalidatePath("/immobilien");
  return { propertyId, error: error?.trim() };
}
```

- [ ] **Step 3: Build to verify**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/app/immobilien/actions.ts
git commit -m "feat: add classifyAndExtractAction + createFromLease server actions"
```

---

### Task 8: Invoice extraction server action (finanzen)

**Files:**
- Modify: `src/app/finanzen/actions.ts`

- [ ] **Step 1: Add createExpenseFromInvoice to finanzen/actions.ts**

Add at the end of the file:

```typescript
export async function createExpenseFromInvoice(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const filePath = formData.get("file_path") as string;
  const fileName = formData.get("file_name") as string;
  const title = formData.get("title") as string;
  const amount = Number(formData.get("amount"));
  const expenseDate = formData.get("expense_date") as string;
  const category = formData.get("category") as string;
  const propertyId = formData.get("property_id") as string || null;
  const description = formData.get("description") as string || null;
  const isRecoverable = formData.get("is_recoverable") === "on";

  if (!title || !amount || !expenseDate || !category) {
    throw new Error("Bitte alle Pflichtfelder ausfüllen.");
  }

  // 1. Create expense
  const { error: expErr } = await supabase.from("expenses").insert({
    owner_id: user.id,
    property_id: propertyId,
    title,
    amount,
    expense_date: expenseDate,
    category,
    description,
    is_recoverable: isRecoverable,
    receipt_path: filePath,
  });
  if (expErr) throw expErr;

  // 2. Create document record
  await supabase.from("documents").insert({
    owner_id: user.id,
    property_id: propertyId,
    category: "invoice",
    title: fileName?.replace(/\.[^.]+$/, "") || title,
    file_path: filePath,
    file_size: 0,
    mime_type: "application/pdf",
    source: "invoice_extraction",
  });

  revalidatePath("/finanzen");
}
```

- [ ] **Step 2: Build to verify**

Run: `npx next build`

- [ ] **Step 3: Commit**

```bash
git add src/app/finanzen/actions.ts
git commit -m "feat: add createExpenseFromInvoice server action"
```

---

## Chunk 4: Upload Dialogs (Tasks 9-11)

### Task 9: LeaseUploadDialog

**Files:**
- Create: `src/components/immobilien/LeaseUploadDialog.tsx`

This is the largest component. It handles:
- File upload to Supabase Storage
- AI extraction call
- Form with extracted data pre-filled
- New/existing property/unit/tenant toggles
- Summary before creation
- Error handling + loading states

- [ ] **Step 1: Create LeaseUploadDialog**

Create `src/components/immobilien/LeaseUploadDialog.tsx` implementing the full dialog per the spec wireframe. The component should:

1. Accept props: `properties: Property[]`, `userId: string`
2. State management via `useReducer` with states: `idle`, `uploading`, `extracting`, `form`, `creating`
3. Use `FileUploadZone` for file selection
4. Upload to Supabase Storage at `{userId}/contracts/{timestamp}-{sanitizedName}`
5. Call `classifyAndExtractAction(filePath, mimeType)`
6. If documentType is "rechnung" → show hint "Dies scheint eine Rechnung zu sein. Auf der Finanzen-Seite..."
7. Populate form with extracted data using `ExtractedField` wrappers
8. Toggles: New/Existing for property (hidden if 0 properties), unit, tenant
9. Summary section before "Alles anlegen"
10. Call `createFromLease(formData)` on submit
11. Handle partial success → redirect + toast
12. "Noch ein Dokument?" option after success
13. `DocumentPreview` sidebar on desktop, collapsible on mobile
14. Escape key, focus trap, max-h-[90vh] overflow-y-auto
15. All inputs: min-h-[48px], text-base, Label with htmlFor
16. DSGVO notice on first use (localStorage)

This file will be ~400-500 lines. Follow the patterns from `AddExpenseDialog.tsx` for dialog structure and `UploadDialog.tsx` for drag-drop.

- [ ] **Step 2: Build to verify**

Run: `npx next build`

- [ ] **Step 3: Commit**

```bash
git add src/components/immobilien/LeaseUploadDialog.tsx
git commit -m "feat: add LeaseUploadDialog with AI extraction and entity creation"
```

---

### Task 10: InvoiceUploadDialog

**Files:**
- Create: `src/components/finanzen/InvoiceUploadDialog.tsx`

Simpler than LeaseUploadDialog — only creates one expense record.

- [ ] **Step 1: Create InvoiceUploadDialog**

Create `src/components/finanzen/InvoiceUploadDialog.tsx` implementing:

1. Accept props: `properties: Property[]`, `userId: string`
2. File upload + extraction (reuse same `classifyAndExtractAction` from immobilien actions)
3. If documentType is "mietvertrag" → hint "Dies scheint ein Mietvertrag zu sein. Auf der Immobilien-Seite..."
4. Form: title, amount, date, description, category dropdown, property dropdown, umlagefähig toggle
5. All fields pre-filled from `ExtractedInvoiceData` using `ExtractedField`
6. Submit via `createExpenseFromInvoice(formData)`
7. ~200 lines, follow `AddExpenseDialog.tsx` patterns

- [ ] **Step 2: Build to verify**

Run: `npx next build`

- [ ] **Step 3: Commit**

```bash
git add src/components/finanzen/InvoiceUploadDialog.tsx
git commit -m "feat: add InvoiceUploadDialog with AI extraction"
```

---

### Task 11: Wire up pages + add hints to UploadDialog

**Files:**
- Modify: `src/app/immobilien/page.tsx`
- Modify: `src/app/finanzen/page.tsx`
- Modify: `src/components/dokumente/UploadDialog.tsx`

- [ ] **Step 1: Add LeaseUploadDialog to immobilien page**

In `src/app/immobilien/page.tsx`, import and render `LeaseUploadDialog` next to the existing "Neue Immobilie" button. Pass `properties` and `userId` props.

- [ ] **Step 2: Add InvoiceUploadDialog to finanzen page**

In `src/app/finanzen/page.tsx`, import and render `InvoiceUploadDialog` next to the existing "Neue Ausgabe" button. Pass `properties` and `userId` props.

- [ ] **Step 3: Add hints to UploadDialog**

In `src/components/dokumente/UploadDialog.tsx`, when the user selects category "contract", show:
```
"Tipp: Auf der Immobilien-Seite können Sie einen Mietvertrag hochladen und die Daten werden automatisch übernommen."
```
Same for "invoice" → point to Finanzen page.

- [ ] **Step 4: Build to verify**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 5: Test manually**

Start dev server, navigate to /immobilien, verify "Dokument hochladen" button appears.
Navigate to /finanzen, verify button appears.
Navigate to /dokumente, upload with category "Vertrag", verify hint.

- [ ] **Step 6: Commit**

```bash
git add src/app/immobilien/page.tsx src/app/finanzen/page.tsx src/components/dokumente/UploadDialog.tsx
git commit -m "feat: wire up document extraction to Immobilien + Finanzen pages"
```

---

## Chunk 5: Integration Test + Final (Task 12)

### Task 12: End-to-end verification + push

- [ ] **Step 1: Run full build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 2: Run unit tests**

Run: `npx vitest run`
Expected: All tests pass

- [ ] **Step 3: Run E2E tests**

Run: `npx playwright test`
Expected: Existing tests still pass

- [ ] **Step 4: Manual smoke test**

1. Go to /immobilien → click "Dokument hochladen"
2. Upload a PDF → verify AI extraction runs (loading spinner, then form fills)
3. Verify extracted fields have blue/orange borders with snippets
4. Click "Alles anlegen" → verify property + unit + tenant created
5. Go to /finanzen → click "Dokument hochladen"
6. Upload an invoice → verify extraction
7. Click "Speichern" → verify expense created
8. Go to /dokumente → upload with category "Vertrag" → verify hint appears

- [ ] **Step 5: Final commit + push**

```bash
git add -A
git commit -m "feat: complete document extraction with Gemini AI — lease + invoice upload"
git push origin master
```
