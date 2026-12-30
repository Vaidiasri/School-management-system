# Franchise-Based School Management System (SMS)

An enterprise-ready, **full K–12 lifecycle** School Management System designed for **franchise-based multi-school networks** with strict **Database-per-School** isolation.

Built with **`pnpm` workspaces**, cleanly separated into **`backend/`** (Node.js 22 + Express 5 + TypeScript), **`frontend/`** (React 19 + TypeScript + Vite 6 portals), and **`packages/`** (shared code), fully containerized with **Docker**.

- **Functional SOW:** [SOW_School_Management_System.md](./SOW_School_Management_System.md)
- **Technical Architecture:** [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md)

---

## Key Capabilities (Phase 1)
- **Hybrid Franchise Control Plane:** Dedicated PostgreSQL DB per school + Central Control Plane DB for templates, branding, rolled-up HQ analytics & inter-branch transfers.
- **Full School Lifecycle:** Inquiry & Admissions CRM → SIS → Academics & Timetable → Attendance → Exams & Report Cards → Fees & Finance → HR & Payroll → Library → Basic Transport → Events/Activities & Certificates → Multi-Dept No-Dues Clearance → Auto-Numbered TC / Leaving Certificates.
- **Automated Fleet Migrations & Seeding:** `backend/migrator` migrates the Control Plane DB first, then applies versioned Drizzle SQL migrations across every school DB in safe batches with audit logging.
- **Dynamic White-Labeling & i18n:** Per-school brand colors/logos via School Code (`ALPHA01`, `BETA02`) with English (`en`), Hindi (`hi`), and Marathi (`mr`) support.
- **Docker-First Deployment:** Multi-stage Node 22 Alpine API & migrator containers + tiny `nginx:1.27-alpine` SPA containers + Compose stacks with PgBouncer, Redis, MinIO & Mailpit.

---

## Repository Structure

```text
sms/
├── backend/
│   ├── api/                  # @sms/api — Node.js 22 + Express 5 (:4000)
│   └── migrator/             # @sms/migrator — Control + Fleet DB migrator & idempotent seeder
├── frontend/
│   ├── admin-portal/         # @sms/admin-portal — Super Admin, HQ, Principal, Staff (:3001)
│   ├── teacher-portal/       # @sms/teacher-portal — Attendance, Timetable, Homework, Marks (:3002)
│   ├── parent-portal/        # @sms/parent-portal — Sibling Switcher, Fees, Reports, TC (:3003)
│   ├── student-portal/       # @sms/student-portal — Homework, Exams, Library, Certificates (:3004)
│   └── admission-portal/     # @sms/admission-portal — Public Branded Online Inquiry (:3005)
├── packages/                 # Shared workspace packages (write once, reuse everywhere)
│   ├── config/               # Shared TypeScript configs (base, node, react)
│   ├── contracts/            # Shared Zod schemas, RBAC roles, DTOs & branding types
│   ├── db-control/           # Drizzle schema & SQL migrations for Central Control Plane DB (6 tables)
│   ├── db-school/            # Drizzle schema & SQL migrations for Per-School DBs (19 tables)
│   ├── i18n/                 # Translation dictionaries (en, hi, mr)
│   ├── api-client/           # Typed HTTP client for Express API
│   └── ui/                   # Shared white-label PortalShell, StatCard, SectionCard & Badges
├── docker/
│   ├── docker-compose.dev.yml    # Local infra: Control DB + 2 School DBs, PgBouncer, Redis, MinIO, Mailpit
│   ├── docker-compose.prod.yml   # Full containerized stack (Migrator + API + 5 Nginx portals + DB stack)
│   ├── postgres/init-multi-db.sql
│   └── pgbouncer/                # Transaction-pooling config
├── SOW_School_Management_System.md
├── TECHNICAL_ARCHITECTURE.md
├── pnpm-workspace.yaml
└── turbo.json
```

---

## Visual Guides

### 1. How `packages/` Connects Everything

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
        MIG["migrator (Fleet DB runner)"]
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
    DBC --> MIG
    DBS --> MIG

    CON --> FE
    I18N --> FE
    UI --> FE
    API_C --> FE
    CFG --> FE
