"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteProperty, deleteUnit, deleteTenant } from "@/app/immobilien/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

function DeleteButton({
  onConfirm,
  dialogTitle,
  dialogMessage,
}: {
  onConfirm: () => Promise<void>;
  dialogTitle: string;
  dialogMessage: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-urgent"
        title="Löschen"
      >
        <Trash2 className="h-5 w-5" />
      </button>
      <ConfirmDialog
        open={open}
        title={dialogTitle}
        message={dialogMessage}
        loading={loading}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

export function DeletePropertyButton({ propertyId }: { propertyId: string }) {
  return (
    <DeleteButton
      onConfirm={() => deleteProperty(propertyId)}
      dialogTitle="Immobilie löschen?"
      dialogMessage="Alle zugehörigen Einheiten, Mieter und Dokumente werden ebenfalls gelöscht. Diese Aktion kann nicht rückgängig gemacht werden."
    />
  );
}

export function DeleteUnitButton({ unitId, propertyId }: { unitId: string; propertyId: string }) {
  return (
    <DeleteButton
      onConfirm={() => deleteUnit(unitId, propertyId)}
      dialogTitle="Einheit löschen?"
      dialogMessage="Alle zugehörigen Mieterdaten werden ebenfalls gelöscht. Diese Aktion kann nicht rückgängig gemacht werden."
    />
  );
}

export function DeleteTenantButton({ tenantId, propertyId }: { tenantId: string; propertyId: string }) {
  return (
    <DeleteButton
      onConfirm={() => deleteTenant(tenantId, propertyId)}
      dialogTitle="Mieter entfernen?"
      dialogMessage="Die Mieterdaten werden dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden."
    />
  );
}
