import { AppShell } from "@/components/layout/AppShell";
import { ListSkeleton } from "@/components/shared/Skeleton";

export default function Loading() {
  return (
    <AppShell title="Immobilien">
      <ListSkeleton count={4} />
    </AppShell>
  );
}
