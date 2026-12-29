# Statement of Work (SOW)
## Franchise-Based School Management System (SMS)

| Document Control | Details |
| :--- | :--- |
| **Document Title** | Statement of Work — Franchise-Based School Management System (End-to-End K–12 Lifecycle) |
| **Document Version** | v1.0 (Draft for Client / Franchise Partner Review & Sign-Off) |
| **Prepared By** | `[Vendor / Delivery Organization Name]` |
| **Prepared For** | `[Client / Master Franchisor / Franchise Partner Name]` |
| **Effective Date** | `[DD MMM YYYY]` |
| **Project Reference** | `[SMS-SOW-2026-001]` |
| **Target Region & Boards** | India (CBSE, ICSE, State Boards; extensible to IB/Cambridge in Phase 2+) |
| **Estimated Duration** | 28 Weeks (approx. 6.5 Months) across 3 Delivery Milestones |
| **Currency** | `[INR (₹)]` |
| **Validity Period** | 30 days from Effective Date |

---

## 1. Executive Summary & Project Objectives

This Statement of Work (**"SOW"**) defines the functional scope, technical architecture, deliverables, exclusions, project timeline, acceptance criteria, responsibilities, commercial framework, and service-level commitments for designing, developing, testing, and deploying a **Franchise-Based School Management System ("SMS" / "Platform")**.

The Platform digitizes the **complete K–12 school lifecycle** — from **Pre-Admission Inquiry & Registration** through **Academics, Operations, HR/Payroll, Library, Transport, Events/Activities, and Finance**, all the way to **No-Dues Clearance, Transfer Certificate (TC) / Leaving Certificate issuance, or Schooling Completion** — tailored for franchise networks where a single franchisee may operate multiple schools with **strict database-level isolation per school**.

### Core Objectives
1. **End-to-End Lifecycle Automation:** Unify admissions, student records, academics, attendance, assessments, fees, HR/payroll, library, transport, events/co-curriculars, and exit/TC workflows under one platform.
2. **Franchise-Ready Multi-School Isolation:** Provide a dedicated **Database-per-School** architecture governed by a centralized **Franchise Control Plane**, enabling strict data isolation alongside HQ-level oversight.
3. **Hybrid Franchise Governance:** Allow Franchise Headquarters (HQ) to distribute master templates, branding, and curriculum and view rolled-up analytics, while empowering individual schools to run day-to-day operations independently.
4. **Seamless Inter-Branch Mobility:** Enable controlled **inter-branch student and staff transfers** across schools belonging to the same franchise (across isolated databases) with full auditability.
5. **Accessible Multi-Platform Experience:** Deliver a role-based Web Portal and a **single unified mobile application** (Android & iOS) that dynamically themes to each school/franchise brand, supporting English, Hindi, and one configurable regional Indian language.
6. **Compliance & Readiness:** Build for Indian regulatory expectations including **DPDP Act 2023** readiness, DLT-compliant SMS, GST-aware fee receipts, Indian statutory payroll deductions (PF/ESI/TDS), and India data residency.

---

## 2. Target Audience, School Levels & Operating Model

| Dimension | Agreed Scope |
| :--- | :--- |
| **Business / Deployment Model** | Franchise-based multi-school platform with **Database-per-School** isolation |
| **Governance Model** | **Hybrid:** Franchise HQ pushes master templates, branding, and curriculum, accesses rolled-up analytics, and approves/coordinates inter-branch transfers; individual schools operate autonomously day-to-day |
| **Geographic Region** | India (Phase 1) |
| **Education Boards** | CBSE, ICSE, and configurable Indian State Board templates (IB/Cambridge templates deferred to Phase 2+) |
| **Education Levels** | Pre-K / Playgroup through Grade 12 (full K–12 lifecycle) |
| **Languages (Phase 1)** | English + Hindi + 1 configurable regional Indian language (`[Specify Language, e.g., Marathi / Tamil / Gujarati]`) |
| **White-Labeling** | Dynamic branding per Franchise/School (logo, theme colors, letterheads, report card/TC headers) across Web Portal, PDFs, and Unified Mobile App |
| **Mobile App Strategy** | **Single unified app** on Google Play Store & Apple App Store; users enter a School Code / login to load their school's brand dynamically |

---

## 3. High-Level Solution Architecture

The Platform separates **Central Control Plane concerns** from **Tenant (School) operational data** to enforce strict data isolation, simplified backups, and independent scaling per school.

```mermaid
flowchart TB
    subgraph Clients["Client Applications (White-Labeled Dynamically)"]
        WEB["Web Portal (Super Admin, Franchise HQ, School Admin, Staff, Teachers)"]
        MOB["Unified Mobile App - Android & iOS (Parents, Students, Teachers)"]
        ADM["Public Admission Portal (Per-School Branded Microsite/URL)"]
    end

    subgraph Core["Application Layer & Tenant Router (India Cloud Region)"]
        GW["API Gateway, Auth & RBAC Service"]
        TR["Tenant / School DB Router"]
        MQ["Async Job Queue (Notifications, Payroll, PDFs, Transfers)"]
    end

    subgraph Data["Isolated Data Layer"]
        CPDB[("Central Control Plane DB\n(Platform Admin, Franchises, School Registry,\nDB Routing, Master Templates, Analytics Snapshots)")]
        S1[("School A Dedicated DB\n(SIS, Fees, Academics, HR, Library, TC)")]
        S2[("School B Dedicated DB\n(SIS, Fees, Academics, HR, Library, TC)")]
        SN[("School N Dedicated DB\n(Provisioned Per School)")]
        OBJ[("Object Storage - Encrypted\n(Per-School Prefixed Docs, Photos, PDFs)")]
    end

    subgraph Ext["External Integrations (Phase 1)"]
        PG["Payment Gateway\n(Razorpay / PayU / Cashfree)"]
        MSG["Email / DLT SMS / Push\n(FCM & APNS)"]
        ACC["Tally / Zoho Books\n(Structured Export)"]
    end

    WEB --> GW
    MOB --> GW
    ADM --> GW
    GW --> CPDB
    GW --> TR
    TR --> S1
    TR --> S2
    TR --> SN
    GW --> MQ
    MQ --> PG
    MQ --> MSG
    TR --> OBJ
    GW --> ACC
```

