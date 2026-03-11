# ImmoVerwalt Fundament Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Set up the Next.js project with Supabase, Tailwind theme, layout shell (Bottom Nav + Header), auth flow, and database schema — the foundation for all MVP features.

**Architecture:** Next.js App Router with Supabase for auth/DB. Server Components by default, Client Components only for interactive elements (auth forms, nav active state). Middleware redirects unauthenticated users to `/login`.

**Tech Stack:** Next.js 14+ (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase (Auth + PostgreSQL)

**Spec:** `docs/superpowers/specs/2026-03-11-immoverwalt-fundament-design.md`

---

## File Structure

```
src/
├── app/
│   ├── globals.css                # Tailwind directives + custom theme vars
│   ├── layout.tsx                 # Root layout (html, body, font, providers)
│   ├── page.tsx                   # Dashboard placeholder (redirects if not authed)
│   ├── login/
│   │   └── page.tsx               # Login/Register page
│   ├── auth/
│   │   └── callback/
│   │       └── route.ts           # Supabase auth callback (magic link)
│   ├── immobilien/
│   │   └── page.tsx               # Placeholder
│   ├── dokumente/
│   │   └── page.tsx               # Placeholder
│   └── kalender/
│       └── page.tsx               # Placeholder
├── components/
│   ├── layout/
│   │   ├── BottomNav.tsx          # Bottom navigation (4 tabs)
│   │   ├── Header.tsx             # Page header (title + optional search icon)
│   │   └── AppShell.tsx           # Combines Header + content + BottomNav
│   └── auth/
│       ├── LoginForm.tsx          # Magic link + password login
│       └── RegisterForm.tsx       # Registration form
├── lib/
│   ├── supabase/
│   │   ├── client.ts              # createBrowserClient
│   │   ├── server.ts              # createServerClient
│   │   └── middleware.ts          # Auth check helper
│   └── utils.ts                   # cn() helper
├── middleware.ts                   # Next.js middleware (auth redirect)
└── types/
    └── database.ts                # Supabase DB types (manual for now)

supabase/
└── migrations/
    └── 001_initial_schema.sql     # All tables, enums, RLS policies, triggers

tailwind.config.ts                 # Custom theme (colors, fonts, spacing)
.env.local.example                 # Required env vars template
```

---

## Chunk 1: Project Bootstrap + Theme + Layout + Auth

### Task 1: Initialize Next.js Project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `.env.local.example`

- [ ] **Step 1: Create Next.js app with TypeScript and Tailwind**

```bash
cd "C:/Users/mehls/OneDrive/Desktop/claude code ordner/immo"
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

Select defaults when prompted. This creates the project in the current directory.

- [ ] **Step 2: Install dependencies**

```bash
npm install @supabase/supabase-js @supabase/ssr lucide-react
npm install -D supabase
```

Note: `next-intl` wird erst installiert wenn i18n tatsächlich konfiguriert wird (separater Plan).

- [ ] **Step 3: Install shadcn/ui**

```bash
npx shadcn@latest init
```

Select: TypeScript, Default style, `src/app/globals.css`, CSS variables: yes, tailwind.config.ts, `@/*` import alias, React Server Components: yes.

- [ ] **Step 4: Add shadcn/ui components we need**

```bash
npx shadcn@latest add button input card separator label
```

- [ ] **Step 5: Create .env.local.example and .env.local**

Create file `.env.local.example`:
```
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Then copy it for local use:
```bash
cp .env.local.example .env.local
```

**Important:** Fill in your real Supabase project URL and anon key in `.env.local` before running the app. Get these from your Supabase project dashboard under Settings > API.

- [ ] **Step 6: Verify the app starts**

```bash
npm run dev
```

Expected: App runs on http://localhost:3000 without errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: initialize Next.js project with Tailwind, shadcn/ui, Supabase deps"
```

---

### Task 2: Configure Tailwind Theme (WCAG AAA)

**Files:**
- Modify: `tailwind.config.ts`
- Modify: `src/app/globals.css`

- [ ] **Step 0: Install tailwindcss-animate**

```bash
npm install -D tailwindcss-animate
```

Note: shadcn/ui may have installed this already. If so, npm will just confirm it.

- [ ] **Step 1: Configure custom theme in tailwind.config.ts**

Replace `tailwind.config.ts` with:
```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#1B5E20",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#0D47A1",
          foreground: "#FFFFFF",
        },
        success: {
          DEFAULT: "#2E7D32",
          foreground: "#FFFFFF",
        },
        warning: {
          DEFAULT: "#BF360C",
          foreground: "#FFFFFF",
        },
        urgent: {
          DEFAULT: "#B71C1C",
          foreground: "#FFFFFF",
        },
        background: "#FAFAFA",
        foreground: "#212121",
        muted: {
          DEFAULT: "#F5F5F5",
          foreground: "#616161",
        },
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "#212121",
        },
        border: "#E0E0E0",
        ring: "#1B5E20",
      },
      fontSize: {
        base: ["1.125rem", { lineHeight: "1.75rem" }],   // 18px body
        sm: ["1rem", { lineHeight: "1.5rem" }],           // 16px small
        lg: ["1.25rem", { lineHeight: "1.75rem" }],       // 20px
        xl: ["1.5rem", { lineHeight: "2rem" }],           // 24px h2
        "2xl": ["1.75rem", { lineHeight: "2.25rem" }],    // 28px h1
      },
      borderRadius: {
        lg: "12px",
        md: "8px",
        sm: "6px",
      },
      spacing: {
        "nav-height": "72px",
        "header-height": "56px",
      },
      minHeight: {
        "touch": "48px",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
```

- [ ] **Step 2: Update globals.css with base styles**

Replace `src/app/globals.css` with:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground text-base antialiased;
  }
  h1 {
    @apply text-2xl font-bold;
  }
  h2 {
    @apply text-xl font-bold;
  }
  /* Focus ring for accessibility — 3px primary color */
  :focus-visible {
    @apply outline-none ring-[3px] ring-primary ring-offset-2;
  }
}
```

- [ ] **Step 3: Verify theme loads**

```bash
npm run dev
```

Expected: App loads with off-white background (#FAFAFA), 18px base font.

- [ ] **Step 4: Commit**

```bash
git add tailwind.config.ts src/app/globals.css
git commit -m "style: configure WCAG AAA tailwind theme for senior accessibility"
```

---

### Task 3: Supabase Client Setup

**Files:**
- Create: `src/lib/supabase/client.ts`
- Create: `src/lib/supabase/server.ts`
- Create: `src/lib/supabase/middleware.ts`
- Create: `src/lib/utils.ts`
- Create: `src/types/database.ts`

- [ ] **Step 1: Create browser client**

Create `src/lib/supabase/client.ts`:
```ts
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

