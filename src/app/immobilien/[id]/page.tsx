import { AppShell } from "@/components/layout/AppShell";
import { getProperty } from "@/lib/data/properties";
import { UnitCard } from "@/components/immobilien/UnitCard";
import { AddUnitDialog } from "@/components/immobilien/AddUnitDialog";
import { EditPropertyDialog } from "@/components/immobilien/EditPropertyDialog";
import { DeletePropertyButton } from "@/components/immobilien/DeleteButtons";
import { NebenkostenWizard } from "@/components/nebenkostenabrechnung/NebenkostenWizard";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = await getProperty(id);

  if (!property) notFound();

  return (
    <AppShell title={property.name}>
      <div className="space-y-6">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <MapPin className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
            <div>
              <p>{property.street}</p>
              <p className="text-muted-foreground">{property.zip_code} {property.city}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <EditPropertyDialog property={property} />
            <DeletePropertyButton propertyId={property.id} />
          </div>
        </div>

        {property.notes && (
          <p className="rounded-xl bg-muted p-3 text-base text-muted-foreground">{property.notes}</p>
        )}

        <div>
          <h2 className="mb-3 text-[1.5rem] font-bold">
            Einheiten ({property.units?.length ?? 0})
          </h2>

          <div className="space-y-3">
            {property.units?.map((unit) => (
              <UnitCard key={unit.id} unit={unit as import("@/components/immobilien/UnitCard").UnitCardUnit} propertyId={property.id} />
            ))}
          </div>

          <div className="mt-4">
            <AddUnitDialog propertyId={property.id} />
          </div>
        </div>

        {/* Nebenkostenabrechnung */}
        <div>
          <h2 className="mb-3 text-[1.5rem] font-bold">Abrechnung</h2>
          <NebenkostenWizard propertyId={property.id} propertyName={property.name} />
        </div>
      </div>
    </AppShell>
  );
}
