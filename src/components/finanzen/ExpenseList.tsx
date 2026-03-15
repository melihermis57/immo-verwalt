"use client";

import { useState } from "react";
import { Receipt, Trash2 } from "lucide-react";
import { deleteExpense } from "@/app/finanzen/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useToast } from "@/components/shared/Toast";
import { EditExpenseDialog } from "@/components/finanzen/EditExpenseDialog";
import type { Expense } from "@/lib/data/expenses";

const categoryLabels: Record<string, string> = {
  repair: "Reparatur",
  insurance: "Versicherung",
  tax: "Steuer",
  management: "Verwaltung",
  maintenance: "Instandhaltung",
  utilities: "Nebenkosten",
  energy: "Heizung & Energie",
  financing: "Zinsen & Kredit",
  other: "Sonstiges",
};

type Property = { id: string; name: string };

function ExpenseCard({ expense, properties, userId }: { expense: Expense; properties: Property[]; userId: string }) {
  const [showDelete, setShowDelete] = useState(false);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  async function handleDelete() {
    setLoading(true);
    try {
      await deleteExpense(expense.id);
      setShowDelete(false);
      showToast("Ausgabe wurde gelöscht");
    } catch {
      showToast("Fehler beim Löschen", "error");
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
      <Receipt className="h-5 w-5 shrink-0 text-urgent" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{expense.title}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <span className="rounded bg-muted px-1.5 py-0.5 text-sm">
            {categoryLabels[expense.category] ?? expense.category}
          </span>
          <span className={`rounded px-1.5 py-0.5 text-sm font-medium ${
            expense.is_recoverable
              ? "bg-success/15 text-success"
              : "bg-muted text-muted-foreground"
          }`}>
            {expense.is_recoverable ? "Umlagefähig" : "Nicht umlagef."}
          </span>
          <span>{new Date(expense.expense_date).toLocaleDateString("de-DE")}</span>
          {expense.property?.name && <span>• {expense.property.name}</span>}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <span className="font-bold text-urgent">-{expense.amount.toLocaleString("de-DE")} €</span>
      </div>
      <EditExpenseDialog expense={expense} properties={properties} userId={userId} />
      <button
        onClick={() => setShowDelete(true)}
        className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center text-muted-foreground hover:text-urgent"
        title="Löschen"
        aria-label="Ausgabe löschen"
      >
        <Trash2 className="h-5 w-5" />
      </button>
      <ConfirmDialog
        open={showDelete}
        title="Ausgabe löschen?"
        message={`„${expense.title}" wird dauerhaft gelöscht.`}
        loading={loading}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </div>
  );
}

export function ExpenseList({ expenses, properties, userId }: { expenses: Expense[]; properties: Property[]; userId: string }) {
  if (expenses.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-6 text-center text-muted-foreground">
        <Receipt className="mx-auto mb-2 h-8 w-8" />
        <p>Keine Ausgaben in diesem Monat.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {expenses.map((e) => (
        <ExpenseCard key={e.id} expense={e} properties={properties} userId={userId} />
      ))}
    </div>
  );
}
