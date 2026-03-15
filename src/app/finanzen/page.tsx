import { AppShell } from "@/components/layout/AppShell";
import { FinanceOverview } from "@/components/finanzen/FinanceOverview";
import { VacancyWarning } from "@/components/finanzen/VacancyWarning";
import { ExportButton } from "@/components/finanzen/ExportButton";
import { RentIncreaseWizard } from "@/components/mieterhohung/RentIncreaseWizard";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";
import { getFinanceData } from "@/lib/data/finance";
import { createClient } from "@/lib/supabase/server";
import {
  getRentIncreases,
  getUnitsWithTenants,
} from "@/lib/data/rent-increases";

export default async function FinanzenPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [financeData, increases, units, profileRes] = await Promise.all([
    getFinanceData(),
    getRentIncreases(),
    getUnitsWithTenants(),
    user
      ? supabase.from("profiles").select("first_name, last_name").eq("id", user.id).single()
      : Promise.resolve({ data: null }),
  ]);

  const ownerName = profileRes.data
    ? `${profileRes.data.first_name || ""} ${profileRes.data.last_name || ""}`.trim()
    : "Eigentümer";

  return (
    <AppShell title="Finanzen">
      <div className="space-y-6">
        <FinanceOverview data={financeData} />

        <ExportButton data={financeData} />

        {financeData.vacancies.length > 0 && (
          <VacancyWarning vacancies={financeData.vacancies} />
        )}

        <div>
          <div className="mb-2 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
            MIETERHÖHUNG
          </div>
          <div className="space-y-4">
            <RentIncreaseWizard units={units} />
            <RentIncreaseList increases={increases} ownerName={ownerName} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
