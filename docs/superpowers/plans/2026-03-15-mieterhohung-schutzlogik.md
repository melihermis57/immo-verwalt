# Mieterhöhungs-Schutzlogik Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Overhaul the rent increase wizard to protect landlords from legally invalid rent increases through correct Kappungsgrenze calculation, historical rent data, waiting period validation, and legal information — as an advisor, not a blocker.

**Architecture:** Extend the existing 3-step wizard with a history query for first-time units, split Step 2 into Normal (§558) vs Modernisierung (§559) variants, add server-side validation in actions.ts, and provide legal info via tooltips, FAQ accordion, and pre-submit checklist. New `tight_housing_market` boolean on properties table determines 15% vs 20% cap.

**Tech Stack:** Next.js 16 App Router, Supabase PostgreSQL, TypeScript, Tailwind CSS, jsPDF

---

## File Structure

| File | Responsibility |
|------|---------------|
| `supabase/migrations/004_rent_increase_enhancements.sql` | DB migration: `tight_housing_market` on properties, `historical` status on rent_increases |
| `src/types/database.ts` | Type updates: `tight_housing_market`, `RentIncreaseStatus` with `historical` |
| `src/lib/data/rent-increases.ts` | New `calculateRentIncreaseConstraints()` + `createHistoricalRentIncrease()` |
| `src/lib/legal-terms.ts` | 6 new tooltip entries |
| `src/lib/rent-increase-validation.ts` | Pure functions: date calculations, Kappungsgrenze math (shared client+server) |
| `src/components/mieterhohung/RentIncreaseWizard.tsx` | Rewrite: history query, Step 2a/2b split, checklist, soft block |
| `src/components/mieterhohung/RentIncreaseFAQ.tsx` | New: 6-section accordion |
| `src/components/mieterhohung/RentIncreaseList.tsx` | Filter out `historical` entries |
| `src/app/mieterhohung/actions.ts` | Server-side Kappungsgrenze validation |
| `src/app/mieterhohung/page.tsx` | Add FAQ, pass `tight_housing_market` data |
| `src/lib/pdf/rent-increase-letter.ts` | Add Überlegungsfrist date, correct legal basis text |
| `src/components/immobilien/EditPropertyDialog.tsx` | Add `tight_housing_market` toggle |
| `src/app/immobilien/actions.ts` | Accept `tight_housing_market` in update |
| `src/lib/data/notifications.ts` | Use historical increases in calculation |

---

## Chunk 1: Database & Types

### Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/004_rent_increase_enhancements.sql`

- [ ] **Step 1: Write the migration SQL**

```sql
-- Add tight_housing_market to properties
ALTER TABLE properties ADD COLUMN tight_housing_market boolean DEFAULT false NOT NULL;

-- Add 'historical' to rent_increase_status enum
ALTER TYPE rent_increase_status ADD VALUE 'historical';
```

- [ ] **Step 2: Verify migration file exists**

Run: `cat supabase/migrations/004_rent_increase_enhancements.sql`
Expected: The SQL above

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/004_rent_increase_enhancements.sql
git commit -m "feat: add tight_housing_market and historical status migration"
```

### Task 2: Update TypeScript Types

**Files:**
- Modify: `src/types/database.ts`

- [ ] **Step 1: Add `historical` to RentIncreaseStatus**

In `src/types/database.ts`, change line 4:
```typescript
// Before:
export type RentIncreaseStatus = "planned" | "sent" | "accepted" | "rejected";

// After:
export type RentIncreaseStatus = "planned" | "sent" | "accepted" | "rejected" | "historical";
```

- [ ] **Step 2: Add `tight_housing_market` to properties Row**

In the `properties.Row` type, add after `notes: string | null;`:
```typescript
tight_housing_market: boolean;
```

- [ ] **Step 3: Add `tight_housing_market` to properties Insert**

In the `properties.Insert` type, add after `notes?: string | null;`:
```typescript
tight_housing_market?: boolean;
```

- [ ] **Step 4: Add `tight_housing_market` to properties Update**

In the `properties.Update` type, add after `notes?: string | null;`:
```typescript
tight_housing_market?: boolean;
```

- [ ] **Step 5: Verify the app builds**

Run: `npx next build`
Expected: Build succeeds (or only pre-existing warnings)

- [ ] **Step 6: Commit**

```bash
git add src/types/database.ts
git commit -m "feat: add tight_housing_market and historical status types"
```

---

## Chunk 2: Validation Logic (Pure Functions)

### Task 3: Create Rent Increase Validation Module

This module contains pure functions that work both client-side and server-side. No Supabase imports — just math and date logic.

**Files:**
- Create: `src/lib/rent-increase-validation.ts`

- [ ] **Step 1: Create the validation module with all pure functions**

```typescript
/**
 * Pure validation functions for rent increase calculations.
 * Used both client-side (wizard) and server-side (actions).
 * No Supabase or framework imports — just math and dates.
 */

