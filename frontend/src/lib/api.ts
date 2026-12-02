// Typed client for the FinanceAI backend.

const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/$/, "")
const TOKEN_KEY = "financeai_token"

export interface User {
  id: number
  email: string
  is_demo: boolean
}

export interface Prediction {
  category: string
  confidence: number
  source: "merchant" | "model"
  needs_review: boolean
  alternatives: { category: string; confidence: number }[]
}

export interface Transaction {
  id: number
  description: string
  amount: number
  date: string
  category: string
  predicted_category: string
  confidence: number
}

export interface NewTransaction {
  description: string
  amount: number
  date: string
  category?: string | null
}

export interface Summary {
  total_spent: number
  transaction_count: number
  average_transaction: number
  top_category: string | null
  by_category: { category: string; total: number; count: number }[]
  by_month: { month: string; total: number }[]
  start: string | null
  end: string | null
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (token: string | null) => {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* storage unavailable (private mode) */
    }
  },
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get()
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiError(0, `Can't reach the API at ${BASE_URL}. Is the backend running?`)
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const detail = Array.isArray(body.detail) ? body.detail.map((d: { msg: string }) => d.msg).join(", ") : body.detail
    throw new ApiError(res.status, detail || `Request failed (${res.status})`)
  }
  if (res.status === 204) return undefined as T
  const type = res.headers.get("content-type") ?? ""
  return (type.includes("application/json") ? res.json() : res.text()) as Promise<T>
}

const query = (params: Record<string, string | undefined>) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][])
  return qs.toString() ? `?${qs}` : ""
}

export const api = {
  signup: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>("/api/auth/me"),

  categories: () => request<string[]>("/api/categories"),
  predict: (description: string) =>
    request<Prediction>("/api/predict", { method: "POST", body: JSON.stringify({ description }) }),
  classify: (descriptions: string[]) =>
    request<Prediction[]>("/api/classify", { method: "POST", body: JSON.stringify({ descriptions }) }),

  transactions: (params: { start?: string; end?: string; category?: string; q?: string } = {}) =>
    request<Transaction[]>(`/api/transactions${query(params)}`),
  createTransaction: (tx: NewTransaction) =>
    request<Transaction>("/api/transactions", { method: "POST", body: JSON.stringify(tx) }),
  importTransactions: (transactions: NewTransaction[]) =>
    request<Transaction[]>("/api/transactions/bulk", { method: "POST", body: JSON.stringify({ transactions }) }),
  updateTransaction: (id: number, changes: Partial<NewTransaction>) =>
    request<Transaction>(`/api/transactions/${id}`, { method: "PATCH", body: JSON.stringify(changes) }),
  deleteTransaction: (id: number) => request<void>(`/api/transactions/${id}`, { method: "DELETE" }),
  exportCsv: (params: { start?: string; end?: string } = {}) =>
    request<string>(`/api/transactions/export${query(params)}`),
  summary: (params: { start?: string; end?: string } = {}) => request<Summary>(`/api/summary${query(params)}`),
}

export const DEMO_ACCOUNT = { email: "demo@financeai.app", password: "demo1234" }
