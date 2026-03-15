import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { QuickStats } from "@/components/dashboard/QuickStats";
import { PropertyRow } from "@/components/dashboard/PropertyRow";
import { UpcomingEvents } from "@/components/dashboard/UpcomingEvents";

import { VacancyWarning } from "@/components/finanzen/VacancyWarning";
import { OnboardingCheck } from "@/components/onboarding/OnboardingCheck";
import { getDashboardData, getPropertyAttentionItems } from "@/lib/data/dashboard";
import { getFinanceData } from "@/lib/data/finance";
import { getNotifications } from "@/lib/data/notifications";

export default async function DashboardPage() {
  const [data, notifications, financeData] = await Promise.all([
    getDashboardData(),
    getNotifications(),
    getFinanceData(),
  ]);

  if (!data) {
    return (
      <AppShell title="Übersicht">
        <p className="text-muted-foreground">Bitte melden Sie sich an.</p>
      </AppShell>
    );
  }

  // Compute totals
  const totalUnits = data.properties.reduce(
    (sum, p) => sum + p.units.length,
    0
  );
  const totalOccupied = data.properties.reduce(
    (sum, p) => sum + p.units.filter((u) => u.status === "occupied").length,
    0
  );
  const totalRent = data.properties.reduce(
    (sum, p) =>
      sum +
      p.units
        .filter((u) => u.status === "occupied")
        .reduce((s, u) => s + (u.current_rent || 0), 0),
    0
  );

  return (
    <AppShell
      title="Übersicht"
      showPortfolio
      userName={data.firstName}
      notifications={notifications}
    >
      <OnboardingCheck hasProperties={data.properties.length > 0}>
      <div className="space-y-4">
        {/* Quick Stats */}
        <QuickStats
          totalRent={totalRent}
          occupied={totalOccupied}
          totalUnits={totalUnits}
          propertyCount={data.properties.length}
        />

        {/* Vacancy Warning */}
        <VacancyWarning vacancies={financeData.vacancies} />

        {/* Properties */}
        <div>
          <div className="mb-2 text-sm font-semibold tracking-widest text-muted-foreground">
            IMMOBILIEN
          </div>
          <div className="space-y-2">
            {data.properties.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
                <p>Noch keine Immobilien angelegt.</p>
                <Link
                  href="/immobilien"
                  className="mt-2 inline-block font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Erste Immobilie hinzufügen
                </Link>
              </div>
            ) : (
              data.properties.map((property) => {
                const attentionItems = getPropertyAttentionItems(
                  property.units
                );
                const occupied = property.units.filter(
                  (u) => u.status === "occupied"
                ).length;
                const rent = property.units
                  .filter((u) => u.status === "occupied")
                  .reduce((s, u) => s + (u.current_rent || 0), 0);

                return (
                  <PropertyRow
                    key={property.id}
                    id={property.id}
                    name={property.name}
                    type={property.type}
                    city={property.city}
                    totalRent={rent}
                    occupied={occupied}
                    totalUnits={property.units.length}
                    attentionItems={attentionItems}
                  />
                );
              })
            )}
          </div>
        </div>

        {/* Upcoming Events */}
        {data.upcomingEvents.length > 0 && (
          <div>
            <div className="mb-2 text-sm font-semibold tracking-widest text-muted-foreground">
              NÄCHSTE TERMINE
            </div>
            <UpcomingEvents events={data.upcomingEvents} />
          </div>
        )}
      </div>
      </OnboardingCheck>
    </AppShell>
  );
}
