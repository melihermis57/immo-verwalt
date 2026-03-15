import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type PropertyRow = Database["public"]["Tables"]["properties"]["Row"];
type UnitRow = Database["public"]["Tables"]["units"]["Row"];
type TenantRow = Database["public"]["Tables"]["tenants"]["Row"];

export type PropertyWithUnits = PropertyRow & {
  units: (UnitRow & { tenants?: TenantRow[] })[];
};

export async function getProperties(): Promise<PropertyWithUnits[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("properties")
    .select("*, units(*, tenants(*))")
    .eq("owner_id", user.id)
    .order("name");

  if (error) throw error;
  return (data ?? []) as unknown as PropertyWithUnits[];
}

export async function getProperty(id: string): Promise<PropertyWithUnits | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("properties")
    .select("*, units(*, tenants(*))")
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();

  if (error) return null;
  return data as unknown as PropertyWithUnits;
}

export async function createProperty(formData: {
  name: string;
  street: string;
  zip_code: string;
  city: string;
  type: string;
  notes?: string;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("properties")
    .insert({ ...formData, owner_id: user.id } as Database["public"]["Tables"]["properties"]["Insert"])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProperty(id: string, formData: Partial<{
  name: string;
  street: string;
  zip_code: string;
  city: string;
  type: string;
  notes: string;
}>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("properties")
    .update(formData as Database["public"]["Tables"]["properties"]["Update"])
    .eq("id", id)
    .eq("owner_id", user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProperty(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("properties")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) throw error;
}
