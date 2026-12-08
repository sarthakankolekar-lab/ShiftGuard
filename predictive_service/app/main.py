import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api.routes import router as predict_router
from app.core.config import get_settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("shiftguard.predictive")

settings = get_settings()

app = FastAPI(
    title="ShiftGuard Predictive Intelligence Service (Server 2)",
    version="1.0.0",
    docs_url="/docs" if settings.APP_ENV.lower() != "production" else None,
    redoc_url="/redoc" if settings.APP_ENV.lower() != "production" else None,
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    errors = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
        errors.append(
            {
                "field": loc or "request",
                "message": err.get("msg", "Invalid value"),
            }
        )
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": "Validation failed", "errors": errors},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error in Server 2: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal predictive service error occurred."},
    )


@app.get("/health", tags=["health"])
def health_check():
    return {
        "status": "ok",
        "service": "shiftguard-predictive-server-2",
    }


app.include_router(predict_router)
