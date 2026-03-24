"use client";

import { useState, useRef } from "react";
import { FileUp, X, Loader2, AlertTriangle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserClient } from "@supabase/ssr";
import { FileUploadZone } from "@/components/shared/FileUploadZone";
import { ExtractedField } from "@/components/shared/ExtractedField";
import { classifyAndExtractAction } from "@/app/extraction/actions";
import { createExpenseFromInvoice } from "@/app/finanzen/actions";
import { useToast } from "@/components/shared/Toast";
import { CATEGORIES } from "@/components/finanzen/CategoryGrid";
import type { ExtractedInvoiceData } from "@/lib/document-extract";
import type { ExpenseCategory } from "@/types/database";

interface InvoiceUploadDialogProps {
  properties: Array<{ id: string; name: string }>;
  userId: string;
}

type DialogStep = "upload" | "uploading" | "extracting" | "form";

const ERROR_MESSAGES: Record<string, string> = {
  NO_API_KEY: "Automatische Erkennung nicht verfügbar.",
  RATE_LIMIT: "Tageslimit erreicht. Bitte Felder manuell ausfüllen.",
  TIMEOUT: "Analyse hat zu lange gedauert. Bitte Felder manuell ausfüllen.",
  "429": "Server ist ausgelastet. Bitte Felder manuell ausfüllen.",
};

