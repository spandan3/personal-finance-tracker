import { categoryStyle, CATEGORIES } from "@/lib/categories"
import { cn } from "@/lib/utils"

export function CategoryBadge({ category, className }: { category: string; className?: string }) {
  const style = categoryStyle(category)
  const Icon = style.icon
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        style.badge,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {style.label}
    </span>
  )
}

/** Compact native select for changing a category inline (tables, review lists). */
export function CategorySelect({
  value,
  onChange,
  disabled,
  className,
  "aria-label": ariaLabel = "Category",
}: {
  value: string
  onChange: (category: string) => void
  disabled?: boolean
  className?: string
  "aria-label"?: string
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "rounded-md border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 shadow-xs",
        "focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50",
        className,
      )}
    >
      {CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {categoryStyle(c).label}
        </option>
      ))}
    </select>
  )
}
