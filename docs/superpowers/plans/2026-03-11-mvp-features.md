# ImmoVerwalt MVP Features — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the four MVP features (Dashboard, Immobilien-Verwaltung, Dokumente, Kalender) on top of the existing scaffolding (Auth, Layout, DB-Schema, UI-Komponenten).

**Architecture:** Server Components for data fetching via Supabase server client. Client Components only where interactivity is needed (forms, modals). Data access functions in `src/lib/data/` as thin wrappers around Supabase queries. All pages use the existing `AppShell` layout.

**Tech Stack:** Next.js 16 App Router, Supabase (PostgreSQL + Auth + Storage), shadcn/ui + Base UI, Tailwind CSS v4, Lucide React icons.

**Existing code to build on:**
- `src/components/layout/` — AppShell, Header, BottomNav (done)
- `src/components/auth/` — LoginForm, RegisterForm (done)
- `src/lib/supabase/` — client, server, middleware (done)
- `src/types/database.ts` — full TypeScript types (done)
- `supabase/migrations/001_initial_schema.sql` — all tables + RLS (done)
- `src/components/ui/` — button, card, input, label, separator (done)

---

## Chunk 1: Data Access Layer + Seed Data

### Task 1: Data Access Functions

**Files:**
- Create: `src/lib/data/properties.ts`
- Create: `src/lib/data/tenants.ts`
- Create: `src/lib/data/events.ts`
- Create: `src/lib/data/documents.ts`
- Create: `src/lib/data/dashboard.ts`

- [ ] **Step 1: Create properties data module**

Create `src/lib/data/properties.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";

export async function getProperties() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("properties")
    .select("*, units(*)")
    .eq("owner_id", user.id)
    .order("name");

  if (error) throw error;
  return data ?? [];
}

export async function getProperty(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("properties")
    .select("*, units(*, tenants(*))")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createProperty(formData: {
  name: string;
  street: string;
  zip_code: string;
  city: string;
  type: string;
  notes?: string;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("properties")
    .insert({ ...formData, owner_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProperty(id: string, formData: Partial<{
  name: string;
  street: string;
  zip_code: string;
  city: string;
  type: string;
  notes: string;
}>) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("properties")
    .update(formData)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProperty(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("properties")
    .delete()
    .eq("id", id);

  if (error) throw error;
}
```

- [ ] **Step 2: Create tenants data module**

Create `src/lib/data/tenants.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";

export async function getTenants() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("tenants")
    .select("*, unit:units(*, property:properties(name, street))")
    .eq("owner_id", user.id)
    .order("last_name");

  if (error) throw error;
  return data ?? [];
}

export async function getTenant(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tenants")
    .select("*, unit:units(*, property:properties(*))")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createTenant(formData: {
  unit_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  move_in_date: string;
  contract_start: string;
  contract_end?: string;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("tenants")
    .insert({ ...formData, owner_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateTenant(id: string, formData: Partial<{
  unit_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  move_in_date: string;
  move_out_date: string;
  contract_start: string;
  contract_end: string;
}>) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tenants")
    .update(formData)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}
```

- [ ] **Step 3: Create events data module**

Create `src/lib/data/events.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";

export async function getEvents() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("events")
    .select("*, property:properties(name), unit:units(name), tenant:tenants(first_name, last_name)")
    .eq("owner_id", user.id)
    .order("event_date");

  if (error) throw error;
  return data ?? [];
}

export async function getUpcomingEvents(limit = 5) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const today = new Date().toISOString().split("T")[0];
  const { data, error } = await supabase
    .from("events")
    .select("*, property:properties(name)")
    .eq("owner_id", user.id)
    .gte("event_date", today)
    .order("event_date")
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}

export async function createEvent(formData: {
  title: string;
  description?: string;
  event_date: string;
  event_type: string;
  property_id?: string;
  unit_id?: string;
  tenant_id?: string;
  reminder_days?: number;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("events")
    .insert({ ...formData, owner_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteEvent(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) throw error;
}
```

- [ ] **Step 4: Create dashboard data module**

