# ShiftGuard Predictive Intelligence Service (Server 2)

Independent FastAPI service that performs deterministic statistical analysis on machine inspection/breakdown history and uses the Gemini API exclusively for plain-language explanations.

## Architecture
- **Service-to-Service Auth**: Protected by `X-Prediction-Secret` header verified using `hmac.compare_digest`. Never expose this service directly to end users.
- **Deterministic Analyzer** (`app/services/analyzer.py`): Computes baselines, trend slopes, threshold/deviation checks, repeated breakdown counts, checklist findings, and explainable `riskClassification` (`normal`, `abnormal_trend`, `maintenance_warning`, `critical_finding`, `insufficient_data`).
- **Gemini Explainer** (`app/services/explainer.py`): Translates deterministic findings into plain-language explanations, possible causes, and recommended maintenance actions. Falls back gracefully to deterministic explanations if Gemini is unconfigured or unavailable.

## Environment Variables
Copy `.env.example` to `.env` and configure:
- `PREDICTION_API_SECRET`: Shared secret matching Server 1's `PREDICTION_API_SECRET`
- `GEMINI_API_KEY`: Google Gemini API key
- `GEMINI_MODEL`: Default `gemini-2.5-flash`
- `APP_ENV`: `development` or `production`
- `PORT`: HTTP port (default `8001`)

## Local Startup
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8001
```

## Running Tests
```bash
pytest -v
```

## Render Deployment
Deploy as a Docker Web Service using `Dockerfile`. Configure `PREDICTION_API_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `APP_ENV=production` in Render's environment settings.
