// Parse bank-statement CSVs into transactions, guessing which columns are which.

export interface ParsedRow {
  description: string
  amount: number
  date: string // YYYY-MM-DD
}

export interface ParseResult {
  rows: ParsedRow[]
  skipped: number // income/refund rows and rows that could not be read
  columns: { description: string; amount: string; date: string }
}

/** Split CSV text into rows of fields, handling quoted fields with commas and escaped quotes. */
export function splitCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ",") {
      row.push(field)
      field = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++
      row.push(field)
      if (row.some((f) => f.trim() !== "")) rows.push(row)
      row = []
      field = ""
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f.trim() !== "")) rows.push(row)
  return rows
}

const CANDIDATES = {
  description: ["description", "desc", "details", "merchant", "payee", "name", "memo", "transaction", "narrative"],
  amount: ["amount", "debit", "withdrawal", "withdrawals", "value", "cost", "spent"],
  date: ["date", "transaction date", "posted date", "posting date", "trans date"],
}

function findColumn(headers: string[], names: string[]): number {
  const lower = headers.map((h) => h.trim().toLowerCase())
  for (const name of names) {
    const exact = lower.indexOf(name)
    if (exact >= 0) return exact
  }
  for (const name of names) {
    const partial = lower.findIndex((h) => h.includes(name))
    if (partial >= 0) return partial
  }
  return -1
}

export function parseAmount(raw: string): number | null {
  let s = raw.trim()
  if (!s) return null
  const negative = s.startsWith("-") || (s.startsWith("(") && s.endsWith(")"))
  s = s.replace(/[^0-9.]/g, "")
  const n = Number.parseFloat(s)
  if (!Number.isFinite(n)) return null
  return negative ? -n : n
}

const pad = (n: number) => String(n).padStart(2, "0")

export function parseDate(raw: string): string | null {
  const s = raw.trim()
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/)
  if (m) {
    let [a, b] = [+m[1], +m[2]]
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    if (a > 12) [a, b] = [b, a] // day first (DD/MM/YYYY)
    return `${y}-${pad(a)}-${pad(b)}`
  }
  const t = Date.parse(s)
  if (!Number.isNaN(t)) {
    const d = new Date(t)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  return null
}

export function parseTransactionsCsv(text: string): ParseResult {
  const [header, ...body] = splitCsv(text.replace(/^\uFEFF/, ""))
  if (!header || body.length === 0) throw new Error("The file has no data rows.")

  const di = findColumn(header, CANDIDATES.description)
  const ai = findColumn(header, CANDIDATES.amount)
  const ti = findColumn(header, CANDIDATES.date)
  const missing = [di < 0 && "description", ai < 0 && "amount", ti < 0 && "date"].filter(Boolean)
  if (missing.length) {
    throw new Error(`Couldn't find a ${missing.join(", ")} column. Headers found: ${header.join(", ")}`)
  }

  const parsed = body.map((r) => ({
    description: (r[di] ?? "").trim(),
    amount: parseAmount(r[ai] ?? ""),
    date: parseDate(r[ti] ?? ""),
  }))
  // Bank exports often sign spending negative and income positive. If both signs
  // appear, treat negatives as spending and skip the rest (income, refunds).
  const hasNegative = parsed.some((p) => p.amount !== null && p.amount < 0)
  const hasPositive = parsed.some((p) => p.amount !== null && p.amount > 0)
  const spendingSign = hasNegative && hasPositive ? -1 : hasNegative ? -1 : 1

  const rows: ParsedRow[] = []
  for (const p of parsed) {
    if (!p.description || p.amount === null || !p.date || Math.sign(p.amount) !== spendingSign) continue
    rows.push({ description: p.description, amount: Math.abs(p.amount), date: p.date })
  }
  return {
    rows,
    skipped: body.length - rows.length,
    columns: { description: header[di], amount: header[ai], date: header[ti] },
  }
}

export const SAMPLE_CSV = `Date,Description,Amount
2026-11-01,RENT PAYMENT ONLINE,-1450.00
2026-11-02,LOBLAWS #1022,-86.43
2026-11-03,TIM HORTONS #4412,-4.85
2026-11-03,PRESTO FARE TTC,-3.30
2026-11-05,NETFLIX.COM,-16.49
2026-11-06,SHOPPERS DRUG MART,-23.17
2026-11-08,AMZN MKTP CA,-54.99
2026-11-10,PAYROLL DEPOSIT,2450.00
2026-11-12,UBER *TRIP,-18.20
2026-11-14,weekly farmers market,-32.00
2026-11-15,ROGERS WIRELESS,-65.00
2026-11-18,CINEPLEX ENTERTAINMENT,-28.50
2026-11-20,yoga class drop-in,-22.00
`
