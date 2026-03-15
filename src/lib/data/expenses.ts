import { createClient } from "@/lib/supabase/server";

export type Expense = {
  id: string;
  title: string;
  amount: number;
  category: string;
  expense_date: string;
  notes: string | null;
  is_recoverable: boolean;
  receipt_path: string | null;
  property_id: string | null;
  property?: { name: string } | null;
};

export type ExpenseSummary = {
  totalExpenses: number;
  recoverableTotal: number;
  nonRecoverableTotal: number;
  expenses: Expense[];
  byCategory: { category: string; total: number }[];
};

export async function getExpenses(year?: number, month?: number): Promise<ExpenseSummary> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { totalExpenses: 0, recoverableTotal: 0, nonRecoverableTotal: 0, expenses: [], byCategory: [] };

  const now = new Date();
  const y = year ?? now.getFullYear();
  const m = month ?? now.getMonth() + 1;

  const startDate = `${y}-${String(m).padStart(2, "0")}-01`;
  const endMonth = m === 12 ? 1 : m + 1;
  const endYear = m === 12 ? y + 1 : y;
  const endDate = `${endYear}-${String(endMonth).padStart(2, "0")}-01`;

  const { data: expenses } = await supabase
    .from("expenses")
    .select("id, title, amount, category, expense_date, notes, is_recoverable, receipt_path, property_id, property:properties(name)")
    .eq("owner_id", user.id)
    .gte("expense_date", startDate)
    .lt("expense_date", endDate)
    .order("expense_date", { ascending: false });

  if (!expenses) return { totalExpenses: 0, recoverableTotal: 0, nonRecoverableTotal: 0, expenses: [], byCategory: [] };

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const recoverableTotal = expenses.filter(e => e.is_recoverable).reduce((sum, e) => sum + e.amount, 0);
  const nonRecoverableTotal = totalExpenses - recoverableTotal;

  // Group by category
  const catMap = new Map<string, number>();
  for (const e of expenses) {
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount);
  }
  const byCategory = Array.from(catMap.entries())
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  return {
    totalExpenses,
    recoverableTotal,
    nonRecoverableTotal,
    expenses: expenses as Expense[],
    byCategory,
  };
}
