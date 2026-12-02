import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { CalendarRange, Download, Loader2, Receipt, Search, Tag, Trash2, Upload, Wallet } from "lucide-react"
import { api, type Summary, type Transaction } from "@/lib/api"
import { categoryStyle, CATEGORIES } from "@/lib/categories"
import { formatDate, formatMoney, formatMonth, monthsAgoIso } from "@/lib/format"
import { useAuth } from "@/auth"
import { StatCard } from "@/components/StatCard"
import { CategoryBadge, CategorySelect } from "@/components/CategoryBadge"
import { AddTransactionForm } from "@/components/AddTransactionForm"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 25

const PERIODS = [
  { key: "1", label: "This month", start: () => monthsAgoIso(0) },
  { key: "3", label: "3 months", start: () => monthsAgoIso(2) },
  { key: "6", label: "6 months", start: () => monthsAgoIso(5) },
  { key: "all", label: "All time", start: () => undefined },
] as const

type PeriodKey = (typeof PERIODS)[number]["key"]

export default function Dashboard() {
  const { user } = useAuth()
  const [period, setPeriod] = useState<PeriodKey>("6")
  const [summary, setSummary] = useState<Summary | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [search, setSearch] = useState("")
  const [shown, setShown] = useState(PAGE_SIZE)
  const [categoryFilter, setCategoryFilter] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const start = PERIODS.find((p) => p.key === period)!.start()
  const latestRequest = useRef(0)

  const load = useCallback(async () => {
    // Ignore responses from an older period if the user has switched since.
    const id = ++latestRequest.current
    setError(null)
    try {
      const [s, t] = await Promise.all([api.summary({ start }), api.transactions({ start })])
      if (id !== latestRequest.current) return
      setSummary(s)
      setTransactions(t)
      setShown(PAGE_SIZE)
    } catch (e) {
      if (id === latestRequest.current) setError((e as Error).message)
    } finally {
      if (id === latestRequest.current) setLoading(false)
    }
  }, [start])

  const refreshSummary = () =>
    api
      .summary({ start })
      .then(setSummary)
      .catch((e: Error) => setError(e.message))

  useEffect(() => {
    load()
  }, [load])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter(
      (t) => (!categoryFilter || t.category === categoryFilter) && (!q || t.description.toLowerCase().includes(q)),
    )
  }, [transactions, search, categoryFilter])

  const changeCategory = async (tx: Transaction, category: string) => {
    setTransactions((all) => all.map((t) => (t.id === tx.id ? { ...t, category } : t)))
    try {
      await api.updateTransaction(tx.id, { category })
      await refreshSummary()
    } catch (e) {
      setError((e as Error).message)
      load()
    }
  }

  const remove = async (tx: Transaction) => {
    if (!window.confirm(`Delete "${tx.description}"?`)) return
    setTransactions((all) => all.filter((t) => t.id !== tx.id))
    try {
      await api.deleteTransaction(tx.id)
      await refreshSummary()
    } catch (e) {
      setError((e as Error).message)
      load()
    }
  }

  const exportCsv = async () => {
    let csv: string
    try {
      csv = await api.exportCsv({ start })
    } catch (e) {
      setError((e as Error).message)
      return
    }
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    const a = Object.assign(document.createElement("a"), { href: url, download: "transactions.csv" })
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  const pieData = (summary?.by_category ?? []).map((c) => ({ ...c, name: categoryStyle(c.category).label }))
  const corrected = transactions.filter((t) => t.category !== t.predicted_category).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Spending overview</h1>
          <p className="text-sm text-slate-500">
            {user?.is_demo
              ? "You're exploring the shared demo account. It resets daily."
              : "Your categorised spending."}
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                period === p.key ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total spent" value={formatMoney(summary?.total_spent ?? 0)} icon={Wallet} />
        <StatCard
          label="Transactions"
          value={String(summary?.transaction_count ?? 0)}
          hint={corrected ? `${corrected} re-categorised by you` : undefined}
          icon={Receipt}
        />
        <StatCard label="Average transaction" value={formatMoney(summary?.average_transaction ?? 0)} icon={CalendarRange} />
        <StatCard
          label="Top category"
          value={summary?.top_category ? categoryStyle(summary.top_category).label : "—"}
          hint={summary?.by_category[0] ? `${formatMoney(summary.by_category[0].total)} spent` : undefined}
          icon={Tag}
        />
      </div>

      {summary && summary.transaction_count === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-4 lg:grid-cols-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <h2 className="font-semibold text-slate-900">By category</h2>
            <div className="mt-2 flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
              <div className="h-52 w-52 shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pieData} dataKey="total" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                      {pieData.map((d) => (
                        <Cell key={d.category} fill={categoryStyle(d.category).color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatMoney(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="w-full space-y-2 text-sm">
                {pieData.map((d) => (
                  <li key={d.category} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-slate-600">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: categoryStyle(d.category).color }} />
                      {d.name}
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatMoney(d.total)}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        {Math.round((d.total / (summary?.total_spent || 1)) * 100)}%
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
            <h2 className="font-semibold text-slate-900">By month</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <BarChart data={summary?.by_month ?? []} margin={{ left: 8, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" tickFormatter={(m) => formatMonth(m)} tickLine={false} axisLine={false} />
                  <YAxis
                    tickFormatter={(v: number) => (v >= 1000 ? `$${Math.round(v / 100) / 10}k` : `$${v}`)}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip formatter={(v: number) => formatMoney(v)} labelFormatter={(m) => formatMonth(String(m), true)} />
                  <Bar dataKey="total" name="Spent" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-slate-900">Add a transaction</h2>
        <AddTransactionForm
          onAdded={(tx) => {
            setTransactions((all) => [tx, ...all].sort((a, b) => b.date.localeCompare(a.date)))
            refreshSummary()
          }}
        />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
          <h2 className="font-semibold text-slate-900">
            Transactions <span className="text-sm font-normal text-slate-400">({visible.length})</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <label className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setShown(PAGE_SIZE)
                }}
                placeholder="Search"
                className="w-44 rounded-md border border-slate-200 py-2 pr-3 pl-8 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2 py-2 text-sm"
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryStyle(c).label}
                </option>
              ))}
            </select>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" /> Export
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Description</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 text-right font-medium">Amount</th>
                <th className="w-12 px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.slice(0, shown).map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 whitespace-nowrap text-slate-500">{formatDate(t.date)}</td>
                  <td className="px-5 py-3 font-medium text-slate-900">{t.description}</td>
                  <td className="px-5 py-3">
                    <CategorySelect value={t.category} onChange={(c) => changeCategory(t, c)} />
                    {t.category !== t.predicted_category && (
                      <span className="ml-2 text-xs text-slate-400" title="The model's original suggestion">
                        was {categoryStyle(t.predicted_category).label}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right font-medium whitespace-nowrap text-slate-900">
                    {formatMoney(t.amount)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => remove(t)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Delete ${t.description}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    No transactions match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {visible.length > shown && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
              <span>
                Showing {shown} of {visible.length}
              </span>
              <button
                onClick={() => setShown((n) => n + PAGE_SIZE * 2)}
                className="rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
              >
                Show more
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <CategoryBadge category="food" className="mb-3" />
      <h2 className="text-lg font-semibold text-slate-900">No transactions in this period</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
        Add one below, or import a CSV export from your bank and FinanceAI will categorise every row.
      </p>
      <Link
        to="/import"
        className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
      >
        <Upload className="h-4 w-4" /> Import CSV
      </Link>
    </div>
  )
}
