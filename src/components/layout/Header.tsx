import Link from "next/link";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { HeaderSearch } from "@/components/search/HeaderSearch";
import type { Notification } from "@/lib/data/notifications";

interface HeaderProps {
  title: string;
  showPortfolio?: boolean;
  userName?: string;
  notifications?: Notification[];
}

export function Header({
  title,
  showPortfolio,
  userName,
  notifications,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-10 flex h-[56px] items-center justify-between bg-white px-4 shadow-sm">
      {showPortfolio && userName ? (
        <Link href="/einstellungen" className="transition-opacity hover:opacity-70">
          <div className="text-[0.8rem] font-medium tracking-widest text-muted-foreground">
            PORTFOLIO
          </div>
          <div className="text-xl font-extrabold text-foreground">
            {userName}
          </div>
        </Link>
      ) : (
        <h1 className="text-xl font-bold text-foreground">{title}</h1>
      )}

      <div className="flex items-center gap-2">
        <HeaderSearch />
        {notifications && <NotificationBell notifications={notifications} />}
      </div>
    </header>
  );
}
