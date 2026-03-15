import type { PropertyFinance } from "@/lib/data/finance";

type Props = {
  properties: PropertyFinance[];
  totalExpenses: number;
  totalIncome: number;
  recoverableTotal: number;
  nonRecoverableTotal: number;
};

export function FinanceChart({ totalExpenses, totalIncome, recoverableTotal, nonRecoverableTotal }: Props) {
  const profit = totalIncome - totalExpenses;
  const maxBar = Math.max(totalIncome, totalExpenses, 1);

  return (
    <div className="rounded-xl border-[1.5px] border-border bg-card p-4">
      <div className="mb-3 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
        ÜBERSICHT DIESEN MONAT
      </div>

      {/* Income vs Expense bars */}
      <div className="space-y-3">
        <div>
          <div className="mb-1 flex items-center justify-between text-[0.9rem]">
            <span className="font-medium">Einnahmen</span>
            <span className="font-bold text-success">
              {totalIncome.toLocaleString("de-DE")} €
            </span>
          </div>
          <div className="h-6 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-success transition-all duration-500"
              style={{ width: `${(totalIncome / maxBar) * 100}%` }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[0.9rem]">
            <span className="font-medium">Ausgaben</span>
            <span className="font-bold text-urgent">
              {totalExpenses.toLocaleString("de-DE")} €
            </span>
          </div>
          <div className="h-6 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-urgent transition-all duration-500"
              style={{ width: `${(totalExpenses / maxBar) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Profit line */}
      <div className="mt-4 flex items-center justify-between rounded-lg bg-muted p-3">
        <span className="font-semibold">Gewinn / Verlust</span>
        <span className={`text-[1.2rem] font-extrabold ${profit >= 0 ? "text-success" : "text-urgent"}`}>
          {profit >= 0 ? "+" : ""}{profit.toLocaleString("de-DE")} €
        </span>
      </div>

      {/* Umlagefähig split */}
      {totalExpenses > 0 && (
        <div className="mt-3 flex gap-2">
          <div className="flex-1 rounded-lg bg-success/10 px-3 py-2 text-center">
            <div className="text-[0.8rem] text-success font-medium">Umlagefähig</div>
            <div className="text-base font-bold text-success">{recoverableTotal.toLocaleString("de-DE")} €</div>
          </div>
          <div className="flex-1 rounded-lg bg-muted px-3 py-2 text-center">
            <div className="text-[0.8rem] text-muted-foreground font-medium">Nicht umlagef.</div>
            <div className="text-base font-bold text-muted-foreground">{nonRecoverableTotal.toLocaleString("de-DE")} €</div>
          </div>
        </div>
      )}
    </div>
  );
}
