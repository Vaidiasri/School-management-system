# Franchise-Based School Management System (SMS)

An enterprise-ready, **full K–12 lifecycle** School Management System designed for **franchise-based multi-school networks** with strict **Database-per-School** isolation.

Built with **`pnpm` workspaces**, cleanly separated into **`backend/`** (Node.js 22 + Express 5 + TypeScript), **`frontend/`** (React 19 + TypeScript + Vite 6 portals), and **`packages/`** (shared code), fully containerized with **Docker**.

- **Functional SOW:** [SOW_School_Management_System.md](./SOW_School_Management_System.md)
- **Technical Architecture:** [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md)

---

## Key Capabilities (Phase 1)
- **Hybrid Franchise Control Plane:** Dedicated PostgreSQL DB per school + Central Control Plane DB for templates, branding, rolled-up HQ analytics & inter-branch transfers.
- **Full School Lifecycle:** Inquiry & Admissions CRM → SIS → Academics & Timetable → Attendance → Exams & Report Cards → Fees & Finance → HR & Payroll → Library → Basic Transport → Events/Activities & Certificates → Multi-Dept No-Dues Clearance → Auto-Numbered TC / Leaving Certificates.
- **Dynamic White-Labeling & i18n:** Per-school brand colors/logos via School Code (`ALPHA01`, `BETA02`) with English (`en`), Hindi (`hi`), and Marathi (`mr`) support.
- **Docker-First Deployment:** Multi-stage Node 22 Alpine API container + tiny `nginx:1.27-alpine` SPA containers + Compose stacks with PgBouncer, Redis, MinIO & Mailpit.

---

## Repository Structure

```text
sms/
├── backend/
│   └── api/                  # @sms/api — Node.js 22 + Express 5 (:4000)
├── frontend/
│   ├── admin-portal/         # @sms/admin-portal — Super Admin, HQ, Principal, Staff (:3001)
│   ├── teacher-portal/       # @sms/teacher-portal — Attendance, Timetable, Homework, Marks (:3002)
│   ├── parent-portal/        # @sms/parent-portal — Sibling Switcher, Fees, Reports, TC (:3003)
│   ├── student-portal/       # @sms/student-portal — Homework, Exams, Library, Certificates (:3004)
│   └── admission-portal/     # @sms/admission-portal — Public Branded Online Inquiry (:3005)
├── packages/                 # Shared workspace packages (write once, reuse everywhere)
│   ├── config/               # Shared TypeScript configs (base, node, react)
│   ├── contracts/            # Shared Zod schemas, RBAC roles, DTOs & branding types
│   ├── db-control/           # Drizzle schema for Central Control Plane DB
│   ├── db-school/            # Drizzle schema for isolated Per-School DBs
│   ├── i18n/                 # Translation dictionaries (en, hi, mr)
│   ├── api-client/           # Typed HTTP client for Express API
│   └── ui/                   # Shared white-label PortalShell, StatCard, SectionCard & Badges
├── docker/
│   ├── docker-compose.dev.yml    # Local infra: Control DB + 2 School DBs, PgBouncer, Redis, MinIO, Mailpit
│   ├── docker-compose.prod.yml   # Full containerized stack (API + 5 Nginx portals + DB stack)
│   ├── postgres/init-multi-db.sql
│   └── pgbouncer/                # Transaction-pooling config
├── SOW_School_Management_System.md
├── TECHNICAL_ARCHITECTURE.md
├── pnpm-workspace.yaml
└── turbo.json
```

---

## How `packages/` Connects Everything

Think of **`packages/`** as the shared toolbox linked locally by **`pnpm` workspaces** (nothing is published to npm):

