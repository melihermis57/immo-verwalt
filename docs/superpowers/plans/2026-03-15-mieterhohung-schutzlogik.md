# Mieterhöhungs-Schutzlogik Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Overhaul the rent increase wizard to protect landlords from legally invalid rent increases through correct Kappungsgrenze calculation, historical rent data, waiting period validation, concurrent increase blocking, and legal information — as an advisor, not a blocker.

**Architecture:** Extend the existing wizard to a 4-step flow (Decision K5: split Step 1 to respect "max 3 actions per screen" for seniors). Use `useReducer` instead of 20+ `useState` calls (Decision K6). Split Step 2 into Normal (§558) vs Modernisierung (§559) variants. Add server-side validation with `legal_basis` whitelist, tenant-to-unit verification, and partial unique index for concurrent blocking. Pure validation functions with named constants shared between client/server. One bulk query for all unit histories. Historical increase saves with idempotency check.

**Tech Stack:** Next.js 16 App Router, Supabase PostgreSQL, TypeScript, Tailwind CSS, jsPDF

---

## Design Decisions (Agreed With User)

| # | Decision | Detail |
|---|----------|--------|
| E1 | Historical rent query | First-time per unit: "Vor mehr als 3 Jahren / Noch nie / Ich bin mir nicht sicher / Innerhalb der letzten 3 Jahre" — last option shows date+amount fields |
| E2 | Kappungsgrenze soft block | Over limit → red button + checkbox "Ich habe die rechtliche Zulässigkeit geprüft". Exception: Modernisierung |
| E3 | Date selection | Advisor approach: app recommends date, user can pick any date, yellow hint if too early |
| E4 | Postal buffer | 7 days in recommendation, no hard block |
| E5 | Modernisierung | Same wizard, Step 2 swapped based on legal basis. Gate question "Ist die Modernisierung abgeschlossen?" |
| E6 | Legal basis in Step 1 | Moved before Step 2 so wizard knows which variant to show |
| E7 | Legal info 3 levels | Tooltips in wizard, FAQ accordion on page, checklist in Step 3 |
| E8 | "Weiß ich nicht" | = full budget + orange warning + "Prüfen Sie Kontoauszüge" tip + mandatory checkbox in Step 3 |
| E9 | Multiple historical | Only one + discrepancy check (if new_rent ≠ currentRent → "Gab es noch eine?") |
| E10 | Modernisierung ≠ Kappungsgrenze | Filter `legal_basis === "modernisierung"` from cap calculation |
| E11 | Performance | One bulk query `WHERE unit_id IN (...)` for all histories |
| E12 | Wizard rewrite | 4 sub-tasks: Step 1 (Unit+Tenant), Step 2 (Rechtsgrundlage+History), Step 3a/3b (Beträge), Step 4 (Zusammenfassung) |
| E13 | Staffel-/Indexmiete | Hint text in wizard. Future: `lease_type` field on units |
| E14 | Concurrent increases | Block if `planned`/`sent` exists for same unit. "Bitte schließen Sie diese erst ab." |
| E15 | Accepted = sofort update | Keep current behavior + transparent "Neue Miete gilt ab [Datum]" hint |
| E16 | tenant_id filter | Kappungsgrenze only counts increases for CURRENT tenant |
| E17 | 15% vs 20% | `tight_housing_market` boolean per property with explanation text |
| E18 | Modernisierung gate | "Ist die Modernisierung abgeschlossen?" Ja/Nein. Nein → wizard continues but with hint |
| E19 | Disclaimer | In FAQ + Step 3, NOT in the PDF letter itself |

---

## Review Fixes (Post Red Team, Gap Analysis, Independent Review)

### Critical Fixes (K1-K8) — Must be implemented

| # | Fix | Detail |
|---|-----|--------|
| K1 | DB-level concurrent block | `CREATE UNIQUE INDEX idx_rent_increases_one_pending ON rent_increases (unit_id) WHERE status IN ('planned', 'sent')` — prevents TOCTOU race condition |
| K2 | `saveHistoricalIncrease` validation | Validate: `increase_date < today`, `old_rent > 0`, `new_rent > 0`, `new_rent >= old_rent`, tenant belongs to unit |
| K3 | `legal_basis` server-side whitelist | `const VALID_BASES = ["mietspiegel", "gutachten", "vergleichswohnungen", "modernisierung"]` — reject anything else |
| K4 | Split migration into 2 files | `ALTER TYPE ADD VALUE` cannot run in transaction. Split: `004a_tight_housing_market.sql` + `004b_historical_status.sql` |
| K5 | 4-step wizard | Step 1 was overloaded (7+ UI sections, violates "max 3 actions"). Now: Step 1 (Unit+Tenant), Step 2 (Rechtsgrundlage+History), Step 3 (Beträge+Datum), Step 4 (Zusammenfassung+Checklist) |
| K6 | `useReducer` | Replace 20 `useState` calls with one `useReducer` + typed state object. Reset = single `dispatch({ type: 'RESET' })` |
| K7 | §559 Abs. 3a sqm cap | Modernisierung: max 2€/qm/month (3€/qm if rent < 7€/qm). Warning in Step 3b if exceeded. Uses `area_sqm` from units. |
| K8 | Historical save idempotency | Before INSERT: check if record with same `unit_id + increase_date + status='historical'` exists. Skip if duplicate. |

### Important Fixes (W1-W15)

| # | Fix | Detail |
|---|-----|--------|
| W1 | Tenant-to-unit verification | In `createRentIncrease` and `saveHistoricalIncrease`: verify `tenant_id` belongs to `unit_id` via join check |
| W2 | Reset state on legal basis change | `useEffect` on `legalBasis` change: reset newRent, modernisierung fields, increaseDate |
| W3 | Use selected tenant's contractStart | Replace `unit.tenants[0]?.contract_start` with selected tenant's `contract_start` in constraints |
| W4 | Emoji → Lucide icons + sr-only | Replace ✅⚠️❌ with `<Check>`, `<AlertTriangle>`, `<XCircle>` + `<span className="sr-only">` |
| W5 | `fieldset`/`legend` for radio groups | Wrap history radio buttons and Modernisierung gate in `<fieldset>` with `<legend>` |
| W6 | Inject historical data into client constraints | When `historyAnswer === "within3years"`, add synthetic entry to increases array before `calculateConstraints` |
| W7 | Edit/delete historical entries | Show historical increases in a collapsible section in list, with delete option |
| W8 | Move data logic to data layer | Extract `buildUnitHistoryMap(units, historyByUnit)` into `rent-increases.ts` |
| W9 | `useMemo` for constraints | Wrap `calculateConstraints` call in `useMemo` with proper dependencies |
| W10 | Named constants | `WAITING_PERIOD_MONTHS = 15`, `POSTAL_BUFFER_DAYS = 7`, `MODERNISIERUNG_RATE = 0.08`, `KAPPUNGSGRENZE_WINDOW_YEARS = 3` |
| W11 | Pass `ownerName` to list | Fetch user profile in page, pass as prop for PDF letter sender name |
| W12 | Discrepancy warning actionable | Add text: "Sie können weitere historische Erhöhungen nach dem Speichern über die Erhöhungsliste ergänzen." |
| W13 | Modernisierung gate ↔ checkbox consistency | If `modernisierungCompleted === false`, Step 4 checkbox text: "Ich plane die Umlage im Voraus und werde sie erst nach Abschluss versenden." |
| W14 | Import `UnitForRentIncrease` type | Remove local `Unit` type, import from `rent-increases.ts` data module |
| W15 | Additional tests | `filterForKappungsgrenze` (export+test), boundary 3-year date, rejected excluded, unsorted input, historical+budget integration, negative remaining budget clamped to 0 |

### Deferred (Nice-to-Have, tracked for future)

- N5: Zod schema for server actions (FormData → typed)
- N6: Extract Step components (WizardStep1.tsx etc.)
- N7: Replace "unsure" checkbox with persistent banner on card
- N8: Klagefrist as calendar reminder
- `lease_type` field on units (E13 follow-up for Staffel-/Indexmiete)
- Autosave/draft for wizard on connection loss

---

## File Structure

| File | Responsibility |
|------|---------------|
| `supabase/migrations/004a_tight_housing_market.sql` | DB: `tight_housing_market` boolean on properties (K4: split migration) |
| `supabase/migrations/004b_historical_status.sql` | DB: `historical` enum value + partial unique index (K1, K4) |
| `src/types/database.ts` | Type updates |
| `src/lib/rent-increase-validation.ts` | Pure functions: date calcs, Kappungsgrenze math (client+server) |
| `src/lib/legal-terms.ts` | 6 new tooltip entries |
| `src/lib/data/rent-increases.ts` | `getAllIncreaseHistories()` |
| `src/lib/__tests__/rent-increase-validation.test.ts` | Unit tests for validation logic |
| `src/components/mieterhohung/RentIncreaseWizard.tsx` | Rewrite in 3 sub-tasks |
| `src/components/mieterhohung/RentIncreaseFAQ.tsx` | 6-section accordion |
| `src/components/mieterhohung/RentIncreaseList.tsx` | Filter out `historical`, show future-date hint |
| `src/app/mieterhohung/actions.ts` | Server-side validation, `saveHistoricalIncrease` |
| `src/app/mieterhohung/page.tsx` | Bulk history load, FAQ, pass data |
| `src/lib/pdf/rent-increase-letter.ts` | Consent deadline, correct legal refs, Modernisierung variant |
| `src/components/mieterhohung/GenerateLetterButton.tsx` | Pass new PDF fields (consentDeadline, Modernisierung data) |
| `src/components/immobilien/EditPropertyDialog.tsx` | `tight_housing_market` toggle |
| `src/app/immobilien/actions.ts` | Accept `tight_housing_market` |
| `src/lib/data/notifications.ts` | Use historical increases |

---

## Chunk 1: Database & Types

### Task 1: Database Migrations (K1, K4: split into 2 files)

**Files:**
- Create: `supabase/migrations/004a_tight_housing_market.sql`
- Create: `supabase/migrations/004b_historical_status.sql`

- [ ] **Step 1: Write migration 004a (safe in transaction)**

```sql
-- 004a_tight_housing_market.sql
ALTER TABLE properties ADD COLUMN tight_housing_market boolean DEFAULT false NOT NULL;
```

- [ ] **Step 2: Write migration 004b (ALTER TYPE ADD VALUE must be alone)**

```sql
-- 004b_historical_status.sql
-- Must be in separate file: ALTER TYPE ADD VALUE cannot run in transaction (K4)
ALTER TYPE rent_increase_status ADD VALUE IF NOT EXISTS 'historical';

-- K1: Prevent concurrent increases at DB level (TOCTOU race condition fix)
CREATE UNIQUE INDEX idx_rent_increases_one_pending
  ON rent_increases (unit_id)
  WHERE status IN ('planned', 'sent');
```

- [ ] **Step 3: Verify both files exist**

