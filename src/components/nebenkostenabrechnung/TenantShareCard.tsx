import type { TenantShare } from "@/lib/data/nebenkosten";

export function TenantShareCard({ share }: { share: TenantShare }) {
  const moveOutText = share.moveOut
    ? new Date(share.moveOut).toLocaleDateString("de-DE")
    : "laufend";

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-base font-bold">
          {share.tenant.firstName} {share.tenant.lastName}
        </h3>
        <span className="text-lg font-extrabold text-primary">
          {share.allocatedCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €
        </span>
      </div>

      <div className="mb-3 text-sm text-muted-foreground">
        <p>{share.unit.name} · {share.unit.areaSqm} m² · Anteil {share.areaShare}%</p>
        <p>{share.occupancyDays} von {share.totalDays} Tagen ({new Date(share.moveIn).toLocaleDateString("de-DE")} – {moveOutText})</p>
      </div>

      <div className="space-y-1">
        {share.perCategory
          .filter(c => c.amount > 0)
          .map(cat => (
            <div key={cat.category} className="flex items-center justify-between text-sm">
              <span>{cat.label}</span>
              <span className="font-medium">{cat.amount.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €</span>
            </div>
          ))}
      </div>
    </div>
  );
}