```mermaid
flowchart LR
    subgraph PKG["packages/ (Shared Toolbox)"]
        CFG["config\n(TS rules)"]
        CON["contracts\n(Zod, Roles, Types)"]
        I18N["i18n\n(EN / HI / MR)"]
        UI["ui\n(Sidebar, Cards, Colors)"]
        API_C["api-client\n(API helpers)"]
        DBC["db-control\n(Franchise DB schema)"]
        DBS["db-school\n(School DB schema)"]
    end

    subgraph BE["backend/"]
        API["api (Express 5 :4000)"]
    end

    subgraph FE["frontend/ (React + Vite Apps)"]
        ADM["admin-portal (:3001)"]
        TCH["teacher-portal (:3002)"]
        PAR["parent-portal (:3003)"]
        STU["student-portal (:3004)"]
        PUB["admission-portal (:3005)"]
    end

    DBC --> API
    DBS --> API
    CON --> API
    CFG --> API

    CON --> FE
    I18N --> FE
    UI --> FE
    API_C --> FE
    CFG --> FE
```

---

## Workspace Apps & Local Ports

| Service | Package | Tech | Port |
| :--- | :--- | :--- | :---: |
| Backend API | `@sms/api` | Node.js 22 + Express 5 + TS | `4000` |
| Admin / HQ Portal | `@sms/admin-portal` | React 19 + Vite 6 + TS | `3001` |
| Teacher Portal | `@sms/teacher-portal` | React 19 + Vite 6 + TS | `3002` |
| Parent Portal | `@sms/parent-portal` | React 19 + Vite 6 + TS | `3003` |
| Student Portal | `@sms/student-portal` | React 19 + Vite 6 + TS | `3004` |
| Admission Portal | `@sms/admission-portal` | React 19 + Vite 6 + TS | `3005` |

Backing dev services (`pnpm docker:dev:up`): PostgreSQL (`5432`), PgBouncer (`6432`), Redis (`6379`), MinIO S3 (`9000` / console `9001`), Mailpit SMTP (`1025` / UI `8025`).

---

## Quick Start (Local Development)

### Prerequisites
- Node.js `>= 22`
- `pnpm >= 10` (repo uses `pnpm@12.21.0`)
- Docker Desktop (optional for local preview; required for full DB/Docker stack)

### Commands
```bash
# 1. Create environment file
cp .env.example .env

# 2. (Optional) Start Postgres (Control + Alpha + Beta), PgBouncer, Redis, MinIO & Mailpit
pnpm docker:dev:up

# 3. Install dependencies
pnpm install

# 4. Run Express API + all 5 React/Vite portals concurrently
pnpm dev
```

*Individual app commands:* `pnpm dev:api`, `pnpm dev:admin`, `pnpm dev:teacher`, `pnpm dev:parent`, `pnpm dev:student`, `pnpm dev:admission`.

---

## Build, Typecheck & Full Docker Run

```bash
pnpm build            # Build all shared packages, Express API & 5 Vite SPAs
pnpm typecheck        # Type-check all workspace packages
pnpm docker:prod:up   # Build & run all Docker containers (API + 5 Nginx SPAs + DB stack)
pnpm docker:prod:down # Stop & remove containers
```

---

## Sample API Endpoints

- `GET /health/live` — Liveness probe
- `GET /health/ready` — Readiness probe
- `GET /api/v1/public/schools/ALPHA01/theme` — Green Valley Public School (CBSE) brand theme
- `GET /api/v1/public/schools/BETA02/theme` — Horizon International Academy (ICSE) brand theme
- `POST /api/v1/public/schools/:schoolCode/admissions/inquiries` — Submit online admission inquiry
- `POST /api/v1/auth/demo-token` — Issue local demo JWT for testing tenant-scoped endpoints

---

## GitHub First-Commit Checklist
```bash
git init
git add .
git status            # Verify .env, node_modules/ and dist/ are ignored
git commit -m "chore: initial monorepo scaffold (backend Express 5, frontend React+Vite portals, Docker)"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## Next Milestones
1. Add Drizzle migration scripts & seed data (`packages/db-control` + `packages/db-school`) + `sms-migrator` container.
2. Add real DB-backed Auth (login, refresh tokens, TOTP MFA) & full CRUD modules (Admissions → SIS → Attendance → Exams → Fees → Payroll → Library → Transport → Events → No-Dues/TC).
3. Add `backend/workers` (BullMQ) and `backend/pdf-service` (Playwright Chromium with bundled Noto Indic fonts).
4. Add React Native (Expo) unified mobile app.
