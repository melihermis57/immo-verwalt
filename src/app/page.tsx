import { AppShell } from "@/components/layout/AppShell";
import { Greeting } from "@/components/dashboard/Greeting";
import { AlertBanner } from "@/components/dashboard/AlertBanner";
import { PropertyCards } from "@/components/dashboard/PropertyCards";
import { UpcomingEvents } from "@/components/dashboard/UpcomingEvents";
import { getDashboardData } from "@/lib/data/dashboard";

export default async function DashboardPage() {
  const data = await getDashboardData();

  if (!data) {
    return (
      <AppShell title="Übersicht">
        <p className="text-muted-foreground">Bitte melden Sie sich an.</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Übersicht">
      <div className="space-y-6">
        <Greeting firstName={data.firstName} />
        <AlertBanner alerts={data.alerts} />
        <PropertyCards properties={data.properties} />
        <UpcomingEvents events={data.upcomingEvents} />
      </div>
    </AppShell>
  );
}
