# Runde 4: Finanzen-Seite vereinfachen + Expense Enhancements

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplify the Finanzen page to a focused money dashboard, add 9-category tile grid with umlagefähig toggle, month navigation, and edit functionality for expenses.

**Architecture:** Gut the current Finanzen page: remove FinanceOverview, VacancyWarning, RentIncrease components. Keep only FinanceChart (simplified) + ExpenseMonthSelector + ExpenseList. Replace category dropdown with 2-column tile grid. Add `is_recoverable` boolean to expenses. Add `updateExpense` server action. Move export to small icon button.

**Tech Stack:** Next.js 16 App Router, Supabase PostgreSQL, Tailwind CSS, TypeScript

---

## File Structure

| File | Action | Responsibility |
|------|--------|---------------|
| `supabase/migrations/002_expense_enhancements.sql` | Create | Create `expense_category` enum + `expenses` table + `is_recoverable` column |
| `src/types/database.ts:6` | Modify | Add `energy` + `financing` to ExpenseCategory, add `is_recoverable` to expense types |
| `src/components/finanzen/CategoryGrid.tsx` | Create | 2-column tile grid for 9 expense categories |
| `src/components/finanzen/ExpenseMonthSelector.tsx` | Create | ← Month → navigation for `/finanzen` |
| `src/components/finanzen/EditExpenseDialog.tsx` | Create | Edit dialog with CategoryGrid + umlagefähig toggle |
| `src/components/finanzen/AddExpenseDialog.tsx` | Modify | Replace dropdown with CategoryGrid, add umlagefähig toggle |
| `src/components/finanzen/ExpenseList.tsx` | Modify | Add edit button, umlagefähig badges, pass properties |
| `src/components/finanzen/FinanceChart.tsx` | Modify | Add umlagefähig split display |
| `src/components/finanzen/ExportButton.tsx` | Modify | Make compact (icon-only style, not two large buttons) |
| `src/app/finanzen/actions.ts` | Modify | Add `energy`+`financing` to validCategories, add `is_recoverable`, add `updateExpense` |
| `src/lib/data/expenses.ts` | Modify | Add `is_recoverable` + `property_id` to Expense type, add recoverable totals |
| `src/app/finanzen/page.tsx` | Modify | Simplify: remove FinanceOverview, VacancyWarning, RentIncrease. Add month nav + searchParams |

---

## Chunk 1: Database & Types

### Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/002_expense_enhancements.sql`

- [ ] **Step 1: Create the migration file**

```sql
-- Create expense_category enum (not in 001_initial_schema.sql)
DO $$ BEGIN
  CREATE TYPE expense_category AS ENUM (
    'repair', 'insurance', 'tax', 'management', 'maintenance',
    'utilities', 'energy', 'financing', 'other'
  );
EXCEPTION WHEN duplicate_object THEN
  -- Enum already exists, add new values
  ALTER TYPE expense_category ADD VALUE IF NOT EXISTS 'energy';
  ALTER TYPE expense_category ADD VALUE IF NOT EXISTS 'financing';
END $$;

-- Create expenses table if not exists
CREATE TABLE IF NOT EXISTS expenses (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  property_id uuid REFERENCES properties(id) ON DELETE SET NULL,
  category expense_category NOT NULL,
  title text NOT NULL,
  amount decimal NOT NULL,
  expense_date date NOT NULL,
  notes text,
  is_recoverable boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Add is_recoverable if table already exists without it
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS is_recoverable boolean DEFAULT false NOT NULL;

-- RLS
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Users can CRUD own expenses" ON expenses FOR ALL USING (auth.uid() = owner_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Set sensible defaults for existing rows
UPDATE expenses SET is_recoverable = true WHERE category IN ('utilities', 'energy', 'tax', 'insurance', 'maintenance');
UPDATE expenses SET is_recoverable = false WHERE category IN ('repair', 'management', 'financing', 'other');
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/002_expense_enhancements.sql
git commit -m "chore: migration for expenses table with is_recoverable and 9 categories"
```

### Task 2: Update TypeScript Types

**Files:**
- Modify: `src/types/database.ts:6` — add `energy` + `financing`
- Modify: `src/types/database.ts:356-401` — add `is_recoverable`

- [ ] **Step 1: Update ExpenseCategory type**

```ts
export type ExpenseCategory = "repair" | "insurance" | "tax" | "management" | "maintenance" | "utilities" | "energy" | "financing" | "other";
```

- [ ] **Step 2: Add is_recoverable to expenses table types**

Row: add `is_recoverable: boolean;`
Insert: add `is_recoverable?: boolean;`
Update: add `is_recoverable?: boolean;`

