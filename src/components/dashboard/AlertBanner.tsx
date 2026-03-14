import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { DashboardAlert } from "@/lib/data/dashboard";

export function AlertBanner({ alerts }: { alerts: DashboardAlert[] }) {
  if (alerts.length === 0) return null;

  return (
    <div className="rounded-xl border-2 border-warning bg-warning/10 p-4">
      <div className="mb-2 flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-5 w-5 text-warning" />
        <span>{alerts.length} {alerts.length === 1 ? "Hinweis" : "Hinweise"}</span>
      </div>
      <ul className="space-y-2">
        {alerts.map((alert, i) => (
          <li key={i}>
            <Link
              href={alert.link}
              className="flex items-center gap-2 text-foreground underline-offset-4 hover:underline"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  alert.type === "urgent" ? "bg-urgent" : "bg-warning"
                }`}
              />
              {alert.message}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
