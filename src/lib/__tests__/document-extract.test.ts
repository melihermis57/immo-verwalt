import { describe, it, expect } from "vitest";
import { transformToExtractedData, computeFileHash } from "../document-extract";

describe("transformToExtractedData", () => {
  it("extracts lease fields with high confidence", () => {
    const raw = {
      documentType: "mietvertrag",
      coldRent: 750,
      zipCode: "10115",
      city: "Berlin",
      snippets: {
        coldRent: "Kaltmiete: 750,00 EUR",
        zipCode: "10115",
        city: "Berlin",
      },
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
        documentType: "mietvertrag",
        city,
        snippets: {},
        confidence: { city: 0.9 },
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
      confidence: {
        invoiceTitle: 0.9,
        invoiceAmount: 0.95,
        invoiceDate: 0.9,
        invoiceCategory: 0.8,
        invoiceIsRecoverable: 0.7,
      },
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

  it("flags both rents uncertain when coldRent >= warmRent", () => {
    const raw = {
      documentType: "mietvertrag",
      coldRent: 1000,
      warmRent: 800, // coldRent > warmRent — wrong
      snippets: {},
      confidence: { coldRent: 0.95, warmRent: 0.95 },
    };
    const result = transformToExtractedData(raw);
    expect(result.confidence.coldRent).toBeLessThanOrEqual(0.5);
    expect(result.confidence.warmRent).toBeLessThanOrEqual(0.5);
  });

  it('flags coldRent uncertain when snippet contains "Gesamtmiete"', () => {
    const raw = {
      documentType: "mietvertrag",
      coldRent: 950,
      warmRent: 1200,
      snippets: { coldRent: "Gesamtmiete: 950,00 EUR" },
      confidence: { coldRent: 0.9, warmRent: 0.9 },
    };
    const result = transformToExtractedData(raw);
    expect(result.confidence.coldRent).toBeLessThanOrEqual(0.5);
  });
});

describe("computeFileHash", () => {
  it("returns consistent SHA-256 hex string", () => {
    const buffer = Buffer.from("test content");
    const hash1 = computeFileHash(buffer);
    const hash2 = computeFileHash(buffer);
    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
  });
});