- [ ] **Step 3: Verify build passes**

- [ ] **Step 4: Commit**

```bash
git add src/types/database.ts
git commit -m "feat: add energy+financing categories and is_recoverable to expense types"
```

---

## Chunk 2: Category Grid + Month Selector

### Task 3: Create CategoryGrid

**Files:**
- Create: `src/components/finanzen/CategoryGrid.tsx`

- [ ] **Step 1: Create the component**

```tsx
"use client";

import type { ExpenseCategory } from "@/types/database";

type CategoryDef = {
  value: ExpenseCategory;
  label: string;
  icon: string;
  defaultRecoverable: boolean;
};

export const CATEGORIES: CategoryDef[] = [
  { value: "repair", label: "Reparaturen", icon: "🔧", defaultRecoverable: false },
  { value: "insurance", label: "Versicherungen", icon: "🛡️", defaultRecoverable: true },
  { value: "tax", label: "Grundsteuer", icon: "🏛️", defaultRecoverable: true },
  { value: "energy", label: "Heizung & Energie", icon: "🔥", defaultRecoverable: true },
  { value: "utilities", label: "Wasser & Entsorgung", icon: "💧", defaultRecoverable: true },
  { value: "maintenance", label: "Haus & Garten", icon: "🏡", defaultRecoverable: true },
  { value: "management", label: "Verwaltung", icon: "📊", defaultRecoverable: false },
  { value: "financing", label: "Zinsen & Kredit", icon: "💰", defaultRecoverable: false },
  { value: "other", label: "Sonstiges", icon: "📋", defaultRecoverable: false },
];

type Props = {
  selected: ExpenseCategory;
  onChange: (cat: ExpenseCategory, defaultRecoverable: boolean) => void;
};

export function CategoryGrid({ selected, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {CATEGORIES.map((cat) => (
        <button
          key={cat.value}
          type="button"
          onClick={() => onChange(cat.value, cat.defaultRecoverable)}
          className={`flex min-h-[56px] items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition-all ${
            selected === cat.value
              ? "border-primary bg-primary/5 shadow-sm"
              : "border-border hover:border-primary/40 hover:bg-muted"
          }`}
          aria-pressed={selected === cat.value}
          aria-label={cat.label}
        >
          <span className="text-[1.3rem]" aria-hidden="true">{cat.icon}</span>
          <span className="text-base font-medium leading-tight">{cat.label}</span>
        </button>
      ))}
    </div>
  );
}
```

Note: `text-base` (16px) used for labels — meets 16pt minimum. 9 tiles = 5 rows in 2-col grid, last row has 1 tile spanning left column.

- [ ] **Step 2: Commit**

```bash
git add src/components/finanzen/CategoryGrid.tsx
git commit -m "feat: add 9-category tile grid component"
```

### Task 4: Create ExpenseMonthSelector

**Files:**
- Create: `src/components/finanzen/ExpenseMonthSelector.tsx`

- [ ] **Step 1: Create the component**

Same pattern as `src/components/kalender/MonthSelector.tsx` but navigates to `/finanzen?year=X&month=Y`.

```tsx
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

const monthNames = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

export function ExpenseMonthSelector() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const now = new Date();
  const rawYear = Number(searchParams.get("year") ?? now.getFullYear());
  const rawMonth = Number(searchParams.get("month") ?? now.getMonth() + 1);
  const year = isNaN(rawYear) ? now.getFullYear() : rawYear;
  const month = isNaN(rawMonth) || rawMonth < 1 || rawMonth > 12 ? now.getMonth() + 1 : rawMonth;

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;

  function navigate(dir: -1 | 1) {
    let newMonth = month + dir;
    let newYear = year;
    if (newMonth < 1) { newMonth = 12; newYear--; }
    if (newMonth > 12) { newMonth = 1; newYear++; }
    router.push(`/finanzen?year=${newYear}&month=${newMonth}`);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between rounded-xl bg-card p-3 border border-border">
        <button
          onClick={() => navigate(-1)}
          aria-label="Vorheriger Monat"
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <span className="text-lg font-semibold">
          {monthNames[month - 1]} {year}
        </span>
        <button
          onClick={() => navigate(1)}
          aria-label="Nächster Monat"
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>
      {!isCurrentMonth && (
        <button
          onClick={() => router.push("/finanzen")}
          className="w-full min-h-[48px] rounded-lg border-[1.5px] border-primary px-4 py-2 font-semibold text-primary transition-colors hover:bg-primary/5"
        >
          Zurück zu heute
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/finanzen/ExpenseMonthSelector.tsx
git commit -m "feat: add month navigation for expense view"
```