### Key Architectural Principles
- **Strict Data Isolation:** Every school operates on its own logical/physical database instance/schema with isolated credentials and encryption boundaries. Cross-school queries from a school-level session are prohibited by design.
- **Automated Provisioning:** Platform Super Admin can onboard a new franchise or provision a new school database using standardized migration scripts and master seed templates.
- **Rolled-Up HQ Analytics:** Read-only aggregated KPI snapshots are pushed/synced asynchronously from each school DB to the Control Plane reporting store for Franchise HQ dashboards without exposing cross-school transactional writes.
- **Inter-Branch Transfer Protocol:** Transfers between School A and School B within the same franchise follow a signed export–accept–reconcile workflow requiring No-Dues clearance at the origin school before activating the student/staff record at the destination school.
- **Backup & Recovery Isolation:** Automated daily backups are taken independently per school DB (plus the Control Plane DB), allowing single-school restore without affecting sibling schools.

---

## 4. End-to-End School Lifecycle Flow

```mermaid
flowchart LR
    A["1. Inquiry & Lead CRM"] --> B["2. Registration & Docs"]
    B --> C["3. Entrance Test / Interview"]
    C --> D["4. Merit / Waitlist & Offer"]
    D --> E["5. Fee Payment & Enrollment"]
    E --> F["6. SIS Profile & Onboarding"]
    F --> G["7. Daily Lifecycle:\nAcademics, Timetable, Attendance,\nFees, Library, Transport, Events"]
    G --> H["8. Exams, Grading & Report Cards"]
    H --> I{"Year-End Decision"}
    I -->|Promote / Detain| G
    I -->|Same Franchise Branch Move| J["Inter-Branch Transfer\n(Origin No-Dues + Dest DB Import)"]
    I -->|Leave / Complete Schooling| K["Multi-Dept No-Dues Clearance\n(Fees, Library, Transport, Lab/Sports)"]
    K --> L["Auto-Numbered TC / Bonafide /\nCharacter / Leaving Certificate"]
    L --> M["Archived Record\n(Read-Only History)"]
```

---

## 5. User Roles & Portal Access Matrix

| Role | Primary Platform | Core Access Scope |
| :--- | :--- | :--- |
| **Platform Super Admin** | Web Portal | Manage franchises, license status, DB provisioning, platform health, global configs, audit oversight |
| **Franchise HQ Admin / Executive** | Web Portal | Push master templates (branding, curriculum, report/TC layouts), view rolled-up multi-school analytics, oversee inter-branch transfers |
| **School Admin / Principal** | Web Portal + Mobile (read/approve) | Full operational control of assigned school DB, approvals (concessions, TC, payroll, leaves), staff/student management, compliance exports |
| **Academic Coordinator / HOD** | Web Portal | Curriculum mapping, lesson plan review, timetable building, exam setup, report card moderation |
| **Teacher / Class Teacher** | Web Portal + Unified Mobile App | Daily/period attendance, homework/assignments, lesson logs, marks entry, co-scholastic grading, circulars, leave requests |
| **Accountant / Finance Officer** | Web Portal | Fee structures, invoicing, counter/online reconciliation, concessions/fines, expense/income vouchers, Tally/Zoho Books export |
| **Front-Office / Admission Officer** | Web Portal | Inquiry CRM, campus visit scheduling, registration verification, entrance scheduling, enrollment & document intake |
| **HR / Payroll Officer** | Web Portal | Staff profiles, attendance/leave linkage, salary structures, monthly payroll run, payslips, PF/ESI/TDS reports |
| **Librarian** | Web Portal | Catalog management, barcode/QR issue/return, reservations, overdue fines, stock verification |
| **Transport Manager** | Web Portal | Routes, stops, vehicles, driver/attendant compliance docs, student allocation & fee mapping (no live GPS in Phase 1) |
| **Student** | Unified Mobile App (+ Web Lite) | Timetable, attendance, homework, exam schedule, report cards, library status, events, circulars, fee visibility |
| **Parent / Guardian** | Unified Mobile App | Child(ren) switcher (multi-child/sibling support), fee payment & receipts, attendance, homework, report cards, transport stop info, events, notices, leave/TC requests |
| **External Applicant** | Public Admission Web Portal | Online inquiry/registration form, document upload, application fee payment, status tracking |

*Note: All permissions are enforced via granular **Role-Based Access Control (RBAC)** with customizable sub-roles per school.*

---

## 6. Phase 1 — Detailed Functional Scope (In Scope)

