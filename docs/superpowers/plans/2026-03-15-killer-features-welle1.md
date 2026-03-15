# Killer-Features Welle 1 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign Dashboard to compact list rows with smart attention system, add global search across all entities, and create a finance overview page (rename "Miete" to "Finanzen").

**Architecture:** Server components fetch enriched data (attention counts, rent totals, search results) via data access layer. Dashboard gets new compact PropertyRow component replacing PropertyCards grid. Header gets notification bell + search bar. "Miete" tab becomes "Finanzen" with sub-sections for finance overview and rent increases.

**Tech Stack:** Next.js Server Components, Server Actions, Supabase PostgreSQL, Tailwind CSS, Lucide React Icons

---

## File Structure

### New Files
- `src/components/dashboard/PropertyRow.tsx` — Compact list row per property (replaces grid cards)
- `src/components/dashboard/QuickStats.tsx` — Stats bar (total rent, occupancy, property count)
- `src/components/dashboard/NotificationBell.tsx` — Bell icon with badge + dropdown panel
- `src/components/dashboard/NotificationPanel.tsx` — Dropdown content with notification list
- `src/components/search/GlobalSearch.tsx` — Search bar + results dropdown (client component)
- `src/app/finanzen/page.tsx` — Finance overview page
- `src/app/finanzen/actions.ts` — Finance export server action
- `src/components/finanzen/FinanceOverview.tsx` — Total rent, per-property breakdown
- `src/components/finanzen/VacancyWarning.tsx` — Vacancy cost card
- `src/lib/data/search.ts` — Global search data access
- `src/lib/data/notifications.ts` — Notification/attention logic
- `src/lib/data/finance.ts` — Finance calculations

### Modified Files
- `src/components/layout/Header.tsx` — Add notification bell
- `src/components/layout/BottomNav.tsx` — Rename "Miete" to "Finanzen", change route
- `src/components/layout/AppShell.tsx` — Pass notification data to Header
- `src/app/page.tsx` — Use new dashboard components
- `src/lib/data/dashboard.ts` — Enrich with attention counts, rent totals
- `src/app/mieterhohung/page.tsx` — Keep as-is, linked from Finanzen page

### Deleted Files
- `src/components/dashboard/Greeting.tsx` — Replaced by Header "PORTFOLIO / Name"
- `src/components/dashboard/AlertBanner.tsx` — Replaced by notification system
- `src/components/dashboard/PropertyCards.tsx` — Replaced by PropertyRow list

---

## Task 1: Enrich Dashboard Data Layer

**Files:**
- Modify: `src/lib/data/dashboard.ts`
- Create: `src/lib/data/notifications.ts`
- Create: `src/lib/data/finance.ts`

- [ ] **Step 1: Create notifications data module**

