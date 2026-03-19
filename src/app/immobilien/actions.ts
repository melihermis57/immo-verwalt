"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { PropertyType, UnitStatus } from "@/types/database";

export async function addProperty(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const name = (formData.get("name") as string)?.trim();
  const street = (formData.get("street") as string)?.trim();
  const zip_code = (formData.get("zip_code") as string)?.trim();
  const city = (formData.get("city") as string)?.trim();
  const type = formData.get("type") as PropertyType;

  if (!name) throw new Error("Name ist erforderlich");
  if (!street) throw new Error("Straße ist erforderlich");
  if (!zip_code) throw new Error("PLZ ist erforderlich");
  if (!city) throw new Error("Stadt ist erforderlich");
  if (!["apartment", "house", "multi_family", "commercial"].includes(type)) throw new Error("Ungültiger Immobilientyp");

  const tight_housing_market = formData.get("tight_housing_market") === "on";

  const { data, error } = await supabase.from("properties").insert({
    owner_id: user.id,
    name,
    street,
    zip_code,
    city,
    type,
    notes: (formData.get("notes") as string)?.trim() || null,
    tight_housing_market,
  }).select("id").single();

  if (error) throw error;
  revalidatePath("/immobilien");
  revalidatePath("/");
  return { id: data.id };
}

export async function addUnit(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const propertyId = formData.get("property_id") as string;

  // Verify property belongs to user
  const { data: property } = await supabase
    .from("properties")
    .select("id")
    .eq("id", propertyId)
    .eq("owner_id", user.id)
    .single();
  if (!property) throw new Error("Immobilie nicht gefunden oder keine Berechtigung");

  const unitName = (formData.get("name") as string)?.trim();
  if (!unitName) throw new Error("Name der Einheit ist erforderlich");

  const currentRent = formData.get("current_rent") ? Number(formData.get("current_rent")) : null;
  if (currentRent !== null && currentRent < 0) throw new Error("Miete darf nicht negativ sein");

  const areaSqm = formData.get("area_sqm") ? Number(formData.get("area_sqm")) : null;
  if (areaSqm !== null && areaSqm <= 0) throw new Error("Fläche muss positiv sein");

  const { data, error } = await supabase.from("units").insert({
    property_id: propertyId,
    name: unitName,
    floor: formData.get("floor") ? Number(formData.get("floor")) : null,
    area_sqm: areaSqm,
    rooms: formData.get("rooms") ? Number(formData.get("rooms")) : null,
    current_rent: currentRent,
    status: (formData.get("status") as UnitStatus) || "vacant",
  }).select("id").single();

  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
  return { id: data.id };
}

export async function addTenant(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const unitId = formData.get("unit_id") as string;

  // Verify unit belongs to user's property
  const { data: unit } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id)")
    .eq("id", unitId)
    .eq("properties.owner_id", user.id)
    .single();
  if (!unit) throw new Error("Einheit nicht gefunden oder keine Berechtigung");

  const firstName = (formData.get("first_name") as string)?.trim();
  const lastName = (formData.get("last_name") as string)?.trim();
  const moveInDate = (formData.get("move_in_date") as string)?.trim();
  const contractStart = (formData.get("contract_start") as string)?.trim();

  if (!firstName) throw new Error("Vorname ist erforderlich");
  if (!lastName) throw new Error("Nachname ist erforderlich");
  if (!moveInDate) throw new Error("Einzugsdatum ist erforderlich");
  if (!contractStart) throw new Error("Vertragsbeginn ist erforderlich");

  const { error: tenantError } = await supabase.from("tenants").insert({
    owner_id: user.id,
    unit_id: unitId,
    first_name: firstName,
    last_name: lastName,
    email: (formData.get("email") as string)?.trim() || null,
    phone: (formData.get("phone") as string)?.trim() || null,
    move_in_date: moveInDate,
    contract_start: contractStart,
    contract_end: (formData.get("contract_end") as string)?.trim() || null,
  });

  if (tenantError) throw tenantError;

  await supabase.from("units").update({ status: "occupied" }).eq("id", unitId);

  const propertyId = formData.get("property_id") as string;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function updateProperty(id: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const name = (formData.get("name") as string)?.trim();
  const street = (formData.get("street") as string)?.trim();
  const zip_code = (formData.get("zip_code") as string)?.trim();
  const city = (formData.get("city") as string)?.trim();
  const type = formData.get("type") as PropertyType;

  if (!name) throw new Error("Name ist erforderlich");
  if (!street) throw new Error("Straße ist erforderlich");
  if (!zip_code) throw new Error("PLZ ist erforderlich");
  if (!city) throw new Error("Stadt ist erforderlich");
  if (!["apartment", "house", "multi_family", "commercial"].includes(type)) throw new Error("Ungültiger Immobilientyp");

  const tight_housing_market = formData.get("tight_housing_market") === "on";

  const { error } = await supabase.from("properties").update({
    name,
    street,
    zip_code,
    city,
    type,
    notes: (formData.get("notes") as string)?.trim() || null,
    tight_housing_market,
  }).eq("id", id).eq("owner_id", user.id);
  if (error) throw error;
  revalidatePath(`/immobilien/${id}`);
  revalidatePath("/immobilien");
  revalidatePath("/");
}

