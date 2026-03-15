"use client";

import { useState } from "react";
import { Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateUnit } from "@/app/immobilien/actions";

const statusOptions = [
  { value: "vacant", label: "Leer" },
  { value: "occupied", label: "Vermietet" },
  { value: "renovating", label: "Renovierung" },
];

type Unit = {
  id: string;
  name: string;
  floor: number | null;
  area_sqm: number | null;
  rooms: number | null;
  current_rent: number | null;
  status: string;
};

export function EditUnitDialog({ unit, propertyId }: { unit: Unit; propertyId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await updateUnit(unit.id, propertyId, formData);
      setOpen(false);
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-[48px] min-w-[48px] items-center justify-center text-muted-foreground hover:text-primary"
        title="Bearbeiten"
        aria-label="Einheit bearbeiten"
      >
        <Pencil className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Einheit bearbeiten">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Einheit bearbeiten</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="eu-name">Bezeichnung</Label>
                <Input id="eu-name" name="name" defaultValue={unit.name} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="eu-floor">Etage</Label>
                  <Input id="eu-floor" name="floor" type="number" defaultValue={unit.floor ?? ""} />
                </div>
                <div>
                  <Label htmlFor="eu-rooms">Zimmer</Label>
                  <Input id="eu-rooms" name="rooms" type="number" step="0.5" defaultValue={unit.rooms ?? ""} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="eu-area">Fläche (m²)</Label>
                  <Input id="eu-area" name="area_sqm" type="number" step="0.1" defaultValue={unit.area_sqm ?? ""} />
                </div>
                <div>
                  <Label htmlFor="eu-rent">Miete (€/Monat)</Label>
                  <Input id="eu-rent" name="current_rent" type="number" step="0.01" defaultValue={unit.current_rent ?? ""} />
                </div>
              </div>
              <div>
                <Label htmlFor="eu-status">Status</Label>
                <select
                  id="eu-status"
                  name="status"
                  defaultValue={unit.status}
                  className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                >
                  {statusOptions.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              {error && <p className="text-urgent">{error}</p>}
              <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
                {loading ? "Wird gespeichert..." : "Änderungen speichern"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