export type RentIncreaseHistory = {
  old_rent: number;
  new_rent: number;
  increase_date: string; // ISO date string
  status: string;
};

export type RentIncreaseConstraints = {
  /** Maximum allowed new rent based on Kappungsgrenze */
  maxNewRent: number;
  /** Remaining budget in euros */
  remainingBudget: number;
  /** Cap percentage (15 or 20) */
  capPercent: 15 | 20;
  /** Rent at start of 3-year window */
  rentThreeYearsAgo: number;
  /** Total increases in 3-year window */
  previousIncreasesTotal: number;
  /** Recommended effective date (ISO string) */
  recommendedDate: string;
  /** End of waiting period (ISO string) */
  waitingPeriodEnd: string | null;
  /** Whether historical data exists for this unit */
  hasHistory: boolean;
};

/**
 * Calculate the rent that was in effect 3 years ago by walking backwards
 * through the increase history.
 */
export function calculateRentThreeYearsAgo(
  currentRent: number,
  increases: RentIncreaseHistory[],
  referenceDate: Date = new Date()
): number {
  const threeYearsAgo = new Date(referenceDate);
  threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);

  // Sort by date ascending
  const sorted = [...increases]
    .filter((i) => ["accepted", "sent", "planned", "historical"].includes(i.status))
    .sort((a, b) => a.increase_date.localeCompare(b.increase_date));

  // Find the oldest increase within the 3-year window
  const inWindow = sorted.filter((i) => i.increase_date >= threeYearsAgo.toISOString().split("T")[0]);

  if (inWindow.length === 0) {
    // No increases in window — current rent is the baseline
    return currentRent;
  }

  // The rent before the first increase in the window
  return inWindow[0].old_rent;
}

/**
 * Sum all rent increases within the 3-year window.
 */
export function calculatePreviousIncreasesTotal(
  increases: RentIncreaseHistory[],
  referenceDate: Date = new Date()
): number {
  const threeYearsAgo = new Date(referenceDate);
  threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
  const cutoff = threeYearsAgo.toISOString().split("T")[0];

  return increases
    .filter(
      (i) =>
        ["accepted", "sent", "planned", "historical"].includes(i.status) &&
        i.increase_date >= cutoff
    )
    .reduce((sum, i) => sum + (i.new_rent - i.old_rent), 0);
}

/**
 * Calculate the end of the 15-month waiting period.
 */
export function calculateWaitingPeriodEnd(
  lastIncreaseDate: string | null,
  contractStart: string | null
): string | null {
  const baseDate = lastIncreaseDate || contractStart;
  if (!baseDate) return null;

  const date = new Date(baseDate);
  date.setMonth(date.getMonth() + 15);
  return date.toISOString().split("T")[0];
}

/**
 * Calculate the earliest effective date based on the Überlegungsfrist.
 * The tenant has until the end of the 2nd month after receipt to agree.
 * We add 7 days postal buffer.
 *
 * Example: Today is March 15
 * - Receipt (+ 7 days buffer): March 22
 * - End of 2nd month after receipt month (March): End of May
 * - Effective: June 1
 */
export function calculateReflectionPeriodEnd(
  referenceDate: Date = new Date(),
  postalBufferDays: number = 7
): string {
  const receiptDate = new Date(referenceDate);
  receiptDate.setDate(receiptDate.getDate() + postalBufferDays);

  // End of 2nd month after receipt month
  const effectiveDate = new Date(
    receiptDate.getFullYear(),
    receiptDate.getMonth() + 3, // 3rd month after receipt = start of month after Überlegungsfrist
    1
  );

  return effectiveDate.toISOString().split("T")[0];
}

/**
 * Calculate the recommended date for Modernisierung (3 months + postal buffer).
 */
export function calculateModernisierungDate(
  referenceDate: Date = new Date(),
  postalBufferDays: number = 7
): string {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + postalBufferDays);
  date.setMonth(date.getMonth() + 3);
  return date.toISOString().split("T")[0];
}

/**
 * Calculate the maximum monthly rent increase from Modernisierung costs.
 * § 559 BGB: 8% of modernization costs per year, divided by 12.
 */
export function calculateModernisierungUmlage(totalCosts: number): number {
  return Math.round(((totalCosts * 0.08) / 12) * 100) / 100;
}

/**
 * Main function: calculate all constraints for a normal rent increase (§ 558).
 */
