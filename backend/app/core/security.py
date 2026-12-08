import hashlib
import json
import logging
import secrets
import time
from collections import defaultdict
from threading import Lock
from typing import Any, Dict, Optional

import firebase_admin
from firebase_admin import auth as fb_auth
from firebase_admin import credentials

from app.core.config import get_settings

logger = logging.getLogger("shiftguard.security")

_firebase_lock = Lock()
_firebase_initialized = False


def init_firebase_admin() -> bool:
    """Initialize Firebase Admin SDK once from FIREBASE_SERVICE_ACCOUNT_FILE or JSON."""
    global _firebase_initialized
    if _firebase_initialized or firebase_admin._apps:
        _firebase_initialized = True
        return True

    settings = get_settings()
    sa_path = settings.firebase_service_account_path
    raw_json = settings.FIREBASE_SERVICE_ACCOUNT_JSON.strip()

    if sa_path is None and not raw_json:
        return False

    with _firebase_lock:
        if _firebase_initialized or firebase_admin._apps:
            _firebase_initialized = True
            return True
        try:
            if sa_path is not None:
                if not sa_path.is_file():
                    logger.error("Firebase service account file not found.")
                    return False
                service_account_info = json.loads(sa_path.read_text(encoding="utf-8"))
            else:
                service_account_info = json.loads(raw_json)

            cred = credentials.Certificate(service_account_info)
            options: Dict[str, Any] = {}
            if settings.FIREBASE_PROJECT_ID:
                options["projectId"] = settings.FIREBASE_PROJECT_ID
            firebase_admin.initialize_app(cred, options or None)
            _firebase_initialized = True
            return True
        except Exception as exc:
            logger.error("Failed to initialize Firebase Admin SDK: %s", type(exc).__name__)
            return False


class FirebaseTokenVerificationError(Exception):
    """Raised when Firebase ID token cannot be verified or Firebase Admin is unconfigured."""


_REVOCATION_CACHE_TTL_SECONDS = 45.0
_revocation_cache: Dict[str, float] = {}
_revocation_lock = Lock()


def verify_firebase_id_token(id_token: str) -> Dict[str, Any]:
    """Verify a Firebase ID token and return decoded claims (uid, email, etc.)."""
    if not id_token:
        raise FirebaseTokenVerificationError("Missing Firebase ID token.")

    if not init_firebase_admin():
        raise FirebaseTokenVerificationError(
            "Firebase Admin SDK is not configured on Server 1."
        )

    token_digest = hashlib.sha256(id_token.encode("utf-8")).hexdigest()
    now = time.monotonic()
    with _revocation_lock:
        cached_until = _revocation_cache.get(token_digest, 0.0)
        needs_revocation_check = now >= cached_until

    try:
        decoded = fb_auth.verify_id_token(id_token, check_revoked=needs_revocation_check)
        if needs_revocation_check:
            with _revocation_lock:
                if len(_revocation_cache) > 512:
                    _revocation_cache.clear()
                _revocation_cache[token_digest] = now + _REVOCATION_CACHE_TTL_SECONDS
        return decoded
    except Exception as exc:
        with _revocation_lock:
            _revocation_cache.pop(token_digest, None)
        logger.warning(
            "Firebase ID token verification failed (%s); rejecting request.",
            type(exc).__name__,
        )
        raise FirebaseTokenVerificationError("Invalid or expired Firebase ID token.") from exc


def generate_invitation_token() -> str:
    """Generate a cryptographically secure, human-enterable invitation token."""
    raw = secrets.token_hex(6).upper()
    return f"SG-INV-{raw[:4]}-{raw[4:8]}-{raw[8:12]}"


def hash_invitation_token(token: str) -> str:
    """Return SHA-256 hex digest of normalized invitation token."""
    normalized = token.strip().upper()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


class InMemoryRateLimiter:
    """Simple thread-safe sliding-window rate limiter for auth & invitation endpoints."""

    def __init__(self, max_requests: int = 30, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, list[float]] = defaultdict(list)
        self._lock = Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            entries = [t for t in self._hits[key] if t > cutoff]
            if len(entries) >= self.max_requests:
                self._hits[key] = entries
                return False
            entries.append(now)
            self._hits[key] = entries
            return True


auth_rate_limiter = InMemoryRateLimiter(max_requests=30, window_seconds=60)
invite_rate_limiter = InMemoryRateLimiter(max_requests=20, window_seconds=60)
