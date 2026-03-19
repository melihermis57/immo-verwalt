import { AppShell } from "@/components/layout/AppShell";
import {
  getRentIncreases,
  getUnitsWithTenants,
  getAllIncreaseHistories,
  buildUnitHistoryMap,
} from "@/lib/data/rent-increases";
import { createClient } from "@/lib/supabase/server";
import { RentIncreaseWizard } from "@/components/mieterhohung/RentIncreaseWizard";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";
import { RentIncreaseFAQ } from "@/components/mieterhohung/RentIncreaseFAQ";

export default async function MieterhohungPage() {
  const supabase = await createClient();
  const [increases, units, { data: { user } }] = await Promise.all([
    getRentIncreases(),
    getUnitsWithTenants(),
    supabase.auth.getUser(),
  ]);

  // W11: Pass owner name for PDF letter generation
  const ownerName = user?.user_metadata?.full_name || "Eigentümer";

  // E11: One bulk query for all unit histories
  const historyByUnit = await getAllIncreaseHistories(
    units.map((u) => u.id)
  );
  // W8: Build history map in data layer
  const unitHistoryMap = buildUnitHistoryMap(units, historyByUnit);

  return (
    <AppShell title="Mieterhöhung">
      <div className="space-y-6">
        <RentIncreaseWizard units={units} unitHistoryMap={unitHistoryMap} />
        <RentIncreaseList increases={increases} ownerName={ownerName} />
        <RentIncreaseFAQ />
      </div>
    </AppShell>
  );
}