### Module 1: Control Plane & Franchise HQ Management
- Franchise onboarding, branding configuration (logo, primary/secondary theme, letterhead, certificate footers), and school status management (Active / Suspended / Trial).
- Automated provisioning workflow for creating a new isolated **School Database** and seeding default academic masters, roles, and board templates.
- Master Template Distribution: HQ can create and push standardized academic structures, grade scales, certificate/TC layouts, and curriculum templates to selected or all schools in the franchise (schools can adopt or apply permitted local overrides).
- Rolled-up HQ Analytics Dashboard: Cross-school KPIs (total admissions funnel, active enrollment, attendance %, fee collection vs. outstanding, staff count, attrition/TC trends) with drill-down by school.
- Inter-Branch Transfer Hub: Initiate, approve, track, and audit student/staff transfers between two schools under the same franchise.

### Module 2: Pre-Admission CRM & Enrollment
- Public branded online admission/inquiry form (per school) + offline walk-in entry.
- Lead pipeline tracking (Inquiry → Follow-up → Campus Visit → Application Submitted → Entrance/Interview Scheduled → Shortlisted/Waitlisted → Offered → Enrolled / Rejected / Dropped).
- Configurable application form fields, mandatory document checklist & upload, and online/offline registration fee collection.
- Entrance test / interview scheduling, evaluator scoring, merit list / waitlist generation, and seat capacity tracking per grade/section.
- Automated SMS/Email/Push notifications at key admission milestones.
- One-click conversion of offered applicant into an enrolled Student record (auto-generating admission number, creating parent account, linking siblings, and initiating admission fee invoice).

### Module 3: Student Information System (SIS) & Document Vault
- Comprehensive Student 360° profile: personal details, photograph, address, blood group/allergies (basic), parent/guardian & emergency contacts, sibling linking, house allocation, category/quota tags, and admission history.
- Optional configurable compliance ID fields: **APAAR ID, PEN (Permanent Education Number), UDISE+ Student ID, Aadhaar (masked/tokenized reference where legally permitted)**. *(Live government portal sync is out of scope in Phase 1.)*
- Encrypted Document Vault per student (birth certificate, prior TC, marksheets, ID proofs, photos, certificates) with verification status and expiry reminders where relevant.
- Bulk operations: section shuffling, roll-number assignment, ID card PDF data generation (with QR/barcode), and status tracking (Active, Suspended, On Transfer, Alumni/Exited).

### Module 4: Academics, Curriculum, Lesson Plans & Homework
- Academic year, term/semester, class/grade, section, stream (Science/Commerce/Humanities), subject (compulsory/elective/optional/co-scholastic), and teacher-subject mapping.
- Syllabus & curriculum tracker broken down by unit/chapter/topic with planned vs. actual completion dates.
- Lesson planning workspace for teachers with coordinator review/approval workflow.
- Homework & assignments: publish with attachments/due dates, target class/section/selected students, track submission status, and add teacher remarks/grades.
- Annual academic calendar managing holidays, working Saturdays, exams, PTMs, and school events.

### Module 5: Timetable Management (Assisted Builder)
- Configurable bell timings, period slots, breaks, labs, and working days per school/grade wing.
- Assisted drag-and-drop / grid timetable builder with **real-time conflict detection** (teacher double-booking, room/lab clash, class overlap, workload threshold alerts).
- Daily **Substitution Manager**: quickly assign available free-period teachers for absent staff with instant mobile/email notification.
- Printable and mobile-friendly timetables for classes, rooms, and teachers.

### Module 6: Attendance Management (Software-First)
- Student attendance: **daily** (homeroom) or **period-wise** (subject teacher), supporting Present, Absent, Late, Half-Day, Excused/Leave statuses.
- Leave application workflow from Parent Mobile App with Class Teacher / Admin approval.
- Staff attendance entry (manual/admin/self check-in with configurable approval) linked directly to HR Leave & Payroll.
- Automated absentee alerts to parents via SMS/Push/Email based on school cut-off time.
- Attendance summary registers, low-attendance threshold alerts, and board-ready monthly/annual attendance reports.

### Module 7: Examinations, Grading & Board-Compliant Report Cards
- Flexible exam setup: Formative/Summative assessments, Periodic Tests, Unit Tests, Half-Yearly, Annual, Practical/Internal weightages.
- Configurable grading engines supporting **CBSE (Scholastic + Co-Scholastic + Marks/Grades/CGPA), ICSE, and State Board** percentage/grade patterns.
- Controlled marks entry window (desktop & teacher mobile app), absent/exempt flags, grace marks rules, moderation, and Principal lock/approval workflow.
- Dynamic Report Card generator (branded PDF in selected language layout) with student photo, attendance, remarks, rank/percentile toggle, co-scholastic grades, and promotion result.
- Automated **Annual Promotion / Detention / Compartment** workflow carrying student history into the next academic year while preserving archived year records.

### Module 8: Fees, Finance & Accounting Export
- Configurable fee structures by academic year, grade, student category, quota, and optional services (e.g., transport zone, activities).
- Installment schedules (monthly/quarterly/term/annual/custom) with due dates, auto-calculated late fines, waivers, and approval-gated **concessions/scholarships/sibling discounts**.
- Online fee payment via **one primary Payment Gateway per school** (Razorpay, PayU, or Cashfree — client selects) + offline modes (Cash, Cheque, DD, NEFT/RTGS, POS reference) with bounce/reconciliation tracking.
- Branded sequential Fee Receipts (GST-capable fields where applicable), credit notes/refund requests, and advance/excess fee adjustments.
- Defaulter tracking, aging reports, scheduled payment reminders (Email/SMS/Push), and daily collection/settlement summaries.
- **Basic Income & Expense Vouchers:** record non-fee receipts and school operational expenses by cost head/vendor with attachment upload and approval flow.
- **Accounting Export:** structured export templates compatible with **Tally** and **Zoho Books** (XML/CSV/Excel mapping). *(Full double-entry general ledger is out of scope.)*

