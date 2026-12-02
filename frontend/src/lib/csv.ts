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

const DESCRIPTION_NAMES = ["description", "desc", "details", "merchant", "payee", "name", "memo", "transaction", "narrative"]
const DATE_NAMES = ["date", "transaction date", "posted date", "posting date", "trans date"]
const AMOUNT_NAMES = ["amount", "value", "cost", "spent", "cad$", "usd$", "$"]
const DEBIT_NAMES = ["debit", "withdrawal", "withdrawals", "money out", "paid out"]

function findColumn(headers: string[], names: string[], avoid: RegExp | null = null): number {
  const lower = headers.map((h) => h.trim().toLowerCase())
  for (const name of names) {
    const exact = lower.indexOf(name)
    if (exact >= 0) return exact
  }
  for (const name of names) {
    const partial = lower.findIndex((h) => h.includes(name) && !(avoid && avoid.test(h)))
    if (partial >= 0) return partial
  }
  return -1
}

/**
 * Parse an amount as written in bank exports: "$1,234.50", "-12.00", "(45.10)",
 * "12.00-", "12.00 DR", "1.234,56" (decimal comma) or "−12" (Unicode minus).
 */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/−/g, "-")
  if (!s) return null
  const negative =
    /^-|^\(.*\)$|^[^\d]*-\s*\d|-$|\bdr\.?$/i.test(s) // leading/trailing minus, parentheses, "$-12", "DR"
  s = s.replace(/\b(dr|cr)\.?$/i, "").replace(/[^0-9.,]/g, "")
  const lastComma = s.lastIndexOf(",")
  const lastDot = s.lastIndexOf(".")
  if (lastComma > lastDot && /^\d{1,2}$/.test(s.slice(lastComma + 1))) {
    s = s.replace(/\./g, "").replace(",", ".") // "1.234,56" -> "1234.56"
  } else {
    s = s.replace(/,/g, "")
  }
  if (!/\d/.test(s)) return null
  const n = Number.parseFloat(s)
  if (!Number.isFinite(n)) return null
  return negative ? -n : n
}

const pad = (n: number) => String(n).padStart(2, "0")

function validIso(y: number, m: number, d: number): string | null {
  const date = new Date(y, m - 1, d)
  if (y < 1970 || date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * Parse a date. Numeric "a/b/yyyy" dates are month-first unless `dayFirst` is set;
 * `parseTransactionsCsv` decides that once per file so every row is read the same way.
 */
export function parseDate(raw: string, dayFirst = false): string | null {
  const s = raw.trim()
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[ T])/)
  if (m) return validIso(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    return dayFirst ? validIso(y, +m[2], +m[1]) : validIso(y, +m[1], +m[2])
  }
  if (/[a-z]/i.test(s)) {
    // "Nov 3, 2026", "3 Nov 2026"
    const t = Date.parse(s)
    if (!Number.isNaN(t)) {
      const d = new Date(t)
      return validIso(d.getFullYear(), d.getMonth() + 1, d.getDate())
    }
  }
  return null
}

/** True if any numeric a/b/yyyy date has a first part above 12, i.e. the file is day-first. */
function looksDayFirst(values: string[]): boolean {
  return values.some((v) => {
    const m = v.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}$/)
    return !!m && +m[1] > 12
  })
}

const INCOME_HINT = /payment.*thank|thank you|payroll|deposit|salary|refund|e-?transfer from|interest paid/i

export function parseTransactionsCsv(text: string): ParseResult {
  const [header, ...body] = splitCsv(text.replace(/^\uFEFF/, ""))
  if (!header || body.length === 0) throw new Error("The file has no data rows.")

  const di = findColumn(header, DESCRIPTION_NAMES)
  const ti = findColumn(header, DATE_NAMES)
  // Prefer a single signed amount column; otherwise use a debit/withdrawal column.
  // Never pick a column that is about credits.
  let ai = findColumn(header, AMOUNT_NAMES, /credit|deposit|balance/i)
  let debitOnly = false
  if (ai < 0) {
    ai = findColumn(header, DEBIT_NAMES)
    debitOnly = ai >= 0
  }
  const missing = [di < 0 && "description", ai < 0 && "amount", ti < 0 && "date"].filter(Boolean)
  if (missing.length) {
    throw new Error(`Couldn't find a ${missing.join(", ")} column. Headers found: ${header.join(", ")}`)
  }

  const dayFirst = looksDayFirst(body.map((r) => r[ti] ?? ""))
  const parsed = body.map((r) => ({
    description: (r[di] ?? "").trim(),
    amount: parseAmount(r[ai] ?? ""),
    date: parseDate(r[ti] ?? "", dayFirst),
  }))

  // Which sign means spending? Bank accounts usually show purchases as negative,
  // credit cards as positive (with payments negative). Purchases far outnumber
  // payments and pay cheques, so use the more common sign, then break ties with
  // descriptions that look like income or card payments.
  let spendingSign = 1
  if (!debitOnly) {
    const signed = parsed.filter((p) => p.amount !== null && p.amount !== 0)
    const neg = signed.filter((p) => p.amount! < 0)
    const pos = signed.filter((p) => p.amount! > 0)
    const incomeLike = (rows: typeof signed) => rows.filter((p) => INCOME_HINT.test(p.description)).length
    if (neg.length > pos.length) spendingSign = -1
    else if (neg.length === pos.length && neg.length > 0) spendingSign = incomeLike(pos) >= incomeLike(neg) ? -1 : 1
  }

  const rows: ParsedRow[] = []
  for (const p of parsed) {
    if (!p.description || p.amount === null || p.amount === 0 || !p.date) continue
    if (Math.sign(p.amount) !== spendingSign) continue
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
