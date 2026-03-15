import Link from "next/link";
import { Building2, Home } from "lucide-react";

type PropertyWithUnits = {
  id: string;
  name: string;
  street: string;
  type: string;
  units: Array<{
    id: string;
    status: string;
    tenants?: Array<{ contract_end: string | null }>;
  }>;
};

function getPropertyStatus(units: PropertyWithUnits["units"]): "green" | "yellow" | "red" {
  if (units.length === 0) return "green";
  const hasVacant = units.some((u) => u.status === "vacant");
  const hasExpiringContract = units.some((u) =>
    u.tenants?.some((t) => {
      if (!t.contract_end) return false;
      const daysLeft = Math.ceil(
        (new Date(t.contract_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      return daysLeft <= 90 && daysLeft >= 0;
    })
  );
  if (hasVacant) return "red";
  if (hasExpiringContract) return "yellow";
  return "green";
}

const statusColors = {
  green: "border-success bg-success/5",
  yellow: "border-warning bg-warning/5",
  red: "border-urgent bg-urgent/5",
};

const statusDots = {
  green: "bg-success",
  yellow: "bg-warning",
  red: "bg-urgent",
};

export function PropertyCards({ properties }: { properties: PropertyWithUnits[] }) {
  if (properties.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <Building2 className="mx-auto mb-2 h-8 w-8" />
        <p>Noch keine Immobilien angelegt.</p>
        <Link href="/immobilien" className="mt-2 inline-block font-semibold text-primary underline-offset-4 hover:underline">
          Erste Immobilie hinzufügen
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-3 text-[1.5rem] font-bold">Meine Immobilien</h2>
      <div className="grid grid-cols-2 gap-3">
        {properties.map((property) => {
          const status = getPropertyStatus(property.units);
          const Icon = property.type === "house" ? Home : Building2;
          return (
            <Link
              key={property.id}
              href={`/immobilien/${property.id}`}
              className={`rounded-xl border-2 p-4 transition-shadow hover:shadow-md ${statusColors[status]}`}
            >
              <div className="mb-2 flex items-center justify-between">
                <Icon className="h-6 w-6 text-muted-foreground" />
                <span className={`h-3 w-3 rounded-full ${statusDots[status]}`} />
              </div>
              <p className="font-semibold leading-tight">{property.name}</p>
              <p className="text-[0.9rem] text-muted-foreground">
                {property.units.length} {property.units.length === 1 ? "Einheit" : "Einheiten"}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
