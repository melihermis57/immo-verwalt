"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { DocumentCategory } from "@/types/database";

export async function uploadDocumentAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const file = formData.get("file") as File;
  if (!file || file.size === 0) throw new Error("Keine Datei ausgewählt");
  if (file.size > 10 * 1024 * 1024) throw new Error("Datei zu groß (max. 10 MB)");

  const allowed = ["application/pdf", "image/jpeg", "image/png"];
  if (!allowed.includes(file.type)) throw new Error("Dateityp nicht erlaubt (PDF, JPG, PNG)");

  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 100);
  const filePath = `${user.id}/${Date.now()}-${sanitizedName || "upload"}`;
  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  const { error } = await supabase.from("documents").insert({
    owner_id: user.id,
    title: formData.get("title") as string,
    category: formData.get("category") as DocumentCategory,
    property_id: (formData.get("property_id") as string) || null,
    tenant_id: (formData.get("tenant_id") as string) || null,
    file_path: filePath,
    file_size: file.size,
    mime_type: file.type,
  });

  if (error) throw error;
  revalidatePath("/dokumente");
}

export async function getDocumentDownloadUrl(filePath: string): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Verify document belongs to user
  const { data: doc } = await supabase
    .from("documents")
    .select("id")
    .eq("file_path", filePath)
    .eq("owner_id", user.id)
    .single();
  if (!doc) throw new Error("Dokument nicht gefunden oder keine Berechtigung");

  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(filePath, 60 * 60); // 1 hour

  if (error) throw error;
  return data.signedUrl;
}

export async function deleteDocumentAction(id: string, filePath: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Verify ownership before deleting
  const { data: doc } = await supabase
    .from("documents")
    .select("id")
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();

  if (!doc) throw new Error("Dokument nicht gefunden oder keine Berechtigung");

  // Delete DB record first, then storage (if DB fails, file remains intact)
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("owner_id", user.id);
  if (error) throw error;
  await supabase.storage.from("documents").remove([filePath]);
  revalidatePath("/dokumente");
}