### Module 9: HR & Payroll Management
- Staff directory & digital service file (teaching/non-teaching, designation, department, qualifications, experience, bank/PAN/UAN/ESIC details, document vault).
- Basic staff onboarding & offboarding checklist (including asset/library/finance handover on exit).
- Leave management: configurable leave types (CL, SL, EL, Maternity/Paternity, LOP), accrual rules, holiday calendar, multi-level approval workflow, and balance ledger.
- Configurable salary structures (Basic, HRA, DA, allowances, reimbursements, custom earnings/deductions).
- Monthly payroll processing linked to attendance & LOP, override adjustments with audit trail, approval lock, bank transfer advice sheet, and PDF **Payslips** visible to staff.
- Statutory deduction calculations & summary exports for **PF, ESI, Professional Tax (PT), and TDS** (configurable slabs).

### Module 10: Library Management
- Book & periodical catalog management (Title, Author, Publisher, Edition, ISBN, Subject, Rack/Shelf location, Language, Copy/Accession No., Cost).
- **Barcode / QR code support** via standard USB scanner or mobile/webcam scanning for cataloging and circulation.
- Circulation rules per member type (Student/Staff): max books allowed, issue duration, renewal limits, reservation/hold queue, and overdue fine rules.
- Issue, return, renew, damaged/lost book write-off & fine recovery (linked or recorded in student fee ledger).
- Library clearance status feed into the Exit / No-Dues workflow; circulation reports, overdue notices, and stock verification exports.

### Module 11: Basic Transport Management (Software-Only)
- Vehicle fleet master (Bus/Van details, seating capacity, registration, fitness, insurance, PUC, permit expiry alerts).
- Driver & Attendant records (license number/expiry, contact info, police verification status, document vault).
- Route, Stop/Pickup Point, timing, and distance/zone-based transport fee slab management.
- Student-to-route/stop allocation with capacity validation and parent visibility of assigned bus/route/stop/contact details in the Mobile App.
- Transport opt-out/change request workflow feeding into fees and Exit / No-Dues clearance. *(Live GPS tracking and Driver App are Phase 2.)*

### Module 12: Events, Activities, Clubs, Sports & House System
- School-wide Event & Activity calendar (Annual Day, Sports Day, Exhibitions, Competitions, Workshops, Field Trips, Assemblies).
- Clubs, Societies, Sports Teams & **House System** management with student/staff coordinators and House Point tracking.
- Student event registration (self/parent/teacher nomination), participant lists, attendance, parent consent flag (for trips/external events), and event fee linkage where applicable.
- Competition results, awards, medals, and achievement logs stored automatically on the Student 360° profile.
- Template-driven bulk PDF generation for **Participation, Merit, and Appreciation Certificates** with serial numbers.

### Module 13: Exit Lifecycle, No-Dues Clearance & TC / Certificate Generation
- Student withdrawal / schooling completion initiation (by Parent request in app or School Admin).
- **Multi-Department No-Dues Clearance Workflow** configurable across:
  - **Fees / Accounts** (outstanding tuition/late fines/refunds)
  - **Library** (unreturned books/overdue fines)
  - **Transport** (route cancellation/pending dues)
  - **Lab / Sports / Academic Dept.** (issued items/damage clearance)
  - **Class Teacher / Principal** (final sign-off)
- Real-time clearance tracker with override option (restricted to Principal with mandatory reason & immutable audit log).
- **Auto-Numbered Certificate Generation** using school/board-specific templates (CBSE, ICSE, State Board):
  - **Transfer Certificate (TC) / School Leaving Certificate (LC)**
  - **Bonafide Certificate**
  - **Character / Conduct Certificate**
  - **Study / Fee-Paid / Course Completion Certificates**
- **Inter-Branch Franchise Transfer:** seamless transfer packet generation (academic history, attendance summary, docs, verified TC reference) from Origin School DB → Destination School DB within the same franchise.
- Controlled TC cancellation/re-issue (duplicate copy watermarked) with full serial number register.
- Archival of exited students as read-only historical records (for future duplicate certificate requests or verification).

### Module 14: Communications & Noticeboard
- Targeted **Circulars / Noticeboard** with PDF/image attachments (All School, Specific Wing/Grade/Section, Selected Students, Parents Only, Staff Only) and read-receipt tracking.
- Event-driven automated triggers for **Email, DLT-compliant India SMS, and Mobile Push Notifications (FCM/APNS)** (e.g., admission updates, fee due/receipt, absent alert, homework published, exam results live, leave status, event notice, TC ready).
- Configurable message templates mapped to DLT template IDs (supporting selected Phase 1 languages).
- Notification delivery log and retry tracking for failed messages.

### Module 15: Unified Mobile App (Android & iOS) & Multi-Language Support
- Single unified store listing dynamically themed after School Code / Login.
- Multi-child switcher for parents with siblings enrolled in the same school (or across schools in the same franchise where permitted).
- Modules exposed:
  - **Parents/Students:** Dashboard, Attendance & Leave Request, Timetable, Homework, Exam Schedule & Report Cards, Fee Dues/Online Pay/Receipts, Library Borrowings, Transport Route/Stop Info, Events & Certificates, Circulars/Notices, TC/Exit Request, Profile & Language Switcher.
  - **Teachers:** Class Timetable, Quick Attendance Marking, Homework Publishing, Marks Entry, Leave Application, Circulars, Basic Student Lookup, Payslips.
