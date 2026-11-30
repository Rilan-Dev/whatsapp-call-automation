"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  CreditCard,
  Layers,
  CalendarClock,
  Users,
  Mic,
  History,
  FileDown,
  PhoneCall,
  LogOut,
  Settings,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/form", label: "Payment Form", icon: CreditCard },
  { href: "/dashboard/cards", label: "Subscription Cards", icon: Layers },
  { href: "/dashboard/schedules", label: "Schedules", icon: CalendarClock },
  { href: "/dashboard/members", label: "Members", icon: Users },
  { href: "/dashboard/recordings", label: "Recordings", icon: Mic },
  { href: "/dashboard/runs", label: "Automation Runs", icon: History },
  { href: "/dashboard/reports", label: "Monthly Data", icon: FileDown },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
]

export function Sidebar({
  businessName,
  ownerName,
  plan,
}: {
  businessName: string
  ownerName: string
  plan: string
}) {
  const pathname = usePathname()
  const router = useRouter()

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" })
    router.push("/login")
    router.refresh()
  }

  return (
    <aside className="lg:w-64 shrink-0">
      <div className="lg:sticky lg:top-6 rounded-xl border bg-card p-4">
        <div className="flex items-center gap-2 px-2 pb-4 border-b mb-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <PhoneCall className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate" title={businessName}>
              {businessName}
            </p>
            <p className="text-xs text-muted-foreground truncate">{ownerName}</p>
          </div>
        </div>

        <nav aria-label="Dashboard" className="space-y-1">
          {nav.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                aria-current={active ? "page" : undefined}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="mt-4 pt-4 border-t space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs text-muted-foreground">Plan</span>
            <Badge variant={plan === "PRO" ? "default" : "secondary"}>
              {plan === "PRO" ? "PRO - 4 cards" : "Standard - 3 cards"}
            </Badge>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={logout}>
            <LogOut className="mr-2 h-4 w-4" aria-hidden /> Log out
          </Button>
        </div>
      </div>
    </aside>
  )
}
