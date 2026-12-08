# ShiftGuard — Factory Downtime Intelligence & Predictive Maintenance

ShiftGuard is a factory downtime intelligence and predictive maintenance platform built for small and medium manufacturing plants. It connects breakdown reporting, maintenance task tracking, daily machine inspections, predictive trend analysis, and shift-to-shift handovers in a single-plant workspace.

---

## Problem Statement

Small and medium manufacturing factories frequently track machine breakdowns and daily inspections on paper logs, spreadsheets, or informal chat groups. This leads to:

- Lost context between shift changes (open problems and active LOTO tags).
- Delayed maintenance dispatch and incomplete repair histories.
- Repeated mechanical or thermal faults going unnoticed until unplanned stops occur.
- No structured way to turn daily inspection readings into early maintenance warnings.

ShiftGuard provides a role-based operational system connected to backend inspection and predictive intelligence services.

---

## Key Features

- **Role-Based Dashboards**: Tailored views and permissions for Main Employee, Supervisor, Operator, and Maintenance Technician.
- **Machines**: Register and edit factory machines, track status (`Working`, `Stopped`, `Being Repaired`, `Not in Use`), production impact, and breakdown history.
- **Breakdowns**: Report machine breakdowns with severity, problem type, and file attachments, plus automatic repeated-problem detection.
- **Repair Tasks**: Assign corrective/preventive tasks, update status (`Pending`, `Working On It`, `Waiting for Parts`, `Done`), log parts used, and add repair notes.
- **Daily Inspections**: Record daily machine readings (`Temperature °C`, `Vibration mm/s`, `Pressure bar`, `RPM`, `Operating hours`) configurable per machine type, complete a 9-item physical inspection checklist, or upload Excel (`.xlsx`, `.xls`) / CSV (`.csv`) files for server-side validation and preview.
- **Predictive Intelligence & AI Reports**: View machine health classifications (`Normal Condition`, `Abnormal Trend`, `Maintenance Warning`, `Critical Finding`, `Insufficient Historical Data`), sensor trends, and printable PDF AI-generated maintenance reports.
- **Next Shift Update**: Log shift-end summaries, problems still open, flagged machines, and safety/LOTO notes with acknowledgment tracking.
- **Downtime Reports**: Daily downtime trend area chart, problem type donut chart, machine Pareto chart, and repeated-problem watchlist.
- **Invitation-Only Team Access**: No public self-registration. Only the Main Employee can invite team members and assign roles.

---

## User Roles

| Role | Capabilities |
| :--- | :--- |
| **Main Employee** | Full plant access plus exclusive permission to invite employees, assign roles, revoke invitations, and enable/disable team accounts. |
| **Supervisor** | Factory-wide dashboard, register/edit machines, manage breakdowns, assign repair tasks, review shift updates, view downtime reports and predictive intelligence, update workspace settings. |
| **Operator** | View machines, report breakdowns with attachments, submit daily inspections, submit shift updates. |
| **Maintenance Technician** | View assigned repair tasks, update repair status & parts used, add repair notes, submit daily inspections, view predictive intelligence, review open shift updates. |

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite 6
- **Styling & UI**: Tailwind CSS v4, Radix UI primitives, Lucide React, Framer Motion, GSAP
- **Data Visualization**: Recharts (Area, Line, Donut, and Pareto Composed charts)
- **Routing**: React Router v7
- **Authentication**: Firebase Authentication (Email/Password identity verification only; ID token sent via `Authorization: Bearer <Firebase_ID_Token>`)
- **Database**: Neon PostgreSQL (managed by Server 1)
- **Backend Architecture**: Two Python FastAPI services hosted on Render:
  - **Server 1 (Inspection Analysis & Core API)**: Verifies Firebase ID tokens via Firebase Admin SDK, enforces role permissions from Neon PostgreSQL, handles CRUD, inspection submissions, Excel/CSV parsing, and communicates privately with Server 2.
  - **Server 2 (Predictive Intelligence API)**: Analyses historical machine readings, detects abnormal trends, calculates risk classifications, and generates AI explanations via Gemini API.

---

## Project Structure

```text
ShiftGuard/
├── public/
│   └── _redirects                  # Netlify SPA fallback
├── src/
│   ├── components/
│   │   ├── layout/                 # AppShell, AppSidebar, AppHeader
│   │   ├── shared/                 # KpiCard, StatusBadge, BackendStatusBanner, ActivityTimeline, FileUploadCard
│   │   └── ui/                     # Accessible Radix + Tailwind primitives, SpotlightCard, AnimatedContent, CustomCursor
│   ├── context/
│   │   ├── AuthContext.tsx         # Bearer-token / cookie session auth against Server 1
│   │   └── DataContext.tsx         # REST API state & mutations against Server 1
│   ├── lib/
│   │   └── utils.ts                # Classname & duration/time formatting helpers
│   ├── pages/
│   │   ├── auth/                   # LoginPage, AcceptInvitePage, ForgotPasswordPage
│   │   ├── OverviewPage.tsx
│   │   ├── MachinesPage.tsx
│   │   ├── BreakdownsPage.tsx
│   │   ├── MaintenancePage.tsx
│   │   ├── DailyInspectionsPage.tsx
│   │   ├── PredictiveIntelligencePage.tsx
│   │   ├── ShiftHandoverPage.tsx
│   │   ├── AnalyticsPage.tsx
│   │   ├── TeamPage.tsx
│   │   └── SettingsPage.tsx
│   ├── services/
│   │   └── api.ts                  # Typed FastAPI client (VITE_API_BASE_URL)
│   ├── types/
│   │   └── index.ts                # Domain TypeScript interfaces
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
├── .gitignore
├── package.json
├── TEST_CASES.md
├── tsconfig.json
├── vercel.json                     # Vercel SPA fallback
└── vite.config.ts
```

---

## Local Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Set VITE_API_BASE_URL to your Server 1 URL

# 3. Start the development server
npm run dev

# 4. Typecheck and create a production build
npm run build
```

---

## Environment Configuration

```env
VITE_API_BASE_URL=https://your-server-1-service.onrender.com

# Firebase Web App Configuration (Authentication Only)
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
```

- The frontend communicates **only** with Server 1 (`VITE_API_BASE_URL`).
- **Never** place `GEMINI_API_KEY` or Server 2 private credentials in frontend environment variables. Those must remain strictly on the backend Render services.

---

## Security & Data Integrity Notes

- **Real Data Only**: ShiftGuard contains no hardcoded factory records, no `localStorage` mock database, and no demo login bypasses. When `VITE_API_BASE_URL` is not configured or unreachable, the UI displays an honest pending-integration / connection-error state.
- **Role Enforcement**: Frontend route guards restrict UI views, and Server 1 must enforce role-based authorization on all API endpoints (especially restricting `/api/team/*` to `main_employee`).

---

## Manual Testing

See [`TEST_CASES.md`](TEST_CASES.md) for practical end-to-end manual test cases covering authentication, role permissions, machines, breakdowns, maintenance, daily inspections, Excel/CSV upload, predictive intelligence, analytics, shift handovers, and error handling.
