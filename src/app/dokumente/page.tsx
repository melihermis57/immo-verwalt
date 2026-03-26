import { AppShell } from "@/components/layout/AppShell";
import { getDocuments } from "@/lib/data/documents";
import { getProperties } from "@/lib/data/properties";
import { DocumentList } from "@/components/dokumente/DocumentList";
import { SmartUploadDialog } from "@/components/shared/SmartUploadDialog";
import { createClient } from "@/lib/supabase/server";
import { CategoryFilter } from "@/components/dokumente/CategoryFilter";
import { Suspense } from "react";

export default async function DokumentePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [documents, properties] = await Promise.all([
    getDocuments({ category: params.category, search: params.search }),
    getProperties(),
  ]);

  return (
    <AppShell title="Dokumente">
      <div className="space-y-4">
        <SmartUploadDialog
          properties={properties.map((p) => ({
            id: p.id,
            name: p.name,
          }))}
          userId={user?.id || ""}
        />
        <Suspense fallback={null}>
          <CategoryFilter />
        </Suspense>
        <DocumentList documents={documents} />
      </div>
    </AppShell>
  );
}
