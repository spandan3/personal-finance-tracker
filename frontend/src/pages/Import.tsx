import { useRef, useState, type DragEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Loader2, Upload, X } from "lucide-react"
import { useAuth } from "@/auth"
import { api, type Prediction } from "@/lib/api"
import { parseTransactionsCsv, SAMPLE_CSV, type ParsedRow } from "@/lib/csv"
import { categoryStyle } from "@/lib/categories"
import { formatDate, formatMoney, formatPercent } from "@/lib/format"
import { CategorySelect } from "@/components/CategoryBadge"
import { cn } from "@/lib/utils"

interface ReviewRow extends ParsedRow {
  prediction: Prediction
  category: string
  include: boolean
}

export default function Import() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<ReviewRow[]>([])
  const [info, setInfo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<"parsing" | "saving" | null>(null)
  const [dragging, setDragging] = useState(false)
  const [onlyFlagged, setOnlyFlagged] = useState(false)

  const loadText = async (text: string, name: string) => {
    setError(null)
    setInfo(null)
    setRows([])
    setFileName(name)
    setBusy("parsing")
    try {
      const parsed = parseTransactionsCsv(text)
      if (parsed.rows.length === 0) throw new Error("No spending rows found in this file.")
      const predictions = await api.classify(parsed.rows.map((r) => r.description))
      setRows(parsed.rows.map((r, i) => ({ ...r, prediction: predictions[i], category: predictions[i].category, include: true })))
      const c = parsed.columns
      setInfo(
        `Read ${parsed.rows.length} transactions using columns "${c.date}", "${c.description}" and "${c.amount}".` +
          (parsed.skipped
            ? ` Skipped ${parsed.skipped} ${parsed.skipped === 1 ? "row" : "rows"} (income, refunds or unreadable).`
            : ""),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const loadFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please choose a .csv file.")
      return
    }
    loadText(await file.text(), file.name)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) loadFile(file)
  }

  const update = (i: number, changes: Partial<ReviewRow>) =>
    setRows((all) => all.map((r, j) => (j === i ? { ...r, ...changes } : r)))

  const selected = rows.filter((r) => r.include)
  const flagged = rows.filter((r) => r.prediction.needs_review).length
  const total = selected.reduce((s, r) => s + r.amount, 0)

  const save = async () => {
    setBusy("saving")
    setError(null)
    try {
      await api.importTransactions(
        selected.map(({ description, amount, date, category }) => ({ description, amount, date, category })),
      )
      navigate("/")
    } catch (e) {
      setError((e as Error).message)
      setBusy(null)
    }
  }

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: "text/csv" }))
    Object.assign(document.createElement("a"), { href: url, download: "sample-transactions.csv" }).click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Import a bank CSV</h1>
        <p className="text-sm text-slate-500">
          Upload your bank's export. Every row is categorised, and you can review it before anything is saved.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "rounded-xl border-2 border-dashed bg-white p-8 text-center transition-colors",
          dragging ? "border-blue-500 bg-blue-50" : "border-slate-300",
        )}
      >
        <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-400" />
        <p className="mt-3 font-medium text-slate-900">{fileName ?? "Drag a CSV file here"}</p>
        <p className="mt-1 text-sm text-slate-500">
          Needs date, description and amount columns (most bank exports work as-is).
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => fileInput.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Upload className="h-4 w-4" /> Choose file
          </button>
          <button
            onClick={() => loadText(SAMPLE_CSV, "sample-transactions.csv")}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Use sample data
          </button>
          <button onClick={downloadSample} className="px-2 py-2 text-sm text-blue-600 hover:underline">
            Download sample CSV
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) loadFile(f)
            e.target.value = ""
          }}
        />
      </div>

      {busy === "parsing" && (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Categorising…
        </p>
      )}
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {info && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {info}
        </div>
      )}

      {rows.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">Review</h2>
              <p className="text-sm text-slate-500">
                {selected.length} selected · {formatMoney(total)}
                {flagged > 0 && (
                  <span className="ml-2 inline-flex items-center gap-1 text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" /> {flagged} low-confidence
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {flagged > 0 && (
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} />
                  Only show flagged
                </label>
              )}
              <button
                onClick={() => {
                  setRows([])
                  setFileName(null)
                  setInfo(null)
                }}
                className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" /> Clear
              </button>
              {user ? (
                <button
                  onClick={save}
                  disabled={busy === "saving" || selected.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {busy === "saving" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save {selected.length} transactions
                </button>
              ) : (
                <Link to="/login" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                  Sign in to save
                </Link>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="w-10 px-5 py-3" />
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Description</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Confidence</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) =>
                  onlyFlagged && !r.prediction.needs_review ? null : (
                    <tr key={i} className={cn(!r.include && "opacity-40", r.prediction.needs_review && "bg-amber-50/50")}>
                      <td className="px-5 py-2.5">
                        <input
                          type="checkbox"
                          checked={r.include}
                          onChange={(e) => update(i, { include: e.target.checked })}
                          aria-label={`Include ${r.description}`}
                        />
                      </td>
                      <td className="px-5 py-2.5 whitespace-nowrap text-slate-500">{formatDate(r.date)}</td>
                      <td className="px-5 py-2.5 font-medium text-slate-900">{r.description}</td>
                      <td className="px-5 py-2.5">
                        <CategorySelect value={r.category} onChange={(c) => update(i, { category: c })} />
                      </td>
                      <td className="px-5 py-2.5 text-slate-500">
                        {r.prediction.source === "merchant" ? (
                          "Known merchant"
                        ) : (
                          <span className={cn(r.prediction.needs_review && "font-medium text-amber-700")}>
                            {formatPercent(r.prediction.confidence)}
                            {r.category !== r.prediction.category && ` (was ${categoryStyle(r.prediction.category).label})`}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-right font-medium whitespace-nowrap">{formatMoney(r.amount)}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
