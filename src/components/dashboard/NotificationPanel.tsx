"use client";

import Link from "next/link";
import type { Notification } from "@/lib/data/notifications";
import { FileText, Home, TrendingUp, Calendar } from "lucide-react";

const typeIcons: Record<Notification["type"], typeof FileText> = {
  contract_expiry: FileText,
  vacancy: Home,
  rent_increase: TrendingUp,
  event: Calendar,
};

const urgencyBg: Record<Notification["urgency"], string> = {
  urgent: "bg-urgent/5",
  warning: "bg-warning/5",
};

export function NotificationPanel({
  notifications,
  onClose,
}: {
  notifications: Notification[];
  onClose: () => void;
}) {
  return (
    <div
      className="absolute right-0 top-full z-50 mt-2 w-[340px] overflow-hidden rounded-xl border-[1.5px] border-border bg-card shadow-lg"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="font-bold">Benachrichtigungen</span>
        <button
          onClick={onClose}
          className="text-[0.9rem] font-medium text-primary hover:underline"
        >
          Alle gelesen
        </button>
      </div>

      {notifications.length === 0 ? (
        <div className="px-4 py-6 text-center text-muted-foreground">
          Keine neuen Benachrichtigungen
        </div>
      ) : (
        <div className="max-h-[360px] overflow-y-auto">
          {notifications.map((n) => {
            const Icon = typeIcons[n.type];
            return (
              <Link
                key={n.id}
                href={n.link}
                onClick={onClose}
                className={`flex items-start gap-3 border-b border-border px-4 py-3 transition-colors hover:bg-muted/50 ${urgencyBg[n.urgency]}`}
              >
                <div className="mt-0.5 flex-shrink-0">
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[0.95rem]">{n.title}</div>
                  <div className="text-[0.85rem] text-muted-foreground">
                    {n.message}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
