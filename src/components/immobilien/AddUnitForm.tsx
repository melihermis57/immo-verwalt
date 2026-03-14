"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addUnit } from "@/app/immobilien/actions";

export function AddUnitForm({ propertyId, onSuccess }: { propertyId: string; onSuccess?: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await addUnit(formData);
      onSuccess?.();
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <input type="hidden" name="property_id" value={propertyId} />
      <div>
        <Label htmlFor="unit-name">Bezeichnung</Label>
        <Input id="unit-name" name="name" placeholder="z.B. Wohnung 2. OG links" required />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <Label htmlFor="floor">Stockwerk</Label>
          <Input id="floor" name="floor" type="number" />
        </div>
        <div>
          <Label htmlFor="area_sqm">Fläche (m²)</Label>
          <Input id="area_sqm" name="area_sqm" type="number" step="0.1" />
        </div>
        <div>
          <Label htmlFor="rooms">Zimmer</Label>
          <Input id="rooms" name="rooms" type="number" step="0.5" />
        </div>
      </div>
      <div>
        <Label htmlFor="current_rent">Kaltmiete (€/Monat)</Label>
        <Input id="current_rent" name="current_rent" type="number" step="0.01" />
      </div>
      {error && <p className="text-urgent">{error}</p>}
      <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
        {loading ? "Wird gespeichert..." : "Einheit hinzufügen"}
      </Button>
    </form>
  );
}
