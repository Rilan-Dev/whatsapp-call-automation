import { redirect } from "next/navigation"
import { getSessionOwner } from "@/lib/auth"
import { getTenantSubscription } from "@/lib/subscription"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const owner = await getSessionOwner()
  if (!owner) redirect("/login")
  const sub = await getTenantSubscription(owner.id)

  return (
    <div className="app-canvas min-h-screen w-full">
      <div className="flex w-full">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r bg-card/60 backdrop-blur lg:block">
          <Sidebar
            businessName={owner.businessName}
            ownerName={owner.name}
            plan={owner.plan}
            subscription={sub}
          />
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            businessName={owner.businessName}
            ownerName={owner.name}
            ownerEmail={owner.email}
            plan={owner.plan}
            subscription={sub}
          />
          <main className="fade-rise min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">
            <div className="mx-auto w-full max-w-[1600px] space-y-6">
              {children}
            </div>
          </main>
          <footer className="border-t px-4 py-4 sm:px-6 lg:px-8 2xl:px-10">
            <p className="mx-auto w-full max-w-[1600px] text-xs text-muted-foreground">
              CallFlow — WhatsApp message &amp; phone call automation · {owner.businessName}
            </p>
          </footer>
        </div>
      </div>
    </div>
  )
}
