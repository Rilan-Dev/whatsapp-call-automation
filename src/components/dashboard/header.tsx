"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Menu, PhoneCall, LogOut, Settings, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Sidebar } from "@/components/dashboard/sidebar"
import { EngineStatus } from "@/components/dashboard/engine-status"
import { currentPage } from "@/components/dashboard/nav"
import type { TenantSubscription } from "@prisma/client"

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?"
}

export function Header({
  businessName,
  ownerName,
  ownerEmail,
  plan,
  subscription,
}: {
  businessName: string
  ownerName: string
  ownerEmail: string
  plan: string
  subscription: TenantSubscription | null
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const page = currentPage(pathname)

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" })
    router.push("/login")
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        {/* Mobile drawer */}
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation menu">
              <Menu className="h-5 w-5" aria-hidden />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 bg-card p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Sidebar businessName={businessName} ownerName={ownerName} plan={plan} subscription={subscription} />
          </SheetContent>
        </Sheet>

        {/* Page context */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{page.title}</p>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">{page.description}</p>
        </div>

        {/* Live engine status with manual run action */}
        <EngineStatus />

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 px-2 sm:px-2.5" aria-label="Account menu">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {initials(ownerName)}
              </span>
              <span className="hidden max-w-[10rem] truncate text-sm font-medium md:block">{ownerName}</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>
              <p className="truncate text-sm font-semibold">{ownerName}</p>
              <p className="truncate text-xs font-normal text-muted-foreground">{ownerEmail}</p>
              <Badge variant={plan === "PRO" ? "default" : "secondary"} className="mt-1.5 font-medium">
                {plan === "PRO" ? "PRO plan" : "Standard plan"}
              </Badge>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings">
                <Settings className="mr-2 h-4 w-4" aria-hidden /> Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" aria-hidden /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

/** Thin brand bar shown above the login/signup forms on small screens. */
export function AuthBrand() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold text-lg text-white">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
        <PhoneCall className="h-4 w-4" aria-hidden />
      </span>
      CallFlow
    </Link>
  )
}
