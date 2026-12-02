from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .classifier import categories
from .config import CORS_ORIGINS, SEED_DEMO_USER
from .db import SessionLocal, init_db
from .routes import auth, predict, transactions


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    categories()  # load the model once at startup instead of on the first request
    if SEED_DEMO_USER:
        from .demo import seed_demo_user

        with SessionLocal() as db:
            seed_demo_user(db)
    yield


app = FastAPI(
    title="FinanceAI API",
    description="Personal finance tracker with automatic transaction categorisation.",
    version="2.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(predict.router)
app.include_router(transactions.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
