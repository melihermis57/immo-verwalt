import { createClient } from "@/lib/supabase/server";

export type Notification = {
  id: string;
  type: "contract_expiry" | "vacancy" | "rent_increase" | "event";
  title: string;
  message: string;
  link: string;
  urgency: "warning" | "urgent";
  created_at: string;
};

export async function getNotifications(): Promise<Notification[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const notifications: Notification[] = [];

  // 1. Expiring contracts (< 90 days)
  const { data: tenants } = await supabase
    .from("tenants")
    .select(
      "id, first_name, last_name, contract_end, unit_id, units(name, property_id, properties(name))"
    )
    .eq("owner_id", user.id)
    .not("contract_end", "is", null);

  if (tenants) {
    for (const t of tenants) {
      if (!t.contract_end) continue;
      const daysLeft = Math.ceil(
        (new Date(t.contract_end).getTime() - Date.now()) /
          (1000 * 60 * 60 * 24)
      );
      if (daysLeft > 0 && daysLeft <= 90) {
        const unit = t.units as Record<string, unknown>;
        const property = unit?.properties as Record<string, unknown>;
        notifications.push({
          id: `contract-${t.id}`,
          type: "contract_expiry",
          title: "Vertrag läuft aus",
          message: `${t.first_name} ${t.last_name}, ${(property?.name as string) || ""} — noch ${daysLeft} Tage`,
          link: `/immobilien/${(unit?.property_id as string) || ""}`,
          urgency: daysLeft <= 30 ? "urgent" : "warning",
          created_at: new Date().toISOString(),
        });
      }
    }
  }

  // 2. Vacant units (filtered by owner through properties join)
  const { data: vacantUnits } = await supabase
    .from("units")
    .select(
      "id, name, current_rent, status, updated_at, property_id, properties!inner(name, owner_id)"
    )
    .eq("status", "vacant")
    .eq("properties.owner_id", user.id);

  if (vacantUnits) {
    for (const u of vacantUnits) {
      const property = (u as Record<string, unknown>).properties as Record<
        string,
        unknown
      >;
      notifications.push({
        id: `vacancy-${u.id}`,
        type: "vacancy",
        title: "Wohnung leer",
        message: `${u.name}, ${(property?.name as string) || ""}`,
        link: `/immobilien/${u.property_id}`,
        urgency: "warning",
        created_at: u.updated_at || new Date().toISOString(),
      });
    }
  }

  // 3. Possible rent increases (last increase > 15 months ago or never)
  const { data: occupiedUnits } = await supabase
    .from("units")
    .select("id, name, current_rent, property_id, properties!inner(name, owner_id)")
    .eq("status", "occupied")
    .eq("properties.owner_id", user.id);

  if (occupiedUnits) {
    const { data: recentIncreases } = await supabase
      .from("rent_increases")
      .select("unit_id, increase_date")
      .eq("owner_id", user.id)
      .in("status", ["accepted", "sent", "planned", "historical"]);

    const increaseMap = new Map<string, string>();
    if (recentIncreases) {
      for (const ri of recentIncreases) {
        const existing = increaseMap.get(ri.unit_id);
        if (!existing || ri.increase_date > existing) {
          increaseMap.set(ri.unit_id, ri.increase_date);
        }
      }
    }

    for (const u of occupiedUnits) {
      const lastIncrease = increaseMap.get(u.id);
      const monthsAgo = lastIncrease
        ? Math.floor(
            (Date.now() - new Date(lastIncrease).getTime()) /
              (1000 * 60 * 60 * 24 * 30)
          )
        : 999;

      if (monthsAgo >= 15) {
        const property = (u as Record<string, unknown>).properties as Record<
          string,
          unknown
        >;
        const maxIncrease = Math.round((u.current_rent || 0) * 0.2);
        const hasHistory = lastIncrease !== undefined;
        notifications.push({
          id: `rent-${u.id}`,
          type: "rent_increase",
          title: "Mieterhöhung möglich",
          message: hasHistory
            ? `${u.name}, ${(property?.name as string) || ""} — bis zu ${maxIncrease}€ mehr`
            : `${u.name}, ${(property?.name as string) || ""} — Prüfen Sie, ob eine Mieterhöhung möglich ist`,
          link: `/mieterhohung`,
          urgency: "warning",
          created_at: new Date().toISOString(),
        });
      }
    }
  }

  return notifications;
}
