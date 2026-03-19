"use client";

import { useReducer, useEffect, useCallback, useRef, useMemo } from "react";
import {
  X,
  Calculator,
  Lightbulb,
  Check,
  AlertTriangle,
  Info,
  ChevronDown,
  XCircle,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LegalTooltip } from "@/components/shared/LegalTooltip";
import {
  createRentIncrease,
  saveHistoricalIncrease,
} from "@/app/mieterhohung/actions";
import {
  calculateConstraints,
  calculateModernisierungUmlage,
  calculateModernisierungDate,
  checkModernisierungSqmCap,
  type RentIncreaseConstraints,
} from "@/lib/rent-increase-validation";
// W14: Import type from data module instead of re-defining
import type {
  UnitForRentIncrease,
  UnitHistoryEntry,
} from "@/lib/data/rent-increases";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  units: UnitForRentIncrease[];
  unitHistoryMap: Record<string, UnitHistoryEntry>;
};

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const legalBasisOptions = [
  { value: "mietspiegel", label: "Mietspiegel (§ 558c BGB)" },
  { value: "gutachten", label: "Sachverständigengutachten (§ 558a BGB)" },
  {
    value: "vergleichswohnungen",
    label: "Vergleichswohnungen (§ 558a BGB)",
  },
  { value: "modernisierung", label: "Modernisierungsumlage (§ 559 BGB)" },
];

const STEP_LABELS = [
  "Wohnung & Mieter",
  "Rechtsgrundlage",
  "Beträge & Datum",
  "Zusammenfassung",
];

// ---------------------------------------------------------------------------
// K6: State managed via useReducer instead of 20+ useState calls
// ---------------------------------------------------------------------------

type HistoryAnswer = "over3years" | "never" | "unsure" | "within3years" | "";

type WizardState = {
  open: boolean;
  step: 1 | 2 | 3 | 4; // K5: 4-step wizard
  loading: boolean;
  error: string;
  // Step 1
  selectedUnit: UnitForRentIncrease | null;
  selectedTenantId: string;
  // Step 2
  legalBasis: string;
  historyAnswer: HistoryAnswer;
  historicalDate: string;
  historicalOldRent: string;
  historicalNewRent: string;
  // Step 3
  newRent: string;
  increaseDate: string;
  modernisierungCosts: string;
  modernisierungDescription: string;
  modernisierungCompleted: boolean | null;
  // Step 4
  confirmKappungsOverride: boolean;
  confirmHistoryUncertain: boolean;
  confirmModernisierung: boolean;
};

const initialState: WizardState = {
  open: false,
  step: 1,
  loading: false,
  error: "",
  selectedUnit: null,
  selectedTenantId: "",
  legalBasis: "",
  historyAnswer: "",
  historicalDate: "",
  historicalOldRent: "",
  historicalNewRent: "",
  newRent: "",
  increaseDate: "",
  modernisierungCosts: "",
  modernisierungDescription: "",
  modernisierungCompleted: null,
  confirmKappungsOverride: false,
  confirmHistoryUncertain: false,
  confirmModernisierung: false,
};

type WizardAction =
  | { type: "RESET" }
  | { type: "OPEN" }
  | { type: "SET"; field: keyof WizardState; value: unknown }
  | {
      type: "SET_UNIT";
      unit: UnitForRentIncrease | null;
      tenantId: string;
    }
  | { type: "SET_LEGAL_BASIS"; value: string } // W2: resets dependent state
  | { type: "SET_LOADING"; value: boolean }
  | { type: "SET_ERROR"; value: string };

