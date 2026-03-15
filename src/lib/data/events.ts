import { createClient } from "@/lib/supabase/server";
import type { Database, EventType } from "@/types/database";

export async function getEvents() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("events")
    .select("*, property:properties(name), unit:units(name), tenant:tenants(first_name, last_name)")
    .eq("owner_id", user.id)
    .order("event_date");

  if (error) throw error;
  return data ?? [];
}

export async function getUpcomingEvents(limit = 5) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const today = new Date().toISOString().split("T")[0];
  const { data, error } = await supabase
    .from("events")
    .select("*, property:properties(name)")
    .eq("owner_id", user.id)
    .gte("event_date", today)
    .order("event_date")
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}

export async function createEvent(formData: {
  title: string;
  description?: string;
  event_date: string;
  event_type: EventType;
  property_id?: string;
  unit_id?: string;
  tenant_id?: string;
  reminder_days?: number;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("events")
    .insert({
      ...formData,
      owner_id: user.id,
    } as Database["public"]["Tables"]["events"]["Insert"])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteEvent(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("events").delete().eq("id", id).eq("owner_id", user.id);
  if (error) throw error;
}
