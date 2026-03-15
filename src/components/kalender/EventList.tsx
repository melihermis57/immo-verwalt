import { Calendar, Wrench, FileText, TrendingUp, Search, Star } from "lucide-react";
import { DeleteEventButton } from "./EventCard";

type Event = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_type: string;
  property?: { name: string } | null;
};

const typeIcons: Record<string, typeof Calendar> = {
  maintenance: Wrench,
  contract_expiry: FileText,
  rent_increase: TrendingUp,
  inspection: Search,
  custom: Star,
};

const typeLabels: Record<string, string> = {
  maintenance: "Wartung",
  contract_expiry: "Vertragsende",
  rent_increase: "Mieterhöhung",
  inspection: "Besichtigung",
  custom: "Sonstiges",
};

function groupByDate(events: Event[]): Map<string, Event[]> {
  const groups = new Map<string, Event[]>();
  for (const event of events) {
    const dateStr = new Date(event.event_date).toLocaleDateString("de-DE", {
      weekday: "short",
      day: "2-digit",
      month: "long",
    });
    const group = groups.get(dateStr) || [];
    group.push(event);
    groups.set(dateStr, group);
  }
  return groups;
}

export function EventList({ events, emptyMessage }: { events: Event[]; emptyMessage?: string }) {
  if (events.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <Calendar className="mx-auto mb-2 h-8 w-8" />
        <p>{emptyMessage ?? "Keine Termine in diesem Monat."}</p>
      </div>
    );
  }

  const grouped = groupByDate(events);

  return (
    <div className="space-y-2">
      {Array.from(grouped.entries()).map(([dateStr, dateEvents]) => (
        <div key={dateStr}>
          <p className="mt-4 mb-2 text-[0.9rem] font-semibold text-muted-foreground">{dateStr}</p>
          {dateEvents.map((event) => {
            const Icon = typeIcons[event.event_type] ?? Calendar;
            return (
              <div key={event.id} className="mb-2 flex items-center gap-3 rounded-xl border border-border bg-card p-4">
                <Icon className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{event.title}</p>
                  <div className="flex items-center gap-2 text-[0.85rem] text-muted-foreground">
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[0.8rem]">
                      {typeLabels[event.event_type] ?? event.event_type}
                    </span>
                    {event.property?.name && <span>• {event.property.name}</span>}
                  </div>
                  {event.description && (
                    <p className="mt-1 text-[0.85rem] text-muted-foreground">{event.description}</p>
                  )}
                </div>
                <DeleteEventButton eventId={event.id} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
