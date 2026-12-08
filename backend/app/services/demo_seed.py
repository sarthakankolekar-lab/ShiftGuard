import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional

from firebase_admin import auth as fb_auth
from sqlalchemy.orm import Session

from app.db.models import (
    ApplicationSettings,
    Breakdown,
    DailyInspection,
    Employee,
    HandoverItem,
    InspectionChecklistItem,
    InspectionReading,
    Machine,
    MaintenanceNote,
    MaintenanceTask,
    ShiftHandover,
)
from app.services.serializers import log_activity


def _initials(name: str) -> str:
    parts = [p for p in name.strip().split() if p]
    if len(parts) >= 2:
        return (parts[0][0] + parts[1][0]).upper()
    return (parts[0][:2] if parts else "SG").upper()


def _default_firebase_provisioner(email: str, name: str) -> Dict[str, Any]:
    """Create a Firebase Auth user if absent, or reuse existing UID without overwriting."""
    try:
        existing = fb_auth.get_user_by_email(email)
        return {
            "uid": existing.uid,
            "temporaryPassword": "(existing Firebase user — password unchanged)",
            "createdNow": False,
        }
    except fb_auth.UserNotFoundError:
        temp_password = f"SgDemo#{secrets.token_urlsafe(8)}"
        created = fb_auth.create_user(
            email=email,
            password=temp_password,
            display_name=name,
            email_verified=True,
        )
        return {
            "uid": created.uid,
            "temporaryPassword": temp_password,
            "createdNow": True,
        }


