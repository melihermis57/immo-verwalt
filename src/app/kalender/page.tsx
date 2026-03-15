import { AppShell } from "@/components/layout/AppShell";
import { createClient } from "@/lib/supabase/server";
import { getProperties } from "@/lib/data/properties";
import { EventList } from "@/components/kalender/EventList";
import { AddEventDialog } from "@/components/kalender/AddEventDialog";
import { MonthSelector } from "@/components/kalender/MonthSelector";
import { Suspense } from "react";

type CalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_type: string;
  property: { name: string } | null;
};

async function getEventsForMonth(year: number, month: number): Promise<CalendarEvent[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, "0")}-01`;

  const { data, error } = await supabase
    .from("events")
    .select("*, property:properties(name)")
    .eq("owner_id", user.id)
    .gte("event_date", startDate)
    .lt("event_date", endDate)
    .order("event_date");

  if (error) throw error;
  return (data ?? []) as unknown as CalendarEvent[];
}

export default async function KalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const rawYear = Number(params.year ?? now.getFullYear());
  const rawMonth = Number(params.month ?? now.getMonth() + 1);
  const year = isNaN(rawYear) ? now.getFullYear() : rawYear;
  const month = isNaN(rawMonth) || rawMonth < 1 || rawMonth > 12 ? now.getMonth() + 1 : rawMonth;

  const [events, properties] = await Promise.all([
    getEventsForMonth(year, month),
    getProperties(),
  ]);

  return (
    <AppShell title="Termine">
      <div className="space-y-4">
        <AddEventDialog properties={properties.map((p) => ({ id: p.id, name: p.name }))} />
        <Suspense fallback={null}>
          <MonthSelector />
        </Suspense>
        <EventList events={events} />
      </div>
    </AppShell>
  );
}
