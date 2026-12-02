import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { AuthProvider } from "./auth"
import { Navbar } from "./components/Navbar"
import Home from "./pages/Home"
import Categorize from "./pages/Categorize"
import Import from "./pages/Import"
import AuthPage from "./pages/AuthPage"

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/categorize" element={<Categorize />} />
              <Route path="/import" element={<Import />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/signup" element={<AuthPage mode="signup" />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
            FinanceAI · FastAPI + scikit-learn + React
          </footer>
        </div>
      </AuthProvider>
    </BrowserRouter>
  )
}
