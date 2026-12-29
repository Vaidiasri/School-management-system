# Technical Architecture Document
## Franchise-Based School Management System (SMS)

| Document Control | Details |
| :--- | :--- |
| **Document Title** | Enterprise Technical Architecture & Stack Specification |
| **Version** | v1.0 |
| **Aligned SOW** | [SOW_School_Management_System.md](file:///c:/Users/vaibh/OneDrive/Desktop/sms/SOW_School_Management_System.md) |
| **Architecture Style** | Modular Monolith + Isolated Async Worker Fleet (Node.js / TypeScript) |
| **Tenancy Model** | Hybrid Control Plane + **Database-per-School** Isolation (PostgreSQL) |
| **Packaging & Deployment** | **Docker** (Full Containerization, Multi-Stage Builds, Immutable Images) + **Amazon ECR** |
| **Cloud & Residency** | AWS Mumbai (`ap-south-1`) with DR Replication to Hyderabad (`ap-south-2`) |
| **Target Scale (Phase 1)** | 50–500+ Schools · 500–3,000+ Students/School · High Burst Concurrency |

---

## 1. Architecture Goals & Design Principles

This architecture delivers an **enterprise-grade, India-first K–12 platform** engineered for the specific technical demands of a **franchise-based, DB-per-School** SMS:

1. **Strict Tenant Isolation:** Every school has its own dedicated PostgreSQL database with independent credentials/routing, backup restore capability, and zero cross-school transactional queries.
2. **High Concurrency Without Connection Exhaustion:** Multiplex hundreds of school databases through **PgBouncer / RDS Proxy** and bounded connection caches so spikes never hit PostgreSQL `max_connections`.
3. **Burst-Proof Fast Data Delivery:** Pre-render and CDN-cache heavy artifacts (Report Cards, Fee Receipts, TCs) so **Result Day** and **fee due-date** spikes serve from **CloudFront edge**, not from the database.
4. **Financial & Serial Number Integrity:** Enforce idempotent Payment Gateway webhooks and strictly unique, gapless sequential numbering (Receipts, TC Serials, Admission Numbers) inside ACID transactions.
5. **Indic Script Fidelity:** Guarantee accurate shaping/ligatures for **English, Hindi (Devanagari), and regional Indian languages** on all generated PDFs using Headless Chromium (HarfBuzz) rather than pure-JS PDF libraries.
6. **Pragmatic Enterprise Maintainability:** Start as a cleanly bounded **TypeScript Modular Monolith** inside a single monorepo sharing types, validation schemas, and domain constants across Backend, Web, and Mobile — avoiding premature microservice overhead while keeping extraction paths clean.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer (pnpm Workspace · frontend/* · React + Vite + TS)"]
        ADMIN["Admin Portal (React + Vite)\nSuper Admin, HQ, Principal, Staff"]
        TEACH["Teacher Portal (React + Vite)\nAttendance, Homework, Marks"]
        PARENT["Parent Portal (React + Vite)\nFees, Progress, Leave, TC"]
        STUD["Student Portal (React + Vite)\nTimetable, Homework, Results"]
        PUB["Admission Portal (React + Vite)\nPublic Branded Microsite"]
        MOB["Unified Mobile App\nReact Native / Expo (iOS & Android)"]
    end

    subgraph Edge["Edge & Security Layer (AWS)"]
        CF["CloudFront CDN\n(Assets + Signed PDF/Doc URLs)"]
        WAF["AWS WAF + ALB\n(TLS 1.2+, DDoS, Rate Limit)"]
    end

    subgraph Compute["Compute Layer (ECS Fargate - ap-south-1)"]
        API["API Service Fleet\nNode.js + Express 5 (Modular Monolith)"]
        WK["Queue Worker Fleet\nBullMQ (SMS, Email, Push, Payroll, Sync)"]
        PDF["PDF Worker Pool\nPlaywright Chromium (Indic-Safe)"]
    end

    subgraph Routing["Caching, Queues & DB Pooling"]
        REDIS[("ElastiCache Redis 7+\nCache, Locks, Idempotency, BullMQ")]
        PGB["PgBouncer Cluster\n(Transaction Pooling Mode)"]
    end

    subgraph Data["Data Layer (Strict DB-per-School Isolation)"]
        CPDB[("Control Plane DB\n(PostgreSQL 16/17)\nFranchises, Schools, Routing,\nTemplates, HQ Rollups")]
        S1[("School A DB\n(PostgreSQL 16/17)")]
        S2[("School B DB\n(PostgreSQL 16/17)")]
        SN[("School N DB\n(Logical DB or Dedicated RDS Tier)")]
        S3[("Amazon S3 (SSE-KMS)\nPer-School Prefixed Docs & PDFs")]
    end

    subgraph Ext["External Services (Adapter-Isolated)"]
        PG["Payment Gateways\nRazorpay / PayU / Cashfree"]
        SMS["DLT SMS Providers\nMSG91 / Kaleyra / Gupshup"]
        EMAIL["Amazon SES (Mumbai)"]
        PUSH["FCM & APNS"]
        OBS["OpenTelemetry -> Grafana Cloud\n& Sentry Error Tracking"]
    end

    ADMIN --> WAF
    TEACH --> WAF
    PARENT --> WAF
    STUD --> WAF
    PUB --> WAF
    MOB --> WAF
    PARENT --> CF
    STUD --> CF
    MOB --> CF
    CF --> S3

    WAF --> API
    API --> REDIS
    API --> PGB
    API --> S3

    REDIS --> WK
    REDIS --> PDF
    WK --> PGB
    PDF --> S3

    PGB --> CPDB
    PGB --> S1
    PGB --> S2
    PGB --> SN

    WK --> PG
    WK --> SMS
    WK --> EMAIL
    WK --> PUSH
    PG -. "Signed Webhook" .-> WAF

    API -.-> OBS
    WK -.-> OBS
    PDF -.-> OBS
```

---

## 3. Core Technology Stack

| Layer | Selected Technology | Rationale |
| :--- | :--- | :--- |
| **Language** | **TypeScript 5.x (Strict Mode)** | End-to-end type safety across API, Workers, Web, Mobile & shared Zod contracts |
| **Runtime** | **Node.js 22 LTS** | Stable enterprise LTS, high async I/O throughput, low memory per request |
| **Backend Framework** | **Express 5 (on Node.js 22 LTS)** | Simple, widely known, low boilerplate, native async error handling; structured as modular domain folders (`routes → controller → service → repository`) |
| **Web Frontend** | **React 19 + TypeScript + Vite 6 (Nginx)** | Ultra-fast builds, clean SPA separation per portal under `frontend/`, ~25 MB Nginx Alpine Docker images |
| **Mobile App** | **React Native (Expo SDK) + Expo Router** | Single unified Android/iOS binary; dynamic white-label theming via School Code; OTA JS updates via EAS |
| **Primary Database** | **PostgreSQL 16/17 (RDS Multi-AZ)** | Strong ACID compliance, `JSONB`, row-level & advisory locks, partial indexes, `pg_trgm` search |
| **Connection Pooling** | **PgBouncer (transaction mode)** / **AWS RDS Proxy** | Multiplexes 100s of school DBs onto small physical connection pools |
| **ORM / Query Layer** | **Drizzle ORM** | Lightweight, SQL-transparent, ideal for dynamic per-tenant DB routing & minimal memory footprint |
| **Fleet Migrations** | Custom Versioned SQL Runner + Drizzle Kit | Executes Expand–Migrate–Contract migrations safely across all school DBs with version tracking |
| **Cache / Locks / Queue** | **Redis 7+ (ElastiCache) + BullMQ** | Sub-ms tenant routing/theme cache, rate limiting, idempotency, priority & fair-queued async jobs |
| **PDF Engine** | **Playwright (Headless Chromium)** | HarfBuzz shaping renders Hindi, Tamil, Marathi, Gujarati ligatures cleanly on Report Cards/TCs |
| **File Storage & CDN** | **AWS S3 (`ap-south-1`) + CloudFront** | Encrypted per-school document vault + edge-cached signed URLs for Result Day & receipt downloads |
| **HQ Analytics** | Rollup Tables in Control Plane Postgres | Sub-second cross-school HQ dashboards via async snapshots (zero live cross-DB joins) |
| **Containerization** | **Docker + Docker Compose + Amazon ECR** | Identical parity across local, staging & prod; multi-stage immutable images deployed cleanly to ECS Fargate (or portable to EKS/Docker Swarm/self-hosted hosts) |
| **Infrastructure as Code** | **Terraform / OpenTofu** | Reproducible VPC, RDS, ECS, ECR, S3, KMS, WAF & DR configuration |
| **CI/CD** | **GitHub Actions** | Automated lint, type-check, test, security scan, container build & canary deploy |
| **Observability** | **OpenTelemetry + Grafana Cloud + Sentry + Pino** | Unified distributed traces, metrics, tenant-tagged JSON logs, and frontend/mobile crash tracking |

---

## 4. Third-Party Libraries & SaaS Matrix

### 4.1 Backend & Workers (`backend/api`, `backend/workers`)
| Category | Library / Service | Purpose |
| :--- | :--- | :--- |
| Framework & HTTP | `express` (v5), `helmet`, `cors`, `compression`, `express-rate-limit`, `rate-limit-redis` | Modular Express API core, native async error handling, security headers, CORS, gzip & Redis-backed rate limiting |
| Validation & Config | `zod` (custom Express middleware), `dotenv` | Single source of truth for request/response validation & strict startup env validation |
| Database | `drizzle-orm`, `pg` (`node-postgres`), `drizzle-kit` | Type-safe SQL queries, pooled connections, migration generation |
| Redis & Queues | `ioredis`, `bullmq` | Cache, distributed locks, idempotency keys, priority/delayed/retryable queues |
| Auth & Crypto | `argon2`, `jose`, `otplib` | Password hashing, RS256/EdDSA JWTs with JWKS rotation, optional TOTP MFA |
| PDF Generation | `playwright` (Chromium headless) | HTML/CSS templates → print-ready Report Cards, TCs, Receipts, Payslips, Certificates |
| Excel & CSV | `exceljs` | Streaming read/write for large bulk student/fee imports & attendance/payroll exports |
| Tally / XML | `fast-xml-parser` | Tally Prime/ERP9 compatible voucher XML generation |
| Cloud SDKs | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/cloudfront-signer`, `@aws-sdk/client-ses`, `@aws-sdk/client-kms` | Encrypted storage, signed URLs, email dispatch, KMS encryption |
| Logging & Telemetry | `pino`, `pino-http`, `@opentelemetry/sdk-node`, `@sentry/node` | Low-overhead structured logs tagged with `franchiseId`, `schoolId`, `traceId` |
| Dates & Currency | `date-fns` / `dayjs` (with `Asia/Kolkata` tz), `decimal.js` | Timezone-safe schedules & exact decimal arithmetic for Fees/Payroll/GST/PF/ESI |
| Templating & i18n | `handlebars` (or React SSR HTML templates), `i18next` | Safe HTML template rendering for PDFs & multi-language notifications |
| Testing | `vitest`, `supertest`, `@testcontainers/postgresql`, `k6` | Unit/integration tests against real Postgres + high-concurrency load testing |

### 4.2 Web Portals (`pnpm` Workspace — Separated `frontend/*` React + Vite Apps)
*Applies to `frontend/admin-portal`, `frontend/teacher-portal`, `frontend/parent-portal`, `frontend/student-portal`, and `frontend/admission-portal` (all sharing `packages/ui`, `packages/contracts`, `packages/api-client`, and `packages/i18n`).*
| Category | Library | Purpose |
| :--- | :--- | :--- |
| Framework & Styling | `react`, `react-dom`, `vite`, `react-router-dom`, `tailwindcss`, `shadcn/ui` (`@radix-ui/*`), `lucide-react` | Fast SPA portals with runtime CSS variable theming per Franchise/School |
| Data Fetching & State | `@tanstack/react-query`, `zustand` | Server-state caching, optimistic mutations, lightweight client UI state |
| Tables & Virtualization | `@tanstack/react-table`, `@tanstack/react-virtual` | Smooth rendering of 2,000+ student, fee ledger & payroll rows |
| Forms & Validation | `react-hook-form`, `@hookform/resolvers`, `zod` | Complex Admission, HR & Exam forms sharing backend Zod schemas |
| i18n | `i18next` / `@sms/i18n` | English + Hindi + 1 configurable regional Indian language |
| Charts & Analytics | `echarts` (Apache ECharts) | Fast School & Franchise HQ executive dashboards |
| Calendar & Timetable | `@dnd-kit/core` | Assisted drag-and-drop timetable builder with real-time conflict feedback |
| Error & E2E | `@sentry/react`, `@playwright/test` | Client error tracking & automated browser E2E tests |

### 4.3 Unified Mobile App (`apps/mobile`)
| Category | Library | Purpose |
| :--- | :--- | :--- |
| Core & Routing | `expo`, `react-native`, `expo-router` | Unified Android/iOS app with file-based navigation & deep linking |
| Styling & Branding | `nativewind` (Tailwind RN) | Dynamic brand theme tokens loaded post School Code verification |
| Storage & Security | `expo-secure-store`, `react-native-mmkv` | Encrypted token storage + ultra-fast local cache for flaky school networks |
| Data & State | `@tanstack/react-query`, `zustand` | Caching, background sync, offline read support (timetable, circulars, ID card) |
| Hardware & Native | `expo-camera`, `expo-notifications`, `expo-file-system`, `expo-sharing`, `expo-localization` | QR/barcode scanning (Library/Attendance), FCM/APNS push, PDF downloads & sharing |
| Forms & Monitoring | `react-hook-form`, `zod`, `@sentry/react-native` | Shared validation schemas & mobile crash reporting |

### 4.4 External SaaS Providers (Behind Internal Adapter Interfaces)
| Domain | Primary Provider | Abstraction Interface | Notes |
| :--- | :--- | :--- | :--- |
| **Payment Gateway** | Razorpay *(plus PayU / Cashfree adapters)* | `PaymentGatewayAdapter` | Per-school API credentials stored encrypted in Secrets Manager/KMS |
| **DLT SMS (India)** | MSG91 *(or Kaleyra / Gupshup)* | `SmsProviderAdapter` | Supports TRAI DLT `entityId` & `templateId` mapping per school/franchise |
| **Email** | Amazon SES (`ap-south-1`) | `EmailProviderAdapter` | Verified domain/DKIM per platform or franchise |
| **Push** | Firebase Cloud Messaging (FCM) + APNS | `PushProviderAdapter` | Topic/device-token fan-out with stale-token cleanup |

---

## 5. Monorepo Structure (`pnpm` Workspaces + `Turborepo`)

The repository strictly separates **`backend/`** (Node.js + Express 5 services), **`frontend/`** (React + TypeScript + Vite portals), and **`packages/`** (shared contracts, Drizzle schemas, UI, i18n, and API client).

```text
sms-platform/
├── backend/
│   ├── api/                  # Node.js + Express 5 Modular Monolith (`routes/controller/service/repo`)
│   │   └── src/
│   │       ├── control-plane/  # Franchises, schools, provisioning, HQ rollups, transfers
│   │       ├── tenant-core/    # Tenant resolver, PgBouncer pool manager, RBAC, audit, i18n
│   │       └── modules/        # admissions, sis, academics, timetable, attendance,
│   │                           # exams, fees, hr-payroll, library, transport,
│   │                           # events, exit-tc, communications, reports
│   ├── workers/              # BullMQ processors (SMS/Email/Push, Payroll, Transfers, Sync)
│   └── pdf-service/          # Dedicated Playwright Chromium pool for HTML -> PDF
├── frontend/
│   ├── admin-portal/         # React + Vite + TS (:3001): Super Admin, HQ, Principal, Finance, HR, Library, Transport
│   ├── teacher-portal/       # React + Vite + TS (:3002): Timetable, Attendance, Homework, Lesson Plans, Marks
│   ├── parent-portal/        # React + Vite + TS (:3003): Multi-child Switcher, Fees/Receipts, Attendance, Reports, TC
│   ├── student-portal/       # React + Vite + TS (:3004): Timetable, Homework, Exams, Report Cards, Library, Certificates
│   └── admission-portal/     # React + Vite + TS (:3005): Public Branded Admission Inquiry & Registration
├── mobile/                   # React Native (Expo) Unified App (Parents, Students, Teachers)
├── packages/
│   ├── db-control/           # Control Plane Drizzle schema & migrations
│   ├── db-school/            # Per-School Drizzle schema & fleet migrations
│   ├── contracts/            # Shared Zod schemas, API DTOs, RBAC permissions, enums
│   ├── api-client/           # Shared typed HTTP client & TanStack Query hooks
│   ├── i18n/                 # Translation bundles (en, hi, regional)
│   ├── pdf-templates/        # Versioned HTML/CSS layouts (CBSE/ICSE/State TC, Report Cards)
│   ├── ui/                   # Shared React design tokens & white-label PortalShell components
│   └── config/               # Shared ESLint & TypeScript configs (base, node, react)
├── infra/
│   └── terraform/            # AWS VPC, RDS, PgBouncer, ECS, ECR, Redis, S3, CloudFront, WAF
├── docker/                   # Docker Compose stacks, PgBouncer configs & DB init SQL
│   ├── docker-compose.dev.yml    # Local parity (Control DB, 2 School DBs, PgBouncer, Redis, MinIO, Mailpit)
│   ├── docker-compose.prod.yml   # Full containerized API + 5 Nginx React portals + DB stack
│   ├── postgres/init-multi-db.sql
│   └── pgbouncer/                # pgbouncer.ini & userlist templates
├── tests/
│   ├── e2e/                  # Playwright full lifecycle E2E tests
│   └── load/                 # k6 scripts (8 AM attendance, Fee Rush, Result Day)
├── .dockerignore
├── pnpm-workspace.yaml       # Defines `backend/*`, `frontend/*`, and `packages/*`
└── turbo.json                # Enables `turbo prune --docker` minimal per-app image builds
```

*Note: Each service in `backend/` and `frontend/` contains its own multi-stage `Dockerfile` (Node 22 Alpine for backend APIs; Node 22 builder → `nginx:1.27-alpine` static server for frontend portals).*

---

## 6. DB-per-School Multi-Tenancy & Fleet Operations

### 6.1 Tiered Database Isolation Strategy
Every school gets a **dedicated PostgreSQL database**:
- **Standard Franchise Tier:** Logical isolated database (`sms_school_<schoolId>`) per school on a shared **HA Multi-AZ RDS PostgreSQL cluster**, with dedicated per-school DB credentials and strict RBAC grants (no access to sibling DBs).
- **Enterprise Dedicated Tier:** Dedicated RDS instance per large flagship school/franchise — seamless to the app because the **Control Plane DB registry** simply stores the encrypted routing target (`host`, `port`, `dbName`, `secretArn`, `tier`).

### 6.2 Request-to-Tenant Database Resolution Flow

```mermaid
sequenceDiagram
    participant C as Web / Mobile Client
    participant A as Express API
    participant R as Redis Cache
    participant CP as Control Plane DB
    participant P as PgBouncer
    participant S as School X DB

    C->>A: HTTP Request + JWT (contains schoolId, userId, role)
    A->>A: Verify JWT signature (RS256/EdDSA) & extract schoolId
    A->>R: GET tenant:route:{schoolId}
    alt Cache Miss
        A->>CP: Query school status, DB host, schemaVersion, tier
        CP-->>A: Routing metadata (status=ACTIVE)
        A->>R: SET tenant:route:{schoolId} TTL 5m
    end
    A->>A: Reject immediately if status != ACTIVE
    A->>P: Acquire pooled connection for School X DB (via AsyncLocalStorage)
    P->>S: Execute parameterized Drizzle query (within tenant context)
    S-->>P: Result rows
    P-->>A: Return connection to pool
    A-->>C: JSON Response (with traceId)
```

### 6.3 Connection Pooling Guardrails
- **PgBouncer (`transaction` pooling mode):** Each API/worker task maintains a small bounded pool per database key via an **LRU Pool Manager** (evicting idle pools after timeout).
- **Hard limits:** Configured `default_pool_size` per school DB + `max_client_conn` aligned to RDS `max_connections` (e.g., 500 schools sharing a modest physical pool without thrashing Postgres RAM).
- **Context Safety:** `AsyncLocalStorage` binds the active `schoolId`, `userId`, `role`, and `db` handle strictly per request lifecycle — preventing accidental cross-tenant leakage in async callbacks.

### 6.4 Automated Zero-Downtime Fleet Schema Migrations
- **Single Source of Truth:** Every school DB shares the exact schema defined in `packages/db-school`.
- **Expand → Migrate → Contract Rule:** Never drop/rename columns in one release. Add nullable column → deploy app → backfill → remove legacy column in next release.
- **Fleet Migrator Worker:**
  1. Reads all `ACTIVE` school DBs from Control Plane DB.
  2. Executes pending SQL migrations on **canary internal test DBs first**.
  3. Rolls out in controlled concurrency batches (e.g., 10 DBs at a time) with `lock_timeout = 3s` and `statement_timeout = 30s`.
  4. Records applied `schemaVersion`, duration, and checksum per school in Control Plane DB.
  5. Halts batch automatically on first failure and alerts via Grafana/Sentry without corrupting remaining DBs.

### 6.5 Control Plane vs. School DB Data Placement
| Control Plane DB | Per-School Dedicated DB |
| :--- | :--- |
| Platform admins, franchises, subscription/license status | Admissions CRM, applicants, entrance scores, waitlist |
| School registry, DB routing metadata, migration version | Students (SIS), guardians, sibling links, doc metadata |
| Dynamic branding tokens, domain/School Code lookup | Academic years, classes, sections, subjects, lesson plans, homework |
| Master HQ templates (curriculum, grading, TC/report layouts) | Timetable slots, substitutions, attendance (student & staff) |
| Aggregated HQ analytics snapshot tables | Exams, marks, moderation locks, report card refs |
| Inter-branch transfer coordination ledger & outbox | Fee structures, invoices, PG ledger, receipts, vouchers |
| Global audit events (provisioning, cross-branch approvals) | HR directory, leaves, salary structures, payroll runs, payslips |
| | Library catalog, circulation, fines, transport routes/allocations |
| | Events, clubs, houses, achievements, certificates, No-Dues, TC register |
| | School-level RBAC roles, audit logs, notification logs |

---

## 7. High-Concurrency & Fast Data Delivery Patterns

### 7.1 Result-Day Burst Strategy (Pre-Rendered PDFs + CDN)

```mermaid
sequenceDiagram
    participant PR as Principal (Web)
    participant API as Express API
    participant Q as BullMQ (pdf-queue)
    participant PDF as Playwright Worker Pool
    participant S3 as Amazon S3
    participant CF as CloudFront CDN
    participant PA as 5,000 Parents (Mobile)

    PR->>API: Publish Exam Results
    API->>API: Lock exam marks (tx) & set status = PUBLISHED
    API->>Q: Enqueue batch PDF render jobs (per section)
    Q->>PDF: Render HTML/CSS (Hindi/Regional HarfBuzz shaping) -> PDF
    PDF->>S3: Upload /{schoolId}/report-cards/{year}/{exam}/{studentId}.pdf
    PDF->>API: Mark artifact ready & trigger push notification
    PA->>API: Open Report Card
    API-->>PA: Return 5-min signed CloudFront URL (no DB PDF read!)
    PA->>CF: Download PDF from CDN edge cache (< 100 ms)
```

- Same pre-render & cache pattern applies to **Fee Receipts**, **Payslips**, **Bulk Event Certificates**, and **Transfer Certificates**.
- Static read endpoints (timetables, circulars, school theme config, academic calendar) use **Redis caching** with event-driven invalidation on edit.

### 7.2 8:00 AM Attendance Burst
- Teachers mark attendance per section in a **single batched upsert API call** (`INSERT ... ON CONFLICT DO UPDATE`), keeping DB write time under 15 ms.
- Absentee parent notifications (SMS/Push/Email) are pushed asynchronously to **BullMQ** — marking attendance never waits on third-party SMS latency.
- Mobile app caches the teacher's daily timetable & roster locally (`mmkv`) with optimistic UI and retry queue for flaky classroom Wi-Fi.

### 7.3 Idempotent Payment Processing & Gapless Serial Numbering
All financial mutations run inside strict PostgreSQL transactions using `decimal.js` arithmetic (stored as `NUMERIC(12,2)`):

1. **Webhook Idempotency:** Verify PG HMAC signature → check `pg_event_id` unique constraint / Redis lock → transition payment state atomically (`INITIATED → AUTHORIZED → CAPTURED → RECONCILED`). Duplicate webhooks safely return HTTP `200` without double-crediting.
2. **Gapless Sequential Numbers (Fee Receipts, TC Serials, Admission Nos):**
   ```sql
   -- Executed inside the exact same transaction as inserting the Receipt / TC
   SELECT last_value
   FROM number_sequences
   WHERE scope_type = 'TC' AND academic_year_id = $1
   FOR UPDATE;

   UPDATE number_sequences
   SET last_value = last_value + 1
   WHERE scope_type = 'TC' AND academic_year_id = $1
   RETURNING last_value;
   ```
   Row-level locking guarantees **zero collisions and zero skipped numbers** under concurrent requests.

### 7.4 Per-Tenant Queue Fairness (Noisy-Neighbor Protection)
BullMQ organizes jobs into isolated priority queues:
- **`critical`:** OTPs, Payment Receipts, Inter-Branch Transfer commits, TC issuance
- **`default`:** Attendance absentee alerts, Homework notifications, Single PDF generation
- **`bulk`:** Result-Day PDF batches, Bulk circular SMS/Email fan-out, Payroll runs
- **`analytics`:** Hourly/nightly Control Plane HQ rollup snapshots

Each worker enforces **per-school rate limiting** (e.g., max 200 concurrent bulk SMS jobs per school) so one school blasting 10,000 circulars never starves another school's payment receipt or OTP.

### 7.5 Cross-DB Inter-Branch Transfer (Transactional Outbox / Saga)

```mermaid
sequenceDiagram
    participant HQ as Origin School / HQ
    participant A as School A DB (Origin)
    participant CP as Control Plane (Coordinator)
    participant B as School B DB (Destination)

    HQ->>A: Complete No-Dues Clearance & Approve Transfer
    A->>A: Lock student status = TRANSFER_PENDING + write Outbox row
    A->>CP: Publish signed Transfer Package (SIS + docs ref + history + TC ref)
    CP->>CP: Record saga state = PACKAGE_READY (encrypted S3 snapshot)
    CP->>B: Import student, docs copy (S3), academic history (idempotency key)
    B-->>CP: Confirm NEW studentId & ACK
    CP->>A: Finalize transfer -> status = TRANSFERRED_OUT
    CP->>CP: Record saga state = COMPLETED + notify HQ & Parents
```

- Because each step is **idempotent and retriable**, network hiccups never leave a student missing from both databases or active in both simultaneously.

---

## 8. Multi-Language (Indic Scripts) & Dynamic White-Labeling

### 8.1 Internationalization (English + Hindi + 1 Regional Language)
- **Web & Mobile (`i18next` / `@sms/i18n`):** Versioned JSON dictionaries stored in `packages/i18n`, with fallback to English for missing keys.
- **Database Storage:** Full UTF-8 (`UTF8` encoding, `en_US.UTF-8` / ICU collation) storing bilingual fields where required (e.g., student name in English + optional local script for State Board TCs).
- **PDF Rendering Fonts:** Self-hosted **Noto Sans** + **Noto Sans Devanagari** + selected **Noto Sans [Regional]** WOFF2 fonts bundled directly inside the Playwright Docker image — zero runtime CDN dependency and guaranteed crisp ligature rendering.

### 8.2 Dynamic White-Label Branding
- **School Code Login Flow:** User enters School Code (or visits `https://{slug}.platform.in` / custom domain) → API returns cached public theme JSON (`brandName`, `logoUrl`, `primaryHex`, `accentHex`, `supportEmail`).
- **Web:** Injects CSS custom properties (`--brand-primary`, `--brand-accent`) at root layout.
- **Mobile:** NativeWind theme context updates dynamically and persists in `mmkv` for instant branded splash/dashboard rendering on next launch.
- **PDFs:** School header/logo/watermark/signature image refs are injected into versioned Handlebars/React templates at render time.

---

## 9. Security, DPDP Act 2023 & Disaster Recovery

| Control Area | Implementation |
| :--- | :--- |
| **Network Security** | AWS VPC with public ALB only; ECS tasks, RDS, PgBouncer & Redis in **private isolated subnets** with least-privilege Security Groups |
| **Encryption** | TLS 1.2+ everywhere; AWS KMS (AES-256) encryption for RDS, S3, Redis & Secrets Manager |
| **Auth & RBAC** | Short-lived access JWT (15 min) + rotating refresh tokens (revoked in Redis); Argon2id password hashing; optional TOTP MFA for Super Admin, HQ, Principal & Finance roles; fine-grained permission matrix enforced on every API handler |
| **API Hardening** | Zod input validation, parameterized Drizzle queries (zero SQL string concat), strict file upload MIME/size scanning + private S3 buckets, per-IP & per-user rate limiting, CSRF protection on cookies |
| **Immutable Audit Trail** | Append-only `audit_logs` table inside each School DB recording actor, role, IP, action, target entity, timestamp, and `before`/`after` JSON diff for sensitive edits (fees, marks, TC, payroll, RBAC, transfers) |
| **DPDP Act 2023 Readiness** | Verifiable parental/guardian consent records & timestamps, purpose tagging, configurable retention schedules, data export package ("right to access"), anonymization/soft-erasure workflows preserving statutory tax/TC logs, masked Aadhaar reference field |
| **Backups & Single-School Restore** | (1) Automated RDS Multi-AZ snapshots (PITR 30-day retention) replicated cross-region to **Hyderabad (`ap-south-2`)**; (2) Nightly encrypted **per-school logical `pg_dump`** to S3 Glacier-ready lifecycle so any single school can be restored independently without touching sibling schools |
| **DR Targets** | **RPO:** ≤ 15 min (RDS PITR) / ≤ 24 h (single-school logical dump) · **RTO:** ≤ 4 hours |

---

## 10. AWS Deployment Topology, Autoscaling & Observability

### 10.1 Production Environment (`ap-south-1` Mumbai)
- **ECS Fargate Services:**
  - `sms-api`: autoscaled on CPU (60%) & ALB RequestCountPerTarget (min 2 tasks across 2 AZs)
  - `sms-workers`: autoscaled on BullMQ queue depth & job wait time
  - `sms-pdf-workers`: CPU/RAM-sized containers (`2 vCPU / 4 GB` each) with strict concurrency limit per Chromium instance (`max 4 pages/task`) + auto-recycle after N renders to prevent memory leaks
- **Data Tier:** RDS PostgreSQL Multi-AZ (`db.r6g.large` baseline, scalable vertically + Read Replica for heavy exports/reports) + ElastiCache Redis Multi-AZ + S3 + CloudFront
- **Environments:** `dev` → `staging` (mirrors prod DB-per-school with 3 mock schools) → `prod`

### 10.2 Containerization & Docker Deployment Architecture
**Every deployable service** (except the React Native mobile binary shipped via Play Store / App Store) is **fully containerized with Docker** using immutable, SHA-tagged images pushed to **Amazon ECR** — ensuring **"build once, promote everywhere"** from staging to production and keeping deployment portable across ECS Fargate, EKS, or any Docker host.

#### Container Image Inventory
| Image | Base Image | Role | Key Runtime Hardening |
| :--- | :--- | :--- | :--- |
| `sms-api` | `node:22-alpine` | Node.js + Express 5 API | Multi-stage build, non-root `node` user, `tini` PID 1, `/health/live` & `/health/ready` healthcheck |
| `sms-workers` | `node:22-alpine` | BullMQ async job workers | Graceful `SIGTERM` drain (finish in-flight jobs before stop) |
| `sms-pdf-service` | `mcr.microsoft.com/playwright` (slim) | Headless Chromium PDF pool | Bundled Noto Sans + Devanagari + Regional fonts; read-only root FS where possible; IPC shm tuning (`--ipc=host` / `/dev/shm` sizing) |
| `sms-admin-portal` | `nginx:1.27-alpine` | React + Vite Admin/HQ/Staff Portal (`:3001`) | ~25 MB static gzip SPA, `try_files` fallback, immutable asset cache |
| `sms-teacher-portal` | `nginx:1.27-alpine` | React + Vite Teacher Portal (`:3002`) | Independently scaled for 8 AM attendance & marks-entry windows |
| `sms-parent-portal` | `nginx:1.27-alpine` | React + Vite Parent Portal (`:3003`) | Independently scaled for Result Day & fee due-date traffic |
| `sms-student-portal` | `nginx:1.27-alpine` | React + Vite Student Portal (`:3004`) | Independently scaled for Result Day & exam schedule bursts |
| `sms-admission-portal` | `nginx:1.27-alpine` | React + Vite Public Admission Site (`:3005`) | Isolated scaling for admission rush without touching internal portals |
| `sms-migrator` | `node:22-alpine` | One-shot Fleet Schema Migrator Job | Runs Expand–Migrate–Contract SQL across Control + School DBs as a pre-deploy ECS Task / Docker run |
| `pgbouncer` | `edoburu/pgbouncer` (pinned digest) | Transaction-mode DB pooler | Stateless config injected via env / Secrets Manager |

#### Docker Engineering Standards
- **Fast, Minimal Builds (`turbo prune --docker`):** Every app uses a **3-stage Dockerfile** (`pruner` → `builder` → `runner`), copying only its exact workspace dependencies and production artifacts (`~100–180 MB` per Node image, excluding Playwright).
- **Reproducible & Secure Images:** Base images pinned by major tag/digest, zero secrets baked into layers (injected at runtime via **AWS Secrets Manager / `.env`**), non-root execution, strict `.dockerignore`, and **BuildKit layer caching** in CI.
- **Local Development Parity (`docker compose`):** Developers run one command (`docker compose -f docker/docker-compose.dev.yml up`) to spin up **Control Plane Postgres, 2 isolated mock School DBs, PgBouncer, Redis, MinIO (S3-compatible), and Mailpit (local email inbox)** — mirroring production topology locally.
- **Portability Option:** While AWS **ECS Fargate** is the primary production orchestrator, the exact same ECR/Docker images can deploy via `docker-compose.prod.yml` (with Traefik/Nginx reverse proxy) for isolated pilots, staging VMs, or future EKS migration with **zero code changes**.

#### Build-Once, Deploy-Everywhere Docker Pipeline

```mermaid
flowchart LR
    DEV["Git Push / Merge\nto main or release"] --> CI["GitHub Actions CI\nLint + Typecheck + Vitest"]
    CI --> BUILD["Docker Buildx (Multi-Stage)\nturbo prune --docker + Cache"]
    BUILD --> SCAN["Trivy Image Scan\n(Fail on Critical CVEs)"]
    SCAN --> ECR["Push Immutable Image\nAmazon ECR (:{git-sha})"]
    ECR --> STG["Staging Deploy\n(sms-migrator + Rolling ECS)"]
    STG --> E2E["Playwright E2E +\nTenant Isolation Gate"]
    E2E --> APPROVE["Manual Approval Gate\n(Prod Release)"]
    APPROVE --> MIG["Prod Pre-Deploy Task\nsms-migrator (Canary -> Fleet)"]
    MIG --> PROD["Prod Rolling Deploy\nECS Fargate (Zero Downtime)"]
    PROD -. "Instant Rollback" .-> PREV["Re-point Task Definition\nto Previous :{git-sha}"]
```

### 10.3 Observability & Alerting
- **Distributed Tracing:** OpenTelemetry traces across API → BullMQ → Worker → PDF → Postgres (tagged with `schoolId` & `franchiseId`).
- **Metrics & Dashboards (Grafana Cloud):**
  - Request latency p50/p95/p99, error rate (per route & per school)
  - PgBouncer active/waiting client connections & Postgres lock waits
  - BullMQ queue lag, retry spikes, dead-letter count
  - PDF render duration & Chromium memory usage
  - Payment webhook reconciliation latency & SMS delivery failure rate
- **Error Tracking:** Sentry across Express API, React portals & Expo with release sourcemaps.
- **Alert Routing:** PagerDuty / Slack / OpsGenie for P1 alerts (DB pool saturation, >2% 5xx, failed backup, stuck saga transfer, DLQ surge).

---

## 11. Testing, CI/CD & Performance Benchmarking

### 11.1 Automated Quality Gates (GitHub Actions)
1. **Lint, Format & Typecheck:** ESLint, Prettier, `tsc --noEmit` across entire monorepo.
2. **Unit & Integration Tests (`vitest` + Testcontainers Postgres):** Mandatory cross-tenant isolation test suite verifying School A tokens can **never** read/write School B rows, even via forged IDs or background jobs.
3. **Docker Build & Security Gates:** Multi-stage **Docker Buildx** build with registry/GHA caching, **Trivy** container vulnerability scan, `pnpm audit`, and secret scanning (Gitleaks). Images are tagged with immutable Git SHA and pushed to **Amazon ECR** once — promoted from `staging` → `prod` without rebuilding.
4. **Automated Migration & Zero-Downtime Rollout:** Pre-deploy `sms-migrator` container runs Expand–Migrate–Contract SQL (canary DBs → batched school fleet), followed by rolling ECS Fargate deployment with ALB health checks & automatic rollback on failed startup.
5. **End-to-End Tests (`playwright`):** Full lifecycle regression test (Inquiry → Enrollment → Fee Payment → Attendance → Marks → Report Card PDF → Library → Transport → Event Cert → Payroll → No-Dues → TC → Inter-Branch Transfer).
6. **Load Testing (`k6`) Before Milestone 3 Go-Live:**
   - **8:00 AM Attendance Burst:** 500 teachers submitting simultaneously across 50 schools (target p95 < 500 ms, 0 errors).
   - **Fee Due-Date Spike:** 1,000 concurrent checkout initiations + simulated duplicate webhooks (target 0 double receipts, 0 sequence collisions).
   - **Result Day Spike:** 5,000 concurrent Report Card PDF fetches via CloudFront signed URLs (target p95 < 300 ms, zero DB CPU spike).

---

## 12. Phase 2 Architectural Readiness (Zero Re-Architecture Needed)

Clean extension points reserved in Phase 1 so Phase 2 modules plug in smoothly:
- **Live Transport GPS & Driver App:** Dedicated WebSocket/MQTT ingestion worker writing time-series pings to **TimescaleDB / ClickHouse** (never overloading operational OLTP school DBs).
- **Biometric / RFID Hardware:** REST/Webhook ingestion gateway normalizing vendor payloads into the existing Attendance & Library circulation service commands.
- **WhatsApp Business API & Moderated Chat:** Plug-in `WhatsAppProviderAdapter` into existing notification orchestrator; Socket.io/Redis adapter for real-time chat.
- **Online LMS & Digital Exams:** Extend S3 + CloudFront signed URLs with HLS video streaming (MediaConvert/Mux) and a question-bank module inside `backend/api`.
- **Hostel/Mess & Inventory/Store:** New isolated Express domain modules (`routes/controller/service/repo`) sharing existing Student/Staff IDs, Fee Ledger, and No-Dues clearance hooks.
- **IB / Cambridge Templates:** Pluggable strategy pattern inside the Grading & Report Card Engine (`GradingStrategy` interface).
- **Google/MS 365 SSO & DigiLocker:** OIDC/OAuth2 provider layer added alongside existing JWT auth without modifying RBAC schemas.

---

### Appendix — Quick Architecture Decision Record (ADR) Summary
| ADR | Decision | Reason |
| :--- | :--- | :--- |
| ADR-01 | Modular Monolith + Async Workers | Balances enterprise modularity with fast Phase 1 delivery and low ops overhead |
| ADR-02 | DB-per-School (Logical on HA RDS + Dedicated Tier option) | Guarantees strict tenant isolation & independent restores while keeping cloud costs scalable |
| ADR-03 | PgBouncer (Transaction Mode) + LRU Pool Manager | Prevents connection exhaustion as school count grows to hundreds |
| ADR-04 | Drizzle ORM over Prisma | Lower memory footprint & superior SQL control for dynamic per-tenant DB switching |
| ADR-05 | Playwright Chromium for PDFs | Only reliable way to render Hindi & regional Indic script ligatures accurately |
| ADR-06 | Pre-rendered S3 + CloudFront Signed URLs | Protects Postgres from Result Day & fee receipt download storms |
| ADR-07 | Single Unified Expo Mobile App | Eliminates multi-app release overhead while supporting dynamic franchise white-labeling |
| ADR-08 | AWS Mumbai (`ap-south-1`) + Hyderabad DR | Meets India data residency expectations & DPDP Act 2023 readiness |
| ADR-09 | Full Docker Containerization + Immutable ECR Promotion | Guarantees dev/staging/prod parity, zero-downtime rolling deploys, instant SHA rollbacks & cloud/host portability |
| ADR-10 | Node.js 22 + Express 5 (over NestJS/Fastify) | Keeps backend simple, familiar & low-boilerplate with clean `routes → controller → service → repo` modular structure, Zod validation middleware & `pino-http` logging |
| ADR-11 | Separated Role-Based Portals in `pnpm` Workspace | Clean separation of `admin`, `teacher`, `parent`, `student` & `admission` frontends; enables independent builds, deployments, bundle sizes, RBAC isolation & burst scaling |
| ADR-12 | Clean `backend/` (Express 5) + `frontend/` (React + Vite + TS) Split | Drops Next.js SSR complexity in favor of clean API/SPA separation, ~2s Vite builds & ~25 MB Nginx Alpine Docker containers |