- **Internationalization (i18n):** English + Hindi + 1 configurable regional Indian language across core UI labels, navigation, and configurable PDF/notification templates.

### Module 16: Reports, Analytics & Audit Logs
- Pre-built operational & management report pack (Admissions funnel, Enrollment demographics, Daily/Monthly Attendance, Fee Collection/Aging/Concessions/Refunds, Exam Result Analysis, Payroll & Statutory Summaries, Library Circulation/Overdues, Transport Utilization, Events/Achievements, TC/Withdrawal Register).
- Export formats: PDF, Excel (`.xlsx`), and CSV.
- Immutable **Audit Log** capturing user, role, timestamp, IP/device, action type, and before/after values for sensitive operations (fee waivers/deletions, marks edits, TC issuance/cancellation, payroll changes, permission edits, inter-branch transfers).

---

## 7. Phase 2 Roadmap (Future Scope — Not Included in Phase 1 Fixed Fee)

The following capabilities are intentionally deferred to **Phase 2** to protect Phase 1 launch timelines and budget. They can be quoted via separate SOWs or Change Requests:

| Phase 2 Module / Feature | Summary |
| :--- | :--- |
| **Driver / Attendant App & Live GPS** | Dedicated mobile app, GPS hardware integration, live bus tracking map, ETA & boarding/de-boarding alerts |
| **Hostel / Dormitory & Mess / Canteen** | Room/bed allocation, wardens, hostel attendance/out-pass, meal plans & prepaid canteen wallet |
| **Inventory, Assets, Store & Procurement** | Fixed asset register, lab equipment, uniform/book store POS, vendor master, PR/PO/GRN workflows |
| **Online LMS & Digital Exams** | Video/recorded content library, live Zoom/Google Meet class links, question bank, auto-graded online quizzes/tests |
| **Front Office, Visitor & Helpdesk** | Visitor badge & photo capture, gate passes, courier/postal log, inquiry call log, SLA-tracked complaint/ticket desk |
| **Infirmary, Counseling & Discipline** | Health/medical logs, vaccination/infirmary visits, counselor notes (restricted access), behavior merits/demerits |
| **Alumni Portal & Engagement** | Post-TC alumni self-service directory, reunion events, mentorship, and donations module |
| **Biometric / RFID Hardware Integration** | API/middleware connector for client-procured biometric/RFID attendance & library terminals |
| **Automated Timetable Solver** | Constraint-based AI/algorithmic auto-generation optimizing workloads, lab rotations, and teacher preferences |
| **WhatsApp Business API** | Template-based official WhatsApp alerts (fee reminders, receipts, attendance, circulars) |
| **Moderated Parent–Teacher Chat** | Time-windowed, audited direct in-app messaging between parents and teachers |
| **Digital Signature / DigiLocker Export** | Cryptographically signed PDF certificates and DigiLocker-compatible format export |
| **Google Workspace / Microsoft 365 SSO** | Enterprise SSO login and calendar synchronization |
| **International Curriculum Templates** | IB (PYP/MYP/DP) and Cambridge (IGCSE/A-Level) grading and report card engines |

---

## 8. Explicit Out-of-Scope & Exclusions

To prevent scope ambiguity, the following items are **explicitly excluded** from this SOW:

1. **Full Double-Entry Accounting / General Ledger:** Chart of accounts, journal entries, trial balance, balance sheet, P&L, and automated bank reconciliation (handled externally via Tally / Zoho Books exports).
2. **Hardware Procurement & Field Installation:** Biometric devices, RFID readers/cards, GPS trackers, barcode scanners/printers, ID card printers, servers, routers, tablets, or smartphones.
3. **Separate Per-Franchise App Store Listings:** Custom standalone Android/iOS binaries published under individual franchise developer accounts *(available as an optional paid add-on)*.
4. **Live Government Portal Sync:** Real-time API integration with UDISE+, APAAR, DigiLocker, or state education department portals.
5. **Custom Legacy ETL Migrations:** Custom data extraction scripts from third-party legacy school ERPs beyond the standard Excel/CSV import templates and 1 assisted pilot school migration per franchise.
6. **Third-Party Pass-Through Costs:** Cloud hosting infrastructure, domain/SSL fees, SMS/DLT registration & credit packs, Payment Gateway onboarding/MDR transaction fees, Apple App Store / Google Play developer account fees, and paid stock media/font licenses.
7. **Content & Legal Validation:** Entering historical syllabi/lesson plans, drafting school policies, and providing final legal/linguistic sign-off on board-specific TC/report card wordings or regional language translations.
8. **On-Premise / Air-Gapped Deployments:** Deployment onto client-owned physical data centers or local school servers.
9. **24×7 Non-Emergency Operational Helpdesk** for end-users (parents/students/teachers) — Level 1 user queries are handled by the school/franchise helpdesk team.

---

## 9. Non-Functional Requirements (NFRs), Security & Compliance

