const currency = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" })

export const formatMoney = (value: number) => currency.format(value)

export const formatPercent = (value: number) => `${Math.round(value * 100)}%`

/** "2026-11-03" -> "Nov 3, 2026" without timezone shifts. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" })
}

/** "2026-11" -> "Nov" (or "Nov 2026" when long). */
export function formatMonth(ym: string, long = false): string {
  const [y, m] = ym.split("-").map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString("en-CA", long ? { month: "long", year: "numeric" } : { month: "short" })
}

export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** ISO date `months` months before today (first day of that month). */
export function monthsAgoIso(months: number): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - months)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`
}
