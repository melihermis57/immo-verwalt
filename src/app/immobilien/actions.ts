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

export async function createFromLease(formData: FormData): Promise<{ propertyId?: string; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const errors: string[] = [];
  let propertyId: string | undefined;
  let unitId: string | undefined;
  let tenantId: string | undefined;

  // --- Idempotency check via extraction_hash ---
  const extractionHash = (formData.get("extraction_hash") as string)?.trim();
  if (extractionHash) {
    const { data: existingDoc } = await supabase
      .from("documents")
      .select("id")
      .eq("owner_id", user.id)
      .contains("extraction_metadata", { file_hash: extractionHash })
      .maybeSingle();
    if (existingDoc) {
      return { error: "DUPLICATE_EXTRACTION" };
    }
  }

  // --- Read form fields ---
  const propertyMode = formData.get("property_mode") as string;
  const unitMode = formData.get("unit_mode") as string;
  const tenantMode = formData.get("tenant_mode") as string;

  const propertyName = (formData.get("property_name") as string)?.trim();
  const street = (formData.get("street") as string)?.trim();
  const zipCode = (formData.get("zip_code") as string)?.trim();
  const city = (formData.get("city") as string)?.trim();
  const type = (formData.get("type") as PropertyType) || "apartment";
  const tightHousingMarket = formData.get("tight_housing_market") === "on" || formData.get("tight_housing_market") === "true";
  const notes = (formData.get("notes") as string)?.trim() || null;

  const unitName = (formData.get("unit_name") as string)?.trim();
  const areaSqm = formData.get("area_sqm") ? Number(formData.get("area_sqm")) : null;
  const rooms = formData.get("rooms") ? Number(formData.get("rooms")) : null;
  const floor = formData.get("floor") ? Number(formData.get("floor")) : null;
  const currentRent = formData.get("current_rent") ? Number(formData.get("current_rent")) : null;
  const utilitiesAdvance = formData.get("utilities_advance") ? Number(formData.get("utilities_advance")) : null;
  const deposit = formData.get("deposit") ? Number(formData.get("deposit")) : null;

  const firstName = (formData.get("first_name") as string)?.trim();
  const lastName = (formData.get("last_name") as string)?.trim();
  const contractStart = (formData.get("contract_start") as string)?.trim();
  const contractEnd = (formData.get("contract_end") as string)?.trim() || null;
  const email = (formData.get("email") as string)?.trim() || null;
  const phone = (formData.get("phone") as string)?.trim() || null;

  const filePath = (formData.get("file_path") as string)?.trim();
  const fileName = (formData.get("file_name") as string)?.trim();

  // --- 1. Property ---
  try {
    if (propertyMode === "existing") {
      propertyId = (formData.get("property_id") as string)?.trim();
      if (!propertyId) throw new Error("Keine Immobilie ausgewählt");
      // Verify ownership
      const { data: prop } = await supabase
        .from("properties")
        .select("id")
        .eq("id", propertyId)
        .eq("owner_id", user.id)
        .single();
      if (!prop) throw new Error("Immobilie nicht gefunden oder keine Berechtigung");
    } else {
      // Duplicate address check (PLZ + city)
      if (zipCode && city) {
        const { data: dupes } = await supabase
          .from("properties")
          .select("id, name")
          .eq("owner_id", user.id)
          .eq("zip_code", zipCode)
          .eq("city", city);
        if (dupes && dupes.length > 0) {
          return { propertyId: dupes[0].id, error: `DUPLICATE:${dupes[0].id}:${dupes[0].name}` };
        }
      }

      if (!propertyName) throw new Error("Immobilienname ist erforderlich");
      if (!street) throw new Error("Straße ist erforderlich");
      if (!zipCode) throw new Error("PLZ ist erforderlich");
      if (!city) throw new Error("Stadt ist erforderlich");

      const { data: newProp, error: propError } = await supabase
        .from("properties")
        .insert({
          owner_id: user.id,
          name: propertyName,
          street,
          zip_code: zipCode,
          city,
          type,
          notes,
          tight_housing_market: tightHousingMarket,
        })
        .select("id")
        .single();
      if (propError) throw propError;
      propertyId = newProp.id;
    }
  } catch (err) {
    errors.push(`Immobilie: ${err instanceof Error ? err.message : String(err)}`);
  }

  // --- 2. Unit ---
  if (propertyId) {
    try {
      if (unitMode === "existing") {
        unitId = (formData.get("unit_id") as string)?.trim();
        if (!unitId) throw new Error("Keine Einheit ausgewählt");
        // Verify unit belongs to user's property
        const { data: existingUnit } = await supabase
          .from("units")
          .select("id, properties!inner(owner_id)")
          .eq("id", unitId)
          .eq("properties.owner_id", user.id)
          .single();
        if (!existingUnit) throw new Error("Einheit nicht gefunden oder keine Berechtigung");
      } else {
        if (!unitName) throw new Error("Name der Einheit ist erforderlich");

        const { data: newUnit, error: unitError } = await supabase
          .from("units")
          .insert({
            property_id: propertyId,
            name: unitName,
            area_sqm: areaSqm,
            rooms,
            floor,
            current_rent: currentRent,
            utilities_advance: utilitiesAdvance,
            deposit,
            status: "occupied" as UnitStatus,
          })
          .select("id")
          .single();
        if (unitError) throw unitError;
        unitId = newUnit.id;
      }
    } catch (err) {
      errors.push(`Einheit: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // --- 3. Tenant ---
  if (unitId) {
    try {
      if (tenantMode === "existing") {
        tenantId = (formData.get("tenant_id") as string)?.trim();
        if (!tenantId) throw new Error("Kein Mieter ausgewählt");
        // Verify tenant belongs to user
        const { data: existingTenant } = await supabase
          .from("tenants")
          .select("id")
          .eq("id", tenantId)
          .eq("owner_id", user.id)
          .single();
        if (!existingTenant) throw new Error("Mieter nicht gefunden oder keine Berechtigung");
      } else {
        if (!firstName) throw new Error("Vorname ist erforderlich");
        if (!lastName) throw new Error("Nachname ist erforderlich");
        if (!contractStart) throw new Error("Vertragsbeginn ist erforderlich");

        const { data: newTenant, error: tenantError } = await supabase
          .from("tenants")
          .insert({
            owner_id: user.id,
            unit_id: unitId,
            first_name: firstName,
            last_name: lastName,
            email,
            phone,
            move_in_date: contractStart,
            contract_start: contractStart,
            contract_end: contractEnd,
          })
          .select("id")
          .single();
        if (tenantError) throw tenantError;
        tenantId = newTenant.id;
      }
    } catch (err) {
      errors.push(`Mieter: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // --- 4. Document record ---
  if (propertyId && filePath && fileName) {
    try {
      const { error: docError } = await supabase.from("documents").insert({
        owner_id: user.id,
        property_id: propertyId,
        unit_id: unitId || null,
        tenant_id: tenantId || null,
        category: "contract" as const,
        title: fileName,
        file_path: filePath,
        file_size: 0,
        mime_type: "application/pdf",
        source: "lease_extraction",
        extraction_metadata: { file_hash: extractionHash || null },
      });
      if (docError) throw docError;
    } catch (err) {
      errors.push(`Dokument: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // --- 5. Auto calendar event for contract expiry ---
  if (propertyId && contractEnd && tenantId) {
    try {
      const tenantLabel = [firstName, lastName].filter(Boolean).join(" ");
      const { error: eventError } = await supabase.from("events").insert({
        owner_id: user.id,
        property_id: propertyId,
        unit_id: unitId || null,
        tenant_id: tenantId,
        title: `Vertragsende: ${tenantLabel}`,
        description: `Mietvertrag endet am ${contractEnd}`,
        event_date: contractEnd,
        event_type: "contract_expiry" as const,
        reminder_days: 90,
      });
      if (eventError) throw eventError;
    } catch (err) {
      errors.push(`Kalendereintrag: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  revalidatePath("/immobilien");
  revalidatePath("/");
  if (propertyId) {
    revalidatePath(`/immobilien/${propertyId}`);
  }

  return {
    propertyId,
    error: errors.length > 0 ? errors.join("; ") : undefined,
  };
}