Create `src/lib/data/notifications.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";

export type Notification = {
  id: string;
  type: "contract_expiry" | "vacancy" | "rent_increase" | "event";
  title: string;
  message: string;
  link: string;
  urgency: "warning" | "urgent";
  created_at: string;
};

export async function getNotifications(): Promise<Notification[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const notifications: Notification[] = [];

  // 1. Expiring contracts (< 90 days)
  const { data: tenants } = await supabase
    .from("tenants")
    .select("id, first_name, last_name, contract_end, unit_id, units(name, property_id, properties(name))")
    .eq("owner_id", user.id)
    .not("contract_end", "is", null);

  if (tenants) {
    for (const t of tenants) {
      if (!t.contract_end) continue;
      const daysLeft = Math.ceil(
        (new Date(t.contract_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      if (daysLeft > 0 && daysLeft <= 90) {
        const unit = t.units as any;
        const property = unit?.properties as any;
        notifications.push({
          id: `contract-${t.id}`,
          type: "contract_expiry",
          title: "Vertrag läuft aus",
          message: `${t.first_name} ${t.last_name}, ${property?.name || ""} — noch ${daysLeft} Tage`,
          link: `/immobilien/${unit?.property_id}`,
          urgency: daysLeft <= 30 ? "urgent" : "warning",
          created_at: new Date().toISOString(),
        });
      }
    }
  }

  // 2. Vacant units
  const { data: vacantUnits } = await supabase
    .from("units")
    .select("id, name, current_rent, status, updated_at, property_id, properties(name)")
    .eq("status", "vacant");

  if (vacantUnits) {
    for (const u of vacantUnits) {
      const property = (u as any).properties;
      notifications.push({
        id: `vacancy-${u.id}`,
        type: "vacancy",
        title: "Wohnung leer",
        message: `${u.name}, ${property?.name || ""}`,
        link: `/immobilien/${u.property_id}`,
        urgency: "warning",
        created_at: u.updated_at || new Date().toISOString(),
      });
    }
  }

  // 3. Possible rent increases (last increase > 15 months ago or never)
  const { data: occupiedUnits } = await supabase
    .from("units")
    .select("id, name, current_rent, property_id, properties(name)")
    .eq("status", "occupied");

  if (occupiedUnits) {
    const { data: recentIncreases } = await supabase
      .from("rent_increases")
      .select("unit_id, increase_date")
      .in("status", ["accepted", "sent", "planned"]);

    const increaseMap = new Map<string, string>();
    if (recentIncreases) {
      for (const ri of recentIncreases) {
        const existing = increaseMap.get(ri.unit_id);
        if (!existing || ri.increase_date > existing) {
          increaseMap.set(ri.unit_id, ri.increase_date);
        }
      }
    }

    for (const u of occupiedUnits) {
      const lastIncrease = increaseMap.get(u.id);
      const monthsAgo = lastIncrease
        ? Math.floor((Date.now() - new Date(lastIncrease).getTime()) / (1000 * 60 * 60 * 24 * 30))
        : 999;

      if (monthsAgo >= 15) {
        const property = (u as any).properties;
        const maxIncrease = Math.round((u.current_rent || 0) * 0.2);
        notifications.push({
          id: `rent-${u.id}`,
          type: "rent_increase",
          title: "Mieterhöhung möglich",
          message: `${u.name}, ${property?.name || ""} — bis zu ${maxIncrease}€ mehr`,
          link: `/finanzen`,
          urgency: "warning",
          created_at: new Date().toISOString(),
        });
      }
    }
  }

  return notifications;
}
```

- [ ] **Step 2: Create finance data module**

Create `src/lib/data/finance.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";

export type PropertyFinance = {
  id: string;
  name: string;
  totalRent: number;
  occupiedUnits: number;
  totalUnits: number;
};

export type VacancyInfo = {
  unitId: string;
  unitName: string;
  propertyName: string;
  propertyId: string;
  lastRent: number;
  vacantSince: string;
  monthsVacant: number;
  lostRevenue: number;
};

export type FinanceData = {
  totalMonthlyRent: number;
  totalOccupied: number;
  totalUnits: number;
  properties: PropertyFinance[];
  vacancies: VacancyInfo[];
};

export async function getFinanceData(): Promise<FinanceData> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { totalMonthlyRent: 0, totalOccupied: 0, totalUnits: 0, properties: [], vacancies: [] };

  const { data: properties } = await supabase
    .from("properties")
    .select("id, name, units(id, name, current_rent, status, updated_at)")
    .eq("owner_id", user.id)
    .order("name");

  const result: FinanceData = {
    totalMonthlyRent: 0,
    totalOccupied: 0,
    totalUnits: 0,
    properties: [],
    vacancies: [],
  };

  if (!properties) return result;

  for (const p of properties) {
    const units = (p.units || []) as any[];
    const occupied = units.filter((u: any) => u.status === "occupied");
    const totalRent = occupied.reduce((sum: number, u: any) => sum + (u.current_rent || 0), 0);

    result.properties.push({
      id: p.id,
      name: p.name,
      totalRent,
      occupiedUnits: occupied.length,
      totalUnits: units.length,
    });

    result.totalMonthlyRent += totalRent;
    result.totalOccupied += occupied.length;
    result.totalUnits += units.length;

    // Vacancies
    for (const u of units) {
      if (u.status === "vacant" && u.current_rent) {
        const vacantSince = u.updated_at || new Date().toISOString();
        const monthsVacant = Math.max(1, Math.floor(
          (Date.now() - new Date(vacantSince).getTime()) / (1000 * 60 * 60 * 24 * 30)
        ));
        result.vacancies.push({
          unitId: u.id,
          unitName: u.name,
          propertyName: p.name,
          propertyId: p.id,
          lastRent: u.current_rent,
          vacantSince,
          monthsVacant,
          lostRevenue: u.current_rent * monthsVacant,
        });
      }
    }
  }

  return result;
}
```

