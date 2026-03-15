import { AppShell } from "@/components/layout/AppShell";
import { getDocuments } from "@/lib/data/documents";
import { getProperties } from "@/lib/data/properties";
import { DocumentList } from "@/components/dokumente/DocumentList";
import { UploadDialog } from "@/components/dokumente/UploadDialog";
import { CategoryFilter } from "@/components/dokumente/CategoryFilter";
import { Suspense } from "react";

export default async function DokumentePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const params = await searchParams;
  const [documents, properties] = await Promise.all([
    getDocuments({ category: params.category, search: params.search }),
    getProperties(),
  ]);

  return (
    <AppShell title="Dokumente">
      <div className="space-y-4">
        <UploadDialog
          properties={properties.map((p) => ({
            id: p.id,
            name: p.name,
            tenants: (p.units || []).flatMap((u) =>
              (u.tenants || []).map((t) => ({
                id: t.id,
                first_name: t.first_name,
                last_name: t.last_name,
                unitName: u.name,
              }))
            ),
          }))}
        />
        <Suspense fallback={null}>
          <CategoryFilter />
        </Suspense>
        <DocumentList documents={documents} />
      </div>
    </AppShell>
  );
}
