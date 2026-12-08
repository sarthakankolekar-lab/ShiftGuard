# ShiftGuard — Manual End-to-End Test Cases

> **IMPORTANT**: All example values in this document are **TEST DATA** for manual verification through the ShiftGuard UI. Do **not** seed these records into production databases.

---

## A. Authentication and Invitations

### TC-A01: Invitation-Only Login (Valid Account)
- **Feature**: User Login
- **Test Objective**: Verify an invited user can sign in with email and password.
- **Preconditions**: Server 1 (`VITE_API_BASE_URL`) is running; an active account exists in the backend.
- **Steps**:
  1. Open `/login`.
  2. Enter valid work email and password.
  3. Click **Sign in**.
- **Example Input Values (TEST DATA)**:
  - Email: `supervisor.test@plant-example.com`
  - Password: `StrongPassword!2026`
- **Expected Result**: User is authenticated, redirected to `/`, and sees their role-specific dashboard.
- `[ ] Pass` `[ ] Fail`

### TC-A02: Invalid Login Credentials (Negative)
- **Feature**: User Login
- **Test Objective**: Verify login rejects wrong passwords or unregistered emails without falling back to any demo mode.
- **Preconditions**: Open `/login`.
- **Steps**:
  1. Enter an unregistered email or wrong password.
  2. Click **Sign in**.
- **Example Input Values (TEST DATA)**:
  - Email: `unknown.user@plant-example.com`
  - Password: `WrongPassword123`
- **Expected Result**: Error banner displays server rejection message; user stays on `/login`.
- `[ ] Pass` `[ ] Fail`

### TC-A03: Accept Invitation Flow
- **Feature**: Invitation Registration
- **Test Objective**: Verify an invited user can activate their account with a locked role.
- **Preconditions**: Main Employee created an invitation and shared the invite code.
- **Steps**:
  1. Navigate to `/accept-invite`.
  2. Enter the invitation code.
  3. Confirm the displayed email, department, shift, and locked role badge.
  4. Enter Full Name and matching 8+ character password, then click **Activate Account**.
- **Example Input Values (TEST DATA)**:
  - Code: `<INVITE_TOKEN_FROM_TC_B01>`
  - Full Name: `Arjun Mehta`
  - Password: `FactoryUser#2026`
- **Expected Result**: Account is created with the invitation's assigned role and user is signed in to `/`.
- `[ ] Pass` `[ ] Fail`

### TC-A04: Expired or Revoked Invitation (Negative)
- **Feature**: Invitation Registration
- **Test Objective**: Verify revoked/expired tokens cannot be used.
- **Preconditions**: An invitation has been revoked on `/team`.
- **Steps**:
  1. Open `/accept-invite` and enter the revoked token.
- **Expected Result**: Error banner indicates the invitation is invalid/revoked; **Activate Account** remains disabled.
- `[ ] Pass` `[ ] Fail`

---

## B. Main Employee Permissions

### TC-B01: Main Employee Creates Invitation
- **Feature**: Team & Invitations
- **Test Objective**: Verify only Main Employee can access `/team` and create invitations.
- **Preconditions**: Signed in as `main_employee`.
- **Steps**:
  1. Open **Team** from the left sidebar (`/team`).
  2. Click **Invite Team Member**.
  3. Fill in details and click **Create Invitation**.
- **Example Input Values (TEST DATA)**:
  - Full Name: `Rohan Kulkarni`
  - Work Email: `rohan.op@plant-example.com`
  - Role: `Operator`
  - Shift: `Shift A`
  - Department: `Press Line`
- **Expected Result**: New invitation appears in the Invitations table with a generated code and **Copy Link** action.
- `[ ] Pass` `[ ] Fail`

### TC-B02: Supervisor / Operator / Technician Blocked from Team Management (Negative)
- **Feature**: Role-Based Access Control
- **Test Objective**: Verify non-Main Employee roles cannot access `/team`.
- **Preconditions**: Signed in as `supervisor`, `operator`, or `technician`.
- **Steps**:
  1. Check the left sidebar for **Team**.
  2. Manually navigate to `/team` in the browser URL bar.
