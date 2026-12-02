import {
  LayoutDashboard,
  CreditCard,
  Layers,
  CalendarClock,
  Users,
  Mic,
  History,
  FileDown,
  Settings,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  exact?: boolean
}

export interface NavSection {
  label: string
  items: NavItem[]
}

/** Shared navigation model used by the desktop sidebar and the mobile drawer. */
export const navSections: NavSection[] = [
  {
    label: "Workspace",
    items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true }],
  },
  {
    label: "Automation",
    items: [
      { href: "/dashboard/form", label: "Payment Form", icon: CreditCard },
      { href: "/dashboard/cards", label: "Subscription Cards", icon: Layers },
      { href: "/dashboard/schedules", label: "Schedules", icon: CalendarClock },
    ],
  },
  {
    label: "Data",
    items: [
      { href: "/dashboard/members", label: "Members", icon: Users },
      { href: "/dashboard/recordings", label: "Recordings", icon: Mic },
      { href: "/dashboard/runs", label: "Automation Runs", icon: History },
      { href: "/dashboard/reports", label: "Monthly Data", icon: FileDown },
    ],
  },
  {
    label: "Account",
    items: [{ href: "/dashboard/settings", label: "Settings", icon: Settings }],
  },
]

export const allNavItems = navSections.flatMap((s) => s.items)

/** Resolve the current page title/description from the pathname. */
export function currentPage(pathname: string): { title: string; description: string } {
  const item = allNavItems.find((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)))
  if (!item) return { title: "Overview", description: "Your automation workspace at a glance" }
  const descriptions: Record<string, string> = {
    "/dashboard": "Your automation workspace at a glance",
    "/dashboard/form": "Connect your payment provider and share your form link",
    "/dashboard/cards": "Create and manage the subscription cards members can choose",
    "/dashboard/schedules": "Plan WhatsApp messages and calls by date, time or category",
    "/dashboard/members": "Everyone who signed up through your payment form",
    "/dashboard/recordings": "Voice recordings used for scheduled calls",
    "/dashboard/runs": "Every message and call the engine has processed",
    "/dashboard/reports": "Monthly reports compiled for you, ready to download",
    "/dashboard/settings": "Business profile, WhatsApp Business API and notification settings",
  }
  return { title: item.label, description: descriptions[item.href] ?? "" }
}
