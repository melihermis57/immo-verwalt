# Runde 5: Nebenkostenabrechnung + Mieterhöhung verschieben

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Nebenkostenabrechnung as a feature on the property detail page. Move Mieterhöhung from Finanzen to the property detail page. Move Leerstand-Warnung to Dashboard. Keep the architecture simple: default distribution key = Wohnfläche, no manual Umlageschlüssel config for MVP.

**Architecture:** Nebenkosten calculation engine sums all umlagefähig expenses for a property+year, distributes by unit area (pro-rata for partial-year tenants), generates per-tenant breakdown and PDF. Wizard lives on property detail page. Mieterhöhung components are relocated to property detail as well. VacancyWarning moves to Dashboard.

**Tech Stack:** Next.js 16 App Router, Supabase PostgreSQL, Tailwind CSS, TypeScript, jsPDF

---

## File Structure

| File | Action | Responsibility |
|------|--------|---------------|
| `src/lib/data/nebenkosten.ts` | Create | Calculation engine: sum expenses, distribute by area, pro-rate by occupancy |
| `src/lib/pdf/nebenkosten-report.ts` | Create | PDF generator for Nebenkostenabrechnung |
| `src/components/nebenkostenabrechnung/NebenkostenWizard.tsx` | Create | 3-step wizard: select year → review → generate PDF |
| `src/components/nebenkostenabrechnung/TenantShareCard.tsx` | Create | Per-tenant cost breakdown card |
| `src/app/immobilien/[id]/page.tsx` | Modify | Add Nebenkosten button + Mieterhöhung section |
| `src/app/page.tsx` | Modify | Add VacancyWarning to Dashboard |
| `supabase/migrations/004_betrkv_mappings.sql` | Create | BetrKV reference table (for PDF labeling) |
| `src/types/database.ts` | Modify | Add betrkv_mappings types |

---

## Chunk 1: Nebenkosten Calculation Engine

### Task 1: Create the calculation engine

**Files:**
- Create: `src/lib/data/nebenkosten.ts`

- [ ] **Step 1: Define types**

```ts
import { createClient } from "@/lib/supabase/server";

export type TenantShare = {
  tenant: { id: string; firstName: string; lastName: string };
  unit: { id: string; name: string; areaSqm: number };
  moveIn: string;
  moveOut: string | null;
  occupancyDays: number;
  totalDays: number;
  areaShare: number; // percentage of total area
  allocatedCosts: number;
  perCategory: { category: string; label: string; amount: number }[];
};

export type NebenkostenResult = {
  property: { id: string; name: string; street: string; city: string };
  year: number;
  totalRecoverableCosts: number;
  totalPropertyArea: number;
  tenantShares: TenantShare[];
  costsByCategory: { category: string; label: string; total: number }[];
  warnings: string[];
};
```

- [ ] **Step 2: Implement calculateNebenkosten**

