import { redirect } from "next/navigation"
import { getSessionOwner } from "@/lib/auth"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const owner = await getSessionOwner()
  if (!owner) redirect("/login")

  return (
    <div className="app-canvas min-h-screen">
      <div className="mx-auto flex w-full max-w-[1440px]">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r bg-card/60 backdrop-blur lg:block">
          <Sidebar businessName={owner.businessName} ownerName={owner.name} plan={owner.plan} />
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            businessName={owner.businessName}
            ownerName={owner.name}
            ownerEmail={owner.email}
            plan={owner.plan}
          />
          <main className="fade-rise min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-6xl space-y-6">
              {children}
            </div>
          </main>
          <footer className="border-t px-4 py-4 sm:px-6 lg:px-8">
            <p className="mx-auto w-full max-w-6xl text-xs text-muted-foreground">
              CallFlow — WhatsApp message &amp; phone call automation · {owner.businessName}
            </p>
          </footer>
        </div>
      </div>
    </div>
  )
}
