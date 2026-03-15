"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { EventType } from "@/types/database";

export async function addEventAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const title = (formData.get("title") as string)?.trim();
  const eventDate = (formData.get("event_date") as string)?.trim();
  const eventType = formData.get("event_type") as EventType;

  if (!title) throw new Error("Titel ist erforderlich");
  if (!eventDate) throw new Error("Datum ist erforderlich");
  const validTypes = ["maintenance", "contract_expiry", "rent_increase", "inspection", "custom"];
  if (!validTypes.includes(eventType)) throw new Error("Ungültiger Termintyp");

  const { error } = await supabase.from("events").insert({
    owner_id: user.id,
    title,
    description: (formData.get("description") as string)?.trim() || null,
    event_date: eventDate,
    event_type: eventType,
    property_id: (formData.get("property_id") as string) || null,
    reminder_days: Number(formData.get("reminder_days") ?? 7),
  });

  if (error) throw error;
  revalidatePath("/kalender");
  revalidatePath("/");
}

export async function deleteEventAction(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("events").delete().eq("id", id).eq("owner_id", user.id);
  if (error) throw error;
  revalidatePath("/kalender");
  revalidatePath("/");
}
