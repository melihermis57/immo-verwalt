"use client";

import { useState, useEffect } from "react";
import { X, Calculator, Lightbulb, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LegalTooltip } from "@/components/shared/LegalTooltip";
import { createRentIncrease } from "@/app/mieterhohung/actions";

type Unit = {
  id: string;
  name: string;
  current_rent: number | null;
  property_id: string;
  properties: { name: string };
  tenants: Array<{
    id: string;
    first_name: string;
    last_name: string;
    contract_start: string;
  }>;
};

const legalBasisOptions = [
  { value: "mietspiegel", label: "Mietspiegel (§ 558c BGB)" },
  { value: "gutachten", label: "Sachverständigengutachten (§ 558a BGB)" },
  { value: "vergleichswohnungen", label: "Vergleichswohnungen (§ 558a BGB)" },
  { value: "modernisierung", label: "Modernisierungsumlage (§ 559 BGB)" },
];

export function RentIncreaseWizard({ units }: { units: Unit[] }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Step 1 state
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState("");

  // Step 2 state
  const [newRent, setNewRent] = useState("");
  const [increaseDate, setIncreaseDate] = useState("");
  const [legalBasis, setLegalBasis] = useState("");

  const maxIncrease = selectedUnit?.current_rent
    ? selectedUnit.current_rent * 1.2
    : 0;
  const currentRent = selectedUnit?.current_rent ?? 0;
  const increase = Number(newRent) - currentRent;
  const increasePercent = currentRent > 0 ? ((increase / currentRent) * 100).toFixed(1) : "0";
  const exceedsLimit = Number(newRent) > maxIncrease;

  useEffect(() => {
    if (selectedUnit?.current_rent) {
      // Default to current rent — user enters their desired amount
      setNewRent(selectedUnit.current_rent.toFixed(2));
    }
  }, [selectedUnit]);

  // Lock body scroll + Escape key when modal is open
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") resetAndClose();
    }
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function handleUnitChange(unitId: string) {
    const unit = units.find((u) => u.id === unitId) ?? null;
    setSelectedUnit(unit);
    setSelectedTenantId(unit?.tenants[0]?.id ?? "");
  }

  function resetAndClose() {
    setOpen(false);
    setStep(1);
    setSelectedUnit(null);
    setSelectedTenantId("");
    setNewRent("");
    setIncreaseDate("");
    setLegalBasis("");
    setError("");
  }

  async function handleSubmit() {
    setLoading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.set("unit_id", selectedUnit!.id);
      formData.set("tenant_id", selectedTenantId);
      formData.set("old_rent", String(currentRent));
      formData.set("new_rent", newRent);
      formData.set("increase_date", increaseDate);
      formData.set("legal_basis", legalBasis);
      await createRentIncrease(formData);
      resetAndClose();
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  const selectedTenant = selectedUnit?.tenants.find((t) => t.id === selectedTenantId);

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Calculator className="mr-2 h-5 w-5" />
        Mieterhöhung berechnen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Mieterhöhung berechnen">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Mieterhöhung</h2>
              <button
                onClick={resetAndClose}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Progress bar */}
            <div className="mb-6 flex gap-2">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-2 flex-1 rounded-full transition-colors ${
                    s <= step ? "bg-success" : "bg-muted"
                  }`}
                />
              ))}
            </div>

            {/* Step 1: Select unit + tenant */}
            {step === 1 && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 1: Wohnung & Mieter auswählen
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
                            onChange={(e) => setSelectedTenantId(e.target.value)}
                            className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                          >
                            {selectedUnit.tenants.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.first_name} {t.last_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="rounded-xl bg-muted p-4">
                          <p className="text-[0.85rem] text-muted-foreground">
                            Aktuelle <LegalTooltip term="kaltmiete">Kaltmiete</LegalTooltip>
                          </p>
                          <p className="text-[1.75rem] font-bold">
                            {currentRent.toLocaleString("de-DE")} €
                            <span className="text-[0.9rem] font-normal text-muted-foreground">
                              /Monat
                            </span>
                          </p>
                        </div>

                        <Button
                          onClick={() => setStep(2)}
                          className="w-full min-h-[48px]"
                          disabled={!selectedTenantId}
                        >
                          Weiter →
                        </Button>
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Step 2: New rent + details */}
            {step === 2 && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 2: Neue Miete festlegen
                </h3>

                {/* Tip box */}
                <div className="flex items-start gap-3 rounded-xl bg-success/5 p-4">
                  <Lightbulb className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" />
                  <div className="text-[0.9rem]">
                    <p className="font-semibold text-success">Tipp</p>
                    <p className="text-foreground">
                      Die <LegalTooltip term="kappungsgrenze">Kappungsgrenze</LegalTooltip> erlaubt
                      maximal 20% Erhöhung in 3 Jahren. Das wären hier{" "}
                      <strong>
                        {(maxIncrease - currentRent).toFixed(0)}€ mehr
                      </strong>{" "}
                      (max. {maxIncrease.toFixed(2)}€/Monat).
                      Dies ist ein Richtwert — frühere Erhöhungen innerhalb von 3 Jahren werden hier nicht berücksichtigt.
                    </p>
                  </div>
                </div>

                <div>
                  <Label htmlFor="wiz-new-rent">Neue Miete (€/Monat)</Label>
                  <Input
                    id="wiz-new-rent"
                    type="number"
                    step="0.01"
                    value={newRent}
                    onChange={(e) => setNewRent(e.target.value)}
                  />
                  {increase > 0 && (
                    <p
                      className={`mt-1 text-[0.9rem] font-medium ${
                        exceedsLimit ? "text-urgent" : "text-success"
                      }`}
                    >
                      +{increase.toFixed(2)}€ ({increasePercent}%)
                      {exceedsLimit && " — Überschreitet Kappungsgrenze!"}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="wiz-date">Erhöhung ab</Label>
                  <Input
                    id="wiz-date"
                    type="date"
                    value={increaseDate}
                    onChange={(e) => setIncreaseDate(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="wiz-basis">Rechtsgrundlage</Label>
                  <select
                    id="wiz-basis"
                    value={legalBasis}
                    onChange={(e) => setLegalBasis(e.target.value)}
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

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
                  >
                    ← Zurück
                  </button>
                  <Button
                    onClick={() => setStep(3)}
                    className="flex-1 min-h-[48px]"
                    disabled={!newRent || !increaseDate}
                  >
                    Weiter →
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Summary + Confirm */}
            {step === 3 && (
              <div className="space-y-4">
                <h3 className="text-[1.1rem] font-semibold">
                  Schritt 3: Zusammenfassung
                </h3>

                <div className="rounded-xl border-[1.5px] border-border bg-card p-4 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Immobilie</span>
                    <span className="font-semibold">
                      {selectedUnit?.properties.name} — {selectedUnit?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Mieter</span>
                    <span className="font-semibold">
                      {selectedTenant?.first_name} {selectedTenant?.last_name}
                    </span>
                  </div>
                  <div className="h-px bg-border" />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Aktuelle Miete</span>
                    <span className="font-semibold">{currentRent.toLocaleString("de-DE")} €</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Neue Miete</span>
                    <span className="font-bold text-success">
                      {Number(newRent).toLocaleString("de-DE")} €
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Erhöhung</span>
                    <span className={`font-semibold ${exceedsLimit ? "text-urgent" : ""}`}>
                      +{increase.toFixed(2)} € ({increasePercent}%)
                    </span>
                  </div>
                  <div className="h-px bg-border" />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Gültig ab</span>
                    <span className="font-semibold">
                      {increaseDate
                        ? new Date(increaseDate).toLocaleDateString("de-DE")
                        : "—"}
                    </span>
                  </div>
                  {legalBasis && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Rechtsgrundlage</span>
                      <span className="font-semibold">
                        {legalBasisOptions.find((b) => b.value === legalBasis)?.label ?? legalBasis}
                      </span>
                    </div>
                  )}
                </div>

                {exceedsLimit && (
                  <div className="flex items-start gap-3 rounded-xl bg-urgent/5 p-4">
                    <span className="text-urgent text-[1.2rem]">⚠</span>
                    <p className="text-[0.9rem] text-urgent">
                      Die neue Miete überschreitet die{" "}
                      <LegalTooltip term="kappungsgrenze">Kappungsgrenze</LegalTooltip>.
                      Bitte prüfen Sie, ob die Erhöhung rechtlich zulässig ist.
                    </p>
                  </div>
                )}

                {error && <p className="text-urgent">{error}</p>}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
                  >
                    ← Zurück
                  </button>
                  <Button
                    onClick={handleSubmit}
                    className="flex-1 min-h-[48px]"
                    disabled={loading}
                  >
                    {loading ? (
                      "Wird gespeichert..."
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
