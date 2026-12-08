from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import statistics
from typing import Dict, List, Optional, Tuple

from app.schemas.contracts import (
    AbnormalReadingOut,
    BreakdownRecordIn,
    ChecklistFindingOut,
    InspectionRecordIn,
    LatestInspectionMetaOut,
    MachineHealthSummaryOut,
    OverviewMachineIn,
    ReportRequest,
    RiskClassification,
)


@dataclass
class AnalysisResult:
    risk_classification: RiskClassification
    latest_inspection: Optional[LatestInspectionMetaOut]
    abnormal_readings: List[AbnormalReadingOut]
    checklist_findings: List[ChecklistFindingOut]
    checklist_warnings_count: int
    repeated_abnormalities_count: int
    breakdowns_30d: int
    data_points_count: int
    historical_comparison: str
    data_sufficiency_note: str
    prediction_limitations: str
    summary_note: str
    deterministic_causes: List[str]
    deterministic_actions: List[str]
    deterministic_explanation: str


def _parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def _count_breakdowns_30d(breakdowns: List[BreakdownRecordIn]) -> Tuple[int, int]:
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    count_30d = 0
    repeated = 0
    for b in breakdowns:
        if b.isRepeatedFault:
            repeated += 1
        dt = _parse_iso_dt(b.reportedAt)
        if dt is None or dt >= cutoff:
            count_30d += 1
    if count_30d >= 3 and repeated == 0:
        repeated = 1
    return count_30d, repeated


def _linear_slope(values: List[float]) -> float:
    n = len(values)
    if n < 2:
        return 0.0
    x_mean = (n - 1) / 2.0
    y_mean = statistics.fmean(values)
    num = sum((i - x_mean) * (v - y_mean) for i, v in enumerate(values))
    den = sum((i - x_mean) ** 2 for i in range(n))
    return num / den if den > 0 else 0.0


def _analyze_metric(
    metric_name: str,
    unit: str,
    series: List[float],
    warn_abs: Optional[float],
    crit_abs: Optional[float],
    warn_pct: float,
    crit_pct: float,
    min_delta: float,
    bidirectional: bool = False,
) -> Optional[AbnormalReadingOut]:
    if not series:
        return None

    latest = series[-1]

    # 1. Absolute engineering threshold check (if defined)
    if crit_abs is not None and latest >= crit_abs:
        return AbnormalReadingOut(
            metric=metric_name,
            value=f"{latest:.2f} {unit}".strip(),
            baselineOrThreshold=f"Critical threshold >= {crit_abs:.1f} {unit}".strip(),
            status="critical",
        )
    if warn_abs is not None and latest >= warn_abs:
        # Check if statistical baseline makes it even worse
        return AbnormalReadingOut(
            metric=metric_name,
            value=f"{latest:.2f} {unit}".strip(),
            baselineOrThreshold=f"Warning threshold >= {warn_abs:.1f} {unit}".strip(),
            status="warning",
        )

    # 2. Historical baseline & trend check (requires >= 3 points)
    if len(series) < 3:
        return None

    baseline_pts = series[:-1]
    mean_val = statistics.fmean(baseline_pts)
    raw_stdev = statistics.stdev(baseline_pts) if len(baseline_pts) >= 2 else 0.0
    effective_stdev = max(raw_stdev, min_delta / 2.0)
    delta = latest - mean_val
    abs_delta = abs(delta) if bidirectional else delta
    pct_delta = (abs_delta / abs(mean_val) * 100.0) if mean_val != 0 else 0.0
    z_score = abs_delta / effective_stdev

    recent_window = series[-min(4, len(series)) :]
    slope = _linear_slope(recent_window)
    rising_trend = slope > 0 and (recent_window[-1] - recent_window[0]) >= min_delta

    if abs_delta >= min_delta and pct_delta >= crit_pct and z_score >= 3.0:
        return AbnormalReadingOut(
            metric=metric_name,
            value=f"{latest:.2f} {unit}".strip(),
            baselineOrThreshold=f"Baseline avg {mean_val:.2f} {unit} (deviation {pct_delta:.1f}%)",
            status="critical",
        )

    if (abs_delta >= min_delta and (pct_delta >= warn_pct or z_score >= 2.0)) or (
        not bidirectional and rising_trend
    ):
        return AbnormalReadingOut(
            metric=metric_name,
            value=f"{latest:.2f} {unit}".strip(),
            baselineOrThreshold=f"Baseline avg {mean_val:.2f} {unit}",
            status="warning",
        )

    return None


