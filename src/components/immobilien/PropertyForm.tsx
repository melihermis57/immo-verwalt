"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addProperty } from "@/app/immobilien/actions";
import { useToast } from "@/components/shared/Toast";

const propertyTypes = [
  { value: "apartment", label: "Wohnung" },
  { value: "house", label: "Haus" },
  { value: "multi_family", label: "Mehrfamilienhaus" },
  { value: "commercial", label: "Gewerbe" },
];

export function PropertyForm({ onSuccess }: { onSuccess?: () => void }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await addProperty(formData);
      onSuccess?.();
      showToast("Immobilie wurde hinzugefügt");
    } catch {
      setError("Fehler beim Speichern. Bitte versuchen Sie es erneut.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Bezeichnung</Label>
        <Input id="name" name="name" placeholder="z.B. Musterstraße 5" required />
      </div>
      <div>
        <Label htmlFor="street">Straße und Hausnummer</Label>
        <Input id="street" name="street" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="zip_code">PLZ</Label>
          <Input id="zip_code" name="zip_code" required />
        </div>
        <div>
          <Label htmlFor="city">Stadt</Label>
          <Input id="city" name="city" required />
        </div>
      </div>
      <div>
        <Label htmlFor="type">Art</Label>
        <select
          id="type"
          name="type"
          className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
          required
        >
          {propertyTypes.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor="notes">Notizen (optional)</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
        />
      </div>
      <div className="rounded-xl bg-muted p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            name="tight_housing_market"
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
        {loading ? "Wird gespeichert..." : "Immobilie hinzufügen"}
      </Button>
    </form>
  );
}
