import { AppShell } from "@/components/layout/AppShell";
import {
  getRentIncreases,
  getUnitsWithTenants,
  getAllIncreaseHistories,
  buildUnitHistoryMap,
} from "@/lib/data/rent-increases";
import { RentIncreaseWizard } from "@/components/mieterhohung/RentIncreaseWizard";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";

export default async function MieterhohungPage() {
  const [increases, units] = await Promise.all([
    getRentIncreases(),
    getUnitsWithTenants(),
  ]);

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
        <RentIncreaseList increases={increases} />
      </div>
    </AppShell>
  );
}
