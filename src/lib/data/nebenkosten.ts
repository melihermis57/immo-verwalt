import { createClient } from "@/lib/supabase/server";

export type TenantShare = {
  tenant: { id: string; firstName: string; lastName: string };
  unit: { id: string; name: string; areaSqm: number };
  moveIn: string;
  moveOut: string | null;
  occupancyDays: number;
  totalDays: number;
  areaShare: number;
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

    const moveIn = new Date(tenant.move_in_date);
    const moveOut = tenant.move_out_date ? new Date(tenant.move_out_date) : null;

    const occStart = moveIn < yearStart ? yearStart : moveIn;
    const occEnd = moveOut && moveOut < yearEnd ? moveOut : yearEnd;
    const occupancyDays = Math.max(0, Math.round((occEnd.getTime() - occStart.getTime()) / (1000 * 60 * 60 * 24)));

    if (occupancyDays === 0) continue;

    const areaShare = (unit.area_sqm ?? 0) / totalPropertyArea;
    const timeWeight = occupancyDays / totalDays;
    const shareWeight = areaShare * timeWeight;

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
      areaShare: Math.round(areaShare * 10000) / 100,
      allocatedCosts: Math.round(allocatedCosts * 100) / 100,
      perCategory,
    });
  }

  // Fix rounding remainder: assign difference to largest share
  if (tenantShares.length > 0) {
    const allocatedSum = Math.round(tenantShares.reduce((s, t) => s + t.allocatedCosts, 0) * 100) / 100;
    const remainder = Math.round((totalRecoverableCosts - allocatedSum) * 100) / 100;
    if (remainder !== 0) {
      const largest = tenantShares.reduce((max, t) => t.allocatedCosts > max.allocatedCosts ? t : max);
      largest.allocatedCosts = Math.round((largest.allocatedCosts + remainder) * 100) / 100;
    }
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
