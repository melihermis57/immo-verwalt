"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createRentIncrease(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const unitId = formData.get("unit_id") as string;
  const tenantId = formData.get("tenant_id") as string;
  const oldRent = Number(formData.get("old_rent"));
  const newRent = Number(formData.get("new_rent"));
  const increaseDate = formData.get("increase_date") as string;
  const legalBasis = (formData.get("legal_basis") as string) || null;

  if (!unitId) throw new Error("Einheit ist erforderlich");
  if (!tenantId) throw new Error("Mieter ist erforderlich");
  if (isNaN(oldRent) || oldRent <= 0) throw new Error("Aktuelle Miete muss positiv sein");
  if (isNaN(newRent) || newRent <= 0) throw new Error("Neue Miete muss positiv sein");
  if (newRent <= oldRent) throw new Error("Neue Miete muss höher als die aktuelle Miete sein");
  if (!increaseDate) throw new Error("Datum ist erforderlich");

  // Verify unit belongs to user's property
  const { data: unitCheck } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id)")
    .eq("id", unitId)
    .eq("properties.owner_id", user.id)
    .single();
  if (!unitCheck) throw new Error("Einheit nicht gefunden oder keine Berechtigung");

  const { error } = await supabase.from("rent_increases").insert({
    owner_id: user.id,
    unit_id: unitId,
    tenant_id: tenantId,
    old_rent: oldRent,
    new_rent: newRent,
    increase_date: increaseDate,
    legal_basis: legalBasis,
    status: "planned" as const,
  });

  if (error) throw error;
  revalidatePath("/mieterhohung");
  revalidatePath("/");
}

export async function updateRentIncreaseStatus(id: string, status: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const validStatuses = ["planned", "sent", "accepted", "rejected"];
  if (!validStatuses.includes(status)) throw new Error("Ungültiger Status");

  const { error } = await supabase
    .from("rent_increases")
    .update({ status: status as "planned" | "sent" | "accepted" | "rejected" })
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) throw error;

  // If accepted, update the unit's current rent (with ownership verification)
  if (status === "accepted") {
    const { data: ri } = await supabase
      .from("rent_increases")
      .select("unit_id, new_rent, units!inner(property_id, properties!inner(owner_id))")
      .eq("id", id)
      .eq("owner_id", user.id)
      .eq("units.properties.owner_id", user.id)
      .single();

    if (ri) {
      await supabase
        .from("units")
        .update({ current_rent: ri.new_rent })
        .eq("id", ri.unit_id);
    }
  }

  revalidatePath("/mieterhohung");
  revalidatePath("/");
}

export async function deleteRentIncrease(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("rent_increases").delete().eq("id", id).eq("owner_id", user.id);
  if (error) throw error;
  revalidatePath("/mieterhohung");
}
