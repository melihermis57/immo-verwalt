# ImmoVerwalt — Fundament + Dashboard Design

**Datum:** 2026-03-11
**Status:** Approved

## 1. Überblick

Immobilienverwaltungssoftware für Senioren (65+). MVP Phase 1 umfasst: Dashboard, Dokumentenverwaltung, Mieterhöhungsrechner, Kalenderansicht. Optimiert für Barrierefreiheit (WCAG AAA).

## 2. Tech-Stack

| Komponente | Technologie |
|------------|-------------|
| Frontend | Next.js 14+ (App Router) + TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| Backend/DB | Supabase (PostgreSQL + Auth + Storage) |
| i18n | next-intl (Deutsch-only, vorbereitet) |
| Deployment | Vercel (SaaS) |

**Keine zusätzlichen Libraries** für State-Management — React Server Components + Supabase Client reichen für MVP.

## 3. Projektstruktur

```
src/
├── app/
│   ├── layout.tsx              # Root Layout mit Bottom Nav
│   ├── page.tsx                # Dashboard
│   ├── login/page.tsx          # Auth
│   ├── immobilien/
│   │   ├── page.tsx            # Immobilien-Liste
│   │   └── [id]/page.tsx       # Immobilien-Detail
│   ├── dokumente/page.tsx      # Dokumentenverwaltung
│   └── kalender/page.tsx       # Kalenderansicht
├── components/
│   ├── ui/                     # shadcn/ui Komponenten (angepasst)
│   ├── layout/
│   │   ├── BottomNav.tsx
│   │   └── Header.tsx
│   └── dashboard/
│       ├── Greeting.tsx
│       ├── AlertBanner.tsx
│       ├── PropertyCards.tsx
│       └── UpcomingEvents.tsx
├── lib/
│   ├── supabase/
│   │   ├── client.ts           # Browser-Client
│   │   ├── server.ts           # Server-Client
│   │   └── middleware.ts       # Auth-Middleware
│   └── utils.ts
├── messages/
│   └── de.json                 # Deutsche Übersetzungen
└── types/
    └── database.ts             # Supabase-generierte Types
```

## 4. Datenbank-Schema

### profiles
| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | uuid (FK auth.users) | PK |
| first_name | text | Vorname |
| last_name | text | Nachname |
| phone | text | Telefonnummer |
| created_at | timestamptz | Erstelldatum |
| updated_at | timestamptz | Änderungsdatum |

### properties
| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | uuid | PK |
| owner_id | uuid (FK profiles) | Eigentümer |
| name | text | Bezeichnung |
| street | text | Straße + Nr. |
| zip_code | text | PLZ |
| city | text | Stadt |
| type | property_type enum | Art der Immobilie |
| notes | text | Notizen |
| created_at | timestamptz | Erstelldatum |
| updated_at | timestamptz | Änderungsdatum |

### units
| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | uuid | PK |
| property_id | uuid (FK properties) | Zugehörige Immobilie |
| name | text | Bezeichnung (z.B. "Wohnung 2. OG links") |
| floor | int | Stockwerk |
| area_sqm | decimal | Fläche in m² |
| rooms | decimal | Zimmeranzahl |
| current_rent | decimal | Aktuelle Kaltmiete |
| status | unit_status enum | Belegungsstatus |
| created_at | timestamptz | Erstelldatum |
| updated_at | timestamptz | Änderungsdatum |

### tenants
| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | uuid | PK |
| owner_id | uuid (FK profiles) | Vermieter |
| unit_id | uuid (FK units) | Gemietete Einheit |
| first_name | text | Vorname |
| last_name | text | Nachname |
| email | text | E-Mail |
| phone | text | Telefon |
| move_in_date | date | Einzugsdatum |
| move_out_date | date | Auszugsdatum (nullable) |
| contract_start | date | Vertragsbeginn |
| contract_end | date | Vertragsende (nullable) |
| created_at | timestamptz | Erstelldatum |
| updated_at | timestamptz | Änderungsdatum |

