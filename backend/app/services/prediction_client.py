import logging
from typing import Any, Dict, List

import httpx

from app.core.config import get_settings

logger = logging.getLogger("shiftguard.prediction")


class PredictionServiceUnavailable(Exception):
    """Raised when Server 2 is not configured or cannot be reached."""


def is_prediction_service_configured() -> bool:
    settings = get_settings()
    return bool(settings.PREDICTION_API_URL.strip())


async def _call_server2(
    method: str,
    path: str,
    json_payload: Dict[str, Any] | None = None,
    timeout_seconds: float = 20.0,
) -> Any:
    settings = get_settings()
    base = settings.PREDICTION_API_URL.strip().rstrip("/")
    if not base:
        raise PredictionServiceUnavailable(
            "Predictive Intelligence Service (Server 2) is not configured yet."
        )

    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if settings.PREDICTION_API_SECRET:
        headers["X-Prediction-Secret"] = settings.PREDICTION_API_SECRET

    try:
        async with httpx.AsyncClient(timeout=timeout_seconds) as client:
            resp = await client.request(
                method,
                f"{base}{path}",
                headers=headers,
                json=json_payload,
            )
    except httpx.TimeoutException as exc:
        raise PredictionServiceUnavailable(
            "Predictive Intelligence Service timed out."
        ) from exc
    except httpx.RequestError as exc:
        logger.warning("Server 2 unreachable: %s", type(exc).__name__)
        raise PredictionServiceUnavailable(
            "Predictive Intelligence Service is currently unavailable."
        ) from exc

    if resp.status_code >= 500:
        raise PredictionServiceUnavailable(
            "Predictive Intelligence Service returned a server error."
        )
    if resp.status_code >= 400:
        raise PredictionServiceUnavailable(
            f"Predictive Intelligence Service rejected request ({resp.status_code})."
        )
    return resp.json()


async def request_machine_prediction_report(payload: Dict[str, Any]) -> Dict[str, Any]:
    return await _call_server2("POST", "/predict/report", json_payload=payload)


async def request_overview_analysis(payload: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return await _call_server2(
        "POST",
        "/predict/overview",
        json_payload={"machines": payload},
        timeout_seconds=8.0,
    )