---

## Chunk 3: Server Action + Data Layer Updates

### Task 5: Update Server Actions

**Files:**
- Modify: `src/app/finanzen/actions.ts`

- [ ] **Step 1: Update validCategories**

```ts
const validCategories: ExpenseCategory[] = [
  "repair", "insurance", "tax", "management", "maintenance", "utilities", "energy", "financing", "other",
];
```

- [ ] **Step 2: Add is_recoverable to addExpense**

Read from formData:
```ts
const isRecoverable = formData.get("is_recoverable") === "true";
```
Add to insert: `is_recoverable: isRecoverable`

- [ ] **Step 3: Add updateExpense server action**

```ts
export async function updateExpense(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const id = (formData.get("id") as string)?.trim();
  const title = (formData.get("title") as string)?.trim();
  const amountStr = formData.get("amount") as string;
  const category = formData.get("category") as ExpenseCategory;
  const expenseDate = (formData.get("expense_date") as string)?.trim();
  const propertyId = (formData.get("property_id") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;
  const isRecoverable = formData.get("is_recoverable") === "true";

  if (!id) throw new Error("ID fehlt");
  if (!title) throw new Error("Bezeichnung ist erforderlich");
  if (!amountStr || isNaN(Number(amountStr)) || Number(amountStr) <= 0) {
    throw new Error("Betrag muss größer als 0 sein");
  }
  if (!validCategories.includes(category)) throw new Error("Ungültige Kategorie");
  if (!expenseDate) throw new Error("Datum ist erforderlich");

  if (propertyId) {
    const { data: property } = await supabase
      .from("properties").select("id").eq("id", propertyId).eq("owner_id", user.id).single();
    if (!property) throw new Error("Immobilie nicht gefunden");
  }

  const { error } = await supabase
    .from("expenses")
    .update({
      title, amount: Number(amountStr), category, expense_date: expenseDate,
      property_id: propertyId, notes, is_recoverable: isRecoverable,
    })
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) throw error;
  revalidatePath("/finanzen");
  revalidatePath("/");
}
```

- [ ] **Step 4: Verify build, commit**

```bash
git add src/app/finanzen/actions.ts
git commit -m "feat: add updateExpense action, energy+financing categories, is_recoverable"
```

### Task 6: Update Data Layer

**Files:**
- Modify: `src/lib/data/expenses.ts`

- [ ] **Step 1: Update Expense type — add is_recoverable + property_id**

```ts
export type Expense = {
  id: string;
  title: string;
  amount: number;
  category: string;
  expense_date: string;
  notes: string | null;
  is_recoverable: boolean;
  property_id: string | null;
  property?: { name: string } | null;
};
```

- [ ] **Step 2: Update ExpenseSummary — add recoverable totals**

```ts
export type ExpenseSummary = {
  totalExpenses: number;
  recoverableTotal: number;
  nonRecoverableTotal: number;
  expenses: Expense[];
  byCategory: { category: string; total: number }[];
};
```

- [ ] **Step 3: Update query to include is_recoverable + property_id**

```ts
.select("id, title, amount, category, expense_date, notes, is_recoverable, property_id, property:properties(name)")
```

- [ ] **Step 4: Calculate recoverable totals**

```ts
const recoverableTotal = expenses.filter(e => e.is_recoverable).reduce((sum, e) => sum + e.amount, 0);
const nonRecoverableTotal = totalExpenses - recoverableTotal;
```

Return `recoverableTotal` and `nonRecoverableTotal` in the result.

- [ ] **Step 5: Verify build, commit**

```bash
git add src/lib/data/expenses.ts
git commit -m "feat: add is_recoverable and property_id to expense data layer"
```

---

## Chunk 4: UI Components (Add + Edit + List)

### Task 7: Rewrite AddExpenseDialog with CategoryGrid

**Files:**
- Modify: `src/components/finanzen/AddExpenseDialog.tsx`

- [ ] **Step 1: Replace dropdown with CategoryGrid + umlagefähig toggle**

Key changes:
1. Remove old `categories` array and `<select>` for category
2. Import `CategoryGrid`, `CATEGORIES` from `./CategoryGrid`
3. Add state: `const [category, setCategory] = useState<ExpenseCategory>("repair")`
4. Add state: `const [isRecoverable, setIsRecoverable] = useState(false)`
5. Add hidden inputs: `<input type="hidden" name="category" value={category} />`
   and `<input type="hidden" name="is_recoverable" value={isRecoverable ? "true" : "false"} />`
