import { AppShell } from "@/components/layout/AppShell";
import { ListSkeleton } from "@/components/shared/Skeleton";

export default function Loading() {
  return (
    <AppShell title="Termine">
      <ListSkeleton count={4} />
    </AppShell>
  );
}
