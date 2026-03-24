"use client";

import { useReducer, useEffect, useRef, useCallback, useState } from "react";
import { Upload, X, Loader2, ChevronDown, ChevronUp, Building2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileUploadZone } from "@/components/shared/FileUploadZone";
import { DocumentPreview } from "@/components/shared/DocumentPreview";
import { ExtractedField } from "@/components/shared/ExtractedField";
import { useToast } from "@/components/shared/Toast";
import { classifyAndExtractAction } from "@/app/extraction/actions";
import { createFromLease } from "@/app/immobilien/actions";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import type { ExtractedLeaseData, ExtractedData } from "@/lib/document-extract";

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
};

interface LeaseUploadDialogProps {
  properties: Property[];
  userId: string;
}

// --- Constants ---

const TIGHT_MARKET_CITIES = [
  "berlin", "münchen", "hamburg", "frankfurt", "stuttgart", "köln",
  "düsseldorf", "leipzig", "dresden", "hannover", "nürnberg", "freiburg",
];

const propertyTypes = [
  { value: "apartment", label: "Wohnung" },
  { value: "house", label: "Haus" },
  { value: "multi_family", label: "Mehrfamilienhaus" },
  { value: "commercial", label: "Gewerbe" },
];

const ERROR_MESSAGES: Record<string, string> = {
  NO_API_KEY: "Automatische Erkennung nicht verfügbar. Bitte Felder manuell ausfüllen.",
  RATE_LIMIT: "Tageslimit erreicht. Bitte Felder manuell ausfüllen.",
  TIMEOUT: "Analyse hat zu lange gedauert. Bitte Felder manuell ausfüllen.",
};

const CONSENT_KEY = "immoverwalt_ai_consent";

// --- State ---

type DialogState =
  | { step: "idle" }
  | { step: "consent"; file: File }
  | { step: "uploading"; file: File }
  | { step: "extracting"; file: File; filePath: string }
  | { step: "form"; file: File; filePath: string; data: ExtractedLeaseData; hash: string; hint?: string }
  | { step: "creating"; file: File; filePath: string; data: ExtractedLeaseData; hash: string }
  | { step: "success"; propertyId: string; file: File; filePath: string };

type Action =
  | { type: "OPEN" }
  | { type: "CLOSE" }
  | { type: "FILE_SELECTED"; file: File }
  | { type: "CONSENT_GIVEN"; file: File }
  | { type: "UPLOAD_DONE"; filePath: string }
  | { type: "EXTRACT_DONE"; data: ExtractedLeaseData; hash: string; hint?: string }
  | { type: "EXTRACT_ERROR"; fallbackData: ExtractedLeaseData; hint: string }
  | { type: "SUBMIT" }
  | { type: "SUBMIT_DONE"; propertyId: string }
  | { type: "SUBMIT_ERROR" }
  | { type: "RESET_FOR_ANOTHER"; file: File; filePath: string; data: ExtractedLeaseData; hash: string };

function reducer(state: DialogState, action: Action): DialogState {
  switch (action.type) {
    case "OPEN":
      return { step: "idle" };
    case "CLOSE":
      return { step: "idle" };
    case "FILE_SELECTED":
      return { step: "consent", file: action.file };
    case "CONSENT_GIVEN":
      return { step: "uploading", file: action.file };
    case "UPLOAD_DONE":
      if (state.step === "uploading") {
        return { step: "extracting", file: state.file, filePath: action.filePath };
      }
      return state;
    case "EXTRACT_DONE":
      if (state.step === "extracting") {
        return { step: "form", file: state.file, filePath: state.filePath, data: action.data, hash: action.hash, hint: action.hint };
      }
      return state;
    case "EXTRACT_ERROR":
      if (state.step === "extracting") {
        return { step: "form", file: state.file, filePath: state.filePath, data: action.fallbackData, hash: "", hint: action.hint };
      }
      return state;
    case "SUBMIT":
      if (state.step === "form") {
        return { step: "creating", file: state.file, filePath: state.filePath, data: state.data, hash: state.hash };
      }
      return state;
    case "SUBMIT_DONE":
      if (state.step === "creating") {
        return { step: "success", propertyId: action.propertyId, file: state.file, filePath: state.filePath };
      }
      return state;
    case "SUBMIT_ERROR":
      if (state.step === "creating") {
        return { step: "form", file: state.file, filePath: state.filePath, data: state.data, hash: state.hash };
      }
      return state;
    case "RESET_FOR_ANOTHER":
      return { step: "form", file: action.file, filePath: action.filePath, data: action.data, hash: action.hash };
    default:
      return state;
  }
}

// --- Helper ---

function emptyLeaseData(): ExtractedLeaseData {
  return {
    documentType: "mietvertrag",
    extractedFields: [],
    snippets: {},
    confidence: {},
  };
}