```ts
const categoryLabels: Record<string, string> = {
  repair: "Reparaturen",
  insurance: "Versicherungen",
  tax: "Grundsteuer & Abgaben",
  energy: "Heizung & Energie",
  utilities: "Wasser & Entsorgung",
  maintenance: "Haus & Garten",
  management: "Verwaltung",
  financing: "Zinsen & Kredit",
  other: "Sonstiges",
};

export async function calculateNebenkosten(
  propertyId: string,
  year: number
): Promise<NebenkostenResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // 1. Fetch property with ownership check
  const { data: property } = await supabase
    .from("properties")
    .select("id, name, street, city")
    .eq("id", propertyId)
    .eq("owner_id", user.id)
    .single();
  if (!property) throw new Error("Immobilie nicht gefunden");

  // 2. Fetch all umlagefähig expenses for this property + year
  const startDate = `${year}-01-01`;
  const endDate = `${year + 1}-01-01`;
  const { data: expenses } = await supabase
    .from("expenses")
    .select("id, category, amount, is_recoverable")
    .eq("property_id", propertyId)
    .eq("owner_id", user.id)
    .eq("is_recoverable", true)
    .gte("expense_date", startDate)
    .lt("expense_date", endDate);

  const allExpenses = expenses ?? [];
  const totalRecoverableCosts = allExpenses.reduce((s, e) => s + e.amount, 0);

  // Group by category
  const catMap = new Map<string, number>();
  for (const e of allExpenses) {
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount);
  }
  const costsByCategory = Array.from(catMap.entries())
    .map(([category, total]) => ({
      category,
      label: categoryLabels[category] ?? category,
      total,
    }))
    .sort((a, b) => b.total - a.total);

  // 3. Fetch units for this property
  const { data: units } = await supabase
    .from("units")
    .select("id, name, area_sqm")
    .eq("property_id", propertyId);

  const allUnits = units ?? [];
  const warnings: string[] = [];

  // Validate: all units need area_sqm for distribution
  const unitsWithArea = allUnits.filter(u => u.area_sqm != null && u.area_sqm > 0);
  const unitsWithoutArea = allUnits.filter(u => !u.area_sqm || u.area_sqm <= 0);
  if (unitsWithoutArea.length > 0) {
    warnings.push(
      `${unitsWithoutArea.length} Einheit(en) ohne Wohnfläche: ${unitsWithoutArea.map(u => u.name).join(", ")}. Bitte Wohnfläche eintragen.`
    );
  }

  const totalPropertyArea = unitsWithArea.reduce((s, u) => s + (u.area_sqm ?? 0), 0);

  if (totalPropertyArea === 0) {
    return {
      property, year, totalRecoverableCosts, totalPropertyArea: 0,
      tenantShares: [], costsByCategory, warnings: [...warnings, "Keine Wohnfläche vorhanden — Verteilung nicht möglich."],
    };
  }

  // 4. Fetch tenants for these units
  const unitIds = unitsWithArea.map(u => u.id);
  const { data: tenants } = await supabase
    .from("tenants")
    .select("id, first_name, last_name, unit_id, move_in_date, move_out_date")
    .in("unit_id", unitIds)
    .eq("owner_id", user.id);

  const allTenants = tenants ?? [];

  // 5. Calculate days in year
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 1);
  const totalDays = Math.round((yearEnd.getTime() - yearStart.getTime()) / (1000 * 60 * 60 * 24));

  // 6. Calculate per-tenant shares
  const tenantShares: TenantShare[] = [];

  for (const tenant of allTenants) {
    const unit = unitsWithArea.find(u => u.id === tenant.unit_id);
    if (!unit) continue;

    // Calculate occupancy days in this year
    const moveIn = new Date(tenant.move_in_date);
    const moveOut = tenant.move_out_date ? new Date(tenant.move_out_date) : null;

    const occStart = moveIn < yearStart ? yearStart : moveIn;
    const occEnd = moveOut && moveOut < yearEnd ? moveOut : yearEnd;
    const occupancyDays = Math.max(0, Math.round((occEnd.getTime() - occStart.getTime()) / (1000 * 60 * 60 * 24)));

    if (occupancyDays === 0) continue;

    // Area share
    const areaShare = (unit.area_sqm ?? 0) / totalPropertyArea;
    // Time-weighted share
    const timeWeight = occupancyDays / totalDays;
    const shareWeight = areaShare * timeWeight;

    // Allocate costs per category
    const perCategory = costsByCategory.map(cat => ({
      category: cat.category,
      label: cat.label,
      amount: Math.round(cat.total * shareWeight * 100) / 100,
    }));

    const allocatedCosts = perCategory.reduce((s, c) => s + c.amount, 0);

    tenantShares.push({
      tenant: { id: tenant.id, firstName: tenant.first_name, lastName: tenant.last_name },
      unit: { id: unit.id, name: unit.name, areaSqm: unit.area_sqm ?? 0 },
      moveIn: tenant.move_in_date,
      moveOut: tenant.move_out_date,
      occupancyDays,
      totalDays,
      areaShare: Math.round(areaShare * 10000) / 100, // percentage with 2 decimals
      allocatedCosts: Math.round(allocatedCosts * 100) / 100,
      perCategory,
    });
  }

  // Warnings for completeness
  const expectedCategories = ["energy", "utilities", "tax", "insurance"];
  for (const cat of expectedCategories) {
    if (!catMap.has(cat)) {
      warnings.push(`Keine Ausgaben für "${categoryLabels[cat]}" im Jahr ${year} erfasst.`);
    }
  }

  if (allExpenses.length === 0) {
    warnings.push(`Keine umlagefähigen Ausgaben für ${year} gefunden.`);
  }

  return {
    property,
    year,
    totalRecoverableCosts: Math.round(totalRecoverableCosts * 100) / 100,
    totalPropertyArea,
    tenantShares,
    costsByCategory,
    warnings,
  };
}
```

