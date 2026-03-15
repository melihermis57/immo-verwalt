"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

const monthNames = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

export function ExpenseMonthSelector() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const now = new Date();
  const rawYear = Number(searchParams.get("year") ?? now.getFullYear());
  const rawMonth = Number(searchParams.get("month") ?? now.getMonth() + 1);
  const year = isNaN(rawYear) ? now.getFullYear() : rawYear;
  const month = isNaN(rawMonth) || rawMonth < 1 || rawMonth > 12 ? now.getMonth() + 1 : rawMonth;

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;

  function navigate(dir: -1 | 1) {
    let newMonth = month + dir;
    let newYear = year;
    if (newMonth < 1) { newMonth = 12; newYear--; }
    if (newMonth > 12) { newMonth = 1; newYear++; }
    router.push(`/finanzen?year=${newYear}&month=${newMonth}`);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between rounded-xl bg-card p-3 border border-border">
        <button
          onClick={() => navigate(-1)}
          aria-label="Vorheriger Monat"
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <span className="text-lg font-semibold">
          {monthNames[month - 1]} {year}
        </span>
        <button
          onClick={() => navigate(1)}
          aria-label="Nächster Monat"
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>
      {!isCurrentMonth && (
        <button
          onClick={() => router.push("/finanzen")}
          className="w-full min-h-[48px] rounded-lg border-[1.5px] border-primary px-4 py-2 font-semibold text-primary transition-colors hover:bg-primary/5"
        >
          Zurück zu heute
        </button>
      )}
    </div>
  );
}
