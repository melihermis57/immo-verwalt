import Link from "next/link";
import type { VacancyInfo } from "@/lib/data/finance";

export function VacancyWarning({ vacancies }: { vacancies: VacancyInfo[] }) {
  if (vacancies.length === 0) return null;

  return (
    <div>
      <div className="mb-2 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
        LEERSTAND
      </div>
      <div className="space-y-2">
        {vacancies.map((v) => (
          <Link
            key={v.unitId}
            href={`/immobilien/${v.propertyId}`}
            className="flex items-center justify-between rounded-xl border-[1.5px] border-warning border-l-[4px] bg-card px-3.5 py-3 transition-colors hover:bg-muted/50"
          >
            <div>
              <div className="font-semibold text-[0.9rem] text-warning">
                {v.unitName}
              </div>
              <div className="text-[0.85rem] text-muted-foreground">
                {v.propertyName} · leer seit {v.monthsVacant}{" "}
                {v.monthsVacant === 1 ? "Monat" : "Monaten"}
              </div>
            </div>
            <div className="text-right">
              <div className="font-bold text-[1.05rem] text-urgent">
                -{v.lostRevenue.toLocaleString("de-DE")} €
              </div>
              <div className="text-[0.8rem] text-muted-foreground">
                entgangen
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
