from datetime import datetime, timedelta, timezone

from app.db.database import SessionLocal
from app.db.models import Invitation
from tests.conftest import auth_header


def _bootstrap_main_employee(client):
    res = client.post(
        "/api/auth/bootstrap",
        headers=auth_header("token-main"),
        json={
            "name": "Main Admin",
            "department": "Plant Management",
            "shift": "Shift A (06:00–14:00)",
            "bootstrapSecret": "test-bootstrap-secret-1234",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def _invite_and_accept(client, token_key: str, email: str, name: str, role: str):
    inv_res = client.post(
        "/api/team/invitations",
        headers=auth_header("token-main"),
        json={
            "name": name,
            "email": email,
            "role": role,
            "department": "Production",
            "shift": "Shift A (06:00–14:00)",
        },
    )
    assert inv_res.status_code == 201, inv_res.text
    inv_data = inv_res.json()
    raw_token = inv_data["token"]

    verify_res = client.get(f"/api/auth/invitations/verify?token={raw_token}")
    assert verify_res.status_code == 200, verify_res.text

    accept_res = client.post(
        "/api/auth/invitations/accept",
        headers=auth_header(token_key),
        json={"token": raw_token, "name": name},
    )
    assert accept_res.status_code == 200, accept_res.text
    return inv_data, accept_res.json()


def test_health_and_db_connectivity(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"


def test_auth_rejections(client):
    # Missing Authorization header
    assert client.get("/api/machines").status_code == 401
    # Invalid Bearer format
    assert (
        client.get("/api/machines", headers={"Authorization": "Basic abc"}).status_code
        == 401
    )
    # Invalid Firebase token
    assert (
        client.get("/api/machines", headers=auth_header("bad-token")).status_code == 401
    )
    # Valid Firebase token but no employee record
    assert (
        client.get(
            "/api/machines", headers=auth_header("token-unregistered")
        ).status_code
        == 403
    )


def test_empty_initial_dashboard_and_lists(client):
    _bootstrap_main_employee(client)
    h = auth_header("token-main")

    assert client.get("/api/machines", headers=h).json() == []
    assert client.get("/api/breakdowns", headers=h).json() == []
    assert client.get("/api/maintenance", headers=h).json() == []
    assert client.get("/api/inspections", headers=h).json() == []
    assert client.get("/api/handovers", headers=h).json() == []
    assert client.get("/api/predictive/overview", headers=h).json() == []
    assert client.get("/api/predictive/reports", headers=h).json() == []

    summary = client.get("/api/analytics/summary", headers=h).json()
    assert summary["totalMachines"] == 0
    assert summary["totalBreakdowns30d"] == 0


def test_invitation_expiry_and_reuse_and_disable(client):
    _bootstrap_main_employee(client)

    # Create and accept supervisor invitation
    inv_data, sup_profile = _invite_and_accept(
        client, "token-sup", "sup@shiftguard-plant.com", "Shift Supervisor", "supervisor"
    )
    assert sup_profile["role"] == "supervisor"

    # Reusing accepted token must fail
    reuse_res = client.post(
        "/api/auth/invitations/accept",
        headers=auth_header("token-op"),
        json={"token": inv_data["token"], "name": "Line Operator"},
    )
    assert reuse_res.status_code in (400, 409)

    # Create invitation for operator, then expire it in DB
    op_inv = client.post(
        "/api/team/invitations",
        headers=auth_header("token-main"),
        json={
            "name": "Line Operator",
            "email": "op@shiftguard-plant.com",
            "role": "operator",
        },
    ).json()
    with SessionLocal() as db:
        row = db.query(Invitation).filter(Invitation.email == "op@shiftguard-plant.com").first()
        row.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
        db.commit()

    assert (
        client.get(f"/api/auth/invitations/verify?token={op_inv['token']}").status_code
        in (400, 410)
    )

    # Disable supervisor and verify access is blocked
    patch_res = client.patch(
        f"/api/team/members/{sup_profile['uid']}",
        headers=auth_header("token-main"),
        json={"status": "disabled"},
    )
    assert patch_res.status_code == 200
    assert (
        client.get("/api/machines", headers=auth_header("token-sup")).status_code
        == 403
    )


def test_rbac_permissions(client):
    _bootstrap_main_employee(client)
    _invite_and_accept(
        client, "token-op", "op@shiftguard-plant.com", "Line Operator", "operator"
    )
    _invite_and_accept(
        client, "token-tech", "tech@shiftguard-plant.com", "Maintenance Tech", "technician"
    )

    # Operator cannot create machine or invite team or view analytics
    assert (
        client.post(
            "/api/machines",
            headers=auth_header("token-op"),
            json={"code": "CNC-01", "name": "CNC Mill", "line": "Line 1"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/team/invitations",
            headers=auth_header("token-op"),
            json={"name": "X", "email": "x@shiftguard-plant.com", "role": "operator"},
        ).status_code
        == 403
    )
    assert (
        client.get("/api/analytics/summary", headers=auth_header("token-op")).status_code
        == 403
    )

    # Technician cannot create maintenance tasks or update settings
    assert (
        client.put(
            "/api/settings",
            headers=auth_header("token-tech"),
            json={"factoryName": "Hacked"},
        ).status_code
        == 403
    )


def test_end_to_end_machine_breakdown_maintenance_handover_flow(client):
    _bootstrap_main_employee(client)
    _invite_and_accept(
        client, "token-sup", "sup@shiftguard-plant.com", "Shift Supervisor", "supervisor"
    )
    _invite_and_accept(
        client, "token-op", "op@shiftguard-plant.com", "Line Operator", "operator"
    )
    _invite_and_accept(
        client, "token-tech", "tech@shiftguard-plant.com", "Maintenance Tech", "technician"
    )

    # 1. Supervisor creates machine
    m_res = client.post(
        "/api/machines",
        headers=auth_header("token-sup"),
        json={
            "code": "PRESS-101",
            "name": "Hydraulic Press 101",
            "line": "Stamping Line A",
            "category": "Hydraulic Press",
            "criticality": "high",
            "enabledSensors": ["temperatureC", "pressureBar", "vibrationMmS"],
        },
    )
    assert m_res.status_code == 201, m_res.text
    machine = m_res.json()

    # Duplicate machine code -> 409
    dup_res = client.post(
        "/api/machines",
        headers=auth_header("token-sup"),
        json={"code": "PRESS-101", "name": "Duplicate", "line": "Line A"},
    )
    assert dup_res.status_code == 409

    # 2. Operator reports breakdown (multipart form)
    bd_res = client.post(
        "/api/breakdowns",
        headers=auth_header("token-op"),
        data={
            "machineId": machine["id"],
            "title": "Oil pressure drop",
            "description": "Main manifold pressure dropped below 90 bar.",
            "faultCategory": "Hydraulic",
            "severity": "high",
            "downtimeMinutes": "45",
        },
        files={"attachments": ("photo.jpg", b"fake-jpeg-bytes", "image/jpeg")},
    )
    assert bd_res.status_code == 201, bd_res.text
    bd = bd_res.json()
    assert bd["ticketNumber"].startswith("BD-")
    assert len(bd["attachments"]) == 1

    # 3. Supervisor creates maintenance task for technician
    mt_res = client.post(
        "/api/maintenance",
        headers=auth_header("token-sup"),
        json={
            "machineId": machine["id"],
            "breakdownId": bd["id"],
            "title": "Replace manifold seal",
            "description": "Inspect O-ring and pressure relief valve.",
            "priority": "high",
            "assignedToUid": "fb-tech-1",
            "dueDate": "2026-12-10",
            "estimatedMinutes": 90,
        },
    )
    assert mt_res.status_code == 201, mt_res.text
    task = mt_res.json()

    # 4. Technician adds note and completes task
    note_res = client.post(
        f"/api/maintenance/{task['id']}/notes",
        headers=auth_header("token-tech"),
        json={"text": "Replaced damaged Viton O-ring."},
    )
    assert note_res.status_code == 200
    assert len(note_res.json()["notes"]) == 1

    complete_res = client.patch(
        f"/api/maintenance/{task['id']}",
        headers=auth_header("token-tech"),
        json={
            "status": "completed",
            "partsUsed": "Viton O-Ring #42",
            "actualMinutes": 75,
        },
    )
    assert complete_res.status_code == 200
    assert complete_res.json()["status"] == "completed"

    # 5. Technician resolves breakdown
    res_bd = client.patch(
        f"/api/breakdowns/{bd['id']}",
        headers=auth_header("token-tech"),
        json={"status": "resolved", "assignedTechnicianUid": "fb-tech-1"},
    )
    assert res_bd.status_code == 200
    assert res_bd.json()["status"] == "resolved"

    # 6. Handover submit & acknowledge
    ho_res = client.post(
        "/api/handovers",
        headers=auth_header("token-op"),
        json={
            "shiftName": "Shift A",
            "nextShiftName": "Shift B",
            "summary": "Press 101 seal replaced and pressure verified.",
            "unresolvedIssues": ["Monitor manifold pressure at startup"],
            "flaggedMachineIds": [machine["id"]],
        },
    )
    assert ho_res.status_code == 201, ho_res.text
    ho = ho_res.json()

    ack_res = client.patch(
        f"/api/handovers/{ho['id']}",
        headers=auth_header("token-sup"),
        json={"status": "acknowledged"},
    )
    assert ack_res.status_code == 200
    assert ack_res.json()["status"] == "acknowledged"

    # 7. Predictive report generation returns 503 cleanly when Server 2 is not configured
    pred_res = client.post(
        "/api/predictive/reports/generate",
        headers=auth_header("token-sup"),
        json={"machineId": machine["id"]},
    )
    assert pred_res.status_code == 503


def test_inspections_manual_and_csv_upload_validation(client):
    _bootstrap_main_employee(client)
    _invite_and_accept(
        client, "token-op", "op@shiftguard-plant.com", "Line Operator", "operator"
    )

    m_res = client.post(
        "/api/machines",
        headers=auth_header("token-main"),
        json={"code": "LATHE-01", "name": "CNC Lathe 01", "line": "Machining"},
    )
    machine = m_res.json()

    # Manual inspection
    ins_res = client.post(
        "/api/inspections",
        headers=auth_header("token-op"),
        json={
            "machineId": machine["id"],
            "inspectionDate": "2026-12-08",
            "shift": "Shift A",
            "readings": {
                "temperatureC": 52.5,
                "vibrationMmS": 1.8,
                "pressureBar": 6.2,
                "rpm": 1450,
                "operatingHours": 1240,
            },
            "checklist": [
                {"key": "coolant", "label": "Coolant level", "status": "normal"}
            ],
            "observations": "Running smoothly.",
        },
    )
    assert ins_res.status_code == 201, ins_res.text

    # Duplicate manual inspection for same machine + date + shift -> 409
    dup_ins = client.post(
        "/api/inspections",
        headers=auth_header("token-op"),
        json={
            "machineId": machine["id"],
            "inspectionDate": "2026-12-08",
            "shift": "Shift A",
            "readings": {"temperatureC": 53.0},
            "checklist": [],
        },
    )
    assert dup_ins.status_code == 409

    # CSV upload preview with 1 valid row, 1 duplicate row, and 1 unknown machine row
    csv_content = (
        "machineCode,inspectionDate,shift,temperatureC,vibrationMmS,pressureBar,rpm,operatingHours,observations\n"
        "LATHE-01,2026-12-08,Shift B,54.1,1.9,6.1,1480,1248,Shift B check\n"
        "LATHE-01,2026-12-08,Shift A,54.0,1.9,6.1,1480,1248,Duplicate check\n"
        "UNKNOWN-99,2026-12-08,Shift B,40.0,1.0,5.0,1000,100,Missing machine\n"
    ).encode("utf-8")

    prev_res = client.post(
        "/api/inspections/upload",
        headers=auth_header("token-op"),
        files={"file": ("inspections.csv", csv_content, "text/csv")},
    )
    assert prev_res.status_code == 200, prev_res.text
    preview = prev_res.json()
    assert preview["totalRows"] == 3
    assert preview["validRows"] == 1
    assert preview["errorRows"] == 2

    # Confirming while error rows are still included must be rejected
    bad_conf = client.post(
        "/api/inspections/confirm",
        headers=auth_header("token-op"),
        json={"uploadId": preview["uploadId"], "rows": preview["rows"]},
    )
    assert bad_conf.status_code in (400, 409)

    # Confirm valid rows only
    valid_only = [r for r in preview["rows"] if not r["errors"]]
    conf_res = client.post(
        "/api/inspections/confirm",
        headers=auth_header("token-op"),
        json={"uploadId": preview["uploadId"], "rows": valid_only},
    )
    assert conf_res.status_code == 200, conf_res.text
    assert conf_res.json()["insertedCount"] == 1


def test_validation_error_format(client):
    _bootstrap_main_employee(client)
    res = client.post(
        "/api/machines",
        headers=auth_header("token-main"),
        json={"code": "", "name": "A", "line": ""},
    )
    assert res.status_code == 422
    body = res.json()
    assert body["detail"] == "Validation failed"
    assert isinstance(body["errors"], list) and len(body["errors"]) > 0


def test_audit_security_and_frontend_contract(client):
    _bootstrap_main_employee(client)

    # 1. Second bootstrap attempt must fail with 409
    second_boot = client.post(
        "/api/auth/bootstrap",
        headers=auth_header("token-sup"),
        json={
            "name": "Second Admin",
            "bootstrapSecret": "test-bootstrap-secret-1234",
        },
    )
    assert second_boot.status_code == 409

    # 2. Cannot invite main_employee via either /api/auth/invitations or /api/team/invitations
    for path in ("/api/auth/invitations", "/api/team/invitations"):
        res = client.post(
            path,
            headers=auth_header("token-main"),
            json={
                "name": "Extra Admin",
                "email": "extra@shiftguard-plant.com",
                "role": "main_employee",
            },
        )
        assert res.status_code == 400

    # 3. Corrupt CSV & Excel uploads must return 400 (never 500)
    bad_csv = client.post(
        "/api/inspections/upload",
        headers=auth_header("token-main"),
        files={"file": ("bad.csv", b"\xff\xfe\x00\x80", "text/csv")},
    )
    assert bad_csv.status_code == 400

    bad_xlsx = client.post(
        "/api/inspections/upload",
        headers=auth_header("token-main"),
        files={
            "file": (
                "bad.xlsx",
                b"not-a-real-zip-xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert bad_xlsx.status_code == 400

    # 4. Predictive overview & trends match frontend array/object contracts
    m = client.post(
        "/api/machines",
        headers=auth_header("token-main"),
        json={"code": "MILL-09", "name": "Mill 09", "line": "Line B"},
    ).json()

    overview = client.get("/api/predictive/overview", headers=auth_header("token-main")).json()
    assert isinstance(overview, list) and len(overview) == 1
    assert overview[0]["machineId"] == m["id"]
    assert overview[0]["riskClassification"] == "insufficient_data"
    assert "dataPointsCount" in overview[0]

    trends = client.get(
        f"/api/predictive/machines/{m['id']}/trends",
        headers=auth_header("token-main"),
    ).json()
    assert isinstance(trends, list)


def test_normalize_database_url_uses_psycopg3():
    from sqlalchemy import create_engine
    from app.db.database import normalize_database_url

    assert (
        normalize_database_url("postgres://u:p@host/db?sslmode=require")
        == "postgresql+psycopg://u:p@host/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://u:p@host/db?sslmode=require")
        == "postgresql+psycopg://u:p@host/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql+psycopg2://u:p@host/db")
        == "postgresql+psycopg://u:p@host/db"
    )
    assert normalize_database_url("sqlite:///tmp.db") == "sqlite:///tmp.db"

    eng = create_engine(normalize_database_url("postgresql://u:p@localhost/db"))
    assert eng.dialect.driver == "psycopg"
    eng.dispose()


def test_predictive_server2_integration_and_persistence(client, monkeypatch):
    import importlib.util
    import sys
    from pathlib import Path
    from fastapi.testclient import TestClient as FastAPITestClient

    _bootstrap_main_employee(client)
    m = client.post(
        "/api/machines",
        headers=auth_header("token-main"),
        json={"code": "PUMP-77", "name": "Coolant Pump 77", "line": "Line C"},
    ).json()

    # Submit 3 chronological inspections with rising temperature + checklist warning
    for idx, temp in enumerate([54.0, 55.5, 68.5], start=1):
        res = client.post(
            "/api/inspections",
            headers=auth_header("token-main"),
            json={
                "machineId": m["id"],
                "inspectionDate": f"2026-12-0{idx}",
                "shift": "Shift A",
                "readings": {"temperatureC": temp, "vibrationMmS": 1.7, "pressureBar": 6.1},
                "checklist": (
                    [{"key": "overheating", "label": "Overheating", "status": "warning", "notes": "Warm casing"}]
                    if idx == 3
                    else []
                ),
            },
        )
        assert res.status_code == 201, res.text

    # Load Server 2 FastAPI app in-process to test real Server 1 <-> Server 2 contract
    s2_dir = str(Path(__file__).resolve().parents[2] / "predictive_service")
    monkeypatch.setenv("PREDICTION_API_URL", "http://server2.local")
    monkeypatch.setenv("PREDICTION_API_SECRET", "shared-secret-123")
    monkeypatch.setenv("GEMINI_API_KEY", "")

    from app.core.config import get_settings as s1_get_settings
    s1_get_settings.cache_clear()

    # Temporarily import Server 2 app without colliding with Server 1's `app` package
    saved_app_modules = {k: v for k, v in sys.modules.items() if k == "app" or k.startswith("app.")}
    for k in list(saved_app_modules):
        del sys.modules[k]
    sys.path.insert(0, s2_dir)
    try:
        s2_main = importlib.import_module("app.main")
        s2_cfg = importlib.import_module("app.core.config")
        s2_cfg.get_settings.cache_clear()
        s2_client = FastAPITestClient(s2_main.app)
    finally:
        sys.path.remove(s2_dir)
        for k in list(sys.modules):
            if k == "app" or k.startswith("app."):
                del sys.modules[k]
        sys.modules.update(saved_app_modules)

    async def fake_call_server2(method: str, path: str, json_payload=None):
        s = s1_get_settings()
        r = s2_client.request(
            method,
            path,
            headers={"X-Prediction-Secret": s.PREDICTION_API_SECRET},
            json=json_payload,
        )
        assert r.status_code == 200, r.text
        return r.json()

    import app.api.routes.predictive as pred_route
    monkeypatch.setattr(pred_route, "request_overview_analysis", lambda p: fake_call_server2("POST", "/predict/overview", {"machines": p}))
    monkeypatch.setattr(pred_route, "request_machine_prediction_report", lambda p: fake_call_server2("POST", "/predict/report", p))

    ov_res = client.get("/api/predictive/overview", headers=auth_header("token-main"))
    assert ov_res.status_code == 200
    ov = ov_res.json()
    assert len(ov) == 1
    assert ov[0]["riskClassification"] == "maintenance_warning"
    assert ov[0]["checklistWarningsCount"] == 1
    assert ov[0]["dataPointsCount"] == 3

    gen_res = client.post(
        "/api/predictive/reports/generate",
        headers=auth_header("token-main"),
        json={"machineId": m["id"]},
    )
    assert gen_res.status_code == 200, gen_res.text
    report = gen_res.json()
    assert report["riskClassification"] == "maintenance_warning"
    assert len(report["checklistFindings"]) == 1
    assert report["latestInspection"]["inspectorName"] == "Main Admin"

    # Saved report must now be returned by GET /api/predictive/reports
    list_res = client.get("/api/predictive/reports", headers=auth_header("token-main"))
    assert list_res.status_code == 200
    saved_reports = list_res.json()
    assert len(saved_reports) == 1
    assert saved_reports[0]["id"] == report["id"]

    s1_get_settings.cache_clear()


def test_application_settings_uuid_get_and_put(client):
    import uuid
    from app.db.models import ApplicationSettings

    _bootstrap_main_employee(client)
    h = auth_header("token-main")

    # 1. GET /api/settings when no record exists -> auto-creates with UUID id
    res_create = client.get("/api/settings", headers=h)
    assert res_create.status_code == 200, res_create.text
    assert res_create.json()["factoryCode"] == "ShiftGuard"

    with SessionLocal() as db:
        row = db.query(ApplicationSettings).first()
        assert row is not None
        assert isinstance(row.id, uuid.UUID)
        assert row.workspace_key == "default"

    # 2. PUT /api/settings updates the existing UUID record
    put_res = client.put(
        "/api/settings",
        headers=h,
        json={
            "factoryName": "Pune Plant 1",
            "factoryCode": "PUNE-01",
            "location": "Chakan MIDC",
            "timezone": "Asia/Kolkata",
            "repeatFaultThreshold": 4,
            "repeatFaultWindowDays": 30,
            "shiftASchedule": "06:00 – 14:00",
            "shiftBSchedule": "14:00 – 22:00",
            "shiftCSchedule": "22:00 – 06:00",
            "autoFlagCriticalDowntimeMins": 45,
        },
    )
    assert put_res.status_code == 200, put_res.text
    assert put_res.json()["factoryName"] == "Pune Plant 1"

    # 3. GET /api/settings with existing record returns updated values
    res_get = client.get("/api/settings", headers=h)
    assert res_get.status_code == 200
    assert res_get.json()["factoryCode"] == "PUNE-01"
    assert res_get.json()["repeatFaultThreshold"] == 4

