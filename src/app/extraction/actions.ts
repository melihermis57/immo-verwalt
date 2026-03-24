"use server";

import { createClient } from "@/lib/supabase/server";
import { classifyAndExtract, computeFileHash, type ExtractedData } from "@/lib/document-extract";

export async function classifyAndExtractAction(
  filePath: string,
  mimeType: string
): Promise<ExtractedData & { _hash: string; _cached?: boolean }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Rate limit: max 20 extractions per day
  const today = new Date().toISOString().split("T")[0];
  const { count } = await supabase
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .gte("uploaded_at", today)
    .not("source", "eq", "manual");
  if ((count ?? 0) >= 20) throw new Error("RATE_LIMIT");

  // Download file from Supabase Storage
  const { data: fileData, error: dlError } = await supabase.storage
    .from("documents")
    .download(filePath);
  if (dlError || !fileData) throw new Error("Datei konnte nicht geladen werden.");
  const buffer = Buffer.from(await fileData.arrayBuffer());

  // Content hash cache check
  const hash = computeFileHash(buffer);
  // Note: proper contains query for JSONB would be needed here
  // For MVP, skip cache and always extract

  // Get owner name for prompt
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", user.id)
    .single();
  const ownerName = profile
    ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || "Eigentümer"
    : "Eigentümer";

  const result = await classifyAndExtract(buffer, mimeType, ownerName);
  return { ...result, _hash: hash };
}