export function calculateConstraints(params: {
  currentRent: number;
  tightHousingMarket: boolean;
  increases: RentIncreaseHistory[];
  lastIncreaseDate: string | null;
  contractStart: string | null;
  referenceDate?: Date;
}): RentIncreaseConstraints {
  const ref = params.referenceDate || new Date();
  const capPercent = params.tightHousingMarket ? 15 : 20;

  const rentThreeYearsAgo = calculateRentThreeYearsAgo(
    params.currentRent,
    params.increases,
    ref
  );

  const previousIncreasesTotal = calculatePreviousIncreasesTotal(
    params.increases,
    ref
  );

  const totalAllowed = rentThreeYearsAgo * (capPercent / 100);
  const remainingBudget = Math.round((totalAllowed - previousIncreasesTotal) * 100) / 100;
  const maxNewRent = Math.round((params.currentRent + Math.max(0, remainingBudget)) * 100) / 100;

  const waitingPeriodEnd = calculateWaitingPeriodEnd(
    params.lastIncreaseDate,
    params.contractStart
  );

  const reflectionEnd = calculateReflectionPeriodEnd(ref);

  // Recommended date = later of waiting period end and reflection period end
  let recommendedDate = reflectionEnd;
  if (waitingPeriodEnd && waitingPeriodEnd > reflectionEnd) {
    recommendedDate = waitingPeriodEnd;
  }

  return {
    maxNewRent,
    remainingBudget: Math.max(0, remainingBudget),
    capPercent,
    rentThreeYearsAgo,
    previousIncreasesTotal,
    recommendedDate,
    waitingPeriodEnd,
    hasHistory: params.increases.length > 0,
  };
}
```

- [ ] **Step 2: Verify the file compiles**

Run: `npx tsc --noEmit src/lib/rent-increase-validation.ts`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/rent-increase-validation.ts
git commit -m "feat: add pure rent increase validation functions"
```

### Task 4: Add Server-Side Data Functions

**Files:**
- Modify: `src/lib/data/rent-increases.ts`

- [ ] **Step 1: Add `getIncreaseHistoryForUnit` function**

Add at the end of `src/lib/data/rent-increases.ts`:

```typescript
export async function getIncreaseHistoryForUnit(unitId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("rent_increases")
    .select("old_rent, new_rent, increase_date, status")
    .eq("unit_id", unitId)
    .eq("owner_id", user.id)
    .order("increase_date", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function createHistoricalRentIncrease(params: {
  unitId: string;
  tenantId: string;
  oldRent: number;
  newRent: number;
  increaseDate: string;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("rent_increases").insert({
    owner_id: user.id,
    unit_id: params.unitId,
    tenant_id: params.tenantId,
    old_rent: params.oldRent,
    new_rent: params.newRent,
    increase_date: params.increaseDate,
    legal_basis: null,
    status: "historical" as const,
  });

  if (error) throw error;
}

export async function hasHistoryForUnit(unitId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { count, error } = await supabase
    .from("rent_increases")
    .select("id", { count: "exact", head: true })
    .eq("unit_id", unitId)
    .eq("owner_id", user.id);

  if (error) return false;
  return (count ?? 0) > 0;
}
```

- [ ] **Step 2: Verify the app builds**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add src/lib/data/rent-increases.ts
git commit -m "feat: add historical rent increase data functions"
```

---

## Chunk 3: Legal Content

### Task 5: Expand Legal Terms

**Files:**
- Modify: `src/lib/legal-terms.ts`

- [ ] **Step 1: Add new tooltip entries**

Add the following entries to the `legalTerms` object in `src/lib/legal-terms.ts`:

```typescript
  wartefrist: {
    title: "Wartefrist (§ 558 Abs. 1 BGB)",
    explanation:
      "Zwischen zwei Mieterhöhungen müssen mindestens 15 Monate liegen. Die Miete muss seit mindestens 15 Monaten unverändert sein.",
  },
  ueberlegungsfrist: {
    title: "Überlegungsfrist (§ 558b BGB)",
    explanation:
      "Nach Zugang des Erhöhungsverlangens hat der Mieter bis zum Ende des übernächsten Monats Zeit zur Zustimmung. Beispiel: Schreiben im März → Frist bis Ende Mai → neue Miete ab 1. Juni.",
  },
  haertefall: {
    title: "Härtefall (§ 559 Abs. 4 BGB)",
    explanation:
      "Der Mieter kann einer Modernisierungsumlage widersprechen, wenn die Mieterhöhung für ihn eine unzumutbare finanzielle Härte darstellt.",
  },
  ortsmiete: {
    title: "Ortsübliche Vergleichsmiete (§ 558 Abs. 1 BGB)",
    explanation:
      "Die neue Miete darf die ortsübliche Vergleichsmiete nicht übersteigen. Den Mietspiegel erhalten Sie bei Ihrer Gemeinde oder online.",
  },
  angespannter_wohnungsmarkt: {
    title: "Angespannter Wohnungsmarkt (§ 558 Abs. 3 S. 2 BGB)",
    explanation:
      "In Gebieten mit angespanntem Wohnungsmarkt gilt eine reduzierte Kappungsgrenze von 15% statt 20%. Aktuell betrifft das u.a. Berlin, München, Hamburg, Frankfurt, Stuttgart, Köln, Düsseldorf, Leipzig und viele weitere Städte. Die Liste wird von den Landesregierungen festgelegt und kann sich ändern. Fragen Sie im Zweifel bei Ihrer Gemeinde nach.",
  },
  drittmittel: {
    title: "Drittmittelanrechnung (§ 559a BGB)",
    explanation:
      "Bei einer Modernisierungsumlage müssen erhaltene Fördermittel und Zuschüsse von den Modernisierungskosten abgezogen werden, bevor die Umlage berechnet wird.",
  },
