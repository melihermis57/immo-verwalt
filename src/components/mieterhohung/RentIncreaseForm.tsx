"use client";

import { useState, useEffect } from "react";
import { X, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export function RentIncreaseForm({ units }: { units: Unit[] }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const [newRent, setNewRent] = useState("");
  const [maxIncrease, setMaxIncrease] = useState<number | null>(null);

  useEffect(() => {
    if (selectedUnit?.current_rent) {
      // Kappungsgrenze: max 20% in 3 Jahren (§ 558 Abs. 3 BGB)
      const max = selectedUnit.current_rent * 1.2;
      setMaxIncrease(max);
      setNewRent(max.toFixed(2));
    }
  }, [selectedUnit]);

  function handleUnitChange(unitId: string) {
    const unit = units.find((u) => u.id === unitId) ?? null;
    setSelectedUnit(unit);
    setSelectedTenantId(unit?.tenants[0]?.id ?? "");
  }

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await createRentIncrease(formData);
      setOpen(false);
      setSelectedUnit(null);
      setNewRent("");
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  const increase = selectedUnit?.current_rent && newRent
    ? Number(newRent) - selectedUnit.current_rent
    : 0;
  const increasePercent = selectedUnit?.current_rent && increase
    ? ((increase / selectedUnit.current_rent) * 100).toFixed(1)
    : "0";

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Calculator className="mr-2 h-5 w-5" />
        Mieterhöhung berechnen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Mieterhöhung berechnen</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>

            {units.length === 0 ? (
              <p className="text-muted-foreground">
                Keine vermieteten Einheiten gefunden. Bitte fügen Sie zuerst Mieter zu Ihren Einheiten hinzu.
              </p>
            ) : (
              <form action={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="ri-unit">Einheit auswählen</Label>
                  <select
                    id="ri-unit"
                    name="unit_id"
                    onChange={(e) => handleUnitChange(e.target.value)}
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                    required
                  >
                    <option value="">Bitte wählen...</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.properties.name} — {u.name} ({u.current_rent ?? 0} €/Monat)
                      </option>
                    ))}
                  </select>
                </div>

                {selectedUnit && (
                  <>
                    <div>
                      <Label htmlFor="ri-tenant">Mieter</Label>
                      <select
                        id="ri-tenant"
                        name="tenant_id"
                        value={selectedTenantId}
                        onChange={(e) => setSelectedTenantId(e.target.value)}
                        className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                        required
                      >
                        {selectedUnit.tenants.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.first_name} {t.last_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <input type="hidden" name="old_rent" value={selectedUnit.current_rent ?? 0} />

                    <div className="rounded-xl bg-muted p-4">
                      <p className="text-sm text-muted-foreground">Aktuelle Miete</p>
                      <p className="text-2xl font-bold">{selectedUnit.current_rent ?? 0} €/Monat</p>
                      {maxIncrease && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          Maximal zulässig (Kappungsgrenze 20%): {maxIncrease.toFixed(2)} €/Monat
                        </p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="ri-new-rent">Neue Miete (€/Monat)</Label>
                      <Input
                        id="ri-new-rent"
                        name="new_rent"
                        type="number"
                        step="0.01"
                        value={newRent}
                        onChange={(e) => setNewRent(e.target.value)}
                        required
                      />
                      {increase > 0 && (
                        <p className={`mt-1 text-sm font-medium ${Number(newRent) > (maxIncrease ?? Infinity) ? "text-urgent" : "text-success"}`}>
                          +{increase.toFixed(2)} € ({increasePercent}%)
                          {Number(newRent) > (maxIncrease ?? Infinity) && " — Überschreitet Kappungsgrenze!"}
                        </p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="ri-date">Erhöhung ab</Label>
                      <Input id="ri-date" name="increase_date" type="date" required />
                    </div>

                    <div>
                      <Label htmlFor="ri-basis">Rechtsgrundlage</Label>
                      <select
                        id="ri-basis"
                        name="legal_basis"
                        className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                      >
                        <option value="">Bitte wählen...</option>
                        {legalBasisOptions.map((b) => (
                          <option key={b.value} value={b.value}>{b.label}</option>
                        ))}
                      </select>
                    </div>

                    {error && <p className="text-urgent">{error}</p>}
                    <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
                      {loading ? "Wird gespeichert..." : "Mieterhöhung planen"}
                    </Button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
