import { describe, expect, it } from "vitest"
import { parseAmount, parseDate, parseTransactionsCsv, SAMPLE_CSV, splitCsv } from "./csv"

describe("splitCsv", () => {
  it("handles quoted commas, escaped quotes and CRLF", () => {
    expect(splitCsv('a,"b, c","say ""hi"""\r\n1,2,3\r\n')).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "2", "3"],
    ])
  })
})

describe("parseAmount / parseDate", () => {
  it("reads currency formats", () => {
    expect(parseAmount("$1,234.50")).toBe(1234.5)
    expect(parseAmount("-12.00")).toBe(-12)
    expect(parseAmount("(45.10)")).toBe(-45.1)
    expect(parseAmount("")).toBeNull()
  })
  it("reads common date formats", () => {
    expect(parseDate("2026-11-03")).toBe("2026-11-03")
    expect(parseDate("11/03/2026")).toBe("2026-11-03")
    expect(parseDate("25/12/2026")).toBe("2026-12-25")
    expect(parseDate("2026/1/5")).toBe("2026-01-05")
  })
})

describe("parseTransactionsCsv", () => {
  it("keeps spending and skips income when both signs appear", () => {
    const result = parseTransactionsCsv(SAMPLE_CSV)
    expect(result.rows).toHaveLength(12)
    expect(result.skipped).toBe(1)
    expect(result.rows[0]).toEqual({ description: "RENT PAYMENT ONLINE", amount: 1450, date: "2026-11-01" })
  })

  it("detects differently named columns", () => {
    const csv = "Posted Date,Payee,Debit\n2026-10-01,Loblaws,25.00\n"
    const result = parseTransactionsCsv(csv)
    expect(result.columns).toEqual({ description: "Payee", amount: "Debit", date: "Posted Date" })
    expect(result.rows).toEqual([{ description: "Loblaws", amount: 25, date: "2026-10-01" }])
  })

  it("explains missing columns", () => {
    expect(() => parseTransactionsCsv("foo,bar\n1,2\n")).toThrow(/description, amount, date/)
  })
})
