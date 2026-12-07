# ShiftGuard — Factory Downtime Intelligence

ShiftGuard is a factory downtime and maintenance intelligence platform designed for small and medium manufacturing plants. It connects machine breakdown reporting, maintenance task tracking, repeated-fault detection, downtime analytics, and shift-to-shift handovers in a single-plant workspace.

---

## Problem Statement

Small and medium manufacturing factories frequently track machine breakdowns on paper logs, spreadsheets, or informal chat groups. This leads to:

- Lost context between shift changes (unresolved faults and active LOTO tags).
- Delayed maintenance dispatch and missing repair histories.
- Repeated mechanical/electrical faults going unnoticed until catastrophic downtime occurs.
- No clear visibility into which machines or fault categories drive the majority of unplanned downtime.

ShiftGuard provides a structured, role-based operational system so operators, technicians, and supervisors work from a shared source of truth.

---

## Key Features

- **Role-Based Dashboards**: Tailored views and permissions for Supervisors, Operators, and Maintenance Technicians.
- **Machine Registry & History**: Track equipment status (`Running`, `Down`, `In Maintenance`, `Idle`), criticality, 30-day uptime, and per-machine breakdown history.
- **Breakdown Reporting & Repeated Fault Detection**: Log floor breakdowns with severity, fault category, and file attachments (`<= 10 MB` images/PDFs). Automatically flags repeated faults exceeding configurable thresholds.
- **Maintenance Work Orders**: Assign corrective or preventive tasks, track status (`Pending`, `In Progress`, `Awaiting Parts`, `Completed`), log parts consumed, and record timestamped repair notes.
- **Shift-to-Shift Handover**: Structured shift summaries, unresolved issue checklists, flagged machines, and safety/LOTO callouts with supervisor/technician acknowledgment.
- **Downtime Analytics**: 7/14/30-day unplanned downtime trend area chart, fault category distribution donut chart, machine downtime Pareto chart, and repeated-fault watchlist.
- **Invitation-Only Access Control**: No public self-registration. Supervisors issue role-locked invitations that users accept to activate their accounts.

---

## User Roles

| Role | Capabilities |
| :--- | :--- |
| **Supervisor** | Factory-wide overview, register/manage machines, manage breakdowns, assign maintenance tasks, review handovers, view analytics, invite/disable team members, configure workspace settings. |
| **Operator** | View floor machines, report breakdowns with attachments, track reported breakdown status, submit shift handover notes. |
| **Maintenance Technician** | View assigned maintenance tasks, update repair status & parts used, add repair notes, inspect machine breakdown history, review/resolve handover issues. |

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite 6
- **Styling & UI**: Tailwind CSS v4, Radix UI primitives, Lucide React, Framer Motion
- **Data Visualization**: Recharts (Area, Donut, and Pareto Composed charts)
- **Routing**: React Router v7
- **Planned Backend**: Firebase Authentication, Cloud Firestore, Firebase Storage, Firestore/Storage Security Rules, and Firebase Cloud Functions (`cloud-functions/index.ts`)

---

## Project Structure

