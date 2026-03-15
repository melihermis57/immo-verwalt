import { createClient } from "@/lib/supabase/server";
import type { PropertyWithUnits } from "./properties";

export type DashboardAlert = {
  type: "warning" | "urgent";
  message: string;
  link: string;
};

export type AttentionItem = {
  type: "vacancy" | "contract_expiry" | "rent_increase";
  message: string;
};

export function getPropertyAttentionItems(
  units: PropertyWithUnits["units"]
): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const unit of units) {
    if (unit.status === "vacant") {
      items.push({
        type: "vacancy",
        message: `${unit.name || "Einheit"} leer`,
      });
    }
    if (unit.tenants) {
      for (const t of unit.tenants) {
        if (t.contract_end) {
          const daysLeft = Math.ceil(
            (new Date(t.contract_end).getTime() - Date.now()) /
              (1000 * 60 * 60 * 24)
          );
          if (daysLeft > 0 && daysLeft <= 90) {
            items.push({
              type: "contract_expiry",
              message: `Vertrag ${t.first_name || ""} ${t.last_name || ""} (${daysLeft} Tage)`,
            });
          }
        }
      }
    }
  }
  return items;
}

type DashboardEvent = {
  id: string;
  title: string;
  event_date: string;
  event_type: string;
  property: { name: string } | null;
};

export type DashboardData = {
  firstName: string;
  properties: PropertyWithUnits[];
  alerts: DashboardAlert[];
  upcomingEvents: DashboardEvent[];
};

export async function getDashboardData(): Promise<DashboardData | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [
    { data: profile },
    { data: properties },
    { data: tenants },
    { data: events },
  ] = await Promise.all([
    supabase.from("profiles").select("first_name").eq("id", user.id).single(),
    supabase.from("properties").select("*, units(*, tenants(*))").eq("owner_id", user.id).order("name"),
    supabase.from("tenants").select("first_name, last_name, contract_end").eq("owner_id", user.id),
    supabase.from("events").select("id, title, event_date, event_type, property:properties(name)").eq("owner_id", user.id)
      .gte("event_date", new Date().toISOString().split("T")[0])
      .order("event_date").limit(5),
  ]);

  const alerts = buildAlerts(tenants ?? []);

  return {
    firstName: profile?.first_name ?? "",
    properties: (properties ?? []) as unknown as PropertyWithUnits[],
    alerts,
    upcomingEvents: (events ?? []) as unknown as DashboardEvent[],
  };
}

function buildAlerts(
  tenants: Array<{ contract_end: string | null; first_name: string; last_name: string }>
): DashboardAlert[] {
  const alerts: DashboardAlert[] = [];
  const now = new Date();
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  for (const tenant of tenants) {
    if (tenant.contract_end) {
      const endDate = new Date(tenant.contract_end);
      if (endDate <= in90Days && endDate >= now) {
        const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        alerts.push({
          type: daysLeft <= 30 ? "urgent" : "warning",
          message: `Vertrag ${tenant.first_name} ${tenant.last_name} läuft in ${daysLeft} Tagen ab`,
          link: "/immobilien",
        });
      }
    }
  }

  return alerts;
}
