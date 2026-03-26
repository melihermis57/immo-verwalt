# CLAUDE.md — Projektkontext für Claude Code

## Was ist das?

**ImmoVerwalt** — Immobilienverwaltung für Senioren (65+). Eine Next.js Web-App mit der Vermieter ihre Immobilien, Mieter, Dokumente, Finanzen und Mieterhöhungen verwalten.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Components, Server Actions)
- **DB:** Supabase (PostgreSQL + Auth + Storage)
- **Styling:** Tailwind CSS 4
- **UI:** shadcn/ui, Lucide Icons, Base UI
- **AI:** Google Gemini API (Dokument-Extraktion)
- **PDF:** jsPDF (clientseitige PDF-Generierung)
- **Tests:** Playwright (E2E), Vitest (Unit)
- **Sprache:** TypeScript 5, komplett auf Deutsch

## Setup für neue Entwickler

### 1. Repo klonen und Dependencies installieren

```bash
git clone https://github.com/melihermis57/immo-verwalt.git
cd immo-verwalt
npm install
```

### 2. Supabase einrichten

1. Erstelle ein Supabase-Projekt auf https://supabase.com
2. Gehe zu **Settings → API** und kopiere:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - anon/public Key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Gehe zu **SQL Editor** und führe die Migrations in dieser Reihenfolge aus:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_expense_enhancements.sql`
   - `supabase/migrations/003_receipt_path.sql`
   - `supabase/migrations/004a_tight_housing_market.sql`
   - `supabase/migrations/004b_historical_status.sql`
   - `supabase/migrations/005_extraction_fields.sql`
4. Erstelle einen **Storage Bucket** namens `documents` (public: off)
5. Erstelle einen Test-User unter **Authentication → Users → Add user**

### 3. Gemini API Key holen

1. Gehe zu https://aistudio.google.com/apikey
2. Erstelle einen API Key
3. Trage ihn in `.env.local` ein

### 4. Environment-Dateien erstellen

Kopiere die Beispieldateien:

```bash
cp .env.local.example .env.local
cp .env.test.example .env.test
```

Dann ausfüllen:

**.env.local:**
```
NEXT_PUBLIC_SUPABASE_URL=https://dein-projekt.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...dein-key
GEMINI_API_KEY=AIzaSy...dein-gemini-key
GEMINI_MODEL_NAME=gemini-2.0-flash
```

**.env.test** (für E2E Tests):
```
E2E_USER_EMAIL=deine-test-email@example.com
E2E_USER_PASSWORD=dein-test-passwort
```

### 5. Starten

```bash
npm run dev
```

Öffne http://localhost:3000 und logge dich mit dem Test-User ein.

## Befehle

| Befehl | Beschreibung |
|--------|-------------|
| `npm run dev` | Entwicklungsserver starten |
| `npm run build` | Produktions-Build |
| `npm run lint` | ESLint ausführen |
| `npm run test:e2e` | Playwright E2E Tests |
| `npm run test:e2e:ui` | E2E Tests mit UI |
| `npx vitest` | Unit Tests (Validation) |

## Projektstruktur

```
src/
├── app/                    # Next.js App Router Seiten
│   ├── page.tsx            # Dashboard
│   ├── login/              # Login/Registrierung
│   ├── immobilien/         # Immobilien + [id] Detail
│   ├── finanzen/           # Einnahmen/Ausgaben
│   ├── dokumente/          # Dokumentenverwaltung
│   ├── kalender/           # Termine/Fristen
│   ├── mieterhohung/       # Mieterhöhungsrechner
│   ├── einstellungen/      # Profil, Textgröße, Logout
│   ├── extraction/         # AI Extraktions-Actions
│   └── api/nebenkosten/    # Nebenkostenabrechnung API
├── components/
│   ├── auth/               # Login, Register, Logout
│   ├── dashboard/          # QuickStats, PropertyRow, Events
│   ├── immobilien/         # PropertyForm, UnitCard, EditDialog
│   ├── finanzen/           # ExpenseList, Charts, Receipt Upload
│   ├── dokumente/          # Upload, CategoryFilter, DocumentList
│   ├── kalender/           # EventList, MonthSelector
│   ├── mieterhohung/       # 4-Step Wizard, FAQ, List
│   ├── nebenkostenabrechnung/ # Wizard für Betriebskosten
│   ├── shared/             # SmartUploadDialog, LegalTooltip, TextSize
│   ├── onboarding/         # 3-Step Onboarding Wizard
│   ├── search/             # Globale Suche
│   └── ui/                 # shadcn Basis-Komponenten
├── lib/
│   ├── data/               # Supabase Data-Layer (queries)
│   ├── supabase/           # Client/Server/Middleware
│   ├── pdf/                # PDF-Generatoren
│   ├── document-extract.ts # Gemini AI Extraktion
│   ├── rent-increase-validation.ts # Mietrecht-Validierung
│   └── legal-terms.ts      # Rechtsbegriff-Definitionen
└── types/
    └── database.ts         # Supabase TypeScript Types
```

## Architektur-Entscheidungen

- **Zielgruppe:** Senioren 65+. Deshalb: große Schrift (min 16px), große Buttons (min 48px), einfache Sprache, max 3 Aktionen pro Screen
- **WCAG AAA:** Kontrast, Tastatur-Navigation, Screen Reader Support
- **Defense-in-Depth:** RLS auf DB-Level + owner_id Checks in Server Actions
- **Mietrecht:** §§ 558-559 BGB (Kappungsgrenze, Wartefrist, Modernisierung) — siehe `rent-increase-validation.ts`
- **AI Extraktion:** Gemini liest PDFs + Fotos nativ, klassifiziert Dokumenttyp, extrahiert Felder. Nutzer bestätigt immer vor dem Speichern
- **Mobile-First:** Bottom Navigation, responsive Dialoge

## Wichtige Dateien

| Datei | Beschreibung |
|-------|-------------|
| `src/lib/document-extract.ts` | Gemini API Integration, Prompts, Schema, Validierung |
| `src/lib/rent-increase-validation.ts` | Deutsches Mietrecht: Kappungsgrenze, Fristen, Modernisierung |
| `src/components/shared/SmartUploadDialog.tsx` | Einheitlicher AI-Upload für alle Seiten |
| `src/components/mieterhohung/RentIncreaseWizard.tsx` | 4-Step Mieterhöhungs-Wizard |
| `src/app/globals.css` | CSS Custom Properties, Farbschema, Basis-Schriftgrößen |
| `supabase/migrations/001_initial_schema.sql` | Komplettes DB-Schema mit RLS |

## Coding-Konventionen

- **Sprache in der UI:** Deutsch
- **Kommentare/Code:** Englisch
- **Komponenten:** React Server Components wo möglich, "use client" nur wenn nötig
- **Server Actions:** In `app/*/actions.ts`, immer mit Auth-Check
- **Styling:** Tailwind CSS Utility Classes, `text-base` minimum, `min-h-[48px]` für Buttons
- **Fehler:** Nutzerfreundliche deutsche Meldungen, technische Details nur in Console
- **Tests:** E2E mit Playwright in `e2e/`, Unit Tests mit Vitest in `src/lib/__tests__/`