```

- [ ] **Step 2: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add src/lib/legal-terms.ts
git commit -m "feat: add 6 new legal tooltip definitions"
```

### Task 6: Create FAQ Component

**Files:**
- Create: `src/components/mieterhohung/RentIncreaseFAQ.tsx`

- [ ] **Step 1: Create the FAQ accordion component**

```tsx
"use client";

import { useState } from "react";
import { ChevronDown, BookOpen } from "lucide-react";

type FAQItem = {
  question: string;
  answer: string;
};

const faqItems: FAQItem[] = [
  {
    question: "Wie oft darf ich die Miete erhöhen?",
    answer:
      "Zwischen zwei Mieterhöhungen müssen mindestens 15 Monate liegen (§ 558 Abs. 1 BGB). Die Miete muss seit mindestens 15 Monaten unverändert sein, bevor ein neues Erhöhungsverlangen gestellt werden kann.",
  },
  {
    question: "Wie viel darf ich erhöhen?",
    answer:
      "Die Miete darf innerhalb von 3 Jahren um maximal 20% steigen — die sogenannte Kappungsgrenze (§ 558 Abs. 3 BGB). In Gebieten mit angespanntem Wohnungsmarkt gilt sogar nur 15%. Zusätzlich darf die neue Miete die ortsübliche Vergleichsmiete nicht übersteigen (§ 558 Abs. 1 BGB). Den Mietspiegel erhalten Sie bei Ihrer Gemeinde.",
  },
  {
    question: "Was muss im Schreiben stehen?",
    answer:
      "Das Erhöhungsverlangen muss in Textform erfolgen — also als Brief oder E-Mail (§ 558a BGB). Es muss begründet werden, z.B. durch Verweis auf den Mietspiegel, ein Sachverständigengutachten oder drei Vergleichswohnungen. Ohne Begründung ist das Erhöhungsverlangen unwirksam.",
  },
  {
    question: "Wann wird die Erhöhung wirksam?",
    answer:
      "Der Mieter hat bis zum Ende des übernächsten Monats nach Zugang des Schreibens Zeit zur Zustimmung (§ 558b BGB). Die neue Miete gilt dann ab dem Folgemonat. Beispiel: Schreiben geht im März zu → Zustimmungsfrist bis Ende Mai → neue Miete ab 1. Juni.",
  },
  {
    question: "Was tun wenn der Mieter nicht zustimmt?",
    answer:
      "Wenn der Mieter nicht zustimmt, haben Sie 3 Monate nach Ablauf der Überlegungsfrist Zeit, beim Amtsgericht auf Zustimmung zu klagen (§ 558b Abs. 2 BGB). Nach Ablauf dieser Frist verfällt das Erhöhungsverlangen und Sie müssen ein neues stellen.",
  },
  {
    question: "Was ist eine Modernisierungsumlage?",
    answer:
      "Nach einer Modernisierung dürfen jährlich bis zu 8% der Modernisierungskosten auf die Miete umgelegt werden (§ 559 BGB). Die Kappungsgrenze gilt hier nicht. Wichtig: Erhaltene Fördermittel müssen von den Kosten abgezogen werden (§ 559a BGB). Der Mieter kann bei finanzieller Härte widersprechen (§ 559 Abs. 4 BGB). Die Modernisierung muss 3 Monate vorher angekündigt werden.",
  },
];

export function RentIncreaseFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left"
        onClick={() => setOpenIndex(openIndex === -1 ? null : -1)}
        aria-expanded={openIndex !== null}
      >
        <BookOpen className="h-5 w-5 text-primary flex-shrink-0" />
        <span className="text-base font-semibold">Rechtliche Hinweise zur Mieterhöhung</span>
        <ChevronDown
          className={`ml-auto h-5 w-5 text-muted-foreground transition-transform ${
            openIndex !== null ? "rotate-180" : ""
          }`}
        />
      </button>

      {openIndex !== null && (
        <div className="border-t border-border">
          {faqItems.map((item, index) => (
            <div key={index} className="border-b border-border last:border-b-0">
              <button
                type="button"
                className="flex w-full min-h-[48px] items-center justify-between px-4 py-3 text-left"
                onClick={() => setOpenIndex(openIndex === index ? -1 : index)}
                aria-expanded={openIndex === index}
              >
                <span className="text-base font-medium pr-4">{item.question}</span>
                <ChevronDown
                  className={`h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform ${
                    openIndex === index ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openIndex === index && (
                <div className="px-4 pb-4">
                  <p className="text-base text-muted-foreground leading-relaxed">
                    {item.answer}
                  </p>
                </div>
              )}
            </div>
          ))}

          <div className="px-4 py-3 bg-muted/50">
            <p className="text-sm text-muted-foreground italic">
              Diese Informationen dienen als Orientierung. Für rechtsverbindliche Auskünfte
              wenden Sie sich an einen Fachanwalt für Mietrecht.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add src/components/mieterhohung/RentIncreaseFAQ.tsx
