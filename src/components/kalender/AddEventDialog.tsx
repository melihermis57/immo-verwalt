"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addEventAction } from "@/app/kalender/actions";
import { useToast } from "@/components/shared/Toast";

const eventTypes = [
  { value: "maintenance", label: "Wartung" },
  { value: "contract_expiry", label: "Vertragsende" },
  { value: "rent_increase", label: "Mieterhöhung" },
  { value: "inspection", label: "Besichtigung" },
  { value: "custom", label: "Sonstiges" },
];

export function AddEventDialog({ properties }: { properties: Array<{ id: string; name: string }> }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { showToast } = useToast();

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await addEventAction(formData);
      setOpen(false);
      showToast("Termin wurde erstellt");
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Plus className="mr-2 h-5 w-5" />
        Termin hinzufügen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Neuer Termin">
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Neuer Termin</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="event-title">Titel</Label>
                <Input id="event-title" name="title" required placeholder="z.B. Heizungswartung" />
              </div>
              <div>
                <Label htmlFor="event-date">Datum</Label>
                <Input id="event-date" name="event_date" type="date" required />
              </div>
              <div>
                <Label htmlFor="event-type">Art</Label>
                <select
                  id="event-type"
                  name="event_type"
                  className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  required
                >
                  {eventTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              {properties.length > 0 && (
                <div>
                  <Label htmlFor="event-property">Immobilie (optional)</Label>
                  <select
                    id="event-property"
                    name="property_id"
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  >
                    <option value="">Keine Zuordnung</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <Label htmlFor="event-desc">Beschreibung (optional)</Label>
                <textarea
                  id="event-desc"
                  name="description"
                  rows={2}
                  className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                />
              </div>
              <div>
                <Label htmlFor="event-reminder">Erinnerung (Tage vorher)</Label>
                <Input id="event-reminder" name="reminder_days" type="number" defaultValue="7" min="0" />
              </div>
              {error && <p className="text-urgent">{error}</p>}
              <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
                {loading ? "Wird gespeichert..." : "Termin speichern"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
