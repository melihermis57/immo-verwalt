"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addExpense } from "@/app/finanzen/actions";
import { useToast } from "@/components/shared/Toast";
import { CategoryGrid } from "@/components/finanzen/CategoryGrid";
import { ReceiptUpload } from "@/components/finanzen/ReceiptUpload";
import type { ExpenseCategory } from "@/types/database";

type Property = { id: string; name: string };

export function AddExpenseDialog({ properties, userId }: { properties: Property[]; userId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<ExpenseCategory>("repair");
  const [isRecoverable, setIsRecoverable] = useState(false);
  const [receiptPath, setReceiptPath] = useState("");
  const { showToast } = useToast();

  function handleCategoryChange(cat: ExpenseCategory, defaultRecoverable: boolean) {
    setCategory(cat);
    setIsRecoverable(defaultRecoverable);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const formData = new FormData(e.currentTarget);
      await addExpense(formData);
      setOpen(false);
      setCategory("repair");
      setIsRecoverable(false);
      setReceiptPath("");
      showToast("Ausgabe wurde hinzugefügt");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fehler beim Speichern", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline" className="w-full min-h-[48px]">
        <Plus className="mr-2 h-5 w-5" />
        Ausgabe erfassen
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Neue Ausgabe"
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
        >
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Neue Ausgabe</h2>
              <button
                onClick={() => setOpen(false)}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center"
                aria-label="Schließen"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <input type="hidden" name="category" value={category} />
              <input type="hidden" name="is_recoverable" value={isRecoverable ? "true" : "false"} />
              <input type="hidden" name="receipt_path" value={receiptPath} />

              <div>
                <Label htmlFor="exp-title" className="text-base font-semibold">
                  Bezeichnung
                </Label>
                <Input
                  id="exp-title"
                  name="title"
                  required
                  placeholder="z.B. Heizungswartung"
                  className="mt-1 min-h-[48px] text-base"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="exp-amount" className="text-base font-semibold">
                    Betrag (€)
                  </Label>
                  <Input
                    id="exp-amount"
                    name="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0,00"
                    className="mt-1 min-h-[48px] text-base"
                  />
                </div>
                <div>
                  <Label htmlFor="exp-date" className="text-base font-semibold">
                    Datum
                  </Label>
                  <Input
                    id="exp-date"
                    name="expense_date"
                    type="date"
                    required
                    defaultValue={new Date().toISOString().slice(0, 10)}
                    className="mt-1 min-h-[48px] text-base"
                  />
                </div>
              </div>

              <div>
                <Label className="text-base font-semibold">Kategorie</Label>
                <div className="mt-1">
                  <CategoryGrid selected={category} onChange={handleCategoryChange} />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
                <Label className="text-base font-semibold">Umlagefähig</Label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isRecoverable}
                  aria-label="Umlagefähig"
                  onClick={() => setIsRecoverable(!isRecoverable)}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                    isRecoverable ? "bg-success" : "bg-muted-foreground/30"
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 rounded-full bg-white shadow-md transition-transform ${
                      isRecoverable ? "translate-x-7" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              <div>
                <Label htmlFor="exp-property" className="text-base font-semibold">
                  Immobilie (optional)
                </Label>
                <select
                  id="exp-property"
                  name="property_id"
                  className="mt-1 w-full min-h-[48px] rounded-lg border border-border bg-background px-3 text-base"
                >
                  <option value="">Keine Zuordnung</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="exp-notes" className="text-base font-semibold">
                  Notizen (optional)
                </Label>
                <Input
                  id="exp-notes"
                  name="notes"
                  placeholder="Zusätzliche Informationen"
                  className="mt-1 min-h-[48px] text-base"
                />
              </div>

              <ReceiptUpload userId={userId} onUpload={setReceiptPath} />

              <Button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] text-base font-semibold"
              >
                {loading ? "Wird gespeichert..." : "Ausgabe speichern"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