- **Expected Result**: **Team** link is hidden in sidebar; direct navigation to `/team` redirects to `/`.
- `[ ] Pass` `[ ] Fail`

---

## C. Machine Registration and Editing

### TC-C01: Register First Machine (Empty State → Populated)
- **Feature**: Machine Registry
- **Test Objective**: Verify empty state and registering machines `M001` and `M002`.
- **Preconditions**: Signed in as `main_employee` or `supervisor` with empty machines table.
- **Steps**:
  1. Open **Machines** (`/machines`) and verify `"No machines added yet."` and **Add your first machine** button.
  2. Click **Add your first machine**, enter `M001` details, and submit.
  3. Repeat for `M002`.
- **Example Input Values (TEST DATA)**:
  - Machine 1: Code `M001`, Name `Hydraulic Press`, Line `Line 1 — Metal Forming`, Category `Hydraulic Press`, Manufacturer `Schuler`, Criticality `High Impact`
  - Machine 2: Code `M002`, Name `CNC Milling Machine`, Line `Line 2 — Precision Machining`, Category `CNC Mill`, Manufacturer `Haas`, Criticality `High Impact`
- **Expected Result**: Both `M001` and `M002` appear in the Machines table with `Working` status.
- `[ ] Pass` `[ ] Fail`

### TC-C02: Edit Machine Details
- **Feature**: Machine Editing
- **Test Objective**: Verify machine metadata can be updated.
- **Preconditions**: `M001` exists.
- **Steps**:
  1. Click row `M001` to open the side Sheet.
  2. Click **Edit Machine**, update Manufacturer to `Schuler Group`, and click **Save Changes**.
- **Expected Result**: Machine details update in both the Sheet and the table after persistence.
- `[ ] Pass` `[ ] Fail`

### TC-C03: Duplicate Machine Code or Missing Required Fields (Negative)
- **Feature**: Machine Validation
- **Test Objective**: Verify duplicate machine codes and empty required fields are rejected.
- **Steps**:
  1. Click **Add Machine**, leave Name blank and submit → browser/form blocks submission.
  2. Enter existing code `M001` and submit.
- **Expected Result**: Error message is shown; duplicate machine is not created.
- `[ ] Pass` `[ ] Fail`

---

## D. Breakdown Reporting

### TC-D01: Report a Machine Breakdown
- **Feature**: Breakdown Reporting
- **Test Objective**: Verify operator/supervisor can report a breakdown with an attachment.
- **Preconditions**: `M001` exists; signed in as `operator` or `supervisor`.
- **Steps**:
  1. Open **Breakdowns** (`/breakdowns`).
  2. Verify empty state `"No breakdowns recorded yet."` if no records exist.
  3. Click **Report Breakdown**, select `M001`, fill in details, attach an image/PDF (`< 10 MB`), and submit.
- **Example Input Values (TEST DATA)**:
  - Machine: `M001 — Hydraulic Press`
  - Problem Type: `Hydraulic`
  - Urgency: `Line Stopped (Urgent)`
  - Summary: `Main cylinder pressure drop during downstroke`
  - Symptoms: `Pressure gauge drops below 120 bar; audible relief valve chatter.`
- **Expected Result**: Breakdown ticket appears in table with `Open` status; `M001` status updates to `Stopped`.
- `[ ] Pass` `[ ] Fail`

### TC-D02: Update Breakdown Status & Resolve
- **Feature**: Breakdown Lifecycle
- **Test Objective**: Verify technician/supervisor can progress and resolve a breakdown.
- **Steps**:
  1. Click the breakdown row to open the Sheet.
  2. Assign a Technician and change status to `Fixing`, then `Fixed`.
- **Expected Result**: Breakdown status updates to `Fixed` and downtime is logged.
- `[ ] Pass` `[ ] Fail`

---

## E. Maintenance Task Assignment and Updates

### TC-E01: Assign Repair Task & Add Technician Notes
- **Feature**: Repair Tasks
- **Test Objective**: Verify supervisor assigns a task and technician logs parts and notes.
- **Steps**:
  1. As `supervisor`, open **Repair Tasks** (`/maintenance`) and click **Add Repair Task**.
  2. Fill in details and assign to a Technician.
  3. As `technician`, open the task Sheet, change status to `Working On It`, enter parts used, add a repair note, then mark `Done`.
