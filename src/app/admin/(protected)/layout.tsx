import { redirect } from "next/navigation"
import Link from "next/link"
import { getSessionAdmin } from "@/lib/admin-auth"
import { AdminSidebar } from "@/components/admin/sidebar"
import { NAV_MOBILE } from "@/components/admin/nav"

export default async function AdminProtectedLayout({ children }: { children: React.ReactNode }) {
  const admin = await getSessionAdmin()
  if (!admin) redirect("/admin/login")

  return (
    <div className="min-h-screen w-full bg-zinc-50">
      <div className="flex w-full">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
          <AdminSidebar adminName={admin.name} adminEmail={admin.email} />
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile admin nav strip */}
          <nav
            aria-label="Platform admin (mobile)"
            className="sticky top-0 z-30 flex gap-1 overflow-x-auto bg-zinc-950 px-3 py-2 text-sm text-zinc-300 lg:hidden"
          >
            {NAV_MOBILE.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-lg px-3 py-1.5 font-medium transition-colors hover:bg-white/10 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">
            <div className="mx-auto w-full max-w-[1600px] space-y-6">{children}</div>
          </main>
          <footer className="border-t px-4 py-4 sm:px-6 lg:px-8 2xl:px-10">
            <p className="mx-auto w-full max-w-[1600px] text-xs text-muted-foreground">
              CallFlow Admin — tenant, subscription and platform payment management
            </p>
          </footer>
        </div>
      </div>
    </div>
  )
}
