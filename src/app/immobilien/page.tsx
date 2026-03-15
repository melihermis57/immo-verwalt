import { AppShell } from "@/components/layout/AppShell";
import { getProperties } from "@/lib/data/properties";
import { Building2, Home } from "lucide-react";
import Link from "next/link";
import { PropertyFormDialog } from "@/components/immobilien/PropertyFormDialog";

export default async function ImmobilienPage() {
  const properties = await getProperties();

  return (
    <AppShell title="Immobilien">
      <div className="space-y-4">
        <PropertyFormDialog />

        {properties.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
            <Building2 className="mx-auto mb-2 h-8 w-8" />
            <p>Noch keine Immobilien angelegt.</p>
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
                    <p className="text-[0.9rem] text-muted-foreground">{property.street}, {property.zip_code} {property.city}</p>
                  </div>
                  <div className="shrink-0 text-right text-[0.9rem] text-muted-foreground">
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