**Hinweis:** Mehrere Mieter pro Einheit sind möglich (z.B. Ehepaar). Jeder Mieter bekommt einen eigenen Eintrag mit derselben `unit_id`.

### documents
| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | uuid | PK |
| owner_id | uuid (FK profiles) | Eigentümer |
| property_id | uuid (FK properties, nullable) | Zugehörige Immobilie |
| unit_id | uuid (FK units, nullable) | Zugehörige Einheit |
| tenant_id | uuid (FK tenants, nullable) | Zugehöriger Mieter |
| category | document_category enum | Kategorie |
| title | text | Titel |
| file_path | text | Supabase Storage Pfad |
| file_size | int | Dateigröße in Bytes |
| mime_type | text | MIME-Typ |
| uploaded_at | timestamptz | Hochgeladen am |

### rent_increases
| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | uuid | PK |
| owner_id | uuid (FK profiles) | Vermieter |
| unit_id | uuid (FK units) | Einheit |
| tenant_id | uuid (FK tenants) | Mieter |
| old_rent | decimal | Alte Miete |
| new_rent | decimal | Neue Miete |
| increase_date | date | Erhöhungsdatum |
| legal_basis | text | Rechtsgrundlage |
| status | rent_increase_status enum | Status |
| created_at | timestamptz | Erstelldatum |
| updated_at | timestamptz | Änderungsdatum |

### events
| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | uuid | PK |
| owner_id | uuid (FK profiles) | Eigentümer |
| property_id | uuid (FK properties, nullable) | Zugehörige Immobilie |
| unit_id | uuid (FK units, nullable) | Zugehörige Einheit |
| tenant_id | uuid (FK tenants, nullable) | Zugehöriger Mieter |
| title | text | Titel des Termins |
| description | text | Beschreibung (nullable) |
| event_date | date | Datum des Termins |
| event_type | event_type enum | Art des Termins |
| reminder_days | int | Tage vorher erinnern (default: 7) |
| created_at | timestamptz | Erstelldatum |
| updated_at | timestamptz | Änderungsdatum |

### Enums
- `property_type`: apartment, house, multi_family, commercial
- `unit_status`: vacant, occupied, renovating
- `document_category`: contract, invoice, correspondence, insurance, tax, other
- `rent_increase_status`: planned, sent, accepted, rejected
- `event_type`: maintenance, contract_expiry, rent_increase, inspection, custom

### Sicherheit
- Row Level Security (RLS) auf allen Tabellen
- Jeder Nutzer sieht nur Daten mit eigenem `owner_id`

## 5. Navigation

Bottom Navigation mit 4 Tabs, immer sichtbar (auch Desktop):

| Icon | Label | Route |
|------|-------|-------|
| Haus | Übersicht | `/` |
| Gebäude | Immobilien | `/immobilien` |
| Ordner | Dokumente | `/dokumente` |
| Kalender | Termine | `/kalender` |

- Touch-Target: min. 48x48px pro Item
- Bottom Nav Höhe: 72px
- Aktiver Tab: Primärfarbe + fetter Text
- Content max-width: 768px, zentriert
- Kein Hamburger-Menü

## 6. Dashboard

Startseite nach Login. Zeigt auf einen Blick was wichtig ist.

**Sektionen (von oben nach unten):**

1. **Begrüßung** — "Guten Morgen, Renate" (tageszeitabhängig)
2. **Hinweis-Banner** — Nur wenn Aktionen nötig (Mieterhöhung möglich, Vertrag läuft ab). Ampelfarben.
3. **Immobilien-Kacheln** — Je eine Kachel pro Immobilie, klickbar, mit Statusfarbe (grün/gelb/rot)
4. **Nächste Termine** — 3-5 kommende Termine, Link zu Kalender

**Datenquellen:**
- Hinweise: Berechnung aus rent_increases + tenants (Vertrag) + documents (fehlend)
- Kacheln: properties + Aggregation aus units
- Termine: events-Tabelle (siehe Schema Sektion 4)

## 7. Auth-Flow

**Magic Link als Standard**, Passwort als Alternative.

