# Runde 4.5: Beleg-Upload für Ausgaben

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add receipt/document upload (photo or PDF) to expenses, allowing users to attach proof of payment.

**Architecture:** Add `receipt_path` column to expenses table. Use existing Supabase Storage `documents` bucket. Upload on client via `@supabase/ssr` browser client. Receipt is uploaded first, path stored in hidden input, then submitted with form. Dedicated `removeReceipt` server action to clean up storage + DB.

**Tech Stack:** Next.js 16, Supabase Storage, TypeScript

---

## File Structure

| File | Action | Responsibility |
|------|--------|---------------|
| `supabase/migrations/003_receipt_path.sql` | Create | Add `receipt_path` column to expenses |
| `src/types/database.ts` | Modify | Add `receipt_path` to expense types |
| `src/components/finanzen/ReceiptUpload.tsx` | Create | Camera/file upload, uploads to Supabase Storage |
| `src/components/finanzen/ReceiptPreview.tsx` | Create | Show attached receipt with download/delete |
| `src/components/finanzen/AddExpenseDialog.tsx` | Modify | Integrate ReceiptUpload |
| `src/components/finanzen/EditExpenseDialog.tsx` | Modify | Integrate ReceiptUpload + ReceiptPreview |
| `src/app/finanzen/actions.ts` | Modify | Handle receipt_path in add/update, add removeReceipt action |
| `src/lib/data/expenses.ts` | Modify | Add receipt_path to Expense type and query |
| `src/app/finanzen/page.tsx` | Modify | Pass userId to AddExpenseDialog |

---

## Chunk 1: Infrastructure

### Task 1: Migration + Types

**Files:**
- Create: `supabase/migrations/003_receipt_path.sql`
- Modify: `src/types/database.ts`

- [ ] **Step 1: Create migration**

```sql
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS receipt_path text;
```

- [ ] **Step 2: Update types**

Add to expenses Row: `receipt_path: string | null;`
Add to expenses Insert: `receipt_path?: string | null;`
Add to expenses Update: `receipt_path?: string | null;`

- [ ] **Step 3: Update Expense type in `src/lib/data/expenses.ts`**

Add `receipt_path: string | null;` to the Expense type.
Add `receipt_path` to the select query.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/003_receipt_path.sql src/types/database.ts src/lib/data/expenses.ts
git commit -m "chore: add receipt_path column to expenses"
```

### Task 2: Add removeReceipt server action

**Files:**
- Modify: `src/app/finanzen/actions.ts`

- [ ] **Step 1: Add receipt_path handling to addExpense**

```ts
const receiptPath = (formData.get("receipt_path") as string)?.trim() || null;
```
Add `receipt_path: receiptPath` to the insert.

- [ ] **Step 2: Add receipt_path handling to updateExpense**

Same pattern — read `receipt_path` from formData, include in update.

- [ ] **Step 3: Update deleteExpense to clean up storage**

Before deleting the expense, fetch receipt_path:
```ts
export async function deleteExpense(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Fetch receipt_path before deleting
  const { data: expense } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();

  const { error } = await supabase
    .from("expenses").delete().eq("id", id).eq("owner_id", user.id);
  if (error) throw error;

  // Clean up storage if receipt exists
  if (expense?.receipt_path) {
    await supabase.storage.from("documents").remove([expense.receipt_path]);
  }

  revalidatePath("/finanzen");
  revalidatePath("/");
}
```

- [ ] **Step 4: Add removeReceipt server action**

```ts
export async function removeReceipt(expenseId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: expense } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", expenseId)
    .eq("owner_id", user.id)
    .single();

  if (!expense?.receipt_path) return;

  // Delete from storage
  await supabase.storage.from("documents").remove([expense.receipt_path]);

  // Null out in DB
  const { error } = await supabase
    .from("expenses")
    .update({ receipt_path: null })
    .eq("id", expenseId)
    .eq("owner_id", user.id);

  if (error) throw error;
  revalidatePath("/finanzen");
}
```

- [ ] **Step 5: Commit**

```bash
git add src/app/finanzen/actions.ts
git commit -m "feat: add receipt handling to expense actions"
```

---

## Chunk 2: Upload Components

### Task 3: Create ReceiptUpload

**Files:**
- Create: `src/components/finanzen/ReceiptUpload.tsx`

- [ ] **Step 1: Create the component**

```tsx
"use client";

import { useState, useRef } from "react";
import { Camera, Upload, Loader2 } from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { useToast } from "@/components/shared/Toast";

