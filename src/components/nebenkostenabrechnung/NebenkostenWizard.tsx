"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { FileText, AlertTriangle, ChevronRight, ChevronLeft, Download, X, Loader2 } from "lucide-react";
import { useToast } from "@/components/shared/Toast";
import { TenantShareCard } from "./TenantShareCard";
import type { NebenkostenResult } from "@/lib/data/nebenkosten";

type Props = {
  propertyId: string;
  propertyName: string;
};

export function NebenkostenWizard({ propertyId, propertyName }: Props) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [year, setYear] = useState(new Date().getFullYear() - 1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<NebenkostenResult | null>(null);
  const { showToast } = useToast();

  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const trapFocus = useCallback((e: KeyboardEvent) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    document.addEventListener("keydown", trapFocus);
    // Focus the dialog on open
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", trapFocus);
      triggerRef.current?.focus();
    };
  }, [open, trapFocus]);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 1 - i);

  async function handleCalculate() {
    setLoading(true);
    try {
      const res = await fetch(`/api/nebenkosten?propertyId=${propertyId}&year=${year}`);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setResult(data);
      setStep(2);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fehler bei Berechnung", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadPDF() {
    if (!result) return;
    try {
      const { generateNebenkostenReport } = await import("@/lib/pdf/nebenkosten-report");
      const doc = generateNebenkostenReport(result);
      doc.save(`Nebenkostenabrechnung_${propertyName}_${year}.pdf`);
      showToast("PDF wurde heruntergeladen");
    } catch {
      showToast("Fehler beim PDF-Export", "error");
    }
  }

  function handleClose() {
    setOpen(false);
    setStep(1);
    setResult(null);
  }

  return (
    <>
      <button
        ref={triggerRef}
        onClick={() => setOpen(true)}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-primary px-4 py-3 text-base font-semibold text-primary transition-colors hover:bg-primary/5"
      >
        <FileText className="h-5 w-5" />
        Jahresabrechnung erstellen
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label={`Nebenkostenabrechnung – Schritt ${step} von 2`}
          onKeyDown={(e) => { if (e.key === "Escape") handleClose(); }}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl max-h-[90vh] overflow-y-auto outline-none"
          >
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">
                {step === 1 ? "Jahr auswählen" : "Vorschau"}
              </h2>
              <button onClick={handleClose} className="flex min-h-[48px] min-w-[48px] items-center justify-center" aria-label="Schließen">
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Step indicator */}
            <div className="mb-4 flex gap-2" role="group" aria-label={`Schritt ${step} von 2`}>
              <div className={`h-1.5 flex-1 rounded-full ${step >= 1 ? "bg-primary" : "bg-muted"}`} aria-hidden="true" />
              <div className={`h-1.5 flex-1 rounded-full ${step >= 2 ? "bg-primary" : "bg-muted"}`} aria-hidden="true" />
            </div>

            {/* STEP 1: Select year */}
            {step === 1 && (
              <div className="space-y-4">
                <p className="text-base text-muted-foreground">
                  Wählen Sie das Abrechnungsjahr für <strong>{propertyName}</strong>.
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {yearOptions.map(y => (
                    <button
                      key={y}
                      onClick={() => setYear(y)}
                      className={`min-h-[56px] rounded-xl border-2 text-lg font-semibold transition-all ${
                        year === y
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40"
                      }`}
                      aria-pressed={year === y}
                    >
                      {y}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleCalculate}
                  disabled={loading}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground"
                >
                  {loading ? (
                    <><Loader2 className="h-5 w-5 animate-spin" /> Wird berechnet...</>
                  ) : (
                    <>Berechnen <ChevronRight className="h-5 w-5" /></>
                  )}
                </button>
              </div>
            )}

            {/* STEP 2: Preview results */}
            {step === 2 && result && (
              <div className="space-y-4">
                {/* Warnings */}
                {result.warnings.length > 0 && (
                  <div className="rounded-xl border border-warning bg-warning/10 p-3">
                    <div className="mb-1 flex items-center gap-2 font-semibold text-warning">
                      <AlertTriangle className="h-5 w-5" />
                      Hinweise
                    </div>
                    <ul className="ml-7 list-disc text-base">
                      {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}

                {/* Summary */}
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-sm text-muted-foreground">Umlagefähige Gesamtkosten {result.year}</div>
                  <div className="text-[1.5rem] font-extrabold">
                    {result.totalRecoverableCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €
                  </div>
                  <div className="mt-2 text-sm text-muted-foreground">
                    {result.costsByCategory.length} Kostenarten · {result.totalPropertyArea} m² Gesamtfläche
                  </div>
                </div>

                {/* Per-category breakdown */}
                <div className="space-y-1">
                  {result.costsByCategory.map(cat => (
                    <div key={cat.category} className="flex items-center justify-between rounded-lg px-3 py-2 text-base odd:bg-muted/30">
                      <span>{cat.label}</span>
                      <span className="font-semibold">{cat.total.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €</span>
                    </div>
                  ))}
                </div>

                {/* Tenant shares */}
                {result.tenantShares.length > 0 ? (
                  <div>
                    <div className="mb-2 text-sm font-semibold tracking-widest text-muted-foreground">
                      PRO MIETER
                    </div>
                    <div className="space-y-3">
                      {result.tenantShares.map(share => (
                        <TenantShareCard key={share.tenant.id} share={share} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border-2 border-dashed border-border p-4 text-center text-muted-foreground">
                    Keine Mieter im Abrechnungszeitraum gefunden.
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setStep(1)}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-base font-semibold"
                  >
                    <ChevronLeft className="h-5 w-5" /> Zurück
                  </button>
                  <button
                    onClick={handleDownloadPDF}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground"
                  >
                    <Download className="h-5 w-5" /> PDF Export
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
