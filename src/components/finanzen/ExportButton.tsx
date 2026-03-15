"use client";

import { Download } from "lucide-react";
import { useToast } from "@/components/shared/Toast";
import type { FinanceData } from "@/lib/data/finance";

export function ExportButton({ data }: { data: FinanceData }) {
  const { showToast } = useToast();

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
    showToast("CSV wurde exportiert");
  }

  async function handleExportPDF() {
    try {
      const { generateFinanceReport } = await import("@/lib/pdf/finance-report");
      const doc = generateFinanceReport(data);
      doc.save(`Finanzbericht_${new Date().toISOString().slice(0, 10)}.pdf`);
      showToast("PDF wurde exportiert");
    } catch {
      showToast("Fehler beim PDF-Export", "error");
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <span className="text-[0.85rem] text-muted-foreground">Export:</span>
      <button
        onClick={handleExportCSV}
        className="flex min-h-[48px] min-w-[48px] items-center justify-center gap-1 rounded-lg border border-border px-3 hover:bg-muted"
        aria-label="Als CSV exportieren"
        title="CSV Export"
      >
        <Download className="h-5 w-5" />
        <span className="text-[0.85rem] font-medium">CSV</span>
      </button>
      <button
        onClick={handleExportPDF}
        className="flex min-h-[48px] min-w-[48px] items-center justify-center gap-1 rounded-lg border border-border px-3 hover:bg-muted"
        aria-label="Als PDF exportieren"
        title="PDF Export"
      >
        <Download className="h-5 w-5" />
        <span className="text-[0.85rem] font-medium">PDF</span>
      </button>
    </div>
  );
}
