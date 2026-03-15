import { Home, User } from "lucide-react";
import { AddTenantDialog } from "./AddTenantDialog";
import { EditUnitDialog } from "./EditUnitDialog";
import { EditTenantDialog } from "./EditTenantDialog";
import { DeleteTenantButton, DeleteUnitButton } from "./DeleteButtons";

type Tenant = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  move_in_date: string;
  contract_start: string;
  contract_end: string | null;
};

export type UnitCardUnit = {
  id: string;
  name: string;
  floor: number | null;
  area_sqm: number | null;
  rooms: number | null;
  current_rent: number | null;
  status: string;
  tenants?: Tenant[];
};

const statusLabels: Record<string, string> = {
  vacant: "Leer",
  occupied: "Vermietet",
  renovating: "Renovierung",
};

const statusColors: Record<string, string> = {
  vacant: "bg-urgent/10 text-urgent",
  occupied: "bg-success/10 text-success",
  renovating: "bg-warning/10 text-warning",
};

export function UnitCard({ unit, propertyId }: { unit: UnitCardUnit; propertyId: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Home className="h-5 w-5 text-muted-foreground" />
          <span className="font-semibold">{unit.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className={`rounded-full px-2.5 py-1 text-sm font-medium ${statusColors[unit.status] ?? ""}`}>
            {statusLabels[unit.status] ?? unit.status}
          </span>
          <EditUnitDialog unit={unit} propertyId={propertyId} />
          <DeleteUnitButton unitId={unit.id} propertyId={propertyId} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-base text-muted-foreground">
        {unit.area_sqm && <span>{unit.area_sqm} m²</span>}
        {unit.rooms && <span>{unit.rooms} Zimmer</span>}
        {unit.current_rent && <span>{unit.current_rent} €/Monat</span>}
      </div>
      {unit.tenants && unit.tenants.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-border pt-3">
          {unit.tenants.map((tenant) => (
            <div key={tenant.id} className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-muted-foreground" />
              <span>{tenant.first_name} {tenant.last_name}</span>
              {tenant.contract_end && (
                <span className="text-sm text-muted-foreground">
                  bis {new Date(tenant.contract_end).toLocaleDateString("de-DE")}
                </span>
              )}
              <span className="ml-auto flex items-center gap-1">
                <EditTenantDialog tenant={tenant} propertyId={propertyId} />
                <DeleteTenantButton tenantId={tenant.id} propertyId={propertyId} />
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 border-t border-border pt-3">
        <AddTenantDialog unitId={unit.id} propertyId={propertyId} unitName={unit.name} />
      </div>
    </div>
  );
}
