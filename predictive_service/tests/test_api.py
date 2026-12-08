import os
import pytest
from fastapi.testclient import TestClient

os.environ["PREDICTION_API_SECRET"] = "test-prediction-secret-xyz"
os.environ["GEMINI_API_KEY"] = ""
os.environ["APP_ENV"] = "test"

from app.core.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def reset_settings(monkeypatch):
    monkeypatch.setenv("PREDICTION_API_SECRET", "test-prediction-secret-xyz")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def _secret_header(secret: str = "test-prediction-secret-xyz"):
    return {"X-Prediction-Secret": secret}


def test_health_endpoint_no_secrets(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert "secret" not in str(body).lower()
    assert "gemini" not in str(body).lower()


def test_authentication_success_and_failure(client):
    # Missing header -> 401
    assert client.post("/predict/overview", json={"machines": []}).status_code == 401
    # Invalid secret -> 401
    assert (
        client.post(
            "/predict/overview",
            headers=_secret_header("wrong-secret"),
            json={"machines": []},
        ).status_code
        == 401
    )
    # Valid secret -> 200
    res = client.post(
        "/predict/overview",
        headers=_secret_header(),
        json={"machines": []},
    )
    assert res.status_code == 200
    assert res.json() == []


def test_overview_schema_and_classifications(client):
    payload = {
        "machines": [
            {
                "machineId": "m-1",
                "machineCode": "PRESS-01",
                "machineName": "Press 01",
                "line": "Line A",
                "category": "Hydraulic Press",
                "inspections": [
                    {"inspectionDate": "2026-12-01", "temperatureC": 55.0}
                ],
                "breakdowns": [],
            },
            {
                "machineId": "m-2",
                "machineCode": "CNC-02",
                "machineName": "CNC 02",
                "line": "Line B",
                "category": "CNC",
                "inspections": [
                    {"inspectionDate": "2026-12-01", "temperatureC": 55.0, "vibrationMmS": 1.6},
                    {"inspectionDate": "2026-12-02", "temperatureC": 56.0, "vibrationMmS": 1.7},
                    {"inspectionDate": "2026-12-03", "temperatureC": 55.5, "vibrationMmS": 1.6},
                ],
                "breakdowns": [],
            },
        ]
    }
    res = client.post("/predict/overview", headers=_secret_header(), json=payload)
    assert res.status_code == 200, res.text
    items = res.json()
    assert len(items) == 2
    assert items[0]["riskClassification"] == "insufficient_data"
    assert items[1]["riskClassification"] == "normal"
    for item in items:
        assert {
            "machineId",
            "machineCode",
            "machineName",
            "line",
            "category",
            "riskClassification",
            "latestInspectionDate",
            "checklistWarningsCount",
            "repeatedAbnormalitiesCount",
            "breakdowns30d",
            "dataPointsCount",
            "summaryNote",
        }.issubset(item.keys())


def test_report_gemini_unavailable_fallback_and_schema(client, monkeypatch):
    # Simulate Gemini API key configured, but network fails -> must fall back cleanly
    monkeypatch.setenv("GEMINI_API_KEY", "dummy-key-for-mock-test")
    get_settings.cache_clear()

    async def failing_post(*args, **kwargs):
        raise RuntimeError("Network unreachable")

    import httpx
    monkeypatch.setattr(httpx.AsyncClient, "post", failing_post)

    payload = {
        "machine": {
            "id": "m-1",
            "code": "PRESS-01",
            "name": "Hydraulic Press 01",
            "line": "Line A",
            "category": "Hydraulic Press",
        },
        "inspections": [
            {
                "inspectionDate": "2026-12-01",
                "shift": "Shift A",
                "inspectorName": "Ravi",
                "readings": {"temperatureC": 55.0, "vibrationMmS": 1.6, "pressureBar": 6.2},
                "checklist": [],
            },
            {
                "inspectionDate": "2026-12-02",
                "shift": "Shift A",
                "inspectorName": "Ravi",
                "readings": {"temperatureC": 56.0, "vibrationMmS": 1.7, "pressureBar": 6.1},
                "checklist": [],
            },
            {
                "inspectionDate": "2026-12-03",
                "shift": "Shift A",
                "inspectorName": "Ravi",
                "readings": {"temperatureC": 68.0, "vibrationMmS": 1.8, "pressureBar": 6.2},
                "checklist": [
                    {
                        "key": "overheating",
                        "label": "Overheating",
                        "status": "warning",
                        "notes": "Housing warm to touch.",
                    }
                ],
            },
        ],
        "breakdowns": [],
        "maintenanceTasks": [],
    }
    res = client.post("/predict/report", headers=_secret_header(), json=payload)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["riskClassification"] == "maintenance_warning"
    assert len(body["abnormalReadings"]) >= 1
    assert len(body["checklistFindings"]) == 1
    assert body["aiExplanation"]
    assert body["dataSufficiencyNote"]
    assert body["predictionLimitations"]
    assert {
        "id",
        "generatedAt",
        "machineId",
        "machineCode",
        "machineName",
        "line",
        "category",
        "riskClassification",
        "latestInspection",
        "abnormalReadings",
        "checklistFindings",
        "historicalComparison",
        "possibleCauses",
        "recommendedActions",
        "aiExplanation",
        "dataSufficiencyNote",
        "predictionLimitations",
    }.issubset(body.keys())