- [ ] **Step 3: Update dashboard data to include attention counts**

Modify `src/lib/data/dashboard.ts` — add `attentionCount` and `totalRent` per property to the return type. Add a new function `getPropertyAttentionItems`:

```typescript
// Add to existing types:
export type AttentionItem = {
  type: "vacancy" | "contract_expiry" | "rent_increase";
  message: string;
};

// Add attentionItems and totalRent to PropertyWithUnits type

// Add function to compute attention items per property
export function getPropertyAttentionItems(
  units: PropertyWithUnits["units"]
): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const unit of units) {
    if (unit.status === "vacant") {
      items.push({ type: "vacancy", message: `${unit.name || "Einheit"} leer` });
    }
    if (unit.tenants) {
      for (const t of unit.tenants) {
        if (t.contract_end) {
          const daysLeft = Math.ceil(
            (new Date(t.contract_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
          );
          if (daysLeft > 0 && daysLeft <= 90) {
            items.push({
              type: "contract_expiry",
              message: `Vertrag ${t.first_name || ""} ${t.last_name || ""} (${daysLeft} Tage)`,
            });
          }
        }
      }
    }
  }
  return items;
}
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/data/notifications.ts src/lib/data/finance.ts src/lib/data/dashboard.ts
git commit -m "feat: add notifications, finance, and attention data layers"
```

---

## Task 2: Redesign Header with Notification Bell

**Files:**
- Modify: `src/components/layout/Header.tsx`
- Create: `src/components/dashboard/NotificationBell.tsx`
- Create: `src/components/dashboard/NotificationPanel.tsx`
- Modify: `src/components/layout/AppShell.tsx`

- [ ] **Step 1: Create NotificationPanel component**

Create `src/components/dashboard/NotificationPanel.tsx` — client component with notification list dropdown. Shows each notification with icon, title, message, urgency color. "Alle gelesen" button at top.

- [ ] **Step 2: Create NotificationBell component**

Create `src/components/dashboard/NotificationBell.tsx` — client component with bell SVG icon in a bordered button (42x42px, rounded-lg, border). Badge shows count in urgent color. Click toggles NotificationPanel. Close on click outside.

- [ ] **Step 3: Update Header**

Modify `src/components/layout/Header.tsx`:
- Add optional props: `showPortfolio?: boolean`, `userName?: string`, `notifications?: Notification[]`
- When `showPortfolio` is true: render "PORTFOLIO" label (text-xs, muted-foreground, tracking-wide) + userName (text-xl, font-extrabold) instead of title
- Add NotificationBell on the right side
- Keep existing white bg + shadow-sm

- [ ] **Step 4: Update AppShell to pass data to Header**

Modify `src/components/layout/AppShell.tsx`:
- Add optional props: `showPortfolio`, `userName`, `notifications`
- Pass through to Header

- [ ] **Step 5: Commit**

```bash
git add src/components/dashboard/NotificationBell.tsx src/components/dashboard/NotificationPanel.tsx src/components/layout/Header.tsx src/components/layout/AppShell.tsx
git commit -m "feat: add notification bell to header with dropdown panel"
```

---

## Task 3: Redesign Dashboard — Compact Property Rows

**Files:**
- Create: `src/components/dashboard/QuickStats.tsx`
- Create: `src/components/dashboard/PropertyRow.tsx`
- Modify: `src/app/page.tsx`
- Delete content of: `src/components/dashboard/Greeting.tsx` (keep file, export empty/null)
- Delete content of: `src/components/dashboard/AlertBanner.tsx` (keep file, export empty/null)

- [ ] **Step 1: Create QuickStats component**

Create `src/components/dashboard/QuickStats.tsx`:
- White card with border (1.5px solid border), rounded-xl
- 3 columns with vertical dividers: Miete/Monat (success color) | X/Y Vermietet | N Objekte
- Props: `totalRent: number`, `occupied: number`, `totalUnits: number`, `propertyCount: number`

- [ ] **Step 2: Create PropertyRow component**

