import { AppShell } from "@/components/layout/AppShell";
import { DashboardSkeleton } from "@/components/shared/Skeleton";

export default function Loading() {
  return (
    <AppShell title="Übersicht">
      <DashboardSkeleton />
    </AppShell>
  );
}
