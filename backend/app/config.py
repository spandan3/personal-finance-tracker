"""Settings, read from environment variables (and a .env file if present)."""

import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_DIR / ".env")

# SQLite by default, so the app runs with zero setup. Set DATABASE_URL to use Postgres
# (e.g. Supabase: postgresql://user:pass@host:5432/postgres).
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BACKEND_DIR / 'finance.db'}")
if DATABASE_URL.startswith("postgres://"):  # Heroku/Render style URLs
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

# Used to sign login tokens. A random key is fine locally but logs everyone out on
# restart, so set a fixed SECRET_KEY in production.
SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_urlsafe(32)
TOKEN_TTL_HOURS = int(os.getenv("TOKEN_TTL_HOURS", "168"))

CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]

# Creates demo@financeai.app / demo1234 with sample transactions on startup.
SEED_DEMO_USER = os.getenv("SEED_DEMO_USER", "true").lower() in {"1", "true", "yes"}
DEMO_EMAIL = "demo@financeai.app"
DEMO_PASSWORD = "demo1234"