- [ ] **Step 2: Create server client**

Create `src/lib/supabase/server.ts`:
```ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from Server Component — ignore
          }
        },
      },
    }
  );
}
```

- [ ] **Step 3: Create middleware helper**

Create `src/lib/supabase/middleware.ts`:
```ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (
    !user &&
    !request.nextUrl.pathname.startsWith("/login") &&
    !request.nextUrl.pathname.startsWith("/auth")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
```

- [ ] **Step 4: Create utils**

Create `src/lib/utils.ts`:
```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

- [ ] **Step 5: Create database types**

Create `src/types/database.ts`:
```ts
export type PropertyType = "apartment" | "house" | "multi_family" | "commercial";
export type UnitStatus = "vacant" | "occupied" | "renovating";
export type DocumentCategory = "contract" | "invoice" | "correspondence" | "insurance" | "tax" | "other";
export type RentIncreaseStatus = "planned" | "sent" | "accepted" | "rejected";
export type EventType = "maintenance" | "contract_expiry" | "rent_increase" | "inspection" | "custom";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          first_name: string;
          last_name: string;
          phone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          first_name: string;
          last_name: string;
          phone?: string | null;
        };
        Update: {
          first_name?: string;
          last_name?: string;
          phone?: string | null;
        };
      };
      properties: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          street: string;
          zip_code: string;
          city: string;
          type: PropertyType;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          street: string;
          zip_code: string;
          city: string;
          type: PropertyType;
          notes?: string | null;
        };
        Update: {
          name?: string;
          street?: string;
          zip_code?: string;
          city?: string;
          type?: PropertyType;
          notes?: string | null;
        };
      };
      units: {
        Row: {
          id: string;
          property_id: string;
          name: string;
          floor: number | null;
          area_sqm: number | null;
          rooms: number | null;
          current_rent: number | null;
          status: UnitStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          property_id: string;
          name: string;
          floor?: number | null;
          area_sqm?: number | null;
          rooms?: number | null;
          current_rent?: number | null;
          status?: UnitStatus;
        };
        Update: {
          name?: string;
          floor?: number | null;
          area_sqm?: number | null;
          rooms?: number | null;
          current_rent?: number | null;
          status?: UnitStatus;
        };
      };
      tenants: {
        Row: {
          id: string;
          owner_id: string;
          unit_id: string;
          first_name: string;
          last_name: string;
          email: string | null;
          phone: string | null;
          move_in_date: string;
          move_out_date: string | null;
          contract_start: string;
          contract_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          unit_id: string;
          first_name: string;
          last_name: string;
          email?: string | null;
          phone?: string | null;
          move_in_date: string;
          move_out_date?: string | null;
          contract_start: string;
          contract_end?: string | null;
        };
        Update: {
          first_name?: string;
          last_name?: string;
          email?: string | null;
          phone?: string | null;
          move_in_date?: string;
          move_out_date?: string | null;
          contract_start?: string;
          contract_end?: string | null;
        };
      };
      documents: {
        Row: {
          id: string;
          owner_id: string;
          property_id: string | null;
          unit_id: string | null;
          tenant_id: string | null;
          category: DocumentCategory;
          title: string;
          file_path: string;
          file_size: number;
          mime_type: string;
          uploaded_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          property_id?: string | null;
          unit_id?: string | null;
          tenant_id?: string | null;
          category: DocumentCategory;
          title: string;
          file_path: string;
          file_size: number;
          mime_type: string;
        };
        Update: {
          category?: DocumentCategory;
          title?: string;
          file_path?: string;
          file_size?: number;
          mime_type?: string;
        };
      };
      rent_increases: {
        Row: {
          id: string;
          owner_id: string;
          unit_id: string;
          tenant_id: string;
          old_rent: number;
          new_rent: number;
          increase_date: string;
          legal_basis: string | null;
          status: RentIncreaseStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          unit_id: string;
          tenant_id: string;
          old_rent: number;
          new_rent: number;
          increase_date: string;
          legal_basis?: string | null;
          status?: RentIncreaseStatus;
        };
        Update: {
          old_rent?: number;
          new_rent?: number;
          increase_date?: string;
          legal_basis?: string | null;
          status?: RentIncreaseStatus;
        };
      };
      events: {
        Row: {
          id: string;
          owner_id: string;
          property_id: string | null;
          unit_id: string | null;
          tenant_id: string | null;
          title: string;
          description: string | null;
          event_date: string;
          event_type: EventType;
          reminder_days: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          property_id?: string | null;
          unit_id?: string | null;
          tenant_id?: string | null;
          title: string;
          description?: string | null;
          event_date: string;
          event_type: EventType;
          reminder_days?: number;
        };
        Update: {
          title?: string;
          description?: string | null;
          event_date?: string;
          event_type?: EventType;
          reminder_days?: number;
        };
      };
    };
  };
}
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/ src/types/
git commit -m "feat: add Supabase client setup and database types"
```

---

### Task 4: Database Migration

**Files:**
- Create: `supabase/migrations/001_initial_schema.sql`

- [ ] **Step 1: Create migration file**

Create `supabase/migrations/001_initial_schema.sql`:
```sql
-- Enums
CREATE TYPE property_type AS ENUM ('apartment', 'house', 'multi_family', 'commercial');
CREATE TYPE unit_status AS ENUM ('vacant', 'occupied', 'renovating');
CREATE TYPE document_category AS ENUM ('contract', 'invoice', 'correspondence', 'insurance', 'tax', 'other');
CREATE TYPE rent_increase_status AS ENUM ('planned', 'sent', 'accepted', 'rejected');
CREATE TYPE event_type AS ENUM ('maintenance', 'contract_expiry', 'rent_increase', 'inspection', 'custom');

-- updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- profiles
CREATE TABLE profiles (
  id uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  first_name text NOT NULL,
  last_name text NOT NULL,
  phone text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- properties
CREATE TABLE properties (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  street text NOT NULL,
  zip_code text NOT NULL,
  city text NOT NULL,
  type property_type NOT NULL,
  notes text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own properties" ON properties FOR ALL USING (auth.uid() = owner_id);
CREATE TRIGGER update_properties_updated_at BEFORE UPDATE ON properties FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- units
CREATE TABLE units (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  property_id uuid REFERENCES properties(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  floor int,
  area_sqm decimal,
  rooms decimal,
  current_rent decimal,
  status unit_status DEFAULT 'vacant' NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own units" ON units FOR ALL USING (
  EXISTS (SELECT 1 FROM properties WHERE properties.id = units.property_id AND properties.owner_id = auth.uid())
);
CREATE TRIGGER update_units_updated_at BEFORE UPDATE ON units FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- tenants
CREATE TABLE tenants (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  unit_id uuid REFERENCES units(id) ON DELETE SET NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  move_in_date date NOT NULL,
  move_out_date date,
  contract_start date NOT NULL,
  contract_end date,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own tenants" ON tenants FOR ALL USING (auth.uid() = owner_id);
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- documents
CREATE TABLE documents (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  property_id uuid REFERENCES properties(id) ON DELETE SET NULL,
  unit_id uuid REFERENCES units(id) ON DELETE SET NULL,
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  category document_category NOT NULL,
  title text NOT NULL,
  file_path text NOT NULL,
  file_size int NOT NULL,
  mime_type text NOT NULL,
  uploaded_at timestamptz DEFAULT now() NOT NULL
);
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own documents" ON documents FOR ALL USING (auth.uid() = owner_id);

-- rent_increases
CREATE TABLE rent_increases (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  unit_id uuid REFERENCES units(id) ON DELETE CASCADE NOT NULL,
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  old_rent decimal NOT NULL,
  new_rent decimal NOT NULL,
  increase_date date NOT NULL,
  legal_basis text,
  status rent_increase_status DEFAULT 'planned' NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);
ALTER TABLE rent_increases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own rent_increases" ON rent_increases FOR ALL USING (auth.uid() = owner_id);
CREATE TRIGGER update_rent_increases_updated_at BEFORE UPDATE ON rent_increases FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- events
CREATE TABLE events (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  property_id uuid REFERENCES properties(id) ON DELETE SET NULL,
  unit_id uuid REFERENCES units(id) ON DELETE SET NULL,
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  event_date date NOT NULL,
  event_type event_type NOT NULL,
  reminder_days int DEFAULT 7 NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own events" ON events FOR ALL USING (auth.uid() = owner_id);
CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Storage bucket for documents
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false);
CREATE POLICY "Users can upload own documents" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "Users can view own documents" ON storage.objects FOR SELECT USING (
  bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "Users can delete own documents" ON storage.objects FOR DELETE USING (
  bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, first_name, last_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', '')
  );
  RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

- [ ] **Step 2: Commit**

```bash
git add supabase/
git commit -m "feat: add initial database migration with all tables, RLS, and triggers"
```

---

### Task 5: Next.js Middleware (Auth Redirect)

**Files:**
- Create: `src/middleware.ts`

- [ ] **Step 1: Create middleware**

Create `src/middleware.ts`:
```ts
import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
```

- [ ] **Step 2: Commit**

```bash
git add src/middleware.ts
git commit -m "feat: add auth middleware to redirect unauthenticated users"
```

---

### Task 6: Layout Shell (Header + Bottom Nav)

**Files:**
- Create: `src/components/layout/Header.tsx`
- Create: `src/components/layout/BottomNav.tsx`
- Create: `src/components/layout/AppShell.tsx`
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Create Header component**

Create `src/components/layout/Header.tsx`:
```tsx
interface HeaderProps {
  title: string;
}

export function Header({ title }: HeaderProps) {
  return (
    <header className="sticky top-0 z-10 flex h-header-height items-center bg-white px-4 shadow-sm">
      <h1 className="text-xl font-bold text-foreground">{title}</h1>
    </header>
  );
}
```

- [ ] **Step 2: Create BottomNav component**

Create `src/components/layout/BottomNav.tsx`:
```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Home, Building2, FolderOpen, Calendar } from "lucide-react";

const navItems = [
  { href: "/", label: "Übersicht", icon: Home },
  { href: "/immobilien", label: "Immobilien", icon: Building2 },
  { href: "/dokumente", label: "Dokumente", icon: FolderOpen },
  { href: "/kalender", label: "Termine", icon: Calendar },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-10 flex h-nav-height items-center justify-around border-t border-border bg-white">
      {navItems.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-h-touch min-w-[48px] flex-col items-center justify-center gap-1 px-3 text-sm transition-colors",
              isActive
                ? "font-semibold text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-6 w-6" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
```

- [ ] **Step 3: Create AppShell component**

Create `src/components/layout/AppShell.tsx`:
```tsx
import { Header } from "./Header";
import { BottomNav } from "./BottomNav";

interface AppShellProps {
  title: string;
  children: React.ReactNode;
}

export function AppShell({ title, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header title={title} />
      <main className="mx-auto w-full max-w-[768px] flex-1 px-4 pb-[calc(theme(spacing.nav-height)+1rem)] pt-6">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
```

- [ ] **Step 4: Update root layout**

Replace `src/app/layout.tsx` with:
```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ImmoVerwalt",
  description: "Immobilienverwaltung für Senioren",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
```

- [ ] **Step 5: Verify layout renders**

```bash
npm run dev
```

Expected: Page loads without errors. Layout structure is visible.

- [ ] **Step 6: Commit**

```bash
git add src/components/layout/ src/app/layout.tsx
git commit -m "feat: add layout shell with Header, BottomNav, and AppShell"
```

---

### Task 7: Auth Pages (Login + Register + Callback)

**Files:**
- Create: `src/components/auth/LoginForm.tsx`
- Create: `src/components/auth/RegisterForm.tsx`
- Create: `src/app/login/page.tsx`
- Create: `src/app/auth/callback/route.ts`

- [ ] **Step 1: Create LoginForm component**

Create `src/components/auth/LoginForm.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export function LoginForm({ onToggleRegister }: { onToggleRegister: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();
  const router = useRouter();

  async function handleMagicLink() {
    setLoading(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(false);
    if (error) {
      setMessage("Fehler beim Senden des Links. Bitte versuchen Sie es erneut.");
    } else {
      setMessage("Ein Anmelde-Link wurde an Ihre E-Mail gesendet.");
    }
  }

  async function handlePasswordLogin() {
    setLoading(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      setMessage("E-Mail oder Passwort ist falsch.");
    } else {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="text-base font-semibold">
          E-Mail-Adresse
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="ihre@email.de"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-touch text-base"
        />
      </div>

      <Button
        onClick={handleMagicLink}
        disabled={!email || loading}
        className="min-h-touch bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90"
      >
        Link per E-Mail zuschicken
      </Button>

      <div className="flex items-center gap-4">
        <Separator className="flex-1" />
        <span className="text-sm text-muted-foreground">oder</span>
        <Separator className="flex-1" />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className="text-base font-semibold">
          Passwort
        </Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-touch text-base"
        />
      </div>

      <Button
        onClick={handlePasswordLogin}
        disabled={!email || !password || loading}
        variant="outline"
        className="min-h-touch text-base font-semibold"
      >
        Anmelden
      </Button>

      {message && (
        <p className="rounded-lg bg-muted p-3 text-center text-base">{message}</p>
      )}

      <p className="text-center text-base">
        Noch kein Konto?{" "}
        <button
          onClick={onToggleRegister}
          className="font-semibold text-secondary underline"
        >
          Registrieren
        </button>
      </p>
    </div>
  );
}
```

- [ ] **Step 2: Create RegisterForm component**

Create `src/components/auth/RegisterForm.tsx`:
```tsx
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RegisterForm({ onToggleLogin }: { onToggleLogin: () => void }) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  async function handleRegister() {
    setLoading(true);
    setMessage("");
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { first_name: firstName, last_name: lastName },
      },
    });
    setLoading(false);
    if (error) {
      setMessage("Registrierung fehlgeschlagen. Bitte versuchen Sie es erneut.");
    } else {
      setMessage("Bitte bestätigen Sie Ihre E-Mail-Adresse über den zugesendeten Link.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="firstName" className="text-base font-semibold">Vorname</Label>
        <Input
          id="firstName"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          className="min-h-touch text-base"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="lastName" className="text-base font-semibold">Nachname</Label>
        <Input
          id="lastName"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          className="min-h-touch text-base"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="regEmail" className="text-base font-semibold">E-Mail-Adresse</Label>
        <Input
          id="regEmail"
          type="email"
          placeholder="ihre@email.de"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-touch text-base"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="regPassword" className="text-base font-semibold">Passwort</Label>
        <Input
          id="regPassword"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-touch text-base"
        />
      </div>

      <Button
        onClick={handleRegister}
        disabled={!firstName || !lastName || !email || !password || loading}
        className="min-h-touch bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90"
      >
        Konto erstellen
      </Button>

      {message && (
        <p className="rounded-lg bg-muted p-3 text-center text-base">{message}</p>
      )}

      <p className="text-center text-base">
        Bereits ein Konto?{" "}
        <button
          onClick={onToggleLogin}
          className="font-semibold text-secondary underline"
        >
          Anmelden
        </button>
      </p>
    </div>
  );
}
```

- [ ] **Step 3: Create Login page**

Create `src/app/login/page.tsx`:
```tsx
"use client";

import { useState } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Home } from "lucide-react";

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-2">
          <Home className="h-12 w-12 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">ImmoVerwalt</h1>
        </div>

        {isRegister ? (
          <RegisterForm onToggleLogin={() => setIsRegister(false)} />
        ) : (
          <LoginForm onToggleRegister={() => setIsRegister(true)} />
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create auth callback route**

Create `src/app/auth/callback/route.ts`:
```ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/auth/ src/app/login/ src/app/auth/
git commit -m "feat: add login, register forms and auth callback"
```

---

### Task 8: Placeholder Pages with AppShell

**Files:**
- Modify: `src/app/page.tsx`
- Create: `src/app/immobilien/page.tsx`
- Create: `src/app/dokumente/page.tsx`
- Create: `src/app/kalender/page.tsx`

- [ ] **Step 1: Create Dashboard placeholder**

Replace `src/app/page.tsx` with:
```tsx
import { AppShell } from "@/components/layout/AppShell";

export default function DashboardPage() {
  return (
    <AppShell title="Übersicht">
      <p className="text-muted-foreground">Dashboard wird hier angezeigt.</p>
    </AppShell>
  );
}
```

- [ ] **Step 2: Create Immobilien placeholder**

Create `src/app/immobilien/page.tsx`:
```tsx
import { AppShell } from "@/components/layout/AppShell";

export default function ImmobilienPage() {
  return (
    <AppShell title="Immobilien">
      <p className="text-muted-foreground">Ihre Immobilien werden hier angezeigt.</p>
    </AppShell>
  );
}
```

- [ ] **Step 3: Create Dokumente placeholder**

Create `src/app/dokumente/page.tsx`:
```tsx
import { AppShell } from "@/components/layout/AppShell";

export default function DokumentePage() {
  return (
    <AppShell title="Dokumente">
      <p className="text-muted-foreground">Ihre Dokumente werden hier angezeigt.</p>
    </AppShell>
  );
}
```

- [ ] **Step 4: Create Kalender placeholder**

Create `src/app/kalender/page.tsx`:
```tsx
import { AppShell } from "@/components/layout/AppShell";

export default function KalenderPage() {
  return (
    <AppShell title="Termine">
      <p className="text-muted-foreground">Ihre Termine werden hier angezeigt.</p>
    </AppShell>
  );
}
```

- [ ] **Step 5: Verify all routes work**

```bash
npm run dev
```

Navigate to `/`, `/immobilien`, `/dokumente`, `/kalender`. Each should show AppShell with Header, placeholder text, and BottomNav with correct active state.

- [ ] **Step 6: Commit**

```bash
git add src/app/page.tsx src/app/immobilien/ src/app/dokumente/ src/app/kalender/
git commit -m "feat: add placeholder pages with AppShell layout"
```

---

### Task 9: Build Verification

- [ ] **Step 1: Run production build**

```bash
npm run build
```

Expected: Build succeeds without errors.

- [ ] **Step 2: Run linting**

```bash
npm run lint
```

Expected: No lint errors.

- [ ] **Step 3: Final commit if any fixes needed**

If build or lint required fixes, commit them:
```bash
git add -A
git commit -m "fix: resolve build/lint issues"
```