git commit -m "feat: add rent increase FAQ accordion component"
```

---

## Chunk 4: Property & Immobilien Changes

### Task 7: Add Tight Housing Market Toggle to Property Edit

**Files:**
- Modify: `src/components/immobilien/EditPropertyDialog.tsx`
- Modify: `src/app/immobilien/actions.ts`

- [ ] **Step 1: Read the current immobilien actions**

Read `src/app/immobilien/actions.ts` to understand the updateProperty function signature.

- [ ] **Step 2: Update the Property type in EditPropertyDialog**

In `src/components/immobilien/EditPropertyDialog.tsx`, update the `Property` type (around line 17-25):

```typescript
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
```

- [ ] **Step 3: Add the toggle to the form**

In `src/components/immobilien/EditPropertyDialog.tsx`, add after the notes textarea `</div>` (after line 107) and before the error display:

```tsx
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
```

- [ ] **Step 4: Update the immobilien actions to accept tight_housing_market**

In `src/app/immobilien/actions.ts`, find the `updateProperty` function. Add `tight_housing_market` to the FormData extraction:

```typescript
const tight_housing_market = formData.get("tight_housing_market") === "on";
```

And include it in the update object passed to `updateProperty` from `src/lib/data/properties.ts`.

Note: Check the exact pattern used — if it passes formData fields directly, add `tight_housing_market` to the object. If it uses a helper, update accordingly.

- [ ] **Step 5: Also add toggle to PropertyFormDialog (create new property)**

Read `src/components/immobilien/PropertyFormDialog.tsx` and add the same toggle so new properties can also set this.

- [ ] **Step 6: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add src/components/immobilien/EditPropertyDialog.tsx src/app/immobilien/actions.ts src/components/immobilien/PropertyFormDialog.tsx
git commit -m "feat: add tight_housing_market toggle to property dialogs"
```

---

## Chunk 5: Wizard Rewrite

### Task 8: Rewrite Rent Increase Wizard

This is the largest task. The wizard needs to be rewritten to support:
- Legal basis selection in Step 1 (moved from Step 2)
- Historical rent inquiry (first-time per unit)
- Step 2a: Normal increase (§ 558) with Kappungsgrenze
- Step 2b: Modernisierung (§ 559) with 8% calculation
- Step 3: Checklist + soft block

**Files:**
- Modify: `src/components/mieterhohung/RentIncreaseWizard.tsx`

- [ ] **Step 1: Rewrite the wizard component**

Replace the entire content of `src/components/mieterhohung/RentIncreaseWizard.tsx` with the new implementation. The wizard should have this structure:

**Props:**
```typescript
type Props = {
  units: Unit[];
  unitHistoryMap: Record<string, {
    hasHistory: boolean;
    increases: RentIncreaseHistory[];
    lastIncreaseDate: string | null;
    contractStart: string | null;
    tightHousingMarket: boolean;
  }>;
};
```

**State variables (in addition to existing):**
```typescript
const [legalBasis, setLegalBasis] = useState("");
const [showHistoryQuery, setShowHistoryQuery] = useState(false);
const [historyAnswer, setHistoryAnswer] = useState<"over3years" | "never" | "within3years" | "">("");
const [historicalDate, setHistoricalDate] = useState("");
const [historicalOldRent, setHistoricalOldRent] = useState("");
const [historicalNewRent, setHistoricalNewRent] = useState("");
const [modernisierungCosts, setModernisierungCosts] = useState("");
const [modernisierungDescription, setModernisierungDescription] = useState("");
const [confirmOverride, setConfirmOverride] = useState(false);
```

**Step 1 changes:**
- Add legal basis selector after tenant selector
- When unit is selected, check `unitHistoryMap[unitId].hasHistory`
- If no history → show history query UI
- History query shows 3 radio buttons:
  - "Vor mehr als 3 Jahren"
  - "Noch nie erhöht"
  - "Innerhalb der letzten 3 Jahre" → shows date + old_rent + new_rent fields
  - If new_rent !== current_rent → yellow discrepancy warning
- "Weiter" button disabled until legal basis selected (and history answered if needed)

**Step 2a (Normal — legalBasis !== "modernisierung"):**
- Import and call `calculateConstraints()` from `rent-increase-validation.ts`
- Show Kappungsgrenze info box with:
  - Cap percentage (15% or 20%)
  - Rent 3 years ago
  - Previous increases in window
  - Remaining budget
  - Maximum new rent