```text
ShiftGuard/
├── cloud-functions/
│   └── index.ts              # Reference Cloud Functions for invite verification & role-locked signup
├── public/
│   └── _redirects            # Netlify SPA fallback
├── src/
│   ├── components/
│   │   ├── layout/           # AppShell, AppSidebar, AppHeader
│   │   ├── shared/           # KpiCard, StatusBadge, ActivityTimeline, FileUploadCard
│   │   └── ui/               # Accessible Radix + Tailwind UI primitives
│   ├── context/
│   │   ├── AuthContext.tsx   # Firebase Auth + guarded Local Demo session
│   │   └── DataContext.tsx   # Firestore real-time sync + Local Demo persistence
│   ├── data/
│   │   └── demoData.ts       # Temporary demo dataset (used only in Local Demo Mode)
│   ├── lib/
│   │   └── utils.ts          # Classname & duration/time formatting helpers
│   ├── pages/
│   │   ├── auth/             # LoginPage, AcceptInvitePage, ForgotPasswordPage
│   │   ├── OverviewPage.tsx
│   │   ├── MachinesPage.tsx
│   │   ├── BreakdownsPage.tsx
│   │   ├── MaintenancePage.tsx
│   │   ├── ShiftHandoverPage.tsx
│   │   ├── AnalyticsPage.tsx
│   │   ├── TeamPage.tsx
│   │   └── SettingsPage.tsx
│   ├── services/
│   │   └── firebase.ts       # Firebase Web SDK initialization from VITE_FIREBASE_* env vars
│   ├── types/
│   │   └── index.ts          # Domain TypeScript interfaces
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
├── .gitignore
├── firestore.rules
├── storage.rules
├── package.json
├── tsconfig.json
├── vercel.json               # Vercel SPA fallback
└── vite.config.ts
```

---

## Local Installation

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev

# 3. Typecheck and create a production build
npm run build
```

---

## Environment Configuration

Copy `.env.example` to `.env.local` and populate your Firebase Web App credentials:

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_ENABLE_DEMO_MODE=false
```

> **Note**: Firebase Web SDK `VITE_FIREBASE_*` keys are public client identifiers, not secret admin credentials. Never place Firebase Admin SDK service-account JSON files or private keys in this repository.

---

## Firebase Setup Instructions

1. Create a Firebase project and enable **Authentication** (Email/Password provider), **Cloud Firestore**, and **Firebase Storage**.
2. Deploy the included security rules:
   ```bash
   firebase deploy --only firestore:rules,storage
   ```
3. Deploy the Cloud Functions in `cloud-functions/index.ts` (`verifyInvitation` and `acceptInvitation`) so invitation token lookup and user account creation execute server-side with locked roles.
4. Create the initial Supervisor user in Firebase Auth and add their corresponding `users/{uid}` document (`role: "supervisor"`, `status: "active"`) in Firestore.
5. Add your Firebase Web App config to `.env.local` and restart the dev server.

---

## Demo Mode Explanation

When `VITE_FIREBASE_*` environment variables are not configured during local development (`npm run dev`), ShiftGuard runs in **Local Demo Mode**:

- A `Local Demo Mode` badge is displayed in the header and login screen.
- Temporary sample factory data (`src/data/demoData.ts`) is stored in browser `localStorage` so workflows can be tested interactively without a backend.
- Quick role-preview buttons on the login screen allow switching between Supervisor, Operator, and Maintenance Technician.
- **Important**: Local Demo Mode is a single-browser simulation, not a multi-user database. In production builds (`npm run build`), demo mode is disabled unless `VITE_ENABLE_DEMO_MODE=true` is explicitly set.

---

## Security Notes

- **Server-Side Role Enforcement**: `firestore.rules` verifies active user status and role on every read/write, prevents users from modifying their own `role` or `status`, and blocks client-side user document creation (`allow create: if false`).
- **Invitation Integrity**: Invitation creation/revocation is restricted to Supervisors. Account creation and token consumption are designed to run inside a Firestore transaction in `cloud-functions/index.ts` so tokens cannot be reused, forged, or accepted after expiration/revocation.
- **Storage Controls**: `storage.rules` enforces authentication, a `10 MB` file size limit, and `image/*` or `application/pdf` content types.

---

## Known Limitations

- Live multi-user authentication, email invitation delivery, and cloud persistence require connecting a Firebase project and deploying `firestore.rules`, `storage.rules`, and the Cloud Functions in `cloud-functions/index.ts`.
- Without Firebase credentials, data persists only in the local browser via `localStorage`.
- Automated email sending for invitations is not bundled; Supervisors share the generated invitation code or `/accept-invite?token=...` link directly, or can hook an email provider into the Cloud Function.