| Category | Phase 1 Requirement / Target |
| :--- | :--- |
| **Hosting & Data Residency** | Cloud-hosted in **India** (AWS `ap-south-1` Mumbai / `ap-south-2` Hyderabad, or equivalent GCP/Azure India region) |
| **Data Privacy & Compliance** | **DPDP Act 2023 (India) readiness**: verifiable parental/guardian consent logging, data minimization, access logs, configurable data retention/anonymization policies, and breach notification workflow support |
| **Encryption** | TLS 1.2+ in transit; AES-256 encryption at rest for databases, backups, and object storage |
| **Authentication & Security** | Hashed passwords (Argon2/bcrypt), JWT/session expiry, OTP/email verification flows, optional MFA for Admin/HQ/Finance roles, OWASP Top 10 baseline hardening |
| **Access Isolation** | Strict Database-per-School routing + tenant-scoped API checks; automated negative tests confirming zero cross-tenant leakage |
| **Backups & DR** | Automated daily encrypted backups per school DB + Control Plane DB; 30-day retention; **Target RPO:** ≤ 24 hours (configurable to point-in-time recovery); **Target RTO:** ≤ 4 hours for core platform restoration |
| **Performance Targets** | Standard API response < 500 ms (p95) under normal load; web portal initial load < 3 s on broadband; supports `[e.g., 500–3,000 students per school / up to 50 schools initially]` via horizontal scaling |
| **Browser & OS Support** | Latest 2 versions of Chrome, Edge, Safari, Firefox; Android `[10+]` and iOS `[15+]` for unified mobile app |
| **Availability Target** | **99.5% monthly uptime** (excluding scheduled maintenance windows notified ≥ 48 hours prior) |

---

## 10. Data Migration & Onboarding Scope

| Item | Included in Phase 1 |
| :--- | :--- |
| **Import Templates** | Standardized validated Excel/CSV templates for Students, Parents/Guardians, Staff, Historical Fee Opening Balances, Fee Structures, Library Catalog, and Transport Routes/Stops |
| **Validation & Error Reports** | Pre-import dry-run validation highlighting duplicate admission numbers, invalid dates/phones, missing mandatory fields |
| **Assisted Pilot Migration** | **1 pilot school per franchise** (`[Confirm max pilot school count, e.g., up to 1 pilot school / max 2,000 students]`), covering up to 2 dry-run iterations + 1 final cutover load from client-cleansed templates |
| **Additional Schools** | Self-service upload via validated templates & admin guide *(vendor-assisted migration for additional schools quoted separately)* |
| **Client Responsibility** | Extracting, deduplicating, verifying, and formatting source data into Vendor-provided templates prior to scheduled migration windows |

---

## 11. Delivery Timeline, Milestones & Deliverables

The project is planned over **28 Weeks (approx. 6.5 Months)** from Project Kickoff & Discovery sign-off.

```mermaid
flowchart LR
    M1["Milestone 1 (Weeks 1-10)\nFoundation & Core SIS"] --> M2["Milestone 2 (Weeks 11-20)\nFull Lifecycle & Mobile App"]
    M2 --> M3["Milestone 3 (Weeks 21-28)\nUAT, Pilot Migration & Go-Live"]
    M3 --> W["90-Day Warranty\n& Hypercare"]
```

| Milestone | Timeline | Key Deliverables | Exit / Acceptance Gate |
| :--- | :--- | :--- | :--- |
| **M1: Foundation, Control Plane & Core SIS** | Weeks 1–10 | • Detailed FRS, UX Wireframes & Brandable Design System<br>• Cloud setup (India region), CI/CD & automated DB-per-School provisioning<br>• Control Plane, Franchise HQ Admin, Auth, RBAC & i18n framework<br>• Pre-Admission CRM & Public Admission Portal<br>• SIS & Document Vault<br>• Academics, Curriculum, Lesson Plans, Homework & Attendance | Approved FRS/UI + Demo in Staging + Zero critical tenant-isolation defects + M1 Sign-Off Certificate |
| **M2: Full School Lifecycle, HR/Payroll & Mobile App** | Weeks 11–20 | • Assisted Timetable Builder & Substitution Manager<br>• Exams, Grading Engines (CBSE/ICSE/State) & Report Card Generator<br>• Fees, Online PG Integration, Receipts, Vouchers & Tally/Zoho Export<br>• HR & Payroll (Leaves, Structures, Runs, Payslips, PF/ESI/TDS)<br>• Library (QR/Barcode), Basic Transport & Events/Activities/Certificates<br>• No-Dues Clearance, TC/Certificates & Inter-Branch Transfer<br>• Communications (Email, DLT SMS, Push, Notices), Audit Logs & Reports<br>• Unified Mobile App (Android & iOS) Beta Build | Feature-complete Staging Build + End-to-End Lifecycle Demo (Inquiry → TC) + M2 Sign-Off Certificate |
| **M3: QA, Pilot Migration, UAT, Training & Go-Live** | Weeks 21–28 | • System, Regression, Performance & Security (OWASP) Testing<br>• Final Hindi + 1 Regional Language UI/PDF verification<br>• Pilot School Assisted Data Migration (2 dry runs + cutover)<br>• User Acceptance Testing (UAT) & bug remediation<br>• Admin/User Manuals, Video Walkthroughs & Train-the-Trainer Sessions (`[e.g., 3 remote sessions]`)<br>• Production Go-Live + App Store / Play Store Submission Support | Closed P1/P2 UAT defects + Pilot Go-Live Sign-Off + Handover Kit |

---

## 12. RACI Matrix (Responsibilities)

*Legend: **R** = Responsible | **A** = Accountable | **C** = Consulted | **I** = Informed*