type Props = {
  onUpload: (path: string) => void;
  userId: string;
};

export function ReceiptUpload({ onUpload, userId }: Props) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast("Datei ist zu groß (max. 10 MB)", "error");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${userId}/receipts/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("documents").upload(path, file);
      if (error) throw error;
      onUpload(path);
      showToast("Beleg wurde hochgeladen");
    } catch {
      showToast("Fehler beim Hochladen", "error");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf"
        capture="environment"
        onChange={handleFile}
        className="hidden"
        aria-label="Beleg hochladen"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-3 text-base font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
      >
        {uploading ? (
          <><Loader2 className="h-5 w-5 animate-spin" /> Wird hochgeladen...</>
        ) : (
          <><Camera className="h-5 w-5" /> <Upload className="h-5 w-5" /> Beleg hinzufügen</>
        )}
      </button>
    </div>
  );
}
```

Note: Uses `crypto.randomUUID()` for filenames (no collision risk).

- [ ] **Step 2: Commit**

```bash
git add src/components/finanzen/ReceiptUpload.tsx
git commit -m "feat: add ReceiptUpload component with camera capture"
```

### Task 4: Create ReceiptPreview

**Files:**
- Create: `src/components/finanzen/ReceiptPreview.tsx`

- [ ] **Step 1: Create the component**

```tsx
"use client";

import { useState } from "react";
import { FileText, Download, Trash2, Loader2 } from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { useToast } from "@/components/shared/Toast";
import { removeReceipt } from "@/app/finanzen/actions";

type Props = {
  expenseId: string;
  path: string;
  onRemoved: () => void;
};

export function ReceiptPreview({ expenseId, path, onRemoved }: Props) {
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  async function handleDownload() {
    const { data } = await supabase.storage.from("documents").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await removeReceipt(expenseId);
      onRemoved();
      showToast("Beleg wurde entfernt");
    } catch {
      showToast("Fehler beim Löschen", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2">
      <FileText className="h-5 w-5 shrink-0 text-primary" />
      <span className="flex-1 truncate text-base">
        {path.endsWith(".pdf") ? "PDF-Beleg" : "Foto-Beleg"}
      </span>
      <button onClick={handleDownload} className="flex min-h-[48px] min-w-[48px] items-center justify-center" aria-label="Beleg herunterladen">
        <Download className="h-5 w-5" />
      </button>
      <button onClick={handleDelete} disabled={deleting} className="flex min-h-[48px] min-w-[48px] items-center justify-center text-urgent" aria-label="Beleg löschen">
        {deleting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
      </button>
    </div>
  );
}
```

Note: Uses `removeReceipt` server action — this cleans up both Storage AND the DB `receipt_path` field. No orphaned references.

- [ ] **Step 2: Commit**

```bash
git add src/components/finanzen/ReceiptPreview.tsx
git commit -m "feat: add ReceiptPreview with download and server-side delete"
```

---

## Chunk 3: Integration

### Task 5: Integrate into Dialogs + Page

**Files:**
- Modify: `src/components/finanzen/AddExpenseDialog.tsx`
- Modify: `src/components/finanzen/EditExpenseDialog.tsx`
- Modify: `src/app/finanzen/page.tsx`

- [ ] **Step 1: Add userId prop to AddExpenseDialog**

Add `userId: string` to props. Add state `const [receiptPath, setReceiptPath] = useState("")`.
Add hidden input: `<input type="hidden" name="receipt_path" value={receiptPath} />`
Add before the submit button:
```tsx
<ReceiptUpload userId={userId} onUpload={setReceiptPath} />
```

- [ ] **Step 2: Add receipt to EditExpenseDialog**

Add `userId: string` to props. Add state for receiptPath initialized from `expense.receipt_path`.
Show conditionally:
```tsx
{receiptPath ? (
  <ReceiptPreview expenseId={expense.id} path={receiptPath} onRemoved={() => setReceiptPath(null)} />
) : (
  <ReceiptUpload userId={userId} onUpload={setReceiptPath} />
)}
<input type="hidden" name="receipt_path" value={receiptPath ?? ""} />
```

- [ ] **Step 3: Update page.tsx to pass userId**

```tsx
<AddExpenseDialog properties={properties} userId={user?.id ?? ""} />
```

Also pass `userId` to ExpenseList → EditExpenseDialog chain. Add `userId` to ExpenseList + ExpenseCard props.

- [ ] **Step 4: Verify build**

```bash
npx next build
```

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "feat: Runde 4.5 — receipt upload for expenses"
```
