import Link from "next/link";
import type { FinanceData } from "@/lib/data/finance";

export function FinanceOverview({ data }: { data: FinanceData }) {
  return (
    <div className="space-y-4">
      {/* Total rent */}
      <div className="rounded-xl border-[1.5px] border-border bg-card p-4 text-center">
        <div className="text-[0.85rem] text-muted-foreground">
          Gesamteinnahmen / Monat
        </div>
        <div className="mt-1 text-[2rem] font-extrabold text-success">
          {data.totalMonthlyRent.toLocaleString("de-DE")} €
        </div>
        <div className="mt-1 text-[0.85rem] text-muted-foreground">
          {data.totalOccupied} von {data.totalUnits} Wohnungen vermietet
          {data.totalUnits - data.totalOccupied > 0 &&
            ` · ${data.totalUnits - data.totalOccupied} leer`}
        </div>
      </div>

      {/* Per property */}
      <div>
        <div className="mb-2 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
          PRO IMMOBILIE
        </div>
        <div className="overflow-hidden rounded-xl border-[1.5px] border-border bg-card">
          {data.properties.map((p, i) => (
            <Link
              key={p.id}
              href={`/immobilien/${p.id}`}
              className={`flex items-center justify-between px-3.5 py-3 transition-colors hover:bg-muted/50 ${
                i < data.properties.length - 1 ? "border-b border-border" : ""
              }`}
            >
              <div>
                <div className="font-semibold text-[0.95rem]">{p.name}</div>
                <div
                  className={`text-[0.85rem] font-medium ${
                    p.occupiedUnits === p.totalUnits
                      ? "text-success"
                      : "text-warning"
                  }`}
                >
                  {p.occupiedUnits}/{p.totalUnits} vermietet
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-[1.05rem]">
                  {p.totalRent.toLocaleString("de-DE")} €
                </div>
                <div className="text-[0.8rem] text-muted-foreground">
                  /Monat
                </div>
              </div>
            </Link>
          ))}
          {data.properties.length === 0 && (
            <div className="px-4 py-6 text-center text-muted-foreground">
              Noch keine Immobilien angelegt.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
