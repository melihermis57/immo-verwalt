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

  if (!title) throw new Error("Bezeichnung ist erforderlich");
  if (!amountStr || isNaN(Number(amountStr)) || Number(amountStr) <= 0) {
    throw new Error("Betrag muss größer als 0 sein");
  }
  if (!validCategories.includes(category)) throw new Error("Ungültige Kategorie");
  if (!expenseDate) throw new Error("Datum ist erforderlich");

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
      title,
      amount: Number(amountStr),
      category,
      expense_date: expenseDate,
      property_id: propertyId,
      notes,
      is_recoverable: isRecoverable,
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

  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) throw error;
  revalidatePath("/finanzen");
  revalidatePath("/");
}