- [ ] **Step 2: Verify build, commit**

```bash
git add src/lib/data/nebenkosten.ts
git commit -m "feat: add Nebenkosten calculation engine with area-based pro-rata distribution"
```

---

## Chunk 2: PDF Generator

### Task 2: Create Nebenkosten PDF

**Files:**
- Create: `src/lib/pdf/nebenkosten-report.ts`

- [ ] **Step 1: Create the PDF generator**

```ts
import jsPDF from "jspdf";
import type { NebenkostenResult } from "@/lib/data/nebenkosten";

export function generateNebenkostenReport(result: NebenkostenResult): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - 2 * margin;
  let y = margin;

  function addPageIfNeeded(neededHeight: number) {
    if (y + neededHeight > 270) {
      doc.addPage();
      y = margin;
    }
  }

  // === HEADER ===
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("Nebenkostenabrechnung", margin, y);
  y += 8;

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`Abrechnungszeitraum: 01.01.${result.year} – 31.12.${result.year}`, margin, y);
  y += 6;

  // Property info
  doc.setFont("helvetica", "bold");
  doc.text(result.property.name, margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.text(`${result.property.street}, ${result.property.city}`, margin, y);
  y += 5;
  doc.text(`Gesamtwohnfläche: ${result.totalPropertyArea.toLocaleString("de-DE")} m²`, margin, y);
  y += 10;

  // === COST OVERVIEW ===
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("Gesamtkosten (umlagefähig)", margin, y);
  y += 7;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  // Table header
  doc.setFillColor(240, 240, 245);
  doc.rect(margin, y - 4, contentWidth, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.text("Kostenart", margin + 2, y);
  doc.text("Betrag", margin + contentWidth - 2, y, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  for (const cat of result.costsByCategory) {
    addPageIfNeeded(6);
    doc.text(cat.label, margin + 2, y);
    doc.text(`${cat.total.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`, margin + contentWidth - 2, y, { align: "right" });
    y += 5;
  }

  // Total line
  y += 2;
  doc.setDrawColor(0);
  doc.line(margin, y, margin + contentWidth, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.text("Gesamt", margin + 2, y);
  doc.text(
    `${result.totalRecoverableCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`,
    margin + contentWidth - 2, y, { align: "right" }
  );
  y += 10;

  // === PER-TENANT SECTIONS ===
  for (const share of result.tenantShares) {
    addPageIfNeeded(60);

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(
      `Abrechnung für ${share.tenant.firstName} ${share.tenant.lastName}`,
      margin, y
    );
    y += 6;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Einheit: ${share.unit.name} (${share.unit.areaSqm} m²)`, margin, y);
    y += 5;

    const moveOutText = share.moveOut
      ? new Date(share.moveOut).toLocaleDateString("de-DE")
      : "laufend";
    doc.text(
      `Zeitraum: ${new Date(share.moveIn).toLocaleDateString("de-DE")} – ${moveOutText}`,
      margin, y
    );
    y += 5;
    doc.text(
      `Nutzungstage: ${share.occupancyDays} von ${share.totalDays} Tagen | Flächenanteil: ${share.areaShare}%`,
      margin, y
    );
    y += 7;

    // Per-category breakdown
    doc.setFillColor(240, 240, 245);
    doc.rect(margin, y - 4, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.text("Kostenart", margin + 2, y);
    doc.text("Anteil", margin + contentWidth - 2, y, { align: "right" });
    y += 6;

    doc.setFont("helvetica", "normal");
    for (const cat of share.perCategory) {
      if (cat.amount === 0) continue;
      addPageIfNeeded(6);
      doc.text(cat.label, margin + 2, y);
      doc.text(
        `${cat.amount.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`,
        margin + contentWidth - 2, y, { align: "right" }
      );
      y += 5;
    }

    // Tenant total
    y += 2;
    doc.line(margin, y, margin + contentWidth, y);
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Gesamtanteil", margin + 2, y);
    doc.text(
      `${share.allocatedCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`,
      margin + contentWidth - 2, y, { align: "right" }
    );
    y += 12;
  }

  // === FOOTER ===
  addPageIfNeeded(20);
  y += 5;
  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(120);
  doc.text("Erstellt gemäß § 556 BGB / Betriebskostenverordnung (BetrKV)", margin, y);
  y += 4;
  doc.text(
    `Erstellt am ${new Date().toLocaleDateString("de-DE")} mit ImmoVerwalt`,
    margin, y
  );

  return doc;
}
```

- [ ] **Step 2: Verify build, commit**

```bash
git add src/lib/pdf/nebenkosten-report.ts
git commit -m "feat: add Nebenkostenabrechnung PDF generator"
```

---

## Chunk 3: Wizard UI

### Task 3: Create TenantShareCard

**Files:**
- Create: `src/components/nebenkostenabrechnung/TenantShareCard.tsx`

- [ ] **Step 1: Create the component**

```tsx
import type { TenantShare } from "@/lib/data/nebenkosten";