6. Replace the `<select>` block with:
```tsx
<div>
  <Label className="text-base font-semibold">Kategorie</Label>
  <div className="mt-1">
    <CategoryGrid selected={category} onChange={(cat, defaultRec) => {
      setCategory(cat);
      setIsRecoverable(defaultRec);
    }} />
  </div>
</div>
```
7. Add umlagefähig toggle after CategoryGrid:
```tsx
<div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
  <Label className="text-base font-semibold">Umlagefähig</Label>
  <button
    type="button"
    role="switch"
    aria-checked={isRecoverable}
    onClick={() => setIsRecoverable(!isRecoverable)}
    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
      isRecoverable ? "bg-success" : "bg-muted-foreground/30"
    }`}
  >
    <span className={`inline-block h-6 w-6 rounded-full bg-white shadow-md transition-transform ${
      isRecoverable ? "translate-x-7" : "translate-x-1"
    }`} />
  </button>
</div>
```
8. Add `max-h-[90vh] overflow-y-auto` to the dialog content div (form is now taller)

- [ ] **Step 2: Verify build, commit**

```bash
git add src/components/finanzen/AddExpenseDialog.tsx
git commit -m "feat: replace category dropdown with tile grid, add umlagefähig toggle"
```

### Task 8: Create EditExpenseDialog

**Files:**
- Create: `src/components/finanzen/EditExpenseDialog.tsx`

- [ ] **Step 1: Create the component**

Mirrors AddExpenseDialog but:
- Takes `expense: Expense` + `properties: Property[]` props
- Pre-fills all fields from `expense`
- Has hidden `<input name="id" value={expense.id} />`
- Category state initialized from `expense.category`
- isRecoverable state initialized from `expense.is_recoverable`
- Property select uses `defaultValue={expense.property_id ?? ""}`
- Calls `updateExpense` instead of `addExpense`
- Trigger button: Pencil icon (48x48px) instead of "+" button
- Title: "Ausgabe bearbeiten"
- Success toast: "Ausgabe wurde aktualisiert"
- Uses unique IDs per expense for form fields: `id={`edit-title-${expense.id}`}`

Full component structure same as AddExpenseDialog with CategoryGrid + umlagefähig toggle.

- [ ] **Step 2: Verify build, commit**

```bash
git add src/components/finanzen/EditExpenseDialog.tsx
git commit -m "feat: add EditExpenseDialog with pre-filled CategoryGrid"
```

### Task 9: Update ExpenseList with Edit + Badges

**Files:**
- Modify: `src/components/finanzen/ExpenseList.tsx`

- [ ] **Step 1: Update imports and category labels**

```ts
import { EditExpenseDialog } from "@/components/finanzen/EditExpenseDialog";
```

Add to categoryLabels:
```ts
energy: "Heizung & Energie",
financing: "Zinsen & Kredit",
```

- [ ] **Step 2: Update component props**

```ts
type Property = { id: string; name: string };

