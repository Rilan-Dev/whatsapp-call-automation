import Link from "next/link"
import { PhoneCall, CheckCircle2 } from "lucide-react"
import { AuthBrand } from "@/components/dashboard/header"

/**
 * Split-screen shell for the auth pages: a dark gradient brand panel with the
 * product story on the left, the form on the right. Collapses gracefully on
 * mobile (brand panel hidden, compact brand bar shown above the form).
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel (desktop only) */}
      <div className="auth-panel relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
        <AuthBrand />

        <div className="relative">
          <h2 className="max-w-md text-3xl font-bold leading-tight text-white xl:text-4xl">
            WhatsApp messages and phone calls, on schedule, automatically.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/70">
            The automation platform for membership businesses — payments, reminders,
            confirmations and monthly data handled for you.
          </p>
          <ul className="mt-8 space-y-3.5">
            {[
              "Payment form built from your provider API key",
              "Messages and calls scheduled by date, time or category",
              "Calls play your own recorded voice and hang up",
              "Monthly data delivered to WhatsApp and email",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-white/85">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-6 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
          <div>
            <p className="tnum text-2xl font-bold text-white">24/7</p>
            <p className="text-xs text-white/60">automation engine</p>
          </div>
          <div className="h-8 w-px bg-white/15" aria-hidden />
          <div>
            <p className="tnum text-2xl font-bold text-white">3+1</p>
            <p className="text-xs text-white/60">subscription cards</p>
          </div>
          <div className="h-8 w-px bg-white/15" aria-hidden />
          <div>
            <p className="text-2xl font-bold text-white">Monthly</p>
            <p className="text-xs text-white/60">reports to you</p>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex min-h-screen flex-col bg-background">
        {/* Compact brand bar for mobile */}
        <div className="flex items-center justify-between border-b p-4 lg:hidden">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <PhoneCall className="h-4 w-4" aria-hidden />
            </span>
            CallFlow
          </Link>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            Home
          </Link>
        </div>

        <main className="fade-rise flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
          <div className="w-full max-w-md">
            <div className="mb-8 hidden lg:block">
              <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
                ← Back to home
              </Link>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
            <div className="mt-8">{children}</div>
            <div className="mt-6 text-sm text-muted-foreground">{footer}</div>
          </div>
        </main>
      </div>
    </div>
  )
}
