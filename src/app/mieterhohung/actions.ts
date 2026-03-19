"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  calculateConstraints,
  VALID_LEGAL_BASES,
} from "@/lib/rent-increase-validation";

export async function createRentIncrease(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const unitId = formData.get("unit_id") as string;
  const tenantId = formData.get("tenant_id") as string;
  const oldRent = Number(formData.get("old_rent"));
  const newRent = Number(formData.get("new_rent"));
  const increaseDate = formData.get("increase_date") as string;
  const legalBasis = (formData.get("legal_basis") as string) || null;
  const confirmOverride = formData.get("confirm_override") === "true";

  if (!unitId) throw new Error("Einheit ist erforderlich");
  if (!tenantId) throw new Error("Mieter ist erforderlich");
  if (isNaN(oldRent) || oldRent <= 0)
    throw new Error("Aktuelle Miete muss positiv sein");
  if (isNaN(newRent) || newRent <= 0)
    throw new Error("Neue Miete muss positiv sein");
  if (newRent <= oldRent)
    throw new Error("Neue Miete muss höher als die aktuelle Miete sein");
  if (!increaseDate) throw new Error("Datum ist erforderlich");
  if (oldRent > 100000 || newRent > 100000)
    throw new Error("Unrealistischer Betrag");

  // K3: Validate legal_basis against whitelist
  if (
    legalBasis &&
    !VALID_LEGAL_BASES.includes(legalBasis as (typeof VALID_LEGAL_BASES)[number])
  ) {
    throw new Error("Ungültige Rechtsgrundlage");
  }

  // Verify unit belongs to user's property
  const { data: unitCheck } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id)")
    .eq("id", unitId)
    .eq("properties.owner_id", user.id)
    .single();
  if (!unitCheck)
    throw new Error("Einheit nicht gefunden oder keine Berechtigung");

  // W1: Verify tenant belongs to this unit
  const { data: tenantCheck } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .eq("unit_id", unitId)
    .single();
  if (!tenantCheck)
    throw new Error("Mieter gehört nicht zu dieser Einheit");

  // Server-side Kappungsgrenze validation (only for § 558)
  if (legalBasis !== "modernisierung") {
    const { data: history } = await supabase
      .from("rent_increases")
      .select(
        "old_rent, new_rent, increase_date, status, legal_basis, tenant_id"
      )
      .eq("unit_id", unitId)
      .eq("owner_id", user.id);

    const { data: propData } = await supabase
      .from("units")
      .select("current_rent, properties!inner(tight_housing_market)")
      .eq("id", unitId)
      .single();

    if (propData && history) {
      const property = propData.properties as unknown as {
        tight_housing_market: boolean;
      };
      const constraints = calculateConstraints({
        currentRent: propData.current_rent || 0,
        tightHousingMarket: property.tight_housing_market ?? false,
        increases: history,
        currentTenantId: tenantId,
        lastIncreaseDate:
          history.length > 0
            ? history.sort((a, b) =>
                b.increase_date.localeCompare(a.increase_date)
              )[0].increase_date
            : null,
        contractStart: null,
      });

      if (newRent > constraints.maxNewRent && !confirmOverride) {
        throw new Error(
          `Kappungsgrenze überschritten. Maximum: ${constraints.maxNewRent.toFixed(2)}€. ` +
            `Bestätigen Sie die Überschreitung explizit.`
        );
      }
    }
  }

  // K1: Concurrent check is handled by DB unique index (idx_rent_increases_one_pending)
  // The INSERT will fail with a unique constraint violation if a pending increase exists.
  // We catch that error and provide a user-friendly message.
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

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "Für diese Einheit gibt es bereits eine geplante Erhöhung. Bitte schließen Sie diese erst ab oder löschen Sie sie."
      );
    }
    throw error;
  }

  revalidatePath("/mieterhohung");
  revalidatePath("/");
}

export async function saveHistoricalIncrease(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const unitId = formData.get("unit_id") as string;
  const tenantId = formData.get("tenant_id") as string;
  const oldRent = Number(formData.get("old_rent"));
  const newRent = Number(formData.get("new_rent"));
  const increaseDate = formData.get("increase_date") as string;

  // K2: Comprehensive validation
  if (!unitId || !tenantId || !increaseDate)
    throw new Error("Fehlende Daten");
  if (isNaN(oldRent) || oldRent <= 0)
    throw new Error("Alte Miete muss positiv sein");
  if (isNaN(newRent) || newRent <= 0)
    throw new Error("Neue Miete muss positiv sein");
  if (newRent < oldRent)
    throw new Error("Neue Miete muss mindestens so hoch wie die alte sein");
  if (oldRent > 100000 || newRent > 100000)
    throw new Error("Unrealistischer Betrag");
  // K2: Date must be in the past
  if (increaseDate >= new Date().toISOString().split("T")[0]) {
    throw new Error("Historisches Datum muss in der Vergangenheit liegen");
  }

  // Verify ownership
  const { data: unitCheck } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id)")
    .eq("id", unitId)
    .eq("properties.owner_id", user.id)
    .single();
  if (!unitCheck) throw new Error("Keine Berechtigung");

  // W1: Verify tenant belongs to this unit
  const { data: tenantCheck } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .eq("unit_id", unitId)
    .single();
  if (!tenantCheck)
    throw new Error("Mieter gehört nicht zu dieser Einheit");

  // K8: Idempotency check — skip if duplicate exists
  const { data: existing } = await supabase
    .from("rent_increases")
    .select("id")
    .eq("unit_id", unitId)
    .eq("increase_date", increaseDate)
    .eq("status", "historical")
    .eq("owner_id", user.id)
    .limit(1);

  if (existing && existing.length > 0) {
    return; // Duplicate — skip silently (idempotent)
  }

  const { error } = await supabase.from("rent_increases").insert({
    owner_id: user.id,
    unit_id: unitId,
    tenant_id: tenantId,
    old_rent: oldRent,
    new_rent: newRent,
    increase_date: increaseDate,
    legal_basis: null,
    status: "historical" as const,
  });

  if (error) throw error;
  revalidatePath("/mieterhohung");
}

export async function updateRentIncreaseStatus(id: string, status: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const validStatuses = ["planned", "sent", "accepted", "rejected"];
  if (!validStatuses.includes(status)) throw new Error("Ungültiger Status");

  // Guard: historical records cannot change status
  const { data: currentRecord } = await supabase
    .from("rent_increases")
    .select("status")
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();
  if (currentRecord?.status === "historical") {
    throw new Error("Historische Einträge können nicht geändert werden");
  }

  const { error } = await supabase
    .from("rent_increases")
    .update({
      status: status as "planned" | "sent" | "accepted" | "rejected",
    })
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) throw error;

  // If accepted, update the unit's current rent (with ownership verification)
  if (status === "accepted") {
    const { data: ri } = await supabase
      .from("rent_increases")
      .select(
        "unit_id, new_rent, units!inner(property_id, properties!inner(owner_id))"
      )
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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("rent_increases")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error) throw error;
  revalidatePath("/mieterhohung");
}
