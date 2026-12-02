import {
  Car,
  Film,
  HeartPulse,
  Home,
  MoreHorizontal,
  ShoppingBag,
  Utensils,
  type LucideIcon,
} from "lucide-react"

export interface CategoryStyle {
  label: string
  color: string // chart colour
  badge: string // tailwind classes for badges
  icon: LucideIcon
}

export const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  housing: { label: "Housing", color: "#3b82f6", badge: "bg-blue-50 text-blue-700 ring-blue-600/20", icon: Home },
  food: { label: "Food", color: "#f97316", badge: "bg-orange-50 text-orange-700 ring-orange-600/20", icon: Utensils },
  transportation: {
    label: "Transportation",
    color: "#10b981",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    icon: Car,
  },
  healthcare: {
    label: "Healthcare",
    color: "#ef4444",
    badge: "bg-red-50 text-red-700 ring-red-600/20",
    icon: HeartPulse,
  },
  shopping: {
    label: "Shopping",
    color: "#8b5cf6",
    badge: "bg-violet-50 text-violet-700 ring-violet-600/20",
    icon: ShoppingBag,
  },
  entertainment: {
    label: "Entertainment",
    color: "#06b6d4",
    badge: "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
    icon: Film,
  },
  miscellaneous: {
    label: "Other",
    color: "#64748b",
    badge: "bg-slate-100 text-slate-700 ring-slate-600/20",
    icon: MoreHorizontal,
  },
}

export const CATEGORIES = Object.keys(CATEGORY_STYLES)

export function categoryStyle(category: string): CategoryStyle {
  return CATEGORY_STYLES[category] ?? CATEGORY_STYLES.miscellaneous
}
