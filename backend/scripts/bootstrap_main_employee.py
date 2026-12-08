"""Interactive local helper to initialize the single main_employee profile.

Reads BOOTSTRAP_SECRET from backend/.env and VITE_FIREBASE_API_KEY from ShiftGuard/.env
in memory without printing secrets, signs into your existing Firebase Auth user (or
accepts a pasted Firebase ID token), and calls POST /api/auth/bootstrap.
"""

import getpass
import json
import sys
from pathlib import Path

import httpx
from dotenv import dotenv_values

BACKEND_DIR = Path(__file__).resolve().parents[1]
FRONTEND_DIR = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402


def _obtain_id_token_with_password(api_key: str) -> str:
    email = input("Firebase Account Email: ").strip()
    password = getpass.getpass("Firebase Account Password (hidden): ")
    if not email or not password:
        raise RuntimeError("Email and password are required.")

    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={api_key}"
    resp = httpx.post(
        url,
        json={"email": email, "password": password, "returnSecureToken": True},
        timeout=20.0,
    )
    if resp.status_code != 200:
        detail = resp.json().get("error", {}).get("message", "Firebase sign-in failed")
        raise RuntimeError(f"Firebase sign-in failed: {detail}")

    id_token = resp.json().get("idToken", "")
    if not id_token:
        raise RuntimeError("Firebase did not return an ID token.")
    return id_token


def main() -> None:
    settings = get_settings()
    bootstrap_secret = settings.BOOTSTRAP_SECRET.strip()
    if not bootstrap_secret:
        print("ERROR: BOOTSTRAP_SECRET is not configured in backend/.env.")
        sys.exit(1)

    fe_env = dotenv_values(FRONTEND_DIR / ".env")
    api_key = (fe_env.get("VITE_FIREBASE_API_KEY") or "").strip()
    base_url = (fe_env.get("VITE_API_BASE_URL") or "http://127.0.0.1:8000").strip().rstrip("/")

    print("=== ShiftGuard Initial Main Employee Bootstrap ===")
    name = input("Full Name (e.g. Sarthak Deshmukh): ").strip()
    department = input("Department [Plant Management]: ").strip() or "Plant Management"
    shift = input("Shift [Shift A (06:00–14:00)]: ").strip() or "Shift A (06:00–14:00)"

    if len(name) < 2:
        print("ERROR: Name must be at least 2 characters.")
        sys.exit(1)

    if api_key:
        id_token = _obtain_id_token_with_password(api_key)
    else:
        print("VITE_FIREBASE_API_KEY not found in ShiftGuard/.env.")
        id_token = getpass.getpass("Paste Firebase ID Token (hidden): ").strip()

    resp = httpx.post(
        f"{base_url}/api/auth/bootstrap",
        headers={
            "Authorization": f"Bearer {id_token}",
            "Content-Type": "application/json",
        },
        json={
            "name": name,
            "department": department,
            "shift": shift,
            "bootstrapSecret": bootstrap_secret,
        },
        timeout=20.0,
    )

    if resp.status_code == 201:
        profile = resp.json()
        print("\nSUCCESS: Main Employee profile created!")
        print(
            json.dumps(
                {
                    "name": profile.get("name"),
                    "email": profile.get("email"),
                    "role": profile.get("role"),
                    "department": profile.get("department"),
                    "shift": profile.get("shift"),
                    "status": profile.get("status"),
                },
                indent=2,
            )
        )
        print("\nYou can now sign in on the ShiftGuard frontend.")
    else:
        print(f"\nFAILED ({resp.status_code}): {resp.text}")
        sys.exit(1)


if __name__ == "__main__":
    main()
