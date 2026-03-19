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
