import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { AttentionItem } from "@/lib/data/dashboard";

type PropertyRowProps = {
  id: string;
  name: string;
  type: string;
  city: string;
  totalRent: number;
  occupied: number;
  totalUnits: number;
  attentionItems: AttentionItem[];
};

function getStatus(
  attentionItems: AttentionItem[]
): "green" | "yellow" | "red" {
  if (attentionItems.length === 0) return "green";
  const hasUrgent = attentionItems.some(
    (a) => a.type === "contract_expiry" || a.type === "rent_increase"
  );
  return hasUrgent ? "red" : "yellow";
}

const statusDotColor = {
  green: "bg-success",
  yellow: "bg-warning",
  red: "bg-urgent",
};

const statusBorderColor = {
  green: "",
  yellow: "border-l-[4px] border-l-warning",
  red: "border-l-[4px] border-l-urgent",
};

const badgeStyle = {
  yellow:
    "bg-warning/10 text-warning text-[0.75rem] font-bold px-1.5 py-0.5 rounded-full",
  red: "bg-urgent/10 text-urgent text-[0.75rem] font-bold px-1.5 py-0.5 rounded-full",
};

const typeLabels: Record<string, string> = {
  apartment: "Wohnung",
  house: "Einfamilienhaus",
  multi_family: "Mehrfamilienhaus",
  commercial: "Gewerbe",
};

export function PropertyRow(props: PropertyRowProps) {
  const status = getStatus(props.attentionItems);

  return (
    <Link
      href={`/immobilien/${props.id}`}
      className={`flex items-center gap-3 rounded-xl border-[1.5px] border-border bg-card px-3.5 py-3 transition-shadow hover:shadow-md ${statusBorderColor[status]}`}
    >
      {/* Status dot */}
      <div
        className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${statusDotColor[status]}`}
      />

      {/* Name + Type */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[1rem] leading-tight">
            {props.name}
          </span>
          {props.attentionItems.length > 0 && (
            <span
              className={
                status === "red" ? badgeStyle.red : badgeStyle.yellow
              }
            >
              {status === "red" ? "❗" : "⚠"} {props.attentionItems.length}
            </span>
          )}
        </div>
        <div className="text-[0.85rem] text-muted-foreground">
          {typeLabels[props.type] || props.type} · {props.city}
        </div>
      </div>

      {/* Rent + Occupancy */}
      <div className="flex-shrink-0 text-right">
        <div className="font-bold text-[1rem]">
          {props.totalRent.toLocaleString("de-DE")}€
        </div>
        <div
          className={`text-[0.85rem] font-semibold ${
            props.occupied === props.totalUnits
              ? "text-success"
              : "text-warning"
          }`}
        >
          {props.occupied}/{props.totalUnits}
        </div>
      </div>

      {/* Chevron */}
      <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground/50" />
    </Link>
  );
}
