"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteProperty, deleteUnit, deleteTenant } from "@/app/immobilien/actions";

function ConfirmDeleteButton({
  onConfirm,
  size = "sm",
}: {
  onConfirm: () => Promise<void>;
  size?: "sm" | "icon";
}) {
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setLoading(true);
    try {
      await onConfirm();
    } catch {
      setLoading(false);
      setConfirming(false);
    }
  }

  if (confirming) {
    return (
      <span className="flex items-center gap-1">
        <button
          onClick={handleClick}
          disabled={loading}
          className="min-h-[36px] rounded-lg bg-urgent px-2 py-1 text-xs font-medium text-white"
        >
          {loading ? "..." : "Ja, löschen"}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="min-h-[36px] rounded-lg border border-border px-2 py-1 text-xs"
        >
          Nein
        </button>
      </span>
    );
  }

  return (
    <button
      onClick={handleClick}
      className={`flex items-center justify-center text-muted-foreground hover:text-urgent ${size === "icon" ? "min-h-[36px] min-w-[36px]" : "min-h-[36px] gap-1 rounded-lg px-2 py-1 text-xs"}`}
      title="Löschen"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

export function DeletePropertyButton({ propertyId }: { propertyId: string }) {
  return <ConfirmDeleteButton onConfirm={() => deleteProperty(propertyId)} />;
}

export function DeleteUnitButton({ unitId, propertyId }: { unitId: string; propertyId: string }) {
  return <ConfirmDeleteButton onConfirm={() => deleteUnit(unitId, propertyId)} size="icon" />;
}

export function DeleteTenantButton({ tenantId, propertyId }: { tenantId: string; propertyId: string }) {
  return <ConfirmDeleteButton onConfirm={() => deleteTenant(tenantId, propertyId)} size="icon" />;
}
