import Link from "next/link";
import { Calendar } from "lucide-react";

type Event = {
  id: string;
  title: string;
  event_date: string;
  event_type: string;
  property?: { name: string } | null;
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "short",
  });
}

export function UpcomingEvents({ events }: { events: Event[] }) {
  if (events.length === 0) return null;

  return (
    <div>
      <h2 className="mb-3 text-[1.5rem] font-bold">Nächste Termine</h2>
      <div className="space-y-2">
        {events.map((event) => (
          <div
            key={event.id}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
          >
            <Calendar className="h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">{event.title}</p>
              {event.property?.name && (
                <p className="text-[0.9rem] text-muted-foreground">{event.property.name}</p>
              )}
            </div>
            <span className="shrink-0 text-[0.9rem] font-medium text-muted-foreground">
              {formatDate(event.event_date)}
            </span>
          </div>
        ))}
      </div>
      <Link
        href="/kalender"
        className="mt-3 inline-block text-[0.9rem] font-semibold text-primary underline-offset-4 hover:underline"
      >
        Alle Termine anzeigen
      </Link>
    </div>
  );
}
