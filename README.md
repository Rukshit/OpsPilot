# OpsPilot — AI-Powered Intent-Based Web Operations Platform

- **Hackathon**: SpectoV National Hackathon
- **Problem Statement**: `SNH-WD-05` — *WebIntentOS: Intent-Based Web Navigation*
- **Tagline**: *From Natural Language to Real Application Actions.*

---

## Project Overview

OpsPilot is an enterprise INR payment operations management platform controlled through natural-language instructions. Rather than forcing operators and analysts to navigate multiple menus, filters, and export forms, OpsPilot interprets the user's goal, constructs the shortest valid workflow DAG, validates permissions, gates sensitive mutations behind explicit human approval, executes controlled backend actions against PostgreSQL, independently verifies results, and maintains a tamper-resistant audit trail.

## Problem Statement (`SNH-WD-05`)

Traditional enterprise web applications require users to understand complex UI navigation hierarchies and manually perform repetitive multi-step workflows. OpsPilot solves this by translating natural-language operational intent into verified, auditable, server-enforced backend workflows—without acting as a passive chatbot or executing arbitrary AI-generated code or SQL.

---

## Features

- **AI Command Center (`/command-center`)**:
  - Natural-language operations console with suggested prompts and recent persisted workflow shortcuts.
  - Structured JSON planning via Google Gemini (`@google/genai`), validated strictly with Zod schemas and backed by a clearly badged deterministic fallback when Gemini is unavailable.
  - Ambiguity detection (`clarification_needed`) and out-of-scope/unsafe request rejection (`unsupported`).
- **Interactive Workflow DAG Visualization (`/command-center`, `/workflows/[id]`)**:
  - Built with React Flow (`@xyflow/react`), rendering all 9 node types (`Start`, `Fetch Data`, `Filter Data`, `Analyze Data`, `Generate Report`, `Approval`, `Execute`, `Verify`, `End`) with live step status, duration, and error messages.
- **Controlled Server-Side Action Registry (9 Allowlisted Actions)**:
  1. `fetch_transactions`
  2. `filter_transactions`
  3. `analyze_failure_reasons`
  4. `calculate_failure_percentage`
  5. `calculate_transaction_statistics`
  6. `generate_report`
  7. `retry_eligible_transactions` (deterministic simulated gateway retries; approval-gated and idempotent)
  8. `verify_transaction_status`
  9. `export_report`
- **Role-Based Access Control (RBAC) & Approval Engine (`/approvals`, `/settings`)**:
  - Server-side role validation across `admin`, `analyst`, and `operator`, backed by Supabase Row Level Security (RLS).
  - Separation-of-duties enforcement (`chk_separate_approver` PostgreSQL constraint + API check) preventing users from approving their own sensitive retry requests.
- **Independent Verification, Idempotency & Safe Recovery**:
  - Post-execution verifier re-queries PostgreSQL to verify record counts, post-retry statuses/counts, and report integrity before marking any workflow `completed`.
  - `idempotency_keys` table prevents duplicate execution of state-changing workflows.
  - Bounded safe retry (`/api/workflows/[id]/retry`) for failed read/compute steps while blocking blind re-execution of financial mutations.
- **Live INR Analytics & Audit Trail (`/overview`, `/transactions`, `/audit-logs`)**:
  - Live PostgreSQL KPIs in Indian Rupees (`₹`), Recharts activity and failure reason charts, paginated transaction explorer, CSV report export, and searchable server-written audit logs.

---

## Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `shadcn/ui`-style primitives, Lucide React
- **Visualization**: React Flow (`@xyflow/react`), Recharts
- **Backend**: Next.js Route Handlers, TypeScript, Zod
- **AI Integration**: Google Gemini API (`@google/genai`) with structured `responseSchema` JSON output and deterministic fallback
- **Database & Auth**: Supabase PostgreSQL, Supabase Auth (`@supabase/ssr`), Row Level Security (RLS)
- **Testing & Deployment**: Vitest, React Testing Library, Playwright, Vercel

---

## System Architecture