Create `src/lib/data/dashboard.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";

export type DashboardAlert = {
  type: "warning" | "urgent";
  message: string;
  link: string;
};

export async function getDashboardData() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [
    { data: profile },
    { data: properties },
    { data: tenants },
    { data: events },
  ] = await Promise.all([
    supabase.from("profiles").select("first_name").eq("id", user.id).single(),
    supabase.from("properties").select("*, units(*, tenants(*))").eq("owner_id", user.id).order("name"),
    supabase.from("tenants").select("*, unit:units(property_id)").eq("owner_id", user.id),
    supabase.from("events").select("*, property:properties(name)").eq("owner_id", user.id)
      .gte("event_date", new Date().toISOString().split("T")[0])
      .order("event_date").limit(5),
  ]);

  const alerts = buildAlerts(tenants ?? [], properties ?? []);

  return {
    firstName: profile?.first_name ?? "",
    properties: properties ?? [],
    alerts,
    upcomingEvents: events ?? [],
  };
}

function buildAlerts(
  tenants: Array<{ contract_end: string | null; first_name: string; last_name: string; unit: { property_id: string } | null }>,
  properties: Array<{ id: string; name: string }>
): DashboardAlert[] {
  const alerts: DashboardAlert[] = [];
  const now = new Date();
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  for (const tenant of tenants) {
    if (tenant.contract_end) {
      const endDate = new Date(tenant.contract_end);
      if (endDate <= in90Days && endDate >= now) {
        const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        alerts.push({
          type: daysLeft <= 30 ? "urgent" : "warning",
          message: `Vertrag ${tenant.first_name} ${tenant.last_name} läuft in ${daysLeft} Tagen ab`,
          link: "/immobilien",
        });
      }
    }
  }

  return alerts;
}
```

- [ ] **Step 5: Create documents data module**

Create `src/lib/data/documents.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";

export async function getDocuments(filters?: {
  category?: string;
  property_id?: string;
  search?: string;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  let query = supabase
    .from("documents")
    .select("*, property:properties(name), unit:units(name), tenant:tenants(first_name, last_name)")
    .eq("owner_id", user.id)
    .order("uploaded_at", { ascending: false });

  if (filters?.category) {
    query = query.eq("category", filters.category);
  }
  if (filters?.property_id) {
    query = query.eq("property_id", filters.property_id);
  }
  if (filters?.search) {
    query = query.ilike("title", `%${filters.search}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function uploadDocument(formData: {
  title: string;
  category: string;
  property_id?: string;
  unit_id?: string;
  tenant_id?: string;
  file: File;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const filePath = `${user.id}/${Date.now()}-${formData.file.name}`;
  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(filePath, formData.file);

  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("documents")
    .insert({
      owner_id: user.id,
      title: formData.title,
      category: formData.category,
      property_id: formData.property_id || null,
      unit_id: formData.unit_id || null,
      tenant_id: formData.tenant_id || null,
      file_path: filePath,
      file_size: formData.file.size,
      mime_type: formData.file.type,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteDocument(id: string, filePath: string) {
  const supabase = await createClient();
  await supabase.storage.from("documents").remove([filePath]);
  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) throw error;
}
```

- [ ] **Step 6: Commit data layer**

```bash
git add src/lib/data/
git commit -m "feat: add data access layer for all entities"
```

---

## Chunk 2: Dashboard Feature

### Task 2: Dashboard Components + Page

**Files:**
- Create: `src/components/dashboard/Greeting.tsx`
- Create: `src/components/dashboard/AlertBanner.tsx`
- Create: `src/components/dashboard/PropertyCards.tsx`
- Create: `src/components/dashboard/UpcomingEvents.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Create Greeting component**

Create `src/components/dashboard/Greeting.tsx`:

```tsx
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

export function Greeting({ firstName }: { firstName: string }) {
  return (
    <h1 className="text-[1.75rem] font-bold">
      {getGreeting()}, {firstName || "willkommen"}
    </h1>
  );
}
```

- [ ] **Step 2: Create AlertBanner component**

Create `src/components/dashboard/AlertBanner.tsx`:

```tsx
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { DashboardAlert } from "@/lib/data/dashboard";

export function AlertBanner({ alerts }: { alerts: DashboardAlert[] }) {
  if (alerts.length === 0) return null;

  return (
    <div className="rounded-xl border-2 border-warning bg-warning/10 p-4">
      <div className="mb-2 flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-5 w-5 text-warning" />
        <span>{alerts.length} {alerts.length === 1 ? "Hinweis" : "Hinweise"}</span>
      </div>
      <ul className="space-y-2">
        {alerts.map((alert, i) => (
          <li key={i}>
            <Link
              href={alert.link}
              className="flex items-center gap-2 text-foreground underline-offset-4 hover:underline"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  alert.type === "urgent" ? "bg-urgent" : "bg-warning"
                }`}
              />
              {alert.message}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 3: Create PropertyCards component**

Create `src/components/dashboard/PropertyCards.tsx`:

```tsx
import Link from "next/link";
import { Building2, Home } from "lucide-react";

type PropertyWithUnits = {
  id: string;
  name: string;
  street: string;
  type: string;
  units: Array<{
    id: string;
    status: string;
    tenants?: Array<{ contract_end: string | null }>;
  }>;
};

function getPropertyStatus(units: PropertyWithUnits["units"]): "green" | "yellow" | "red" {
  if (units.length === 0) return "green";
  const hasVacant = units.some((u) => u.status === "vacant");
  const hasExpiringContract = units.some((u) =>
    u.tenants?.some((t) => {
      if (!t.contract_end) return false;
      const daysLeft = Math.ceil(
        (new Date(t.contract_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      return daysLeft <= 90 && daysLeft >= 0;
    })
  );
  if (hasVacant) return "red";
  if (hasExpiringContract) return "yellow";
  return "green";
}

const statusColors = {
  green: "border-success bg-success/5",
  yellow: "border-warning bg-warning/5",
  red: "border-urgent bg-urgent/5",
};

const statusDots = {
  green: "bg-success",
  yellow: "bg-warning",
  red: "bg-urgent",
};

export function PropertyCards({ properties }: { properties: PropertyWithUnits[] }) {
  if (properties.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <Building2 className="mx-auto mb-2 h-8 w-8" />
        <p>Noch keine Immobilien angelegt.</p>
        <Link href="/immobilien" className="mt-2 inline-block font-semibold text-primary underline-offset-4 hover:underline">
          Erste Immobilie hinzufügen
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-3 text-[1.5rem] font-bold">Meine Immobilien</h2>
      <div className="grid grid-cols-2 gap-3">
        {properties.map((property) => {
          const status = getPropertyStatus(property.units);
          const Icon = property.type === "house" ? Home : Building2;
          return (
            <Link
              key={property.id}
              href={`/immobilien/${property.id}`}
              className={`rounded-xl border-2 p-4 transition-shadow hover:shadow-md ${statusColors[status]}`}
            >
              <div className="mb-2 flex items-center justify-between">
                <Icon className="h-6 w-6 text-muted-foreground" />
                <span className={`h-3 w-3 rounded-full ${statusDots[status]}`} />
              </div>
              <p className="font-semibold leading-tight">{property.name}</p>
              <p className="text-sm text-muted-foreground">
                {property.units.length} {property.units.length === 1 ? "Einheit" : "Einheiten"}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create UpcomingEvents component**

Create `src/components/dashboard/UpcomingEvents.tsx`:

```tsx
import Link from "next/link";
import { Calendar } from "lucide-react";

type Event = {
  id: string;
  title: string;
  event_date: string;
  event_type: string;
  property?: { name: string } | null;
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "short",
  });
}