```

### 2. Dual-Database Architecture (`db-control` vs. `db-school`)

Because each school gets its **own isolated PostgreSQL database**, we maintain **two separate Drizzle SQL migrations**:

```mermaid
flowchart TB
    subgraph CTRL["packages/db-control (6 Tables - ONE Central DB)"]
        C1["franchises\n(Apex Education Franchise)"]
        C2["schools\n(ALPHA01, BETA02 + DB routing ref)"]
        C3["master_templates\n(CBSE / ICSE TC & Report layouts)"]
        C4["inter_branch_transfers\n(Cross-DB transfer coordinator)"]
        C5["hq_analytics_snapshots\n(Rolled-up HQ KPIs)"]
        C6["fleet_migration_logs\n(Tracks schema version per school)"]
    end

    subgraph SCH["packages/db-school (19 Tables - COPIED per School DB)"]
        S1["Auth & Academics\nusers, academic_years, class_sections,\nnumber_sequences"]
        S2["Admissions & SIS\nadmission_inquiries, students"]
        S3["Daily Ops\nattendance_records, exams, exam_marks"]
        S4["Money & HR\nfee_invoices, fee_payments, staff_profiles"]
        S5["Campus & Exit\nlibrary_books, library_loans, transport_routes,\nschool_events, no_dues_clearances,\ntransfer_certificates, audit_logs"]
    end

    CTRL -. "1 Central Registry\npoints to N School DBs" .-> SCH
```

### 3. Automated Fleet Migration & Seeding (`pnpm db:setup`)

```mermaid
flowchart LR
    CMD["pnpm db:setup\n(or sms-migrator Docker container)"] --> STEP1["Step 1: migrateControlDb()\nRuns 0000_far_captain_universe.sql\non sms_control (6 tables)"]
    STEP1 --> STEP2["Step 2: migrateFleet()\nReads active schools from Control DB\nRuns 0000_deep_cyclops.sql in batches\non sms_school_alpha & sms_school_beta\nLogs result in fleet_migration_logs"]
    STEP2 --> STEP3["Step 3: runSeeds()\n(Safe to re-run - skips duplicates)\nSeeds Apex Franchise, ALPHA01 (CBSE),\nBETA02 (ICSE), users, students,\nsequences, fees, library, bus & events"]
```

### 4. Request Lifecycle & DB-per-School Isolation

```mermaid
sequenceDiagram
    participant U as Frontend Portal
    participant API as Express 5 API (:4000)
    participant AUTH as JWT + Role Check
    participant TR as Tenant Router (AsyncLocalStorage)
    participant DB as Isolated School DB

    U->>API: POST /api/v1/auth/login (ALPHA01, email, password)
    API->>DB: Lookup user in sms_school_alpha & verify scrypt hash
    DB-->>API: User verified (role = TEACHER)
    API-->>U: Return signed JWT (contains schoolCode = ALPHA01)

    U->>API: POST /api/v1/attendance/batch (Bearer JWT)
    API->>AUTH: Verify JWT & check role (TEACHER / ADMIN / PRINCIPAL)
    AUTH->>TR: Bind sms_school_alpha pool to request context
    TR->>DB: Batch upsert attendance_records (ON CONFLICT DO UPDATE)
    DB-->>API: Saved safely (BETA02 DB is NEVER touched!)
    API-->>U: 201 Created
```

---

## Workspace Apps & Local Ports

| Service | Package | Tech | Port |
| :--- | :--- | :--- | :---: |
| Backend API | `@sms/api` | Node.js 22 + Express 5 + TS | `4000` |
| Fleet Migrator | `@sms/migrator` | Node.js 22 + Drizzle Migrator + TS | one-shot |
| Admin / HQ Portal | `@sms/admin-portal` | React 19 + Vite 6 + TS | `3001` |
| Teacher Portal | `@sms/teacher-portal` | React 19 + Vite 6 + TS | `3002` |
| Parent Portal | `@sms/parent-portal` | React 19 + Vite 6 + TS | `3003` |
| Student Portal | `@sms/student-portal` | React 19 + Vite 6 + TS | `3004` |
| Admission Portal | `@sms/admission-portal` | React 19 + Vite 6 + TS | `3005` |

Backing dev services (`pnpm docker:dev:up`): PostgreSQL (`5432`), PgBouncer (`6432`), Redis (`6379`), MinIO S3 (`9000` / console `9001`), Mailpit SMTP (`1025` / UI `8025`).

---

## Demo Seeded Accounts (Password: `Password@123`)

| School Code | Board | DB Name | Seeded Users |
| :--- | :---: | :--- | :--- |
| **`ALPHA01`** | CBSE | `sms_school_alpha` | `admin@`, `principal@`, `teacher@`, `parent@`, `student@alpha01.school.in` |
| **`BETA02`** | ICSE | `sms_school_beta` | `admin@`, `principal@`, `teacher@`, `parent@`, `student@beta02.school.in` |

---

## Quick Start (Local Development)

### Prerequisites
- Node.js `>= 22`
- `pnpm >= 10` (repo uses `pnpm@12.21.0`)
- Docker Desktop (required for local Postgres/PgBouncer/Redis/MinIO/Mailpit & full container runs)

### Commands
```bash
# 1. Create environment file
cp .env.example .env