Run: `ls supabase/migrations/004*.sql`
Expected: Both files listed

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/004a_tight_housing_market.sql supabase/migrations/004b_historical_status.sql
git commit -m "feat: add tight_housing_market, historical status, and concurrent increase index"
```

### Task 2: Update TypeScript Types

**Files:**
- Modify: `src/types/database.ts`

- [ ] **Step 1: Add `historical` to RentIncreaseStatus**

Find line 4 in `src/types/database.ts`:
```typescript
// Before:
export type RentIncreaseStatus = "planned" | "sent" | "accepted" | "rejected";

// After:
export type RentIncreaseStatus = "planned" | "sent" | "accepted" | "rejected" | "historical";
```

- [ ] **Step 2: Add `tight_housing_market` to properties types**

In the `properties.Row` type, add after `notes: string | null;`:
```typescript
tight_housing_market: boolean;
```

In the `properties.Insert` type, add after `notes?: string | null;`:
```typescript
tight_housing_market?: boolean;
```

In the `properties.Update` type, add after `notes?: string | null;`:
```typescript
tight_housing_market?: boolean;
```

- [ ] **Step 3: Verify build**

Run: `npx next build`
Expected: Build succeeds (or only pre-existing warnings)

- [ ] **Step 4: Commit**

```bash
git add src/types/database.ts
git commit -m "feat: add tight_housing_market and historical status types"
```

---

## Chunk 2: Validation Logic (Pure Functions)

### Task 3: Create Rent Increase Validation Module

Pure functions for client and server. No Supabase imports — just math and dates.

**Files:**
- Create: `src/lib/rent-increase-validation.ts`

- [ ] **Step 1: Create the validation module**

```typescript
/**
 * Pure validation functions for rent increase calculations.
 * Used both client-side (wizard) and server-side (actions).
 * No Supabase or framework imports — just math and dates.
 */

// W10: Named constants instead of magic numbers
export const WAITING_PERIOD_MONTHS = 15;
export const POSTAL_BUFFER_DAYS = 7;
export const MODERNISIERUNG_RATE = 0.08;
export const KAPPUNGSGRENZE_WINDOW_YEARS = 3;
export const MODERNISIERUNG_SQM_CAP_LOW = 2; // €/sqm/month (K7: §559 Abs. 3a)
export const MODERNISIERUNG_SQM_CAP_HIGH = 3; // €/sqm/month when rent < 7€/sqm
export const MODERNISIERUNG_SQM_RENT_THRESHOLD = 7; // €/sqm below which higher cap applies

// K3: Server-side whitelist for legal_basis validation
export const VALID_LEGAL_BASES = ["mietspiegel", "gutachten", "vergleichswohnungen", "modernisierung"] as const;
export type LegalBasis = typeof VALID_LEGAL_BASES[number];

export type RentIncreaseHistory = {
  old_rent: number;
  new_rent: number;
  increase_date: string; // ISO date string YYYY-MM-DD
  status: string;
  legal_basis?: string | null;
  tenant_id?: string;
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
  /** Total increases in 3-year window (excluding Modernisierung) */
  previousIncreasesTotal: number;
  /** Recommended effective date (ISO string) */
  recommendedDate: string;
  /** End of waiting period (ISO string) */
  waitingPeriodEnd: string | null;
  /** Whether historical data exists for this unit+tenant */
  hasHistory: boolean;
  /** Whether a planned/sent increase already exists (concurrent block) */
  hasPendingIncrease: boolean;
  /** Details of increases used in calculation (for transparency box) */
  calculationDetails: Array<{
    date: string;
    amount: number;
    excluded: boolean;
    reason?: string;
  }>;
};

/**
 * Filter increases to only those relevant for the current tenant's Kappungsgrenze.
 * Excludes: Modernisierung (§559 has own rules), other tenants' increases.
 * Decision E10 + E16.
 */
// W15: Exported for direct testing
export function filterForKappungsgrenze(
  increases: RentIncreaseHistory[],
  currentTenantId: string | undefined,
  referenceDate: Date
): { included: RentIncreaseHistory[]; details: RentIncreaseConstraints["calculationDetails"] } {
  const threeYearsAgo = new Date(referenceDate);
  threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - KAPPUNGSGRENZE_WINDOW_YEARS);
  const cutoff = threeYearsAgo.toISOString().split("T")[0];

  const details: RentIncreaseConstraints["calculationDetails"] = [];
  const included: RentIncreaseHistory[] = [];

  for (const inc of increases) {
    if (!["accepted", "sent", "planned", "historical"].includes(inc.status)) continue;

    const amount = inc.new_rent - inc.old_rent;

    // Outside 3-year window
    if (inc.increase_date < cutoff) continue;

    // Modernisierung excluded from Kappungsgrenze (E10)
    if (inc.legal_basis === "modernisierung") {
      details.push({ date: inc.increase_date, amount, excluded: true, reason: "Modernisierung (§559)" });
      continue;
    }

    // Different tenant excluded (E16)
    if (currentTenantId && inc.tenant_id && inc.tenant_id !== currentTenantId) {
      details.push({ date: inc.increase_date, amount, excluded: true, reason: "Anderer Mieter" });
      continue;
    }

    details.push({ date: inc.increase_date, amount, excluded: false });
    included.push(inc);
  }

  return { included, details };
}

/**
 * Calculate the rent that was in effect 3 years ago by finding the
 * old_rent of the earliest increase in the pre-filtered array.
 * IMPORTANT: Caller must pass already-filtered increases (by tenant, legal_basis, date window).
 */
export function calculateRentThreeYearsAgo(
  currentRent: number,
  filteredIncreases: RentIncreaseHistory[]
): number {
  // Sort by date ascending
  const sorted = [...filteredIncreases]
    .sort((a, b) => a.increase_date.localeCompare(b.increase_date));

  if (sorted.length === 0) {
    return currentRent;
  }

  return sorted[0].old_rent;
}

/**
 * Sum all non-Modernisierung rent increases within the 3-year window
 * for the current tenant only.
 */
export function calculatePreviousIncreasesTotal(
  increases: RentIncreaseHistory[],
  currentTenantId: string | undefined,
  referenceDate: Date = new Date()
): number {
  const { included } = filterForKappungsgrenze(increases, currentTenantId, referenceDate);
  return included.reduce((sum, i) => sum + (i.new_rent - i.old_rent), 0);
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
  date.setMonth(date.getMonth() + WAITING_PERIOD_MONTHS);
  return date.toISOString().split("T")[0];
}

/**
 * Calculate the earliest effective date for § 558 (Überlegungsfrist).
 * Tenant has until end of 2nd month after receipt to agree.
 * We add postal buffer days to the recommendation.
 *
 * Example: Today March 15, buffer 7 days
 * - Receipt: March 22
 * - End of 2nd month after March: End of May
 * - Effective: June 1
 */
export function calculateReflectionPeriodEnd(
  referenceDate: Date = new Date(),
  postalBufferDays: number = POSTAL_BUFFER_DAYS
): string {
  const receiptDate = new Date(referenceDate);
  receiptDate.setDate(receiptDate.getDate() + postalBufferDays);

  // Start of 3rd month after receipt month = first day after Überlegungsfrist
  const effectiveDate = new Date(
    receiptDate.getFullYear(),
    receiptDate.getMonth() + 3,
    1
  );

  return effectiveDate.toISOString().split("T")[0];
}

/**
 * Calculate the recommended date for Modernisierung (3 months + buffer).
 */
export function calculateModernisierungDate(
  referenceDate: Date = new Date(),
  postalBufferDays: number = POSTAL_BUFFER_DAYS
): string {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + postalBufferDays);
  date.setMonth(date.getMonth() + 3);
  return date.toISOString().split("T")[0];
}

/**
 * Calculate monthly rent increase from Modernisierung costs.
 * § 559 BGB: 8% of costs per year ÷ 12 months.
 */
export function calculateModernisierungUmlage(totalCosts: number): number {
  return Math.round(((totalCosts * MODERNISIERUNG_RATE) / 12) * 100) / 100;
}

/**
 * K7: Check Modernisierung sqm cap (§ 559 Abs. 3a BGB).
 * Monthly rent increase must not exceed 2€/sqm (or 3€/sqm if rent < 7€/sqm).
 */
export function checkModernisierungSqmCap(
  monthlyUmlage: number,
  areaSqm: number,
  currentRentPerSqm: number
): { exceeded: boolean; maxMonthlyUmlage: number; capPerSqm: number } {
  const capPerSqm = currentRentPerSqm < MODERNISIERUNG_SQM_RENT_THRESHOLD
    ? MODERNISIERUNG_SQM_CAP_HIGH
    : MODERNISIERUNG_SQM_CAP_LOW;
  const maxMonthlyUmlage = Math.round(capPerSqm * areaSqm * 100) / 100;
  return {
    exceeded: monthlyUmlage > maxMonthlyUmlage,
    maxMonthlyUmlage,
    capPerSqm,
  };
}

/**
 * Main function: calculate all constraints for a normal rent increase (§ 558).
 */
