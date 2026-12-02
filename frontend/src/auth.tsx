import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { api, ApiError, DEMO_ACCOUNT, tokenStore, type User } from "@/lib/api"

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string) => Promise<void>
  loginAsDemo: () => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => !!tokenStore.get())

  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .me()
      .then(setUser)
      // Only a rejected token signs you out; a network blip keeps the session.
      .catch((e) => e instanceof ApiError && e.status === 401 && tokenStore.set(null))
      .finally(() => setLoading(false))
  }, [])

  const finish = useCallback((res: { access_token: string; user: User }) => {
    tokenStore.set(res.access_token)
    setUser(res.user)
  }, [])

  const value: AuthState = {
    user,
    loading,
    login: async (email, password) => finish(await api.login(email, password)),
    signup: async (email, password) => finish(await api.signup(email, password)),
    loginAsDemo: async () => finish(await api.login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password)),
    logout: () => {
      tokenStore.set(null)
      setUser(null)
    },
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider")
  return ctx
}
