import os
import tempfile
from typing import Dict

import pytest
from fastapi.testclient import TestClient

_TEST_DB_FILE = os.path.join(tempfile.gettempdir(), "shiftguard_test.db")
if os.path.exists(_TEST_DB_FILE):
    os.remove(_TEST_DB_FILE)

os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_FILE}"
os.environ["BOOTSTRAP_SECRET"] = "test-bootstrap-secret-1234"
os.environ["APP_ENV"] = "test"
os.environ["PREDICTION_API_URL"] = ""

from app.core.security import FirebaseTokenVerificationError  # noqa: E402
from app.db.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402
import app.api.dependencies as deps  # noqa: E402

# Token -> claims mapping for tests
TEST_TOKENS: Dict[str, Dict[str, str]] = {
    "token-main": {
        "uid": "fb-main-1",
        "email": "admin@shiftguard-plant.com",
        "name": "Main Admin",
    },
    "token-sup": {
        "uid": "fb-sup-1",
        "email": "sup@shiftguard-plant.com",
        "name": "Shift Supervisor",
    },
    "token-op": {
        "uid": "fb-op-1",
        "email": "op@shiftguard-plant.com",
        "name": "Line Operator",
    },
    "token-tech": {
        "uid": "fb-tech-1",
        "email": "tech@shiftguard-plant.com",
        "name": "Maintenance Tech",
    },
    "token-unregistered": {
        "uid": "fb-unknown-1",
        "email": "unknown@shiftguard-plant.com",
        "name": "Unknown User",
    },
}


def fake_verify_firebase_id_token(token: str) -> Dict[str, str]:
    if token in TEST_TOKENS:
        return TEST_TOKENS[token]
    raise FirebaseTokenVerificationError("Invalid or expired Firebase ID token.")


@pytest.fixture(autouse=True)
def reset_database(monkeypatch):
    monkeypatch.setattr(deps, "verify_firebase_id_token", fake_verify_firebase_id_token)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def auth_header(token: str) -> Dict[str, str]:
    return {"Authorization": f"Bearer {token}"}
