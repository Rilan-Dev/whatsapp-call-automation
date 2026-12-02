"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  ReceiptText,
  ScrollText,
  LogOut,
  ShieldCheck,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/tenants", label: "Tenants", icon: Building2 },
  { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/admin/payments", label: "Payments", icon: ReceiptText },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
]

export function AdminSidebar({ adminName, adminEmail }: { adminName: string; adminEmail: string }) {
  const pathname = usePathname()
  const router = useRouter()

  async function logout() {
    await fetch("/api/admin/auth/logout", { method: "POST" })
    router.push("/admin/login")
    router.refresh()
  }

  return (
    <div className="flex h-full flex-col bg-zinc-950 text-zinc-100">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-white/10 px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/90 text-white shadow-sm">
          <ShieldCheck className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">CallFlow Admin</p>
          <p className="truncate text-xs text-zinc-400">Platform control</p>
        </div>
      </div>

      <nav aria-label="Platform admin" className="flex-1 min-h-0 overflow-y-auto px-3 py-4 scroll-slim">
        <ul className="space-y-1">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors",
                    "focus-visible:ring-2 focus-visible:ring-emerald-400/60",
                    active
                      ? "bg-white/10 text-white"
                      : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                  )}
                >
                  <span
                    className={cn(
                      "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-emerald-400 transition-all",
                      active ? "opacity-100" : "opacity-0"
                    )}
                    aria-hidden
                  />
                  <item.icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active ? "text-emerald-400" : "text-zinc-500 group-hover:text-zinc-300"
                    )}
                    aria-hidden
                  />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Admin identity + logout */}
      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="rounded-xl bg-white/5 p-3">
          <p className="truncate text-xs font-semibold">{adminName}</p>
          <p className="truncate text-[11px] text-zinc-400">{adminEmail}</p>
          <p className="mt-1.5 text-[11px] text-emerald-400">Platform admin · full control</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 w-full justify-start text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
          onClick={logout}
        >
          <LogOut className="mr-2 h-4 w-4" aria-hidden /> Log out
        </Button>
      </div>
    </div>
  )
}
