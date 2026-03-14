"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { EventType } from "@/types/database";

export async function addEventAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("events").insert({
    owner_id: user.id,
    title: formData.get("title") as string,
    description: (formData.get("description") as string) || null,
    event_date: formData.get("event_date") as string,
    event_type: formData.get("event_type") as EventType,
    property_id: (formData.get("property_id") as string) || null,
    reminder_days: Number(formData.get("reminder_days") ?? 7),
  });

  if (error) throw error;
  revalidatePath("/kalender");
  revalidatePath("/");
}

export async function deleteEventAction(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/kalender");
  revalidatePath("/");
}
