"use client";

import { useState, useRef } from "react";
import { Upload, X, Loader2, AlertTriangle, Info, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileUploadZone } from "@/components/shared/FileUploadZone";
import { ExtractedField } from "@/components/shared/ExtractedField";
import { useToast } from "@/components/shared/Toast";
import { classifyAndExtractAction } from "@/app/extraction/actions";
import { createExpenseFromInvoice } from "@/app/finanzen/actions";
import { createFromLease } from "@/app/immobilien/actions";
import { uploadDocumentAction } from "@/app/dokumente/actions";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { CATEGORIES } from "@/components/finanzen/CategoryGrid";
import type { ExtractedInvoiceData, ExtractedLeaseData, ExtractedData } from "@/lib/document-extract";

// --- Types ---

type Property = {
  id: string;
  name: string;
  street?: string | null;
  zip_code?: string | null;
  city?: string | null;
  units?: Array<{
    id: string;
    name: string;
    tenants?: Array<{ id: string; first_name: string; last_name: string }>;
  }>;
  tenants?: Array<{
    id: string;
    first_name: string;
    last_name: string;
    unitName?: string;
  }>;
};

interface SmartUploadDialogProps {
  properties: Property[];
  userId: string;
  triggerLabel?: string;
}

type DialogStep = "upload" | "uploading" | "extracting" | "form";
type DetectedType = "mietvertrag" | "rechnung" | "sonstiges";

const DOC_CATEGORIES = [
  { value: "contract", label: "Vertrag" },
  { value: "invoice", label: "Rechnung" },
  { value: "correspondence", label: "Korrespondenz" },
  { value: "insurance", label: "Versicherung" },
  { value: "tax", label: "Steuer" },
  { value: "other", label: "Sonstiges" },
];

const CONSENT_KEY = "immoverwalt_ai_consent";

const ERROR_MESSAGES: Record<string, string> = {
  NO_API_KEY: "Automatische Erkennung nicht verfuegbar.",
  RATE_LIMIT: "Tageslimit erreicht. Bitte Felder manuell ausfuellen.",
  TIMEOUT: "Analyse hat zu lange gedauert. Bitte Felder manuell ausfuellen.",
  "429": "Server ist ausgelastet. Bitte Felder manuell ausfuellen.",
};

const TIGHT_MARKET_CITIES = [
  "berlin", "muenchen", "hamburg", "frankfurt", "stuttgart", "koeln",
  "duesseldorf", "leipzig", "dresden", "hannover", "nuernberg", "freiburg",
];

function isTightMarket(city: string): boolean {
  const lower = (city || "").toLowerCase();
  return TIGHT_MARKET_CITIES.some((c) => lower.includes(c));
}

// --- Component ---

