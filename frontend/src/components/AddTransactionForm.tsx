import { useState, type FormEvent } from "react"
import { Loader2, Plus, Sparkles } from "lucide-react"
import { api, type Transaction } from "@/lib/api"
import { formatPercent, todayIso } from "@/lib/format"
import { usePrediction } from "@/hooks/usePrediction"
import { CategoryBadge, CategorySelect } from "./CategoryBadge"

const inputClass =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"

export function AddTransactionForm({ onAdded }: { onAdded: (tx: Transaction) => void }) {
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [date, setDate] = useState(todayIso())
  const [override, setOverride] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { prediction, loading } = usePrediction(description)

  const category = override ?? prediction?.category ?? null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = Number.parseFloat(amount)
    if (!description.trim() || !(value > 0)) {
      setError("Enter a description and an amount greater than zero.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      // Only send a category the user chose; otherwise the API categorises the final text
      // (the suggestion shown may still be for what was typed a moment ago).
      const tx = await api.createTransaction({ description: description.trim(), amount: value, date, category: override })
      onAdded(tx)
      setDescription("")
      setAmount("")
      setOverride(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem_10rem_auto]">
        <input
          className={inputClass}
          placeholder="Description, e.g. LOBLAWS #1022"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value)
            setOverride(null)
          }}
          aria-label="Description"
        />
        <input
          className={inputClass}
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label="Amount"
        />
        <input className={inputClass} type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add
        </button>
      </div>

      <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm text-slate-500">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {category && (
          <>
            <Sparkles className="h-4 w-4 text-blue-500" />
            <span>{override ? "Category" : "Suggested"}:</span>
            <CategoryBadge category={category} />
            {!override && prediction && (
              <span className="text-xs">
                {prediction.source === "merchant" ? "known merchant" : `${formatPercent(prediction.confidence)} confident`}
              </span>
            )}
            <span className="text-xs">· change:</span>
            <CategorySelect value={category} onChange={setOverride} aria-label="Override category" />
          </>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  )
}