export function InvoiceUploadDialog({ properties, userId }: InvoiceUploadDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<DialogStep>("upload");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [filePath, setFilePath] = useState("");
  const [fileName, setFileName] = useState("");
  const [extracted, setExtracted] = useState<ExtractedInvoiceData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isRecoverable, setIsRecoverable] = useState(false);
  const abortRef = useRef(false);
  const { showToast } = useToast();

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  function resetAndClose() {
    setOpen(false);
    setStep("upload");
    setError("");
    setHint("");
    setFilePath("");
    setFileName("");
    setExtracted(null);
    setIsRecoverable(false);
    abortRef.current = false;
  }

  function showDsgvoIfNeeded(): boolean {
    if (typeof window === "undefined") return false;
    if (localStorage.getItem("immoverwalt_ai_consent") === "true") return true;
    const ok = window.confirm(
      "Ihre Dokumente werden zur automatischen Texterkennung an Google gesendet, " +
      "um die Daten auszulesen. Die Dokumente werden dort nicht dauerhaft gespeichert.\n\n" +
      "Klicken Sie OK, um fortzufahren."
    );
    if (ok) localStorage.setItem("immoverwalt_ai_consent", "true");
    return ok;
  }

  async function handleFileSelected(file: File) {
    if (!showDsgvoIfNeeded()) return;

    setError("");
    setHint("");
    setStep("uploading");

    try {
      // Upload to Supabase Storage
      const sanitized = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${userId}/receipts/${Date.now()}-${sanitized}`;
      const { error: uploadErr } = await supabase.storage.from("documents").upload(path, file);
      if (uploadErr) throw uploadErr;

      setFilePath(path);
      setFileName(file.name);

      if (abortRef.current) return;
      setStep("extracting");

      // AI extraction
      const result = await classifyAndExtractAction(path, file.type);

      if (abortRef.current) return;

      if (result.documentType === "mietvertrag") {
        setHint("Dies scheint ein Mietvertrag zu sein. Auf der Immobilien-Seite können Sie Mietverträge hochladen und Mieter anlegen.");
        setStep("form");
        return;
      }

      if (result.documentType === "sonstiges") {
        setHint("Dokumenttyp nicht erkannt. Als Rechnung behandeln?");
      }

      if (result.documentType === "rechnung") {
        setExtracted(result as ExtractedInvoiceData);
        if (result.invoiceIsRecoverable) setIsRecoverable(true);
      }

      setStep("form");
    } catch (err) {
      if (abortRef.current) return;
      const msg = err instanceof Error ? err.message : String(err);
      const mapped = ERROR_MESSAGES[msg] ?? "Erkennung fehlgeschlagen. Bitte Felder manuell ausfüllen.";
      setError(mapped);
      setStep("form");
    }
  }

  function handleCancel() {
    abortRef.current = true;
    resetAndClose();
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      await createExpenseFromInvoice(formData);
      resetAndClose();
      showToast("Rechnung wurde als Ausgabe erfasst");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fehler beim Speichern", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const isBlocked = step === "uploading" || step === "extracting";
  const ef = extracted?.extractedFields ?? [];
  const sn = extracted?.snippets ?? {};
  const co = extracted?.confidence ?? {};

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline" className="w-full min-h-[48px]">
        <FileUp className="mr-2 h-5 w-5" />
        Rechnung hochladen
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Rechnung hochladen"
          onKeyDown={(e) => { if (e.key === "Escape" && !isBlocked) resetAndClose(); }}
        >
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Rechnung hochladen</h2>
              <button
                onClick={isBlocked ? undefined : resetAndClose}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center"
                aria-label="Schließen"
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

                <form onSubmit={handleSubmit} className="space-y-4">
                  <input type="hidden" name="file_path" value={filePath} />
                  <input type="hidden" name="file_name" value={fileName} />
                  <input type="hidden" name="is_recoverable" value={isRecoverable ? "on" : ""} />

                  <div>
                    <Label htmlFor="inv-title" className="text-base font-semibold">Titel</Label>
                    <Input
                      id="inv-title"
                      name="title"
                      required
                      defaultValue={extracted?.invoiceTitle || fileName.replace(/\.[^.]+$/, "") || ""}
                      placeholder="z.B. Heizungswartung 2024"
                      className="mt-1 min-h-[48px] text-base"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <ExtractedField fieldName="invoiceAmount" snippet={sn.invoiceAmount} confidence={co.invoiceAmount} extractedFields={ef}>
                      <div>
                        <Label htmlFor="inv-amount" className="text-base font-semibold">Betrag (EUR)</Label>
                        <Input
                          id="inv-amount"
                          name="amount"
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          defaultValue={extracted?.invoiceAmount ?? ""}
                          placeholder="0,00"
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </div>
                    </ExtractedField>

                    <ExtractedField fieldName="invoiceDate" snippet={sn.invoiceDate} confidence={co.invoiceDate} extractedFields={ef}>
                      <div>
                        <Label htmlFor="inv-date" className="text-base font-semibold">Datum</Label>
                        <Input
                          id="inv-date"
                          name="expense_date"
                          type="date"
                          required
                          defaultValue={extracted?.invoiceDate || new Date().toISOString().slice(0, 10)}
                          className="mt-1 min-h-[48px] text-base"
                        />
                      </div>
                    </ExtractedField>
                  </div>

                  <div>
                    <Label htmlFor="inv-desc" className="text-base font-semibold">Beschreibung (optional)</Label>
                    <Input
                      id="inv-desc"
                      name="description"
                      defaultValue={extracted?.invoiceDescription ?? ""}
                      placeholder="Zusätzliche Informationen"
                      className="mt-1 min-h-[48px] text-base"
                    />
                  </div>

                  <div>
                    <Label htmlFor="inv-category" className="text-base font-semibold">Kategorie</Label>
                    <select
                      id="inv-category"
                      name="category"
                      defaultValue={extracted?.invoiceCategory || "other"}
                      className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="inv-property" className="text-base font-semibold">Immobilie (optional)</Label>
                    <select
                      id="inv-property"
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
                    <Label className="text-base font-semibold">Umlagefähig</Label>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isRecoverable}
                      aria-label="Umlagefähig"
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
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetAndClose}
                      className="flex-1 min-h-[48px] text-base"
                    >
                      Abbrechen
                    </Button>
                    <Button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 min-h-[48px] text-base font-semibold"
                    >
                      {submitting ? "Wird gespeichert..." : "Ausgabe speichern"}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
