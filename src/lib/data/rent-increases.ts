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
  properties: { name: string };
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
    .select("id, name, current_rent, property_id, properties!inner(name, owner_id), tenants(id, first_name, last_name, contract_start)")
    .eq("status", "occupied")
    .eq("properties.owner_id", user.id);

  if (error) throw error;
  return (data ?? []) as unknown as UnitForRentIncrease[];
}
