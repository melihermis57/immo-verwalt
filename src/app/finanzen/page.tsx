import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { FinanceChart } from "@/components/finanzen/FinanceChart";
import { ExportButton } from "@/components/finanzen/ExportButton";
import { AddExpenseDialog } from "@/components/finanzen/AddExpenseDialog";
import { InvoiceUploadDialog } from "@/components/finanzen/InvoiceUploadDialog";
import { ExpenseList } from "@/components/finanzen/ExpenseList";
import { ExpenseMonthSelector } from "@/components/finanzen/ExpenseMonthSelector";
import { getFinanceData } from "@/lib/data/finance";
import { getExpenses } from "@/lib/data/expenses";
import { createClient } from "@/lib/supabase/server";

export default async function FinanzenPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const rawYear = Number(params.year ?? now.getFullYear());
  const rawMonth = Number(params.month ?? now.getMonth() + 1);
  const year = isNaN(rawYear) ? now.getFullYear() : rawYear;
  const month = isNaN(rawMonth) || rawMonth < 1 || rawMonth > 12 ? now.getMonth() + 1 : rawMonth;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [financeData, expenseData, propertiesRes] = await Promise.all([
    getFinanceData(),
    getExpenses(year, month),
    user
      ? supabase.from("properties").select("id, name").eq("owner_id", user.id).order("name")
      : Promise.resolve({ data: null }),
  ]);

  const properties = (propertiesRes.data ?? []) as { id: string; name: string }[];

  return (
    <AppShell title="Finanzen">
      <div className="space-y-4">
        <Suspense fallback={<div className="h-[52px] animate-pulse rounded-xl bg-muted" />}>
          <ExpenseMonthSelector />
        </Suspense>

        <FinanceChart
          totalIncome={financeData.totalMonthlyRent}
          totalExpenses={expenseData.totalExpenses}
          recoverableTotal={expenseData.recoverableTotal}
          nonRecoverableTotal={expenseData.nonRecoverableTotal}
        />

        <div className="flex flex-col gap-2 sm:flex-row">
          <InvoiceUploadDialog properties={properties} userId={user?.id ?? ""} />
          <AddExpenseDialog properties={properties} userId={user?.id ?? ""} />
        </div>

        <ExpenseList expenses={expenseData.expenses} properties={properties} userId={user?.id ?? ""} />

        <ExportButton data={financeData} />
      </div>
    </AppShell>
  );
}
