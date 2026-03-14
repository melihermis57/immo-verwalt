import { AppShell } from "@/components/layout/AppShell";
import { getRentIncreases, getUnitsWithTenants } from "@/lib/data/rent-increases";
import { RentIncreaseForm } from "@/components/mieterhohung/RentIncreaseForm";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";

export default async function MieterhohungPage() {
  const [increases, units] = await Promise.all([
    getRentIncreases(),
    getUnitsWithTenants(),
  ]);

  return (
    <AppShell title="Mieterhöhung">
      <div className="space-y-6">
        <RentIncreaseForm units={units} />
        <RentIncreaseList increases={increases} />
      </div>
    </AppShell>
  );
}