def analyze_machine_history(
    machine_name: str,
    inspections: List[InspectionRecordIn],
    breakdowns: List[BreakdownRecordIn],
) -> AnalysisResult:
    ordered = sorted(inspections, key=lambda x: x.inspectionDate)
    data_points_count = len(ordered)

    temps: List[float] = []
    vibs: List[float] = []
    press: List[float] = []

    for ins in ordered:
        r = ins.resolved_readings()
        if r.temperatureC is not None:
            temps.append(float(r.temperatureC))
        if r.vibrationMmS is not None:
            vibs.append(float(r.vibrationMmS))
        if r.pressureBar is not None:
            press.append(float(r.pressureBar))

    abnormal_readings: List[AbnormalReadingOut] = []
    temp_finding = _analyze_metric(
        "Temperature", "°C", temps, warn_abs=85.0, crit_abs=95.0,
        warn_pct=15.0, crit_pct=30.0, min_delta=5.0, bidirectional=False,
    )
    if temp_finding:
        abnormal_readings.append(temp_finding)

    vib_finding = _analyze_metric(
        "Vibration", "mm/s", vibs, warn_abs=4.5, crit_abs=7.1,
        warn_pct=30.0, crit_pct=60.0, min_delta=0.8, bidirectional=False,
    )
    if vib_finding:
        abnormal_readings.append(vib_finding)

    press_finding = _analyze_metric(
        "Pressure", "bar", press, warn_abs=None, crit_abs=None,
        warn_pct=20.0, crit_pct=35.0, min_delta=0.8, bidirectional=True,
    )
    if press_finding:
        abnormal_readings.append(press_finding)

    # Checklist analysis
    latest_meta: Optional[LatestInspectionMetaOut] = None
    latest_checklist_findings: List[ChecklistFindingOut] = []
    checklist_warnings_count = 0
    has_critical_checklist = False

    for ins in ordered:
        for item in ins.checklist:
            if item.status in ("warning", "critical"):
                checklist_warnings_count += 1
            if item.status == "critical":
                has_critical_checklist = True

    if ordered:
        last = ordered[-1]
        r_last = last.resolved_readings()
        latest_meta = LatestInspectionMetaOut(
            date=last.inspectionDate,
            shift=last.shift or "Unknown",
            inspectorName=last.inspectorName or "Operator",
            operatingHours=r_last.operatingHours,
        )
        for item in last.checklist:
            if item.status in ("warning", "critical"):
                latest_checklist_findings.append(
                    ChecklistFindingOut(
                        key=item.key,
                        label=item.label,
                        status=item.status,
                        notes=item.notes,
                    )
                )

    breakdowns_30d, repeated_count = _count_breakdowns_30d(breakdowns)

    has_critical_sensor = any(a.status == "critical" for a in abnormal_readings)
    warning_count = sum(1 for a in abnormal_readings if a.status == "warning") + sum(
        1 for c in latest_checklist_findings if c.status == "warning"
    )

    # Classification rules (critical physical findings override insufficient_data)
    if has_critical_checklist or has_critical_sensor:
        risk: RiskClassification = "critical_finding"
    elif data_points_count < 3:
        risk = "insufficient_data"
    elif breakdowns_30d >= 3 or repeated_count > 0 or warning_count >= 2:
        risk = "maintenance_warning"
    elif warning_count >= 1:
        risk = "abnormal_trend"
    else:
        risk = "normal"

    # Factual comparison & notes (never invent metrics or dates)
    parts: List[str] = [f"{data_points_count} inspection record(s) analyzed"]
    if temps:
        parts.append(f"Temperature avg {statistics.fmean(temps):.1f} °C (latest {temps[-1]:.1f} °C)")
    if vibs:
        parts.append(f"Vibration avg {statistics.fmean(vibs):.2f} mm/s (latest {vibs[-1]:.2f} mm/s)")
    if press:
        parts.append(f"Pressure avg {statistics.fmean(press):.2f} bar (latest {press[-1]:.2f} bar)")
    parts.append(f"{breakdowns_30d} breakdown(s) in the last 30 days")
    historical_comparison = "; ".join(parts) + "."

    if data_points_count < 3:
        data_sufficiency_note = (
            f"Only {data_points_count} inspection record(s) available; at least 3 historical "
            "inspections are required to establish a reliable baseline."
        )
    else:
        data_sufficiency_note = (
            f"Baseline evaluated from {data_points_count} recorded daily inspection(s)."
        )

    prediction_limitations = (
        "This assessment uses deterministic statistical thresholds and recorded inspection/breakdown "
        "history. It does not predict exact failure dates or failure probabilities."
    )

    causes, actions, summary_note, fallback_explanation = _build_deterministic_guidance(
        machine_name=machine_name,
        risk=risk,
        abnormal_readings=abnormal_readings,
        checklist_findings=latest_checklist_findings,
        breakdowns_30d=breakdowns_30d,
        data_points_count=data_points_count,
    )

    return AnalysisResult(
        risk_classification=risk,
        latest_inspection=latest_meta,
        abnormal_readings=abnormal_readings,
        checklist_findings=latest_checklist_findings,
        checklist_warnings_count=checklist_warnings_count,
        repeated_abnormalities_count=repeated_count,
        breakdowns_30d=breakdowns_30d,
        data_points_count=data_points_count,
        historical_comparison=historical_comparison,
        data_sufficiency_note=data_sufficiency_note,
        prediction_limitations=prediction_limitations,
        summary_note=summary_note,
        deterministic_causes=causes,
        deterministic_actions=actions,
        deterministic_explanation=fallback_explanation,
    )


