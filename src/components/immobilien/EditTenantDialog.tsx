"use client";

import { useState } from "react";
import { Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateTenant } from "@/app/immobilien/actions";

type Tenant = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  move_in_date: string;
  contract_start: string;
  contract_end: string | null;
};

export function EditTenantDialog({ tenant, propertyId }: { tenant: Tenant; propertyId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await updateTenant(tenant.id, propertyId, formData);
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
        aria-label="Mieter bearbeiten"
      >
        <Pencil className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Mieter bearbeiten">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Mieter bearbeiten</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="et-first">Vorname</Label>
                  <Input id="et-first" name="first_name" defaultValue={tenant.first_name} required />
                </div>
                <div>
                  <Label htmlFor="et-last">Nachname</Label>
                  <Input id="et-last" name="last_name" defaultValue={tenant.last_name} required />
                </div>
              </div>
              <div>
                <Label htmlFor="et-email">E-Mail (optional)</Label>
                <Input id="et-email" name="email" type="email" defaultValue={tenant.email ?? ""} />
              </div>
              <div>
                <Label htmlFor="et-phone">Telefon (optional)</Label>
                <Input id="et-phone" name="phone" type="tel" defaultValue={tenant.phone ?? ""} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="et-move-in">Einzugsdatum</Label>
                  <Input id="et-move-in" name="move_in_date" type="date" defaultValue={tenant.move_in_date} required />
                </div>
                <div>
                  <Label htmlFor="et-contract-start">Vertragsbeginn</Label>
                  <Input id="et-contract-start" name="contract_start" type="date" defaultValue={tenant.contract_start} required />
                </div>
              </div>
              <div>
                <Label htmlFor="et-contract-end">Vertragsende (leer = unbefristet)</Label>
                <Input id="et-contract-end" name="contract_end" type="date" defaultValue={tenant.contract_end ?? ""} />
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