Create `src/components/dashboard/PropertyRow.tsx`:
- Compact row per property (Link to `/immobilien/${id}`)
- Layout: `flex items-center gap-3`
  - Left: 10px color dot (green/yellow/red)
  - Middle: Name (font-bold) + Type/City (muted), optional attention badge (⚠ N or ❗N)
  - Right: Rent/month (font-bold) + X/Y occupancy
  - End: Chevron icon
- Border-left 4px in warning/urgent color when has attention items
- White bg, border, rounded-xl
- Props: property data + attention items array

- [ ] **Step 3: Update Dashboard page**

Modify `src/app/page.tsx`:
- Import new components: QuickStats, PropertyRow
- Import getNotifications, getPropertyAttentionItems
- AppShell: set `showPortfolio={true}`, `userName={data.firstName}`, pass notifications
- Remove Greeting, AlertBanner
- Add QuickStats with computed totals
- Section label "IMMOBILIEN" (text-xs font-semibold text-muted-foreground tracking-widest)
- Map properties to PropertyRow components
- Keep UpcomingEvents at bottom with section label "NÄCHSTE TERMINE"

- [ ] **Step 4: Deprecate old components**

Update `src/components/dashboard/Greeting.tsx` to export `() => null`.
Update `src/components/dashboard/AlertBanner.tsx` to export `() => null`.

- [ ] **Step 5: Verify build**

```bash
npm run build
```

- [ ] **Step 6: Commit**

```bash
git add src/components/dashboard/ src/app/page.tsx
git commit -m "feat: redesign dashboard with compact property rows and quick stats"
```

---

## Task 4: Global Search

**Files:**
- Create: `src/lib/data/search.ts`
- Create: `src/components/search/GlobalSearch.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Create search data module**

Create `src/lib/data/search.ts`:

```typescript
"use server";

import { createClient } from "@/lib/supabase/server";

export type SearchResult = {
  tenants: Array<{ id: string; firstName: string; lastName: string; unitName: string; propertyName: string; propertyId: string }>;
  documents: Array<{ id: string; title: string; category: string; propertyName: string | null }>;
  events: Array<{ id: string; title: string; eventDate: string; propertyName: string | null }>;
};

export async function searchGlobal(query: string): Promise<SearchResult> {
  if (!query || query.length < 2) return { tenants: [], documents: [], events: [] };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { tenants: [], documents: [], events: [] };

  const searchPattern = `%${query}%`;

  const [tenantsRes, docsRes, eventsRes] = await Promise.all([
    supabase
      .from("tenants")
      .select("id, first_name, last_name, units(name, property_id, properties(name))")
      .eq("owner_id", user.id)
      .or(`first_name.ilike.${searchPattern},last_name.ilike.${searchPattern}`)
      .limit(5),
    supabase
      .from("documents")
      .select("id, title, category, properties(name)")
      .eq("owner_id", user.id)
      .ilike("title", searchPattern)
      .limit(5),
    supabase
      .from("events")
      .select("id, title, event_date, properties(name)")
      .eq("owner_id", user.id)
      .ilike("title", searchPattern)
      .limit(5),
  ]);

  return {
    tenants: (tenantsRes.data || []).map((t: any) => ({
      id: t.id,
      firstName: t.first_name,
      lastName: t.last_name,
      unitName: t.units?.name || "",
      propertyName: t.units?.properties?.name || "",
      propertyId: t.units?.property_id || "",
    })),
    documents: (docsRes.data || []).map((d: any) => ({
      id: d.id,
      title: d.title,
      category: d.category,
      propertyName: d.properties?.name || null,
    })),
    events: (eventsRes.data || []).map((e: any) => ({
      id: e.id,
      title: e.title,
      eventDate: e.event_date,
      propertyName: e.properties?.name || null,
    })),
  };
}
```

- [ ] **Step 2: Create GlobalSearch component**

Create `src/components/search/GlobalSearch.tsx`:
- "use client" component
- Search input with search icon, placeholder "Mieter, Immobilie, Dokument suchen…"
- White bg, border, rounded-xl, focus ring in primary
- Debounced input (300ms) calls searchGlobal server action
- Results dropdown: grouped by type (MIETER, DOKUMENTE, TERMINE)
- Each result row: icon/avatar + title (match bold) + subtitle
- Mieter: Initials circle (primary bg) + name + property
- Dokumente: FileText icon + title + category
- Termine: Calendar icon + title + date
- Click navigates to relevant page
- Close on blur/escape

- [ ] **Step 3: Add GlobalSearch to Dashboard**

Modify `src/app/page.tsx`:
- Add GlobalSearch component between Header area and QuickStats

- [ ] **Step 4: Verify build**

```bash
npm run build
```

- [ ] **Step 5: Commit**

```bash
git add src/lib/data/search.ts src/components/search/GlobalSearch.tsx src/app/page.tsx
git commit -m "feat: add global search across tenants, documents, and events"
```

---

## Task 5: Finance Overview Page

**Files:**
- Create: `src/app/finanzen/page.tsx`
- Create: `src/components/finanzen/FinanceOverview.tsx`
- Create: `src/components/finanzen/VacancyWarning.tsx`
- Modify: `src/components/layout/BottomNav.tsx`

- [ ] **Step 1: Create FinanceOverview component**

Create `src/components/finanzen/FinanceOverview.tsx`:
- Total rent card: large number in success color, subtitle with occupancy
- Per-property list: white card with border, rows with name + occupancy + rent
- Props: FinanceData

- [ ] **Step 2: Create VacancyWarning component**

Create `src/components/finanzen/VacancyWarning.tsx`:
- Card with warning border-left 4px
- Shows: unit name + property name + "leer seit X Monaten"
- Right side: lost revenue in urgent color with "-" prefix
- Props: VacancyInfo[]

- [ ] **Step 3: Create Finanzen page**

Create `src/app/finanzen/page.tsx`:

```typescript
import { AppShell } from "@/components/layout/AppShell";
import { FinanceOverview } from "@/components/finanzen/FinanceOverview";
import { VacancyWarning } from "@/components/finanzen/VacancyWarning";
import { RentIncreaseForm } from "@/components/mieterhohung/RentIncreaseForm";
import { RentIncreaseList } from "@/components/mieterhohung/RentIncreaseList";
import { getFinanceData } from "@/lib/data/finance";
import { getRentIncreases, getUnitsWithTenants } from "@/lib/data/rent-increases";

