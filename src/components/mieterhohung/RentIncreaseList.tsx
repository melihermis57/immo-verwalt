"use client";

import { useState } from "react";
import { TrendingUp, Trash2, History } from "lucide-react";
import { updateRentIncreaseStatus, deleteRentIncrease } from "@/app/mieterhohung/actions";
import { GenerateLetterButton } from "./GenerateLetterButton";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

type RentIncrease = {
  id: string;
  old_rent: number;
  new_rent: number;
  increase_date: string;
  legal_basis: string | null;
  status: string;
  units: {
    name: string;
    properties: { name: string };
  };
  tenants: {
    first_name: string;
    last_name: string;
  };
};

const statusLabels: Record<string, string> = {
  planned: "Geplant",
  sent: "Gesendet",
  accepted: "Akzeptiert",
  rejected: "Abgelehnt",
  historical: "Historisch",
};

const statusColors: Record<string, string> = {
  planned: "bg-blue-100 text-blue-800",
  sent: "bg-warning/10 text-warning",
  accepted: "bg-success/10 text-success",
  rejected: "bg-urgent/10 text-urgent",
  historical: "bg-muted text-muted-foreground",
};

const nextStatus: Record<string, string> = {
  planned: "sent",
  sent: "accepted",
};

const nextStatusLabel: Record<string, string> = {
  planned: "Als gesendet markieren",
  sent: "Als akzeptiert markieren",
};

const legalBasisLabels: Record<string, string> = {
  mietspiegel: "Mietspiegel",
  gutachten: "Gutachten",
  vergleichswohnungen: "Vergleichswohnungen",
  modernisierung: "Modernisierung",
};

export function RentIncreaseList({ increases, ownerName = "Eigentümer" }: { increases: RentIncrease[]; ownerName?: string }) {
  const activeIncreases = increases.filter((ri) => ri.status !== "historical");
  const historicalIncreases = increases.filter((ri) => ri.status === "historical");

  if (increases.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <TrendingUp className="mx-auto mb-2 h-8 w-8" />
        <p>Noch keine Mieterhöhungen geplant.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activeIncreases.length === 0 && historicalIncreases.length > 0 && (
        <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
          <TrendingUp className="mx-auto mb-2 h-8 w-8" />
          <p>Keine aktiven Mieterhöhungen. Nur historische Einträge vorhanden.</p>
        </div>
      )}

      {activeIncreases.map((ri) => (
        <RentIncreaseCard key={ri.id} ri={ri} ownerName={ownerName} />
      ))}

      {historicalIncreases.length > 0 && (
        <HistoricalSection increases={historicalIncreases} />
      )}
    </div>
  );
}

