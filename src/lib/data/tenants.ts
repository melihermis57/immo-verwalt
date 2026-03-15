import { createClient } from "@/lib/supabase/server";

export async function getTenants() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("tenants")
    .select("*, unit:units(*, property:properties(name, street))")
    .eq("owner_id", user.id)
    .order("last_name");

  if (error) throw error;
  return data ?? [];
}

export async function getTenant(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("tenants")
    .select("*, unit:units(*, property:properties(*))")
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();

  if (error) throw error;
  return data;
}

export async function createTenant(formData: {
  unit_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  move_in_date: string;
  contract_start: string;
  contract_end?: string;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("tenants")
    .insert({ ...formData, owner_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateTenant(id: string, formData: Partial<{
  unit_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  move_in_date: string;
  move_out_date: string;
  contract_start: string;
  contract_end: string;
}>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("tenants")
    .update(formData)
    .eq("id", id)
    .eq("owner_id", user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
}