- Show recommended date with expandable explanation
- Yellow warning if selected date < recommended date
- Hint about ortsübliche Vergleichsmiete

**Step 2b (Modernisierung — legalBasis === "modernisierung"):**
- Input: "Gesamtkosten der Modernisierung (€)"
- Auto-calculate: `calculateModernisierungUmlage(costs)`
- Show: "Erlaubte monatliche Erhöhung: +X€/Monat"
- Input: "Art der Maßnahme" (free text)
- Drittmittel hint with LegalTooltip
- Härtefall hint with LegalTooltip
- Recommended date: `calculateModernisierungDate()`
- New rent auto-filled as currentRent + umlage (editable)

**Step 3 (Summary + Checklist):**
- Same summary layout as before
- NEW: Checklist section with green/yellow indicators:
  - Wartefrist check (if applicable)
  - Kappungsgrenze check (only for § 558)
  - Date check
  - Textform reminder
- Soft block: if `exceedsLimit && legalBasis !== "modernisierung"`:
  - Red warning box
  - Checkbox: "Ich habe die rechtliche Zulässigkeit geprüft"
  - Button only enabled when checkbox checked
- Disclaimer text below button

**Submit changes:**
- Include `confirm_override: true` in FormData if checkbox was checked
- Include `legal_basis` and `modernisierung_costs` if applicable
- If history was entered, call `createHistoricalRentIncrease` server action first

- [ ] **Step 2: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 3: Manual test — open the wizard, select a unit, verify history query appears**

Use preview tools to verify the wizard loads and shows the history query for units without prior increases.

- [ ] **Step 4: Commit**

```bash
git add src/components/mieterhohung/RentIncreaseWizard.tsx
git commit -m "feat: rewrite rent increase wizard with Kappungsgrenze, history, and Modernisierung"
```

### Task 9: Update Server Actions

**Files:**
- Modify: `src/app/mieterhohung/actions.ts`

- [ ] **Step 1: Add server-side Kappungsgrenze validation**

In `createRentIncrease()`, after the unit ownership check and before the insert:

```typescript
import { calculateConstraints } from "@/lib/rent-increase-validation";
import { getIncreaseHistoryForUnit } from "@/lib/data/rent-increases";

// ... inside createRentIncrease, after unitCheck:

const legalBasis = (formData.get("legal_basis") as string) || null;
const confirmOverride = formData.get("confirm_override") === "true";

// Server-side Kappungsgrenze validation (only for § 558)
if (legalBasis !== "modernisierung") {
  const history = await getIncreaseHistoryForUnit(unitId);

  // Get unit details for tight_housing_market
  const { data: unitData } = await supabase
    .from("units")
    .select("current_rent, properties!inner(tight_housing_market)")
    .eq("id", unitId)
    .single();

  if (unitData) {
    const property = unitData.properties as unknown as { tight_housing_market: boolean };
    const constraints = calculateConstraints({
      currentRent: unitData.current_rent || 0,
      tightHousingMarket: property.tight_housing_market ?? false,
      increases: history,
      lastIncreaseDate: history.length > 0
        ? history[history.length - 1].increase_date
        : null,
      contractStart: null,
    });

    if (newRent > constraints.maxNewRent && !confirmOverride) {
      throw new Error(
        `Kappungsgrenze überschritten. Maximum: ${constraints.maxNewRent.toFixed(2)}€. ` +
        `Bestätigen Sie die Überschreitung explizit.`
      );
    }
  }
}
```

- [ ] **Step 2: Add `saveHistoricalIncrease` server action**

Add a new exported action:

```typescript
export async function saveHistoricalIncrease(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const unitId = formData.get("unit_id") as string;
  const tenantId = formData.get("tenant_id") as string;
  const oldRent = Number(formData.get("old_rent"));
  const newRent = Number(formData.get("new_rent"));
  const increaseDate = formData.get("increase_date") as string;

  if (!unitId || !tenantId || !increaseDate) throw new Error("Fehlende Daten");
  if (isNaN(oldRent) || isNaN(newRent)) throw new Error("Ungültige Beträge");

  // Verify ownership
  const { data: unitCheck } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id)")
    .eq("id", unitId)
    .eq("properties.owner_id", user.id)
    .single();
  if (!unitCheck) throw new Error("Keine Berechtigung");

  const { error } = await supabase.from("rent_increases").insert({
    owner_id: user.id,
    unit_id: unitId,
    tenant_id: tenantId,
    old_rent: oldRent,
    new_rent: newRent,
    increase_date: increaseDate,
    legal_basis: null,
    status: "historical" as const,
  });

  if (error) throw error;
  revalidatePath("/mieterhohung");
}
```