# 2. Start Postgres (Control + Alpha + Beta), PgBouncer, Redis, MinIO & Mailpit
pnpm docker:dev:up

# 3. Install dependencies
pnpm install

# 4. Run Control Plane migration + Fleet School migrations + Idempotent seed
pnpm db:setup

# 5. Run Express API + all 5 React/Vite portals concurrently
pnpm dev
```

*Individual app commands:* `pnpm dev:api`, `pnpm dev:admin`, `pnpm dev:teacher`, `pnpm dev:parent`, `pnpm dev:student`, `pnpm dev:admission`.

---

## Database, Build, Typecheck & Full Docker Commands

```bash
pnpm db:generate      # Generate Drizzle SQL migrations for db-control & db-school
pnpm db:migrate       # Run Control Plane + Fleet School migrations
pnpm db:seed          # Run idempotent seed data into Control, ALPHA01 & BETA02
pnpm db:setup         # Run db:migrate + db:seed end-to-end

pnpm build            # Build all shared packages, API, migrator & 5 Vite SPAs
pnpm typecheck        # Type-check all workspace packages

pnpm docker:prod:up   # Build & run all Docker containers (Migrator + API + 5 Nginx SPAs + DB stack)
pnpm docker:prod:down # Stop & remove containers
```

---

## API Endpoints

| Method & Route | Auth / Role | Purpose |
| :--- | :--- | :--- |
| `GET /health/live` | Public | Liveness probe |
| `GET /health/ready` | Public | Readiness probe |
| `GET /api/v1/public/schools/:schoolCode/theme` | Public | Dynamic white-label branding theme (`ALPHA01`, `BETA02`) |
| `POST /api/v1/public/schools/:schoolCode/admissions/inquiries` | Public | Saves inquiry into school DB *(dev fallback if DB offline)* |
| `POST /api/v1/auth/login` | Public | Verifies `scrypt` password against school DB → returns JWT |
| `POST /api/v1/auth/demo-token` | Dev only | Local demo JWT issuer (disabled in `production`) |
| `GET /api/v1/dashboard/summary` | JWT | Live student, inquiry, staff & pending-invoice counts |
| `GET /api/v1/admissions/inquiries` | JWT + Admission/Admin/HQ | Lists recent admission inquiries for that school |
| `GET /api/v1/students` | JWT + Staff/Admin | Lists enrolled students from that school's DB |
| `POST /api/v1/attendance/batch` | JWT + Teacher/Admin | Batched attendance upsert (`ON CONFLICT DO UPDATE`) |
| `POST /api/v1/exit/tc-requests` | JWT + Parent/Admin | Transactional creation of all 5 No-Dues clearance rows |
| `GET /api/v1/control-plane/schools` | JWT + Super Admin/HQ | Lists all schools & schema versions from `sms_control` |
| `GET /api/v1/control-plane/hq-summary` | JWT + Super Admin/HQ | Rolled-up HQ KPIs from `hq_analytics_snapshots` |

---

## Next Milestones
1. Connect all 5 React portals to real login (`/auth/login`) and live CRUD screens (Admissions → Enrollment, Fees/Receipts, Exams/Report Cards, Library, Transport, Events, No-Dues → TC).
2. Add `backend/workers` (BullMQ priority queues & per-tenant fairness) and `backend/pdf-service` (Playwright Chromium with bundled Noto Indic fonts).
3. Add React Native (Expo) unified mobile app.