export function UpcomingEvents({ events }: { events: Event[] }) {
  if (events.length === 0) return null;

  return (
    <div>
      <h2 className="mb-3 text-[1.5rem] font-bold">Nächste Termine</h2>
      <div className="space-y-2">
        {events.map((event) => (
          <div
            key={event.id}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
          >
            <Calendar className="h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">{event.title}</p>
              {event.property?.name && (
                <p className="text-sm text-muted-foreground">{event.property.name}</p>
              )}
            </div>
            <span className="shrink-0 text-sm font-medium text-muted-foreground">
              {formatDate(event.event_date)}
            </span>
          </div>
        ))}
      </div>
      <Link
        href="/kalender"
        className="mt-3 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Alle Termine anzeigen
      </Link>
    </div>
  );
}
```

- [ ] **Step 5: Update Dashboard page to use real data**

Replace `src/app/page.tsx`:

```tsx
import { AppShell } from "@/components/layout/AppShell";
import { Greeting } from "@/components/dashboard/Greeting";
import { AlertBanner } from "@/components/dashboard/AlertBanner";
import { PropertyCards } from "@/components/dashboard/PropertyCards";
import { UpcomingEvents } from "@/components/dashboard/UpcomingEvents";
import { getDashboardData } from "@/lib/data/dashboard";

