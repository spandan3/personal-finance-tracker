# FinanceAI: Frontend

React 19 + TypeScript + Vite + Tailwind CSS 4 single-page app for the
FinanceAI expense tracker. See the [main README](../README.md) for the full
project.

```bash
npm install
cp .env.example .env    # optional: VITE_API_URL (default http://localhost:8000)
npm run dev             # http://localhost:5173
npm test                # Vitest (CSV parsing)
npm run lint
npm run build
```

| Route | Page |
|-------|------|
| `/` | Landing page, or the dashboard when signed in |
| `/categorize` | Live categorisation as you type (no sign-in needed) |
| `/import` | Import and review a bank CSV |
| `/login`, `/signup` | Accounts (or use the demo account) |
