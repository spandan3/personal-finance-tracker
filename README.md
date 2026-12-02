# 💸 FinanceAI: Personal Finance Tracker

A full-stack expense tracker that **categorises transactions automatically**.
Add a transaction or import your bank's CSV export, and every row is labelled
(food, transportation, housing...) by a merchant-keyword layer plus a text
classifier. The dashboard then shows where the money goes.

![Dashboard](docs/screenshots/dashboard.png)

## Features

- **Automatic categorisation:** well-known merchants ("LOBLAWS #1022",
  "PETRO-CANADA", "NETFLIX.COM") are matched by keyword. Everything else goes to
  a TF-IDF + logistic regression model that copes with messy bank-statement text.
  Predictions under 50% confidence are flagged for review.
- **CSV import:** drag in a bank export. Date/description/amount columns are
  detected, income and refunds are skipped, and every row is categorised. You
  review and correct the rows, then save them in one go.
- **Dashboard:** spending by category and by month for any period, plus search,
  filters, inline category corrections (the model's original guess is kept),
  delete and CSV export.
- **Accounts:** email/password sign-up, or one click into a demo account with six
  months of sample data.
- **Runs anywhere:** SQLite and a 170 KB model by default, with no external
  services needed. Point `DATABASE_URL` at Postgres for production.

| Categorise as you type | Import and review a bank CSV |
|---|---|
| ![Categorize](docs/screenshots/categorize.png) | ![Import](docs/screenshots/import.png) |

## Run it locally

Requirements: Python 3.11+ and Node 20.19+.

```bash
git clone https://github.com/spandan3/personal-finance-tracker.git
cd personal-finance-tracker/backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload      # http://localhost:8000 (API docs at /docs)
```

```bash
# second terminal
cd frontend
npm install
npm run dev                        # http://localhost:5173
```

Click **Try the demo account** (`demo@financeai.app` / `demo1234`; it's shared and
resets daily) or create your own account. Data is stored in `backend/finance.db`. Optional settings
(Postgres URL, token secret, CORS origins) are listed in
[`backend/.env.example`](backend/.env.example).

## How the categoriser works

```
"SQ *BLUE BOTTLE COFFEE #12"
        │  normalise: lower-case, drop store numbers / IDs / symbols
        ▼
"sq blue bottle coffee"
        │  1. merchant keywords (~200 curated, longest match wins) ──► food (known merchant)
        │  2. otherwise: TF-IDF word 1–2-grams + char 2–5-grams
        ▼     → logistic regression → class probabilities
   category + confidence (+ top alternatives)
```

- **Training data:** 2,632 labelled expenses across 7 categories, plus ~150
  hand-written bank-statement strings (`backend/ml/extra_examples.csv`) so the
  model sees realistic merchant text.
- **Honest evaluation:** the base dataset repeats only 175 distinct
  descriptions, so a random train/test split would mostly measure memorisation.
  `ml/train.py` uses GroupKFold grouped by description, so the scores below are
  for descriptions the model **never saw**:

  | | Unseen-description accuracy | Macro F1 |
  |---|---:|---:|
  | Text model alone (7 classes, chance ≈ 14%) | 61% | 0.62 |

  The keyword layer handles common merchants deterministically and isn't
  included in that number. The model is the
  fallback for everything else, which is why low-confidence predictions are
  surfaced for review instead of being trusted blindly.
- The previous version used a 127 MB fastai/PyTorch model that needed ~1 GB of
  RAM to serve. The scikit-learn pipeline is 170 KB and loads in milliseconds.

Retrain after editing the data:

```bash
cd backend
pip install -r requirements-dev.txt
python -m ml.train                 # writes ml/model.joblib and ml/metrics.json
```

## API

| Endpoint | Auth | Description |
|----------|:---:|-------------|
| `POST /api/auth/signup`, `POST /api/auth/login` | | Create an account / sign in (returns a JWT) |
| `GET /api/auth/me` | ✓ | Current user |
| `POST /api/predict` | | Categorise one description |
| `POST /api/classify` | | Categorise many descriptions (CSV import) |
| `GET /api/categories` | | Category list |
| `GET /api/transactions` | ✓ | List, with `start`, `end`, `category`, `q` filters |
| `POST /api/transactions` | ✓ | Add (category optional: the model fills it in) |
| `POST /api/transactions/bulk` | ✓ | Add many |
| `PATCH /api/transactions/{id}` / `DELETE` | ✓ | Correct or remove |
| `GET /api/transactions/export` | ✓ | CSV export |
| `GET /api/summary` | ✓ | Totals, per-category and per-month spending |

## Development

```bash
# backend (from backend/, with requirements-dev.txt installed)
pytest && ruff check .
```

```bash
# frontend (from frontend/)
npm test && npm run lint && npm run build
```

CI runs both on pushes to `main` and on pull requests.

```
backend/
  app/            FastAPI app: routes, auth, models, classifier, demo data
  ml/             training data, train.py, model.joblib, metrics.json
  tests/
frontend/
  src/pages/      Home (landing / dashboard), Categorize, Import, Auth
  src/lib/        API client, CSV parsing, formatting
docs/screenshots/
```

## Deploying

- **Backend** (Render, Railway, Fly...): `backend/Procfile` runs
  `uvicorn app.main:app`. Set `DATABASE_URL` (Postgres), `SECRET_KEY` and
  `CORS_ORIGINS`. Set `SEED_DEMO_USER=false` if you don't want a public demo account.
- **Frontend** (Vercel/Netlify): build `frontend/` with `VITE_API_URL` pointing
  at the backend. `vercel.json` handles client-side routes.

## Tech stack

**Backend:** FastAPI, SQLAlchemy, SQLite/Postgres, PyJWT · **ML:** scikit-learn
(TF-IDF, logistic regression), pandas · **Frontend:** React 19, TypeScript,
Vite, Tailwind CSS 4, Recharts, Vitest
