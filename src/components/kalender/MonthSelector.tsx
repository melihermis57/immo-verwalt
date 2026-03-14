"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

const monthNames = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

export function MonthSelector() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const now = new Date();
  const year = Number(searchParams.get("year") ?? now.getFullYear());
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);

  function navigate(dir: -1 | 1) {
    let newMonth = month + dir;
    let newYear = year;
    if (newMonth < 1) { newMonth = 12; newYear--; }
    if (newMonth > 12) { newMonth = 1; newYear++; }
    router.push(`/kalender?year=${newYear}&month=${newMonth}`);
  }

  return (
    <div className="flex items-center justify-between rounded-xl bg-card p-3">
      <button onClick={() => navigate(-1)} className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted">
        <ChevronLeft className="h-6 w-6" />
      </button>
      <span className="text-lg font-semibold">
        {monthNames[month - 1]} {year}
      </span>
      <button onClick={() => navigate(1)} className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted">
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  );
}
