"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ExpenseCategory } from "@/types/database";

const validCategories: ExpenseCategory[] = [
  "repair", "insurance", "tax", "management", "maintenance", "utilities", "energy", "financing", "other",
];

export async function addExpense(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const title = (formData.get("title") as string)?.trim();
  const amountStr = formData.get("amount") as string;
  const category = formData.get("category") as ExpenseCategory;
  const expenseDate = (formData.get("expense_date") as string)?.trim();
  const propertyId = (formData.get("property_id") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;
  const isRecoverable = formData.get("is_recoverable") === "true";
  const receiptPath = (formData.get("receipt_path") as string)?.trim() || null;

  if (!title) throw new Error("Bezeichnung ist erforderlich");
  if (!amountStr || isNaN(Number(amountStr)) || Number(amountStr) <= 0) {
    throw new Error("Betrag muss größer als 0 sein");
  }
  if (!validCategories.includes(category)) throw new Error("Ungültige Kategorie");
  if (!expenseDate) throw new Error("Datum ist erforderlich");
  if (receiptPath && !receiptPath.startsWith(`${user.id}/receipts/`)) {
    throw new Error("Ungültiger Beleg-Pfad");
  }

  // If property_id is given, verify ownership
  if (propertyId) {
    const { data: property } = await supabase
      .from("properties")
      .select("id")
      .eq("id", propertyId)
      .eq("owner_id", user.id)
      .single();
    if (!property) throw new Error("Immobilie nicht gefunden");
  }

  const { error } = await supabase.from("expenses").insert({
    owner_id: user.id,
    property_id: propertyId,
    category,
    title,
    amount: Number(amountStr),
    expense_date: expenseDate,
    notes,
    is_recoverable: isRecoverable,
    receipt_path: receiptPath,
  });

  if (error) throw error;
  revalidatePath("/finanzen");
  revalidatePath("/");
}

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
  const receiptPath = (formData.get("receipt_path") as string)?.trim() || null;

  if (!id) throw new Error("ID fehlt");
  if (!title) throw new Error("Bezeichnung ist erforderlich");
  if (!amountStr || isNaN(Number(amountStr)) || Number(amountStr) <= 0) {
    throw new Error("Betrag muss größer als 0 sein");
  }
  if (!validCategories.includes(category)) throw new Error("Ungültige Kategorie");
  if (!expenseDate) throw new Error("Datum ist erforderlich");
  if (receiptPath && !receiptPath.startsWith(`${user.id}/receipts/`)) {
    throw new Error("Ungültiger Beleg-Pfad");
  }

  if (propertyId) {
    const { data: property } = await supabase
      .from("properties").select("id").eq("id", propertyId).eq("owner_id", user.id).single();
    if (!property) throw new Error("Immobilie nicht gefunden");
  }

  const { error } = await supabase
    .from("expenses")
    .update({
      title,
      amount: Number(amountStr),
      category,
      expense_date: expenseDate,
      property_id: propertyId,
      notes,
      is_recoverable: isRecoverable,
      receipt_path: receiptPath,
    })
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) throw error;
  revalidatePath("/finanzen");
  revalidatePath("/");
}

export async function deleteExpense(id: string) {
  if (!id?.trim()) throw new Error("ID fehlt");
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
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) throw error;

  // Clean up storage if receipt exists
  if (expense?.receipt_path) {
    await supabase.storage.from("documents").remove([expense.receipt_path]);
  }

  revalidatePath("/finanzen");
  revalidatePath("/");
}

export async function removeReceipt(expenseId: string) {
  if (!expenseId?.trim()) throw new Error("ID fehlt");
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

export async function createExpenseFromInvoice(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const filePath = formData.get("file_path") as string;
  const fileName = formData.get("file_name") as string;
  const title = formData.get("title") as string;
  const amount = Number(formData.get("amount"));
  const expenseDate = formData.get("expense_date") as string;
  const category = formData.get("category") as ExpenseCategory;
  const propertyId = formData.get("property_id") as string || null;
  const notes = formData.get("description") as string || null;
  const isRecoverable = formData.get("is_recoverable") === "on";

  if (!title || !amount || !expenseDate || !category) {
    throw new Error("Bitte alle Pflichtfelder ausfüllen.");
  }

  // Validate category
  if (!validCategories.includes(category)) {
    throw new Error("Ungültige Kategorie.");
  }

  // 1. Create expense with receipt_path
  const { error: expErr } = await supabase.from("expenses").insert({
    owner_id: user.id,
    property_id: propertyId,
    title,
    amount,
    expense_date: expenseDate,
    category,
    notes,
    is_recoverable: isRecoverable,
    receipt_path: filePath || null,
  });
  if (expErr) throw expErr;

  // 2. Create document record so the file is also visible on the Dokumente page
  if (filePath) {
    await supabase.from("documents").insert({
      owner_id: user.id,
      property_id: propertyId,
      category: "invoice",
      title: fileName?.replace(/\.[^.]+$/, "") || title,
      file_path: filePath,
      file_size: 0,
      mime_type: "application/pdf",
      source: "invoice_extraction",
    });
  }

  revalidatePath("/finanzen");
}
