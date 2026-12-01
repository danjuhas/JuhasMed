# JuhasMed — Integrated Clinic Management PWA

A mobile-first Progressive Web App (PWA) for **Integrated Medical Clinic Management**, combining appointment scheduling, patient and doctor rosters, procedure-based automatic FEFO (*First Expired, First Out*) inventory deduction, expiration alerts, analytics, and multi-user Role-Based Access Control (RBAC).

---

## Core Features

- **Daily & Weekly Clinic Command Center (`Home`):**
  - Switch between **This Week** (default) and **Today** to track live appointments, stock health, and preventive *"Missing supply"* warnings on scheduled procedures.
  - One-tap **Start** / **Complete** consultation actions, plus monthly stock movements ledger with `MonthPicker` and filters.
- **Care Operations (`Schedule`):**
  - Manage **Appointments** (with automatic doctor schedule conflict detection), **Patients**, and **Doctors**.
  - Completing an appointment linked to a clinical operation automatically opens the FEFO deduction review modal.
- **Inventory, FEFO Lots & Clinical Operations (`Inventory`):**
  - Track clinic items, SKUs, suppliers, storage locations, minimum stock thresholds, and per-lot expiration dates sorted by **FEFO**.
  - Define **Clinical Operations / Procedure Kits** with default supplies and execute atomic stock deductions with an interactive quantity review modal.
- **Analytics & Portability (`Insights`):**
  - Category consumption donut chart with percentages and legend, 6-month Entries vs. Exits bar chart, Top Consumed Items, and **Operations Ranking & Cost**.
  - Export inventory to **CSV** (`papaparse`) and movement reports to **PDF** (`jspdf`).
- **Multi-User RBAC & Team Invites (`Settings`):**
  - **Admin** (full control) vs. **Operator** (appointments, patients, operation execution, and manual outflows).
  - Pending/Active member roster with 1-click **Copy Invite Link** (`/signup?email=...&invite=1`) and automatic Supabase `auth.users` linking trigger.
  - Independent **Language** (`pt`, `en`, `es`) and **Currency** (`BRL`, `USD`, `EUR`) selectors, visual category color swatches, and connected account profile management.
- **Zero-Config Local Demo Mode:**
  - Runs out of the box with realistic seeded clinic data in `localStorage` when Supabase environment variables are not configured, including an instant **Admin / Operator** role switcher in Settings.

---

## Tech Stack

- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Recharts
- **Backend & Auth:** Supabase (`@supabase/supabase-js`) with PostgreSQL + Row Level Security (RLS)
- **Routing & i18n:** `react-router-dom`, `i18next`, `react-i18next` (`pt`, `en`, `es`)
- **Exports:** `papaparse` (CSV), `jspdf` (PDF)
- **Quality & Testing:** Vitest, React Testing Library, `@testing-library/jest-dom`, `oxlint`, Playwright

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Locally (Demo Mode)
No environment variables are required to explore the app in Local Demo Mode:
```bash
npm run dev
```

### 3. Connect Supabase (Production / Multi-User)
1. Copy `.env.example` to `.env` and fill in your project credentials:
   ```bash
   cp .env.example .env
   ```
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
2. Run `supabase/schema.sql` in the Supabase SQL Editor to create all tables (`clinics`, `clinic_members`, `categories`, `inventory_items`, `inventory_batches`, `operations`, `operation_items`, `operation_executions`, `stock_movements`, `doctors`, `patients`, `appointments`), RLS policies, and the invite auto-link trigger.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build for production |
| `npm test` | Run all Vitest unit and component tests |
| `npm run lint` | Run `oxlint` across `src/` and `tests/` |
| `npm run preview` | Preview the production build locally |

---

## Project Structure

```text
├── GEMINI.md                  # Project governance & engineering standards
├── .agents/skills/            # PO/UX, Senior Dev Reviewer, and Senior QA skills
├── supabase/
│   └── schema.sql             # PostgreSQL schema, RLS policies, and triggers
├── src/
│   ├── components/
│   │   ├── ui/                # Reusable UI primitives (Button, Input, Card, Modal, ConfirmModal, Badge, Select, SegmentedControl, PullToRefresh)
│   │   └── ...                # Feature components (SummaryCards, DashboardAgendaCard, CareOverview, InventoryOverview, OperationsList, AnalyticsOverview, SettingsOverview, etc.)
│   ├── contexts/              # ToastContext, PreferencesContext
│   ├── data/                  # Local Demo Mode seed data
│   ├── hooks/                 # useInventory, useStockMovements, useOperations, useCare, useClinicMembers, useInventoryFilters, useScrollThreshold
│   ├── lib/                   # supabase.ts, i18n.ts
│   ├── locales/               # pt, en, es translations
│   ├── pages/                 # Dashboard, Login, SignUp, Onboarding, UpdatePassword, Logout
│   ├── types/                 # Shared TypeScript domain types
│   └── utils/                 # Pure calculations (stock, operations, care, permissions, format, export)
└── tests/
    ├── utils/                 # Unit tests for pure domain logic
    ├── hooks/                 # Custom hook tests
    └── components/            # React Testing Library component tests
```