function wizardReducer(
  state: WizardState,
  action: WizardAction
): WizardState {
  switch (action.type) {
    case "RESET":
      return initialState;
    case "OPEN":
      return { ...initialState, open: true };
    case "SET":
      return { ...state, [action.field]: action.value };
    case "SET_UNIT":
      return {
        ...state,
        selectedUnit: action.unit,
        selectedTenantId: action.tenantId,
      };
    case "SET_LEGAL_BASIS":
      // W2: Reset dependent state when legal basis changes
      return {
        ...state,
        legalBasis: action.value,
        newRent: "",
        increaseDate: "",
        modernisierungCosts: "",
        modernisierungDescription: "",
        modernisierungCompleted: null,
        confirmKappungsOverride: false,
        confirmModernisierung: false,
      };
    case "SET_LOADING":
      return { ...state, loading: action.value };
    case "SET_ERROR":
      return { ...state, error: action.value };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function RentIncreaseWizard({ units, unitHistoryMap }: Props) {
  // K6: Single useReducer instead of 20+ useState calls
  const [state, dispatch] = useReducer(wizardReducer, initialState);
  const {
    open,
    step,
    loading,
    error,
    selectedUnit,
    selectedTenantId,
    legalBasis,
    historyAnswer,
    historicalDate,
    historicalOldRent,
    historicalNewRent,
    newRent,
    increaseDate,
    modernisierungCosts,
    modernisierungDescription,
    modernisierungCompleted,
    confirmKappungsOverride,
    confirmHistoryUncertain,
    confirmModernisierung,
  } = state;

  // Refs for focus management
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // ---------------------------------------------------------------------------
  // Derived / computed values
  // ---------------------------------------------------------------------------

  const unitHistory = selectedUnit
    ? unitHistoryMap[selectedUnit.id] ?? null
    : null;
  const currentRent = selectedUnit?.current_rent ?? 0;
  const isModernisierung = legalBasis === "modernisierung";

  // W3: Use selected tenant's contractStart, not first tenant's
  const selectedTenant = selectedUnit?.tenants.find(
    (t) => t.id === selectedTenantId
  );
  const contractStart = selectedTenant?.contract_start ?? null;

  // W6: Inject historical data into increases for client-side calculation
  const increasesWithHistorical = useMemo(() => {
    const base = unitHistory?.increases ?? [];
    if (
      historyAnswer === "within3years" &&
      historicalDate &&
      historicalOldRent &&
      historicalNewRent
    ) {
      return [
        ...base,
        {
          old_rent: Number(historicalOldRent),
          new_rent: Number(historicalNewRent),
          increase_date: historicalDate,
          status: "historical" as const,
          legal_basis: null,
          tenant_id: selectedTenantId,
        },
      ];
    }
    return base;
  }, [
    unitHistory?.increases,
    historyAnswer,
    historicalDate,
    historicalOldRent,
    historicalNewRent,
    selectedTenantId,
  ]);

  // W9: Constraints calculation with useMemo
  const constraints = useMemo<RentIncreaseConstraints | null>(() => {
    if (!selectedUnit || !unitHistory || isModernisierung) return null;
    return calculateConstraints({
      currentRent,
      tightHousingMarket: unitHistory.tightHousingMarket,
      increases: increasesWithHistorical,
      currentTenantId: selectedTenantId || undefined,
      lastIncreaseDate: unitHistory.lastIncreaseDate,
      contractStart, // W3: per selected tenant
    });
  }, [
    selectedUnit,
    unitHistory,
    isModernisierung,
    currentRent,
    increasesWithHistorical,
    selectedTenantId,
    contractStart,
  ]);

  // Computed rent values
  const increase = Number(newRent) - currentRent;
  const increasePercent =
    currentRent > 0 ? ((increase / currentRent) * 100).toFixed(1) : "0";
  const exceedsLimit = constraints
    ? Number(newRent) > constraints.maxNewRent
    : false;

  // Pending increase check (Decision E14)
  const pendingIncrease = unitHistory?.increases.find(
    (i) => i.status === "planned" || i.status === "sent"
  );

  // Discrepancy check (Decision E9)
  const hasDiscrepancy =
    historyAnswer === "within3years" &&
    historicalNewRent !== "" &&
    Number(historicalNewRent) !== currentRent;

  // K7: Modernisierung sqm cap check
  const modernisierungUmlage =
    isModernisierung && Number(modernisierungCosts) > 0
      ? calculateModernisierungUmlage(Number(modernisierungCosts))
      : 0;
  const sqmCapResult = useMemo(() => {
    if (
      !isModernisierung ||
      !selectedUnit?.area_sqm ||
      modernisierungUmlage <= 0
    )
      return null;
    const rentPerSqm = currentRent / selectedUnit.area_sqm;
    return checkModernisierungSqmCap(
      modernisierungUmlage,
      selectedUnit.area_sqm,
      rentPerSqm
    );
  }, [isModernisierung, selectedUnit?.area_sqm, modernisierungUmlage, currentRent]);

  // Step navigation helpers
  const canProceedStep1 =
    !!selectedTenantId && currentRent > 0 && !pendingIncrease;

  const canProceedStep2 =
    !!legalBasis &&
    !pendingIncrease &&
    (unitHistory?.hasHistory || historyAnswer !== "");

  // ---------------------------------------------------------------------------
  // Focus management
  // ---------------------------------------------------------------------------

  const trapFocus = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      dispatch({ type: "RESET" });
      return;
    }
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
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", trapFocus);
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", trapFocus);
      triggerRef.current?.focus();
    };
  }, [open, trapFocus]);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  function handleUnitChange(unitId: string) {
    const unit = units.find((u) => u.id === unitId) ?? null;
    dispatch({
      type: "SET_UNIT",
      unit,
      tenantId: unit?.tenants[0]?.id ?? "",
    });
  }

  function resetAndClose() {
    dispatch({ type: "RESET" });
  }

  async function handleSubmit() {
    dispatch({ type: "SET_LOADING", value: true });
    dispatch({ type: "SET_ERROR", value: "" });
    try {
      // Save historical increase if user entered one (Decision E1)
      if (
        historyAnswer === "within3years" &&
        historicalDate &&
        historicalOldRent &&
        historicalNewRent
      ) {
        const histFormData = new FormData();
        histFormData.set("unit_id", selectedUnit!.id);
        histFormData.set("tenant_id", selectedTenantId);
        histFormData.set("old_rent", historicalOldRent);
        histFormData.set("new_rent", historicalNewRent);
        histFormData.set("increase_date", historicalDate);
        await saveHistoricalIncrease(histFormData);
      }

      // Create the rent increase
      const formData = new FormData();
      formData.set("unit_id", selectedUnit!.id);
      formData.set("tenant_id", selectedTenantId);
      formData.set("old_rent", String(currentRent));
      formData.set("new_rent", newRent);
      formData.set("increase_date", increaseDate);
      formData.set("legal_basis", legalBasis);
      if (confirmKappungsOverride) {
        formData.set("confirm_override", "true");
      }
      if (isModernisierung && modernisierungCosts) {
        formData.set("modernisierung_costs", modernisierungCosts);
        formData.set("modernisierung_description", modernisierungDescription);
      }

      await createRentIncrease(formData);
      dispatch({ type: "RESET" });
    } catch (err) {
      dispatch({
        type: "SET_ERROR",
        value:
          err instanceof Error ? err.message : "Fehler beim Speichern.",
      });
    } finally {
      dispatch({ type: "SET_LOADING", value: false });
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <>
      <Button
        ref={triggerRef}
        onClick={() => dispatch({ type: "OPEN" })}
        className="w-full min-h-[48px]"
      >
        <Calculator className="mr-2 h-5 w-5" />
        Mieterhöhung berechnen
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Mieterhöhung berechnen"
          onClick={(e) => {
            if (e.target === e.currentTarget) resetAndClose();
          }}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-background p-6 sm:rounded-2xl"
          >
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Mieterhöhung</h2>
              <button
                onClick={resetAndClose}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center"
                aria-label="Schließen"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Progress bar — 4 steps */}
            <div className="mb-6">
              <div className="flex gap-2 mb-2">
                {[1, 2, 3, 4].map((s) => (
                  <div
                    key={s}
                    className={`h-2 flex-1 rounded-full transition-colors ${
                      s <= step ? "bg-success" : "bg-muted"
                    }`}
                  />
                ))}
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Schritt {step} von 4: {STEP_LABELS[step - 1]}
              </p>
            </div>

            {/* ================================================================ */}
            {/* STEP 1: Unit + Tenant                                            */}
            {/* ================================================================ */}
            {step === 1 && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 1: Wohnung &amp; Mieter auswählen
                </h3>

                {units.length === 0 ? (
                  <p className="text-muted-foreground">
                    Keine vermieteten Einheiten gefunden.
                  </p>
                ) : (
                  <>
                    <div>
                      <Label htmlFor="wiz-unit">Einheit auswählen</Label>
                      <select
                        id="wiz-unit"
                        value={selectedUnit?.id ?? ""}
                        onChange={(e) => handleUnitChange(e.target.value)}
                        className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                      >
                        <option value="">Bitte wählen...</option>
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.properties.name} — {u.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedUnit && (
                      <>
                        <div>
                          <Label htmlFor="wiz-tenant">Mieter</Label>
                          <select
                            id="wiz-tenant"
                            value={selectedTenantId}
                            onChange={(e) =>
                              dispatch({
                                type: "SET",
                                field: "selectedTenantId",
                                value: e.target.value,
                              })
                            }
                            className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                          >
                            {selectedUnit.tenants.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.first_name} {t.last_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Current rent display */}
                        {currentRent > 0 ? (
                          <div className="rounded-xl bg-muted p-4">
                            <p className="text-sm text-muted-foreground">
                              Aktuelle{" "}
                              <LegalTooltip term="kaltmiete">
                                Kaltmiete
                              </LegalTooltip>
                            </p>
                            <p className="text-[1.75rem] font-bold">
                              {currentRent.toLocaleString("de-DE")} €
                              <span className="text-base font-normal text-muted-foreground">
                                /Monat
                              </span>
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-xl bg-warning/10 p-4">
                            <p className="text-base text-warning font-medium">
                              Bitte setzen Sie zuerst die aktuelle Miete
                              für diese Einheit.
                            </p>
                          </div>
                        )}

                        {/* Concurrent increase block (Decision E14) */}
                        {pendingIncrease && (
                          <div className="rounded-xl bg-urgent/5 border border-urgent/20 p-4 space-y-3">
                            <div className="flex items-start gap-3">
                              <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-urgent" />
                              <div>
                                <p className="font-semibold text-urgent">
                                  Geplante Erhöhung vorhanden
                                </p>
                                <p className="text-base mt-1">
                                  Für diese Einheit gibt es bereits eine
                                  geplante Erhöhung auf{" "}
                                  {pendingIncrease.new_rent}€ ab{" "}
                                  {new Date(
                                    pendingIncrease.increase_date
                                  ).toLocaleDateString("de-DE")}
                                  . Bitte schließen Sie diese erst ab
                                  (akzeptiert/abgelehnt) oder löschen Sie
                                  sie.
                                </p>
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              className="w-full min-h-[48px]"
                              onClick={resetAndClose}
                            >
                              Zur Übersicht
                            </Button>
                          </div>
                        )}

                        {!pendingIncrease && currentRent > 0 && (
                          <Button
                            onClick={() =>
                              dispatch({
                                type: "SET",
                                field: "step",
                                value: 2,
                              })
                            }
                            className="w-full min-h-[48px]"
                            disabled={!canProceedStep1}
                          >
                            Weiter →
                          </Button>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ================================================================ */}
            {/* STEP 2: Rechtsgrundlage + History                                */}
            {/* ================================================================ */}
            {step === 2 && selectedUnit && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 2: Rechtsgrundlage &amp; Miethistorie
                </h3>

                {/* Legal basis selector (Decision E6) */}
                <div>
                  <Label htmlFor="wiz-basis">Rechtsgrundlage</Label>
                  <select
                    id="wiz-basis"
                    value={legalBasis}
                    onChange={(e) =>
                      dispatch({
                        type: "SET_LEGAL_BASIS",
                        value: e.target.value,
                      })
                    }
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  >
                    <option value="">Bitte wählen...</option>
                    {legalBasisOptions.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Staffel-/Indexmiete hint (Decision E13) */}
                {legalBasis && legalBasis !== "modernisierung" && (
                  <div className="flex items-start gap-3 rounded-xl bg-muted p-3">
                    <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Diese Funktion gilt für reguläre Mietverträge. Bei{" "}
                      <LegalTooltip term="staffelmiete">
                        Staffelmiete
                      </LegalTooltip>{" "}
                      oder{" "}
                      <LegalTooltip term="indexmiete">
                        Indexmiete
                      </LegalTooltip>{" "}
                      gelten andere Regeln.
                    </p>
                  </div>
                )}

                {/* History query (Decision E1, E8) — only if no history exists */}
                {legalBasis &&
                  !pendingIncrease &&
                  unitHistory &&
                  !unitHistory.hasHistory && (
                    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                      {/* W5: fieldset + legend for WCAG AAA screen reader support */}
                      <fieldset>
                        <legend className="font-semibold text-base mb-2">
                          Wann wurde die Miete für diese Einheit zuletzt
                          erhöht?
                        </legend>
                        <div className="space-y-2">
                          {(
                            [
                              {
                                value: "over3years",
                                label: "Vor mehr als 3 Jahren",
                              },
                              {
                                value: "never",
                                label: "Noch nie erhöht",
                              },
                              {
                                value: "unsure",
                                label: "Ich bin mir nicht sicher",
                              },
                              {
                                value: "within3years",
                                label:
                                  "Innerhalb der letzten 3 Jahre",
                              },
                            ] as const
                          ).map((option) => (
                            <label
                              key={option.value}
                              className="flex items-center gap-3 min-h-[48px] cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="history_answer"
                                value={option.value}
                                checked={
                                  historyAnswer === option.value
                                }
                                onChange={() =>
                                  dispatch({
                                    type: "SET",
                                    field: "historyAnswer",
                                    value: option.value,
                                  })
                                }
                                className="h-5 w-5 accent-primary"
                              />
                              <span className="text-base">
                                {option.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      {/* "Unsure" tip (Decision E8: C+D combination) */}
                      {historyAnswer === "unsure" && (
                        <div className="rounded-lg bg-warning/10 p-3">
                          <p className="text-base text-warning font-medium">
                            Hinweis
                          </p>
                          <p className="text-base mt-1">
                            Ohne genaue Daten können wir die
                            Kappungsgrenze nicht sicher berechnen.
                            <strong> Tipp:</strong> Schauen Sie auf Ihren
                            letzten Mietvertragsnachtrag oder in Ihre
                            Kontoauszüge — dort sehen Sie, wann sich die
                            Miete zuletzt geändert hat.
                          </p>
                        </div>
                      )}

                      {/* Within 3 years: date + amount fields */}
                      {historyAnswer === "within3years" && (
                        <div className="space-y-3 border-t border-border pt-3">
                          <div>
                            <Label htmlFor="hist-date">
                              Datum der letzten Erhöhung
                            </Label>
                            <Input
                              id="hist-date"
                              type="date"
                              value={historicalDate}
                              onChange={(e) =>
                                dispatch({
                                  type: "SET",
                                  field: "historicalDate",
                                  value: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div>
                            <Label htmlFor="hist-old">
                              Miete vor der Erhöhung (€)
                            </Label>
                            <Input
                              id="hist-old"
                              type="number"
                              step="0.01"
                              value={historicalOldRent}
                              onChange={(e) =>
                                dispatch({
                                  type: "SET",
                                  field: "historicalOldRent",
                                  value: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div>
                            <Label htmlFor="hist-new">
                              Miete nach der Erhöhung (€)
                            </Label>
                            <Input
                              id="hist-new"
                              type="number"
                              step="0.01"
                              value={historicalNewRent}
                              onChange={(e) =>
                                dispatch({
                                  type: "SET",
                                  field: "historicalNewRent",
                                  value: e.target.value,
                                })
                              }
                            />
                          </div>

                          {/* Discrepancy warning (Decision E9) + W12: actionable text */}
                          {hasDiscrepancy && (
                            <div className="rounded-lg bg-warning/10 p-3">
                              <p className="text-base text-warning">
                                Die aktuelle Miete (
                                {currentRent.toLocaleString("de-DE")}€)
                                weicht von der letzten bekannten Erhöhung
                                ({historicalNewRent}€) ab. Gab es
                                dazwischen noch eine Erhöhung? Sie können
                                weitere historische Erhöhungen nach dem
                                Speichern über die Erhöhungsliste
                                ergänzen.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                {/* Navigation buttons */}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: "SET",
                        field: "step",
                        value: 1,
                      })
                    }
                    className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
                  >
                    ← Zurück
                  </button>
                  <Button
                    onClick={() =>
                      dispatch({
                        type: "SET",
                        field: "step",
                        value: 3,
                      })
                    }
                    className="flex-1 min-h-[48px]"
                    disabled={!canProceedStep2}
                  >
                    Weiter →
                  </Button>
                </div>
              </div>
            )}

            {/* ================================================================ */}
            {/* STEP 3a: Normal increase (§ 558)                                 */}
            {/* ================================================================ */}
            {step === 3 && !isModernisierung && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 3: Neue Miete festlegen
                </h3>

                {/* Kappungsgrenze info box with transparency (E10) */}
                {constraints && (
                  <div className="rounded-xl bg-muted p-4 space-y-2">
                    <div className="flex justify-between text-base">
                      <span className="text-muted-foreground">
                        <LegalTooltip term="kappungsgrenze">
                          Kappungsgrenze
                        </LegalTooltip>
                      </span>
                      <span className="font-semibold">
                        {constraints.capPercent}% in 3 Jahren
                      </span>
                    </div>
                    <div className="flex justify-between text-base">
                      <span className="text-muted-foreground">
                        Miete vor 3 Jahren
                      </span>
                      <span className="font-semibold">
                        {constraints.rentThreeYearsAgo.toFixed(2)}€
                      </span>
                    </div>
                    {constraints.previousIncreasesTotal > 0 && (
                      <div className="flex justify-between text-base">
                        <span className="text-muted-foreground">
                          Bereits erhöht
                        </span>
                        <span className="font-semibold">
                          +
                          {constraints.previousIncreasesTotal.toFixed(2)}
                          €
                        </span>
                      </div>
                    )}
                    <div className="h-px bg-border" />
                    <div className="flex justify-between text-base">
                      <span className="text-muted-foreground">
                        Verbleibendes Budget
                      </span>
                      <span className="font-bold text-success">
                        +{constraints.remainingBudget.toFixed(2)}€
                      </span>
                    </div>
                    <div className="flex justify-between text-base">
                      <span className="text-muted-foreground">
                        Max. neue Miete
                      </span>
                      <span className="font-bold">
                        {constraints.maxNewRent.toFixed(2)}€
                      </span>
                    </div>

                    {/* Expandable calculation details (E10 transparency) */}
                    {constraints.calculationDetails.length > 0 && (
                      <details className="mt-2">
                        <summary className="text-sm text-muted-foreground cursor-pointer">
                          Berechnungsdetails anzeigen
                        </summary>
                        <div className="mt-2 space-y-1 text-sm">
                          {constraints.calculationDetails.map(
                            (d, i) => (
                              <div
                                key={i}
                                className={`flex justify-between ${
                                  d.excluded
                                    ? "line-through opacity-50"
                                    : ""
                                }`}
                              >
                                <span>
                                  {new Date(
                                    d.date
                                  ).toLocaleDateString("de-DE")}
                                  {d.excluded && d.reason
                                    ? ` (${d.reason})`
                                    : ""}
                                </span>
                                <span>+{d.amount.toFixed(2)}€</span>
                              </div>
                            )
                          )}
                        </div>
                      </details>
                    )}
                  </div>
                )}

                {/* Hint about ortsübliche Vergleichsmiete */}
                <div className="flex items-start gap-3 rounded-xl bg-success/5 p-4">
                  <Lightbulb className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" />
                  <div className="text-base">
                    <p className="font-semibold text-success">Tipp</p>
                    <p className="text-foreground">
                      Neben der Kappungsgrenze darf die neue Miete auch
                      die{" "}
                      <LegalTooltip term="ortsmiete">
                        ortsübliche Vergleichsmiete
                      </LegalTooltip>{" "}
                      nicht übersteigen. Prüfen Sie den Mietspiegel Ihrer
                      Gemeinde.
                    </p>
                  </div>
                </div>

                {/* New rent input */}
                <div>
                  <Label htmlFor="wiz-new-rent">
                    Neue Miete (€/Monat)
                  </Label>
                  <Input
                    id="wiz-new-rent"
                    type="number"
                    step="0.01"
                    value={newRent}
                    onChange={(e) =>
                      dispatch({
                        type: "SET",
                        field: "newRent",
                        value: e.target.value,
                      })
                    }
                  />
                  {increase > 0 && (
                    <p
                      className={`mt-1 text-base font-medium ${
                        exceedsLimit ? "text-urgent" : "text-success"
                      }`}
                    >
                      +{increase.toFixed(2)}€ ({increasePercent}%)
                      {exceedsLimit &&
                        " — Überschreitet Kappungsgrenze!"}
                    </p>
                  )}
                </div>

                {/* Date input with recommendation (Decision E3, E4) */}
                <div>
                  <Label htmlFor="wiz-date">Erhöhung ab</Label>
                  <Input
                    id="wiz-date"
                    type="date"
                    value={increaseDate}
                    onChange={(e) =>
                      dispatch({
                        type: "SET",
                        field: "increaseDate",
                        value: e.target.value,
                      })
                    }
                  />
                  {constraints && (
                    <div className="mt-2">
                      <p className="text-sm text-muted-foreground">
                        Empfohlenes Datum:{" "}
                        <strong>
                          {new Date(
                            constraints.recommendedDate
                          ).toLocaleDateString("de-DE")}
                        </strong>
                      </p>
                      <details className="mt-1">
                        <summary className="text-sm text-muted-foreground cursor-pointer">
                          Warum dieses Datum?
                        </summary>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {constraints.waitingPeriodEnd && (
                            <>
                              <LegalTooltip term="wartefrist">
                                Wartefrist
                              </LegalTooltip>
                              : 15 Monate seit letzter Erhöhung (bis{" "}
                              {new Date(
                                constraints.waitingPeriodEnd
                              ).toLocaleDateString("de-DE")}
                              ).{" "}
                            </>
                          )}
                          <LegalTooltip term="ueberlegungsfrist">
                            Überlegungsfrist
                          </LegalTooltip>
                          : Mieter hat bis Monatsende + 2 Monate Zeit.
                          Inkl. 7 Tage Postweg.
                        </p>
                      </details>
                    </div>
                  )}
                  {/* Yellow warning if date is before recommended (Decision E3) */}
                  {increaseDate &&
                    constraints &&
                    increaseDate < constraints.recommendedDate && (
                      <p className="mt-1 text-base text-warning">
                        Dieses Datum liegt vor dem empfohlenen
                        Mindestdatum. Das ist nur zulässig, wenn der
                        Mieter das Schreiben bereits erhalten hat.
                      </p>
                    )}
                </div>

                {/* Navigation buttons */}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: "SET",
                        field: "step",
                        value: 2,
                      })
                    }
                    className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
                  >
                    ← Zurück
                  </button>
                  <Button
                    onClick={() =>
                      dispatch({
                        type: "SET",
                        field: "step",
                        value: 4,
                      })
                    }
                    className="flex-1 min-h-[48px]"
                    disabled={!newRent || !increaseDate}
                  >
                    Weiter →
                  </Button>
                </div>
              </div>
            )}

            {/* ================================================================ */}
            {/* STEP 3b: Modernisierung (§ 559)                                  */}
            {/* ================================================================ */}
            {step === 3 && isModernisierung && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 3: Modernisierungsumlage berechnen
                </h3>

                {/* Gate question: Modernisierung abgeschlossen? (Decision E18) */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                  {/* W5: fieldset + legend for WCAG AAA */}
                  <fieldset>
                    <legend className="font-semibold text-base mb-2">
                      Ist die Modernisierung bereits abgeschlossen?
                    </legend>
                    <div className="flex gap-3">
                      <label className="flex items-center gap-2 min-h-[48px] cursor-pointer">
                        <input
                          type="radio"
                          name="mod_completed"
                          checked={modernisierungCompleted === true}
                          onChange={() =>
                            dispatch({
                              type: "SET",
                              field: "modernisierungCompleted",
                              value: true,
                            })
                          }
                          className="h-5 w-5 accent-primary"
                        />
                        <span className="text-base">Ja</span>
                      </label>
                      <label className="flex items-center gap-2 min-h-[48px] cursor-pointer">
                        <input
                          type="radio"
                          name="mod_completed"
                          checked={modernisierungCompleted === false}
                          onChange={() =>
                            dispatch({
                              type: "SET",
                              field: "modernisierungCompleted",
                              value: false,
                            })
                          }
                          className="h-5 w-5 accent-primary"
                        />
                        <span className="text-base">Nein</span>
                      </label>
                    </div>
                  </fieldset>
                  {modernisierungCompleted === false && (
                    <p className="text-base text-warning">
                      Die Modernisierungsumlage kann erst nach Abschluss
                      der Maßnahme geltend gemacht werden. Sie können die
                      Berechnung trotzdem vorbereiten.
                    </p>
                  )}
                </div>

                {/* Cost input */}
                <div>
                  <Label htmlFor="wiz-mod-costs">
                    Gesamtkosten der Modernisierung (€)
                  </Label>
                  <Input
                    id="wiz-mod-costs"
                    type="number"
                    step="0.01"
                    value={modernisierungCosts}
                    onChange={(e) => {
                      const costs = e.target.value;
                      dispatch({
                        type: "SET",
                        field: "modernisierungCosts",
                        value: costs,
                      });
                      const umlage = calculateModernisierungUmlage(
                        Number(costs)
                      );
                      dispatch({
                        type: "SET",
                        field: "newRent",
                        value: (currentRent + umlage).toFixed(2),
                      });
                    }}
                  />
                  {Number(modernisierungCosts) > 0 && (
                    <div className="mt-2 rounded-lg bg-success/10 p-3">
                      <p className="text-base">
                        Erlaubte monatliche Erhöhung:{" "}
                        <strong className="text-success">
                          +{modernisierungUmlage.toFixed(2)}€/Monat
                        </strong>
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        (8% von{" "}
                        {Number(modernisierungCosts).toLocaleString(
                          "de-DE"
                        )}
                        € p.a. ÷ 12 Monate)
                      </p>
                    </div>
                  )}
                </div>

                {/* K7: sqm cap warning */}
                {sqmCapResult && sqmCapResult.exceeded && (
                  <div className="rounded-xl bg-urgent/5 border border-urgent/20 p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-urgent" />
                      <div>
                        <p className="font-semibold text-urgent">
                          Quadratmeter-Obergrenze überschritten
                        </p>
                        <p className="text-base mt-1">
                          Die Umlage von{" "}
                          {modernisierungUmlage.toFixed(2)}€/Monat
                          überschreitet die Obergrenze von{" "}
                          {sqmCapResult.capPerSqm}€/qm (max.{" "}
                          {sqmCapResult.maxMonthlyUmlage.toFixed(2)}
                          €/Monat für {selectedUnit?.area_sqm}qm). Nach
                          § 559 Abs. 3a BGB ist die Umlage auf diesen
                          Betrag begrenzt.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Hint: Erhaltungskosten */}
                <div className="flex items-start gap-3 rounded-xl bg-muted p-3">
                  <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Nur modernisierungsbedingte Kosten eintragen. Reine
                    Instandhaltung (z.B. Reparatur kaputter Heizung) darf
                    nicht umgelegt werden. Erhaltene{" "}
                    <LegalTooltip term="drittmittel">
                      Fördermittel
                    </LegalTooltip>{" "}
                    müssen von den Kosten abgezogen werden.
                  </p>
                </div>

                {/* Description */}
                <div>
                  <Label htmlFor="wiz-mod-desc">Art der Maßnahme</Label>
                  <Input
                    id="wiz-mod-desc"
                    type="text"
                    placeholder="z.B. Neue Fenster, Dämmung, Aufzug"
                    value={modernisierungDescription}
                    onChange={(e) =>
                      dispatch({
                        type: "SET",
                        field: "modernisierungDescription",
                        value: e.target.value,
                      })
                    }
                  />
                </div>

                {/* New rent (auto-filled, editable) */}
                <div>
                  <Label htmlFor="wiz-new-rent-mod">
                    Neue Miete (€/Monat)
                  </Label>
                  <Input
                    id="wiz-new-rent-mod"
                    type="number"
                    step="0.01"
                    value={newRent}
                    onChange={(e) =>
                      dispatch({
                        type: "SET",
                        field: "newRent",
                        value: e.target.value,
                      })
                    }
                  />
                </div>

                {/* Date with 3-month recommendation */}
                <div>
                  <Label htmlFor="wiz-date-mod">Erhöhung ab</Label>
                  <Input
                    id="wiz-date-mod"
                    type="date"
                    value={increaseDate}
                    onChange={(e) =>
                      dispatch({
                        type: "SET",
                        field: "increaseDate",
                        value: e.target.value,
                      })
                    }
                  />
                  <p className="mt-1 text-sm text-muted-foreground">
                    Empfohlen: ab{" "}
                    <strong>
                      {new Date(
                        calculateModernisierungDate()
                      ).toLocaleDateString("de-DE")}
                    </strong>{" "}
                    (3 Monate Ankündigungsfrist + Postweg)
                  </p>
                </div>

                {/* Härtefall hint */}
                <div className="flex items-start gap-3 rounded-xl bg-muted p-3">
                  <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Der Mieter kann bei finanzieller{" "}
                    <LegalTooltip term="haertefall">Härte</LegalTooltip>{" "}
                    widersprechen. Informieren Sie sich ggf. rechtlich.
                  </p>
                </div>

                {/* Navigation buttons */}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: "SET",
                        field: "step",
                        value: 2,
                      })
                    }
                    className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
                  >
                    ← Zurück
                  </button>
                  <Button
                    onClick={() =>
                      dispatch({
                        type: "SET",
                        field: "step",
                        value: 4,
                      })
                    }
                    className="flex-1 min-h-[48px]"
                    disabled={
                      !newRent ||
                      !increaseDate ||
                      !modernisierungCosts
                    }
                  >
                    Weiter →
                  </Button>
                </div>
              </div>
            )}

            {/* ================================================================ */}
            {/* STEP 4: Summary + Checklist                                      */}
            {/* ================================================================ */}
            {step === 4 && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 4: Zusammenfassung
                </h3>

                {/* Summary card */}
                <div className="rounded-xl border-[1.5px] border-border bg-card p-4 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Immobilie
                    </span>
                    <span className="font-semibold">
                      {selectedUnit?.properties.name} —{" "}
                      {selectedUnit?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Mieter</span>
                    <span className="font-semibold">
                      {selectedTenant?.first_name}{" "}
                      {selectedTenant?.last_name}
                    </span>
                  </div>
                  <div className="h-px bg-border" />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Aktuelle Miete
                    </span>
                    <span className="font-semibold">
                      {currentRent.toLocaleString("de-DE")} €
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Neue Miete
                    </span>
                    <span className="font-bold text-success">
                      {Number(newRent).toLocaleString("de-DE")} €
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Erhöhung
                    </span>
                    <span
                      className={`font-semibold ${
                        exceedsLimit ? "text-urgent" : ""
                      }`}
                    >
                      +{increase.toFixed(2)} € ({increasePercent}%)
                    </span>
                  </div>
                  <div className="h-px bg-border" />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Gültig ab
                    </span>
                    <span className="font-semibold">
                      {increaseDate
                        ? new Date(increaseDate).toLocaleDateString(
                            "de-DE"
                          )
                        : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Rechtsgrundlage
                    </span>
                    <span className="font-semibold">
                      {legalBasisOptions.find(
                        (b) => b.value === legalBasis
                      )?.label ?? legalBasis}
                    </span>
                  </div>
                  {isModernisierung && modernisierungDescription && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Maßnahme
                      </span>
                      <span className="font-semibold">
                        {modernisierungDescription}
                      </span>
                    </div>
                  )}
                </div>

                {/* Checklist — W4: Lucide icons + sr-only */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <p className="font-semibold text-base">Checkliste</p>

                  {/* Wartefrist check */}
                  {!isModernisierung && constraints && (
                    <div className="flex items-center gap-2">
                      {!constraints.waitingPeriodEnd ||
                      increaseDate >=
                        constraints.waitingPeriodEnd ? (
                        <>
                          <Check
                            className="h-5 w-5 text-success"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Erfüllt</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle
                            className="h-5 w-5 text-warning"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Warnung</span>
                        </>
                      )}
                      <span className="text-base">
                        <LegalTooltip term="wartefrist">
                          Wartefrist
                        </LegalTooltip>{" "}
                        (15 Monate)
                      </span>
                    </div>
                  )}

                  {/* Kappungsgrenze check */}
                  {!isModernisierung && constraints && (
                    <div className="flex items-center gap-2">
                      {Number(newRent) <= constraints.maxNewRent ? (
                        <>
                          <Check
                            className="h-5 w-5 text-success"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Erfüllt</span>
                        </>
                      ) : (
                        <>
                          <XCircle
                            className="h-5 w-5 text-urgent"
                            aria-hidden="true"
                          />
                          <span className="sr-only">
                            Nicht erfüllt
                          </span>
                        </>
                      )}
                      <span className="text-base">
                        <LegalTooltip term="kappungsgrenze">
                          Kappungsgrenze
                        </LegalTooltip>{" "}
                        ({constraints.capPercent}%)
                      </span>
                    </div>
                  )}

                  {/* Date check */}
                  {!isModernisierung && constraints && (
                    <div className="flex items-center gap-2">
                      {increaseDate >=
                      constraints.recommendedDate ? (
                        <>
                          <Check
                            className="h-5 w-5 text-success"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Erfüllt</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle
                            className="h-5 w-5 text-warning"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Warnung</span>
                        </>
                      )}
                      <span className="text-base">
                        Empfohlenes Datum
                      </span>
                    </div>
                  )}

                  {/* History uncertain (Decision E8) — W4: Lucide icon */}
                  {historyAnswer === "unsure" && (
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className="h-5 w-5 text-warning"
                        aria-hidden="true"
                      />
                      <span className="sr-only">Warnung</span>
                      <span className="text-base">
                        Historische Daten unvollständig
                      </span>
                    </div>
                  )}

                  {/* K7: Modernisierung sqm cap check */}
                  {isModernisierung && sqmCapResult && (
                    <div className="flex items-center gap-2">
                      {sqmCapResult.exceeded ? (
                        <>
                          <XCircle
                            className="h-5 w-5 text-urgent"
                            aria-hidden="true"
                          />
                          <span className="sr-only">
                            Nicht erfüllt
                          </span>
                        </>
                      ) : (
                        <>
                          <Check
                            className="h-5 w-5 text-success"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Erfüllt</span>
                        </>
                      )}
                      <span className="text-base">
                        qm-Obergrenze (§ 559 Abs. 3a)
                      </span>
                    </div>
                  )}

                  {/* Textform reminder — W4: Lucide icon */}
                  <div className="flex items-center gap-2">
                    <FileText
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Hinweis</span>
                    <span className="text-base text-muted-foreground">
                      Begründung und Textform beachten (§ 558a BGB)
                    </span>
                  </div>
                </div>

                {/* Soft block: Kappungsgrenze exceeded (Decision E2) */}
                {exceedsLimit && !isModernisierung && (
                  <div className="rounded-xl bg-urgent/5 border border-urgent/20 p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-urgent" />
                      <p className="text-base text-urgent">
                        Die neue Miete überschreitet die
                        Kappungsgrenze. Eine Erhöhung über diesen Betrag
                        ist nur in Ausnahmefällen zulässig.
                      </p>
                    </div>
                    <label className="flex items-start gap-3 cursor-pointer min-h-[48px]">
                      <input
                        type="checkbox"
                        checked={confirmKappungsOverride}
                        onChange={(e) =>
                          dispatch({
                            type: "SET",
                            field: "confirmKappungsOverride",
                            value: e.target.checked,
                          })
                        }
                        className="mt-1 h-5 w-5 accent-urgent"
                      />
                      <span className="text-base">
                        Ich habe die rechtliche Zulässigkeit geprüft
                      </span>
                    </label>
                  </div>
                )}

                {/* Uncertain history checkbox (Decision E8) */}
                {historyAnswer === "unsure" && (
                  <label className="flex items-start gap-3 cursor-pointer rounded-xl bg-warning/10 p-4 min-h-[48px]">
                    <input
                      type="checkbox"
                      checked={confirmHistoryUncertain}
                      onChange={(e) =>
                        dispatch({
                          type: "SET",
                          field: "confirmHistoryUncertain",
                          value: e.target.checked,
                        })
                      }
                      className="mt-1 h-5 w-5 accent-warning"
                    />
                    <span className="text-base">
                      Ich habe meine Unterlagen geprüft und bestätige,
                      dass die Kappungsgrenze eingehalten wird
                    </span>
                  </label>
                )}

                {/* Modernisierung prerequisites checkbox (Decision E18) */}
                {isModernisierung && (
                  <label className="flex items-start gap-3 cursor-pointer rounded-xl bg-muted p-4 min-h-[48px]">
                    <input
                      type="checkbox"
                      checked={confirmModernisierung}
                      onChange={(e) =>
                        dispatch({
                          type: "SET",
                          field: "confirmModernisierung",
                          value: e.target.checked,
                        })
                      }
                      className="mt-1 h-5 w-5 accent-primary"
                    />
                    <span className="text-base">
                      {/* W13: Text adapts based on modernisierungCompleted */}
                      {modernisierungCompleted
                        ? "Ich bestätige: Die Modernisierung ist abgeschlossen, wurde dem Mieter rechtzeitig angekündigt, und die eingetragenen Kosten enthalten keine reinen Erhaltungsmaßnahmen."
                        : "Ich plane die Umlage im Voraus und werde sie erst nach Abschluss der Modernisierung versenden."}
                    </span>
                  </label>
                )}

                {error && <p className="text-urgent">{error}</p>}

                {/* Disclaimer (Decision E19) */}
                <p className="text-sm text-muted-foreground italic">
                  Diese Berechnung dient als Orientierung. Für
                  rechtsverbindliche Auskünfte wenden Sie sich an einen
                  Fachanwalt für Mietrecht.
                </p>

                {/* Buttons */}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: "SET",
                        field: "step",
                        value: 3,
                      })
                    }
                    className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
                  >
                    ← Zurück
                  </button>
                  <Button
                    onClick={handleSubmit}
                    className={`flex-1 min-h-[48px] ${
                      exceedsLimit && !isModernisierung
                        ? "bg-urgent hover:bg-urgent/90"
                        : ""
                    }`}
                    disabled={
                      loading ||
                      (exceedsLimit &&
                        !isModernisierung &&
                        !confirmKappungsOverride) ||
                      (historyAnswer === "unsure" &&
                        !confirmHistoryUncertain) ||
                      (isModernisierung && !confirmModernisierung)
                    }
                  >
                    {loading ? (
                      "Wird gespeichert..."
                    ) : exceedsLimit && !isModernisierung ? (
                      "Trotzdem fortfahren — auf eigenes Risiko"
                    ) : (
                      <>
                        <Check className="mr-2 h-5 w-5" />
                        Bestätigen
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
