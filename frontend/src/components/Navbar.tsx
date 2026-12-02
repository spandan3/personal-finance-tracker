import { useState } from "react"
import { Link, NavLink, useNavigate } from "react-router-dom"
import { LogOut, Menu, Wallet, X } from "lucide-react"
import { useAuth } from "@/auth"
import { cn } from "@/lib/utils"

const LINKS = [
  { to: "/", label: "Dashboard" },
  { to: "/categorize", label: "Categorize" },
  { to: "/import", label: "Import CSV" },
]

export function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const handleLogout = () => {
    logout()
    setOpen(false)
    navigate("/")
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "rounded-md px-3 py-2 text-sm font-medium transition-colors",
      isActive ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
    )

  return (
    <nav className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          <span className="rounded-lg bg-blue-600 p-1.5 text-white">
            <Wallet className="h-5 w-5" />
          </span>
          <span className="text-lg font-semibold text-slate-900">FinanceAI</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="max-w-48 truncate text-sm text-slate-600">
                {user.is_demo ? "Demo account" : user.email}
              </span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900">
                Sign in
              </Link>
              <Link
                to="/signup"
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          className="rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="space-y-1 border-t border-slate-200 px-4 py-3 md:hidden">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end className={(s) => cn(linkClass(s), "block")} onClick={() => setOpen(false)}>
              {l.label}
            </NavLink>
          ))}
          <div className="border-t border-slate-200 pt-3">
            {user ? (
              <button onClick={handleLogout} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-600">
                <LogOut className="h-4 w-4" /> Sign out ({user.is_demo ? "demo" : user.email})
              </button>
            ) : (
              <div className="flex gap-2">
                <Link to="/login" onClick={() => setOpen(false)} className="flex-1 rounded-md border px-3 py-2 text-center text-sm">
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-md bg-blue-600 px-3 py-2 text-center text-sm text-white"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}
