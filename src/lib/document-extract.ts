import { GoogleGenerativeAI, SchemaType, type Schema } from "@google/generative-ai";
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
  areaSqm?: number | null;
  rooms?: number | null;
  floor?: number | null;
  coldRent?: number | null;
  warmRent?: number | null;
  utilitiesAdvance?: number | null;
  deposit?: number | null;
  tenantFirstName?: string | null;
  tenantLastName?: string | null;
  contractStart?: string | null;
  contractEnd?: string | null;
  email?: string | null;
  phone?: string | null;
  noticePeriod?: string | null;
  extractedFields: string[];
  snippets: Record<string, string>;
  confidence: Record<string, number>;
}

export interface ExtractedInvoiceData {
  documentType: "rechnung";
  invoiceTitle?: string | null;
  invoiceAmount?: number | null;
  invoiceDate?: string | null;
  invoiceDescription?: string | null;
  invoiceCategory?: string | null;
  invoiceIsRecoverable?: boolean | null;
  extractedFields: string[];
  snippets: Record<string, string>;
  confidence: Record<string, number>;
}

export type ExtractedData =
  | ExtractedLeaseData
  | ExtractedInvoiceData
  | {
      documentType: "sonstiges";
      extractedFields: string[];
      snippets: Record<string, string>;
      confidence: Record<string, number>;
    };

// --- Schema ---

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Schema uses additionalProperties unsupported by SDK types
const documentSchema: Record<string, any> = {
  type: SchemaType.OBJECT,
  properties: {
    documentType: {
      type: SchemaType.STRING,
      format: "enum",
      enum: ["mietvertrag", "rechnung", "sonstiges"],
    },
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
    snippets: {
      type: SchemaType.OBJECT,
      properties: {},
      additionalProperties: true,
    },
    confidence: {
      type: SchemaType.OBJECT,
      properties: {},
      additionalProperties: true,
    },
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
  "berlin",
  "münchen",
  "hamburg",
  "frankfurt",
  "stuttgart",
  "köln",
  "düsseldorf",
  "leipzig",
  "dresden",
  "hannover",
  "nürnberg",
  "freiburg",
];

export function transformToExtractedData(
  json: Record<string, unknown>
): ExtractedData {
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
    if (
      json[field] != null &&
      ((json[field] as number) < min || (json[field] as number) > max)
    ) {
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

  // Cross-field validation (H2 Fix — Kalt/Warmmiete Verwechslung)
  const coldRent = json.coldRent as number | null;
  const warmRent = json.warmRent as number | null;
  const utilitiesAdvance = json.utilitiesAdvance as number | null;

  // If coldRent >= warmRent → something is wrong, flag both as uncertain
  if (coldRent && warmRent && coldRent >= warmRent) {
    confidence.coldRent = Math.min(confidence.coldRent ?? 1, 0.5);
    confidence.warmRent = Math.min(confidence.warmRent ?? 1, 0.5);
  }

  // If coldRent snippet contains "Gesamtmiete"/"Warmmiete"/"Bruttomiete" → likely wrong field
  const coldSnippet = (snippets.coldRent || "").toLowerCase();
  if (
    coldSnippet.includes("gesamtmiete") ||
    coldSnippet.includes("warmmiete") ||
    coldSnippet.includes("bruttomiete")
  ) {
    confidence.coldRent = Math.min(confidence.coldRent ?? 1, 0.5);
  }

  // If all three present, check: coldRent + utilitiesAdvance ≈ warmRent (±10%)
  if (coldRent && warmRent && utilitiesAdvance) {
    const sum = coldRent + utilitiesAdvance;
    if (Math.abs(sum - warmRent) > warmRent * 0.1) {
      confidence.coldRent = Math.min(confidence.coldRent ?? 1, 0.6);
      confidence.utilitiesAdvance = Math.min(
        confidence.utilitiesAdvance ?? 1,
        0.6
      );
    }
  }

  // Auto: tightHousingMarket
  const city = ((json.city as string) || "").toLowerCase();
  const tightHousingMarket = TIGHT_MARKET_CITIES.some((c) =>
    city.includes(c)
  );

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

  const contents = [
    {
      role: "user" as const,
      parts: [
        { inlineData: { mimeType, data: fileBuffer.toString("base64") } },
        { text: buildPrompt(ownerName) },
      ],
    },
  ];

  const generationConfig = {
    responseMimeType: "application/json" as const,
    responseSchema: documentSchema as Schema,
  };

  const geminiCall = model.generateContent({ contents, generationConfig });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("TIMEOUT")), 15000)
  );

  try {
    const result = await Promise.race([geminiCall, timeoutPromise]);
    const text = result.response.text();
    const json = JSON.parse(text);
    return transformToExtractedData(json);
  } catch (err) {
    // Retry once on 429 (rate limit) after 2s
    if (err instanceof Error && err.message.includes("429")) {
      await new Promise((r) => setTimeout(r, 2000));
      const retryResult = await Promise.race([
        model.generateContent({ contents, generationConfig }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("TIMEOUT")), 15000)
        ),
      ]);
      const json = JSON.parse(retryResult.response.text());
      return transformToExtractedData(json);
    }
    throw err;
  }
}

// --- Utilities ---

export function computeFileHash(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}