export function calculateConstraints(params: {
  currentRent: number;
  tightHousingMarket: boolean;
  increases: RentIncreaseHistory[];
  currentTenantId?: string;
  lastIncreaseDate: string | null;
  contractStart: string | null;
  referenceDate?: Date;
}): RentIncreaseConstraints {
  const ref = params.referenceDate || new Date();
  const capPercent = params.tightHousingMarket ? 15 : 20;

  const { included, details } = filterForKappungsgrenze(
    params.increases,
    params.currentTenantId,
    ref
  );

  // Use pre-filtered array (C4 fix: no re-filtering inside)
  const rentThreeYearsAgo = calculateRentThreeYearsAgo(
    params.currentRent,
    included
  );

  const previousIncreasesTotal = included.reduce(
    (sum, i) => sum + (i.new_rent - i.old_rent),
    0
  );

  const totalAllowed = rentThreeYearsAgo * (capPercent / 100);
  const remainingBudget =
    Math.round((totalAllowed - previousIncreasesTotal) * 100) / 100;
  const maxNewRent =
    Math.round((params.currentRent + Math.max(0, remainingBudget)) * 100) / 100;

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

  // Check for pending increases (E14)
  const hasPendingIncrease = params.increases.some(
    (i) => i.status === "planned" || i.status === "sent"
  );

  return {
    maxNewRent,
    remainingBudget: Math.max(0, remainingBudget),
    capPercent,
    rentThreeYearsAgo,
    previousIncreasesTotal,
    recommendedDate,
    waitingPeriodEnd,
    hasHistory: params.increases.length > 0,
    hasPendingIncrease,
    calculationDetails: details,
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

### Task 3b: Unit Tests for Validation Module

**Files:**
- Create: `src/lib/__tests__/rent-increase-validation.test.ts`

- [ ] **Step 1: Write tests for core validation functions**

```typescript
import { describe, it, expect } from "vitest";
import {
  calculateRentThreeYearsAgo,
  calculatePreviousIncreasesTotal,
  calculateWaitingPeriodEnd,
  calculateReflectionPeriodEnd,
  calculateModernisierungUmlage,
  calculateConstraints,
  filterForKappungsgrenze, // W15: now exported for direct testing
  checkModernisierungSqmCap, // K7
  type RentIncreaseHistory,
} from "../rent-increase-validation";

describe("calculateRentThreeYearsAgo", () => {
  it("returns currentRent when no increases exist", () => {
    expect(calculateRentThreeYearsAgo(800, [])).toBe(800);
  });

  it("returns old_rent of earliest increase", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 700, new_rent: 750, increase_date: "2025-06-01", status: "accepted" },
      { old_rent: 750, new_rent: 800, increase_date: "2026-01-01", status: "accepted" },
    ];
    expect(calculateRentThreeYearsAgo(800, increases)).toBe(700);
  });
});

describe("calculatePreviousIncreasesTotal", () => {
  const ref = new Date("2026-03-15");

  it("returns 0 when no increases exist", () => {
    expect(calculatePreviousIncreasesTotal([], undefined, ref)).toBe(0);
  });

  it("sums increases within 3-year window", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 700, new_rent: 750, increase_date: "2024-06-01", status: "accepted" },
      { old_rent: 750, new_rent: 800, increase_date: "2025-09-01", status: "accepted" },
    ];
    expect(calculatePreviousIncreasesTotal(increases, undefined, ref)).toBe(100);
  });

  it("excludes Modernisierung increases (E10)", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 700, new_rent: 750, increase_date: "2024-06-01", status: "accepted" },
      { old_rent: 750, new_rent: 830, increase_date: "2025-03-01", status: "accepted", legal_basis: "modernisierung" },
    ];
    expect(calculatePreviousIncreasesTotal(increases, undefined, ref)).toBe(50);
  });

  it("excludes other tenants' increases (E16)", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 600, new_rent: 700, increase_date: "2024-01-01", status: "accepted", tenant_id: "tenant-old" },
      { old_rent: 700, new_rent: 750, increase_date: "2025-06-01", status: "accepted", tenant_id: "tenant-current" },
    ];
    expect(calculatePreviousIncreasesTotal(increases, "tenant-current", ref)).toBe(50);
  });
});

describe("calculateConstraints", () => {
  const ref = new Date("2026-03-15");

  it("calculates 20% cap for normal market", () => {
    const result = calculateConstraints({
      currentRent: 800,
      tightHousingMarket: false,
      increases: [],
      lastIncreaseDate: null,
      contractStart: "2020-01-01",
      referenceDate: ref,
    });
    expect(result.capPercent).toBe(20);
    expect(result.maxNewRent).toBe(960); // 800 * 1.2
    expect(result.remainingBudget).toBe(160);
  });

  it("calculates 15% cap for tight housing market", () => {
    const result = calculateConstraints({
      currentRent: 800,
      tightHousingMarket: true,
      increases: [],
      lastIncreaseDate: null,
      contractStart: "2020-01-01",
      referenceDate: ref,
    });
    expect(result.capPercent).toBe(15);
    expect(result.maxNewRent).toBe(920); // 800 * 1.15
  });

  it("subtracts previous increases from budget", () => {
    const result = calculateConstraints({
      currentRent: 800,
      tightHousingMarket: false,
      increases: [
        { old_rent: 750, new_rent: 800, increase_date: "2025-01-01", status: "accepted" },
      ],
      lastIncreaseDate: "2025-01-01",
      contractStart: "2020-01-01",
      referenceDate: ref,
    });
    // Basis = 750 (old_rent of increase in window), cap = 750 * 0.2 = 150
    // Already increased by 50, remaining = 100
    expect(result.rentThreeYearsAgo).toBe(750);
    expect(result.remainingBudget).toBe(100);
    expect(result.maxNewRent).toBe(900);
  });

  it("detects pending increases (E14)", () => {
    const result = calculateConstraints({
      currentRent: 800,
      tightHousingMarket: false,
      increases: [
        { old_rent: 750, new_rent: 800, increase_date: "2026-06-01", status: "planned" },
      ],
      lastIncreaseDate: null,
      contractStart: "2020-01-01",
      referenceDate: ref,
    });
    expect(result.hasPendingIncrease).toBe(true);
  });
});

describe("calculateModernisierungUmlage", () => {
  it("calculates 8% per year divided by 12", () => {
    // 10000 * 0.08 / 12 = 66.67
    expect(calculateModernisierungUmlage(10000)).toBe(66.67);
  });
});

describe("calculateWaitingPeriodEnd", () => {
  it("returns null when no dates available", () => {
    expect(calculateWaitingPeriodEnd(null, null)).toBeNull();
  });

  it("adds 15 months to last increase date", () => {
    expect(calculateWaitingPeriodEnd("2025-01-01", null)).toBe("2026-04-01");
  });

  it("uses contract start if no increase date", () => {
    expect(calculateWaitingPeriodEnd(null, "2025-01-01")).toBe("2026-04-01");
  });
});

describe("calculateReflectionPeriodEnd", () => {
  it("calculates correctly for mid-month date", () => {
    // March 15 + 7 days = March 22
    // 3rd month after March = June 1
    const result = calculateReflectionPeriodEnd(new Date("2026-03-15"), 7);
    expect(result).toBe("2026-06-01");
  });

  // W15: Test month overflow from postal buffer
  it("handles month overflow from postal buffer", () => {
    // March 28 + 7 = April 4 → receipt in April
    // 3rd month after April = July 1
    const result = calculateReflectionPeriodEnd(new Date("2026-03-28"), 7);
    expect(result).toBe("2026-07-01");
  });
});

// W15: Direct tests for filterForKappungsgrenze
describe("filterForKappungsgrenze", () => {
  const ref = new Date("2026-03-15");

  it("excludes rejected increases", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 700, new_rent: 750, increase_date: "2025-01-01", status: "rejected" },
      { old_rent: 750, new_rent: 800, increase_date: "2025-06-01", status: "accepted" },
    ];
    const { included } = filterForKappungsgrenze(increases, undefined, ref);
    expect(included).toHaveLength(1);
    expect(included[0].status).toBe("accepted");
  });

  it("excludes increases outside 3-year window", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 600, new_rent: 650, increase_date: "2022-01-01", status: "accepted" },
      { old_rent: 700, new_rent: 750, increase_date: "2025-06-01", status: "accepted" },
    ];
    const { included } = filterForKappungsgrenze(increases, undefined, ref);
    expect(included).toHaveLength(1);
  });

  it("handles boundary date exactly 3 years ago", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 700, new_rent: 750, increase_date: "2023-03-15", status: "accepted" },
    ];
    const { included } = filterForKappungsgrenze(increases, undefined, ref);
    // Exactly on boundary: cutoff = 2023-03-15, increase_date = 2023-03-15 → NOT less than cutoff → included
    expect(included).toHaveLength(1);
  });
});

// W15: Test negative remaining budget clamped to 0
describe("calculateConstraints edge cases", () => {
  const ref = new Date("2026-03-15");

  it("clamps remaining budget to 0 when already exceeded", () => {
    const result = calculateConstraints({
      currentRent: 800,
      tightHousingMarket: false,
      increases: [
        { old_rent: 600, new_rent: 800, increase_date: "2025-01-01", status: "accepted" },
      ],
      lastIncreaseDate: "2025-01-01",
      contractStart: "2020-01-01",
      referenceDate: ref,
    });
    // Basis = 600, cap = 600*0.2 = 120, already increased 200 → budget = -80 → clamped to 0
    expect(result.remainingBudget).toBe(0);
    expect(result.maxNewRent).toBe(800); // currentRent + 0
  });

  it("works with unsorted input", () => {
    const increases: RentIncreaseHistory[] = [
      { old_rent: 750, new_rent: 800, increase_date: "2025-09-01", status: "accepted" },
      { old_rent: 700, new_rent: 750, increase_date: "2024-06-01", status: "accepted" },
    ];
    const result = calculateConstraints({
      currentRent: 800,
      tightHousingMarket: false,
      increases,
      lastIncreaseDate: "2025-09-01",
      contractStart: "2020-01-01",
      referenceDate: ref,
    });
    expect(result.rentThreeYearsAgo).toBe(700);
    expect(result.previousIncreasesTotal).toBe(100);
  });

  it("includes historical increases in budget calculation", () => {
    const result = calculateConstraints({
      currentRent: 800,
      tightHousingMarket: false,
      increases: [
        { old_rent: 750, new_rent: 800, increase_date: "2025-06-01", status: "historical" },
      ],
      lastIncreaseDate: "2025-06-01",
      contractStart: "2020-01-01",
      referenceDate: ref,
    });
    expect(result.rentThreeYearsAgo).toBe(750);
    expect(result.previousIncreasesTotal).toBe(50);
  });
});

// K7: Test Modernisierung sqm cap
describe("checkModernisierungSqmCap", () => {
  it("allows umlage within cap for normal rent", () => {
    // 80sqm × 2€/sqm = 160€ max
    const result = checkModernisierungSqmCap(100, 80, 10);
    expect(result.exceeded).toBe(false);
    expect(result.capPerSqm).toBe(2);
  });

  it("flags umlage exceeding cap", () => {
    const result = checkModernisierungSqmCap(200, 80, 10);
    expect(result.exceeded).toBe(true);
    expect(result.maxMonthlyUmlage).toBe(160);
  });

  it("uses higher cap for low-rent units", () => {
    // rent < 7€/sqm → 3€/sqm cap
    const result = checkModernisierungSqmCap(200, 80, 6);
    expect(result.exceeded).toBe(false);
    expect(result.capPerSqm).toBe(3);
    expect(result.maxMonthlyUmlage).toBe(240);
  });
});
```

- [ ] **Step 2: Run the tests**

Run: `npx vitest run src/lib/__tests__/rent-increase-validation.test.ts`
Expected: All tests pass

- [ ] **Step 3: Commit**

```bash
git add src/lib/__tests__/rent-increase-validation.test.ts
git commit -m "test: add unit tests for rent increase validation"
```

### Task 4: Server-Side Data Functions

**Files:**
- Modify: `src/lib/data/rent-increases.ts`

- [ ] **Step 1: Add bulk history loading function (Decision E11: one query for all units)**

Add at the end of `src/lib/data/rent-increases.ts`:

```typescript
/**
 * Load increase history for ALL unit IDs in one query.
 * Decision E11: One bulk query instead of N individual queries.
 * Max ~200 units × ~3 increases = ~600 rows — no performance concern.
 */
export async function getAllIncreaseHistories(unitIds: string[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};

  if (unitIds.length === 0) return {};

  const { data, error } = await supabase
    .from("rent_increases")
    .select("unit_id, tenant_id, old_rent, new_rent, increase_date, status, legal_basis")
    .eq("owner_id", user.id)
    .in("unit_id", unitIds)
    .order("increase_date", { ascending: true });

  if (error) throw error;

  // Group by unit_id
  const map: Record<string, Array<{
    unit_id: string;
    tenant_id: string;
    old_rent: number;
    new_rent: number;
    increase_date: string;
    status: string;
    legal_basis: string | null;
  }>> = {};

  for (const row of (data ?? [])) {
    if (!map[row.unit_id]) map[row.unit_id] = [];
    map[row.unit_id].push(row);
  }

  return map;
}

```

- [ ] **Step 1b: Add `buildUnitHistoryMap` helper (W8: move data logic from page)**

Add at the end of `src/lib/data/rent-increases.ts`:

```typescript
/**
 * W8: Build history map for each unit. Data transformation logic
 * extracted from page.tsx to data layer.
 */
export function buildUnitHistoryMap(
  units: UnitForRentIncrease[],
  historyByUnit: Record<string, Array<{
    unit_id: string; tenant_id: string; old_rent: number;
    new_rent: number; increase_date: string; status: string;
    legal_basis: string | null;
  }>>
): Record<string, {
  hasHistory: boolean;
  increases: Array<{
    old_rent: number; new_rent: number; increase_date: string;
    status: string; legal_basis: string | null; tenant_id: string;
  }>;
  lastIncreaseDate: string | null;
  tightHousingMarket: boolean;
}> {
  const map: Record<string, any> = {};
  for (const unit of units) {
    const history = historyByUnit[unit.id] ?? [];
    const sortedByDate = [...history].sort((a, b) =>
      b.increase_date.localeCompare(a.increase_date)
    );
    map[unit.id] = {
      hasHistory: history.length > 0,
      increases: history,
      lastIncreaseDate: sortedByDate[0]?.increase_date ?? null,
      // W3: contractStart is NOT stored here — resolved per selected tenant in wizard
      tightHousingMarket: unit.properties.tight_housing_market ?? false,
    };
  }
  return map;
}
```

- [ ] **Step 2: Update `getUnitsWithTenants` to include `tight_housing_market`**

Change the select query in `getUnitsWithTenants`:

```typescript
// Before:
.select("id, name, current_rent, property_id, properties!inner(name, owner_id), tenants(id, first_name, last_name, contract_start)")

// After:
.select("id, name, current_rent, property_id, properties!inner(name, owner_id, tight_housing_market), tenants(id, first_name, last_name, contract_start)")
```

And update the `UnitForRentIncrease` type:

```typescript
export type UnitForRentIncrease = {
  id: string;
  name: string;
  current_rent: number | null;
  property_id: string;
  properties: { name: string; tight_housing_market?: boolean };
  tenants: Array<{
    id: string;
    first_name: string;
    last_name: string;
    contract_start: string;
  }>;
};
```

- [ ] **Step 3: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/lib/data/rent-increases.ts
git commit -m "feat: add bulk history loading and historical increase functions"
```

---

## Chunk 3: Legal Content

### Task 5: Expand Legal Terms

**Files:**
- Modify: `src/lib/legal-terms.ts`

- [ ] **Step 1: Add new tooltip entries**

Add to the `legalTerms` object:

```typescript
  wartefrist: {
    title: "Wartefrist (§ 558 Abs. 1 BGB)",
    explanation:
      "Zwischen zwei Mieterhöhungen müssen mindestens 15 Monate liegen. Die Miete muss seit mindestens 15 Monaten unverändert sein.",
  },
  ueberlegungsfrist: {
    title: "Überlegungsfrist (§ 558b BGB)",
    explanation:
      "Nach Zugang des Erhöhungsverlangens hat der Mieter bis zum Ende des übernächsten Monats Zeit zur Zustimmung. Beispiel: Schreiben im März erhalten → Frist bis Ende Mai → neue Miete ab 1. Juni.",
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
  const [isExpanded, setIsExpanded] = useState(false);
  const [openQuestionIndex, setOpenQuestionIndex] = useState<number | null>(null);

  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
      >
        <BookOpen className="h-5 w-5 text-primary flex-shrink-0" />
        <span className="text-base font-semibold">
          Rechtliche Hinweise zur Mieterhöhung
        </span>
        <ChevronDown
          className={`ml-auto h-5 w-5 text-muted-foreground transition-transform ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {isExpanded && (
        <div className="border-t border-border">
          {faqItems.map((item, index) => (
            <div key={index} className="border-b border-border last:border-b-0">
              <button
                type="button"
                className="flex w-full min-h-[48px] items-center justify-between px-4 py-3 text-left"
                onClick={() =>
                  setOpenQuestionIndex(openQuestionIndex === index ? null : index)
                }
                aria-expanded={openQuestionIndex === index}
              >
                <span className="text-base font-medium pr-4">
                  {item.question}
                </span>
                <ChevronDown
                  className={`h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform ${
                    openQuestionIndex === index ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openQuestionIndex === index && (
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
              Diese Informationen dienen als Orientierung. Für
              rechtsverbindliche Auskünfte wenden Sie sich an einen Fachanwalt
              für Mietrecht.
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

## Chunk 4: Property Changes

### Task 7: Add Tight Housing Market Toggle

**Files:**
- Modify: `src/components/immobilien/EditPropertyDialog.tsx`
- Modify: `src/app/immobilien/actions.ts`
- Modify: `src/components/immobilien/PropertyFormDialog.tsx` (if exists)

- [ ] **Step 1: Read the current EditPropertyDialog and immobilien actions**

Read both files to understand the exact structure before modifying.

- [ ] **Step 2: Add `tight_housing_market` to Property type in EditPropertyDialog**

Add to the `Property` type:
```typescript
tight_housing_market: boolean;
```

- [ ] **Step 3: Add the toggle UI to the form**

Add after the notes field, before the error display:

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

- [ ] **Step 4: Update immobilien actions to accept tight_housing_market**

In the update action, extract and pass `tight_housing_market`:
```typescript
const tight_housing_market = formData.get("tight_housing_market") === "on";
```

Include it in the update object passed to Supabase.

- [ ] **Step 5: Also add toggle to PropertyFormDialog (create new property) if it exists**

Same toggle, same pattern. Default unchecked.

- [ ] **Step 6: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add src/components/immobilien/EditPropertyDialog.tsx src/app/immobilien/actions.ts
git commit -m "feat: add tight_housing_market toggle to property dialogs"
```

---

## Chunk 5: Wizard Rewrite (4 Sub-Tasks per K5/K6)

> **IMPLEMENTATION NOTE (from plan review):**
> The code snippets below contain placeholder `setXxx()` calls that MUST be replaced with `dispatch()` during implementation.
> - All `setXxx(value)` → `dispatch({ type: "SET", field: "xxx", value })`
> - All `setLegalBasis(value)` → `dispatch({ type: "SET_LEGAL_BASIS", value })` (triggers W2 state reset)
> - All `setStep(N)` → `dispatch({ type: "SET", field: "step", value: N })`
> - Navigation: Step 3a/3b back buttons → step 2. Step 3a/3b forward buttons → step 4. Step 4 back button → step 3.
> - K7: Add `checkModernisierungSqmCap()` call in Step 3b. Requires `area_sqm` on `UnitForRentIncrease` type and in `getUnitsWithTenants` select.
> - W7: Add collapsible "Historische Erhöhungen" section to RentIncreaseList with delete option for status=historical.
> - Remaining W4 emoji: Replace `⚠️` and `📝` in Step 4 checklist with Lucide icons.
> - Remove duplicate `<p>` question text that is already in `<legend>` (W5 fix).

### Task 8a: Wizard Step 1 (Unit+Tenant) + Step 2 (Rechtsgrundlage+History)

**Files:**
- Modify: `src/components/mieterhohung/RentIncreaseWizard.tsx`

K5: Split into 4 steps to respect "max 3 actions per screen":
- **Step 1:** Unit + Tenant selection only (max 2 actions)
- **Step 2:** Legal basis + History query (max 3 actions)
- Step 3a/3b: Amounts + Dates (Task 8b)
- Step 4: Summary + Checklist (Task 8c)

This sub-task covers Steps 1 and 2:
- Step 1: Unit + Tenant + current rent display + concurrent block (E14)
- Step 2: Legal basis selector, Staffel-/Indexmiete hint (E13), History query (E1, E8, E9)

- [ ] **Step 1: Update the imports and types**

At the top of the file, add/update:

```typescript
"use client";

import { useReducer, useEffect, useCallback, useRef, useMemo } from "react";
import { X, Calculator, Lightbulb, Check, AlertTriangle, Info, ChevronDown, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LegalTooltip } from "@/components/shared/LegalTooltip";
import { createRentIncrease, saveHistoricalIncrease } from "@/app/mieterhohung/actions";
import {
  calculateConstraints,
  calculateModernisierungUmlage,
  calculateModernisierungDate,
  checkModernisierungSqmCap, // K7
  type RentIncreaseHistory,
  type RentIncreaseConstraints,
} from "@/lib/rent-increase-validation";
// W14: Import type from data module instead of re-defining
import type { UnitForRentIncrease } from "@/lib/data/rent-increases";

type UnitHistory = {
  hasHistory: boolean;
  increases: RentIncreaseHistory[];
  lastIncreaseDate: string | null;
  // W3: contractStart NOT here — resolved per selected tenant in wizard
  tightHousingMarket: boolean;
};

type Props = {
  units: UnitForRentIncrease[];
  unitHistoryMap: Record<string, UnitHistory>;
};

const legalBasisOptions = [
  { value: "mietspiegel", label: "Mietspiegel (§ 558c BGB)" },
  { value: "gutachten", label: "Sachverständigengutachten (§ 558a BGB)" },
  { value: "vergleichswohnungen", label: "Vergleichswohnungen (§ 558a BGB)" },
  { value: "modernisierung", label: "Modernisierungsumlage (§ 559 BGB)" },
];

type HistoryAnswer = "over3years" | "never" | "unsure" | "within3years" | "";

// K6: State managed via useReducer instead of 20+ useState calls
type WizardState = {
  open: boolean;
  step: 1 | 2 | 3 | 4; // K5: 4-step wizard
  loading: boolean;
  error: string;
  // Step 1
  selectedUnit: UnitForRentIncrease | null;
  selectedTenantId: string;
  // Step 2
  legalBasis: string;
  historyAnswer: HistoryAnswer;
  historicalDate: string;
  historicalOldRent: string;
  historicalNewRent: string;
  // Step 3
  newRent: string;
  increaseDate: string;
  modernisierungCosts: string;
  modernisierungDescription: string;
  modernisierungCompleted: boolean | null;
  // Step 4
  confirmKappungsOverride: boolean;
  confirmHistoryUncertain: boolean;
  confirmModernisierung: boolean;
};

const initialState: WizardState = {
  open: false, step: 1, loading: false, error: "",
  selectedUnit: null, selectedTenantId: "",
  legalBasis: "", historyAnswer: "", historicalDate: "", historicalOldRent: "", historicalNewRent: "",
  newRent: "", increaseDate: "", modernisierungCosts: "", modernisierungDescription: "", modernisierungCompleted: null,
  confirmKappungsOverride: false, confirmHistoryUncertain: false, confirmModernisierung: false,
};

type WizardAction =
  | { type: "RESET" }
  | { type: "OPEN" }
  | { type: "SET"; field: keyof WizardState; value: any }
  | { type: "SET_UNIT"; unit: UnitForRentIncrease | null; tenantId: string }
  | { type: "SET_LEGAL_BASIS"; value: string } // W2: resets dependent state
  | { type: "SET_LOADING"; value: boolean }
  | { type: "SET_ERROR"; value: string };

function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "RESET": return initialState;
    case "OPEN": return { ...initialState, open: true };
    case "SET": return { ...state, [action.field]: action.value };
    case "SET_UNIT": return {
      ...state,
      selectedUnit: action.unit,
      selectedTenantId: action.tenantId,
    };
    case "SET_LEGAL_BASIS": return {
      // W2: Reset dependent state when legal basis changes
      ...state,
      legalBasis: action.value,
      newRent: "", increaseDate: "",
      modernisierungCosts: "", modernisierungDescription: "",
      modernisierungCompleted: null,
      confirmKappungsOverride: false, confirmModernisierung: false,
    };
    case "SET_LOADING": return { ...state, loading: action.value };
    case "SET_ERROR": return { ...state, error: action.value };
    default: return state;
  }
}
```

- [ ] **Step 2: Update the component with new state variables and Step 1 UI**

Replace the component function. Key new state:

```typescript
export function RentIncreaseWizard({ units, unitHistoryMap }: Props) {
  // K6: Single useReducer instead of 20+ useState calls
  const [state, dispatch] = useReducer(wizardReducer, initialState);
  const {
    open, step, loading, error,
    selectedUnit, selectedTenantId,
    legalBasis, historyAnswer, historicalDate, historicalOldRent, historicalNewRent,
    newRent, increaseDate,
    modernisierungCosts, modernisierungDescription, modernisierungCompleted,
    confirmKappungsOverride, confirmHistoryUncertain, confirmModernisierung,
  } = state;

  // Refs for focus management
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Computed values
  const unitHistory = selectedUnit ? unitHistoryMap[selectedUnit.id] : null;
  const currentRent = selectedUnit?.current_rent ?? 0;
  const isModernisierung = legalBasis === "modernisierung";
  // W3: Use selected tenant's contractStart, not first tenant's
  const selectedTenant = selectedUnit?.tenants.find(t => t.id === selectedTenantId);
  const contractStart = selectedTenant?.contract_start ?? null;

  // W6: Inject historical data into increases for client-side calculation
  const increasesWithHistorical = useMemo(() => {
    const base = unitHistory?.increases ?? [];
    if (historyAnswer === "within3years" && historicalDate && historicalOldRent && historicalNewRent) {
      return [
        ...base,
        {
          old_rent: Number(historicalOldRent),
          new_rent: Number(historicalNewRent),
          increase_date: historicalDate,
          status: "historical",
          legal_basis: null,
          tenant_id: selectedTenantId,
        },
      ];
    }
    return base;
  }, [unitHistory?.increases, historyAnswer, historicalDate, historicalOldRent, historicalNewRent, selectedTenantId]);

  // W9: Constraints calculation with useMemo (not re-run on every render)
  const constraints = useMemo<RentIncreaseConstraints | null>(() => {
    if (!selectedUnit || !unitHistory || isModernisierung) return null;
    return calculateConstraints({
      currentRent,
      tightHousingMarket: unitHistory.tightHousingMarket,
      increases: increasesWithHistorical,
      currentTenantId: selectedTenantId || undefined,
      lastIncreaseDate: unitHistory.lastIncreaseDate,
      contractStart, // W3: per selected tenant
    });
  }, [selectedUnit, unitHistory, isModernisierung, currentRent, increasesWithHistorical, selectedTenantId, contractStart]);

  // Pending increase check (Decision E14)
  const pendingIncrease = unitHistory?.increases.find(
    (i) => i.status === "planned" || i.status === "sent"
  );

  // Discrepancy check (Decision E9)
  const hasDiscrepancy =
    historyAnswer === "within3years" &&
    historicalNewRent !== "" &&
    Number(historicalNewRent) !== currentRent;
```

Step 1 UI additions (add inside the Step 1 render block, after the tenant selector and current rent display):

```tsx
{/* Concurrent increase block (Decision E14) */}
{pendingIncrease && (
  <div className="rounded-xl bg-urgent/5 border border-urgent/20 p-4 space-y-3">
    <div className="flex items-start gap-3">
      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-urgent" />
      <div>
        <p className="font-semibold text-urgent">Geplante Erhöhung vorhanden</p>
        <p className="text-base mt-1">
          Für diese Einheit gibt es bereits eine geplante Erhöhung
          auf {pendingIncrease.new_rent}€ ab{" "}
          {new Date(pendingIncrease.increase_date).toLocaleDateString("de-DE")}.
          Bitte schließen Sie diese erst ab (akzeptiert/abgelehnt) oder löschen Sie sie.
        </p>
      </div>
    </div>
    <Button
      variant="outline"
      className="w-full min-h-[48px]"
      onClick={resetAndClose}
    >
      Zur Übersicht
    </Button>
  </div>
)}

{/* K5: Step 1 ends here — only Unit + Tenant + current rent */}
{/* Legal basis and History are now in Step 2 */}

{/* ============================================ */}
{/* STEP 2: Legal Basis + History Query          */}
{/* ============================================ */}
{step === 2 && selectedUnit && (
  <div className="space-y-4">
    <h3 className="text-[1.1rem] font-semibold">
      Schritt 2: Rechtsgrundlage & Miethistorie
    </h3>
)}

{/* Legal basis selector (Decision E6) */}
{step === 2 && selectedUnit && (
  <div>
    <Label htmlFor="wiz-basis">Rechtsgrundlage</Label>
    <select
      id="wiz-basis"
      value={legalBasis}
      onChange={(e) => setLegalBasis(e.target.value)}
      className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
    >
      <option value="">Bitte wählen...</option>
      {legalBasisOptions.map((b) => (
        <option key={b.value} value={b.value}>
          {b.label}
        </option>
      ))}
    </select>
  </div>
)}

{/* Staffel-/Indexmiete hint (Decision E13) */}
{legalBasis && legalBasis !== "modernisierung" && (
  <div className="flex items-start gap-3 rounded-xl bg-muted p-3">
    <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
    <p className="text-sm text-muted-foreground">
      Diese Funktion gilt für reguläre Mietverträge.
      Bei <LegalTooltip term="staffelmiete">Staffelmiete</LegalTooltip> oder{" "}
      <LegalTooltip term="indexmiete">Indexmiete</LegalTooltip> gelten andere Regeln.
    </p>
  </div>
)}

{/* History query (Decision E1, E8) — only if no history exists */}
{legalBasis && !pendingIncrease && unitHistory && !unitHistory.hasHistory && (
  <div className="rounded-xl border border-border bg-card p-4 space-y-3">
    <p className="font-semibold">
      Wann wurde die Miete für diese Einheit zuletzt erhöht?
    </p>
    {/* W5: fieldset + legend for WCAG AAA screen reader support */}
    <fieldset>
      <legend className="font-semibold text-base mb-2">
        Wann wurde die Miete für diese Einheit zuletzt erhöht?
      </legend>
      <div className="space-y-2">
        {([
          { value: "over3years", label: "Vor mehr als 3 Jahren" },
          { value: "never", label: "Noch nie erhöht" },
          { value: "unsure", label: "Ich bin mir nicht sicher" },
          { value: "within3years", label: "Innerhalb der letzten 3 Jahre" },
        ] as const).map((option) => (
          <label key={option.value} className="flex items-center gap-3 min-h-[48px] cursor-pointer">
            <input
              type="radio"
              name="history_answer"
              value={option.value}
              checked={historyAnswer === option.value}
              onChange={() => dispatch({ type: "SET", field: "historyAnswer", value: option.value })}
              className="h-5 w-5 accent-primary"
            />
            <span className="text-base">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>

    {/* "Unsure" tip (Decision E8: C+D combination) */}
    {historyAnswer === "unsure" && (
      <div className="rounded-lg bg-warning/10 p-3">
        <p className="text-base text-warning font-medium">Hinweis</p>
        <p className="text-base mt-1">
          Ohne genaue Daten können wir die Kappungsgrenze nicht sicher berechnen.
          <strong> Tipp:</strong> Schauen Sie auf Ihren letzten Mietvertragsnachtrag
          oder in Ihre Kontoauszüge — dort sehen Sie, wann sich die Miete zuletzt
          geändert hat.
        </p>
      </div>
    )}

    {/* Within 3 years: date + amount fields */}
    {historyAnswer === "within3years" && (
      <div className="space-y-3 border-t border-border pt-3">
        <div>
          <Label htmlFor="hist-date">Datum der letzten Erhöhung</Label>
          <Input
            id="hist-date"
            type="date"
            value={historicalDate}
            onChange={(e) => setHistoricalDate(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="hist-old">Miete vor der Erhöhung (€)</Label>
          <Input
            id="hist-old"
            type="number"
            step="0.01"
            value={historicalOldRent}
            onChange={(e) => setHistoricalOldRent(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="hist-new">Miete nach der Erhöhung (€)</Label>
          <Input
            id="hist-new"
            type="number"
            step="0.01"
            value={historicalNewRent}
            onChange={(e) => setHistoricalNewRent(e.target.value)}
          />
        </div>

        {/* Discrepancy warning (Decision E9) + W12: actionable text */}
        {hasDiscrepancy && (
          <div className="rounded-lg bg-warning/10 p-3">
            <p className="text-base text-warning">
              Die aktuelle Miete ({currentRent}€) weicht von der letzten
              bekannten Erhöhung ({historicalNewRent}€) ab.
              Gab es dazwischen noch eine Erhöhung?
              Sie können weitere historische Erhöhungen nach dem Speichern
              über die Erhöhungsliste ergänzen.
            </p>
          </div>
        )}
      </div>
    )}
  </div>
)}
```

Update "Weiter" button to be disabled until required fields are filled:

```tsx
const canProceedStep1 =
  selectedTenantId &&
  legalBasis &&
  !pendingIncrease &&
  (unitHistory?.hasHistory || historyAnswer !== "");
```

- [ ] **Step 3: Update focus trapping and Escape handler**

Use the existing focus trap pattern from the old wizard but with `useCallback`:

```typescript
const trapFocus = useCallback((e: KeyboardEvent) => {
  if (e.key !== "Tab" || !dialogRef.current) return;
  const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}, []);

useEffect(() => {
  if (!open) return;
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", trapFocus);
  dialogRef.current?.focus();
  return () => {
    document.body.style.overflow = "";
    document.removeEventListener("keydown", trapFocus);
    triggerRef.current?.focus();
  };
}, [open, trapFocus]);
```

- [ ] **Step 4: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add src/components/mieterhohung/RentIncreaseWizard.tsx
git commit -m "feat: wizard Steps 1+2 with unit selection, legal basis, history query, concurrent block"
```

### Task 8b: Wizard Step 3a (Normal) + Step 3b (Modernisierung)

**Files:**
- Modify: `src/components/mieterhohung/RentIncreaseWizard.tsx`

K5: These are now Step 3a and 3b (was Step 2a/2b before the 4-step split).

- [ ] **Step 1: Add Step 3a — Normal increase (§ 558)**

```tsx
{step === 3 && !isModernisierung && (
  <div className="space-y-4">
    <h3 className="text-[1.1rem] font-semibold">
      Schritt 3: Neue Miete festlegen
    </h3>

    {/* Kappungsgrenze info box with transparency (Decision E5 for transparency) */}
    {constraints && (
      <div className="rounded-xl bg-muted p-4 space-y-2">
        <div className="flex justify-between text-base">
          <span className="text-muted-foreground">Kappungsgrenze</span>
          <span className="font-semibold">{constraints.capPercent}% in 3 Jahren</span>
        </div>
        <div className="flex justify-between text-base">
          <span className="text-muted-foreground">Miete vor 3 Jahren</span>
          <span className="font-semibold">{constraints.rentThreeYearsAgo.toFixed(2)}€</span>
        </div>
        {constraints.previousIncreasesTotal > 0 && (
          <div className="flex justify-between text-base">
            <span className="text-muted-foreground">Bereits erhöht</span>
            <span className="font-semibold">+{constraints.previousIncreasesTotal.toFixed(2)}€</span>
          </div>
        )}
        <div className="h-px bg-border" />
        <div className="flex justify-between text-base">
          <span className="text-muted-foreground">Verbleibendes Budget</span>
          <span className="font-bold text-success">
            +{constraints.remainingBudget.toFixed(2)}€
          </span>
        </div>
        <div className="flex justify-between text-base">
          <span className="text-muted-foreground">Max. neue Miete</span>
          <span className="font-bold">{constraints.maxNewRent.toFixed(2)}€</span>
        </div>

        {/* Expandable calculation details (Decision E5 transparency) */}
        {constraints.calculationDetails.length > 0 && (
          <details className="mt-2">
            <summary className="text-sm text-muted-foreground cursor-pointer">
              Berechnungsdetails anzeigen
            </summary>
            <div className="mt-2 space-y-1 text-sm">
              {constraints.calculationDetails.map((d, i) => (
                <div key={i} className={`flex justify-between ${d.excluded ? "line-through opacity-50" : ""}`}>
                  <span>
                    {new Date(d.date).toLocaleDateString("de-DE")}
                    {d.excluded && d.reason ? ` (${d.reason})` : ""}
                  </span>
                  <span>+{d.amount.toFixed(2)}€</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    )}

    {/* Hint about ortsübliche Vergleichsmiete */}
    <div className="flex items-start gap-3 rounded-xl bg-success/5 p-4">
      <Lightbulb className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" />
      <div className="text-base">
        <p className="font-semibold text-success">Tipp</p>
        <p className="text-foreground">
          Neben der Kappungsgrenze darf die neue Miete auch die{" "}
          <LegalTooltip term="ortsmiete">ortsübliche Vergleichsmiete</LegalTooltip>{" "}
          nicht übersteigen. Prüfen Sie den Mietspiegel Ihrer Gemeinde.
        </p>
      </div>
    </div>

    {/* New rent input */}
    <div>
      <Label htmlFor="wiz-new-rent">Neue Miete (€/Monat)</Label>
      <Input
        id="wiz-new-rent"
        type="number"
        step="0.01"
        value={newRent}
        onChange={(e) => setNewRent(e.target.value)}
      />
      {increase > 0 && (
        <p className={`mt-1 text-base font-medium ${exceedsLimit ? "text-urgent" : "text-success"}`}>
          +{increase.toFixed(2)}€ ({increasePercent}%)
          {exceedsLimit && " — Überschreitet Kappungsgrenze!"}
        </p>
      )}
    </div>

    {/* Date input with recommendation (Decision E3, E4) */}
    <div>
      <Label htmlFor="wiz-date">Erhöhung ab</Label>
      <Input
        id="wiz-date"
        type="date"
        value={increaseDate}
        onChange={(e) => setIncreaseDate(e.target.value)}
      />
      {constraints && (
        <div className="mt-2">
          <p className="text-sm text-muted-foreground">
            Empfohlenes Datum:{" "}
            <strong>{new Date(constraints.recommendedDate).toLocaleDateString("de-DE")}</strong>
          </p>
          <details className="mt-1">
            <summary className="text-sm text-muted-foreground cursor-pointer">
              Warum dieses Datum?
            </summary>
            <p className="mt-1 text-sm text-muted-foreground">
              {constraints.waitingPeriodEnd && (
                <>
                  <LegalTooltip term="wartefrist">Wartefrist</LegalTooltip>: 15 Monate seit letzter Erhöhung
                  (bis {new Date(constraints.waitingPeriodEnd).toLocaleDateString("de-DE")}).{" "}
                </>
              )}
              <LegalTooltip term="ueberlegungsfrist">Überlegungsfrist</LegalTooltip>: Mieter hat bis
              Monatsende + 2 Monate Zeit. Inkl. 7 Tage Postweg.
            </p>
          </details>
        </div>
      )}
      {/* Yellow warning if date is before recommended (Decision E3) */}
      {increaseDate && constraints && increaseDate < constraints.recommendedDate && (
        <p className="mt-1 text-base text-warning">
          Dieses Datum liegt vor dem empfohlenen Mindestdatum.
          Das ist nur zulässig, wenn der Mieter das Schreiben bereits erhalten hat.
        </p>
      )}
    </div>

    {/* Navigation buttons */}
    <div className="flex gap-3">
      <button type="button" onClick={() => setStep(1)} className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted">
        ← Zurück
      </button>
      <Button onClick={() => setStep(3)} className="flex-1 min-h-[48px]" disabled={!newRent || !increaseDate}>
        Weiter →
      </Button>
    </div>
  </div>
)}
```

- [ ] **Step 2: Add Step 3b — Modernisierung (§ 559)**

```tsx
{step === 3 && isModernisierung && (
  <div className="space-y-4">
    <h3 className="text-[1.1rem] font-semibold">
      Schritt 3: Modernisierungsumlage berechnen
    </h3>

    {/* Gate question: Modernisierung abgeschlossen? (Decision E18) */}
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <p className="font-semibold">Ist die Modernisierung bereits abgeschlossen?</p>
      <div className="flex gap-3">
        <label className="flex items-center gap-2 min-h-[48px] cursor-pointer">
          <input
            type="radio"
            name="mod_completed"
            checked={modernisierungCompleted === true}
            onChange={() => setModernisierungCompleted(true)}
            className="h-5 w-5 accent-primary"
          />
          <span className="text-base">Ja</span>
        </label>
        <label className="flex items-center gap-2 min-h-[48px] cursor-pointer">
          <input
            type="radio"
            name="mod_completed"
            checked={modernisierungCompleted === false}
            onChange={() => setModernisierungCompleted(false)}
            className="h-5 w-5 accent-primary"
          />
          <span className="text-base">Nein</span>
        </label>
      </div>
      {modernisierungCompleted === false && (
        <p className="text-base text-warning">
          Die Modernisierungsumlage kann erst nach Abschluss der Maßnahme geltend
          gemacht werden. Sie können die Berechnung trotzdem vorbereiten.
        </p>
      )}
    </div>

    {/* Cost input */}
    <div>
      <Label htmlFor="wiz-mod-costs">Gesamtkosten der Modernisierung (€)</Label>
      <Input
        id="wiz-mod-costs"
        type="number"
        step="0.01"
        value={modernisierungCosts}
        onChange={(e) => {
          setModernisierungCosts(e.target.value);
          const umlage = calculateModernisierungUmlage(Number(e.target.value));
          setNewRent((currentRent + umlage).toFixed(2));
        }}
      />
      {Number(modernisierungCosts) > 0 && (
        <div className="mt-2 rounded-lg bg-success/10 p-3">
          <p className="text-base">
            Erlaubte monatliche Erhöhung:{" "}
            <strong className="text-success">
              +{calculateModernisierungUmlage(Number(modernisierungCosts)).toFixed(2)}€/Monat
            </strong>
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            (8% von {Number(modernisierungCosts).toLocaleString("de-DE")}€ p.a. ÷ 12 Monate)
          </p>
        </div>
      )}
    </div>

    {/* Hint: Erhaltungskosten (Decision E18 info box) */}
    <div className="flex items-start gap-3 rounded-xl bg-muted p-3">
      <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">
        Nur modernisierungsbedingte Kosten eintragen. Reine Instandhaltung
        (z.B. Reparatur kaputter Heizung) darf nicht umgelegt werden.
        Erhaltene <LegalTooltip term="drittmittel">Fördermittel</LegalTooltip> müssen
        von den Kosten abgezogen werden.
      </p>
    </div>

    {/* Description */}
    <div>
      <Label htmlFor="wiz-mod-desc">Art der Maßnahme</Label>
      <Input
        id="wiz-mod-desc"
        type="text"
        placeholder="z.B. Neue Fenster, Dämmung, Aufzug"
        value={modernisierungDescription}
        onChange={(e) => setModernisierungDescription(e.target.value)}
      />
    </div>

    {/* New rent (auto-filled, editable) */}
    <div>
      <Label htmlFor="wiz-new-rent-mod">Neue Miete (€/Monat)</Label>
      <Input
        id="wiz-new-rent-mod"
        type="number"
        step="0.01"
        value={newRent}
        onChange={(e) => setNewRent(e.target.value)}
      />
    </div>

    {/* Date with 3-month recommendation */}
    <div>
      <Label htmlFor="wiz-date-mod">Erhöhung ab</Label>
      <Input
        id="wiz-date-mod"
        type="date"
        value={increaseDate}
        onChange={(e) => setIncreaseDate(e.target.value)}
      />
      <p className="mt-1 text-sm text-muted-foreground">
        Empfohlen: ab{" "}
        <strong>{new Date(calculateModernisierungDate()).toLocaleDateString("de-DE")}</strong>{" "}
        (3 Monate Ankündigungsfrist + Postweg)
      </p>
    </div>

    {/* Härtefall hint */}
    <div className="flex items-start gap-3 rounded-xl bg-muted p-3">
      <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">
        Der Mieter kann bei finanzieller{" "}
        <LegalTooltip term="haertefall">Härte</LegalTooltip> widersprechen.
        Informieren Sie sich ggf. rechtlich.
      </p>
    </div>

    <div className="flex gap-3">
      <button type="button" onClick={() => setStep(1)} className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted">
        ← Zurück
      </button>
      <Button onClick={() => setStep(3)} className="flex-1 min-h-[48px]" disabled={!newRent || !increaseDate || !modernisierungCosts}>
        Weiter →
      </Button>
    </div>
  </div>
)}
```

- [ ] **Step 3: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/components/mieterhohung/RentIncreaseWizard.tsx
git commit -m "feat: wizard Step 3a (Normal) and Step 3b (Modernisierung)"
```

### Task 8c: Wizard Step 4 — Checklist + Soft Block + Submit

**Files:**
- Modify: `src/components/mieterhohung/RentIncreaseWizard.tsx`

K5: This is now Step 4 (was Step 3 before the 4-step split).

- [ ] **Step 1: Write Step 4 with checklist and soft block**

Key additions:
- W4: Lucide icons + `<span className="sr-only">` instead of emoji
- Soft block for Kappungsgrenze override (Decision E2)
- Mandatory checkbox when history is uncertain (Decision E8)
- W13: Modernisierung checkbox text adapts based on `modernisierungCompleted`
- Disclaimer (Decision E19)

```tsx
{step === 4 && (
  <div className="space-y-4">
    <h3 className="text-[1.1rem] font-semibold">
      Schritt 4: Zusammenfassung
    </h3>

    {/* Summary card (same layout as before) */}
    <div className="rounded-xl border-[1.5px] border-border bg-card p-4 space-y-3">
      {/* ... existing summary rows: property, tenant, old rent, new rent, increase amount, date, legal basis ... */}
    </div>

    {/* Checklist */}
    <div className="rounded-xl border border-border bg-card p-4 space-y-2">
      <p className="font-semibold text-base">Checkliste</p>

      {/* Wartefrist check */}
      {!isModernisierung && constraints && (
        <div className="flex items-center gap-2">
          {!constraints.waitingPeriodEnd || increaseDate >= constraints.waitingPeriodEnd ? (
            <Check className="h-5 w-5 text-success" aria-hidden="true" /><span className="sr-only">Erfüllt</span>
          ) : (
            <AlertTriangle className="h-5 w-5 text-warning" aria-hidden="true" /><span className="sr-only">Warnung</span>
          )}
          <span className="text-base">Wartefrist (15 Monate)</span>
        </div>
      )}

      {/* Kappungsgrenze check */}
      {!isModernisierung && constraints && (
        <div className="flex items-center gap-2">
          {Number(newRent) <= constraints.maxNewRent ? (
            <Check className="h-5 w-5 text-success" aria-hidden="true" /><span className="sr-only">Erfüllt</span>
          ) : (
            <XCircle className="h-5 w-5 text-urgent" aria-hidden="true" /><span className="sr-only">Nicht erfüllt</span>
          )}
          <span className="text-base">
            Kappungsgrenze ({constraints.capPercent}%)
          </span>
        </div>
      )}

      {/* Date check */}
      {constraints && !isModernisierung && (
        <div className="flex items-center gap-2">
          {increaseDate >= constraints.recommendedDate ? (
            <Check className="h-5 w-5 text-success" aria-hidden="true" /><span className="sr-only">Erfüllt</span>
          ) : (
            <AlertTriangle className="h-5 w-5 text-warning" aria-hidden="true" /><span className="sr-only">Warnung</span>
          )}
          <span className="text-base">Empfohlenes Datum</span>
        </div>
      )}

      {/* History uncertain (Decision E8) */}
      {historyAnswer === "unsure" && (
        <div className="flex items-center gap-2">
          <span className="text-warning">⚠️</span>
          <span className="text-base">Historische Daten unvollständig</span>
        </div>
      )}

      {/* Textform reminder */}
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">📝</span>
        <span className="text-base text-muted-foreground">
          Begründung und Textform beachten (§ 558a BGB)
        </span>
      </div>
    </div>

    {/* Soft block: Kappungsgrenze exceeded (Decision E2) */}
    {exceedsLimit && !isModernisierung && (
      <div className="rounded-xl bg-urgent/5 border border-urgent/20 p-4 space-y-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-urgent" />
          <p className="text-base text-urgent">
            Die neue Miete überschreitet die Kappungsgrenze.
            Eine Erhöhung über diesen Betrag ist nur in Ausnahmefällen zulässig.
          </p>
        </div>
        <label className="flex items-start gap-3 cursor-pointer min-h-[48px]">
          <input
            type="checkbox"
            checked={confirmKappungsOverride}
            onChange={(e) => setConfirmKappungsOverride(e.target.checked)}
            className="mt-1 h-5 w-5 accent-urgent"
          />
          <span className="text-base">
            Ich habe die rechtliche Zulässigkeit geprüft
          </span>
        </label>
      </div>
    )}

    {/* Uncertain history checkbox (Decision E8) */}
    {historyAnswer === "unsure" && (
      <label className="flex items-start gap-3 cursor-pointer rounded-xl bg-warning/10 p-4 min-h-[48px]">
        <input
          type="checkbox"
          checked={confirmHistoryUncertain}
          onChange={(e) => setConfirmHistoryUncertain(e.target.checked)}
          className="mt-1 h-5 w-5 accent-warning"
        />
        <span className="text-base">
          Ich habe meine Unterlagen geprüft und bestätige,
          dass die Kappungsgrenze eingehalten wird
        </span>
      </label>
    )}

    {/* Modernisierung prerequisites checkbox (Decision E18) */}
    {isModernisierung && (
      <label className="flex items-start gap-3 cursor-pointer rounded-xl bg-muted p-4 min-h-[48px]">
        <input
          type="checkbox"
          checked={confirmModernisierung}
          onChange={(e) => setConfirmModernisierung(e.target.checked)}
          className="mt-1 h-5 w-5 accent-primary"
        />
        <span className="text-base">
          {/* W13: Text adapts based on modernisierungCompleted */}
          {modernisierungCompleted
            ? "Ich bestätige: Die Modernisierung ist abgeschlossen, wurde dem Mieter rechtzeitig angekündigt, und die eingetragenen Kosten enthalten keine reinen Erhaltungsmaßnahmen."
            : "Ich plane die Umlage im Voraus und werde sie erst nach Abschluss der Modernisierung versenden."}
        </span>
      </label>
    )}

    {error && <p className="text-urgent">{error}</p>}

    {/* Disclaimer (Decision E19) */}
    <p className="text-sm text-muted-foreground italic">
      Diese Berechnung dient als Orientierung. Für rechtsverbindliche
      Auskünfte wenden Sie sich an einen Fachanwalt für Mietrecht.
    </p>

    {/* Buttons */}
    <div className="flex gap-3">
      <button type="button" onClick={() => setStep(2)} className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted">
        ← Zurück
      </button>
      <Button
        onClick={handleSubmit}
        className={`flex-1 min-h-[48px] ${exceedsLimit && !isModernisierung ? "bg-urgent hover:bg-urgent/90" : ""}`}
        disabled={
          loading ||
          (exceedsLimit && !isModernisierung && !confirmKappungsOverride) ||
          (historyAnswer === "unsure" && !confirmHistoryUncertain) ||
          (isModernisierung && !confirmModernisierung)
        }
      >
        {loading ? (
          "Wird gespeichert..."
        ) : exceedsLimit && !isModernisierung ? (
          "Trotzdem fortfahren — auf eigenes Risiko"
        ) : (
          <>
            <Check className="mr-2 h-5 w-5" />
            Bestätigen
          </>
        )}
      </Button>
    </div>
  </div>
)}
```

- [ ] **Step 2: Update handleSubmit to save historical data and send override flag**

```typescript
async function handleSubmit() {
  dispatch({ type: "SET_LOADING", value: true });
  dispatch({ type: "SET_ERROR", value: "" });
  try {
    // Save historical increase if user entered one (Decision E1)
    if (historyAnswer === "within3years" && historicalDate && historicalOldRent && historicalNewRent) {
      const histFormData = new FormData();
      histFormData.set("unit_id", selectedUnit!.id);
      histFormData.set("tenant_id", selectedTenantId);
      histFormData.set("old_rent", historicalOldRent);
      histFormData.set("new_rent", historicalNewRent);
      histFormData.set("increase_date", historicalDate);
      await saveHistoricalIncrease(histFormData);
    }

    // Create the rent increase
    const formData = new FormData();
    formData.set("unit_id", selectedUnit!.id);
    formData.set("tenant_id", selectedTenantId);
    formData.set("old_rent", String(currentRent));
    formData.set("new_rent", newRent);
    formData.set("increase_date", increaseDate);
    formData.set("legal_basis", legalBasis);
    if (confirmKappungsOverride) {
      formData.set("confirm_override", "true");
    }
    if (isModernisierung && modernisierungCosts) {
      formData.set("modernisierung_costs", modernisierungCosts);
      formData.set("modernisierung_description", modernisierungDescription);
    }

    await createRentIncrease(formData);
    dispatch({ type: "RESET" });
  } catch (err) {
    dispatch({ type: "SET_ERROR", value: err instanceof Error ? err.message : "Fehler beim Speichern." });
  } finally {
    dispatch({ type: "SET_LOADING", value: false });
  }
}
```

- [ ] **Step 3: Update resetAndClose to clear all new state**

```typescript
// K6: Single dispatch replaces 17 setter calls
function resetAndClose() {
  dispatch({ type: "RESET" });
}
```

- [ ] **Step 4: Ensure computed values (increase, exceedsLimit, etc.) work with new constraints**

```typescript
const increase = Number(newRent) - currentRent;
const increasePercent = currentRent > 0 ? ((increase / currentRent) * 100).toFixed(1) : "0";
const exceedsLimit = constraints ? Number(newRent) > constraints.maxNewRent : false;
```

- [ ] **Step 5: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
git add src/components/mieterhohung/RentIncreaseWizard.tsx
git commit -m "feat: wizard Step 4 with checklist, soft block, and submit logic"
```

---

## Chunk 6: Server Actions & Page Wiring

### Task 9: Update Server Actions

**Files:**
- Modify: `src/app/mieterhohung/actions.ts`

- [ ] **Step 1: Add `saveHistoricalIncrease` server action**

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

  // K2: Comprehensive validation
  if (!unitId || !tenantId || !increaseDate) throw new Error("Fehlende Daten");
  if (isNaN(oldRent) || oldRent <= 0) throw new Error("Alte Miete muss positiv sein");
  if (isNaN(newRent) || newRent <= 0) throw new Error("Neue Miete muss positiv sein");
  if (newRent < oldRent) throw new Error("Neue Miete muss mindestens so hoch wie die alte sein");
  if (oldRent > 100000 || newRent > 100000) throw new Error("Unrealistischer Betrag");
  // K2: Date must be in the past
  if (increaseDate >= new Date().toISOString().split("T")[0]) {
    throw new Error("Historisches Datum muss in der Vergangenheit liegen");
  }

  // Verify ownership
  const { data: unitCheck } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id)")
    .eq("id", unitId)
    .eq("properties.owner_id", user.id)
    .single();
  if (!unitCheck) throw new Error("Keine Berechtigung");

  // W1: Verify tenant belongs to this unit
  const { data: tenantCheck } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .eq("unit_id", unitId)
    .single();
  if (!tenantCheck) throw new Error("Mieter gehört nicht zu dieser Einheit");

  // K8: Idempotency check — skip if duplicate exists
  const { data: existing } = await supabase
    .from("rent_increases")
    .select("id")
    .eq("unit_id", unitId)
    .eq("increase_date", increaseDate)
    .eq("status", "historical")
    .eq("owner_id", user.id)
    .limit(1);

  if (existing && existing.length > 0) {
    // Duplicate — skip silently (idempotent)
    return;
  }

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

- [ ] **Step 2: Add server-side Kappungsgrenze validation to `createRentIncrease`**

Add imports at top:
```typescript
import { calculateConstraints, VALID_LEGAL_BASES } from "@/lib/rent-increase-validation";
```

In `createRentIncrease()`, after the existing validation and unitCheck, add:

```typescript
// K3: Validate legal_basis against whitelist
if (legalBasis && !VALID_LEGAL_BASES.includes(legalBasis as any)) {
  throw new Error("Ungültige Rechtsgrundlage");
}

// W1: Verify tenant belongs to unit
const { data: tenantCheck } = await supabase
  .from("tenants")
  .select("id")
  .eq("id", tenantId)
  .eq("unit_id", unitId)
  .single();
if (!tenantCheck) throw new Error("Mieter gehört nicht zu dieser Einheit");
```

Then add the server-side Kappungsgrenze validation:

```typescript
const confirmOverride = formData.get("confirm_override") === "true";

// Server-side Kappungsgrenze validation (only for § 558)
if (legalBasis !== "modernisierung") {
  // Get increase history for this unit
  const { data: history } = await supabase
    .from("rent_increases")
    .select("old_rent, new_rent, increase_date, status, legal_basis, tenant_id")
    .eq("unit_id", unitId)
    .eq("owner_id", user.id);

  // Get tight_housing_market
  const { data: propData } = await supabase
    .from("units")
    .select("current_rent, properties!inner(tight_housing_market)")
    .eq("id", unitId)
    .single();

  if (propData && history) {
    const property = propData.properties as unknown as { tight_housing_market: boolean };
    const constraints = calculateConstraints({
      currentRent: propData.current_rent || 0,
      tightHousingMarket: property.tight_housing_market ?? false,
      increases: history,
      currentTenantId: tenantId,
      lastIncreaseDate: history.length > 0
        ? history.sort((a, b) => b.increase_date.localeCompare(a.increase_date))[0].increase_date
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

// Check for concurrent increases (Decision E14 — server-side double-check)
const { data: pendingCheck } = await supabase
  .from("rent_increases")
  .select("id")
  .eq("unit_id", unitId)
  .eq("owner_id", user.id)
  .in("status", ["planned", "sent"])
  .limit(1);

if (pendingCheck && pendingCheck.length > 0) {
  throw new Error("Für diese Einheit gibt es bereits eine geplante Erhöhung.");
}
```

- [ ] **Step 3: Add future-date hint to updateRentIncreaseStatus (Decision E15)**

In `updateRentIncreaseStatus`, when status is "accepted", keep the existing behavior (update current_rent immediately) but no code changes needed — the transparency hint is in the UI (RentIncreaseList).

- [ ] **Step 4: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add src/app/mieterhohung/actions.ts
git commit -m "feat: server-side Kappungsgrenze validation and historical increase action"
```

### Task 10: Update Page & List

**Files:**
- Modify: `src/app/mieterhohung/page.tsx`
- Modify: `src/components/mieterhohung/RentIncreaseList.tsx`

- [ ] **Step 1: Update the page to use bulk history loading and include FAQ**

```tsx
import { AppShell } from "@/components/layout/AppShell";
import {
  getRentIncreases,
  getUnitsWithTenants,
  getAllIncreaseHistories,
  buildUnitHistoryMap, // W8: data logic in data layer
} from "@/lib/data/rent-increases";
import { createClient } from "@/lib/supabase/server";
import { RentIncreaseWizard } from "@/components/mieterhohung/RentIncreaseWizard";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";
import { RentIncreaseFAQ } from "@/components/mieterhohung/RentIncreaseFAQ";

export default async function MieterhohungPage() {
  const [increases, units] = await Promise.all([
    getRentIncreases(),
    getUnitsWithTenants(),
  ]);

  // W11: Fetch user profile for PDF letter sender name
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const ownerName = user?.user_metadata?.full_name || "Eigentümer";

  // Bulk load all histories in ONE query (Decision E11)
  const unitIds = units.map((u) => u.id);
  const historyByUnit = await getAllIncreaseHistories(unitIds);

  // W8: Data transformation moved to data layer function
  // W3: contractStart per tenant is resolved in the wizard based on selectedTenantId
  const unitHistoryMap = buildUnitHistoryMap(units, historyByUnit);

  return (
    <AppShell title="Mieterhöhung">
      <div className="space-y-6">
        <RentIncreaseWizard units={units} unitHistoryMap={unitHistoryMap} />
        <RentIncreaseList increases={increases} ownerName={ownerName} />
        <RentIncreaseFAQ />
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 2: Filter historical entries and add future-date hint (Decision E15)**

In `src/components/mieterhohung/RentIncreaseList.tsx`:

```tsx
export function RentIncreaseList({ increases, ownerName = "Eigentümer" }: { increases: RentIncrease[]; ownerName?: string }) {
  // Filter out historical entries
  const visibleIncreases = increases.filter((ri) => ri.status !== "historical");

  if (visibleIncreases.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <TrendingUp className="mx-auto mb-2 h-8 w-8" />
        <p>Noch keine Mieterhöhungen geplant.</p>
      </div>
    );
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

In `RentIncreaseCard`, add a hint when accepted but date is in the future (Decision E15):

```tsx
{ri.status === "accepted" && new Date(ri.increase_date) > new Date() && (
  <p className="mt-2 text-base text-muted-foreground italic">
    Neue Miete gilt ab {new Date(ri.increase_date).toLocaleDateString("de-DE")}
  </p>
)}
```

- [ ] **Step 3: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/app/mieterhohung/page.tsx src/components/mieterhohung/RentIncreaseList.tsx
git commit -m "feat: wire up bulk history, FAQ, filter historical, future-date hint"
```

---

## Chunk 7: Letter & Notifications

### Task 11: Update PDF Letter Generator

**Files:**
- Modify: `src/lib/pdf/rent-increase-letter.ts`

- [ ] **Step 1: Update RentIncreaseLetterData type**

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
  modernisierungCosts?: number;
  modernisierungDescription?: string;
};
```

- [ ] **Step 2: Update legal basis labels with full legal references**

```typescript
const legalBasisLabels: Record<string, string> = {
  mietspiegel: "den qualifizierten Mietspiegel der Gemeinde gemäß § 558c BGB",
  gutachten: "ein Sachverständigengutachten gemäß § 558a Abs. 2 Nr. 1 BGB",
  vergleichswohnungen: "die Benennung von Vergleichswohnungen gemäß § 558a Abs. 2 Nr. 3 BGB",
  modernisierung: "durchgeführte Modernisierungsmaßnahmen gemäß § 559 BGB",
};
```

- [ ] **Step 3: Update Betreff for Modernisierung**

```typescript
const betreff = data.legalBasis === "modernisierung"
  ? "Mieterhöhung nach Modernisierung gemäß § 559 BGB"
  : "Mieterhöhungsverlangen gemäß § 558 BGB";
addText(betreff, 13, { bold: true });
```

- [ ] **Step 4: Add consent deadline to letter text**

Replace the existing § 558b paragraph:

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

- [ ] **Step 5: Add Härtefall hint for Modernisierung**

```typescript
if (data.legalBasis === "modernisierung") {
  y += 3;
  addText(
    "Hinweis: Sollte die Mieterhöhung für Sie eine besondere Härte darstellen, können Sie gemäß § 559 Abs. 4 BGB Einwendungen geltend machen.",
    10
  );
}
```

- [ ] **Step 6: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add src/lib/pdf/rent-increase-letter.ts
git commit -m "feat: enhance PDF letter with consent deadline, legal refs, Modernisierung"
```

### Task 11b: Update GenerateLetterButton Props (Fix I1)

**Files:**
- Modify: `src/components/mieterhohung/RentIncreaseList.tsx`

The `GenerateLetterButton` receives its data from `RentIncreaseList`. We need to pass the new fields.

- [ ] **Step 1: Update the data passed to GenerateLetterButton**

In `RentIncreaseCard`, update the `GenerateLetterButton` data prop to include new fields:

```tsx
<GenerateLetterButton
  data={{
    senderName: ownerName,
    tenantName: `${ri.tenants.first_name} ${ri.tenants.last_name}`,
    tenantAddress: ri.units.properties.name,
    propertyAddress: ri.units.properties.name,
    unitName: ri.units.name,
    oldRent: ri.old_rent,
    newRent: ri.new_rent,
    increaseDate: ri.increase_date,
    legalBasis: ri.legal_basis || "mietspiegel",
    // New fields: consent deadline calculated from increase_date
    // The letter generator handles missing consentDeadline gracefully
  }}
/>
```

Note: The `consentDeadline` is not stored in the DB — the letter generator already has a fallback text for when it's undefined. The `modernisierungCosts` and `modernisierungDescription` fields are optional in the type and the letter generator handles their absence. No changes needed to `GenerateLetterButton.tsx` itself since it just forwards the data object.

- [ ] **Step 2: Verify build**

Run: `npx next build`
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add src/components/mieterhohung/RentIncreaseList.tsx
git commit -m "feat: pass new letter data fields to GenerateLetterButton"
```

### Task 12: Update Notification Logic

**Files:**
- Modify: `src/lib/data/notifications.ts`

- [ ] **Step 1: Include `historical` status in increase queries**

In section 3 (around line 89-93), update the status filter:

```typescript
// Before:
.in("status", ["accepted", "sent", "planned"])

// After:
.in("status", ["accepted", "sent", "planned", "historical"])
```

- [ ] **Step 2: Differentiate notification text for units without history (Decision E1)**

After building the `increaseMap`, add a check for units with ANY increase history:

```typescript
const unitsWithAnyHistory = new Set(
  (recentIncreases ?? []).map((i) => i.unit_id)
);

// In the notification generation loop:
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

## Chunk 8: Integration & Verification

### Task 13: Final Integration & Manual Verification

- [ ] **Step 1: Run full build**

Run: `npx next build`
Expected: Build succeeds with no errors

- [ ] **Step 2: Start dev server and verify wizard flow**

Start the dev server and navigate to `/mieterhohung`. Verify:
1. Wizard opens
2. Step 1: unit selector, tenant selector, legal basis selector
3. For units without history: history query with 4 radio options
4. "Unsure" shows orange tip about Kontoauszüge
5. "Within 3 years" shows date + amount fields
6. Discrepancy warning appears when amounts don't match
7. Concurrent increase blocking works (if planned increase exists)
8. Staffel-/Indexmiete hint visible

- [ ] **Step 3: Verify Step 2a (Normal)**

Select Mietspiegel and proceed:
1. Kappungsgrenze info box shows cap %, rent 3 years ago, budget
2. Calculation details expandable
3. Recommended date shown with expandable explanation
4. Warning if date before recommended
5. ortsübliche Vergleichsmiete tip visible

- [ ] **Step 4: Verify Step 2b (Modernisierung)**

Go back, select Modernisierung:
1. "Abgeschlossen?" question appears
2. Cost input auto-calculates monthly umlage
3. Erhaltungskosten and Drittmittel hints visible
4. Härtefall hint visible
5. 3-month date recommendation shown

- [ ] **Step 5: Verify Step 3**

Proceed to Step 3:
1. Summary card complete
2. Checklist with green/yellow/red indicators
3. Soft block works: over limit → red button + checkbox
4. Unsure history → checkbox required
5. Modernisierung → prerequisites checkbox
6. Disclaimer text visible

- [ ] **Step 6: Verify FAQ accordion**

Scroll below the list:
1. FAQ is visible
2. Expands on click
3. Individual questions expand/collapse
4. Disclaimer at bottom

- [ ] **Step 7: Verify property edit toggle**

Navigate to property edit:
1. Tight housing market toggle visible
2. Description text about 15% vs 20%
3. Toggle persists after save

- [ ] **Step 8: Verify notifications**

Check dashboard notifications:
1. "Mieterhöhung möglich" for units with history
2. "Mieterhöhung prüfen" for units without

- [ ] **Step 9: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix: integration fixes for rent increase protection logic"
```