export function TenantShareCard({ share }: { share: TenantShare }) {
  const moveOutText = share.moveOut
    ? new Date(share.moveOut).toLocaleDateString("de-DE")
    : "laufend";

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-base font-bold">
          {share.tenant.firstName} {share.tenant.lastName}
        </h3>
        <span className="text-[1.1rem] font-extrabold text-primary">
          {share.allocatedCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €
        </span>
      </div>

      <div className="mb-3 text-[0.85rem] text-muted-foreground">
        <p>{share.unit.name} · {share.unit.areaSqm} m² · Anteil {share.areaShare}%</p>
        <p>{share.occupancyDays} von {share.totalDays} Tagen ({new Date(share.moveIn).toLocaleDateString("de-DE")} – {moveOutText})</p>
      </div>

      <div className="space-y-1">
        {share.perCategory
          .filter(c => c.amount > 0)
          .map(cat => (
            <div key={cat.category} className="flex items-center justify-between text-[0.9rem]">
              <span>{cat.label}</span>
              <span className="font-medium">{cat.amount.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €</span>
            </div>
          ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/nebenkostenabrechnung/TenantShareCard.tsx
git commit -m "feat: add TenantShareCard component"
```

### Task 4: Create NebenkostenWizard

**Files:**
- Create: `src/components/nebenkostenabrechnung/NebenkostenWizard.tsx`

- [ ] **Step 1: Create the wizard**

```tsx
"use client";

import { useState } from "react";
import { FileText, AlertTriangle, ChevronRight, ChevronLeft, Download, X, Loader2 } from "lucide-react";
import { useToast } from "@/components/shared/Toast";
import { TenantShareCard } from "./TenantShareCard";
import type { NebenkostenResult } from "@/lib/data/nebenkosten";

type Props = {
  propertyId: string;
  propertyName: string;
};

export function NebenkostenWizard({ propertyId, propertyName }: Props) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [year, setYear] = useState(new Date().getFullYear() - 1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<NebenkostenResult | null>(null);
  const { showToast } = useToast();

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 1 - i);

  async function handleCalculate() {
    setLoading(true);
    try {
      const res = await fetch(`/api/nebenkosten?propertyId=${propertyId}&year=${year}`);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setResult(data);
      setStep(2);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fehler bei Berechnung", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadPDF() {
    if (!result) return;
    try {
      const { generateNebenkostenReport } = await import("@/lib/pdf/nebenkosten-report");
      const doc = generateNebenkostenReport(result);
      doc.save(`Nebenkostenabrechnung_${propertyName}_${year}.pdf`);
      showToast("PDF wurde heruntergeladen");
    } catch {
      showToast("Fehler beim PDF-Export", "error");
    }
  }

  function handleClose() {
    setOpen(false);
    setStep(1);
    setResult(null);
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-primary px-4 py-3 text-base font-semibold text-primary transition-colors hover:bg-primary/5"
      >
        <FileText className="h-5 w-5" />
        Jahresabrechnung erstellen
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Nebenkostenabrechnung"
        >
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">
                {step === 1 ? "Jahr auswählen" : "Vorschau"}
              </h2>
              <button onClick={handleClose} className="flex min-h-[48px] min-w-[48px] items-center justify-center" aria-label="Schließen">
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Step indicator */}
            <div className="mb-4 flex gap-2">
              <div className={`h-1.5 flex-1 rounded-full ${step >= 1 ? "bg-primary" : "bg-muted"}`} />
              <div className={`h-1.5 flex-1 rounded-full ${step >= 2 ? "bg-primary" : "bg-muted"}`} />
            </div>

            {/* STEP 1: Select year */}
            {step === 1 && (
              <div className="space-y-4">
                <p className="text-base text-muted-foreground">
                  Wählen Sie das Abrechnungsjahr für <strong>{propertyName}</strong>.
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {yearOptions.map(y => (
                    <button
                      key={y}
                      onClick={() => setYear(y)}
                      className={`min-h-[56px] rounded-xl border-2 text-lg font-semibold transition-all ${
                        year === y
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40"
                      }`}
                      aria-pressed={year === y}
                    >
                      {y}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleCalculate}
                  disabled={loading}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground"
                >
                  {loading ? (
                    <><Loader2 className="h-5 w-5 animate-spin" /> Wird berechnet...</>
                  ) : (
                    <>Berechnen <ChevronRight className="h-5 w-5" /></>
                  )}
                </button>
              </div>
            )}

            {/* STEP 2: Preview results */}
            {step === 2 && result && (
              <div className="space-y-4">
                {/* Warnings */}
                {result.warnings.length > 0 && (
                  <div className="rounded-xl border border-warning bg-warning/10 p-3">
                    <div className="mb-1 flex items-center gap-2 font-semibold text-warning">
                      <AlertTriangle className="h-5 w-5" />
                      Hinweise
                    </div>
                    <ul className="ml-7 list-disc text-[0.9rem]">
                      {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}

                {/* Summary */}
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-[0.85rem] text-muted-foreground">Umlagefähige Gesamtkosten {result.year}</div>
                  <div className="text-[1.5rem] font-extrabold">
                    {result.totalRecoverableCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €
                  </div>
                  <div className="mt-2 text-[0.85rem] text-muted-foreground">
                    {result.costsByCategory.length} Kostenarten · {result.totalPropertyArea} m² Gesamtfläche
                  </div>
                </div>

                {/* Per-category breakdown */}
                <div className="space-y-1">
                  {result.costsByCategory.map(cat => (
                    <div key={cat.category} className="flex items-center justify-between rounded-lg px-3 py-2 text-base odd:bg-muted/30">
                      <span>{cat.label}</span>
                      <span className="font-semibold">{cat.total.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €</span>
                    </div>
                  ))}
                </div>

                {/* Tenant shares */}
                {result.tenantShares.length > 0 ? (
                  <div>
                    <div className="mb-2 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
                      PRO MIETER
                    </div>
                    <div className="space-y-3">
                      {result.tenantShares.map(share => (
                        <TenantShareCard key={share.tenant.id} share={share} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border-2 border-dashed border-border p-4 text-center text-muted-foreground">
                    Keine Mieter im Abrechnungszeitraum gefunden.
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setStep(1)}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-base font-semibold"
                  >
                    <ChevronLeft className="h-5 w-5" /> Zurück
                  </button>
                  <button
                    onClick={handleDownloadPDF}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground"
                  >
                    <Download className="h-5 w-5" /> PDF Export
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/nebenkostenabrechnung/NebenkostenWizard.tsx src/components/nebenkostenabrechnung/TenantShareCard.tsx
git commit -m "feat: add NebenkostenWizard with 2-step flow"
```

### Task 5: Create API Route for Nebenkosten

**Files:**
- Create: `src/app/api/nebenkosten/route.ts`

- [ ] **Step 1: Create the API route**

```ts
import { NextRequest, NextResponse } from "next/server";
import { calculateNebenkosten } from "@/lib/data/nebenkosten";

export async function GET(request: NextRequest) {
  try {
    const propertyId = request.nextUrl.searchParams.get("propertyId");
    const yearStr = request.nextUrl.searchParams.get("year");

    if (!propertyId || !yearStr) {
      return NextResponse.json({ error: "propertyId and year required" }, { status: 400 });
    }

    const year = Number(yearStr);
    if (isNaN(year) || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Invalid year" }, { status: 400 });
    }

    const result = await calculateNebenkosten(propertyId, year);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/nebenkosten/route.ts
git commit -m "feat: add API route for Nebenkosten calculation"
```

---

## Chunk 4: Integration into Property Detail Page

### Task 6: Add Nebenkosten + Mieterhöhung to Property Detail

**Files:**
- Modify: `src/app/immobilien/[id]/page.tsx`

- [ ] **Step 1: Read current property detail page to understand structure**

Read the file first, then make targeted additions.

- [ ] **Step 2: Import NebenkostenWizard**

```ts
import { NebenkostenWizard } from "@/components/nebenkostenabrechnung/NebenkostenWizard";
```

- [ ] **Step 3: Add NebenkostenWizard to the page**

Add after the units/tenants section:
```tsx
{/* Nebenkostenabrechnung */}
<div>
  <div className="mb-2 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
    ABRECHNUNG
  </div>
  <NebenkostenWizard propertyId={property.id} propertyName={property.name} />
</div>
```

- [ ] **Step 4: Import and add RentIncreaseWizard + RentIncreaseList**

Move the rent increase imports from the Finanzen page. Fetch the required data (units with tenants, rent increases for this property, owner name).

```tsx
import { RentIncreaseWizard } from "@/components/mieterhohung/RentIncreaseWizard";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";
```

Note: RentIncreaseWizard and RentIncreaseList currently show ALL rent increases. They need to be filtered by property. If the components don't support property filtering, add an optional `propertyId` filter prop and filter in the component or in the data fetching.

- [ ] **Step 5: Verify build, commit**

```bash
git add src/app/immobilien/[id]/page.tsx
git commit -m "feat: add Nebenkosten wizard and Mieterhöhung to property detail page"
```

### Task 7: Move VacancyWarning to Dashboard

**Files:**
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Read Dashboard page**

- [ ] **Step 2: Import and add VacancyWarning**

```tsx
import { VacancyWarning } from "@/components/finanzen/VacancyWarning";
```

Fetch vacancy data from `getFinanceData()` and pass to `VacancyWarning`.

- [ ] **Step 3: Verify build, commit**

```bash
git add src/app/page.tsx
git commit -m "feat: move VacancyWarning to Dashboard"
```

### Task 8: Final verification

- [ ] **Step 1: Run full build**

```bash
npx next build
```

- [ ] **Step 2: Check all removed imports compile clean**

Verify that the Finanzen page (modified in Runde 4) still builds without the removed components.

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "feat: Runde 5 — Nebenkostenabrechnung, Mieterhöhung auf Immobilie, Leerstand auf Dashboard"
```