export function SmartUploadDialog({
  properties,
  userId,
  triggerLabel = "Dokument hochladen",
}: SmartUploadDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<DialogStep>("upload");
  const [detectedType, setDetectedType] = useState<DetectedType>("sonstiges");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [filePath, setFilePath] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const abortRef = useRef(false);
  const { showToast } = useToast();
  const router = useRouter();

  // Extracted data
  const [invoiceData, setInvoiceData] = useState<ExtractedInvoiceData | null>(null);
  const [leaseData, setLeaseData] = useState<ExtractedLeaseData | null>(null);
  const [isRecoverable, setIsRecoverable] = useState(false);

  // Lease form state
  const [propertyMode, setPropertyMode] = useState<"new" | "existing">("new");
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [unitName, setUnitName] = useState("");
  const [areaSqm, setAreaSqm] = useState("");
  const [rooms, setRooms] = useState("");
  const [floor, setFloor] = useState("");
  const [coldRent, setColdRent] = useState("");
  const [utilitiesAdvance, setUtilitiesAdvance] = useState("");
  const [deposit, setDeposit] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [contractStart, setContractStart] = useState("");
  const [propertyName, setPropertyName] = useState("");
  const [street, setStreet] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [city, setCity] = useState("");
  const [showOptional, setShowOptional] = useState(false);
  const [contractEnd, setContractEnd] = useState("");
  const [leaseEmail, setLeaseEmail] = useState("");
  const [leasePhone, setLeasePhone] = useState("");

  // Document form state (sonstiges)
  const [docCategory, setDocCategory] = useState("other");
  const [docPropertyId, setDocPropertyId] = useState("");

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  function resetAll() {
    setOpen(false);
    setStep("upload");
    setDetectedType("sonstiges");
    setError("");
    setHint("");
    setFilePath("");
    setFileName("");
    setFileObj(null);
    setInvoiceData(null);
    setLeaseData(null);
    setIsRecoverable(false);
    setSubmitting(false);
    abortRef.current = false;
    // Lease
    setPropertyMode("new");
    setSelectedPropertyId("");
    setUnitName("");
    setAreaSqm("");
    setRooms("");
    setFloor("");
    setColdRent("");
    setUtilitiesAdvance("");
    setDeposit("");
    setFirstName("");
    setLastName("");
    setContractStart("");
    setPropertyName("");
    setStreet("");
    setZipCode("");
    setCity("");
    setShowOptional(false);
    setContractEnd("");
    setLeaseEmail("");
    setLeasePhone("");
    // Doc
    setDocCategory("other");
    setDocPropertyId("");
  }

  function showDsgvoIfNeeded(): boolean {
    if (typeof window === "undefined") return false;
    if (localStorage.getItem(CONSENT_KEY) === "true") return true;
    // Show inline consent - we'll handle it in the flow
    return false;
  }

  function grantConsent() {
    if (typeof window !== "undefined") {
      localStorage.setItem(CONSENT_KEY, "true");
    }
  }

  function populateLeaseForm(data: ExtractedLeaseData) {
    setPropertyName(data.propertyName || "");
    setStreet(data.street || "");
    setZipCode(data.zipCode || "");
    setCity(data.city || "");
    setUnitName(data.unitName || "");
    setAreaSqm(data.areaSqm != null ? String(data.areaSqm) : "");
    setRooms(data.rooms != null ? String(data.rooms) : "");
    setFloor(data.floor != null ? String(data.floor) : "");
    setColdRent(data.coldRent != null ? String(data.coldRent) : "");
    setFirstName(data.tenantFirstName || "");
    setLastName(data.tenantLastName || "");
    setContractStart(data.contractStart || "");
    setUtilitiesAdvance(data.utilitiesAdvance != null ? String(data.utilitiesAdvance) : "");
    setDeposit(data.deposit != null ? String(data.deposit) : "");
    setContractEnd(data.contractEnd || "");
    setLeaseEmail(data.email || "");
    setLeasePhone(data.phone || "");

    // Try to match extracted address to existing property
    if (data.zipCode && data.city && properties.length > 0) {
      const match = properties.find(
        (p) =>
          p.zip_code === data.zipCode &&
          p.city?.toLowerCase() === data.city?.toLowerCase()
      );
      if (match) {
        setPropertyMode("existing");
        setSelectedPropertyId(match.id);
      }
    }
  }

  async function handleFileSelected(file: File) {
    setError("");
    setHint("");
    setFileObj(file);
    setFileName(file.name);

    // Check DSGVO consent
    const hasConsent = showDsgvoIfNeeded();
    if (!hasConsent) {
      // Show consent step inline before proceeding
      setStep("upload"); // Stay on upload, show consent overlay
      const ok = window.confirm(
        "Ihre Dokumente werden zur automatischen Texterkennung an Google gesendet, " +
        "um die Daten auszulesen. Die Dokumente werden dort nicht dauerhaft gespeichert.\n\n" +
        "Klicken Sie OK, um fortzufahren."
      );
      if (!ok) return;
      grantConsent();
    }

    setStep("uploading");

    try {
      // Upload to Supabase Storage
      const sanitized = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${userId}/uploads/${Date.now()}-${sanitized}`;
      const { error: uploadErr } = await supabase.storage.from("documents").upload(path, file);
      if (uploadErr) throw uploadErr;

      setFilePath(path);

      if (abortRef.current) return;
      setStep("extracting");

      // AI extraction
      let result: ExtractedData & { _hash: string; _cached?: boolean };
      try {
        result = await classifyAndExtractAction(path, file.type);
      } catch (err) {
        if (abortRef.current) return;
        const msg = err instanceof Error ? err.message : String(err);
        const mapped = ERROR_MESSAGES[msg] ?? "Erkennung fehlgeschlagen. Dokument wird als Datei gespeichert.";
        setError(mapped);
        setDetectedType("sonstiges");
        setStep("form");
        return;
      }

      if (abortRef.current) return;

      // Route based on document type
      if (result.documentType === "mietvertrag") {
        setDetectedType("mietvertrag");
        const ld = result as ExtractedLeaseData;
        setLeaseData(ld);
        populateLeaseForm(ld);
      } else if (result.documentType === "rechnung") {
        setDetectedType("rechnung");
        const id = result as ExtractedInvoiceData;
        setInvoiceData(id);
        if (id.invoiceIsRecoverable) setIsRecoverable(true);
      } else {
        setDetectedType("sonstiges");
        setHint("Dokumenttyp konnte nicht automatisch erkannt werden. Bitte ordnen Sie das Dokument manuell ein.");
      }

      setStep("form");
    } catch (err) {
      if (abortRef.current) return;
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setDetectedType("sonstiges");
      setStep("form");
    }
  }

  function handleCancel() {
    abortRef.current = true;
    resetAll();
  }

  // --- Submit: Invoice ---
  async function handleInvoiceSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      await createExpenseFromInvoice(formData);
      resetAll();
      showToast("Rechnung wurde als Ausgabe erfasst");
      router.refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fehler beim Speichern", "error");
    } finally {
      setSubmitting(false);
    }
  }

  // --- Submit: Lease ---
  async function handleLeaseSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const fd = new FormData();
      fd.set("property_mode", propertyMode);
      fd.set("unit_mode", "new");
      fd.set("tenant_mode", "new");

      if (propertyMode === "existing") {
        fd.set("property_id", selectedPropertyId);
      } else {
        fd.set("property_name", propertyName);
        fd.set("street", street);
        fd.set("zip_code", zipCode);
        fd.set("city", city);
        fd.set("type", "apartment");
        fd.set("tight_housing_market", isTightMarket(city) ? "true" : "false");
      }

      fd.set("unit_name", unitName || "Hauptwohnung");
      fd.set("area_sqm", areaSqm);
      fd.set("rooms", rooms);
      fd.set("floor", floor);
      fd.set("current_rent", coldRent);
      fd.set("utilities_advance", utilitiesAdvance);
      fd.set("deposit", deposit);

      fd.set("first_name", firstName);
      fd.set("last_name", lastName);
      fd.set("contract_start", contractStart);
      fd.set("contract_end", contractEnd);
      fd.set("email", leaseEmail);
      fd.set("phone", leasePhone);

      fd.set("file_path", filePath);
      fd.set("file_name", fileName);
      fd.set("extraction_hash", "");

      const result = await createFromLease(fd);

      if (result.error && !result.propertyId) {
        setError(result.error);
      } else if (result.propertyId) {
        resetAll();
        showToast("Immobilie und Mieter wurden angelegt");
        router.push(`/immobilien/${result.propertyId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fehler beim Speichern");
    } finally {
      setSubmitting(false);
    }
  }

  // --- Submit: Simple Document ---
  async function handleDocumentSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      // We need to attach the file for the uploadDocumentAction
      if (fileObj) {
        formData.set("file", fileObj);
      }
      await uploadDocumentAction(formData);
      resetAll();
      showToast("Dokument wurde gespeichert");
      router.refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fehler beim Speichern", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const isBlocked = step === "uploading" || step === "extracting";

  // Invoice extracted field helpers
  const invEf = invoiceData?.extractedFields ?? [];
  const invSn = invoiceData?.snippets ?? {};
  const invCo = invoiceData?.confidence ?? {};

  // Lease extracted field helpers
  const leaseEf = leaseData?.extractedFields ?? [];
  const leaseSn = leaseData?.snippets ?? {};
  const leaseCo = leaseData?.confidence ?? {};

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Upload className="mr-2 h-5 w-5" />
        {triggerLabel}
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Dokument hochladen"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isBlocked) resetAll();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !isBlocked) resetAll();
          }}
        >
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">
                {step === "form" && detectedType === "mietvertrag"
                  ? "Mietvertrag erkannt"
                  : step === "form" && detectedType === "rechnung"
                    ? "Rechnung erkannt"
                    : "Dokument hochladen"}
              </h2>
              <button
                onClick={isBlocked ? undefined : resetAll}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center"
                aria-label="Schliessen"
                disabled={isBlocked}
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Step: Upload */}
            {step === "upload" && (
              <FileUploadZone onFileSelected={handleFileSelected} />
            )}

            {/* Step: Uploading */}
            {step === "uploading" && (
              <div className="flex flex-col items-center gap-3 py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-base font-semibold">Datei wird hochgeladen...</p>
                <Button variant="outline" onClick={handleCancel} className="min-h-[48px]">
                  Abbrechen
                </Button>
              </div>
            )}

            {/* Step: Extracting */}
            {step === "extracting" && (
              <div className="flex flex-col items-center gap-3 py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-base font-semibold">Dokument wird analysiert...</p>
                <p className="text-base text-muted-foreground">Daten werden automatisch erkannt</p>
                <Button variant="outline" onClick={handleCancel} className="min-h-[48px]">
                  Abbrechen
                </Button>
              </div>
            )}

            {/* Step: Form */}
            {step === "form" && (
              <>
                {/* Detection badge */}
                {detectedType !== "sonstiges" && !error && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-success bg-success/5 px-4 py-3">
                    <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" />
                    <p className="text-base text-success font-semibold">
                      {detectedType === "mietvertrag"
                        ? "Mietvertrag erkannt - Daten wurden automatisch eingetragen"
                        : "Rechnung erkannt - Daten wurden automatisch eingetragen"}
                    </p>
                  </div>
                )}

                {hint && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-primary bg-primary/5 px-4 py-3">
                    <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
                    <p className="text-base text-primary">{hint}</p>
                  </div>
                )}

                {error && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-warning bg-warning/10 px-4 py-3" role="alert">
                    <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-warning" />
                    <p className="text-base text-warning">{error}</p>
                  </div>
                )}

                {/* ===== RECHNUNG (Invoice) Form ===== */}
                {detectedType === "rechnung" && (
                  <form onSubmit={handleInvoiceSubmit} className="space-y-4">
                    <input type="hidden" name="file_path" value={filePath} />
                    <input type="hidden" name="file_name" value={fileName} />
                    <input type="hidden" name="is_recoverable" value={isRecoverable ? "on" : ""} />

                    <div>
                      <Label htmlFor="smart-inv-title" className="text-base font-semibold">Titel</Label>
                      <Input
                        id="smart-inv-title"
                        name="title"
                        required
                        defaultValue={invoiceData?.invoiceTitle || fileName.replace(/\.[^.]+$/, "") || ""}
                        placeholder="z.B. Heizungswartung 2024"
                        className="mt-1 min-h-[48px] text-base"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <ExtractedField fieldName="invoiceAmount" snippet={invSn.invoiceAmount} confidence={invCo.invoiceAmount} extractedFields={invEf}>
                        <div>
                          <Label htmlFor="smart-inv-amount" className="text-base font-semibold">Betrag (EUR)</Label>
                          <Input
                            id="smart-inv-amount"
                            name="amount"
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            defaultValue={invoiceData?.invoiceAmount ?? ""}
                            placeholder="0,00"
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </div>
                      </ExtractedField>

                      <ExtractedField fieldName="invoiceDate" snippet={invSn.invoiceDate} confidence={invCo.invoiceDate} extractedFields={invEf}>
                        <div>
                          <Label htmlFor="smart-inv-date" className="text-base font-semibold">Datum</Label>
                          <Input
                            id="smart-inv-date"
                            name="expense_date"
                            type="date"
                            required
                            defaultValue={invoiceData?.invoiceDate || new Date().toISOString().slice(0, 10)}
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </div>
                      </ExtractedField>
                    </div>

                    <div>
                      <Label htmlFor="smart-inv-desc" className="text-base font-semibold">Beschreibung (optional)</Label>
                      <Input
                        id="smart-inv-desc"
                        name="description"
                        defaultValue={invoiceData?.invoiceDescription ?? ""}
                        placeholder="Zusaetzliche Informationen"
                        className="mt-1 min-h-[48px] text-base"
                      />
                    </div>

                    <div>
                      <Label htmlFor="smart-inv-category" className="text-base font-semibold">Kategorie</Label>
                      <select
                        id="smart-inv-category"
                        name="category"
                        defaultValue={invoiceData?.invoiceCategory || "other"}
                        className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <Label htmlFor="smart-inv-property" className="text-base font-semibold">Immobilie (optional)</Label>
                      <select
                        id="smart-inv-property"
                        name="property_id"
                        className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                      >
                        <option value="">Keine Zuordnung</option>
                        {properties.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
                      <Label className="text-base font-semibold">Umlagefaehig</Label>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isRecoverable}
                        aria-label="Umlagefaehig"
                        onClick={() => setIsRecoverable(!isRecoverable)}
                        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                          isRecoverable ? "bg-success" : "bg-muted-foreground/30"
                        }`}
                      >
                        <span
                          className={`inline-block h-6 w-6 rounded-full bg-white shadow-md transition-transform ${
                            isRecoverable ? "translate-x-7" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex gap-3">
                      <Button type="button" variant="outline" onClick={resetAll} className="flex-1 min-h-[48px] text-base">
                        Abbrechen
                      </Button>
                      <Button type="submit" disabled={submitting} className="flex-1 min-h-[48px] text-base font-semibold">
                        {submitting ? "Wird gespeichert..." : "Ausgabe speichern"}
                      </Button>
                    </div>
                  </form>
                )}

                {/* ===== MIETVERTRAG (Lease) Form ===== */}
                {detectedType === "mietvertrag" && (
                  <form onSubmit={handleLeaseSubmit} className="space-y-4">
                    {/* Section: Immobilie */}
                    <fieldset className="space-y-3">
                      <legend className="text-lg font-bold border-b border-border pb-2 mb-2 w-full">
                        Immobilie
                      </legend>

                      {properties.length > 0 && (
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => { setPropertyMode("new"); setSelectedPropertyId(""); }}
                            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                              propertyMode === "new"
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:border-primary/50"
                            }`}
                            aria-pressed={propertyMode === "new"}
                          >
                            Neue Immobilie
                          </button>
                          <button
                            type="button"
                            onClick={() => setPropertyMode("existing")}
                            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                              propertyMode === "existing"
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:border-primary/50"
                            }`}
                            aria-pressed={propertyMode === "existing"}
                          >
                            Bestehende
                          </button>
                        </div>
                      )}

                      {propertyMode === "existing" ? (
                        <div>
                          <Label htmlFor="smart-lease-property" className="text-base font-semibold">Immobilie</Label>
                          <select
                            id="smart-lease-property"
                            value={selectedPropertyId}
                            onChange={(e) => setSelectedPropertyId(e.target.value)}
                            className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                          >
                            <option value="">Bitte waehlen...</option>
                            {properties.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                                {p.street ? ` - ${p.street}` : ""}
                                {p.city ? `, ${p.city}` : ""}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <ExtractedField fieldName="propertyName" extractedFields={leaseEf} snippet={leaseSn.propertyName} confidence={leaseCo.propertyName}>
                            <Label htmlFor="smart-lease-name" className="text-base font-semibold">Bezeichnung</Label>
                            <Input
                              id="smart-lease-name"
                              value={propertyName}
                              onChange={(e) => setPropertyName(e.target.value)}
                              placeholder="z.B. Musterstrasse 1, Berlin"
                              className="mt-1 min-h-[48px] text-base"
                            />
                          </ExtractedField>

                          <ExtractedField fieldName="street" extractedFields={leaseEf} snippet={leaseSn.street} confidence={leaseCo.street}>
                            <Label htmlFor="smart-lease-street" className="text-base font-semibold">Strasse</Label>
                            <Input
                              id="smart-lease-street"
                              value={street}
                              onChange={(e) => setStreet(e.target.value)}
                              required
                              className="mt-1 min-h-[48px] text-base"
                            />
                          </ExtractedField>

                          <div className="grid grid-cols-3 gap-3">
                            <ExtractedField fieldName="zipCode" extractedFields={leaseEf} snippet={leaseSn.zipCode} confidence={leaseCo.zipCode}>
                              <Label htmlFor="smart-lease-zip" className="text-base font-semibold">PLZ</Label>
                              <Input
                                id="smart-lease-zip"
                                value={zipCode}
                                onChange={(e) => setZipCode(e.target.value)}
                                required
                                maxLength={5}
                                className="mt-1 min-h-[48px] text-base"
                              />
                            </ExtractedField>

                            <div className="col-span-2">
                              <ExtractedField fieldName="city" extractedFields={leaseEf} snippet={leaseSn.city} confidence={leaseCo.city}>
                                <Label htmlFor="smart-lease-city" className="text-base font-semibold">Ort</Label>
                                <Input
                                  id="smart-lease-city"
                                  value={city}
                                  onChange={(e) => setCity(e.target.value)}
                                  required
                                  className="mt-1 min-h-[48px] text-base"
                                />
                              </ExtractedField>
                            </div>
                          </div>
                        </div>
                      )}
                    </fieldset>

                    {/* Section: Wohnung */}
                    <fieldset className="space-y-3">
                      <legend className="text-lg font-bold border-b border-border pb-2 mb-2 w-full">
                        Wohnung
                      </legend>

                      <ExtractedField fieldName="unitName" extractedFields={leaseEf} snippet={leaseSn.unitName} confidence={leaseCo.unitName}>
                        <Label htmlFor="smart-lease-unit" className="text-base font-semibold">Bezeichnung</Label>
                        <Input
                          id="smart-lease-unit"
                          value={unitName}
                          onChange={(e) => setUnitName(e.target.value)}
                          placeholder="z.B. Wohnung EG links"
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <div className="grid grid-cols-2 gap-3">
                        <ExtractedField fieldName="areaSqm" extractedFields={leaseEf} snippet={leaseSn.areaSqm} confidence={leaseCo.areaSqm}>
                          <Label htmlFor="smart-lease-area" className="text-base font-semibold">Flaeche (m2)</Label>
                          <Input id="smart-lease-area" type="number" step="0.01" min="0" value={areaSqm} onChange={(e) => setAreaSqm(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                        </ExtractedField>

                        <ExtractedField fieldName="coldRent" extractedFields={leaseEf} snippet={leaseSn.coldRent} confidence={leaseCo.coldRent}>
                          <Label htmlFor="smart-lease-rent" className="text-base font-semibold">Kaltmiete (EUR)</Label>
                          <Input id="smart-lease-rent" type="number" step="0.01" min="0" value={coldRent} onChange={(e) => setColdRent(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                        </ExtractedField>
                      </div>
                    </fieldset>

                    {/* Section: Mieter */}
                    <fieldset className="space-y-3">
                      <legend className="text-lg font-bold border-b border-border pb-2 mb-2 w-full">
                        Mieter
                      </legend>

                      <div className="grid grid-cols-2 gap-3">
                        <ExtractedField fieldName="tenantFirstName" extractedFields={leaseEf} snippet={leaseSn.tenantFirstName} confidence={leaseCo.tenantFirstName}>
                          <Label htmlFor="smart-lease-fn" className="text-base font-semibold">Vorname</Label>
                          <Input id="smart-lease-fn" value={firstName} onChange={(e) => setFirstName(e.target.value)} required className="mt-1 min-h-[48px] text-base" />
                        </ExtractedField>

                        <ExtractedField fieldName="tenantLastName" extractedFields={leaseEf} snippet={leaseSn.tenantLastName} confidence={leaseCo.tenantLastName}>
                          <Label htmlFor="smart-lease-ln" className="text-base font-semibold">Nachname</Label>
                          <Input id="smart-lease-ln" value={lastName} onChange={(e) => setLastName(e.target.value)} required className="mt-1 min-h-[48px] text-base" />
                        </ExtractedField>
                      </div>

                      <ExtractedField fieldName="contractStart" extractedFields={leaseEf} snippet={leaseSn.contractStart} confidence={leaseCo.contractStart}>
                        <Label htmlFor="smart-lease-start" className="text-base font-semibold">Mietbeginn</Label>
                        <Input id="smart-lease-start" type="date" value={contractStart} onChange={(e) => setContractStart(e.target.value)} required className="mt-1 min-h-[48px] text-base" />
                      </ExtractedField>

                      <ExtractedField fieldName="utilitiesAdvance" extractedFields={leaseEf} snippet={leaseSn.utilitiesAdvance} confidence={leaseCo.utilitiesAdvance}>
                        <Label htmlFor="smart-lease-utils" className="text-base font-semibold">NK-Vorauszahlung (EUR)</Label>
                        <Input id="smart-lease-utils" type="number" step="0.01" min="0" value={utilitiesAdvance} onChange={(e) => setUtilitiesAdvance(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                      </ExtractedField>
                    </fieldset>

                    {/* Optional fields */}
                    <fieldset className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setShowOptional((v) => !v)}
                        className="flex w-full items-center justify-between py-2 text-base font-bold border-b border-border"
                        aria-expanded={showOptional}
                      >
                        <span>Optionale Felder</span>
                        {showOptional ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                      </button>

                      {showOptional && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label htmlFor="smart-lease-rooms" className="text-base font-semibold">Zimmer</Label>
                              <Input id="smart-lease-rooms" type="number" step="0.5" min="1" value={rooms} onChange={(e) => setRooms(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                            </div>
                            <div>
                              <Label htmlFor="smart-lease-floor" className="text-base font-semibold">Stockwerk</Label>
                              <Input id="smart-lease-floor" type="number" value={floor} onChange={(e) => setFloor(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                            </div>
                          </div>

                          <ExtractedField fieldName="deposit" extractedFields={leaseEf} snippet={leaseSn.deposit} confidence={leaseCo.deposit}>
                            <Label htmlFor="smart-lease-deposit" className="text-base font-semibold">Kaution (EUR)</Label>
                            <Input id="smart-lease-deposit" type="number" step="0.01" min="0" value={deposit} onChange={(e) => setDeposit(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                          </ExtractedField>

                          <ExtractedField fieldName="contractEnd" extractedFields={leaseEf} snippet={leaseSn.contractEnd} confidence={leaseCo.contractEnd}>
                            <Label htmlFor="smart-lease-end" className="text-base font-semibold">Vertragsende</Label>
                            <Input id="smart-lease-end" type="date" value={contractEnd} onChange={(e) => setContractEnd(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                          </ExtractedField>

                          <ExtractedField fieldName="email" extractedFields={leaseEf} snippet={leaseSn.email} confidence={leaseCo.email}>
                            <Label htmlFor="smart-lease-email" className="text-base font-semibold">E-Mail</Label>
                            <Input id="smart-lease-email" type="email" value={leaseEmail} onChange={(e) => setLeaseEmail(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                          </ExtractedField>

                          <ExtractedField fieldName="phone" extractedFields={leaseEf} snippet={leaseSn.phone} confidence={leaseCo.phone}>
                            <Label htmlFor="smart-lease-phone" className="text-base font-semibold">Telefon</Label>
                            <Input id="smart-lease-phone" type="tel" value={leasePhone} onChange={(e) => setLeasePhone(e.target.value)} className="mt-1 min-h-[48px] text-base" />
                          </ExtractedField>
                        </div>
                      )}
                    </fieldset>

                    <div className="flex gap-3">
                      <Button type="button" variant="outline" onClick={resetAll} className="flex-1 min-h-[48px] text-base">
                        Abbrechen
                      </Button>
                      <Button type="submit" disabled={submitting} className="flex-1 min-h-[48px] text-base font-semibold">
                        {submitting ? "Wird angelegt..." : "Immobilie anlegen"}
                      </Button>
                    </div>
                  </form>
                )}

                {/* ===== SONSTIGES (Simple Document) Form ===== */}
                {detectedType === "sonstiges" && (
                  <form onSubmit={handleDocumentSubmit} className="space-y-4">
                    <div>
                      <Label htmlFor="smart-doc-title" className="text-base font-semibold">Titel</Label>
                      <Input
                        id="smart-doc-title"
                        name="title"
                        required
                        defaultValue={fileName ? fileName.replace(/\.[^.]+$/, "") : ""}
                        placeholder="z.B. Mietvertrag Mueller"
                        className="mt-1 min-h-[48px] text-base"
                      />
                    </div>

                    <div>
                      <Label htmlFor="smart-doc-category" className="text-base font-semibold">Kategorie</Label>
                      <select
                        id="smart-doc-category"
                        name="category"
                        value={docCategory}
                        onChange={(e) => setDocCategory(e.target.value)}
                        className="mt-1 flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                        required
                      >
                        {DOC_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </div>

                    {properties.length > 0 && (
                      <div>
                        <Label htmlFor="smart-doc-property" className="text-base font-semibold">Immobilie (optional)</Label>
                        <select
                          id="smart-doc-property"
                          name="property_id"
                          value={docPropertyId}
                          onChange={(e) => setDocPropertyId(e.target.value)}
                          className="mt-1 flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                        >
                          <option value="">Keine Zuordnung</option>
                          {properties.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <Button type="button" variant="outline" onClick={resetAll} className="flex-1 min-h-[48px] text-base">
                        Abbrechen
                      </Button>
                      <Button type="submit" disabled={submitting} className="flex-1 min-h-[48px] text-base font-semibold">
                        {submitting ? "Wird gespeichert..." : "Dokument speichern"}
                      </Button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
