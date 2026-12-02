"""Settings, read from environment variables (and a .env file if present)."""

import logging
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


def _secret_key() -> str:
    """
    Key used to sign login tokens. Set SECRET_KEY in production. Without it, a key is
    generated once and kept in backend/.secret_key, so tokens survive restarts and are
    shared by every worker process on this machine.
    """
    if key := os.getenv("SECRET_KEY"):
        return key
    path = BACKEND_DIR / ".secret_key"
    try:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(secrets.token_urlsafe(48))
        logging.getLogger("financeai").warning("SECRET_KEY not set; generated one in %s", path)
    except FileExistsError:
        pass
    return path.read_text().strip()


SECRET_KEY = _secret_key()
TOKEN_TTL_HOURS = int(os.getenv("TOKEN_TTL_HOURS", "168"))

CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]

# Creates demo@financeai.app / demo1234 with sample transactions on startup.
SEED_DEMO_USER = os.getenv("SEED_DEMO_USER", "true").lower() in {"1", "true", "yes"}
DEMO_EMAIL = "demo@financeai.app"
DEMO_PASSWORD = "demo1234"