/** W7: Collapsible section for historical rent increases */
function HistoricalSection({ increases }: { increases: RentIncrease[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-4 rounded-xl border border-border">
      <button
        onClick={() => setOpen(!open)}
        className="flex min-h-[48px] w-full items-center gap-2 rounded-xl px-4 py-3 text-left text-base font-semibold text-muted-foreground hover:bg-muted/50"
        aria-expanded={open}
      >
        <History className="h-5 w-5" />
        Historische Erhöhungen ({increases.length})
        <span className="ml-auto">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-border p-4">
          {increases.map((ri) => (
            <HistoricalCard key={ri.id} ri={ri} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Read-only historical entry with delete */
function HistoricalCard({ ri }: { ri: RentIncrease }) {
  const [loading, setLoading] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const increase = ri.new_rent - ri.old_rent;
  const percent = ri.old_rent > 0 ? ((increase / ri.old_rent) * 100).toFixed(1) : "0.0";

  async function handleDelete() {
    setLoading(true);
    try {
      await deleteRentIncrease(ri.id);
      setShowDeleteDialog(false);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center justify-between rounded-lg bg-muted/50 p-3">
      <div className="min-w-0 flex-1">
        <p className="text-base font-medium">
          {ri.units.properties.name} — {ri.units.name}
        </p>
        <p className="text-sm text-muted-foreground">
          {ri.tenants.first_name} {ri.tenants.last_name} | {ri.old_rent} € → {ri.new_rent} € (+{increase.toFixed(0)} €, {percent}%)
        </p>
        <p className="text-sm text-muted-foreground">
          Ab {new Date(ri.increase_date).toLocaleDateString("de-DE")}
          {ri.legal_basis && ` | ${legalBasisLabels[ri.legal_basis] ?? ri.legal_basis}`}
        </p>
      </div>
      <button
        onClick={() => setShowDeleteDialog(true)}
        disabled={loading}
        className="ml-2 flex min-h-[48px] min-w-[48px] items-center justify-center text-muted-foreground hover:text-urgent"
        title="Löschen"
        aria-label="Historische Mieterhöhung löschen"
      >
        <Trash2 className="h-5 w-5" />
      </button>
      <ConfirmDialog
        open={showDeleteDialog}
        title="Historische Mieterhöhung löschen?"
        message="Dieser historische Eintrag wird dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden."
        loading={loading}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteDialog(false)}
      />
    </div>
  );
}

function RentIncreaseCard({ ri, ownerName }: { ri: RentIncrease; ownerName: string }) {
  const [loading, setLoading] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const increase = ri.new_rent - ri.old_rent;
  const percent = ri.old_rent > 0 ? ((increase / ri.old_rent) * 100).toFixed(1) : "0.0";

  // E15: Check if accepted increase has a future date
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const increaseDate = new Date(ri.increase_date);
  const isFutureAccepted = ri.status === "accepted" && increaseDate > today;

  async function handleStatusChange() {
    const next = nextStatus[ri.status];
    if (!next) return;
    setLoading(true);
    try {
      await updateRentIncreaseStatus(ri.id, next);
    } finally {
      setLoading(false);
    }
  }

  async function handleReject() {
    setLoading(true);
    try {
      await updateRentIncreaseStatus(ri.id, "rejected");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    setLoading(true);
    try {
      await deleteRentIncrease(ri.id);
      setShowDeleteDialog(false);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-semibold">{ri.units.properties.name} — {ri.units.name}</p>
          <p className="text-base text-muted-foreground">
            {ri.tenants.first_name} {ri.tenants.last_name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-sm font-medium ${statusColors[ri.status] ?? ""}`}>
            {statusLabels[ri.status] ?? ri.status}
          </span>
          <button
            onClick={() => setShowDeleteDialog(true)}
            disabled={loading}
            className="flex min-h-[48px] min-w-[48px] items-center justify-center text-muted-foreground hover:text-urgent"
            title="Löschen"
            aria-label="Mieterhöhung löschen"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-muted p-2">
          <p className="text-sm text-muted-foreground">Aktuelle Miete</p>
          <p className="font-semibold">{ri.old_rent} €</p>
        </div>
        <div className="rounded-lg bg-muted p-2">
          <p className="text-sm text-muted-foreground">Neue Miete</p>
          <p className="font-semibold text-success">{ri.new_rent} €</p>
        </div>
        <div className="rounded-lg bg-muted p-2">
          <p className="text-sm text-muted-foreground">Erhöhung</p>
          <p className="font-semibold">+{increase.toFixed(0)} € ({percent}%)</p>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-base text-muted-foreground">
        <span>Ab {new Date(ri.increase_date).toLocaleDateString("de-DE")}</span>
        {ri.legal_basis && <span>{legalBasisLabels[ri.legal_basis] ?? ri.legal_basis}</span>}
      </div>

      {/* E15: Future-date hint for accepted increases */}
      {isFutureAccepted && (
        <p className="mt-2 text-base italic text-muted-foreground">
          Neue Miete gilt ab {increaseDate.toLocaleDateString("de-DE")}
        </p>
      )}

      <ConfirmDialog
        open={showDeleteDialog}
        title="Mieterhöhung löschen?"
        message="Diese Mieterhöhung wird dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden."
        loading={loading}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteDialog(false)}
      />

      {(ri.status === "planned" || ri.status === "sent") && (
        <div className="mt-3 space-y-2">
          <div className="flex gap-2">
            <button
              onClick={handleStatusChange}
              disabled={loading}
              className="min-h-[48px] flex-1 rounded-lg bg-primary px-3 py-2 text-base font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? "..." : nextStatusLabel[ri.status]}
            </button>
            {ri.status === "sent" && (
              <button
                onClick={handleReject}
                disabled={loading}
                className="min-h-[48px] rounded-lg border border-urgent px-3 py-2 text-base font-medium text-urgent hover:bg-urgent/10 disabled:opacity-50"
              >
                Abgelehnt
              </button>
            )}
          </div>
          {ri.status === "planned" && (
            <GenerateLetterButton
              data={{
                senderName: ownerName,
                tenantName: `${ri.tenants.first_name} ${ri.tenants.last_name}`,
                tenantAddress: ri.units.properties.name,
                propertyAddress: ri.units.properties.name,
                unitName: ri.units.name,
                oldRent: ri.old_rent,
                newRent: ri.new_rent,
                increaseDate: ri.increase_date,
                legalBasis: ri.legal_basis || "mietspiegel",
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
