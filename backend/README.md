# ShiftGuard Core Backend (Server 1)

FastAPI + Neon PostgreSQL + SQLAlchemy 2.x + Alembic + Firebase Admin SDK.

## Architecture
- **Identity & Login**: Firebase Authentication verifies user credentials on the frontend and issues a Firebase ID token (`Authorization: Bearer <Firebase_ID_Token>`).
- **Server 1 (this service)**: Verifies Firebase ID tokens with Firebase Admin SDK, enforces role-based access control (`main_employee`, `supervisor`, `operator`, `technician`), validates all inputs via Pydantic, and persists operational data in Neon PostgreSQL.
- **Server 2 (Predictive Intelligence — future service)**: Server 1 forwards historical machine/inspection/breakdown data via `app/services/prediction_client.py` when `PREDICTION_API_URL` is configured.

## Environment Variables
Copy `.env.example` to `.env` and configure:
- `DATABASE_URL` — Neon PostgreSQL connection string (`postgresql+psycopg://...`)
- `FIREBASE_PROJECT_ID` — Firebase project ID
- `FIREBASE_SERVICE_ACCOUNT_JSON` — Optional JSON string for Firebase Admin credentials (or use `GOOGLE_APPLICATION_CREDENTIALS`)
- `FRONTEND_ORIGINS` — Comma-separated allowed CORS origins
- `BOOTSTRAP_SECRET` — Secret required to bootstrap the initial `main_employee` account
- `PREDICTION_API_URL` / `PREDICTION_API_SECRET` — Optional Server 2 connection settings
- `APP_ENV` — `development` or `production`
- `PORT` — HTTP port (default `8000`)

## Local Setup & Migrations
```bash
python -m venv .venv
# Activate venv, then:
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

## Running Tests
Tests use an isolated temporary SQLite database and mock Firebase ID token verification so Neon production is never touched:
```bash
pytest -v
```

## Docker / Render Deployment
Build and run with the included `Dockerfile`:
```bash
docker build -t shiftguard-server-1 .
docker run -p 8000:8000 --env-file .env shiftguard-server-1
```