- **Example Input Values (TEST DATA)**:
  - Machine: `M001 — Hydraulic Press`
  - Title: `Inspect proportional valve & replace manifold O-rings`
  - Priority: `High`
  - Est. Mins: `90`
  - Parts Used: `Rexroth Seal Kit #RK-12`
  - Repair Note: `Replaced worn O-ring on port B; pressure held steady at 180 bar.`
- **Expected Result**: Task status updates to `Done`, parts and timestamped note are persisted.
- `[ ] Pass` `[ ] Fail`

---

## F. Daily Machine Inspections

### TC-F01: Submit Daily Inspection with Configurable Sensors & Checklist
- **Feature**: Daily Inspections
- **Test Objective**: Verify single-machine inspection with readings and physical checklist.
- **Preconditions**: `M001` and `M002` exist.
- **Steps**:
  1. Open **Daily Inspections** (`/inspections`).
  2. Select `M002 — CNC Milling Machine`. Verify sensors adapt (or toggle sensors).
  3. Enter readings and mark `Oil leakage` as `Warning` with a description.
  4. Click **Submit Inspection**.
- **Example Input Values (TEST DATA)**:
  - Date: Today
  - Shift: `Shift A (06:00–14:00)`
  - Temperature: `68.5` °C, Vibration: `3.4` mm/s, RPM: `3200`, Operating Hours: `4120`
  - Checklist: `Oil leakage` = `Warning` (`"Minor oil weeping near spindle housing"`), all others `Normal`
- **Expected Result**: Inspection is saved and appears under the **History** tab.
- `[ ] Pass` `[ ] Fail`

### TC-F02: Missing Warning/Critical Description (Negative)
- **Feature**: Checklist Validation
- **Test Objective**: Verify form blocks submission when a Warning/Critical item has no description.
- **Steps**:
  1. Set `Overheating` to `Critical`, leave its description blank, and click **Submit Inspection**.
- **Expected Result**: Validation error asks for a description on `Overheating`; form is not submitted.
- `[ ] Pass` `[ ] Fail`

---

## G. Excel/CSV Upload and Validation

### TC-G01: Download CSV Template & Upload Valid File
- **Feature**: Bulk Inspection Upload
- **Test Objective**: Verify CSV template download, upload preview, and confirmation.
- **Steps**:
  1. On `/inspections` → **Excel / CSV Upload** tab, click **Download CSV Template**.
  2. Add 2 valid rows for `M001` and `M002` in Excel/CSV.
  3. Drop the file, click **Upload & Validate**, review preview, and click **Confirm Submission**.
- **Expected Result**: Extracted rows are previewed and saved to Inspection History.
- `[ ] Pass` `[ ] Fail`

### TC-G02: Invalid File Format or Invalid Machine ID in CSV (Negative)
- **Feature**: File Upload Validation
- **Test Objective**: Verify invalid machine codes (e.g. `M999`) or bad file types are flagged.
- **Steps**:
  1. Upload a CSV containing `machineCode: M999` or a `.txt` file.
- **Expected Result**: Server 1 flags `M999` with a row validation error in the preview table (allowing inline correction) or rejects unsupported file types.
- `[ ] Pass` `[ ] Fail`

---

## H. Predictive Intelligence

### TC-H01: Insufficient Historical Data State
- **Feature**: Predictive Intelligence
- **Test Objective**: Verify honest insufficient-data messaging when few inspections exist.
- **Steps**:
  1. Open **Predictive AI** (`/predictive`) before multiple days of inspections exist.
- **Expected Result**: Displays `"Insufficient historical inspection data."` with no fabricated failure dates or percentages.
- `[ ] Pass` `[ ] Fail`

### TC-H02: View Trends & Download AI PDF Report
- **Feature**: AI-Generated Reports
- **Test Objective**: Verify trend charts, risk classification, and PDF report download once data exists.
- **Steps**:
  1. Select `M001` in **Machine Health & Risk Ranking**.
  2. Inspect Temperature, Vibration, and Pressure trend charts.
  3. Click **Generate AI Report**, inspect all report sections, and click **Download PDF Report**.
