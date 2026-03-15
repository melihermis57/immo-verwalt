import { Header } from "./Header";
import { BottomNav } from "./BottomNav";
import type { Notification } from "@/lib/data/notifications";

interface AppShellProps {
  title: string;
  children: React.ReactNode;
  showPortfolio?: boolean;
  userName?: string;
  notifications?: Notification[];
}

export function AppShell({
  title,
  children,
  showPortfolio,
  userName,
  notifications,
}: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header
        title={title}
        showPortfolio={showPortfolio}
        userName={userName}
        notifications={notifications}
      />
      <main className="mx-auto w-full max-w-[768px] flex-1 px-4 pb-[88px] pt-6">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
