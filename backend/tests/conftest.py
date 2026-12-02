import os

# Each test run uses a throwaway SQLite database and no demo seeding.
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SEED_DEMO_USER"] = "false"
os.environ["SECRET_KEY"] = "test-secret"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import db as db_module  # noqa: E402

# One shared in-memory connection so every session sees the same tables.
db_module.engine = db_module.create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
db_module.SessionLocal.configure(bind=db_module.engine)

from app.main import app  # noqa: E402


@pytest.fixture
def client():
    db_module.Base.metadata.drop_all(db_module.engine)
    with TestClient(app) as c:
        yield c


@pytest.fixture
def auth(client):
    r = client.post("/api/auth/signup", json={"email": "alex@example.com", "password": "secret123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}
