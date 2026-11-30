import Link from "next/link"
import {
  MessageSquare,
  PhoneCall,
  CreditCard,
  Layers,
  CalendarClock,
  FileDown,
  ArrowRight,
  CheckCircle2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { getSessionOwner } from "@/lib/auth"
import { redirect } from "next/navigation"

const features = [
  {
    icon: CreditCard,
    title: "Automatic payment form",
    text: "Paste your payment provider API key once - the platform builds the payment form and gives you a shareable link.",
  },
  {
    icon: Layers,
    title: "Subscription cards",
    text: "Create up to 3 subscription cards as standard. Need a 4th? Unlock it for a fixed one-time amount.",
  },
  {
    icon: CalendarClock,
    title: "Scheduling by date, time or category",
    text: "Send WhatsApp messages and phone calls at a specific date and time, daily at a fixed time, or driven by payment status.",
  },
  {
    icon: MessageSquare,
    title: "Payment status automation",
    text: "Pending payments get a reminder with the payment link. Confirmed payments get a confirmation. Cancellations get a thank-you.",
  },
  {
    icon: PhoneCall,
    title: "Calls with your recorded voice",
    text: "The system calls your members at the scheduled time, plays your recorded voice message and hangs up automatically.",
  },
  {
    icon: FileDown,
    title: "Monthly data, delivered",
    text: "Download your payments and member details every month - the same data is sent automatically to your WhatsApp and email.",
  },
]

const steps = [
  "Paste your payment provider API key - the form and link are created automatically",
  "Create up to 3 subscription cards (a 4th for a fixed amount)",
  "Share the link - members choose a card, pay, and the platform stores their data",
  "Create schedules by date, time or payment category",
  "Messages and calls go out automatically, including reminders and confirmations",
  "Every month your data arrives on your WhatsApp and email",
]

export default async function Home() {
  const owner = await getSessionOwner()
  if (owner) redirect("/dashboard")

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <PhoneCall className="h-4 w-4" aria-hidden />
            </span>
            CallFlow
          </Link>
          <nav className="flex items-center gap-2" aria-label="Main">
            <Link href="/login">
              <Button variant="ghost">Log in</Button>
            </Link>
            <Link href="/signup">
              <Button>Get started</Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24 text-center">
          <Badge variant="secondary" className="mb-4">Version 1</Badge>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-balance">
            WhatsApp messages and phone calls,
            <span className="text-primary"> on schedule, automatically</span>
          </h1>
          <p className="mt-5 mx-auto max-w-2xl text-muted-foreground text-lg">
            For membership and subscription businesses. Message your members and call them with your
            own recorded voice at fixed scheduled times - with payments, reminders and monthly data
            handled for you.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href="/signup" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto">
                Create your account <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto">
                Log in
              </Button>
            </Link>
          </div>
        </section>

        {/* Features */}
        <section className="border-t bg-muted/30" aria-labelledby="features-heading">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20">
            <h2 id="features-heading" className="text-2xl sm:text-3xl font-bold text-center">
              Everything in the box
            </h2>
            <p className="mt-3 text-center text-muted-foreground">
              Six capabilities, one platform - straight from the business requirements.
            </p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <Card key={f.title} className="h-full">
                  <CardHeader>
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-2">
                      <f.icon className="h-5 w-5" aria-hidden />
                    </span>
                    <CardTitle className="text-lg">{f.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed">{f.text}</CardDescription>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-heading">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20">
            <h2 id="how-heading" className="text-2xl sm:text-3xl font-bold text-center">
              How it works
            </h2>
            <ol className="mt-10 grid gap-4 max-w-3xl mx-auto">
              {steps.map((s, i) => (
                <li key={s} className="flex items-start gap-4 rounded-xl border p-4 bg-card">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                    {i + 1}
                  </span>
                  <p className="pt-1 text-sm sm:text-base">{s}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-primary mb-4" aria-hidden />
            <h2 className="text-2xl sm:text-3xl font-bold">Ready to automate?</h2>
            <p className="mt-3 text-muted-foreground">
              Set up your payment form and first schedule in minutes.
            </p>
            <Link href="/signup" className="inline-block mt-6">
              <Button size="lg">
                Get started free <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="mt-auto border-t">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-muted-foreground">
          <p>CallFlow - WhatsApp Message &amp; Phone Call Automation System</p>
          <p>Version 1 - scheduled messaging, calling and payment-linked automation</p>
        </div>
      </footer>
    </div>
  )
}