- [ ] **Step 3: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/app/mieterhohung/actions.ts
git commit -m "feat: add server-side Kappungsgrenze validation and historical increase action"
```

### Task 10: Update Page & List

**Files:**
- Modify: `src/app/mieterhohung/page.tsx`
- Modify: `src/components/mieterhohung/RentIncreaseList.tsx`

- [ ] **Step 1: Update the page to pass history data and include FAQ**

```tsx
import { AppShell } from "@/components/layout/AppShell";
import {
  getRentIncreases,
  getUnitsWithTenants,
  getIncreaseHistoryForUnit,
} from "@/lib/data/rent-increases";
import { RentIncreaseWizard } from "@/components/mieterhohung/RentIncreaseWizard";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";
import { RentIncreaseFAQ } from "@/components/mieterhohung/RentIncreaseFAQ";

export default async function MieterhohungPage() {
  const [increases, units] = await Promise.all([
    getRentIncreases(),
    getUnitsWithTenants(),
  ]);

  // Build history map for each unit
  const unitHistoryMap: Record<string, {
    hasHistory: boolean;
    increases: Array<{ old_rent: number; new_rent: number; increase_date: string; status: string }>;
    lastIncreaseDate: string | null;
    contractStart: string | null;
    tightHousingMarket: boolean;
  }> = {};

  await Promise.all(
    units.map(async (unit) => {
      const history = await getIncreaseHistoryForUnit(unit.id);
      const lastDate = history.length > 0
        ? history[history.length - 1].increase_date
        : null;
      unitHistoryMap[unit.id] = {
        hasHistory: history.length > 0,
        increases: history,
        lastIncreaseDate: lastDate,
        contractStart: unit.tenants[0]?.contract_start || null,
        tightHousingMarket: (unit as unknown as { properties: { tight_housing_market?: boolean } }).properties.tight_housing_market ?? false,
      };
    })
  );

  return (
    <AppShell title="Mieterhöhung">
      <div className="space-y-6">
        <RentIncreaseWizard units={units} unitHistoryMap={unitHistoryMap} />
        <RentIncreaseList increases={increases} />
        <RentIncreaseFAQ />
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 2: Filter historical entries from RentIncreaseList**

In `src/components/mieterhohung/RentIncreaseList.tsx`, update the render to filter:

```tsx
export function RentIncreaseList({ increases, ownerName = "Eigentümer" }: { increases: RentIncrease[]; ownerName?: string }) {
  const visibleIncreases = increases.filter((ri) => ri.status !== "historical");

  if (visibleIncreases.length === 0) {
    // ... existing empty state
  }

  return (
    <div className="space-y-3">
      {visibleIncreases.map((ri) => (
        <RentIncreaseCard key={ri.id} ri={ri} ownerName={ownerName} />
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Update getUnitsWithTenants to include tight_housing_market**

In `src/lib/data/rent-increases.ts`, update the `getUnitsWithTenants` query to include `tight_housing_market`:

```typescript
const { data, error } = await supabase
  .from("units")
  .select("id, name, current_rent, property_id, properties!inner(name, owner_id, tight_housing_market), tenants(id, first_name, last_name, contract_start)")
  .eq("status", "occupied")
  .eq("properties.owner_id", user.id);
```

- [ ] **Step 4: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add src/app/mieterhohung/page.tsx src/components/mieterhohung/RentIncreaseList.tsx src/lib/data/rent-increases.ts
git commit -m "feat: wire up history data, FAQ, and filter historical entries"
```

---

## Chunk 6: Letter & Notifications

### Task 11: Update PDF Letter Generator

**Files:**
- Modify: `src/lib/pdf/rent-increase-letter.ts`

- [ ] **Step 1: Add Überlegungsfrist date to letter data type**

Update `RentIncreaseLetterData`:

```typescript
export type RentIncreaseLetterData = {
  senderName: string;
  tenantName: string;
  tenantAddress: string;
  propertyAddress: string;
  unitName: string;
  oldRent: number;
  newRent: number;
  increaseDate: string;
  legalBasis: string;
  consentDeadline?: string; // Überlegungsfrist end date
  modernisierungCosts?: number; // For § 559
  modernisierungDescription?: string; // For § 559
};
```

- [ ] **Step 2: Update legal basis labels**

```typescript
const legalBasisLabels: Record<string, string> = {
  mietspiegel: "den qualifizierten Mietspiegel der Gemeinde gemäß § 558c BGB",
  gutachten: "ein Sachverständigengutachten gemäß § 558a Abs. 2 Nr. 1 BGB",
  vergleichswohnungen: "die Benennung von Vergleichswohnungen gemäß § 558a Abs. 2 Nr. 3 BGB",
  modernisierung: "durchgeführte Modernisierungsmaßnahmen gemäß § 559 BGB",
};
```

- [ ] **Step 3: Add consent deadline to letter text**

After the existing `§ 558b` paragraph, update the text to include the calculated deadline:

```typescript
if (data.consentDeadline) {
  const deadlineFormatted = new Date(data.consentDeadline).toLocaleDateString(
    "de-DE",
    { day: "2-digit", month: "long", year: "numeric" }
  );
  addText(
    `Gemäß § 558b BGB bitte ich Sie, der Mieterhöhung bis zum ${deadlineFormatted} zuzustimmen. Die erhöhte Miete ist dann ab dem ${increaseDateFormatted} zu entrichten.`,
    11
  );
} else {
  addText(
    `Gemäß § 558b BGB bitte ich Sie, der Mieterhöhung bis zum Ablauf des zweiten Kalendermonats nach Zugang dieses Schreibens zuzustimmen. Die erhöhte Miete ist dann ab dem ${increaseDateFormatted} zu entrichten.`,
    11
  );
}
```

- [ ] **Step 4: Add Härtefall hint for Modernisierung**

If `legalBasis === "modernisierung"`, add after the main text:

```typescript
if (data.legalBasis === "modernisierung") {
  y += 3;
  addText(
    "Hinweis: Sollte die Mieterhöhung für Sie eine besondere Härte darstellen, können Sie gemäß § 559 Abs. 4 BGB Einwendungen geltend machen.",
    10
  );
}
```

- [ ] **Step 5: Update the Betreff for Modernisierung**

```typescript
const betreff = data.legalBasis === "modernisierung"
  ? "Mieterhöhung nach Modernisierung gemäß § 559 BGB"
  : "Mieterhöhungsverlangen gemäß § 558 BGB";
addText(betreff, 13, { bold: true });
```

- [ ] **Step 6: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add src/lib/pdf/rent-increase-letter.ts
git commit -m "feat: enhance PDF letter with consent deadline and legal references"
```

### Task 12: Update Notification Logic

**Files:**
- Modify: `src/lib/data/notifications.ts`

- [ ] **Step 1: Include historical increases in notification calculation**

In the rent increase notification section (section 3, around line 82-131), update the query to also include `historical` status:

```typescript
const { data: recentIncreases } = await supabase
  .from("rent_increases")
  .select("unit_id, increase_date")
  .eq("owner_id", user.id)
  .in("status", ["accepted", "sent", "planned", "historical"]);
```

- [ ] **Step 2: Update notification text for units without history**

After the `increaseMap` is built, when generating notifications for units without recent increases, check if the unit has ANY increase history:

```typescript
const { data: allIncreases } = await supabase
  .from("rent_increases")
  .select("unit_id")
  .eq("owner_id", user.id);

const unitsWithAnyHistory = new Set((allIncreases ?? []).map((i) => i.unit_id));

for (const u of occupiedUnits) {
  const lastIncrease = increaseMap.get(u.id);
  const monthsAgo = lastIncrease
    ? Math.floor(
        (Date.now() - new Date(lastIncrease).getTime()) /
          (1000 * 60 * 60 * 24 * 30)
      )
    : 999;

  if (monthsAgo >= 15) {
    const property = (u as Record<string, unknown>).properties as Record<string, unknown>;
    const maxIncrease = Math.round((u.current_rent || 0) * 0.2);
    const hasHistory = unitsWithAnyHistory.has(u.id);
    notifications.push({
      id: `rent-${u.id}`,
      type: "rent_increase",
      title: hasHistory ? "Mieterhöhung möglich" : "Mieterhöhung prüfen",
      message: hasHistory
        ? `${u.name}, ${(property?.name as string) || ""} — bis zu ${maxIncrease}€ mehr`
        : `${u.name}, ${(property?.name as string) || ""} — Prüfen Sie, ob eine Mieterhöhung möglich ist`,
      link: `/mieterhohung`,
      urgency: "warning",
      created_at: new Date().toISOString(),
    });
  }
}
```

- [ ] **Step 3: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/lib/data/notifications.ts
git commit -m "feat: include historical increases in notification logic"
```

---

## Chunk 7: Integration & Verification

### Task 13: Final Integration & Manual Verification

- [ ] **Step 1: Run full build**

Run: `npx next build`
Expected: Build succeeds with no errors

- [ ] **Step 2: Start dev server and verify wizard flow**

Start the dev server and navigate to `/mieterhohung`. Verify:
- Wizard opens
- Step 1 shows unit selector, tenant selector, legal basis selector
- For units without history: history query appears
- Step 2a (Normal): shows Kappungsgrenze, recommended date
- Step 2b (Modernisierung): shows cost input, 8% calculation
- Step 3: shows checklist, soft block if over limit
- FAQ accordion appears below the list

- [ ] **Step 3: Verify property edit toggle**

Navigate to an existing property edit dialog. Verify:
- Tight housing market toggle appears
- Toggle can be checked/unchecked
- Changes persist

- [ ] **Step 4: Verify notification text**

Check the dashboard for rent increase notifications. Verify text adapts based on history.

- [ ] **Step 5: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix: integration fixes for rent increase protection logic"
```