export default async function FinanzenPage() {
  const [financeData, increases, units] = await Promise.all([
    getFinanceData(),
    getRentIncreases(),
    getUnitsWithTenants(),
  ]);

  return (
    <AppShell title="Finanzen">
      <div className="space-y-6">
        <FinanceOverview data={financeData} />
        {financeData.vacancies.length > 0 && (
          <VacancyWarning vacancies={financeData.vacancies} />
        )}
        <div>
          <h2 className="mb-3 text-xs font-semibold tracking-widest text-muted-foreground">
            MIETERHÖHUNG
          </h2>
          <div className="space-y-4">
            <RentIncreaseForm units={units} />
            <RentIncreaseList increases={increases} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 4: Update BottomNav**

Modify `src/components/layout/BottomNav.tsx`:
- Change 3rd item: label "Miete" → "Finanzen", route "/mieterhohung" → "/finanzen", icon TrendingUp → Wallet (from lucide-react)

- [ ] **Step 5: Keep old mieterhohung route working**

The old `/mieterhohung` page stays as-is for direct links. No redirect needed — the Finanzen page includes the same components.

- [ ] **Step 6: Verify build**

```bash
npm run build
```

- [ ] **Step 7: Commit**

```bash
git add src/app/finanzen/ src/components/finanzen/ src/components/layout/BottomNav.tsx
git commit -m "feat: add finance overview page, rename Miete tab to Finanzen"
```

---

## Task 6: Final Integration & Cleanup

**Files:**
- Modify: `src/app/page.tsx` — final wiring
- Verify all routes work

- [ ] **Step 1: Wire everything together in Dashboard**

Final `src/app/page.tsx` should:
1. Fetch dashboard data + notifications + finance totals in parallel
2. Pass notifications to AppShell for header bell
3. Render: GlobalSearch → QuickStats → "IMMOBILIEN" label → PropertyRow list → "NÄCHSTE TERMINE" label → UpcomingEvents

- [ ] **Step 2: Full build verification**

```bash
npm run build
```

Expect: Clean build, no errors, all routes compile.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: complete Welle 1 - smart dashboard, global search, finance overview"
```
