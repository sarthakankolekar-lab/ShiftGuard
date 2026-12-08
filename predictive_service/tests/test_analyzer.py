from app.schemas.contracts import (
    BreakdownRecordIn,
    ChecklistItemIn,
    InspectionRecordIn,
)
from app.services.analyzer import analyze_machine_history


def test_insufficient_inspection_history():
    inspections = [
        InspectionRecordIn(
            inspectionDate="2026-12-01",
            shift="Shift A",
            temperatureC=55.0,
            vibrationMmS=1.5,
        ),
        InspectionRecordIn(
            inspectionDate="2026-12-02",
            shift="Shift A",
            temperatureC=56.0,
            vibrationMmS=1.6,
        ),
    ]
    res = analyze_machine_history("Press 101", inspections, [])
    assert res.risk_classification == "insufficient_data"
    assert res.data_points_count == 2
    assert "3" in res.data_sufficiency_note


def test_normal_readings():
    inspections = [
        InspectionRecordIn(
            inspectionDate=f"2026-12-0{d}",
            shift="Shift A",
            temperatureC=58.0 + (d % 2) * 0.5,
            vibrationMmS=1.8 + (d % 2) * 0.1,
            pressureBar=6.2,
        )
        for d in range(1, 6)
    ]
    res = analyze_machine_history("CNC Mill 01", inspections, [])
    assert res.risk_classification == "normal"
    assert res.abnormal_readings == []
    assert res.checklist_findings == []


def test_abnormal_temperature_trend():
    temps = [55.0, 56.0, 55.5, 62.0, 71.5]
    inspections = [
        InspectionRecordIn(
            inspectionDate=f"2026-12-0{i+1}",
            shift="Shift A",
            temperatureC=t,
            vibrationMmS=1.7,
        )
        for i, t in enumerate(temps)
    ]
    res = analyze_machine_history("Hydraulic Press", inspections, [])
    assert res.risk_classification == "abnormal_trend"
    assert any(a.metric == "Temperature" for a in res.abnormal_readings)


def test_abnormal_vibration_trend():
    vibs = [1.4, 1.5, 1.45, 2.9, 4.9]
    inspections = [
        InspectionRecordIn(
            inspectionDate=f"2026-12-0{i+1}",
            shift="Shift A",
            temperatureC=56.0,
            vibrationMmS=v,
        )
        for i, v in enumerate(vibs)
    ]
    res = analyze_machine_history("Spindle Unit", inspections, [])
    assert res.risk_classification in ("abnormal_trend", "maintenance_warning")
    assert any(a.metric == "Vibration" for a in res.abnormal_readings)


def test_critical_checklist_finding_overrides_insufficient_history():
    inspections = [
        InspectionRecordIn(
            inspectionDate="2026-12-01",
            shift="Shift A",
            temperatureC=55.0,
            checklist=[
                ChecklistItemIn(
                    key="oil_leakage",
                    label="Oil leakage",
                    status="critical",
                    notes="Active hydraulic oil leak near main seal.",
                )
            ],
        )
    ]
    res = analyze_machine_history("Press 202", inspections, [])
    assert res.risk_classification == "critical_finding"
    assert len(res.checklist_findings) == 1
    assert res.checklist_findings[0].status == "critical"


def test_repeated_breakdowns_trigger_maintenance_warning():
    inspections = [
        InspectionRecordIn(
            inspectionDate=f"2026-12-0{d}",
            shift="Shift A",
            temperatureC=58.0,
            vibrationMmS=1.7,
        )
        for d in range(1, 5)
    ]
    breakdowns = [
        BreakdownRecordIn(
            ticketNumber=f"BD-2026-000{i}",
            faultCategory="Hydraulic",
            severity="high",
            downtimeMinutes=45,
        )
        for i in range(1, 4)
    ]
    res = analyze_machine_history("Press 303", inspections, breakdowns)
    assert res.risk_classification == "maintenance_warning"
    assert res.breakdowns_30d == 3
    assert res.repeated_abnormalities_count >= 1


def test_no_fabricated_dates_or_confidence_percentages():
    inspections = [
        InspectionRecordIn(
            inspectionDate=f"2026-12-0{d}",
            shift="Shift A",
            temperatureC=58.0,
        )
        for d in range(1, 4)
    ]
    res = analyze_machine_history("Lathe 01", inspections, [])
    assert "does not predict exact failure dates or failure probabilities" in res.prediction_limitations
    assert "%" not in res.deterministic_explanation