- **Expected Result**: Report displays readings, checklist findings, causes, actions, AI explanation, and data limitations; print-to-PDF dialog opens cleanly.
- `[ ] Pass` `[ ] Fail`

### TC-H03: Gemini API Unavailable / Prediction Timeout (Negative)
- **Feature**: Predictive Error Handling
- **Test Objective**: Verify UI handles Server 2 / Gemini failures gracefully.
- **Steps**:
  1. Trigger **Generate AI Report** while Server 2 or Gemini is unavailable.
- **Expected Result**: Clear error banner appears; no fake AI insight is displayed.
- `[ ] Pass` `[ ] Fail`

---

## I. Analytics and Charts

### TC-I01: Empty Analytics State → Populated Charts
- **Feature**: Downtime Reports
- **Test Objective**: Verify empty state before breakdowns and live charts after breakdowns are resolved.
- **Steps**:
  1. Open **Reports** (`/analytics`) with zero breakdowns → verify `"No analytics available yet."`.
  2. After logging and resolving breakdowns on `M001` and `M002`, reopen `/analytics` and switch between `Last 7 Days`, `Last 14 Days`, and `Last 30 Days`.
- **Expected Result**: Area chart, Problem Types donut chart (with non-overlapping outer tooltip), and Pareto chart reflect real logged downtime.
- `[ ] Pass` `[ ] Fail`

---

## J. Shift Handovers

### TC-J01: Submit & Acknowledge Next Shift Update
- **Feature**: Shift Handover
- **Test Objective**: Verify operator/supervisor submits a handover and supervisor acknowledges/closes it.
- **Steps**:
  1. Open **Next Shift Update** (`/handover`), verify `"No shift handovers recorded yet."` when empty.
  2. Click **Add Shift Update**, select `M001`, add an open problem and LOTO note, and submit.
  3. As `supervisor`, click **Acknowledge** then **Mark Resolved**.
- **Example Input Values (TEST DATA)**:
  - Summary: `M001 hydraulic press stopped at 13:15; manifold seal kit ordered.`
  - Problems Still Open: `M001 remains locked out — do not run until Vikram signs off`
  - Safety / LOTO: `LOTO tag #L-102 active on M001 main isolator`
- **Expected Result**: Handover appears with `Needs Review`, transitions to `Seen` and `Closed`.
- `[ ] Pass` `[ ] Fail`

---

## K. Team Management

### TC-K01: Disable Account & Revoke Invitation with Confirmation
- **Feature**: Team Management
- **Test Objective**: Verify destructive actions require confirmation.
- **Preconditions**: Signed in as `main_employee`.
- **Steps**:
  1. On `/team`, click **Revoke** on a pending invite → confirm in dialog.
  2. Click **Disable** on an active user → confirm in dialog.
- **Expected Result**: Confirmation dialog prevents accidental clicks; status updates only after confirmation.
- `[ ] Pass` `[ ] Fail`

---

## L. Error Handling and Security

### TC-L01: Backend Unavailable (`VITE_API_BASE_URL` missing or server down)
- **Feature**: Connection Resilience
- **Test Objective**: Verify honest error state when Server 1 is offline or unconfigured.
- **Steps**:
  1. Start frontend without `VITE_API_BASE_URL` or with Server 1 stopped.
  2. Attempt to load dashboard or submit a form.
- **Expected Result**: Displays `"Backend API Not Connected"` or connection error banner with **Retry** button; never simulates success.
- `[ ] Pass` `[ ] Fail`

### TC-L02: Unauthorized Direct Route Access (Negative)
- **Feature**: Route Protection
- **Test Objective**: Verify unauthenticated or lower-privilege users cannot access restricted routes.
- **Steps**:
  1. Log out and navigate directly to `/machines` or `/predictive`.
  2. Sign in as `operator` and navigate directly to `/analytics`, `/maintenance`, or `/settings`.
- **Expected Result**: Unauthenticated users redirect to `/login`; unauthorized roles redirect to `/`.
- `[ ] Pass` `[ ] Fail`
