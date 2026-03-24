import { AppShell } from "@/components/layout/AppShell";
import { getProperties } from "@/lib/data/properties";
import { createClient } from "@/lib/supabase/server";
import { Building2, Home, Upload } from "lucide-react";
import Link from "next/link";
import { PropertyFormDialog } from "@/components/immobilien/PropertyFormDialog";
import { LeaseUploadDialog } from "@/components/immobilien/LeaseUploadDialog";

export default async function ImmobilienPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const properties = await getProperties();

  return (
    <AppShell title="Immobilien">
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <LeaseUploadDialog properties={properties} userId={user?.id || ""} />
          <PropertyFormDialog />
        </div>

        {properties.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border p-8 text-center">
            <Upload className="mx-auto mb-3 h-10 w-10 text-primary" />
            <p className="mb-2 text-lg font-semibold">Immobilie anlegen</p>
            <p className="mx-auto mb-4 max-w-md text-base text-muted-foreground">
              Laden Sie ein Foto oder PDF Ihres Mietvertrags hoch &mdash; die Daten werden automatisch übernommen.
            </p>
            <div className="flex flex-col items-center gap-3">
              <LeaseUploadDialog properties={properties} userId={user?.id || ""} />
              <p className="text-base text-muted-foreground">
                Oder manuell eingeben:
              </p>
              <PropertyFormDialog />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {properties.map((property) => {
              const Icon = property.type === "house" ? Home : Building2;
              const unitCount = property.units?.length ?? 0;
              const occupiedCount = property.units?.filter((u: { status: string }) => u.status === "occupied").length ?? 0;

              return (
                <Link
                  key={property.id}
                  href={`/immobilien/${property.id}`}
                  className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
                >
                  <Icon className="h-8 w-8 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{property.name}</p>
                    <p className="text-base text-muted-foreground">{property.street}, {property.zip_code} {property.city}</p>
                  </div>
                  <div className="shrink-0 text-right text-base text-muted-foreground">
                    <p>{unitCount} {unitCount === 1 ? "Einheit" : "Einheiten"}</p>
                    <p>{occupiedCount} vermietet</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
