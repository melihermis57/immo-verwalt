"use client";

import { Download } from "lucide-react";
import type { FinanceData } from "@/lib/data/finance";

export function ExportButton({ data }: { data: FinanceData }) {
  function handleExportCSV() {
    const rows = [
      ["Immobilie", "Vermietet", "Gesamt", "Miete/Monat"],
      ...data.properties.map((p) => [
        p.name,
        String(p.occupiedUnits),
        String(p.totalUnits),
        p.totalRent.toFixed(2),
      ]),
      [],
      ["Gesamt", String(data.totalOccupied), String(data.totalUnits), data.totalMonthlyRent.toFixed(2)],
    ];

    if (data.vacancies.length > 0) {
      rows.push([], ["Leerstand", "Immobilie", "Monate leer", "Entgangene Miete"]);
      for (const v of data.vacancies) {
        rows.push([v.unitName, v.propertyName, String(v.monthsVacant), v.lostRevenue.toFixed(2)]);
      }
    }

    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Finanzen_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex gap-2">
      <button
        onClick={handleExportCSV}
        className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border-[1.5px] border-border bg-card px-4 py-2 font-semibold text-primary transition-colors hover:bg-muted"
      >
        <Download className="h-5 w-5" />
        CSV Export
      </button>
      <button
        disabled
        className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border-[1.5px] border-border bg-card px-4 py-2 font-semibold text-muted-foreground opacity-50"
      >
        <Download className="h-5 w-5" />
        PDF — Kommt bald
      </button>
    </div>
  );
}