export default async function DashboardPage() {
  const data = await getDashboardData();

  if (!data) {
    return (
      <AppShell title="Übersicht">
        <p className="text-muted-foreground">Bitte melden Sie sich an.</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Übersicht">
      <div className="space-y-6">
        <Greeting firstName={data.firstName} />
        <AlertBanner alerts={data.alerts} />
        <PropertyCards properties={data.properties} />
        <UpcomingEvents events={data.upcomingEvents} />
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 6: Commit dashboard**

```bash
git add src/components/dashboard/ src/app/page.tsx
git commit -m "feat: implement dashboard with greeting, alerts, property cards, and events"
```

---

## Chunk 3: Immobilien-Verwaltung

### Task 3: Immobilien-Liste + Detail + Formulare

**Files:**
- Create: `src/app/immobilien/actions.ts`
- Modify: `src/app/immobilien/page.tsx`
- Create: `src/app/immobilien/[id]/page.tsx`
- Create: `src/components/immobilien/PropertyForm.tsx`
- Create: `src/components/immobilien/UnitCard.tsx`
- Create: `src/components/immobilien/AddUnitForm.tsx`
- Create: `src/components/immobilien/TenantCard.tsx`

- [ ] **Step 1: Create Server Actions for properties and units**

Create `src/app/immobilien/actions.ts`:

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addProperty(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("properties").insert({
    owner_id: user.id,
    name: formData.get("name") as string,
    street: formData.get("street") as string,
    zip_code: formData.get("zip_code") as string,
    city: formData.get("city") as string,
    type: formData.get("type") as string,
    notes: (formData.get("notes") as string) || null,
  });

  if (error) throw error;
  revalidatePath("/immobilien");
  revalidatePath("/");
}

export async function addUnit(formData: FormData) {
  const supabase = await createClient();

  const { error } = await supabase.from("units").insert({
    property_id: formData.get("property_id") as string,
    name: formData.get("name") as string,
    floor: formData.get("floor") ? Number(formData.get("floor")) : null,
    area_sqm: formData.get("area_sqm") ? Number(formData.get("area_sqm")) : null,
    rooms: formData.get("rooms") ? Number(formData.get("rooms")) : null,
    current_rent: formData.get("current_rent") ? Number(formData.get("current_rent")) : null,
    status: (formData.get("status") as string) || "vacant",
  });

  if (error) throw error;
  revalidatePath(`/immobilien/${formData.get("property_id")}`);
  revalidatePath("/");
}

export async function addTenant(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const unitId = formData.get("unit_id") as string;

  const { error: tenantError } = await supabase.from("tenants").insert({
    owner_id: user.id,
    unit_id: unitId,
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    email: (formData.get("email") as string) || null,
    phone: (formData.get("phone") as string) || null,
    move_in_date: formData.get("move_in_date") as string,
    contract_start: formData.get("contract_start") as string,
    contract_end: (formData.get("contract_end") as string) || null,
  });

  if (tenantError) throw tenantError;

  // Update unit status to occupied
  await supabase.from("units").update({ status: "occupied" }).eq("id", unitId);

  const propertyId = formData.get("property_id") as string;
  revalidatePath(`/immobilien/${propertyId}`);
  revalidatePath("/");
}

export async function deleteProperty(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("properties").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/immobilien");
  revalidatePath("/");
}
```

- [ ] **Step 2: Create PropertyForm component**

Create `src/components/immobilien/PropertyForm.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addProperty } from "@/app/immobilien/actions";

const propertyTypes = [
  { value: "apartment", label: "Wohnung" },
  { value: "house", label: "Haus" },
  { value: "multi_family", label: "Mehrfamilienhaus" },
  { value: "commercial", label: "Gewerbe" },
];

export function PropertyForm({ onSuccess }: { onSuccess?: () => void }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await addProperty(formData);
      onSuccess?.();
    } catch (e) {
      setError("Fehler beim Speichern. Bitte versuchen Sie es erneut.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Bezeichnung</Label>
        <Input id="name" name="name" placeholder="z.B. Musterstraße 5" required />
      </div>
      <div>
        <Label htmlFor="street">Straße und Hausnummer</Label>
        <Input id="street" name="street" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="zip_code">PLZ</Label>
          <Input id="zip_code" name="zip_code" required />
        </div>
        <div>
          <Label htmlFor="city">Stadt</Label>
          <Input id="city" name="city" required />
        </div>
      </div>
      <div>
        <Label htmlFor="type">Art</Label>
        <select
          id="type"
          name="type"
          className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
          required
        >
          {propertyTypes.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor="notes">Notizen (optional)</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
        />
      </div>
      {error && <p className="text-urgent">{error}</p>}
      <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
        {loading ? "Wird gespeichert..." : "Immobilie hinzufügen"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 3: Create UnitCard and TenantCard components**

Create `src/components/immobilien/UnitCard.tsx`:

```tsx
import { Home, User } from "lucide-react";

type Unit = {
  id: string;
  name: string;
  floor: number | null;
  area_sqm: number | null;
  rooms: number | null;
  current_rent: number | null;
  status: string;
  tenants?: Array<{
    id: string;
    first_name: string;
    last_name: string;
    contract_end: string | null;
  }>;
};

const statusLabels: Record<string, string> = {
  vacant: "Leer",
  occupied: "Vermietet",
  renovating: "Renovierung",
};

const statusColors: Record<string, string> = {
  vacant: "bg-urgent/10 text-urgent",
  occupied: "bg-success/10 text-success",
  renovating: "bg-warning/10 text-warning",
};

export function UnitCard({ unit }: { unit: Unit }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Home className="h-5 w-5 text-muted-foreground" />
          <span className="font-semibold">{unit.name}</span>
        </div>
        <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusColors[unit.status] ?? ""}`}>
          {statusLabels[unit.status] ?? unit.status}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-sm text-muted-foreground">
        {unit.area_sqm && <span>{unit.area_sqm} m²</span>}
        {unit.rooms && <span>{unit.rooms} Zimmer</span>}
        {unit.current_rent && <span>{unit.current_rent} €/Monat</span>}
      </div>
      {unit.tenants && unit.tenants.length > 0 && (
        <div className="mt-3 space-y-1 border-t border-border pt-3">
          {unit.tenants.map((tenant) => (
            <div key={tenant.id} className="flex items-center gap-2 text-sm">
              <User className="h-4 w-4 text-muted-foreground" />
              <span>{tenant.first_name} {tenant.last_name}</span>
              {tenant.contract_end && (
                <span className="ml-auto text-xs text-muted-foreground">
                  bis {new Date(tenant.contract_end).toLocaleDateString("de-DE")}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Create AddUnitForm component**

Create `src/components/immobilien/AddUnitForm.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addUnit } from "@/app/immobilien/actions";

export function AddUnitForm({ propertyId, onSuccess }: { propertyId: string; onSuccess?: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await addUnit(formData);
      onSuccess?.();
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <input type="hidden" name="property_id" value={propertyId} />
      <div>
        <Label htmlFor="unit-name">Bezeichnung</Label>
        <Input id="unit-name" name="name" placeholder="z.B. Wohnung 2. OG links" required />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <Label htmlFor="floor">Stockwerk</Label>
          <Input id="floor" name="floor" type="number" />
        </div>
        <div>
          <Label htmlFor="area_sqm">Fläche (m²)</Label>
          <Input id="area_sqm" name="area_sqm" type="number" step="0.1" />
        </div>
        <div>
          <Label htmlFor="rooms">Zimmer</Label>
          <Input id="rooms" name="rooms" type="number" step="0.5" />
        </div>
      </div>
      <div>
        <Label htmlFor="current_rent">Kaltmiete (€/Monat)</Label>
        <Input id="current_rent" name="current_rent" type="number" step="0.01" />
      </div>
      {error && <p className="text-urgent">{error}</p>}
      <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
        {loading ? "Wird gespeichert..." : "Einheit hinzufügen"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 5: Update Immobilien list page**

Replace `src/app/immobilien/page.tsx`:

```tsx
import { AppShell } from "@/components/layout/AppShell";
import { getProperties } from "@/lib/data/properties";
import { Building2, Home, Plus } from "lucide-react";
import Link from "next/link";
import { PropertyFormDialog } from "@/components/immobilien/PropertyFormDialog";

export default async function ImmobilienPage() {
  const properties = await getProperties();

  return (
    <AppShell title="Immobilien">
      <div className="space-y-4">
        <PropertyFormDialog />

        {properties.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
            <Building2 className="mx-auto mb-2 h-8 w-8" />
            <p>Noch keine Immobilien angelegt.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {properties.map((property) => {
              const Icon = property.type === "house" ? Home : Building2;
              const unitCount = property.units?.length ?? 0;
              const occupiedCount = property.units?.filter((u: { status: string }) => u.status === "occupied").length ?? 0;

              return (
                <Link
                  key={property.id}
                  href={`/immobilien/${property.id}`}
                  className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
                >
                  <Icon className="h-8 w-8 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{property.name}</p>
                    <p className="text-sm text-muted-foreground">{property.street}, {property.zip_code} {property.city}</p>
                  </div>
                  <div className="shrink-0 text-right text-sm text-muted-foreground">
                    <p>{unitCount} {unitCount === 1 ? "Einheit" : "Einheiten"}</p>
                    <p>{occupiedCount} vermietet</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 6: Create PropertyFormDialog (client wrapper for modal)**

Create `src/components/immobilien/PropertyFormDialog.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PropertyForm } from "./PropertyForm";

export function PropertyFormDialog() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Plus className="mr-2 h-5 w-5" />
        Immobilie hinzufügen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Neue Immobilie</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <PropertyForm onSuccess={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 7: Create Immobilien detail page**

Create `src/app/immobilien/[id]/page.tsx`:

```tsx
import { AppShell } from "@/components/layout/AppShell";
import { getProperty } from "@/lib/data/properties";
import { UnitCard } from "@/components/immobilien/UnitCard";
import { AddUnitDialog } from "@/components/immobilien/AddUnitDialog";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = await getProperty(id);

  if (!property) notFound();

  return (
    <AppShell title={property.name}>
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <MapPin className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
          <div>
            <p>{property.street}</p>
            <p className="text-muted-foreground">{property.zip_code} {property.city}</p>
          </div>
        </div>

        {property.notes && (
          <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">{property.notes}</p>
        )}

        <div>
          <h2 className="mb-3 text-[1.5rem] font-bold">
            Einheiten ({property.units?.length ?? 0})
          </h2>

          <div className="space-y-3">
            {property.units?.map((unit) => (
              <UnitCard key={unit.id} unit={unit} />
            ))}
          </div>

          <div className="mt-4">
            <AddUnitDialog propertyId={property.id} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 8: Create AddUnitDialog**

Create `src/components/immobilien/AddUnitDialog.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddUnitForm } from "./AddUnitForm";

export function AddUnitDialog({ propertyId }: { propertyId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline" className="w-full min-h-[48px]">
        <Plus className="mr-2 h-5 w-5" />
        Einheit hinzufügen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Neue Einheit</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <AddUnitForm propertyId={propertyId} onSuccess={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 9: Commit Immobilien feature**

```bash
git add src/app/immobilien/ src/components/immobilien/
git commit -m "feat: implement properties list, detail, and unit management"
```

---

## Chunk 4: Dokumente-Verwaltung

### Task 4: Dokumente-Seite mit Upload und Filterung

**Files:**
- Create: `src/app/dokumente/actions.ts`
- Modify: `src/app/dokumente/page.tsx`
- Create: `src/components/dokumente/DocumentList.tsx`
- Create: `src/components/dokumente/UploadDialog.tsx`
- Create: `src/components/dokumente/CategoryFilter.tsx`

- [ ] **Step 1: Create document server actions**

Create `src/app/dokumente/actions.ts`:

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function uploadDocumentAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const file = formData.get("file") as File;
  if (!file || file.size === 0) throw new Error("Keine Datei ausgewählt");
  if (file.size > 10 * 1024 * 1024) throw new Error("Datei zu groß (max. 10 MB)");

  const allowed = ["application/pdf", "image/jpeg", "image/png"];
  if (!allowed.includes(file.type)) throw new Error("Dateityp nicht erlaubt (PDF, JPG, PNG)");

  const filePath = `${user.id}/${Date.now()}-${file.name}`;
  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  const { error } = await supabase.from("documents").insert({
    owner_id: user.id,
    title: formData.get("title") as string,
    category: formData.get("category") as string,
    property_id: (formData.get("property_id") as string) || null,
    file_path: filePath,
    file_size: file.size,
    mime_type: file.type,
  });

  if (error) throw error;
  revalidatePath("/dokumente");
}

export async function deleteDocumentAction(id: string, filePath: string) {
  const supabase = await createClient();
  await supabase.storage.from("documents").remove([filePath]);
  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/dokumente");
}
```

- [ ] **Step 2: Create CategoryFilter component**

Create `src/components/dokumente/CategoryFilter.tsx`:

```tsx
"use client";

import { useRouter, useSearchParams } from "next/navigation";

const categories = [
  { value: "", label: "Alle" },
  { value: "contract", label: "Verträge" },
  { value: "invoice", label: "Rechnungen" },
  { value: "correspondence", label: "Korrespondenz" },
  { value: "insurance", label: "Versicherung" },
  { value: "tax", label: "Steuer" },
  { value: "other", label: "Sonstiges" },
];

export function CategoryFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = searchParams.get("category") ?? "";

  return (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {categories.map((cat) => (
        <button
          key={cat.value}
          onClick={() => {
            const params = new URLSearchParams(searchParams);
            if (cat.value) params.set("category", cat.value);
            else params.delete("category");
            router.push(`/dokumente?${params.toString()}`);
          }}
          className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
            current === cat.value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-muted"
          }`}
        >
          {cat.label}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create DocumentList component**

Create `src/components/dokumente/DocumentList.tsx`:

```tsx
import { FileText, Trash2 } from "lucide-react";

const categoryLabels: Record<string, string> = {
  contract: "Vertrag",
  invoice: "Rechnung",
  correspondence: "Korrespondenz",
  insurance: "Versicherung",
  tax: "Steuer",
  other: "Sonstiges",
};

type Document = {
  id: string;
  title: string;
  category: string;
  file_size: number;
  mime_type: string;
  file_path: string;
  uploaded_at: string;
  property?: { name: string } | null;
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentList({ documents }: { documents: Document[] }) {
  if (documents.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <FileText className="mx-auto mb-2 h-8 w-8" />
        <p>Keine Dokumente gefunden.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className="flex items-center gap-3 rounded-xl border border-border bg-card p-4"
        >
          <FileText className="h-6 w-6 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{doc.title}</p>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                {categoryLabels[doc.category] ?? doc.category}
              </span>
              <span>{formatFileSize(doc.file_size)}</span>
              {doc.property?.name && <span>• {doc.property.name}</span>}
            </div>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">
            {new Date(doc.uploaded_at).toLocaleDateString("de-DE")}
          </span>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Create UploadDialog component**

Create `src/components/dokumente/UploadDialog.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Plus, X, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadDocumentAction } from "@/app/dokumente/actions";

const categories = [
  { value: "contract", label: "Vertrag" },
  { value: "invoice", label: "Rechnung" },
  { value: "correspondence", label: "Korrespondenz" },
  { value: "insurance", label: "Versicherung" },
  { value: "tax", label: "Steuer" },
  { value: "other", label: "Sonstiges" },
];

export function UploadDialog({ properties }: { properties: Array<{ id: string; name: string }> }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await uploadDocumentAction(formData);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fehler beim Upload");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Upload className="mr-2 h-5 w-5" />
        Dokument hochladen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Dokument hochladen</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="doc-title">Titel</Label>
                <Input id="doc-title" name="title" required placeholder="z.B. Mietvertrag Müller" />
              </div>
              <div>
                <Label htmlFor="doc-category">Kategorie</Label>
                <select
                  id="doc-category"
                  name="category"
                  className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              {properties.length > 0 && (
                <div>
                  <Label htmlFor="doc-property">Immobilie (optional)</Label>
                  <select
                    id="doc-property"
                    name="property_id"
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  >
                    <option value="">Keine Zuordnung</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <Label htmlFor="doc-file">Datei (PDF, JPG, PNG, max. 10 MB)</Label>
                <Input
                  id="doc-file"
                  name="file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  required
                  className="min-h-[48px] pt-3"
                />
              </div>
              {error && <p className="text-urgent">{error}</p>}
              <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
                {loading ? "Wird hochgeladen..." : "Hochladen"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 5: Update Dokumente page**

Replace `src/app/dokumente/page.tsx`:

```tsx
import { AppShell } from "@/components/layout/AppShell";
import { getDocuments } from "@/lib/data/documents";
import { getProperties } from "@/lib/data/properties";
import { DocumentList } from "@/components/dokumente/DocumentList";
import { UploadDialog } from "@/components/dokumente/UploadDialog";
import { CategoryFilter } from "@/components/dokumente/CategoryFilter";
import { Suspense } from "react";

export default async function DokumentePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const params = await searchParams;
  const [documents, properties] = await Promise.all([
    getDocuments({ category: params.category, search: params.search }),
    getProperties(),
  ]);

  return (
    <AppShell title="Dokumente">
      <div className="space-y-4">
        <UploadDialog properties={properties.map((p) => ({ id: p.id, name: p.name }))} />
        <Suspense fallback={null}>
          <CategoryFilter />
        </Suspense>
        <DocumentList documents={documents} />
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 6: Commit Dokumente feature**

```bash
git add src/app/dokumente/ src/components/dokumente/
git commit -m "feat: implement document management with upload, filtering, and listing"
```

---

## Chunk 5: Kalender / Termine

### Task 5: Kalender-Seite mit Termin-Liste und Erstellen

**Files:**
- Create: `src/app/kalender/actions.ts`
- Modify: `src/app/kalender/page.tsx`
- Create: `src/components/kalender/EventList.tsx`
- Create: `src/components/kalender/AddEventDialog.tsx`
- Create: `src/components/kalender/MonthSelector.tsx`

- [ ] **Step 1: Create event server actions**

Create `src/app/kalender/actions.ts`:

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addEventAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("events").insert({
    owner_id: user.id,
    title: formData.get("title") as string,
    description: (formData.get("description") as string) || null,
    event_date: formData.get("event_date") as string,
    event_type: formData.get("event_type") as string,
    property_id: (formData.get("property_id") as string) || null,
    reminder_days: Number(formData.get("reminder_days") ?? 7),
  });

  if (error) throw error;
  revalidatePath("/kalender");
  revalidatePath("/");
}

export async function deleteEventAction(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/kalender");
  revalidatePath("/");
}
```

- [ ] **Step 2: Create MonthSelector component**

Create `src/components/kalender/MonthSelector.tsx`:

```tsx
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

const monthNames = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

export function MonthSelector() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const now = new Date();
  const year = Number(searchParams.get("year") ?? now.getFullYear());
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);

  function navigate(dir: -1 | 1) {
    let newMonth = month + dir;
    let newYear = year;
    if (newMonth < 1) { newMonth = 12; newYear--; }
    if (newMonth > 12) { newMonth = 1; newYear++; }
    router.push(`/kalender?year=${newYear}&month=${newMonth}`);
  }

  return (
    <div className="flex items-center justify-between rounded-xl bg-card p-3">
      <button onClick={() => navigate(-1)} className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted">
        <ChevronLeft className="h-6 w-6" />
      </button>
      <span className="text-lg font-semibold">
        {monthNames[month - 1]} {year}
      </span>
      <button onClick={() => navigate(1)} className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-lg hover:bg-muted">
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Create EventList component**

Create `src/components/kalender/EventList.tsx`:

```tsx
import { Calendar, Wrench, FileText, TrendingUp, Search, Star } from "lucide-react";

type Event = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_type: string;
  property?: { name: string } | null;
};

const typeIcons: Record<string, typeof Calendar> = {
  maintenance: Wrench,
  contract_expiry: FileText,
  rent_increase: TrendingUp,
  inspection: Search,
  custom: Star,
};

const typeLabels: Record<string, string> = {
  maintenance: "Wartung",
  contract_expiry: "Vertragsende",
  rent_increase: "Mieterhöhung",
  inspection: "Besichtigung",
  custom: "Sonstiges",
};

export function EventList({ events, emptyMessage }: { events: Event[]; emptyMessage?: string }) {
  if (events.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <Calendar className="mx-auto mb-2 h-8 w-8" />
        <p>{emptyMessage ?? "Keine Termine in diesem Monat."}</p>
      </div>
    );
  }

  let lastDate = "";

  return (
    <div className="space-y-2">
      {events.map((event) => {
        const Icon = typeIcons[event.event_type] ?? Calendar;
        const dateStr = new Date(event.event_date).toLocaleDateString("de-DE", {
          weekday: "short",
          day: "2-digit",
          month: "long",
        });
        const showDateHeader = dateStr !== lastDate;
        lastDate = dateStr;

        return (
          <div key={event.id}>
            {showDateHeader && (
              <p className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">{dateStr}</p>
            )}
            <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
              <Icon className="h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{event.title}</p>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                    {typeLabels[event.event_type] ?? event.event_type}
                  </span>
                  {event.property?.name && <span>• {event.property.name}</span>}
                </div>
                {event.description && (
                  <p className="mt-1 text-sm text-muted-foreground">{event.description}</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 4: Create AddEventDialog component**

Create `src/components/kalender/AddEventDialog.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addEventAction } from "@/app/kalender/actions";

const eventTypes = [
  { value: "maintenance", label: "Wartung" },
  { value: "contract_expiry", label: "Vertragsende" },
  { value: "rent_increase", label: "Mieterhöhung" },
  { value: "inspection", label: "Besichtigung" },
  { value: "custom", label: "Sonstiges" },
];

export function AddEventDialog({ properties }: { properties: Array<{ id: string; name: string }> }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await addEventAction(formData);
      setOpen(false);
    } catch {
      setError("Fehler beim Speichern.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Plus className="mr-2 h-5 w-5" />
        Termin hinzufügen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Neuer Termin</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="event-title">Titel</Label>
                <Input id="event-title" name="title" required placeholder="z.B. Heizungswartung" />
              </div>
              <div>
                <Label htmlFor="event-date">Datum</Label>
                <Input id="event-date" name="event_date" type="date" required />
              </div>
              <div>
                <Label htmlFor="event-type">Art</Label>
                <select
                  id="event-type"
                  name="event_type"
                  className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  required
                >
                  {eventTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              {properties.length > 0 && (
                <div>
                  <Label htmlFor="event-property">Immobilie (optional)</Label>
                  <select
                    id="event-property"
                    name="property_id"
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  >
                    <option value="">Keine Zuordnung</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <Label htmlFor="event-desc">Beschreibung (optional)</Label>
                <textarea
                  id="event-desc"
                  name="description"
                  rows={2}
                  className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                />
              </div>
              <div>
                <Label htmlFor="event-reminder">Erinnerung (Tage vorher)</Label>
                <Input id="event-reminder" name="reminder_days" type="number" defaultValue="7" min="0" />
              </div>
              {error && <p className="text-urgent">{error}</p>}
              <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
                {loading ? "Wird gespeichert..." : "Termin speichern"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 5: Update Kalender page**

Replace `src/app/kalender/page.tsx`:

```tsx
import { AppShell } from "@/components/layout/AppShell";
import { createClient } from "@/lib/supabase/server";
import { getProperties } from "@/lib/data/properties";
import { EventList } from "@/components/kalender/EventList";
import { AddEventDialog } from "@/components/kalender/AddEventDialog";
import { MonthSelector } from "@/components/kalender/MonthSelector";
import { Suspense } from "react";

async function getEventsForMonth(year: number, month: number) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, "0")}-01`;

  const { data, error } = await supabase
    .from("events")
    .select("*, property:properties(name)")
    .eq("owner_id", user.id)
    .gte("event_date", startDate)
    .lt("event_date", endDate)
    .order("event_date");

  if (error) throw error;
  return data ?? [];
}

export default async function KalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const year = Number(params.year ?? now.getFullYear());
  const month = Number(params.month ?? now.getMonth() + 1);

  const [events, properties] = await Promise.all([
    getEventsForMonth(year, month),
    getProperties(),
  ]);

  return (
    <AppShell title="Termine">
      <div className="space-y-4">
        <AddEventDialog properties={properties.map((p) => ({ id: p.id, name: p.name }))} />
        <Suspense fallback={null}>
          <MonthSelector />
        </Suspense>
        <EventList events={events} />
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 6: Commit Kalender feature**

```bash
git add src/app/kalender/ src/components/kalender/
git commit -m "feat: implement calendar with event list, month navigation, and event creation"
```

---

## Chunk 6: Build Verification + Final Commit

### Task 6: Verify Build and Fix Issues

- [ ] **Step 1: Run build to check for errors**

```bash
npm run build
```

Expected: Build succeeds. If TypeScript errors appear, fix them in the affected files.

- [ ] **Step 2: Run lint**

```bash
npm run lint
```

Expected: No errors. Fix any issues found.

- [ ] **Step 3: Final commit if any fixes were needed**

```bash
git add -A
git commit -m "fix: resolve build and lint issues"
```
