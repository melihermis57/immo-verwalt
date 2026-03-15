"use client";

import { useState } from "react";
import { UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addTenant } from "@/app/immobilien/actions";

export function AddTenantDialog({ unitId, propertyId, unitName }: { unitId: string; propertyId: string; unitName: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await addTenant(formData);
      setOpen(false);
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline" size="sm" className="min-h-[48px]">
        <UserPlus className="mr-1 h-4 w-4" />
        Mieter hinzufügen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Mieter hinzufügen">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Mieter für {unitName}</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <input type="hidden" name="unit_id" value={unitId} />
              <input type="hidden" name="property_id" value={propertyId} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="tenant-first">Vorname</Label>
                  <Input id="tenant-first" name="first_name" required />
                </div>
                <div>
                  <Label htmlFor="tenant-last">Nachname</Label>
                  <Input id="tenant-last" name="last_name" required />
                </div>
              </div>
              <div>
                <Label htmlFor="tenant-email">E-Mail (optional)</Label>
                <Input id="tenant-email" name="email" type="email" />
              </div>
              <div>
                <Label htmlFor="tenant-phone">Telefon (optional)</Label>
                <Input id="tenant-phone" name="phone" type="tel" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="tenant-move-in">Einzugsdatum</Label>
                  <Input id="tenant-move-in" name="move_in_date" type="date" required />
                </div>
                <div>
                  <Label htmlFor="tenant-contract-start">Vertragsbeginn</Label>
                  <Input id="tenant-contract-start" name="contract_start" type="date" required />
                </div>
              </div>
              <div>
                <Label htmlFor="tenant-contract-end">Vertragsende (optional, leer = unbefristet)</Label>
                <Input id="tenant-contract-end" name="contract_end" type="date" />
              </div>
              {error && <p className="text-urgent">{error}</p>}
              <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
                {loading ? "Wird gespeichert..." : "Mieter hinzufügen"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
