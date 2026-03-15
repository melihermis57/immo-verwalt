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