| Activity | Vendor | Client / Franchise HQ | Pilot School Team |
| :--- | :---: | :---: | :---: |
| Architecture, Coding, QA & Deployment | **R / A** | I | I |
| Board-Specific Grading / TC Format Confirmation | C | **A** | **R** |
| Regional Language Final String Review & Approval | C | **A / R** | C |
| Cloud Account, Domain, DLT SMS & PG KYC Provisioning | C | **A / R** | I |
| Apple App Store & Google Play Developer Accounts | C | **A / R** | I |
| Legacy Data Extraction & Template Cleansing | C | **A** | **R** |
| Pilot School Data Import Execution | **R** | I | C |
| User Acceptance Testing (UAT) Execution & Sign-Off | C | **A** | **R** |
| Staff Training (Train-the-Trainer) | **R** | **A** | I |
| Rollout & End-User Training for Additional Schools | I | **A / R** | I |
| Level 1 Support (Parents/Students/Teachers) | I | **A** | **R** |
| Level 2 / Level 3 Application Support & Bug Fixes | **R / A** | I | I |

---

## 13. Acceptance Criteria & Sign-Off Process

1. **Staging / UAT Review Window:** Upon delivery of each milestone, the Client shall have **10 business days** to review, test against the agreed requirements and test scenarios, and submit consolidated written feedback.
2. **Defect Classification for UAT Gate:**
   - **P1 (Critical / Blocker):** System crash, data loss, cross-tenant leakage, payment failure, or blocked core flow with no workaround — **0 open P1 defects** required for sign-off.
   - **P2 (High):** Major module feature broken with temporary workaround — **0 open P2 defects** required for Go-Live (may be waived only in writing with an agreed fix date).
   - **P3/P4 (Medium/Low):** Cosmetic, minor layout, or enhancement items — tracked in backlog and scheduled during hypercare/warranty without blocking sign-off.
3. **Deemed Acceptance:** If no written rejection listing reproducible P1/P2 defects is received within the 10-business-day review window, the milestone is deemed accepted (subject to a 3-business-day reminder notice).
4. **End-to-End Lifecycle Test Requirement (M3):** Client shall verify at least one complete simulated flow covering: *Online Inquiry → Enrollment → Fee Payment (Test PG) → Attendance → Homework → Exam Marks & Report Card → Library Issue/Return → Transport Allocation → Event Certificate → HR Payroll Run → Multi-Dept No-Dues → TC Generation → Inter-Branch Transfer*.

---

## 14. Commercial Framework & Payment Milestones *(Template — Edit Values)*

> [!IMPORTANT]
> Figures below are **editable placeholders** for final commercial sign-off. All fees are exclusive of applicable GST (`[18%]`) and third-party pass-through costs.

### 14.1 Fixed-Scope Phase 1 Implementation Fee
- **Total Phase 1 Contract Value:** `[₹ XX,XX,XXX]` *(excl. GST)*

| # | Payment Milestone | Trigger | % | Amount (`[₹]`) |
| :-: | :--- | :--- | :-: | :---: |
| 1 | Project Kickoff Advance | Signing of this SOW & Master Services Agreement | `[20%]` | `[₹ XX,XXX]` |
| 2 | M1 Sign-Off | FRS/UI Approval + Control Plane, DB-per-School & Core SIS Demo | `[30%]` | `[₹ XX,XXX]` |
| 3 | M2 Sign-Off | Feature-Complete Staging + Mobile App Beta + Lifecycle Demo | `[30%]` | `[₹ XX,XXX]` |
| 4 | M3 / Production Go-Live | Pilot School UAT Sign-Off, Cutover & Production Deployment | `[15%]` | `[₹ XX,XXX]` |
| 5 | Post-Warranty Closure | Completion of 90-Day Warranty Period (or 30 days post Go-Live) | `[5%]` | `[₹ XX,XXX]` |
| | **Total** | | **100%** | **`[₹ XX,XX,XXX]`** |

### 14.2 Payment Terms
- Invoices are payable within **`[15]` calendar days** of invoice date.
- Third-party pass-through expenses (cloud servers, SMS/DLT, PG charges, App Store accounts) are paid directly by `[Client / Franchise HQ]` to the respective providers.

### 14.3 Optional Add-Ons *(Quoted Separately if Elected)*
- Assisted data migration per additional school: `[₹ XX,XXX / school]`
- Standalone white-label App Store/Play Store app listing per franchise: `[₹ X,XX,XXX]`
- Additional regional language pack beyond English + Hindi + 1 regional language: `[₹ XX,XXX / language]`
- Phase 2 modules (scoped individually via Change Request / Phase 2 SOW)

---

## 15. Warranty, AMC & Support SLA Matrix

### 15.1 90-Day Post-Launch Warranty
For **90 calendar days** following Production Go-Live sign-off (Milestone 3), Vendor will remediate all reproducible **Phase 1 defects** (bugs deviating from the approved SOW/FRS) at no additional cost. New features, policy changes, third-party API breaking changes, or Phase 2 items are excluded from warranty and handled under a Change Request or AMC.

### 15.2 Annual Maintenance Contract (AMC) *(Post-Warranty — Optional)*
- **Annual AMC Fee:** `[e.g., 18%–22% of Phase 1 Contract Value per year]` (covers L2/L3 support, security patches, OS/SDK compatibility updates, backup monitoring, and minor configuration assistance).

### 15.3 Tiered SLA Response & Resolution Matrix

