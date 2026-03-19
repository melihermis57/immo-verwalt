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
  threeYearsAgo.setUTCFullYear(threeYearsAgo.getUTCFullYear() - KAPPUNGSGRENZE_WINDOW_YEARS);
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

  // Parse YYYY-MM-DD manually to avoid timezone issues
  const [y, m, d] = baseDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCMonth(date.getUTCMonth() + WAITING_PERIOD_MONTHS);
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
  receiptDate.setUTCDate(receiptDate.getUTCDate() + postalBufferDays);

  // Start of 3rd month after receipt month = first day after Überlegungsfrist
  const effectiveDate = new Date(
    Date.UTC(receiptDate.getUTCFullYear(), receiptDate.getUTCMonth() + 3, 1)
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
  date.setUTCDate(date.getUTCDate() + postalBufferDays);
  date.setUTCMonth(date.getUTCMonth() + 3);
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
