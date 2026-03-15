import { AppShell } from "@/components/layout/AppShell";
import { ListSkeleton } from "@/components/shared/Skeleton";

export default function Loading() {
  return (
    <AppShell title="Dokumente">
      <ListSkeleton count={5} />
    </AppShell>
  );
}
