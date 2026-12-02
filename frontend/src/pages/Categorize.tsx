import { useState } from "react"
import { Link } from "react-router-dom"
import { AlertTriangle, BookOpen, Cpu, Loader2 } from "lucide-react"
import { useAuth } from "@/auth"
import { categoryStyle } from "@/lib/categories"
import { formatPercent } from "@/lib/format"
import { usePrediction } from "@/hooks/usePrediction"
import { CategoryBadge } from "@/components/CategoryBadge"
import { AddTransactionForm } from "@/components/AddTransactionForm"

const EXAMPLES = ["TIM HORTONS #4412", "PETRO-CANADA 0332", "weekly farmers market", "SQ *BLUE BOTTLE COFFEE", "yoga class", "AMZN MKTP CA"]

export default function Categorize() {
  const { user } = useAuth()
  const [text, setText] = useState("")
  const [saved, setSaved] = useState<string | null>(null)
  const { prediction, loading, error } = usePrediction(text, 200)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Categorize a transaction</h1>
        <p className="text-sm text-slate-500">
          Type anything you might see on a bank statement and watch the category update as you type.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. UBER *TRIP or dentist cleaning"
          className="w-full rounded-lg border border-slate-200 px-4 py-3 text-lg shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          aria-label="Transaction description"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => setText(ex)}
              className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:border-blue-300 hover:text-blue-700"
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="mt-6 min-h-40">
          {loading && !prediction && <Loader2 className="h-5 w-5 animate-spin text-slate-400" />}
          {error && <p className="text-sm text-red-600">{error}</p>}
          {!text.trim() && <p className="text-sm text-slate-400">The prediction appears here.</p>}
          {prediction && text.trim() && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <CategoryBadge category={prediction.category} className="px-3 py-1 text-sm" />
                <span className="inline-flex items-center gap-1.5 text-sm text-slate-500">
                  {prediction.source === "merchant" ? (
                    <>
                      <BookOpen className="h-4 w-4" /> Matched a known merchant
                    </>
                  ) : (
                    <>
                      <Cpu className="h-4 w-4" /> Model prediction · {formatPercent(prediction.confidence)} confident
                    </>
                  )}
                </span>
              </div>
              {prediction.needs_review && (
                <p className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <AlertTriangle className="h-4 w-4" /> Low confidence: this one would be flagged for review on import.
                </p>
              )}
              {prediction.source === "model" && (
                <div className="space-y-2">
                  {prediction.alternatives.map((a) => (
                    <div key={a.category} className="flex items-center gap-3 text-sm">
                      <span className="w-28 text-slate-600">{categoryStyle(a.category).label}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${a.confidence * 100}%`, background: categoryStyle(a.category).color }}
                        />
                      </div>
                      <span className="w-10 text-right text-slate-500">{formatPercent(a.confidence)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-semibold text-slate-900">Save it to your account</h2>
        {user ? (
          <>
            <AddTransactionForm onAdded={(tx) => setSaved(`Saved "${tx.description}" as ${categoryStyle(tx.category).label}.`)} />
            {saved && (
              <p className="mt-2 text-sm text-emerald-700">
                {saved}{" "}
                <Link to="/" className="font-medium underline">
                  View dashboard
                </Link>
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-600">
            <Link to="/login" className="font-medium text-blue-600 hover:underline">
              Sign in
            </Link>{" "}
            or try the demo account to save transactions and see them on your dashboard.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
        <h2 className="mb-2 font-semibold text-slate-900">How it works</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>The description is cleaned up: lower-cased, with store numbers, IDs and symbols removed.</li>
          <li>Well-known merchants (Loblaws, Petro-Canada, Netflix...) are matched by keyword.</li>
          <li>
            Anything else goes to a TF-IDF + logistic regression model over word and character n-grams, which copes with
            abbreviations and typos.
          </li>
          <li>Predictions under 50% confidence are flagged so you can review them.</li>
        </ol>
      </section>
    </div>
  )
}
