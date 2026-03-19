"use client";

import { useState } from "react";
import { Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProperty } from "@/app/immobilien/actions";

const propertyTypes = [
  { value: "apartment", label: "Wohnung" },
  { value: "house", label: "Haus" },
  { value: "multi_family", label: "Mehrfamilienhaus" },
  { value: "commercial", label: "Gewerbe" },
];

type Property = {
  id: string;
  name: string;
  street: string;
  zip_code: string;
  city: string;
  type: string;
  notes: string | null;
  tight_housing_market: boolean;
};

export function EditPropertyDialog({ property }: { property: Property }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await updateProperty(property.id, formData);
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
        aria-label="Immobilie bearbeiten"
      >
        <Pencil className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Immobilie bearbeiten">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Immobilie bearbeiten</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="edit-name">Bezeichnung</Label>
                <Input id="edit-name" name="name" defaultValue={property.name} required />
              </div>
              <div>
                <Label htmlFor="edit-street">Straße und Hausnummer</Label>
                <Input id="edit-street" name="street" defaultValue={property.street} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="edit-zip">PLZ</Label>
                  <Input id="edit-zip" name="zip_code" defaultValue={property.zip_code} required />
                </div>
                <div>
                  <Label htmlFor="edit-city">Stadt</Label>
                  <Input id="edit-city" name="city" defaultValue={property.city} required />
                </div>
              </div>
              <div>
                <Label htmlFor="edit-type">Art</Label>
                <select
                  id="edit-type"
                  name="type"
                  defaultValue={property.type}
                  className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  required
                >
                  {propertyTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="edit-notes">Notizen (optional)</Label>
                <textarea
                  id="edit-notes"
                  name="notes"
                  rows={3}
                  defaultValue={property.notes ?? ""}
                  className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                />
              </div>
              <div className="rounded-xl bg-muted p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="tight_housing_market"
                    defaultChecked={property.tight_housing_market}
                    className="mt-1 h-5 w-5 rounded border-input accent-primary"
                  />
                  <div>
                    <span className="text-base font-medium">
                      Angespannter Wohnungsmarkt
                    </span>
                    <span className="block text-sm text-muted-foreground mt-1">
                      Reduzierte Kappungsgrenze von 15% statt 20%.
                      Betrifft u.a. Berlin, München, Hamburg, Frankfurt, Stuttgart,
                      Köln, Düsseldorf, Leipzig und viele weitere Städte.
                      Die Liste wird von den Landesregierungen festgelegt und kann
                      sich ändern. Fragen Sie im Zweifel bei Ihrer Gemeinde nach.
                    </span>
                  </div>
                </label>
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
