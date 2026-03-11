# ImmoVerwalt - Architecture & Design Specification

## Overview
Immobilienverwaltungssoftware für Senioren (65+). SaaS-Webanwendung mit Mobile-First responsive Design. MVP Phase 1 umfasst Dashboard, Dokumentenverwaltung, Mieterhöhungsrechner und Kalenderansicht.

## Tech Stack
- **Frontend:** Next.js 14+ (App Router) + TypeScript + Tailwind CSS
- **Backend/DB:** Supabase (PostgreSQL + Auth + Storage + Row Level Security)
- **Fonts:** Inter (body), Playfair Display (headings)
- **Hosting:** Vercel (Frontend) + Supabase Cloud (Backend)
- **Auth:** E-Mail + Passwort + Magic Link (beides)

## Data Model

### Core Tables

**users**
- id (uuid, PK), email, full_name, created_at, settings (jsonb)

**properties**
- id (uuid, PK), user_id (FK → users), name, street, city, zip_code, type (enum: MFH/EFH)

**units**
- id (uuid, PK), property_id (FK → properties), name, floor, size_sqm, rooms, current_rent, rent_since

**tenants**
- id (uuid, PK), unit_id (FK → units), first_name, last_name, email, phone, move_in_date, contract_end

**documents**
- id (uuid, PK), unit_id (FK → units), tenant_id (FK → tenants), type (enum), file_path, uploaded_at

**rent_increases**
- id (uuid, PK), unit_id (FK → units), old_rent, new_rent, effective_date, mietspiegel_value, status (enum: pending/approved/sent)

**reminders**
- id (uuid, PK), user_id (FK → users), unit_id (FK → units), type (enum: mieterhöhung/vertrag_ende/wartung/kündigung/custom), title, due_date, remind_days_before (int[]), status (enum: pending/done), is_recurring, recurrence_rule

**expenses**
- id (uuid, PK), unit_id (FK → units), property_id (FK → properties), type (enum: reparatur/versicherung/steuer/hausgeld/sonstiges), amount, date, description, receipt_doc_id (FK → documents)

**notes**
- id (uuid, PK), unit_id (FK → units), tenant_id (FK → tenants), content, created_at

### Row Level Security
Alle Tabellen verwenden RLS-Policies: `auth.uid() = user_id` (direkt oder über JOIN).

## Brand & Design System

### Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| primary | #1B4F72 | Sidebar, headings, timeline dates |
| primary-dark | #102C40 | Sidebar background |
| primary-light | #2471A3 | Hero gradient endpoint |
| teal | #2A7F6F | CTAs, links, active states, badges |
| teal-light | #E8F5F1 | Hover backgrounds |
| amber | #C17817 | Warnings |
| amber-light | #FFF4E0 | Warning backgrounds |
| success | #2E7D32 | Positive states |
| error | #B71C1C | Errors, urgent alerts |
| bg | #F6F2EC | Main background (warm) |
| card | #FFFFFF | Card backgrounds |
| cream | #FDFBF7 | Header background |
| warm | #F5EDE3 | Icon backgrounds, accents |
| text | #1A1A2E | Primary text |
| text-2 | #4A4A5A | Secondary text |
| text-3 | #7A7A8A | Muted text |
| border | #E8E0D6 | Borders, dividers |

### Typography
- **Headings:** Playfair Display, 600-700 weight, serif
- **Body:** Inter, 500 weight, sans-serif
- **Body size:** 16px minimum, 18px recommended
- **Line height:** 1.5
- **Max line width:** 65 characters
- **Alignment:** Left-aligned only

### Spacing System (8px grid)
- s1: 8px, s2: 16px, s3: 24px, s4: 32px, s5: 40px, s6: 48px

### Border Radius
- sm: 8px (inputs), md: 12px (buttons, nav items), lg: 16px (cards), xl: 24px (hero)

### Shadows
- sm: `0 2px 8px rgba(26,26,46,0.06)` (cards)
- lg: `0 8px 32px rgba(26,26,46,0.1)` (hover)

### Accessibility (WCAG AAA)
- Alle Text-Farben passieren 7:1 Kontrast auf ihrem Hintergrund
- Status verwendet Farbe + Text (nie Farbe allein)
- Min. Touch-Target: 44x44px
- Adjustierbare Textgröße

## App Structure

### Pages (Next.js App Router)
```
app/
├── layout.tsx              (Root-Layout mit Sidebar)
├── page.tsx                (Dashboard / Übersicht)
├── login/page.tsx          (Login)
├── immobilien/
│   ├── page.tsx            (Immobilien-Liste)
│   └── [id]/page.tsx       (Immobilien-Detail)
├── mieter/
│   ├── page.tsx            (Mieter-Liste)
│   └── [id]/page.tsx       (Mieter-Detail)
├── dokumente/page.tsx      (Dokumente-Übersicht)
├── finanzen/page.tsx       (Einnahmen/Ausgaben)
├── kalender/page.tsx       (Kalender/Termine)
└── einstellungen/page.tsx  (Einstellungen)
```

### Layout
- **Sidebar** (260px, collapsible): Logo, Navigation (7 Menüpunkte), User-Profil unten
- **Header** (sticky): Suchleiste, Benachrichtigungs-Glocke
- **Content** (max-width 1100px): Seiteninhalt

### Dashboard-Aufbau
1. Hero-Banner mit Begrüßung + KPIs (Monatsmiete, Wohneinheiten, Belegung)
2. Alert-Karten (Mieterhöhung, Vertragsende, etc.)
3. Quick Actions (3 Buttons: Dokument hochladen, Finanzen, Mieter hinzufügen)
4. Two-Column Grid: Immobilien-Liste + Mini-Chart | Nächste Termine

## Anti-Patterns (vermeiden)
- Keine lila/indigo Gradients
- Keine Emojis als Icons (SVG-Icons verwenden)
- Kein reines #000000 oder #FFFFFF
- Keine Pie-Charts
- Nicht mehr als 3 Aktionen pro Screen
- Keine zentrierten Daten/Metriken
- Kein generischer SaaS-Look
