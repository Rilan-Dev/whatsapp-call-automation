"use client"

import { ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export function AdminPageHeader({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-600">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Platform admin
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  )
}

export function SubStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    ACTIVE: { label: "Active", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    TRIAL: { label: "Trial", className: "bg-blue-100 text-blue-800 border-blue-200" },
    EXPIRED: { label: "Expired", className: "bg-red-100 text-red-800 border-red-200" },
    CANCELLED: { label: "Cancelled", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
    NONE: { label: "No subscription", className: "bg-amber-100 text-amber-800 border-amber-200" },
  }
  const s = map[status] ?? map.NONE
  return (
    <Badge variant="outline" className={cn("font-medium", s.className)}>
      {s.label}
    </Badge>
  )
}
