# ShiftGuard — Factory Downtime Intelligence Platform

> **Detect downtime. Predict failures. Improve productivity.**

Built for the **Hack2skill "Build Smarter Ecosystems" Hackathon** (Vertical: **Industries**).  
Live Application: **https://shift-guard-six.vercel.app/**

---

## Table of Contents

1. [Project Introduction](#1-project-introduction)
2. [Solution and Features](#2-solution-and-features)
3. [Role-Based Access Control](#3-role-based-access-control)
4. [Predictive Intelligence](#4-predictive-intelligence)
5. [System Architecture](#5-system-architecture)
6. [Technology Stack](#6-technology-stack)
7. [Project Structure](#7-project-structure)
8. [Database & Migrations](#8-database--migrations)
9. [Security Mechanisms](#9-security-mechanisms)
10. [Local Installation](#10-local-installation)
11. [Environment Variables](#11-environment-variables)
12. [Testing](#12-testing)
13. [Deployment Architecture](#13-deployment-architecture)
14. [Known Limitations](#14-known-limitations)
15. [Future Improvements](#15-future-improvements)

---

## 1. Project Introduction

### Industrial Problem
Small and medium manufacturing plants frequently manage machine breakdowns, daily operator inspections, maintenance work orders, and shift handovers across paper logbooks, disconnected spreadsheets, and informal messaging groups. This fragmentation causes:

- **Lost shift-to-shift context**: Unresolved machine issues and Lockout/Tagout (LOTO) safety notes are missed during shift changes.
- **Delayed maintenance dispatch**: Technicians lack structured fault histories, parts records, and prior repair notes.
- **Unnoticed repeat faults**: Recurring hydraulic, thermal, mechanical, or electrical issues escalate into unplanned line stoppages.
- **Underutilized inspection data**: Daily temperature, vibration, and pressure readings are rarely analyzed longitudinally to surface early warning signs.

### Target Users & Personas
- **Plant Administrator (`main_employee`)**: Plant head or operations lead responsible for workspace initialization, team onboarding, role assignment, and account governance.
- **Shift Supervisor (`supervisor`)**: Oversees floor equipment availability, triages breakdowns, dispatches maintenance tasks, reviews shift handovers, and monitors downtime analytics.
- **Machine Operator (`operator`)**: Logs machine breakdowns on the floor, submits daily sensor readings and physical checklists, and files end-of-shift handovers.
- **Maintenance Technician (`technician`)**: Executes assigned repair tasks, logs parts consumed and actual repair time, adds repair notes, and resolves breakdown tickets.

### Value Proposition
ShiftGuard unifies breakdown tracking, maintenance execution, daily inspections (manual and bulk CSV/XLSX), shift handovers, and deterministic predictive intelligence in a single role-governed workspace backed by PostgreSQL.

---

## 2. Solution and Features

- **Role-Based Dashboards**: Tailored views for `main_employee`, `supervisor`, `operator`, and `technician` showing active machine counts, open breakdowns, 30-day downtime, pending repairs, repeated problems, and live activity timelines.
- **Machine Management**: Register and edit machines with equipment code, production line, category, manufacturer, criticality (`high`, `medium`, `low`), operational status (`running`, `down`, `maintenance`, `idle`), and machine-specific `enabledSensors`.
- **Breakdown Reporting & Tracking**: Submit breakdowns via multipart forms with severity (`critical`, `high`, `medium`, `low`), fault category, and attachment metadata (up to 4 files). Machine status automatically transitions (`down` → `maintenance` → `running`), and resolution calculates downtime minutes (`resolved_at - reported_at`).
- **Repeat-Fault Detection**: Automatically flags repeated breakdowns on a machine using workspace-configurable `repeatFaultThreshold` and `repeatFaultWindowDays` settings.
- **Maintenance Task Assignment & Notes**: Assign corrective or preventive tasks linked to machines and optional breakdowns, track status (`pending`, `in_progress`, `awaiting_parts`, `completed`), record parts used and actual minutes, and append timestamped repair notes.
- **Daily Inspections & CSV/XLSX Imports**:
  - Manual entry of machine-specific sensor readings (`temperatureC`, `vibrationMmS`, `pressureBar`, `rpm`, `operatingHours`) and a 9-item physical checklist (`oil_leakage`, `unusual_noise`, `overheating`, `physical_damage`, `loose_components`, `abnormal_vibration`, `cooling_system`, `lubrication`, `electrical`) requiring notes on `warning` or `critical` items.
  - Bulk `.csv` and `.xlsx` upload with server-side validation, duplicate detection (`(machine_id, inspection_date, shift)`), preview before commit, and atomic batch confirmation.
- **Shift Handovers**: Structured shift-end summaries with unresolved issue lists, flagged machines, safety/LOTO notes, and acknowledgment/resolution tracking.
- **Downtime Analytics**: Daily downtime trend area chart (`7d` / `14d` / `30d`), fault category donut chart, 30-day top problem machines Pareto chart, and repeated-problem watchlist.
- **Predictive Intelligence**: Machine health overview, chronological sensor trend charts, and printable AI-assisted maintenance reports persisted in PostgreSQL.
- **Team Invitations & Workspace Settings**: Invitation-only onboarding (`main_employee` only), account enable/disable controls, and configurable plant metadata, shift schedules, and repeat-fault thresholds.

---

## 3. Role-Based Access Control

All permissions are enforced server-side in [`backend/app/core/permissions.py`](backend/app/core/permissions.py) (`maintenance_technician` is normalized to `technician`).

| Capability | `main_employee` | `supervisor` | `technician` | `operator` |
| :--- | :---: | :---: | :---: | :---: |
| Manage team & invitations (`team:manage`) | Yes | No | No | No |
| Update plant settings (`settings:write`) | Yes | Yes | No | No |
| View machines (`machines:read`) | Yes | Yes | Yes | Yes |
| Create / edit machines (`machines:write`) | Yes | Yes | No | No |
| View breakdowns (`breakdowns:read`) | Yes | Yes | Yes | Yes |
| Report breakdowns (`breakdowns:create`) | Yes | Yes | No | Yes |
| Update / resolve breakdowns (`breakdowns:update`) | Yes | Yes | Yes | No |
| View maintenance tasks (`maintenance:read`) | Yes | Yes | Own assigned | No |
| Create maintenance tasks (`maintenance:create`) | Yes | Yes | No | No |
| Update tasks & add notes (`maintenance:update`) | Yes | Yes | Own assigned | No |
| View inspections (`inspections:read`) | Yes | Yes | Yes | Own submitted |
| Submit / import inspections (`inspections:create`) | Yes | Yes | Yes | Yes |
| View predictive overview & reports (`predictive:read`) | Yes | Yes | Yes | No |
| Generate predictive reports (`predictive:generate`) | Yes | Yes | No | No |
| View & submit shift handovers (`handovers:read`, `handovers:create`) | Yes | Yes | Yes | Yes |
| Acknowledge / resolve handovers (`handovers:review`) | Yes | Yes | Yes | No |
| View analytics summary (`analytics:read`) | Yes | Yes | No | No |

---

## 4. Predictive Intelligence

ShiftGuard separates **deterministic statistical evaluation** from **plain-language AI explanation** so numerical findings are always reproducible and never fabricated.

### Deterministic Statistical Analysis (Server 2 — `predictive_service/app/services/analyzer.py`)
- **Historical Baselines & Trends**: Evaluates chronological `temperatureC`, `vibrationMmS`, and `pressureBar` series using baseline mean/standard deviation, linear slope over recent points, and percentage/z-score deviation.
- **Engineering Thresholds**: Flags absolute warning/critical thresholds (e.g., temperature `>= 85 °C` warning / `>= 95 °C` critical; vibration `>= 4.5 mm/s` warning / `>= 7.1 mm/s` critical).
- **Physical Checklist Findings**: Aggregates `warning` and `critical` items from physical inspections.
- **Repeated Breakdown Patterns**: Evaluates 30-day breakdown counts (`>= 3` stops) and `isRepeatedFault` flags.
- **Classification Outcomes**:
  - `critical_finding`: Any critical checklist item or critical sensor threshold/deviation (overrides `< 3` inspection rule).
  - `insufficient_data`: Fewer than 3 recorded inspections (when no critical finding is present).
  - `maintenance_warning`: Repeated breakdowns (`>= 3` in 30 days) or `>= 2` warning findings.
  - `abnormal_trend`: Single warning-level sensor trend/threshold or checklist warning.
  - `normal`: Readings and checklist items within recorded baseline ranges.

### Gemini Explanation Layer (`predictive_service/app/services/explainer.py`)
- **What Gemini Does**: Receives only the deterministic findings and translates them into plain-language `aiExplanation`, framed `possibleCauses` (explicitly as possibilities, not confirmed diagnoses), and practical `recommendedActions`.
- **What Gemini Does NOT Do**: Gemini never computes risk classifications, never invents sensor readings, and never predicts exact failure dates or confidence percentages.
- **Deterministic Fallback**: If `GEMINI_API_KEY` is unset, times out, or returns an error, Server 2 returns deterministic fallback explanations, causes, and actions without failing the request.

---

## 5. System Architecture

The browser communicates **only** with **Server 1** (and Firebase Auth for login). **Server 1** enforces authentication and RBAC, reads/writes **Neon PostgreSQL**, and communicates privately with **Server 2** using `X-Prediction-Secret`.

```mermaid
flowchart LR
  Browser["React + Vite Frontend (Vercel)"]
  Firebase["Firebase Authentication"]
  Server1["FastAPI Server 1: Core API (Render)"]
  Neon[("Neon PostgreSQL")]
  Server2["FastAPI Server 2: Predictive Service (Render)"]
  Gemini["Google Gemini API"]

  Browser -->|"Email/Password Sign-In"| Firebase
  Browser -->|"HTTPS + Bearer Firebase ID Token"| Server1
  Server1 -->|"Verify ID Token (Firebase Admin)"| Firebase
  Server1 -->|"SQLAlchemy 2.x + psycopg3"| Neon
  Server1 -->|"Private HTTPS + X-Prediction-Secret"| Server2
  Server2 -->|"Explain Deterministic Findings"| Gemini
```

---

## 6. Technology Stack

| Layer | Technologies & Versions |
| :--- | :--- |
| **Frontend** | React `^18.3.1`, TypeScript `~5.7.2`, Vite `^6.2.0`, Tailwind CSS `^4.0.9`, React Router `^7.2.0`, Recharts `^2.15.1`, Radix UI, Lucide React `^0.475.0`, Framer Motion `^12.4.7`, GSAP `^3.15.1`, Firebase Web SDK `^13.4.0` |
| **Server 1 (`backend/`)** | Python `3.12` (Docker), FastAPI `>=0.115.8,<1.0.0`, Uvicorn `>=0.34.0,<1.0.0`, SQLAlchemy `>=2.0.38,<2.1.0`, `psycopg[binary]` `>=3.2.4,<4.0.0`, Alembic `>=1.14.1,<2.0.0`, Pydantic `[email]` `>=2.11.0,<3.0.0`, `firebase-admin` `>=6.6.0,<7.0.0`, `openpyxl` `>=3.1.5,<4.0.0`, `httpx` `>=0.28.1,<1.0.0`, `pytest` `>=8.3.4,<9.0.0` |
| **Server 2 (`predictive_service/`)** | Python `3.12` (Docker), FastAPI `>=0.115.8,<1.0.0`, Uvicorn `>=0.34.0,<1.0.0`, Pydantic `>=2.11.0,<3.0.0`, `pydantic-settings` `>=2.7.1,<3.0.0`, `httpx` `>=0.28.1,<1.0.0`, `pytest` `>=8.3.4,<9.0.0` |
| **Database & Auth** | Neon PostgreSQL (UUID PKs, UTC `DateTime`), Firebase Authentication (identity verification only) |

---

## 7. Project Structure

```text
ShiftGuard/
├── src/                                # React + TypeScript frontend
│   ├── components/
│   │   ├── layout/                     # AppShell, AppSidebar, AppHeader
│   │   ├── shared/                     # KpiCard, StatusBadge, ActivityTimeline, FileUploadCard, BackendStatusBanner
│   │   └── ui/                         # Radix + Tailwind primitives, SpotlightCard, AnimatedContent, CustomCursor
│   ├── context/                        # AuthContext.tsx, DataContext.tsx (two-wave loading)
│   ├── pages/                          # Overview, Machines, Breakdowns, Maintenance, DailyInspections,
│   │                                   # PredictiveIntelligence, ShiftHandover, Analytics, Team, Settings, auth/*
│   ├── services/                       # api.ts (typed REST client), firebaseAuth.ts
│   └── types/                          # Domain TypeScript interfaces
├── backend/                            # Server 1: Core FastAPI + Neon + Firebase Admin
│   ├── app/
│   │   ├── api/
│   │   │   ├── dependencies.py         # Bearer token extraction & RBAC guards
│   │   │   └── routes/                 # auth, machines, breakdowns, maintenance, inspections,
│   │   │                               # predictive, handovers, team, settings_analytics, admin_seed
│   │   ├── core/                       # config.py, permissions.py, security.py
│   │   ├── db/
│   │   │   ├── database.py             # SQLAlchemy engine & psycopg3 URL normalizer
│   │   │   ├── migrations/             # Alembic env.py & versioned migrations (0001, 0002)
│   │   │   └── models/                 # 15 SQLAlchemy 2.x ORM models
│   │   ├── schemas/                    # Pydantic request/response schemas
│   │   ├── services/                   # serializers, inspection_upload, prediction_client, demo_seed
│   │   └── main.py
│   ├── scripts/                        # bootstrap_main_employee.py
│   ├── tests/                          # conftest.py, test_api.py
│   ├── alembic.ini
│   ├── Dockerfile
│   └── requirements.txt
├── predictive_service/                 # Server 2: Predictive Intelligence + Gemini Explainer
│   ├── app/
│   │   ├── api/routes.py               # POST /predict/overview, POST /predict/report
│   │   ├── core/                       # config.py, security.py (X-Prediction-Secret)
│   │   ├── schemas/contracts.py
│   │   ├── services/                   # analyzer.py (deterministic), explainer.py (Gemini + fallback)
│   │   └── main.py                     # GET /health
│   ├── tests/                          # test_analyzer.py, test_api.py
│   ├── Dockerfile
│   └── requirements.txt
├── .env.example
├── package.json
├── vercel.json
└── TEST_CASES.md
```

---

## 8. Database & Migrations

Server 1 uses **SQLAlchemy 2.x** with `psycopg` 3 and **Alembic** migrations (`backend/app/db/migrations/`):
- `20261208_0001_initial_schema`: Creates the core operational tables and `uq_single_main_employee` partial unique index.
- `20261208_0002_predictive_reports`: Adds `predictive_reports` persistence table.

### Core Entities (15 Tables)
- **Identity & Access**: `employees`, `invitations`
- **Equipment & Faults**: `machines`, `breakdowns`
- **Maintenance**: `maintenance_tasks`, `maintenance_notes`
- **Inspections**: `daily_inspections`, `inspection_readings`, `inspection_checklist_items`, `inspection_upload_batches`
- **Handovers & Audit**: `shift_handovers`, `handover_items`, `application_settings`, `activity_logs`
- **Predictive AI**: `predictive_reports`

---

## 9. Security Mechanisms

- **Firebase ID Token Verification**: Every protected Server 1 endpoint requires `Authorization: Bearer <Firebase_ID_Token>` verified via `firebase_admin.auth.verify_id_token` (with a 45-second TTL cache on the outbound `check_revoked` lookup while still verifying JWT signature and expiry on every request).
- **PostgreSQL-Backed RBAC**: Employee roles and `active`/`disabled` status are read strictly from Neon PostgreSQL (`employees`), never trusted from client payloads.
- **Invitation-Only Onboarding**: Public registration is disabled. Initial `main_employee` setup requires `POST /api/auth/bootstrap` with a valid Firebase token, `BOOTSTRAP_SECRET` (`hmac.compare_digest`), and database-enforced singleton uniqueness (`uq_single_main_employee`). Subsequent users require an invitation created by `main_employee`.
- **Hashed Invitation Tokens**: Invitation codes (`SG-INV-...`) are stored as SHA-256 digests with 7-day expiration and single-use acceptance.
- **Rate Limiting**: Thread-safe sliding-window rate limiters protect bootstrap, invitation verification, and invitation acceptance routes.
- **Private Service-to-Service Auth**: Server 2 rejects any `/predict/*` request missing a valid `X-Prediction-Secret` header (`hmac.compare_digest`).
- **Environment-Based Secrets**: `.env` files and `backend/secrets/` are excluded via `.gitignore`; `ENABLE_DEMO_SEED` defaults to `false`.

---

## 10. Local Installation

### Prerequisites
- Node.js 18+ and npm
- Python 3.12+
- A Neon PostgreSQL database and Firebase project (Email/Password enabled)

### 1. Server 2 (`predictive_service/`)
```bash
cd predictive_service
python -m venv .venv
# Activate virtual environment, then:
pip install -r requirements.txt
cp .env.example .env
# Fill in PREDICTION_API_SECRET and GEMINI_API_KEY
uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

### 2. Server 1 (`backend/`)
```bash
cd backend
python -m venv .venv
# Activate virtual environment, then:
pip install -r requirements.txt
cp .env.example .env
# Fill in DATABASE_URL, FIREBASE_PROJECT_ID, FIREBASE_SERVICE_ACCOUNT_FILE (or JSON),
# BOOTSTRAP_SECRET, PREDICTION_API_URL=http://127.0.0.1:8001, and matching PREDICTION_API_SECRET

# Apply Alembic migrations to Neon PostgreSQL
alembic upgrade head

# Start Server 1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend (`ShiftGuard/`)
```bash
npm install
cp .env.example .env.local
# Fill in VITE_API_BASE_URL=http://127.0.0.1:8000 and VITE_FIREBASE_* variables
npm run dev
```

---

## 11. Environment Variables

### Frontend (`.env.example`)
| Variable | Description |
| :--- | :--- |
| `VITE_API_BASE_URL` | Base URL of Server 1 (e.g. `http://localhost:8000` or Render URL) |
| `VITE_FIREBASE_API_KEY` | Firebase Web SDK API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID |

### Server 1 (`backend/.env.example`)
| Variable | Description |
| :--- | :--- |
| `APP_ENV` | `development` or `production` (disables `/docs` in production) |
| `PORT` | HTTP port (default `8000`) |
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_SERVICE_ACCOUNT_FILE` | Path to Firebase Admin service-account JSON (relative to `backend/` or absolute, e.g. Render Secret File) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Alternative inline single-line Firebase Admin service-account JSON |
| `FRONTEND_ORIGINS` | Comma-separated allowed CORS origins |
| `BOOTSTRAP_SECRET` | One-time secret required by `POST /api/auth/bootstrap` |
| `ENABLE_DEMO_SEED` | Temporary feature flag for `POST /api/admin/seed-demo` (`false` by default) |
| `PREDICTION_API_URL` | Private URL of Server 2 |
| `PREDICTION_API_SECRET` | Shared secret sent to Server 2 via `X-Prediction-Secret` |

### Server 2 (`predictive_service/.env.example`)
| Variable | Description |
| :--- | :--- |
| `APP_ENV` | `development` or `production` |
| `PORT` | HTTP port (default `8001`) |
| `PREDICTION_API_SECRET` | Shared secret matching Server 1 |
| `GEMINI_API_KEY` | Google Gemini API key (used strictly for explanations on Server 2) |
| `GEMINI_MODEL` | Gemini model ID (default `gemini-2.5-flash`) |

---

## 12. Testing

All automated tests run against isolated in-memory/temporary configurations and do not mutate production Neon data.

```bash
# Server 1 tests (12 tests)
cd backend
python -m pytest -v

# Server 2 tests (11 tests)
cd predictive_service
python -m pytest -v

# Frontend TypeScript check & production build
npm run build
```

- **Main Backend (`backend/tests/test_api.py`)**: **12 passed** (health/DB connectivity, auth rejections, empty initial states, invitation expiry/reuse/disable, RBAC enforcement, end-to-end breakdown/maintenance/handover flow, manual & CSV upload validation, validation error format, security & frontend contract, `psycopg` 3 URL normalization, Server 2 integration & persistence, and `ApplicationSettings` UUID handling).
- **Predictive Service (`predictive_service/tests/`)**: **11 passed** (insufficient history, normal readings, abnormal temperature/vibration trends, critical checklist override, repeated breakdowns, anti-fabrication guards, `/health`, `X-Prediction-Secret` auth, overview schema, and Gemini-unavailable fallback).
- **Frontend**: `tsc -b && vite build` succeeds cleanly.

---

## 13. Deployment Architecture

- **Frontend (Vercel)**: Deployed at **https://shift-guard-six.vercel.app/** with `vercel.json` SPA rewrite rules and `VITE_*` build-time environment variables.
- **Server 1 (Render Web Service)**: Root directory `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/health`, Firebase credentials mounted via Render Secret File (`/etc/secrets/firebase-service-account.json`).
- **Server 2 (Render Web Service)**: Root directory `predictive_service`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/health`.
- **Database & Auth**: Managed Neon PostgreSQL + Firebase Authentication (with the Vercel domain added to Firebase Authorized Domains).

---

## 14. Known Limitations

- **Breakdown attachments store metadata only**: `POST /api/breakdowns` validates MIME types and size limits and stores file metadata (`id`, `name`, `size`, `type`) in `attachments_meta` (`url` is empty; binary files are not uploaded to external object storage).
- **Legacy `.xls` Excel format unsupported**: `openpyxl` parses `.xlsx` and `.csv` files; legacy binary `.xls` uploads return a `400 Bad Request` validation message.
- **Analytics date-range scope**: On the Downtime Reports page, the `7d` / `14d` / `30d` selector filters the Downtime Trend chart, whereas Problem Types aggregates all recorded breakdowns and the Top Problem Machines Pareto chart uses 30-day totals.
- **Unresolved breakdown downtime**: Active (`open`, `acknowledged`, `in_repair`) breakdowns record `0` downtime minutes until resolved (`resolved_at - reported_at`).

---

## 15. Future Improvements

- **Object Storage for Breakdown Attachments**: Persist uploaded breakdown photos and PDFs to S3/R2-compatible storage and populate signed `url` links.
- **Live Elapsed Downtime Calculation**: Compute elapsed minutes dynamically for unresolved breakdowns in dashboard KPIs and charts.
- **Unified Date-Range Filtering in Analytics**: Apply the selected `7d`/`14d`/`30d` window across Problem Types and machine Pareto rankings via a dedicated backend aggregation endpoint.
- **Code Splitting**: Split Recharts and heavy route bundles with `React.lazy` to reduce initial JS chunk size.
