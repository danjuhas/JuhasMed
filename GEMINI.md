---
always_on: true
---

# JuhasMed — Project Governance & Engineering Standards

## 1. Universal Language Rule
- **English Only for Engineering Artifacts:** ALL `.md` documentation, governance rules, agent skills, inline code comments, commit messages, and test suites MUST be written in **English**, regardless of the language used in chat with the user.
- **User-Facing Strings:** All UI copy must be externalized through `i18next` (`src/locales/{pt,en,es}/common.json`), never hardcoded in components.

## 2. Project Architecture & Tech Stack
- **Frontend:** React 19, TypeScript (strict mode), Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React icons, Recharts for analytics.
- **Backend & Authentication:** Supabase (`@supabase/supabase-js`) with PostgreSQL and mandatory Row Level Security (RLS) scoped to `auth.uid() = user_id` on every table.
- **Routing:** `react-router-dom`.
- **Internationalization:** `i18next` + `react-i18next` supporting `pt`, `en`, and `es`.
- **Data Portability:** CSV export via `papaparse` and PDF report export via `jspdf`.
- **Quality & Testing:** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `oxlint`, `@playwright/test`.

## 3. Core Business Domain — Medical Clinic Inventory Control
- **Items (`inventory_items`):** Clinic consumables, medications, PPE/EPI, lab supplies, and cleaning materials tracked with SKU, unit (`un`, `cx`, `ml`, `frasco`, `pct`), `min_stock`, `current_stock`, `unit_cost`, `storage_location`, and `supplier`.
- **Batches / Lots (`inventory_batches`):** Every lot tracks `lot_number`, `expiration_date`, and `quantity`. Clinic workflows must enforce **FEFO** (*First Expired, First Out*) sorting and highlight expired or soon-to-expire lots.
- **Stock Movements (`stock_movements`):** Auditable ledger of `'in'`, `'out'`, `'adjustment'`, and `'expired'` movements linked to items and optional batches.
- **Alerts & Safeguards:**
  - Prevent negative stock balances on outflows.
  - Surface low-stock (`current_stock <= min_stock`), out-of-stock (`current_stock === 0`), expired, and expiring-soon (configurable threshold, default 30 days) alerts in the Dashboard and `NotificationBell`.
  - Support custom clinic categories (`categories`) with semantic colors and icons.

## 4. Product Vision & PO Mindset
- **MVP-First:** Deliver the smallest complete, high-value slice before adding complexity.
- **Anticipate Edge Cases:** Always handle offline/unconfigured states gracefully (including local demo fallback when Supabase env vars are absent), empty states with clear CTAs, negative stock prevention, zero/invalid quantities, and expired lot warnings.

## 5. UX/UI Philosophy (JuhasMoney Visual Language)
- **Mobile-First & Responsive:** Design for 375px viewports first, scaling cleanly with `sm:` and `md:` breakpoints.
- **Dark Slate Theme:** `bg-slate-900` page canvas, `bg-slate-800` cards, `border-slate-700`, `rounded-2xl`, `shadow-lg shadow-black/20`.
- **Modals & Overlays:** `backdrop-blur-sm` backdrop with `shadow-2xl` surface and accessible keyboard/ESC dismissal.
- **Semantic Color Coding:**
  - Healthy stock / Stock In: Emerald (`emerald-400` / `emerald-500`)
  - Critical low stock / Expired / Stock Out: Rose (`rose-400` / `rose-500`)
  - Expiring soon / Warnings: Amber (`amber-400` / `amber-500`)
  - Batches / Medical supplies highlight: Sky (`sky-400`) or Purple (`purple-400`)
- **Typography:** Apply `tabular-nums` to all quantities, counts, percentages, and monetary figures.
- **Reusable Primitives:** Always build and reuse shared primitives from `src/components/ui/` (`Button`, `Input`, `Card`, `Modal`, `Badge`, `Select`, `SegmentedControl`, `PullToRefresh`).

## 6. Design Patterns & Clean Code
- **SOLID, DRY, KISS:** Favor simple, composable modules over premature abstractions.
- **Separation of Concerns:** Keep React components focused on presentation and user interaction. Extract state/data orchestration into `src/hooks/` and pure business/FEFO/alert logic into `src/utils/`.
- **Strict Type Safety:** Zero `any` in application code; share domain types from `src/types/index.ts`.

## 7. QA & Testing Strategy (Shift-Left)
- **Test Pyramid:**
  1. Unit tests (`tests/utils/`, `tests/hooks/`) via Vitest for all pure calculations, FEFO ordering, stock validation, and custom hooks.
  2. Component tests (`tests/components/`) via React Testing Library for interactive UI primitives and modals.
  3. E2E smoke tests via Playwright for critical clinic flows.
- **Verification Gate:** Every change must pass `npm run lint`, `npm test`, and `npm run build` with 0 errors.

## 8. Workspace Hygiene
- Never leave temporary scripts, debug dumps, or scratch files in the project root.
- Keep `src/` and `tests/` strictly organized according to the project folder structure.
