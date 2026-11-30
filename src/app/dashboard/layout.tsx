import { redirect } from "next/navigation"
import { getSessionOwner } from "@/lib/auth"
import { Sidebar } from "@/components/dashboard/sidebar"
import { AutoTick } from "@/components/dashboard/auto-tick"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const owner = await getSessionOwner()
  if (!owner) redirect("/login")

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <div className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">
        <Sidebar businessName={owner.businessName} ownerName={owner.name} plan={owner.plan} />
        <main className="flex-1 min-w-0 space-y-6">
          <AutoTick />
          {children}
        </main>
      </div>
    </div>
  )
}