function ExpenseCard({ expense, properties }: { expense: Expense; properties: Property[] }) {
```

```ts
export function ExpenseList({ expenses, properties }: { expenses: Expense[]; properties: Property[] }) {
```

- [ ] **Step 3: Add umlagefähig badge after category badge**

```tsx
<span className={`rounded px-1.5 py-0.5 text-[0.8rem] font-medium ${
  expense.is_recoverable
    ? "bg-success/15 text-success"
    : "bg-muted text-muted-foreground"
}`}>
  {expense.is_recoverable ? "Umlagefähig" : "Nicht umlagef."}
</span>
```

- [ ] **Step 4: Add EditExpenseDialog button next to delete**

Before the delete button in ExpenseCard:
```tsx
<EditExpenseDialog expense={expense} properties={properties} />
```

- [ ] **Step 5: Pass properties through to ExpenseCard**

```tsx
{expenses.map((e) => (
  <ExpenseCard key={e.id} expense={e} properties={properties} />
))}
```

- [ ] **Step 6: Verify build, commit**

```bash
git add src/components/finanzen/ExpenseList.tsx
git commit -m "feat: add edit button and umlagefähig badges to expense list"
```

---

## Chunk 5: Simplify Finanzen Page

### Task 10: Simplify FinanceChart — add umlagefähig split

**Files:**
- Modify: `src/components/finanzen/FinanceChart.tsx`

- [ ] **Step 1: Add recoverableTotal and nonRecoverableTotal props**

```ts
type Props = {
  properties: PropertyFinance[];
  totalExpenses: number;
  totalIncome: number;
  recoverableTotal: number;
  nonRecoverableTotal: number;
};
```

- [ ] **Step 2: Add umlagefähig split display below profit/loss**

After the profit/loss box, add:
```tsx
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
```

- [ ] **Step 3: Remove "PRO IMMOBILIE" mini bars section**

Delete the `{properties.length > 1 && (...)}` block (lines 61-89). This info moves to the property detail page later.

- [ ] **Step 4: Verify build, commit**

```bash
git add src/components/finanzen/FinanceChart.tsx
git commit -m "feat: add umlagefähig split to finance chart, remove per-property bars"
```

### Task 11: Make ExportButton compact

**Files:**
- Modify: `src/components/finanzen/ExportButton.tsx`

- [ ] **Step 1: Replace two large buttons with a small dropdown or icon row**

Change from two full-width buttons to a compact row at the bottom:
```tsx
return (
  <div className="flex items-center justify-end gap-2">
    <span className="text-[0.85rem] text-muted-foreground">Export:</span>
    <button
      onClick={handleExportCSV}
      className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-border hover:bg-muted"
      aria-label="Als CSV exportieren"
      title="CSV Export"
    >
      <Download className="h-5 w-5" />
      <span className="ml-1 text-[0.85rem]">CSV</span>
    </button>
    <button
      onClick={handleExportPDF}
      className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-border hover:bg-muted"
      aria-label="Als PDF exportieren"
      title="PDF Export"
    >
      <Download className="h-5 w-5" />
      <span className="ml-1 text-[0.85rem]">PDF</span>
    </button>
  </div>
);
```

- [ ] **Step 2: Commit**

```bash
git add src/components/finanzen/ExportButton.tsx
git commit -m "feat: make export buttons compact"
```

### Task 12: Rewrite Finanzen Page

**Files:**
- Modify: `src/app/finanzen/page.tsx`

- [ ] **Step 1: Accept searchParams, parse year/month**

```tsx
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
```

- [ ] **Step 2: Remove unused imports**

Remove:
- `FinanceOverview`
- `VacancyWarning`
- `RentIncreaseWizard`
- `RentIncreaseList`
- `getRentIncreases`
- `getUnitsWithTenants`

Keep:
- `AppShell`, `FinanceChart`, `ExportButton`, `AddExpenseDialog`, `ExpenseList`
- `getFinanceData`, `getExpenses`, `createClient`

Add:
- `ExpenseMonthSelector` from `@/components/finanzen/ExpenseMonthSelector`
- `Suspense` from `react`

- [ ] **Step 3: Simplify data fetching**

```tsx
const [financeData, expenseData, propertiesRes] = await Promise.all([
  getFinanceData(),
  getExpenses(year, month),
  user
    ? supabase.from("properties").select("id, name").eq("owner_id", user.id).order("name")
    : Promise.resolve({ data: null }),
]);
const properties = (propertiesRes.data ?? []) as { id: string; name: string }[];
```

Remove: profileRes, increases, units fetching.

- [ ] **Step 4: Rewrite the JSX**

```tsx
return (
  <AppShell title="Finanzen">
    <div className="space-y-4">
      <Suspense fallback={<div className="h-[52px] animate-pulse rounded-xl bg-muted" />}>
        <ExpenseMonthSelector />
      </Suspense>

      <FinanceChart
        properties={financeData.properties}
        totalIncome={financeData.totalMonthlyRent}
        totalExpenses={expenseData.totalExpenses}
        recoverableTotal={expenseData.recoverableTotal}
        nonRecoverableTotal={expenseData.nonRecoverableTotal}
      />

      <AddExpenseDialog properties={properties} />

      <ExpenseList expenses={expenseData.expenses} properties={properties} />

      <ExportButton data={financeData} expenses={expenseData} />
    </div>
  </AppShell>
);
```

Note: No more FinanceOverview, VacancyWarning, or RentIncrease sections. Page is now focused.

- [ ] **Step 5: Verify build**

Run: `npx next build`
Expected: Build succeeds. Note: RentIncrease components still exist but are no longer imported on this page. They will be moved to the property detail page in Runde 5.

- [ ] **Step 6: Commit**

```bash
git add src/app/finanzen/page.tsx
git commit -m "feat: simplify Finanzen page — focused money dashboard with month nav"
```

### Task 13: Final verification + combined commit

- [ ] **Step 1: Run full build**

```bash
npx next build
```

- [ ] **Step 2: If build passes, create final Runde 4 commit**

```bash
git add -A
git commit -m "feat: Runde 4 — simplified Finanzen, 9-category grid, umlagefähig, month nav, edit"
```

Note: FinanceOverview, VacancyWarning, RentIncreaseWizard, RentIncreaseList files are NOT deleted — they are still used elsewhere or will be relocated in Runde 5. Only the imports on the Finanzen page are removed.