Login-Seite:
1. E-Mail-Eingabefeld (groß, 48px)
2. "Link per E-Mail zuschicken" Button (Primär, grün)
3. Trennlinie "oder"
4. Passwort-Feld + "Anmelden" Button (Sekundär)

**Registrierung:** Zusätzlich Vor-/Nachname. Onboarding: Name bestätigen, erste Immobilie anlegen, fertig.

**Session-Dauer:** 6 Monate (via Supabase JWT expiry + Refresh Tokens). Senioren sollen sich praktisch nie neu einloggen müssen.

**Supabase-Funktionen:**
- `supabase.auth.signInWithOtp()` — Magic Link
- `supabase.auth.signInWithPassword()` — Passwort
- Middleware prüft Auth-Status

## 8. Tailwind-Theme & Barrierefreiheit

### Farbpalette (WCAG AAA)
| Zweck | Farbe | Kontrast auf Weiß |
|-------|-------|--------------------|
| Primär | #1B5E20 (Dunkelgrün) | 10.5:1 |
| Sekundär | #0D47A1 (Dunkelblau) | 9.8:1 |
| Erfolg | #2E7D32 | 7.5:1 |
| Warnung | #BF360C (Dunkelorange) | 7.3:1 |
| Dringend | #B71C1C (Dunkelrot) | 8.4:1 |
| Hintergrund | #FAFAFA | — |
| Text | #212121 | 16.1:1 |
| Muted | #616161 | 7.2:1 |

### Typografie
| Element | Größe | Gewicht |
|---------|-------|---------|
| Body | 18px (1.125rem) | 400 |
| Labels/Buttons | 18px | 600 |
| h1 | 28px (1.75rem) | 700 |
| h2 | 24px (1.5rem) | 700 |
| Kleine Hinweise | 16px (1rem) | 400 |

### Spacing & Interaktion
- Buttons: min. 48px Höhe, 16px horizontales Padding
- Kacheln: 16px Padding, 12px Gap
- Sektions-Abstände: 24px
- Border-Radius: 12px
- Focus-Ring: 3px, Primärfarbe
- Kein Dark Mode im MVP

## 9. Skalierung & Grenzen

- Optimiert für 1-20 Immobilien pro Nutzer
- Flexibles Immobilie → Einheiten → Mieter Modell
- Einzelwohnung = 1 Property mit 1 Unit
- Mehrfamilienhaus = 1 Property mit N Units
- i18n vorbereitet via next-intl, aber Deutsch-only im MVP

## 10. Supabase Storage

- Bucket: `documents` (privat, RLS-geschützt)
- Max. Dateigröße: 10 MB
- Erlaubte Typen: PDF, JPG, PNG (application/pdf, image/jpeg, image/png)
- Pfad-Konvention: `{owner_id}/{property_id}/{filename}`

## 11. Suche

Einfache Suche über Supabase Full-Text-Search auf:
- `documents.title`
- `tenants.first_name`, `tenants.last_name`
- `properties.name`, `properties.street`

Umsetzung via PostgreSQL `tsvector`/`tsquery` mit deutscher Konfiguration. Eine globale Suchleiste ist kein eigener Nav-Tab, sondern über ein Suchicon im Header erreichbar.

## 12. Mieterhöhungsrechner

Wird in einem separaten Spec detailliert. Grundlagen:
- Rechtsgrundlage: BGB §558 (Kappungsgrenze, Mietspiegelvergleich)
- Zugang: Über Immobilien-/Mieter-Detailseite oder Dashboard-Hinweis
- Ergebnis: Berechnet maximale Erhöhung, erstellt `rent_increases`-Eintrag
- Erinnerungen: Automatische Events bei geplanten Erhöhungen

## 13. Hinweise

- Das Mockup unter `mockup-dashboard.html` dient nur als grobe Orientierung. Dieses Spec-Dokument ist die autoritative Quelle für Design-Entscheidungen (Farben, Navigation, Layout).
- Jede Tabelle hat `updated_at` mit automatischem Trigger bei Änderung.
- Max 3 Aktionen pro Screen (PRD-Anforderung) — wird in den jeweiligen Feature-Specs detailliert.
