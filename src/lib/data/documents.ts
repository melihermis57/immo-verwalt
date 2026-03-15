import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];

export type DocumentWithRelations = DocumentRow & {
  property: { name: string } | null;
  unit: { name: string } | null;
  tenant: { first_name: string; last_name: string } | null;
};

export async function getDocuments(filters?: {
  category?: string;
  property_id?: string;
  search?: string;
}): Promise<DocumentWithRelations[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  let query = supabase
    .from("documents")
    .select("*, property:properties(name), unit:units(name), tenant:tenants(first_name, last_name)")
    .eq("owner_id", user.id)
    .order("uploaded_at", { ascending: false });

  if (filters?.category) {
    query = query.eq("category", filters.category as Database["public"]["Enums"]["document_category"]);
  }
  if (filters?.property_id) {
    query = query.eq("property_id", filters.property_id);
  }
  if (filters?.search) {
    const escaped = filters.search.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
    query = query.ilike("title", `%${escaped}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as DocumentWithRelations[];
}

export async function deleteDocument(id: string, filePath: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  await supabase.storage.from("documents").remove([filePath]);
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("owner_id", user.id);
  if (error) throw error;
}
