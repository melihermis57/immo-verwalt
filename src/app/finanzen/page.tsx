import { AppShell } from "@/components/layout/AppShell";
import { FinanceOverview } from "@/components/finanzen/FinanceOverview";
import { VacancyWarning } from "@/components/finanzen/VacancyWarning";
import { RentIncreaseForm } from "@/components/mieterhohung/RentIncreaseForm";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";
import { getFinanceData } from "@/lib/data/finance";
import {
  getRentIncreases,
  getUnitsWithTenants,
} from "@/lib/data/rent-increases";

export default async function FinanzenPage() {
  const [financeData, increases, units] = await Promise.all([
    getFinanceData(),
    getRentIncreases(),
    getUnitsWithTenants(),
  ]);

  return (
    <AppShell title="Finanzen">
      <div className="space-y-6">
        <FinanceOverview data={financeData} />

        {financeData.vacancies.length > 0 && (
          <VacancyWarning vacancies={financeData.vacancies} />
        )}

        <div>
          <div className="mb-2 text-xs font-semibold tracking-widest text-muted-foreground">
            MIETERHÖHUNG
          </div>
          <div className="space-y-4">
            <RentIncreaseForm units={units} />
            <RentIncreaseList increases={increases} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
