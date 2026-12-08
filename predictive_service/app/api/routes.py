from datetime import datetime, timezone
from typing import List
import uuid

from fastapi import APIRouter, Depends

from app.core.security import verify_prediction_secret
from app.schemas.contracts import (
    MachineHealthSummaryOut,
    OverviewRequest,
    PredictiveReportOut,
    ReportRequest,
)
from app.services.analyzer import analyze_machine_history, analyze_overview_machine
from app.services.explainer import generate_explanation

router = APIRouter(
    prefix="/predict",
    tags=["predictive"],
    dependencies=[Depends(verify_prediction_secret)],
)


@router.post("/overview", response_model=List[MachineHealthSummaryOut])
async def predict_overview(payload: OverviewRequest):
    return [analyze_overview_machine(m) for m in payload.machines]


@router.post("/report", response_model=PredictiveReportOut)
async def predict_report(payload: ReportRequest):
    analysis = analyze_machine_history(
        machine_name=payload.machine.name,
        inspections=payload.inspections,
        breakdowns=payload.breakdowns,
    )
    ai_explanation, possible_causes, recommended_actions = await generate_explanation(
        payload, analysis
    )

    return PredictiveReportOut(
        id=str(uuid.uuid4()),
        generatedAt=datetime.now(timezone.utc).isoformat(),
        machineId=payload.machine.id,
        machineCode=payload.machine.code,
        machineName=payload.machine.name,
        line=payload.machine.line,
        category=payload.machine.category,
        riskClassification=analysis.risk_classification,
        latestInspection=analysis.latest_inspection,
        abnormalReadings=analysis.abnormal_readings,
        checklistFindings=analysis.checklist_findings,
        historicalComparison=analysis.historical_comparison,
        possibleCauses=possible_causes,
        recommendedActions=recommended_actions,
        aiExplanation=ai_explanation,
        dataSufficiencyNote=analysis.data_sufficiency_note,
        predictionLimitations=analysis.prediction_limitations,
    )
