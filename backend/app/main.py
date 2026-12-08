import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.routes import (
    admin_seed,
    auth,
    breakdowns,
    handovers,
    inspections,
    machines,
    maintenance,
    predictive,
    settings_analytics,
    team,
)
from app.core.config import get_settings
from app.core.security import init_firebase_admin
from app.db.database import SessionLocal

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("shiftguard.main")


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        init_firebase_admin()
    except Exception as exc:
        logger.warning("Firebase Admin init deferred or failed: %s", type(exc).__name__)
    yield


settings = get_settings()

app = FastAPI(
    title="ShiftGuard Core API (Server 1)",
    version="1.0.0",
    docs_url="/docs" if settings.APP_ENV != "production" else None,
    redoc_url="/redoc" if settings.APP_ENV != "production" else None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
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
    logger.exception("Unhandled server error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred."},
    )


@app.get("/health", tags=["health"])
def health_check():
    db_status = "ok"
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"
    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "service": "shiftguard-server-1",
        "database": db_status,
    }


app.include_router(admin_seed.router)
app.include_router(auth.router)
app.include_router(machines.router)
app.include_router(breakdowns.router)
app.include_router(maintenance.router)
app.include_router(inspections.router)
app.include_router(predictive.router)
app.include_router(handovers.router)
app.include_router(team.router)
app.include_router(settings_analytics.router)
