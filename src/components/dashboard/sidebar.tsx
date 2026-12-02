"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { PhoneCall, LogOut, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { navSections } from "@/components/dashboard/nav"
import type { TenantSubscription } from "@prisma/client"

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Dashboard" className="flex h-full flex-col gap-5 px-3 py-4 scroll-slim overflow-y-auto">
      {navSections.map((section) => (
        <div key={section.label}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            {section.label}
          </p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors",
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-all",
                        active ? "opacity-100" : "opacity-0"
                      )}
                      aria-hidden
                    />
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"
                      )}
                      aria-hidden
                    />
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function Sidebar({
  businessName,
  ownerName,
  plan,
  subscription,
}: {
  businessName: string
  ownerName: string
  plan: string
  subscription: TenantSubscription | null
}) {
  const router = useRouter()

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" })
    router.push("/login")
    router.refresh()
  }

  // Live subscription view (expired rolls up automatically)
  const daysLeft = subscription ? Math.ceil((subscription.expiresAt.getTime() - Date.now()) / 86400000) : null
  const subStatus =
    subscription?.status === "CANCELLED"
      ? "CANCELLED"
      : daysLeft !== null && daysLeft <= 0
        ? "EXPIRED"
        : (subscription?.status ?? null)
  const subLabel: Record<string, string> = {
    ACTIVE: "Active",
    TRIAL: "Free trial",
    EXPIRED: "Expired",
    CANCELLED: "Cancelled",
  }
  const subTone: Record<string, string> = {
    ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-700",
    TRIAL: "border-blue-200 bg-blue-50 text-blue-700",
    EXPIRED: "border-red-200 bg-red-50 text-red-700",
    CANCELLED: "border-zinc-200 bg-zinc-50 text-zinc-600",
  }

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <PhoneCall className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold" title={businessName}>
            {businessName}
          </p>
          <p className="truncate text-xs text-muted-foreground">{ownerName}</p>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <SidebarNav />
      </div>

      {/* Subscription + logout */}
      <div className="shrink-0 border-t p-3">
        <div className="rounded-xl border bg-gradient-to-br from-primary/5 to-transparent p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden /> Subscription
            </span>
            {subStatus ? (
              <Badge variant="outline" className={cn("font-medium", subTone[subStatus] ?? "")}>
                {subLabel[subStatus] ?? subStatus}
              </Badge>
            ) : null}
          </div>
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
            {subStatus === "EXPIRED" || subStatus === "CANCELLED"
              ? "Automation is paused — renew via the platform admin."
              : daysLeft !== null
                ? `${plan === "PRO" ? "PRO (4 cards)" : "Standard (3 cards)"} · expires ${subscription!.expiresAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} (${daysLeft} d)`
                : plan === "PRO"
                  ? "PRO — 4 subscription cards unlocked"
                  : "3 cards included — the 4th is a one-time unlock"}
          </p>
          {subStatus === "EXPIRED" || subStatus === "CANCELLED" ? (
            <p className="mt-1.5 text-[11px] font-medium text-primary">
              Contact the platform admin to renew →
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Renewals and reminders are managed by your platform admin.
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" className="mt-2 w-full justify-start text-muted-foreground" onClick={logout}>
          <LogOut className="mr-2 h-4 w-4" aria-hidden /> Log out
        </Button>
      </div>
    </div>
  )
}