export async function updateUnit(unitId: string, propertyId: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Verify property belongs to user
  const { data: property } = await supabase
    .from("properties")
    .select("id")
    .eq("id", propertyId)
    .eq("owner_id", user.id)
    .single();
  if (!property) throw new Error("Immobilie nicht gefunden oder keine Berechtigung");

  const unitName = (formData.get("name") as string)?.trim();
  if (!unitName) throw new Error("Name der Einheit ist erforderlich");

  const currentRent = formData.get("current_rent") ? Number(formData.get("current_rent")) : null;
  if (currentRent !== null && currentRent < 0) throw new Error("Miete darf nicht negativ sein");

  const areaSqm = formData.get("area_sqm") ? Number(formData.get("area_sqm")) : null;
  if (areaSqm !== null && areaSqm <= 0) throw new Error("Fläche muss positiv sein");

  const { error } = await supabase.from("units").update({
    name: unitName,
    floor: formData.get("floor") ? Number(formData.get("floor")) : null,
    area_sqm: areaSqm,
    rooms: formData.get("rooms") ? Number(formData.get("rooms")) : null,
    current_rent: currentRent,
    status: (formData.get("status") as UnitStatus) || "vacant",
  }).eq("id", unitId).eq("property_id", propertyId);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function updateTenant(tenantId: string, propertyId: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Verify tenant belongs to user
  const { data: tenant } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .eq("owner_id", user.id)
    .single();
  if (!tenant) throw new Error("Mieter nicht gefunden oder keine Berechtigung");

  const firstName = (formData.get("first_name") as string)?.trim();
  const lastName = (formData.get("last_name") as string)?.trim();
  const moveInDate = (formData.get("move_in_date") as string)?.trim();
  const contractStart = (formData.get("contract_start") as string)?.trim();

  if (!firstName) throw new Error("Vorname ist erforderlich");
  if (!lastName) throw new Error("Nachname ist erforderlich");
  if (!moveInDate) throw new Error("Einzugsdatum ist erforderlich");
  if (!contractStart) throw new Error("Vertragsbeginn ist erforderlich");

  const { error } = await supabase.from("tenants").update({
    first_name: firstName,
    last_name: lastName,
    email: (formData.get("email") as string)?.trim() || null,
    phone: (formData.get("phone") as string)?.trim() || null,
    move_in_date: moveInDate,
    contract_start: contractStart,
    contract_end: (formData.get("contract_end") as string)?.trim() || null,
  }).eq("id", tenantId).eq("owner_id", user.id);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function deleteProperty(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("properties").delete().eq("id", id).eq("owner_id", user.id);
  if (error) throw error;
  revalidatePath("/immobilien");
  revalidatePath("/");
}

export async function deleteUnit(unitId: string, propertyId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Verify property belongs to user
  const { data: property } = await supabase
    .from("properties")
    .select("id")
    .eq("id", propertyId)
    .eq("owner_id", user.id)
    .single();
  if (!property) throw new Error("Immobilie nicht gefunden oder keine Berechtigung");

  const { error } = await supabase.from("units").delete().eq("id", unitId).eq("property_id", propertyId);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function deleteTenant(tenantId: string, propertyId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("tenants").delete().eq("id", tenantId).eq("owner_id", user.id);
  if (error) throw error;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}
