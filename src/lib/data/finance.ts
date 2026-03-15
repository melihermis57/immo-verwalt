import { createClient } from "@/lib/supabase/server";

export type PropertyFinance = {
  id: string;
  name: string;
  totalRent: number;
  occupiedUnits: number;
  totalUnits: number;
};

export type VacancyInfo = {
  unitId: string;
  unitName: string;
  propertyName: string;
  propertyId: string;
  lastRent: number;
  vacantSince: string;
  monthsVacant: number;
  lostRevenue: number;
};

export type FinanceData = {
  totalMonthlyRent: number;
  totalOccupied: number;
  totalUnits: number;
  properties: PropertyFinance[];
  vacancies: VacancyInfo[];
};

export async function getFinanceData(): Promise<FinanceData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return {
      totalMonthlyRent: 0,
      totalOccupied: 0,
      totalUnits: 0,
      properties: [],
      vacancies: [],
    };

  const { data: properties } = await supabase
    .from("properties")
    .select("id, name, units(id, name, current_rent, status, updated_at)")
    .eq("owner_id", user.id)
    .order("name");

  const result: FinanceData = {
    totalMonthlyRent: 0,
    totalOccupied: 0,
    totalUnits: 0,
    properties: [],
    vacancies: [],
  };

  if (!properties) return result;

  for (const p of properties) {
    const units = (p.units || []) as Array<{
      id: string;
      name: string;
      current_rent: number | null;
      status: string;
      updated_at: string | null;
    }>;
    const occupied = units.filter((u) => u.status === "occupied");
    const totalRent = occupied.reduce(
      (sum, u) => sum + (u.current_rent || 0),
      0
    );

    result.properties.push({
      id: p.id,
      name: p.name,
      totalRent,
      occupiedUnits: occupied.length,
      totalUnits: units.length,
    });

    result.totalMonthlyRent += totalRent;
    result.totalOccupied += occupied.length;
    result.totalUnits += units.length;

    // Vacancies
    for (const u of units) {
      if (u.status === "vacant" && u.current_rent) {
        const vacantSince = u.updated_at || new Date().toISOString();
        const monthsVacant = Math.max(
          1,
          Math.floor(
            (Date.now() - new Date(vacantSince).getTime()) /
              (1000 * 60 * 60 * 24 * 30)
          )
        );
        result.vacancies.push({
          unitId: u.id,
          unitName: u.name,
          propertyName: p.name,
          propertyId: p.id,
          lastRent: u.current_rent,
          vacantSince,
          monthsVacant,
          lostRevenue: u.current_rent * monthsVacant,
        });
      }
    }
  }

  // Sort properties by total rent descending
  result.properties.sort((a, b) => b.totalRent - a.totalRent);

  return result;
}