def _build_deterministic_guidance(
    machine_name: str,
    risk: RiskClassification,
    abnormal_readings: List[AbnormalReadingOut],
    checklist_findings: List[ChecklistFindingOut],
    breakdowns_30d: int,
    data_points_count: int,
) -> Tuple[List[str], List[str], str, str]:
    causes: List[str] = []
    actions: List[str] = []

    for a in abnormal_readings:
        if a.metric == "Temperature":
            causes.append("Possible cooling inefficiency, lubrication degradation, or excessive friction/load.")
            actions.append("Inspect cooling system, verify lubrication levels, and check thermal load.")
        elif a.metric == "Vibration":
            causes.append("Possible bearing wear, shaft misalignment, rotor unbalance, or loose fasteners.")
            actions.append("Perform mechanical alignment, fastener torque, and bearing condition inspection.")
        elif a.metric == "Pressure":
            causes.append("Possible seal leakage, filter restriction, or regulator/pump wear.")
            actions.append("Check hydraulic/pneumatic lines, seals, filters, and pressure relief valves.")

    for c in checklist_findings:
        causes.append(f"Physical inspection flagged '{c.label}' ({c.status}).")
        actions.append(f"Follow up on '{c.label}' checklist finding before next full production run.")

    if breakdowns_30d >= 3:
        causes.append(f"Repeated breakdown pattern ({breakdowns_30d} stops in 30 days) suggests an unresolved root cause.")
        actions.append("Schedule a root-cause maintenance review covering recent fault tickets.")

    if risk == "insufficient_data":
        summary_note = f"Insufficient historical data ({data_points_count}/3 inspections recorded)."
        explanation = (
            f"{machine_name} currently has {data_points_count} recorded inspection(s), which is fewer "
            "than the 3 inspections required to establish a statistical baseline. Continue logging daily "
            "inspections to enable trend detection."
        )
        if not actions:
            actions.append("Record at least 3 daily inspections to establish baseline operating ranges.")
    elif risk == "normal":
        summary_note = "Readings and inspection checks are within recorded baseline ranges."
        explanation = (
            f"{machine_name} shows no abnormal sensor trends, no active checklist warnings, and no "
            "repeated breakdown pattern across the recorded history."
        )
        if not actions:
            actions.append("Continue routine daily inspections and scheduled preventive maintenance.")
    elif risk == "abnormal_trend":
        summary_note = f"{len(abnormal_readings)} sensor trend(s) or physical check(s) deviate from baseline."
        explanation = (
            f"{machine_name} shows an early deviation from its historical baseline. These indicators "
            "are anomaly alerts rather than confirmed failures and warrant closer monitoring."
        )
    elif risk == "maintenance_warning":
        summary_note = f"Maintenance warning: {breakdowns_30d} breakdown(s) in 30d or multiple warning indicators."
        explanation = (
            f"{machine_name} exhibits multiple warning indicators or repeated breakdowns ({breakdowns_30d} in "
            "the last 30 days). Preventive maintenance intervention is recommended."
        )
    else:  # critical_finding
        summary_note = "Critical physical or sensor finding requires immediate attention."
        explanation = (
            f"{machine_name} recorded a critical sensor threshold exceedance or critical physical "
            "inspection finding. Immediate supervisor/technician verification is recommended."
        )

    # Deduplicate preserving order
    dedup_causes = list(dict.fromkeys(causes))
    dedup_actions = list(dict.fromkeys(actions))
    return dedup_causes, dedup_actions, summary_note, explanation


