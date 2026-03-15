"use server";

import { createClient } from "@/lib/supabase/server";

export type SearchResult = {
  properties: Array<{
    id: string;
    name: string;
    street: string;
    city: string;
  }>;
  tenants: Array<{
    id: string;
    firstName: string;
    lastName: string;
    unitName: string;
    propertyName: string;
    propertyId: string;
  }>;
  documents: Array<{
    id: string;
    title: string;
    category: string;
    propertyName: string | null;
  }>;
  events: Array<{
    id: string;
    title: string;
    eventDate: string;
    propertyName: string | null;
  }>;
};

export async function searchGlobal(query: string): Promise<SearchResult> {
  if (!query || query.length < 2)
    return { properties: [], tenants: [], documents: [], events: [] };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { properties: [], tenants: [], documents: [], events: [] };

  const escapedQuery = query.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
  const searchPattern = `%${escapedQuery}%`;

  const [propertiesRes, tenantsRes, docsRes, eventsRes] = await Promise.all([
    supabase
      .from("properties")
      .select("id, name, street, city")
      .eq("owner_id", user.id)
      .or(
        `name.ilike.${searchPattern},street.ilike.${searchPattern}`
      )
      .limit(5),
    supabase
      .from("tenants")
      .select(
        "id, first_name, last_name, units(name, property_id, properties(name))"
      )
      .eq("owner_id", user.id)
      .or(
        `first_name.ilike.${searchPattern},last_name.ilike.${searchPattern}`
      )
      .limit(5),
    supabase
      .from("documents")
      .select("id, title, category, properties(name)")
      .eq("owner_id", user.id)
      .ilike("title", searchPattern)
      .limit(5),
    supabase
      .from("events")
      .select("id, title, event_date, properties(name)")
      .eq("owner_id", user.id)
      .ilike("title", searchPattern)
      .limit(5),
  ]);

  return {
    properties: (propertiesRes.data || []).map((p) => ({
      id: p.id,
      name: p.name,
      street: p.street || "",
      city: p.city || "",
    })),
    tenants: (tenantsRes.data || []).map((t: Record<string, unknown>) => {
      const unit = t.units as Record<string, unknown> | null;
      const property = unit?.properties as Record<string, unknown> | null;
      return {
        id: t.id as string,
        firstName: t.first_name as string,
        lastName: t.last_name as string,
        unitName: (unit?.name as string) || "",
        propertyName: (property?.name as string) || "",
        propertyId: (unit?.property_id as string) || "",
      };
    }),
    documents: (docsRes.data || []).map((d: Record<string, unknown>) => {
      const property = d.properties as Record<string, unknown> | null;
      return {
        id: d.id as string,
        title: d.title as string,
        category: d.category as string,
        propertyName: (property?.name as string) || null,
      };
    }),
    events: (eventsRes.data || []).map((e: Record<string, unknown>) => {
      const property = e.properties as Record<string, unknown> | null;
      return {
        id: e.id as string,
        title: e.title as string,
        eventDate: e.event_date as string,
        propertyName: (property?.name as string) || null,
      };
    }),
  };
}
