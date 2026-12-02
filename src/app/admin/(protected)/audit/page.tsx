"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ScrollText, Search, ShieldCheck, User } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { AdminPageHeader } from "@/components/admin/page-header"

interface Entry {
  id: string
  actor: string | null
  ownerId: string | null
  businessName: string | null
  action: string
  target: string | null
  meta: string | null
  createdAt: string
}

export default function AdminAuditPage() {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [q, setQ] = useState("")

  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/admin/audit?take=200")
        .then((r) => r.json())
        .then((d) => setEntries(d.entries))
    }, 0)
    return () => clearTimeout(t)
  }, [])

  const filtered = (entries ?? []).filter(
    (e) => !q || e.action.toLowerCase().includes(q.toLowerCase()) || (e.businessName ?? "").toLowerCase().includes(q.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Audit log"
        description="Every privileged action on the platform: admin operations, tenant signups and WhatsApp configuration changes."
      >
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by action or tenant…" className="h-10 pl-9" aria-label="Filter audit log" />
        </div>
      </AdminPageHeader>

      <Card>
        <CardContent className="p-0">
          {!entries ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="skeleton-shimmer h-12" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-6 py-3 font-medium">When</th>
                    <th className="px-4 py-3 font-medium">Actor</th>
                    <th className="px-4 py-3 font-medium">Tenant</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                    <th className="px-6 py-3 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((e) => (
                    <tr key={e.id} className="border-b align-top transition-colors last:border-0 hover:bg-muted/30">
                      <td className="whitespace-nowrap px-6 py-3 text-muted-foreground">
                        {new Date(e.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="px-4 py-3">
                        {e.actor?.startsWith("admin:") ? (
                          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 font-normal text-emerald-700">
                            <ShieldCheck className="mr-1 h-3 w-3" aria-hidden /> admin
                          </Badge>
                        ) : e.actor?.startsWith("owner:") || e.action.startsWith("owner.") ? (
                          <Badge variant="outline" className="font-normal">
                            <User className="mr-1 h-3 w-3" aria-hidden /> tenant
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="font-normal">system</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {e.ownerId ? (
                          <Link href={`/admin/tenants/${e.ownerId}`} className="font-medium hover:text-primary hover:underline">
                            {e.businessName ?? "tenant"}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium">{e.action}</td>
                      <td className="max-w-sm px-6 py-3 text-xs text-muted-foreground">
                        {e.meta ? (
                          <p className="truncate" title={e.meta}>{e.meta}</p>
                        ) : (
                          e.target && <p className="truncate" title={e.target}>target: {e.target}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-muted-foreground">
                        <ScrollText className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" aria-hidden />
                        No audit entries match the filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