```mermaid
flowchart TD
    User["User (Admin / Analyst / Operator)"] -->|"Natural Language Goal"| UI["AI Command Center + React Flow DAG"]
    UI -->|"POST /api/ai/plan"| Planner["Gemini Structured JSON Planner (@google/genai)"]
    Planner -->|"If API key missing / error (explicitly badged)"| Fallback["Deterministic Demo Fallback Planner"]
    Planner --> Zod["Zod Schema & Action Allowlist Validator"]
    Fallback --> Zod
    Zod -->|"Ambiguous / Unsupported"| Guidance["Clarification Prompt or Rejection"]
    Zod -->|"Valid Plan"| RBAC["Server-Side RBAC Engine"]
    RBAC -->|"Persist Draft Workflow & Steps"| DB[("Supabase PostgreSQL + RLS")]
    RBAC -->|"Sensitive Action (retry_eligible_transactions)"| Approval["Approval Gate (Preview + Separate Approver Check)"]
    Approval -->|"POST /api/approvals/[id]/decision"| Executor["Sequential Workflow Executor"]
    RBAC -->|"Read / Compute / Report"| Executor
    Executor -->|"Idempotency Key + Controlled Action Registry"| DB
    Executor --> Verifier["Independent Backend State Verifier"]
    Verifier -->|"Compare Expected vs Actual DB Snapshot"| DB
    Verifier --> Audit["Server-Only Append-Only Audit Logger"]
    Audit --> DB
```

---

## Demo Roles

Three operational roles are seeded via `npm run db:seed` (`profiles` + Supabase Auth):

| Role | Seeded Account | Capabilities |
|---|---|---|
| **Admin** | `admin@opspilot.demo` | Full access; approves retry requests created by other users; manages user roles on `/settings`; views all audit logs. |
| **Analyst** | `analyst@opspilot.demo` | Views transactions; runs failure investigations and statistics; generates and exports verified CSV reports. Blocked from requesting or executing retries. |
| **Operator** | `operator@opspilot.demo` | Views transactions; runs operational checks; submits eligible failed-payment retry requests for separate Admin approval. Blocked from self-approving and CSV export. |

*(Configure passwords for seeded accounts locally in `.env.local` via `SEED_ADMIN_PASSWORD`, `SEED_ANALYST_PASSWORD`, and `SEED_OPERATOR_PASSWORD` — never commit real credentials.)*

---

## Local Setup Instructions

### 1. Prerequisites
- Node.js `v22+` and `npm`
- A Supabase project (PostgreSQL + Auth)
- Optional: A Google Gemini API key (`GEMINI_API_KEY`) for live LLM planning

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and populate your own values locally:
```bash
cp .env.example .env.local
```

Environment variable names (defined in [`.env.example`](.env.example)):
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` *(or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`)* — Public client key
- `SUPABASE_SECRET_KEY` *(or legacy `SUPABASE_SERVICE_ROLE_KEY`)* — Server-only secret key (never expose to browser)
- `GEMINI_API_KEY` — Optional server-only Gemini API key (if omitted, OpsPilot uses the clearly badged deterministic fallback)
- `GEMINI_MODEL` — Gemini model name (e.g. `gemini-3.5-flash-lite`)
- `NEXT_PUBLIC_APP_URL` — Application base URL (default `http://localhost:3000`)
- `SEED_ADMIN_PASSWORD` — Password for seeded `admin@opspilot.demo`
- `SEED_ANALYST_PASSWORD` — Password for seeded `analyst@opspilot.demo`
- `SEED_OPERATOR_PASSWORD` — Password for seeded `operator@opspilot.demo`

### 4. Apply Database Migrations & Seed Data
1. In your Supabase **SQL Editor**, execute [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) followed by [`supabase/migrations/0002_grants.sql`](supabase/migrations/0002_grants.sql).
2. Run the idempotent seed script to create the 3 demo users and 240 synthetic INR transactions:
```bash
npm run db:seed
```

### 5. Run the Development Server
```bash
npm run dev
```
Open `http://localhost:3000` (redirects to `/overview` or `/login`).

---

## Testing Instructions

```bash
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm run lint        # ESLint check
npm test            # Vitest unit & integration test suite
npm run build       # Production Next.js build
npm run test:e2e    # Playwright end-to-end suite (requires configured .env.local + seeded DB)
```

---

## Vercel Deployment Instructions

1. Push the repository to GitHub (verify `.env.local` is excluded by `.gitignore`).
2. Import the repository into Vercel (`Framework Preset: Next.js`).
3. Add the environment variables from [`.env.example`](.env.example) in **Vercel Project Settings → Environment Variables** (never expose `SUPABASE_SECRET_KEY` or `GEMINI_API_KEY` with `NEXT_PUBLIC_`).
4. Update Supabase Auth **Site URL** and **Redirect URLs** to your production Vercel URL.
5. Deploy and verify `GET https://<your-domain>/api/health` returns `"supabaseConfigured": true` and `"dbConnected": true`.