function isTightMarket(city: string): boolean {
  const lower = (city || "").toLowerCase();
  return TIGHT_MARKET_CITIES.some((c) => lower.includes(c));
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
}

// --- Component ---

export function LeaseUploadDialog({ properties, userId }: LeaseUploadDialogProps) {
  const [state, dispatch] = useReducer(reducer, { step: "idle" });
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();
  const router = useRouter();

  // --- Form state ---
  const [propertyMode, setPropertyMode] = useState<"new" | "existing">("new");
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [unitMode, setUnitMode] = useState<"new" | "existing">("new");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [tenantMode, setTenantMode] = useState<"new" | "existing">("new");
  const [selectedTenantId, setSelectedTenantId] = useState("");

  // Form fields
  const [propertyName, setPropertyName] = useState("");
  const [street, setStreet] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [city, setCity] = useState("");
  const [propertyType, setPropertyType] = useState("apartment");
  const [unitName, setUnitName] = useState("");
  const [areaSqm, setAreaSqm] = useState("");
  const [rooms, setRooms] = useState("");
  const [floor, setFloor] = useState("");
  const [coldRent, setColdRent] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [contractStart, setContractStart] = useState("");
  const [utilitiesAdvance, setUtilitiesAdvance] = useState("");

  // Optional fields
  const [showOptional, setShowOptional] = useState(false);
  const [deposit, setDeposit] = useState("");
  const [contractEnd, setContractEnd] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [noticePeriod, setNoticePeriod] = useState("");
  const [tightHousingMarket, setTightHousingMarket] = useState(false);

  // DSGVO consent
  const [showConsentDetail, setShowConsentDetail] = useState(false);

  // Duplicate warning
  const [duplicateWarning, setDuplicateWarning] = useState<{ id: string; name: string } | null>(null);

  const selectedProperty = properties.find((p) => p.id === selectedPropertyId);
  const units = selectedProperty?.units || [];
  const selectedUnit = units.find((u) => u.id === selectedUnitId);
  const tenants = selectedUnit?.tenants || [];

  const isProcessing = state.step === "uploading" || state.step === "extracting" || state.step === "creating";

  // --- Populate form from extracted data ---
  const populateForm = useCallback(
    (data: ExtractedLeaseData, preSelectedPropertyId?: string) => {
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
      setEmail(data.email || "");
      setPhone(data.phone || "");
      setNoticePeriod(data.noticePeriod || "");
      setTightHousingMarket(data.tightHousingMarket ?? isTightMarket(data.city || ""));
      setDuplicateWarning(null);
      setError("");

      // Smart matching: try to match extracted zip+city to existing property
      if (preSelectedPropertyId) {
        setPropertyMode("existing");
        setSelectedPropertyId(preSelectedPropertyId);
      } else if (data.zipCode && data.city && properties.length > 0) {
        const match = properties.find(
          (p) =>
            p.zip_code === data.zipCode &&
            p.city?.toLowerCase() === data.city?.toLowerCase()
        );
        if (match) {
          setPropertyMode("existing");
          setSelectedPropertyId(match.id);
        } else {
          setPropertyMode("new");
          setSelectedPropertyId("");
        }
      } else {
        setPropertyMode(properties.length > 0 ? "new" : "new");
        setSelectedPropertyId("");
      }

      setUnitMode("new");
      setSelectedUnitId("");
      setTenantMode("new");
      setSelectedTenantId("");
      setShowOptional(false);
    },
    [properties]
  );

  // --- File upload to Supabase Storage ---
  const uploadFile = useCallback(
    async (file: File) => {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      );
      const timestamp = Date.now();
      const safeName = sanitizeFileName(file.name);
      const path = `${userId}/contracts/${timestamp}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(path, file);
      if (uploadError) throw uploadError;
      return path;
    },
    [userId]
  );

  // --- Handle file selection ---
  const handleFileSelected = useCallback(
    (file: File) => {
      const hasConsent = typeof window !== "undefined" && localStorage.getItem(CONSENT_KEY) === "true";
      if (hasConsent) {
        dispatch({ type: "CONSENT_GIVEN", file });
      } else {
        dispatch({ type: "FILE_SELECTED", file });
      }
    },
    []
  );

  // --- DSGVO consent ---
  const handleConsent = useCallback(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(CONSENT_KEY, "true");
    }
    if (state.step === "consent") {
      dispatch({ type: "CONSENT_GIVEN", file: state.file });
    }
  }, [state]);

  // --- Upload + extract pipeline ---
  useEffect(() => {
    if (state.step !== "uploading") return;
    let cancelled = false;

    (async () => {
      try {
        const filePath = await uploadFile(state.file);
        if (cancelled) return;
        dispatch({ type: "UPLOAD_DONE", filePath });
      } catch {
        if (cancelled) return;
        setError("Fehler beim Hochladen. Bitte versuchen Sie es erneut.");
        dispatch({ type: "EXTRACT_ERROR", fallbackData: emptyLeaseData(), hint: "" });
      }
    })();

    return () => { cancelled = true; };
  }, [state.step, state.step === "uploading" ? state.file : null, uploadFile]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state.step !== "extracting") return;
    let cancelled = false;

    (async () => {
      try {
        const result = await classifyAndExtractAction(state.filePath, state.file.type);
        if (cancelled) return;

        const hash = result._hash;
        let hint: string | undefined;

        if (result.documentType === "rechnung") {
          hint = "Dies scheint eine Rechnung zu sein.";
          // Still allow manual entry as lease
          const fallback = emptyLeaseData();
          dispatch({ type: "EXTRACT_DONE", data: fallback, hash, hint });
          populateForm(fallback);
          return;
        }

        if (result.documentType === "sonstiges") {
          hint = "Dokumenttyp nicht erkannt. Daten werden trotzdem angezeigt.";
          const fallback = emptyLeaseData();
          dispatch({ type: "EXTRACT_DONE", data: fallback, hash, hint });
          populateForm(fallback);
          return;
        }

        // mietvertrag
        const leaseData = result as ExtractedLeaseData;
        dispatch({ type: "EXTRACT_DONE", data: leaseData, hash });
        populateForm(leaseData);
      } catch (err) {
        if (cancelled) return;
        const code = err instanceof Error ? err.message : "";
        const msg = ERROR_MESSAGES[code] || "Dokument konnte nicht analysiert werden. Bitte Felder manuell ausfüllen.";
        dispatch({ type: "EXTRACT_ERROR", fallbackData: emptyLeaseData(), hint: msg });
        populateForm(emptyLeaseData());
      }
    })();

    return () => { cancelled = true; };
  }, [state.step, state.step === "extracting" ? state.filePath : null, populateForm]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Focus trap ---
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isProcessing) {
        handleClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, isProcessing]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Cascade: switching property resets unit+tenant ---
  useEffect(() => {
    setUnitMode("new");
    setSelectedUnitId("");
    setTenantMode("new");
    setSelectedTenantId("");
  }, [selectedPropertyId]);

  useEffect(() => {
    setTenantMode("new");
    setSelectedTenantId("");
  }, [selectedUnitId]);

  // Auto-check tight housing market when city changes
  useEffect(() => {
    setTightHousingMarket(isTightMarket(city));
  }, [city]);

  // --- Open / Close ---
  function handleOpen() {
    setOpen(true);
    dispatch({ type: "OPEN" });
    setError("");
  }

  function handleClose() {
    if (isProcessing) return;
    setOpen(false);
    dispatch({ type: "CLOSE" });
    setError("");
    setDuplicateWarning(null);
  }

  // --- Submit ---
  async function handleSubmit() {
    dispatch({ type: "SUBMIT" });
    setError("");
    setDuplicateWarning(null);

    const formState = state as { step: "form"; file: File; filePath: string; data: ExtractedLeaseData; hash: string };

    try {
      const fd = new FormData();
      fd.set("property_mode", propertyMode);
      fd.set("unit_mode", unitMode);
      fd.set("tenant_mode", tenantMode);

      if (propertyMode === "existing") {
        fd.set("property_id", selectedPropertyId);
      } else {
        fd.set("property_name", propertyName);
        fd.set("street", street);
        fd.set("zip_code", zipCode);
        fd.set("city", city);
        fd.set("type", propertyType);
        fd.set("tight_housing_market", tightHousingMarket ? "true" : "false");
      }

      if (unitMode === "existing") {
        fd.set("unit_id", selectedUnitId);
      } else {
        fd.set("unit_name", unitName || "Hauptwohnung");
        fd.set("area_sqm", areaSqm);
        fd.set("rooms", rooms);
        fd.set("floor", floor);
        fd.set("current_rent", coldRent);
        fd.set("utilities_advance", utilitiesAdvance);
        fd.set("deposit", deposit);
      }

      if (tenantMode === "existing") {
        fd.set("tenant_id", selectedTenantId);
      } else {
        fd.set("first_name", firstName);
        fd.set("last_name", lastName);
        fd.set("contract_start", contractStart);
        fd.set("contract_end", contractEnd);
        fd.set("email", email);
        fd.set("phone", phone);
      }

      fd.set("file_path", formState.filePath);
      fd.set("file_name", formState.file.name);
      fd.set("extraction_hash", formState.hash);

      const result = await createFromLease(fd);

      if (result.error?.startsWith("DUPLICATE:")) {
        const parts = result.error.split(":");
        setDuplicateWarning({ id: parts[1], name: parts[2] });
        dispatch({ type: "SUBMIT_ERROR" });
        return;
      }

      if (result.error === "DUPLICATE_EXTRACTION") {
        setError("Dieses Dokument wurde bereits verarbeitet.");
        dispatch({ type: "SUBMIT_ERROR" });
        return;
      }

      if (result.error && result.propertyId) {
        // Partial success
        showToast("Teilweise angelegt. Einige Daten konnten nicht gespeichert werden.", "error");
        router.push(`/immobilien/${result.propertyId}`);
        handleClose();
        return;
      }

      if (result.propertyId) {
        dispatch({ type: "SUBMIT_DONE", propertyId: result.propertyId });
      } else {
        setError("Unbekannter Fehler beim Anlegen.");
        dispatch({ type: "SUBMIT_ERROR" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fehler beim Speichern.");
      dispatch({ type: "SUBMIT_ERROR" });
    }
  }

  // --- Use duplicate property ---
  function useDuplicateProperty() {
    if (!duplicateWarning) return;
    setPropertyMode("existing");
    setSelectedPropertyId(duplicateWarning.id);
    setDuplicateWarning(null);
  }

  // --- Summary text ---
  function buildSummary(): string {
    const parts: string[] = [];

    if (propertyMode === "new" && propertyName) {
      parts.push(`Immobilie "${propertyName}"`);
    } else if (propertyMode === "existing" && selectedProperty) {
      parts.push(`Immobilie "${selectedProperty.name}" (bestehend)`);
    }

    const unitLabel = unitMode === "new" ? (unitName || "Hauptwohnung") : units.find((u) => u.id === selectedUnitId)?.name;
    if (unitLabel) {
      const details = [areaSqm && `${areaSqm}m\u00B2`, coldRent && `${coldRent}\u20AC`].filter(Boolean).join(", ");
      parts.push(`Wohnung "${unitLabel}"${details ? ` (${details})` : ""}`);
    }

    if (tenantMode === "new" && (firstName || lastName)) {
      const dateStr = contractStart ? ` ab ${contractStart}` : "";
      parts.push(`Mieter ${firstName} ${lastName}${dateStr}`);
    } else if (tenantMode === "existing") {
      const t = tenants.find((t) => t.id === selectedTenantId);
      if (t) parts.push(`Mieter ${t.first_name} ${t.last_name} (bestehend)`);
    }

    if (state.step === "form" || state.step === "creating") {
      parts.push(`Dokument: ${state.file.name}`);
    }

    return parts.length > 0 ? `Es werden angelegt: ${parts.join(", ")}` : "";
  }

  // --- Extracted field helpers ---
  const formData = (state.step === "form" || state.step === "creating") ? state.data : emptyLeaseData();
  const ef = formData.extractedFields;
  const snippets = formData.snippets;
  const confidence = formData.confidence;

  // --- Render ---
  if (!open) {
    return (
      <Button onClick={handleOpen} className="w-full min-h-[48px]">
        <Upload className="mr-2 h-5 w-5" />
        Mietvertrag hochladen
      </Button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Mietvertrag hochladen"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isProcessing) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-5xl rounded-t-2xl bg-background sm:rounded-2xl max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-background px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center justify-between">
            <h2 className="text-[1.5rem] font-bold">Mietvertrag hochladen</h2>
            <button
              onClick={handleClose}
              disabled={isProcessing}
              className="flex min-h-[48px] min-w-[48px] items-center justify-center disabled:opacity-50"
              aria-label="Schlie\u00DFen"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* --- Step: Idle --- */}
          {state.step === "idle" && (
            <FileUploadZone onFileSelected={handleFileSelected} />
          )}

          {/* --- Step: DSGVO Consent --- */}
          {state.step === "consent" && (
            <div className="space-y-4">
              <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-6">
                <div className="flex gap-3">
                  <Info className="h-6 w-6 flex-shrink-0 text-primary mt-0.5" />
                  <div className="space-y-3">
                    <p className="text-base font-semibold">Datenschutzhinweis zur Dokumentenanalyse</p>
                    <p className="text-base text-muted-foreground">
                      Ihre Dokumente werden zur automatischen Texterkennung an Google gesendet.
                      Die extrahierten Daten werden nur lokal in Ihrem Konto gespeichert.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowConsentDetail((v) => !v)}
                      className="flex items-center gap-1 text-base font-medium text-primary hover:underline"
                    >
                      Was bedeutet das?
                      {showConsentDetail ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                    {showConsentDetail && (
                      <div className="rounded-lg bg-background p-4 text-base text-muted-foreground space-y-2">
                        <p>
                          Ihr Dokument wird verschl&uuml;sselt an die Google Gemini API &uuml;bertragen,
                          um Text und Daten automatisch zu erkennen.
                        </p>
                        <p>
                          Google speichert diese Daten nicht dauerhaft und verwendet sie nicht zum Training.
                          Die erkannten Daten werden ausschlie&szlig;lich in Ihrem ImmoVerwalt-Konto gespeichert.
                        </p>
                        <p>Sie k&ouml;nnen Felder auch manuell ausf&uuml;llen, falls Sie die Analyse nicht nutzen m&ouml;chten.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={handleConsent}
                  className="flex-1 min-h-[48px] text-base font-semibold"
                >
                  Verstanden
                </Button>
                <Button
                  variant="outline"
                  onClick={handleClose}
                  className="min-h-[48px] text-base"
                >
                  Abbrechen
                </Button>
              </div>
            </div>
          )}

          {/* --- Step: Uploading / Extracting --- */}
          {(state.step === "uploading" || state.step === "extracting") && (
            <div className="flex flex-col items-center gap-4 py-12">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-base font-semibold">
                {state.step === "uploading"
                  ? "Dokument wird hochgeladen..."
                  : "Dokument wird analysiert..."}
              </p>
              <p className="text-base text-muted-foreground">
                Dies kann einige Sekunden dauern.
              </p>
              {state.step === "extracting" && (
                <Button
                  variant="outline"
                  onClick={() => {
                    dispatch({ type: "EXTRACT_ERROR", fallbackData: emptyLeaseData(), hint: "Analyse abgebrochen. Bitte Felder manuell ausfüllen." });
                    populateForm(emptyLeaseData());
                  }}
                  className="min-h-[48px] text-base"
                >
                  Abbrechen &mdash; manuell ausf&uuml;llen
                </Button>
              )}
            </div>
          )}

          {/* --- Step: Form --- */}
          {(state.step === "form" || state.step === "creating") && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Document Preview - Desktop: left column, Mobile: collapsible top */}
              <div className="lg:order-1 order-first">
                {/* Mobile: collapsible */}
                <div className="lg:hidden">
                  <DocumentPreview file={state.file} />
                </div>
                {/* Desktop: always visible */}
                <div className="hidden lg:block sticky top-28">
                  <DocumentPreview file={state.file} className="[&_button]:hidden [&>div:last-child]:block" />
                  {/* Force desktop preview open */}
                  <div className="overflow-hidden rounded-xl border border-border">
                    {state.file.type === "application/pdf" ? (
                      <embed
                        src={URL.createObjectURL(state.file)}
                        type="application/pdf"
                        className="h-[600px] w-full"
                        title="Dokumentvorschau"
                      />
                    ) : state.file.type.startsWith("image/") ? (
                      <img
                        src={URL.createObjectURL(state.file)}
                        alt="Dokumentvorschau"
                        className="max-h-[600px] w-full object-contain"
                      />
                    ) : (
                      <p className="p-4 text-base text-muted-foreground">
                        Vorschau nicht verf&uuml;gbar.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Form - right column */}
              <div className="lg:order-2 space-y-6">
                {/* Hints */}
                {state.step === "form" && state.hint && (
                  <div className="rounded-xl border border-warning bg-warning/10 px-4 py-3" role="status">
                    <p className="text-base text-warning">{state.hint}</p>
                    {state.hint.includes("Rechnung") && (
                      <a
                        href="/finanzen"
                        className="mt-2 inline-block text-base font-medium text-primary underline hover:no-underline"
                      >
                        Zur Finanzen-Seite &rarr;
                      </a>
                    )}
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-urgent bg-urgent/10 px-4 py-3" role="alert">
                    <p className="text-base text-urgent">{error}</p>
                  </div>
                )}

                {/* Duplicate warning */}
                {duplicateWarning && (
                  <div className="rounded-xl border-2 border-warning bg-warning/10 p-4 space-y-3" role="alert">
                    <p className="text-base font-semibold text-warning">
                      M&ouml;glicherweise existiert diese Immobilie bereits: &bdquo;{duplicateWarning.name}&ldquo;
                    </p>
                    <Button
                      variant="outline"
                      onClick={useDuplicateProperty}
                      className="min-h-[48px] text-base"
                    >
                      <Building2 className="mr-2 h-5 w-5" />
                      Bestehende Immobilie verwenden
                    </Button>
                  </div>
                )}

                {/* ===== Section 1: Immobilie ===== */}
                <fieldset className="space-y-4">
                  <legend className="sticky top-0 z-[5] w-full bg-background py-2 text-lg font-bold border-b border-border mb-2">
                    Immobilie
                  </legend>

                  {properties.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => { setPropertyMode("new"); setSelectedPropertyId(""); }}
                        className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                          propertyMode === "new"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                        aria-pressed={propertyMode === "new"}
                      >
                        Neue Immobilie anlegen
                      </button>
                      <button
                        type="button"
                        onClick={() => setPropertyMode("existing")}
                        className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                          propertyMode === "existing"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                        aria-pressed={propertyMode === "existing"}
                      >
                        Bestehende verwenden
                      </button>
                    </div>
                  )}

                  {propertyMode === "existing" ? (
                    <div>
                      <Label htmlFor="lease-property-select" className="text-base font-semibold">
                        Immobilie ausw&auml;hlen
                      </Label>
                      <select
                        id="lease-property-select"
                        value={selectedPropertyId}
                        onChange={(e) => setSelectedPropertyId(e.target.value)}
                        className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                      >
                        <option value="">Bitte w&auml;hlen...</option>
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
                      <ExtractedField fieldName="propertyName" extractedFields={ef} snippet={snippets.propertyName} confidence={confidence.propertyName}>
                        <Label htmlFor="lease-prop-name" className="text-base font-semibold">
                          Bezeichnung
                        </Label>
                        <Input
                          id="lease-prop-name"
                          value={propertyName}
                          onChange={(e) => setPropertyName(e.target.value)}
                          placeholder="z.B. Musterstra\u00DFe 1, Berlin"
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <ExtractedField fieldName="street" extractedFields={ef} snippet={snippets.street} confidence={confidence.street}>
                        <Label htmlFor="lease-street" className="text-base font-semibold">
                          Stra&szlig;e
                        </Label>
                        <Input
                          id="lease-street"
                          value={street}
                          onChange={(e) => setStreet(e.target.value)}
                          required
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <div className="grid grid-cols-3 gap-3">
                        <ExtractedField fieldName="zipCode" extractedFields={ef} snippet={snippets.zipCode} confidence={confidence.zipCode}>
                          <Label htmlFor="lease-zip" className="text-base font-semibold">
                            PLZ
                          </Label>
                          <Input
                            id="lease-zip"
                            value={zipCode}
                            onChange={(e) => setZipCode(e.target.value)}
                            required
                            maxLength={5}
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </ExtractedField>

                        <div className="col-span-2">
                          <ExtractedField fieldName="city" extractedFields={ef} snippet={snippets.city} confidence={confidence.city}>
                            <Label htmlFor="lease-city" className="text-base font-semibold">
                              Ort
                            </Label>
                            <Input
                              id="lease-city"
                              value={city}
                              onChange={(e) => setCity(e.target.value)}
                              required
                              className="mt-1 min-h-[48px] text-base"
                            />
                          </ExtractedField>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="lease-type" className="text-base font-semibold">
                          Typ
                        </Label>
                        <select
                          id="lease-type"
                          value={propertyType}
                          onChange={(e) => setPropertyType(e.target.value)}
                          className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                        >
                          {propertyTypes.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </fieldset>

                {/* ===== Section 2: Wohnung ===== */}
                <fieldset className="space-y-4">
                  <legend className="sticky top-0 z-[5] w-full bg-background py-2 text-lg font-bold border-b border-border mb-2">
                    Wohnung
                  </legend>

                  {propertyMode === "existing" && units.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => { setUnitMode("new"); setSelectedUnitId(""); }}
                        className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                          unitMode === "new"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                        aria-pressed={unitMode === "new"}
                      >
                        Neue Wohnung
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnitMode("existing")}
                        className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                          unitMode === "existing"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                        aria-pressed={unitMode === "existing"}
                      >
                        Bestehende Wohnung
                      </button>
                    </div>
                  )}

                  {unitMode === "existing" && units.length > 0 ? (
                    <div>
                      <Label htmlFor="lease-unit-select" className="text-base font-semibold">
                        Wohnung ausw&auml;hlen
                      </Label>
                      <select
                        id="lease-unit-select"
                        value={selectedUnitId}
                        onChange={(e) => setSelectedUnitId(e.target.value)}
                        className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                      >
                        <option value="">Bitte w&auml;hlen...</option>
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <ExtractedField fieldName="unitName" extractedFields={ef} snippet={snippets.unitName} confidence={confidence.unitName}>
                        <Label htmlFor="lease-unit-name" className="text-base font-semibold">
                          Bezeichnung
                        </Label>
                        <Input
                          id="lease-unit-name"
                          value={unitName}
                          onChange={(e) => setUnitName(e.target.value)}
                          placeholder="z.B. Wohnung EG links"
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <div className="grid grid-cols-2 gap-3">
                        <ExtractedField fieldName="areaSqm" extractedFields={ef} snippet={snippets.areaSqm} confidence={confidence.areaSqm}>
                          <Label htmlFor="lease-area" className="text-base font-semibold">
                            Fl&auml;che (m&sup2;)
                          </Label>
                          <Input
                            id="lease-area"
                            type="number"
                            step="0.01"
                            min="0"
                            value={areaSqm}
                            onChange={(e) => setAreaSqm(e.target.value)}
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </ExtractedField>

                        <ExtractedField fieldName="rooms" extractedFields={ef} snippet={snippets.rooms} confidence={confidence.rooms}>
                          <Label htmlFor="lease-rooms" className="text-base font-semibold">
                            Zimmer
                          </Label>
                          <Input
                            id="lease-rooms"
                            type="number"
                            step="0.5"
                            min="1"
                            value={rooms}
                            onChange={(e) => setRooms(e.target.value)}
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </ExtractedField>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <ExtractedField fieldName="floor" extractedFields={ef} snippet={snippets.floor} confidence={confidence.floor}>
                          <Label htmlFor="lease-floor" className="text-base font-semibold">
                            Stockwerk
                          </Label>
                          <Input
                            id="lease-floor"
                            type="number"
                            value={floor}
                            onChange={(e) => setFloor(e.target.value)}
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </ExtractedField>

                        <ExtractedField fieldName="coldRent" extractedFields={ef} snippet={snippets.coldRent} confidence={confidence.coldRent}>
                          <Label htmlFor="lease-rent" className="text-base font-semibold">
                            Kaltmiete (&euro;)
                          </Label>
                          <Input
                            id="lease-rent"
                            type="number"
                            step="0.01"
                            min="0"
                            value={coldRent}
                            onChange={(e) => setColdRent(e.target.value)}
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </ExtractedField>
                      </div>
                    </div>
                  )}
                </fieldset>

                {/* ===== Section 3: Mieter ===== */}
                <fieldset className="space-y-4">
                  <legend className="sticky top-0 z-[5] w-full bg-background py-2 text-lg font-bold border-b border-border mb-2">
                    Mieter
                  </legend>

                  {unitMode === "existing" && selectedUnitId && tenants.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => { setTenantMode("new"); setSelectedTenantId(""); }}
                        className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                          tenantMode === "new"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                        aria-pressed={tenantMode === "new"}
                      >
                        Neuer Mieter
                      </button>
                      <button
                        type="button"
                        onClick={() => setTenantMode("existing")}
                        className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-medium transition-colors ${
                          tenantMode === "existing"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/50"
                        }`}
                        aria-pressed={tenantMode === "existing"}
                      >
                        Bestehender Mieter
                      </button>
                    </div>
                  )}

                  {tenantMode === "existing" && tenants.length > 0 ? (
                    <div>
                      <Label htmlFor="lease-tenant-select" className="text-base font-semibold">
                        Mieter ausw&auml;hlen
                      </Label>
                      <select
                        id="lease-tenant-select"
                        value={selectedTenantId}
                        onChange={(e) => setSelectedTenantId(e.target.value)}
                        className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                      >
                        <option value="">Bitte w&auml;hlen...</option>
                        {tenants.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.first_name} {t.last_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <ExtractedField fieldName="tenantFirstName" extractedFields={ef} snippet={snippets.tenantFirstName} confidence={confidence.tenantFirstName}>
                          <Label htmlFor="lease-firstname" className="text-base font-semibold">
                            Vorname
                          </Label>
                          <Input
                            id="lease-firstname"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            required
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </ExtractedField>

                        <ExtractedField fieldName="tenantLastName" extractedFields={ef} snippet={snippets.tenantLastName} confidence={confidence.tenantLastName}>
                          <Label htmlFor="lease-lastname" className="text-base font-semibold">
                            Nachname
                          </Label>
                          <Input
                            id="lease-lastname"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            required
                            className="mt-1 min-h-[48px] text-base"
                          />
                        </ExtractedField>
                      </div>

                      <ExtractedField fieldName="contractStart" extractedFields={ef} snippet={snippets.contractStart} confidence={confidence.contractStart}>
                        <Label htmlFor="lease-start" className="text-base font-semibold">
                          Mietbeginn
                        </Label>
                        <Input
                          id="lease-start"
                          type="date"
                          value={contractStart}
                          onChange={(e) => setContractStart(e.target.value)}
                          required
                          className="mt-1 min-h-[48px] text-base"
                        />
                        <p className="mt-1 text-base text-muted-foreground">
                          Wird auch als Einzugsdatum verwendet.
                        </p>
                      </ExtractedField>

                      <ExtractedField fieldName="utilitiesAdvance" extractedFields={ef} snippet={snippets.utilitiesAdvance} confidence={confidence.utilitiesAdvance}>
                        <Label htmlFor="lease-utilities" className="text-base font-semibold">
                          NK-Vorauszahlung (&euro;)
                        </Label>
                        <Input
                          id="lease-utilities"
                          type="number"
                          step="0.01"
                          min="0"
                          value={utilitiesAdvance}
                          onChange={(e) => setUtilitiesAdvance(e.target.value)}
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>
                    </div>
                  )}
                </fieldset>

                {/* ===== Section 4: Optionale Felder ===== */}
                <fieldset className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setShowOptional((v) => !v)}
                    className="sticky top-0 z-[5] flex w-full items-center justify-between bg-background py-2 text-lg font-bold border-b border-border"
                    aria-expanded={showOptional}
                  >
                    <span>Optionale Felder</span>
                    {showOptional ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                  </button>

                  {showOptional && (
                    <div className="space-y-3">
                      <ExtractedField fieldName="deposit" extractedFields={ef} snippet={snippets.deposit} confidence={confidence.deposit}>
                        <Label htmlFor="lease-deposit" className="text-base font-semibold">
                          Kaution (&euro;)
                        </Label>
                        <Input
                          id="lease-deposit"
                          type="number"
                          step="0.01"
                          min="0"
                          value={deposit}
                          onChange={(e) => setDeposit(e.target.value)}
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <ExtractedField fieldName="contractEnd" extractedFields={ef} snippet={snippets.contractEnd} confidence={confidence.contractEnd}>
                        <Label htmlFor="lease-end" className="text-base font-semibold">
                          Vertragsende
                        </Label>
                        <Input
                          id="lease-end"
                          type="date"
                          value={contractEnd}
                          onChange={(e) => setContractEnd(e.target.value)}
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <ExtractedField fieldName="email" extractedFields={ef} snippet={snippets.email} confidence={confidence.email}>
                        <Label htmlFor="lease-email" className="text-base font-semibold">
                          E-Mail
                        </Label>
                        <Input
                          id="lease-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <ExtractedField fieldName="phone" extractedFields={ef} snippet={snippets.phone} confidence={confidence.phone}>
                        <Label htmlFor="lease-phone" className="text-base font-semibold">
                          Telefon
                        </Label>
                        <Input
                          id="lease-phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <ExtractedField fieldName="noticePeriod" extractedFields={ef} snippet={snippets.noticePeriod} confidence={confidence.noticePeriod}>
                        <Label htmlFor="lease-notice" className="text-base font-semibold">
                          K&uuml;ndigungsfrist
                        </Label>
                        <Input
                          id="lease-notice"
                          value={noticePeriod}
                          onChange={(e) => setNoticePeriod(e.target.value)}
                          placeholder="z.B. 3 Monate"
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </ExtractedField>

                      <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
                        <Label className="text-base font-semibold">
                          Angespannter Wohnungsmarkt
                        </Label>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={tightHousingMarket}
                          aria-label="Angespannter Wohnungsmarkt"
                          onClick={() => setTightHousingMarket(!tightHousingMarket)}
                          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                            tightHousingMarket ? "bg-success" : "bg-muted-foreground/30"
                          }`}
                        >
                          <span
                            className={`inline-block h-6 w-6 rounded-full bg-white shadow-md transition-transform ${
                              tightHousingMarket ? "translate-x-7" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </fieldset>

                {/* ===== Section 5: Zusammenfassung ===== */}
                <fieldset className="space-y-4">
                  <legend className="sticky top-0 z-[5] w-full bg-background py-2 text-lg font-bold border-b border-border mb-2">
                    Zusammenfassung
                  </legend>

                  <div className="rounded-xl border border-border bg-muted/30 p-4">
                    <p className="text-base">{buildSummary() || "Bitte f\u00FCllen Sie die Felder oben aus."}</p>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={handleSubmit}
                      disabled={state.step === "creating"}
                      className="flex-1 min-h-[48px] text-base font-semibold"
                    >
                      {state.step === "creating" ? (
                        <>
                          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                          Wird angelegt...
                        </>
                      ) : (
                        "Alles anlegen"
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleClose}
                      disabled={state.step === "creating"}
                      className="min-h-[48px] text-base"
                    >
                      Abbrechen
                    </Button>
                  </div>
                </fieldset>
              </div>
            </div>
          )}

          {/* --- Step: Success --- */}
          {state.step === "success" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
                <Building2 className="h-8 w-8 text-success" />
              </div>
              <p className="text-lg font-bold">Erfolgreich angelegt!</p>
              <p className="text-base text-muted-foreground text-center">
                Immobilie, Wohnung und Mieter wurden erfolgreich erstellt.
              </p>
              <div className="flex gap-3">
                <Button
                  onClick={() => router.push(`/immobilien/${state.propertyId}`)}
                  className="min-h-[48px] text-base font-semibold"
                >
                  Zur Immobilie
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    dispatch({ type: "OPEN" });
                    setError("");
                    setDuplicateWarning(null);
                  }}
                  className="min-h-[48px] text-base"
                >
                  Noch ein Dokument hochladen
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
