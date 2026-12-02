import { useEffect, useState } from "react"
import { api, type Prediction } from "@/lib/api"

/** Debounced live prediction for a description as the user types. */
export function usePrediction(description: string, delayMs = 300) {
  const [prediction, setPrediction] = useState<Prediction | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const text = description.trim()
    if (text.length < 2) {
      setPrediction(null)
      setError(null)
      setLoading(false)
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      setLoading(true)
      api
        .predict(text)
        .then((p) => !cancelled && (setPrediction(p), setError(null)))
        .catch((e: Error) => !cancelled && setError(e.message))
        .finally(() => !cancelled && setLoading(false))
    }, delayMs)
    return () => {
      cancelled = true
      clearTimeout(timer)
      setLoading(false)
    }
  }, [description, delayMs])

  return { prediction, loading, error }
}
