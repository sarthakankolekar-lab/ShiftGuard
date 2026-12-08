import json
import logging
from typing import List, Tuple

import httpx

from app.core.config import get_settings
from app.schemas.contracts import ReportRequest
from app.services.analyzer import AnalysisResult

logger = logging.getLogger("shiftguard.predictive.explainer")


async def generate_explanation(
    req: ReportRequest,
    analysis: AnalysisResult,
) -> Tuple[str, List[str], List[str]]:
    """Use Gemini exclusively to explain deterministic findings in plain language.

    Falls back cleanly to deterministic explanations if GEMINI_API_KEY is unset
    or the Gemini API is unavailable.
    """
    settings = get_settings()
    api_key = settings.GEMINI_API_KEY.strip()
    if not api_key:
        return (
            analysis.deterministic_explanation,
            analysis.deterministic_causes,
            analysis.deterministic_actions,
        )

    findings_payload = {
        "machine": {
            "code": req.machine.code,
            "name": req.machine.name,
            "line": req.machine.line,
            "category": req.machine.category,
        },
        "riskClassification": analysis.risk_classification,
        "dataPointsCount": analysis.data_points_count,
        "breakdowns30d": analysis.breakdowns_30d,
        "abnormalReadings": [a.model_dump() for a in analysis.abnormal_readings],
        "checklistFindings": [c.model_dump() for c in analysis.checklist_findings],
        "historicalComparison": analysis.historical_comparison,
        "dataSufficiencyNote": analysis.data_sufficiency_note,
    }

    prompt = (
        "You are a factory maintenance assistant explaining deterministic statistical findings "
        "to plant supervisors and technicians.\n"
        "STRICT RULES:\n"
        "1. Explain ONLY the provided findings in clear, simple language.\n"
        "2. Frame causes strictly as possibilities (e.g., 'Possible ...'), never confirmed diagnoses.\n"
        "3. NEVER invent machine readings, failure dates, or confidence percentages.\n"
        "4. If riskClassification is 'insufficient_data', clearly state that more inspections are needed.\n"
        "5. Return valid JSON ONLY with keys: "
        '"aiExplanation" (string), "possibleCauses" (array of strings), "recommendedActions" (array of strings).\n\n'
        f"FINDINGS:\n{json.dumps(findings_payload)}"
    )

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent"
    )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                url,
                headers={
                    "Content-Type": "application/json",
                    "x-goog-api-key": api_key,
                },
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.2,
                        "responseMimeType": "application/json",
                    },
                },
            )
        if resp.status_code != 200:
            logger.warning("Gemini API returned status %s; using fallback.", resp.status_code)
            return (
                analysis.deterministic_explanation,
                analysis.deterministic_causes,
                analysis.deterministic_actions,
            )

        body = resp.json()
        text = (
            body.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        parsed = json.loads(text)
        ai_explanation = str(parsed.get("aiExplanation") or "").strip()
        possible_causes = [
            str(x).strip()
            for x in (parsed.get("possibleCauses") or [])
            if str(x).strip()
        ]
        recommended_actions = [
            str(x).strip()
            for x in (parsed.get("recommendedActions") or [])
            if str(x).strip()
        ]

        if not ai_explanation:
            ai_explanation = analysis.deterministic_explanation
        if not possible_causes:
            possible_causes = analysis.deterministic_causes
        if not recommended_actions:
            recommended_actions = analysis.deterministic_actions

        return ai_explanation, possible_causes, recommended_actions
    except Exception as exc:
        logger.warning("Gemini explanation unavailable (%s); using fallback.", type(exc).__name__)
        return (
            analysis.deterministic_explanation,
            analysis.deterministic_causes,
            analysis.deterministic_actions,
        )
