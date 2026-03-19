import { createClient } from "@/lib/supabase/server";

export type RentIncreaseWithDetails = {
  id: string;
  owner_id: string;
  unit_id: string;
  tenant_id: string;
  old_rent: number;
  new_rent: number;
  increase_date: string;
  legal_basis: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  units: {
    id: string;
    name: string;
    current_rent: number | null;
    property_id: string;
    properties: {
      id: string;
      name: string;
    };
  };
  tenants: {
    id: string;
    first_name: string;
    last_name: string;
  };
};

export async function getRentIncreases(): Promise<RentIncreaseWithDetails[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("rent_increases")
    .select("*, units(id, name, current_rent, property_id, properties(id, name)), tenants(id, first_name, last_name)")
    .eq("owner_id", user.id)
    .order("increase_date", { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as RentIncreaseWithDetails[];
}

export type UnitForRentIncrease = {
  id: string;
  name: string;
  current_rent: number | null;
  property_id: string;
  properties: { name: string; tight_housing_market?: boolean };
  area_sqm: number | null;
  tenants: Array<{
    id: string;
    first_name: string;
    last_name: string;
    contract_start: string;
  }>;
};

export async function getUnitsWithTenants(): Promise<UnitForRentIncrease[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("units")
    .select("id, name, current_rent, area_sqm, property_id, properties!inner(name, owner_id, tight_housing_market), tenants(id, first_name, last_name, contract_start)")
    .eq("status", "occupied")
    .eq("properties.owner_id", user.id);

  if (error) throw error;
  return (data ?? []) as unknown as UnitForRentIncrease[];
}

export type IncreaseHistoryRow = {
  unit_id: string;
  tenant_id: string;
  old_rent: number;
  new_rent: number;
  increase_date: string;
  status: string;
  legal_basis: string | null;
};

/**
 * Load increase history for ALL unit IDs in one query.
 * Decision E11: One bulk query instead of N individual queries.
 * Max ~200 units × ~3 increases = ~600 rows — no performance concern.
 */
export async function getAllIncreaseHistories(
  unitIds: string[]
): Promise<Record<string, IncreaseHistoryRow[]>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return {};
  if (unitIds.length === 0) return {};

  const { data, error } = await supabase
    .from("rent_increases")
    .select(
      "unit_id, tenant_id, old_rent, new_rent, increase_date, status, legal_basis"
    )
    .eq("owner_id", user.id)
    .in("unit_id", unitIds)
    .order("increase_date", { ascending: true });

  if (error) throw error;

  const map: Record<string, IncreaseHistoryRow[]> = {};
  for (const row of data ?? []) {
    if (!map[row.unit_id]) map[row.unit_id] = [];
    map[row.unit_id].push(row);
  }
  return map;
}

export type UnitHistoryEntry = {
  hasHistory: boolean;
  increases: IncreaseHistoryRow[];
  lastIncreaseDate: string | null;
  tightHousingMarket: boolean;
};

/**
 * W8: Build history map for each unit. Data transformation logic
 * extracted from page.tsx to data layer.
 * W3: contractStart is NOT stored here — resolved per selected tenant in wizard.
 */
export function buildUnitHistoryMap(
  units: UnitForRentIncrease[],
  historyByUnit: Record<string, IncreaseHistoryRow[]>
): Record<string, UnitHistoryEntry> {
  const map: Record<string, UnitHistoryEntry> = {};
  for (const unit of units) {
    const history = historyByUnit[unit.id] ?? [];
    const sortedByDate = [...history].sort((a, b) =>
      b.increase_date.localeCompare(a.increase_date)
    );
    map[unit.id] = {
      hasHistory: history.length > 0,
      increases: history,
      lastIncreaseDate: sortedByDate[0]?.increase_date ?? null,
      tightHousingMarket: unit.properties.tight_housing_market ?? false,
    };
  }
  return map;
}
