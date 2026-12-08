import hmac
from fastapi import Header, HTTPException, status

from app.core.config import get_settings


def verify_prediction_secret(
    x_prediction_secret: str | None = Header(default=None, alias="X-Prediction-Secret"),
) -> None:
    """Verify service-to-service shared secret using constant-time comparison."""
    settings = get_settings()
    expected = settings.PREDICTION_API_SECRET.strip()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Predictive service authentication is not configured.",
        )

    if not x_prediction_secret or not hmac.compare_digest(
        x_prediction_secret.strip(), expected
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing prediction service secret.",
        )
