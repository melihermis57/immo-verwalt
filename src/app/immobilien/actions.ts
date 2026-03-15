"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { PropertyType, UnitStatus } from "@/types/database";

export async function addProperty(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase.from("properties").insert({
    owner_id: user.id,
    name: formData.get("name") as string,
    street: formData.get("street") as string,
    zip_code: formData.get("zip_code") as string,
    city: formData.get("city") as string,
    type: formData.get("type") as PropertyType,
    notes: (formData.get("notes") as string) || null,
  }).select("id").single();

  if (error) throw error;
  revalidatePath("/immobilien");
  revalidatePath("/");
  return { id: data.id };
}

export async function addUnit(formData: FormData) {
  const supabase = await createClient();

  const { data, error } = await supabase.from("units").insert({
    property_id: formData.get("property_id") as string,
    name: formData.get("name") as string,
    floor: formData.get("floor") ? Number(formData.get("floor")) : null,
    area_sqm: formData.get("area_sqm") ? Number(formData.get("area_sqm")) : null,
    rooms: formData.get("rooms") ? Number(formData.get("rooms")) : null,
    current_rent: formData.get("current_rent") ? Number(formData.get("current_rent")) : null,
    status: (formData.get("status") as UnitStatus) || "vacant",
  }).select("id").single();

  if (error) throw error;
  revalidatePath(`/immobilien/${formData.get("property_id")}`);
  revalidatePath("/");
  return { id: data.id };
}

export async function addTenant(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const unitId = formData.get("unit_id") as string;

  const { error: tenantError } = await supabase.from("tenants").insert({
    owner_id: user.id,
    unit_id: unitId,
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    email: (formData.get("email") as string) || null,
    phone: (formData.get("phone") as string) || null,
    move_in_date: formData.get("move_in_date") as string,
    contract_start: formData.get("contract_start") as string,
    contract_end: (formData.get("contract_end") as string) || null,
  });

  if (tenantError) throw tenantError;

  await supabase.from("units").update({ status: "occupied" }).eq("id", unitId);

  const propertyId = formData.get("property_id") as string;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function updateProperty(id: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("properties").update({
    name: formData.get("name") as string,
    street: formData.get("street") as string,
    zip_code: formData.get("zip_code") as string,
    city: formData.get("city") as string,
    type: formData.get("type") as PropertyType,
    notes: (formData.get("notes") as string) || null,
  }).eq("id", id);
  if (error) throw error;
  revalidatePath(`/immobilien/${id}`);
  revalidatePath("/immobilien");
  revalidatePath("/");
}

export async function updateUnit(unitId: string, propertyId: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("units").update({
    name: formData.get("name") as string,
    floor: formData.get("floor") ? Number(formData.get("floor")) : null,
    area_sqm: formData.get("area_sqm") ? Number(formData.get("area_sqm")) : null,
    rooms: formData.get("rooms") ? Number(formData.get("rooms")) : null,
    current_rent: formData.get("current_rent") ? Number(formData.get("current_rent")) : null,
    status: (formData.get("status") as UnitStatus) || "vacant",
  }).eq("id", unitId);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function updateTenant(tenantId: string, propertyId: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("tenants").update({
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    email: (formData.get("email") as string) || null,
    phone: (formData.get("phone") as string) || null,
    move_in_date: formData.get("move_in_date") as string,
    contract_start: formData.get("contract_start") as string,
    contract_end: (formData.get("contract_end") as string) || null,
  }).eq("id", tenantId);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function deleteProperty(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("properties").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/immobilien");
  revalidatePath("/");
}

export async function deleteUnit(unitId: string, propertyId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("units").delete().eq("id", unitId);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function deleteTenant(tenantId: string, propertyId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("tenants").delete().eq("id", tenantId);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}