def analyze_overview_machine(m: OverviewMachineIn) -> MachineHealthSummaryOut:
    # If full inspections are provided, run full deterministic analysis
    if m.inspections:
        res = analyze_machine_history(m.machineName, m.inspections, m.breakdowns)
        return MachineHealthSummaryOut(
            machineId=m.machineId,
            machineCode=m.machineCode,
            machineName=m.machineName,
            line=m.line,
            category=m.category,
            riskClassification=res.risk_classification,
            latestInspectionDate=res.latest_inspection.date if res.latest_inspection else m.latestInspectionDate,
            checklistWarningsCount=res.checklist_warnings_count,
            repeatedAbnormalitiesCount=res.repeated_abnormalities_count,
            breakdowns30d=res.breakdowns_30d,
            dataPointsCount=res.data_points_count,
            summaryNote=res.summary_note,
        )

    # Otherwise evaluate safely from Server 1 aggregate counts without inventing data
    data_pts = m.inspectionsCount or 0
    bd_30d = m.breakdowns30d if m.breakdowns30d is not None else (m.breakdownsCount or 0)
    cw_count = m.checklistWarningsCount or 0
    rep_count = m.repeatedAbnormalitiesCount or 0

    if data_pts < 3:
        risk: RiskClassification = "insufficient_data"
        note = f"Insufficient historical data ({data_pts}/3 inspections recorded)."
    elif bd_30d >= 3 or rep_count > 0 or cw_count >= 2:
        risk = "maintenance_warning"
        note = f"Maintenance warning based on {bd_30d} recent breakdown(s) or {cw_count} checklist warning(s)."
    elif cw_count == 1:
        risk = "abnormal_trend"
        note = "1 physical checklist warning recorded."
    else:
        risk = "normal"
        note = "Within normal operational counts."

    return MachineHealthSummaryOut(
        machineId=m.machineId,
        machineCode=m.machineCode,
        machineName=m.machineName,
        line=m.line,
        category=m.category,
        riskClassification=risk,
        latestInspectionDate=m.latestInspectionDate,
        checklistWarningsCount=cw_count,
        repeatedAbnormalitiesCount=rep_count,
        breakdowns30d=bd_30d,
        dataPointsCount=data_pts,
        summaryNote=note,
    )