def run_demo_seed(
    db: Session,
    actor: Employee,
    firebase_provisioner: Optional[Callable[[str, str], Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Idempotently populate realistic Indian factory demo data without touching real user records."""
    provisioner = firebase_provisioner or _default_firebase_provisioner
    now = datetime.now(timezone.utc)

    created_counts = {
        "employees": 0,
        "machines": 0,
        "breakdowns": 0,
        "maintenanceTasks": 0,
        "maintenanceNotes": 0,
        "inspections": 0,
        "handovers": 0,
    }

    # 1. Factory settings (only populate if factory_name is currently blank)
    ws_settings = db.query(ApplicationSettings).first()
    if not ws_settings:
        ws_settings = ApplicationSettings(
            factory_name="Bharat Precision Auto Components — Chakan Plant",
            factory_code="BPAC-PUNE",
            location="MIDC Chakan Phase II, Pune, Maharashtra",
            timezone="Asia/Kolkata",
        )
        db.add(ws_settings)
        db.flush()
    elif not ws_settings.factory_name.strip():
        ws_settings.factory_name = "Bharat Precision Auto Components — Chakan Plant"
        ws_settings.factory_code = "BPAC-PUNE"
        ws_settings.location = "MIDC Chakan Phase II, Pune, Maharashtra"
        ws_settings.timezone = "Asia/Kolkata"

    # 2. Demo Employees (6 accounts across supervisor, technician, operator)
    demo_staff_specs = [
        {
            "name": "Arjun Patil",
            "email": "arjun.patil@puneauto-demo.in",
            "role": "supervisor",
            "department": "Production Floor",
            "shift": "Shift A (06:00–14:00)",
        },
        {
            "name": "Priya Nair",
            "email": "priya.nair@puneauto-demo.in",
            "role": "supervisor",
            "department": "Quality & Reliability",
            "shift": "Shift B (14:00–22:00)",
        },
        {
            "name": "Vikram Sharma",
            "email": "vikram.sharma@puneauto-demo.in",
            "role": "technician",
            "department": "Mechanical Maintenance",
            "shift": "Shift A (06:00–14:00)",
        },
        {
            "name": "Karthik Iyer",
            "email": "karthik.iyer@puneauto-demo.in",
            "role": "technician",
            "department": "Electrical & PLC",
            "shift": "Shift B (14:00–22:00)",
        },
        {
            "name": "Rohan Deshmukh",
            "email": "rohan.deshmukh@puneauto-demo.in",
            "role": "operator",
            "department": "Stamping & Press Line",
            "shift": "Shift A (06:00–14:00)",
        },
        {
            "name": "Sneha Kulkarni",
            "email": "sneha.kulkarni@puneauto-demo.in",
            "role": "operator",
            "department": "CNC & Machining Cell",
            "shift": "Shift B (14:00–22:00)",
        },
    ]

    staff_by_email: Dict[str, Employee] = {}
    credentials_out: List[Dict[str, Any]] = []

    for spec in demo_staff_specs:
        fb_info = provisioner(spec["email"], spec["name"])
        emp = (
            db.query(Employee)
            .filter(
                (Employee.email == spec["email"])
                | (Employee.firebase_uid == fb_info["uid"])
            )
            .first()
        )
        if not emp:
            emp = Employee(
                firebase_uid=fb_info["uid"],
                name=spec["name"],
                email=spec["email"],
                role=spec["role"],
                department=spec["department"],
                shift=spec["shift"],
                status="active",
                avatar_initials=_initials(spec["name"]),
            )
            db.add(emp)
            db.flush()
            created_counts["employees"] += 1
        staff_by_email[spec["email"]] = emp
        credentials_out.append(
            {
                "name": spec["name"],
                "email": spec["email"],
                "role": spec["role"],
                "department": spec["department"],
                "shift": spec["shift"],
                "temporaryPassword": fb_info["temporaryPassword"],
                "createdNow": fb_info["createdNow"],
            }
        )

    sup_arjun = staff_by_email["arjun.patil@puneauto-demo.in"]
    tech_vikram = staff_by_email["vikram.sharma@puneauto-demo.in"]
    tech_karthik = staff_by_email["karthik.iyer@puneauto-demo.in"]
    op_rohan = staff_by_email["rohan.deshmukh@puneauto-demo.in"]
    op_sneha = staff_by_email["sneha.kulkarni@puneauto-demo.in"]

    # 3. Demo Machines (9 Indian plant machines)
    machine_specs = [
        {
            "code": "CHKN-PRESS-01",
            "name": "250T Hydraulic Stamping Press",
            "line": "Chakan Stamping Line 1",
            "category": "Hydraulic Press",
            "manufacturer": "Isgec Heavy Engineering",
            "criticality": "high",
            "status": "down",
            "enabled_sensors": ["temperature", "vibration", "pressure", "operatingHours"],
        },
        {
            "code": "PUNE-CNC-02",
            "name": "5-Axis CNC Machining Center",
            "line": "Pune Precision Cell A",
            "category": "CNC Machining",
            "manufacturer": "Bharat Fritz Werner (BFW)",
            "criticality": "high",
            "status": "running",
            "enabled_sensors": ["temperature", "vibration", "rpm", "operatingHours"],
        },
        {
            "code": "CHKN-WELD-03",
            "name": "Robotic Spot Welding Cell",
            "line": "Body-in-White Line 2",
            "category": "Welding Robot",
            "manufacturer": "FANUC India",
            "criticality": "high",
            "status": "maintenance",
            "enabled_sensors": ["temperature", "pressure", "operatingHours"],
        },
        {
            "code": "PUNE-COMP-04",
            "name": "Rotary Screw Air Compressor 90kW",
            "line": "Utility Plant Room",
            "category": "Compressor",
            "manufacturer": "ELGi Equipments",
            "criticality": "high",
            "status": "running",
            "enabled_sensors": ["temperature", "pressure", "rpm", "operatingHours"],
        },
        {
            "code": "CHKN-CONV-05",
            "name": "Main Chassis Assembly Conveyor",
            "line": "Final Assembly Line 1",
            "category": "Conveyor",
            "manufacturer": "Godrej Material Handling",
            "criticality": "medium",
            "status": "running",
            "enabled_sensors": ["temperature", "vibration", "operatingHours"],
        },
        {
            "code": "PUNE-LATHE-06",
            "name": "Twin-Spindle CNC Turning Lathe",
            "line": "Pune Precision Cell B",
            "category": "CNC Lathe",
            "manufacturer": "Ace Micromatic",
            "criticality": "medium",
            "status": "running",
            "enabled_sensors": ["temperature", "vibration", "rpm", "operatingHours"],
        },
        {
            "code": "CHKN-CHILL-07",
            "name": "Process Glycol Chiller Unit",
            "line": "Utility Cooling Loop",
            "category": "Cooling System",
            "manufacturer": "Blue Star Industrial",
            "criticality": "medium",
            "status": "running",
            "enabled_sensors": ["temperature", "pressure", "operatingHours"],
        },
        {
            "code": "PUNE-INJ-08",
            "name": "400T Servo Injection Moulder",
            "line": "Polymer Trim Bay",
            "category": "Injection Moulding",
            "manufacturer": "Windsor Machines",
            "criticality": "high",
            "status": "running",
            "enabled_sensors": ["temperature", "pressure", "operatingHours"],
        },
        {
            "code": "CHKN-PACK-09",
            "name": "Automated Palletizer & Strapper",
            "line": "Dispatch & Packaging Bay",
            "category": "Packaging",
            "manufacturer": "Bosch Packaging India",
            "criticality": "low",
            "status": "idle",
            "enabled_sensors": ["temperature", "vibration", "operatingHours"],
        },
    ]

    machines_by_code: Dict[str, Machine] = {}
    for ms in machine_specs:
        m = db.query(Machine).filter(Machine.code == ms["code"]).first()
        if not m:
            m = Machine(
                code=ms["code"],
                name=ms["name"],
                line=ms["line"],
                category=ms["category"],
                manufacturer=ms["manufacturer"],
                criticality=ms["criticality"],
                status=ms["status"],
                last_maintenance_date=(now - timedelta(days=6)).strftime("%Y-%m-%d"),
                enabled_sensors=ms["enabled_sensors"],
            )
            db.add(m)
            db.flush()
            created_counts["machines"] += 1
        machines_by_code[ms["code"]] = m

    m_press = machines_by_code["CHKN-PRESS-01"]
    m_cnc = machines_by_code["PUNE-CNC-02"]
    m_weld = machines_by_code["CHKN-WELD-03"]
    m_comp = machines_by_code["PUNE-COMP-04"]
    m_lathe = machines_by_code["PUNE-LATHE-06"]
    m_inj = machines_by_code["PUNE-INJ-08"]

    # 4. Demo Breakdowns (6 reports across severities & statuses)
    breakdown_specs = [
        {
            "ticket_number": "BD-DEMO-0001",
            "machine": m_press,
            "title": "Main hydraulic manifold pressure drop",
            "description": "Manifold pressure dropped from 180 bar to 95 bar during deep-draw stroke.",
            "fault_category": "Hydraulic",
            "severity": "critical",
            "status": "open",
            "reported_by": op_rohan,
            "assigned_tech": tech_vikram,
            "days_ago": 0,
            "downtime_minutes": 0,
            "is_repeated": True,
            "repeat_count": 3,
        },
        {
            "ticket_number": "BD-DEMO-0002",
            "machine": m_press,
            "title": "Hydraulic oil overheating alarm",
            "description": "Reservoir oil temperature exceeded 82°C during Shift B continuous run.",
            "fault_category": "Thermal",
            "severity": "high",
            "status": "resolved",
            "reported_by": op_rohan,
            "assigned_tech": tech_vikram,
            "days_ago": 5,
            "downtime_minutes": 95,
            "is_repeated": False,
            "repeat_count": 2,
        },
        {
            "ticket_number": "BD-DEMO-0003",
            "machine": m_press,
            "title": "Relief valve chatter under peak load",
            "description": "Pressure relief valve chattering at 175 bar; seal kit replaced.",
            "fault_category": "Hydraulic",
            "severity": "medium",
            "status": "resolved",
            "reported_by": op_rohan,
            "assigned_tech": tech_vikram,
            "days_ago": 11,
            "downtime_minutes": 70,
            "is_repeated": False,
            "repeat_count": 1,
        },
        {
            "ticket_number": "BD-DEMO-0004",
            "machine": m_weld,
            "title": "Servo gun electrode cooling flow fault",
            "description": "PLC interlocked spot weld cycle due to low coolant flow sensor signal.",
            "fault_category": "PLC / Controls",
            "severity": "high",
            "status": "in_repair",
            "reported_by": op_sneha,
            "assigned_tech": tech_karthik,
            "days_ago": 1,
            "downtime_minutes": 0,
            "is_repeated": False,
            "repeat_count": 1,
        },
        {
            "ticket_number": "BD-DEMO-0005",
            "machine": m_cnc,
            "title": "Spindle coolant nozzle blockage",
            "description": "Through-spindle coolant pressure warning cleared after filter flush.",
            "fault_category": "Mechanical",
            "severity": "medium",
            "status": "resolved",
            "reported_by": op_sneha,
            "assigned_tech": tech_vikram,
            "days_ago": 4,
            "downtime_minutes": 50,
            "is_repeated": False,
            "repeat_count": 1,
        },
        {
            "ticket_number": "BD-DEMO-0006",
            "machine": m_inj,
            "title": "Barrel zone 3 thermocouple drift",
            "description": "Zone 3 temperature reading fluctuating ±4°C; spare sensor ordered.",
            "fault_category": "Electrical",
            "severity": "low",
            "status": "acknowledged",
            "reported_by": op_sneha,
            "assigned_tech": tech_karthik,
            "days_ago": 2,
            "downtime_minutes": 0,
            "is_repeated": False,
            "repeat_count": 1,
        },
    ]

    breakdowns_by_ticket: Dict[str, Breakdown] = {}
    for bs in breakdown_specs:
        bd = (
            db.query(Breakdown)
            .filter(Breakdown.ticket_number == bs["ticket_number"])
            .first()
        )
        if not bd:
            rep_at = now - timedelta(days=bs["days_ago"], hours=2)
            res_at = (
                rep_at + timedelta(minutes=bs["downtime_minutes"])
                if bs["status"] == "resolved"
                else None
            )
            bd = Breakdown(
                ticket_number=bs["ticket_number"],
                machine_id=bs["machine"].id,
                title=bs["title"],
                description=bs["description"],
                fault_category=bs["fault_category"],
                severity=bs["severity"],
                status=bs["status"],
                reported_by_id=bs["reported_by"].id,
                reported_at=rep_at,
                resolved_at=res_at,
                downtime_minutes=bs["downtime_minutes"],
                is_repeated_fault=bs["is_repeated"],
                repeat_count_30d=bs["repeat_count"],
                assigned_technician_id=bs["assigned_tech"].id,
                attachments_meta=[],
            )
            db.add(bd)
            db.flush()
            created_counts["breakdowns"] += 1
        breakdowns_by_ticket[bs["ticket_number"]] = bd

    # 5. Demo Maintenance Tasks (5 tasks) + Notes
    task_specs = [
        {
            "task_code": "MT-DEMO-001",
            "machine": m_press,
            "breakdown": breakdowns_by_ticket["BD-DEMO-0001"],
            "title": "Overhaul main manifold seal & pressure relief assembly",
            "description": "Replace Viton O-ring pack, flush proportional valve, and pressure test at 200 bar.",
            "priority": "urgent",
            "status": "in_progress",
            "assigned_to": tech_vikram,
            "due_days": 1,
            "est_mins": 120,
            "act_mins": None,
            "parts": None,
            "note": "Disassembled manifold block; scored primary O-ring found. Installing replacement kit.",
        },
        {
            "task_code": "MT-DEMO-002",
            "machine": m_weld,
            "breakdown": breakdowns_by_ticket["BD-DEMO-0004"],
            "title": "Replace spot-weld coolant flow switch & descale lines",
            "description": "Verify 6 L/min coolant flow and recalibrate FANUC weld controller interlock.",
            "priority": "high",
            "status": "awaiting_parts",
            "assigned_to": tech_karthik,
            "due_days": 2,
            "est_mins": 90,
            "act_mins": None,
            "parts": None,
            "note": "Flow switch contacts corroded. Spare Turck flow sensor requested from Chakan stores.",
        },
        {
            "task_code": "MT-DEMO-003",
            "machine": m_inj,
            "breakdown": breakdowns_by_ticket["BD-DEMO-0006"],
            "title": "Replace Zone 3 K-type thermocouple & verify PID loop",
            "description": "Swap barrel Zone 3 sensor and run auto-tune verification.",
            "priority": "normal",
            "status": "pending",
            "assigned_to": tech_karthik,
            "due_days": 3,
            "est_mins": 45,
            "act_mins": None,
            "parts": None,
            "note": None,
        },
        {
            "task_code": "MT-DEMO-004",
            "machine": m_cnc,
            "breakdown": breakdowns_by_ticket["BD-DEMO-0005"],
            "title": "Clean through-spindle coolant basket & replace 5-micron filter",
            "description": "Preventive filter service after high-pressure alarm.",
            "priority": "normal",
            "status": "completed",
            "assigned_to": tech_vikram,
            "due_days": -2,
            "est_mins": 60,
            "act_mins": 50,
            "parts": "5-micron pleated filter cartridge (BFW-FL-09)",
            "note": "Filter replaced and coolant tank topped up to 95%. Pressure stable at 22 bar.",
        },
        {
            "task_code": "MT-DEMO-005",
            "machine": m_comp,
            "breakdown": None,
            "title": "Quarterly air-oil separator & intake filter inspection",
            "description": "Scheduled preventive maintenance on 90kW ELGi compressor.",
            "priority": "low",
            "status": "completed",
            "assigned_to": tech_vikram,
            "due_days": -4,
            "est_mins": 90,
            "act_mins": 80,
            "parts": "ELGi Intake Filter Element #E-902",
            "note": "Differential pressure within spec (0.18 bar). Belt tension verified.",
        },
    ]

    for ts in task_specs:
        t = db.query(MaintenanceTask).filter(MaintenanceTask.task_code == ts["task_code"]).first()
        if not t:
            t = MaintenanceTask(
                task_code=ts["task_code"],
                breakdown_id=ts["breakdown"].id if ts["breakdown"] else None,
                machine_id=ts["machine"].id,
                title=ts["title"],
                description=ts["description"],
                priority=ts["priority"],
                status=ts["status"],
                assigned_to_id=ts["assigned_to"].id,
                created_by_id=sup_arjun.id,
                due_date=(now + timedelta(days=ts["due_days"])).strftime("%Y-%m-%d"),
                completed_at=(now - timedelta(days=1)) if ts["status"] == "completed" else None,
                estimated_minutes=ts["est_mins"],
                actual_minutes=ts["act_mins"],
                parts_used=ts["parts"],
            )
            db.add(t)
            db.flush()
            created_counts["maintenanceTasks"] += 1
            if ts["note"]:
                db.add(
                    MaintenanceNote(
                        task_id=t.id,
                        author_id=ts["assigned_to"].id,
                        text=ts["note"],
                    )
                )
                created_counts["maintenanceNotes"] += 1

    # 6. Daily Inspections (15 records: 5 days across 3 machines, with realistic trend on CHKN-PRESS-01)
    press_series = [
        (4, 58.0, 2.1, 178.0, 6120.0, "normal", None, "Normal morning startup."),
        (3, 61.5, 2.4, 174.0, 6128.0, "normal", None, "Steady cycle rate."),
        (2, 68.0, 3.1, 165.0, 6136.0, "warning", ("overheating", "Overheating", "warning", "Hydraulic tank warm at 68°C"), "Rising oil temperature observed."),
        (1, 75.5, 3.9, 148.0, 6144.0, "warning", ("oil_leakage", "Oil leakage", "warning", "Minor weeping at manifold return line"), "Scheduled technician check."),
        (0, 86.2, 4.8, 95.0, 6150.0, "critical", ("oil_leakage", "Oil leakage", "critical", "Active manifold pressure drop and oil seepage"), "Line stopped for repair."),
    ]
    cnc_series = [
        (4, 52.0, 1.4, None, 3810.0, "normal", None, "Spindle running smoothly."),
        (3, 53.2, 1.5, None, 3818.0, "normal", None, "Coolant flow normal."),
        (2, 52.8, 1.4, None, 3826.0, "normal", None, "Surface finish within tolerance."),
        (1, 53.5, 1.6, None, 3834.0, "normal", None, "All checks normal."),
        (0, 52.9, 1.5, None, 3842.0, "normal", None, "Nominal Shift A inspection."),
    ]
    comp_series = [
        (4, 66.0, 1.9, 7.4, 9200.0, "normal", None, "Discharge pressure steady."),
        (3, 67.0, 1.8, 7.5, 9208.0, "normal", None, "No air leaks detected."),
        (2, 66.5, 1.9, 7.4, 9216.0, "normal", None, "Condensate drain operational."),
        (1, 67.2, 2.0, 7.4, 9224.0, "normal", None, "Normal load/unload cycle."),
        (0, 66.8, 1.9, 7.5, 9232.0, "normal", None, "Shift A check complete."),
    ]

    for machine, series, inspector in [
        (m_press, press_series, op_rohan),
        (m_cnc, cnc_series, op_sneha),
        (m_comp, comp_series, op_rohan),
    ]:
        for days_ago, temp, vib, pres, hrs, risk_cls, check_tuple, obs in series:
            insp_date = (now - timedelta(days=days_ago)).strftime("%Y-%m-%d")
            shift_name = "Shift A"
            exists = (
                db.query(DailyInspection)
                .filter(
                    DailyInspection.machine_id == machine.id,
                    DailyInspection.inspection_date == insp_date,
                    DailyInspection.shift == shift_name,
                )
                .first()
            )
            if not exists:
                ins = DailyInspection(
                    machine_id=machine.id,
                    inspection_date=insp_date,
                    shift=shift_name,
                    inspector_id=inspector.id,
                    observations=obs,
                    risk_classification=risk_cls,
                )
                db.add(ins)
                db.flush()
                db.add(
                    InspectionReading(
                        inspection_id=ins.id,
                        temperature_c=temp,
                        vibration_mm_s=vib,
                        pressure_bar=pres,
                        rpm=1450.0 if machine.id == m_cnc.id else None,
                        operating_hours=hrs,
                    )
                )
                db.add(
                    InspectionChecklistItem(
                        inspection_id=ins.id,
                        item_key="lubrication",
                        label="Lubrication condition",
                        status="normal",
                        notes=None,
                    )
                )
                if check_tuple:
                    ck, cl, cs, cn = check_tuple
                    db.add(
                        InspectionChecklistItem(
                            inspection_id=ins.id,
                            item_key=ck,
                            label=cl,
                            status=cs,
                            notes=cn,
                        )
                    )
                created_counts["inspections"] += 1

    # 7. Shift Handovers (3 records)
    today_str = now.strftime("%Y-%m-%d")
    yesterday_str = (now - timedelta(days=1)).strftime("%Y-%m-%d")
    handover_specs = [
        {
            "shift_name": "Shift A (06:00–14:00)",
            "next_shift_name": "Shift B (14:00–22:00)",
            "date": today_str,
            "submitted_by": op_rohan,
            "summary": "CHKN-PRESS-01 stopped for manifold seal replacement; PUNE-CNC-02 and PUNE-LATHE-06 running at full output.",
            "issues": [
                "CHKN-PRESS-01 awaiting manifold pressure test after Vikram completes seal overhaul",
                "CHKN-WELD-03 waiting for replacement coolant flow switch",
            ],
            "flagged": [str(m_press.id), str(m_weld.id)],
            "safety": "Lockout/Tagout applied on CHKN-PRESS-01 main hydraulic isolator.",
            "status": "open",
            "ack_by": None,
        },
        {
            "shift_name": "Shift B (14:00–22:00)",
            "next_shift_name": "Shift C (22:00–06:00)",
            "date": yesterday_str,
            "submitted_by": op_sneha,
            "summary": "PUNE-CNC-02 filter replacement completed and verified. Minor thermocouple drift noted on PUNE-INJ-08.",
            "issues": ["Monitor PUNE-INJ-08 barrel Zone 3 temperature trend"],
            "flagged": [str(m_inj.id)],
            "safety": "All guards and light curtains verified on Precision Cell A.",
            "status": "acknowledged",
            "ack_by": sup_arjun,
        },
        {
            "shift_name": "Shift C (22:00–06:00)",
            "next_shift_name": "Shift A (06:00–14:00)",
            "date": yesterday_str,
            "submitted_by": sup_arjun,
            "summary": "Utility compressor PUNE-COMP-04 and chiller CHKN-CHILL-07 operated normally overnight.",
            "issues": [],
            "flagged": [],
            "safety": "No safety incidents reported.",
            "status": "resolved",
            "ack_by": sup_arjun,
        },
    ]

    for hs in handover_specs:
        exists_h = (
            db.query(ShiftHandover)
            .filter(
                ShiftHandover.shift_name == hs["shift_name"],
                ShiftHandover.handover_date == hs["date"],
                ShiftHandover.summary == hs["summary"],
            )
            .first()
        )
        if not exists_h:
            ho = ShiftHandover(
                shift_name=hs["shift_name"],
                next_shift_name=hs["next_shift_name"],
                handover_date=hs["date"],
                submitted_by_id=hs["submitted_by"].id,
                summary=hs["summary"],
                flagged_machine_ids=hs["flagged"],
                safety_notes=hs["safety"],
                status=hs["status"],
                acknowledged_by_id=hs["ack_by"].id if hs["ack_by"] else None,
                acknowledged_at=now if hs["ack_by"] else None,
            )
            db.add(ho)
            db.flush()
            for issue in hs["issues"]:
                db.add(HandoverItem(handover_id=ho.id, description=issue))
            created_counts["handovers"] += 1

    # 8. Activity Timeline summary event (only when new records were inserted)
    total_inserted = sum(created_counts.values())
    if total_inserted > 0:
        log_activity(
            db,
            "breakdown",
            "Critical hydraulic breakdown on CHKN-PRESS-01",
            "Main manifold pressure dropped to 95 bar; LOTO applied.",
            op_rohan,
            "critical",
        )
        log_activity(
            db,
            "maintenance",
            "Urgent repair MT-DEMO-001 assigned to Vikram Sharma",
            "Overhaul main manifold seal & pressure relief assembly.",
            sup_arjun,
            "warning",
        )
        log_activity(
            db,
            "inspection",
            "Daily inspection logged for CHKN-PRESS-01",
            "Temperature 86.2°C, Vibration 4.8 mm/s — critical oil seepage flagged.",
            op_rohan,
            "critical",
        )
        log_activity(
            db,
            "team",
            "Factory demo dataset initialized",
            f"{actor.name} provisioned {created_counts['employees']} demo staff and {created_counts['machines']} machines.",
            actor,
            "success",
        )

    db.commit()

    return {
        "seeded": True,
        "idempotentReRun": total_inserted == 0,
        "createdCounts": created_counts,
        "demoEmployees": credentials_out,
        "securityReminder": "Disable ENABLE_DEMO_SEED=false in Render environment variables immediately after seeding.",
    }