| Severity | Definition | Initial Response | Target Resolution / Workaround | Support Window |
| :---: | :--- | :---: | :---: | :--- |
| **P1 — Critical** | Production outage, DB isolation failure, data corruption, or payment processing down across school(s) | **≤ 30 mins** | **≤ 4 hours** | **24×7** |
| **P2 — High** | Core module unusable for a school (e.g., attendance, payroll run, report card PDF, TC generation) with no workaround | **≤ 2 hours** | **≤ 8 business hours** | Mon–Sat, 9 AM–7 PM IST |
| **P3 — Medium** | Non-critical bug or partial workflow issue with an available workaround | **≤ 1 business day** | **≤ 3 business days** | Mon–Fri, 9 AM–6 PM IST |
| **P4 — Low** | Cosmetic UI tweaks, minor copy changes, general how-to inquiries | **≤ 2 business days** | Next scheduled release / **≤ 10 business days** | Mon–Fri, 9 AM–6 PM IST |

---

## 16. Change Request (CR) Management Process

Any addition, deletion, or material modification to the Phase 1 scope, architecture, or milestones requires a written **Change Request**:
1. Client or Vendor submits a CR describing the requested change and business rationale.
2. Vendor provides an **Impact Assessment** within **5 business days** covering technical feasibility, effort, fee adjustment, and timeline impact.
3. No CR work commences until both parties sign the CR authorization.
4. Minor UX/wording adjustments that do not change effort, data models, or milestones may be absorbed at Vendor discretion via sprint triage notes.

---

## 17. Key Assumptions & Risks

### Assumptions
1. **Single Point of Contact (SPOC):** Client appoints one empowered Project Sponsor/Product Owner capable of consolidating stakeholder feedback across franchises and resolving decisions within **3 business days**.
2. **Board Formats Provided Early:** Sample CBSE/ICSE/State Board report cards, TC/LC formats, fee receipts, and payslip layouts are supplied by the Client during **Weeks 1–3**.
3. **External Approvals:** Payment Gateway KYC, DLT SMS entity/template approvals, and Apple/Google developer account verification begin in Week 1–2; delays by third-party regulators/vendors do not constitute Vendor slippage.
4. **Language Translations:** Vendor implements the i18n engine and baseline strings; Client/Franchise approves final school-domain phrasing in Hindi and the selected regional language prior to M3.
5. **Cloud Ownership:** Cloud infrastructure is provisioned in India under the designated account with agreed IAM access granted to Vendor for automated deployment and support.

### Key Risks & Mitigations
| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Delay in DLT SMS / PG KYC / App Store approvals | Delays M2/M3 go-live | Initiate registrations in Week 2; test using sandbox gateways while approvals proceed |
| Multi-board template variance across franchise schools | Rework on Report Cards / TC | Lock 1 baseline template per board (CBSE/ICSE/State) in M1; use configurable field engine for minor header/footer differences |
| Dirty/incomplete legacy school data | Delays pilot cutover | Mandate validated Excel templates + 2 dry-run imports before final cutover freeze |
| Scope creep from Phase 2 requests during build | Timeline & budget overrun | Park all Phase 2 requests in a formal CR backlog without disrupting Phase 1 baseline |
| DB-per-School operational sprawl as franchise scales | Maintenance overhead | Automate provisioning, schema migrations, and per-DB backups via CI/CD scripts from M1 |

---

## 18. Ownership, Confidentiality & Termination *(Summary — Subject to MSA)*
- **Intellectual Property (IP):** Ownership/licensing of custom code vs. Vendor's pre-existing frameworks and reusable libraries shall be governed by the executed **Master Services Agreement (MSA)** (`[Specify: Full IP Transfer upon final payment / Perpetual License / SaaS License]`).
- **School & Student Data Ownership:** **100% of all school, student, parent, staff, and financial data** remains the sole property of the respective Client/Franchise/School. Upon contract termination, Vendor will provide full database/document exports in standard open formats (`SQL/CSV/PDF`) within **30 days**.
- **Confidentiality:** Both parties agree to protect sensitive business, pricing, architecture, and personal student/staff data under mutual NDA/MSA terms and applicable Indian data privacy law.

---

## 19. Signatures & Authorization

By signing below, both parties acknowledge that they have reviewed and agree to the scope, deliverables, exclusions, timeline, responsibilities, and commercial terms set forth in this Statement of Work.

| For Client / Franchise Partner | For Vendor / Delivery Organization |
| :--- | :--- |
| **Organization:** `[Client / Franchise Name]` | **Organization:** `[Vendor Name]` |
| **Authorized Signatory:** `[Full Name]` | **Authorized Signatory:** `[Full Name]` |
| **Title / Designation:** `[Designation]` | **Title / Designation:** `[Designation]` |
| **Signature:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ | **Signature:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ |
| **Date:** `[DD MMM YYYY]` | **Date:** `[DD MMM YYYY]` |

---

### Appendix A — Glossary of Terms
- **DB-per-School:** Multi-tenant architecture where every school maintains its own dedicated database for strict isolation.
- **Control Plane:** Central administrative layer governing franchises, school registry, routing, licensing, master templates, and aggregated analytics.
- **DLT:** Distributed Ledger Technology registration mandated by TRAI in India for commercial/transactional SMS.
- **DPDP Act 2023:** Digital Personal Data Protection Act, 2023 (India).
- **SIS:** Student Information System.
- **TC / LC:** Transfer Certificate / School Leaving Certificate.
- **APAAR / PEN / UDISE+:** Indian education student/school identification frameworks.
- **RBAC:** Role-Based Access Control.
- **RPO / RTO:** Recovery Point Objective / Recovery Time Objective.
- **UAT:** User Acceptance Testing.
