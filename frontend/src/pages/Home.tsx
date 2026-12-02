import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRight, FileSpreadsheet, Loader2, PieChart, Sparkles } from "lucide-react"
import { useAuth } from "@/auth"
import Dashboard from "./Dashboard"

const FEATURES = [
  {
    icon: Sparkles,
    title: "Automatic categories",
    body: "Known merchants are matched instantly; anything else goes to a text classifier trained on transaction descriptions.",
  },
  {
    icon: FileSpreadsheet,
    title: "Import bank CSVs",
    body: "Drop in your bank's export. Columns are detected, every row is categorised, and you review before saving.",
  },
  {
    icon: PieChart,
    title: "See where it goes",
    body: "Spending by category and month, with search, filters, corrections and CSV export.",
  },
]

export default function Home() {
  const { user, loading, loginAsDemo } = useAuth()
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return null
  if (user) return <Dashboard />

  const tryDemo = async () => {
    setStarting(true)
    setError(null)
    try {
      await loginAsDemo()
      navigate("/")
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="py-10 sm:py-16">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          <Sparkles className="h-3.5 w-3.5" /> ML-powered expense tracking
        </span>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Know where your money goes, without tagging every coffee.
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          FinanceAI categorises your transactions automatically, so you can see spending by category and month at a glance.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            onClick={tryDemo}
            disabled={starting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Try the demo account
          </button>
          <Link
            to="/categorize"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700 hover:bg-slate-50"
          >
            Try the categoriser
          </Link>
        </div>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        <p className="mt-4 text-sm text-slate-500">
          Or{" "}
          <Link to="/signup" className="font-medium text-blue-600 hover:underline">
            create an account
          </Link>{" "}
          to track your own spending.
        </p>
      </div>

      <div className="mx-auto mt-16 grid max-w-5xl gap-4 md:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <span className="inline-flex rounded-lg bg-blue-50 p-2 text-blue-600">
              <Icon className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-600">{body}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
