"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Home, Building2, FolderOpen, Calendar, TrendingUp } from "lucide-react";

const navItems = [
  { href: "/", label: "Übersicht", icon: Home },
  { href: "/immobilien", label: "Immobilien", icon: Building2 },
  { href: "/mieterhohung", label: "Miete", icon: TrendingUp },
  { href: "/dokumente", label: "Dokumente", icon: FolderOpen },
  { href: "/kalender", label: "Termine", icon: Calendar },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-10 flex h-[72px] items-center justify-around border-t border-border bg-white">
      {navItems.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-1 px-3 text-sm transition-colors",
              isActive
                ? "font-semibold text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-6 w-6" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
