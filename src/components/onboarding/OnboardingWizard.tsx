"use client";

import { useState, useEffect } from "react";
import { Building2, Home, Users, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addProperty, addUnit, addTenant } from "@/app/immobilien/actions";

const propertyTypes = [
  { value: "apartment", label: "Wohnung" },
  { value: "house", label: "Einfamilienhaus" },
  { value: "multi_family", label: "Mehrfamilienhaus" },
  { value: "commercial", label: "Gewerbe" },
];

type OnboardingWizardProps = {
  onComplete: () => void;
};

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Lock body scroll while wizard is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  // Stored IDs from created entities
  const [propertyId, setPropertyId] = useState("");
  const [unitId, setUnitId] = useState("");

  async function handleStep1(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      const result = await addProperty(formData);
      if (result?.id) {
        setPropertyId(result.id);
      }
      setStep(2);
    } catch {
      setError("Fehler beim Anlegen der Immobilie.");
    } finally {
      setLoading(false);
    }
  }

  async function handleStep2(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      formData.set("property_id", propertyId);
      const result = await addUnit(formData);
      if (result?.id) {
        setUnitId(result.id);
      }
      setStep(3);
    } catch {
      setError("Fehler beim Anlegen der Wohnung.");
    } finally {
      setLoading(false);
    }
  }

  async function handleStep3(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      formData.set("unit_id", unitId);
      formData.set("property_id", propertyId);
      await addTenant(formData);
      finishOnboarding();
    } catch {
      setError("Fehler beim Anlegen des Mieters.");
    } finally {
      setLoading(false);
    }
  }

  function finishOnboarding() {
    localStorage.setItem("onboarding_completed", "true");
    onComplete();
  }

  function skipStep() {
    if (step === 2) {
      // Skipping unit creation → also skip tenant (no unit to assign to)
      finishOnboarding();
    } else if (step === 3) {
      finishOnboarding();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95" role="dialog" aria-modal="true" aria-label="Onboarding">
      <div className="mx-4 w-full max-w-lg rounded-2xl border-[1.5px] border-border bg-card p-6 shadow-xl">
        {/* Step indicator */}
        <div className="mb-6 flex items-center justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full text-[0.9rem] font-bold transition-colors ${
                  s < step
                    ? "bg-success text-white"
                    : s === step
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {s < step ? <Check className="h-5 w-5" /> : s}
              </div>
              {s < 3 && (
                <div
                  className={`h-[2px] w-8 transition-colors ${
                    s < step ? "bg-success" : "bg-muted"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step 1: Property */}
        {step === 1 && (
          <form action={handleStep1} className="space-y-4">
            <div className="text-center mb-4">
              <Building2 className="mx-auto mb-2 h-10 w-10 text-primary" />
              <h2 className="text-[1.5rem] font-bold">Willkommen!</h2>
              <p className="text-muted-foreground">
                Legen Sie Ihre erste Immobilie an.
              </p>
            </div>

            <div>
              <Label htmlFor="ob-name">Name der Immobilie</Label>
              <Input
                id="ob-name"
                name="name"
                required
                placeholder="z.B. Musterstraße 1"
              />
            </div>
            <div>
              <Label htmlFor="ob-street">Straße</Label>
              <Input
                id="ob-street"
                name="street"
                required
                placeholder="Musterstraße 1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-zip">PLZ</Label>
                <Input id="ob-zip" name="zip_code" required placeholder="12345" />
              </div>
              <div>
                <Label htmlFor="ob-city">Stadt</Label>
                <Input id="ob-city" name="city" required placeholder="Berlin" />
              </div>
            </div>
            <div>
              <Label htmlFor="ob-type">Gebäudetyp</Label>
              <select
                id="ob-type"
                name="type"
                className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                required
              >
                {propertyTypes.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {error && <p className="text-urgent">{error}</p>}

            <Button
              type="submit"
              className="w-full min-h-[48px]"
              disabled={loading}
            >
              {loading ? "Wird angelegt..." : "Weiter →"}
            </Button>
          </form>
        )}

        {/* Step 2: Unit */}
        {step === 2 && (
          <form action={handleStep2} className="space-y-4">
            <div className="text-center mb-4">
              <Home className="mx-auto mb-2 h-10 w-10 text-primary" />
              <h2 className="text-[1.5rem] font-bold">Wohnung hinzufügen</h2>
              <p className="text-muted-foreground">
                Fügen Sie Ihre erste Wohnung hinzu.
              </p>
            </div>

            <div>
              <Label htmlFor="ob-unit-name">Bezeichnung</Label>
              <Input
                id="ob-unit-name"
                name="name"
                required
                placeholder="z.B. EG links, Whg. 1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-area">Fläche (m²)</Label>
                <Input
                  id="ob-area"
                  name="area_sqm"
                  type="number"
                  step="0.1"
                  placeholder="65"
                />
              </div>
              <div>
                <Label htmlFor="ob-rooms">Zimmer</Label>
                <Input
                  id="ob-rooms"
                  name="rooms"
                  type="number"
                  step="0.5"
                  placeholder="3"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="ob-rent">Kaltmiete (€/Monat)</Label>
              <Input
                id="ob-rent"
                name="current_rent"
                type="number"
                step="0.01"
                placeholder="650"
              />
            </div>

            {error && <p className="text-urgent">{error}</p>}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={skipStep}
                className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
              >
                Überspringen
              </button>
              <Button
                type="submit"
                className="flex-1 min-h-[48px]"
                disabled={loading}
              >
                {loading ? "Wird angelegt..." : "Weiter →"}
              </Button>
            </div>
          </form>
        )}

        {/* Step 3: Tenant */}
        {step === 3 && (
          <form action={handleStep3} className="space-y-4">
            <div className="text-center mb-4">
              <Users className="mx-auto mb-2 h-10 w-10 text-primary" />
              <h2 className="text-[1.5rem] font-bold">Mieter eintragen</h2>
              <p className="text-muted-foreground">
                Wer wohnt in Ihrer Wohnung? (Optional)
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-fn">Vorname</Label>
                <Input id="ob-fn" name="first_name" required placeholder="Max" />
              </div>
              <div>
                <Label htmlFor="ob-ln">Nachname</Label>
                <Input
                  id="ob-ln"
                  name="last_name"
                  required
                  placeholder="Mustermann"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="ob-email">E-Mail (optional)</Label>
              <Input
                id="ob-email"
                name="email"
                type="email"
                placeholder="max@beispiel.de"
              />
            </div>
            <div>
              <Label htmlFor="ob-phone">Telefon (optional)</Label>
              <Input
                id="ob-phone"
                name="phone"
                type="tel"
                placeholder="0151 12345678"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-move">Einzugsdatum</Label>
                <Input id="ob-move" name="move_in_date" type="date" required />
              </div>
              <div>
                <Label htmlFor="ob-contract">Vertragsbeginn</Label>
                <Input id="ob-contract" name="contract_start" type="date" required />
              </div>
            </div>

            {error && <p className="text-urgent">{error}</p>}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={skipStep}
                className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted"
              >
                Überspringen
              </button>
              <Button
                type="submit"
                className="flex-1 min-h-[48px]"
                disabled={loading}
              >
                {loading ? "Wird angelegt..." : "Fertig ✓"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
