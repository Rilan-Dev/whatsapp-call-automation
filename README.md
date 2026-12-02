# WhatsApp Message & Phone Call Automation System

**Version 1** — Scheduled messaging, calling and payment-linked automation for membership and subscription businesses.

> BRD status: **Draft for review** (20 November 2026, prepared by Abu Thagir) — full document in [`docs/BRD.md`](docs/BRD.md) / [`docs/BRD_WhatsApp_Call_Automation_System.docx`](docs/BRD_WhatsApp_Call_Automation_System.docx) · Reference analysis: [`REFERENCES.md`](REFERENCES.md)

**V1 is implemented and tested** in this repository: all six functional requirement groups (FR-1 … FR-6) run end-to-end on swappable simulation providers, with the provider interfaces ready for production integrations (Meta WhatsApp Cloud API, telephony, real payment providers) once BRD open items 2 and 3 are decided.

## What this system does

The platform automates WhatsApp messages and phone calls to a business owner's customers at fixed scheduled times. A business owner (our client) who runs a membership or subscription-based business can use the system to message his customers and to call them with his own recorded voice. It works as a **separate platform**: it collects his customers' data through a payment flow, so the owner does not need to build his own payment form.

- Sends WhatsApp messages automatically at a scheduled date and time.
- Places phone calls automatically at the scheduled time, plays the owner's recorded voice, and ends the call automatically.
- Automatically creates a payment form and a shareable link from the owner's payment provider API key.
- Lets the owner create subscription cards that members choose from on the form.
- Sends automated messages based on each member's payment status: pending, confirmed or cancelled.
- Lets the owner download monthly data, and sends that data automatically to his WhatsApp and email.

## Implemented features (Version 1)

| ID | Requirement area | What shipped | Tracking issue |
| --- | --- | --- | --- |
| FR-1 | Payment form and link | Paste the payment provider API key → form auto-created with a shareable `/f/{slug}` link; key verified, encrypted (AES-256-GCM) and scoped to the owner | [#1](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/1) |
| FR-2 | Subscription cards | Card CRUD; 3 cards standard; 4th card fail-closed behind the fixed-amount unlock (plan `STANDARD` → `PRO`); max 4 hard limit | [#2](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/2) |
| FR-3 | Scheduling | Type-first schedule creation: **Date** (one-shot), **Time** (daily at a fixed time in the owner's timezone), **Payment category** (pending/confirmed/cancelled); message or call channel | [#3](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/3) |
| FR-4 | Payment category automation | Pending → reminder with the payment link (or the owner's custom message); Confirmed → confirmation; Cancelled → cancellation confirmation + appreciation/thank-you; one reminder per payment; every send is a recorded work item | [#4](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/4) |
| FR-5 | Automated phone calls | Recording upload (audio, 20 MB cap); at the scheduled time the system calls the member, plays the owner's recorded voice and cuts the call automatically; call timeline recorded per run | [#5](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/5) |
| FR-6 | Monthly data | Month-end auto-compilation (and manual compile); CSV download; auto-delivery to the owner's WhatsApp and email with delivery status; DLQ-style retryable runs | [#6](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/6) |
| SAAS-1 | Platform admin | `/admin` control centre (separate admin auth): all tenants, subscription create/renew/cancel, suspension, password resets, manual expiry reminders, platform payment ledger, audit log | [#7](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/7) |
| SAAS-2 | Tenant subscriptions | Every signup starts on a 14-day trial; the admin sells Standard/PRO plans (monthly/quarterly/yearly, per-tenant price); renewals stack on the remaining window; expired/cancelled tenants have all automation blocked; expiry reminders (7/3/1/0 days) go out automatically on the tick via WhatsApp + email | [#7](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/7) |
| SAAS-3 | WhatsApp Cloud API (BYOK) | Tenants paste their own Meta WhatsApp Cloud API credentials (Phone number ID, WABA ID, access token) in Settings — verified live against `graph.facebook.com`, encrypted at rest, and used for every real WhatsApp send (reminders, broadcasts, reports); without them the simulated gateway stays in place | [#7](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/7) |
| — | Open items | 7 decisions to confirm before production providers are wired in | [#7](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/7) |

**Provider note:** WhatsApp messaging runs through the **real Meta WhatsApp Cloud API** when a tenant configures their own credentials (BYOK, SAAS-3), and through a simulation provider otherwise. Calls, payment verification and email stay on simulation providers so the complete BRD flow is testable end-to-end. Each is a plugin behind a stable interface (`src/lib/providers/`) — production integrations drop in without core changes.

## Tech stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS 4** + **shadcn/ui**
- **Prisma ORM** with **SQLite** (dev; Postgres for production — swap `DATABASE_URL` + provider)
- Session auth: signed HTTP-only cookies (HMAC-SHA256) + scrypt password hashing, zero external auth deps
- Secrets at rest: AES-256-GCM (`APP_ENCRYPTION_KEY`)
- Automation engine: tick-based scheduler + event handlers, work-item run history (`src/lib/scheduler/engine.ts`)

## Getting started

```bash
# 1. Install
bun install            # or npm install

# 2. Configure
cp .env.example .env   # then edit values (see table below)

# 3. Create the database schema
bun run db:push

# 4. Seed the platform admin (and backfill existing tenants)
node scripts/seed-admin.cjs
#    admin@callflow.app / CallFlowAdmin#2025 by default -
#    override with ADMIN_EMAIL / ADMIN_NAME / ADMIN_PASSWORD

# 5. Run
bun run dev            # http://localhost:3000 (tenant app)
                       # http://localhost:3000/admin (platform admin)
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLite path, e.g. `file:./db/custom.db` |
| `AUTH_SECRET` | Session signing secret (32+ random chars) |
| `APP_ENCRYPTION_KEY` | Encrypts payment provider API keys at rest (32+ random chars) |
| `CRON_SECRET` | Required by external cron callers of `GET /api/cron/tick` |
| `PLATFORM_FOURTH_CARD_PRICE` | Fixed amount (USD) to unlock the 4th subscription card |
| `APP_URL` | Optional absolute origin used in message links (defaults to request origin) |
| `ADMIN_EMAIL` / `ADMIN_NAME` / `ADMIN_PASSWORD` | Optional overrides for `scripts/seed-admin.cjs` (the platform admin login) |

### The automation tick

`POST /api/cron/tick` (dashboard polls it every 20 s while open; external cron sends `x-cron-secret`) fans out due schedules, queues pending reminders, dispatches queued messages/calls through providers, auto-compiles monthly reports when a month rolls over, expires overdue tenant subscriptions, and sends tenant expiry reminders (7/3/1/0 days before, each tier once).

## Testing

```bash
bun test tests/engine.test.ts          # 19 unit tests: timezone math, templates, crypto, CSV
python3 scripts/e2e_test.py            # 40 end-to-end checks against a running dev server (FR-1..FR-6)
bun run lint                           # ESLint (Next.js rules)
bunx tsc --noEmit                      # TypeScript
```

The e2e suite covers the full BRD journey: signup → API key → form → 3 cards + paid 4th unlock → member submit → abandon → pending reminder → pay → confirmation → cancel → cancellation + appreciation → date/time/category schedules → recording upload → automated call with auto-hang-up → monthly report + CSV + WhatsApp/email delivery → auth checks.

## Repository structure

```
├── docs/                     # BRD (Markdown + original Word + figures)
├── prisma/schema.prisma      # Owner, PaymentForm, SubscriptionCard, Member, Payment,
│                             # Recording, Schedule, AutomationRun, MonthlyReport, AuditLog
├── scripts/e2e_test.py       # End-to-end API test
├── src/
│   ├── app/
│   │   ├── page.tsx          # Landing page
│   │   ├── login/ signup/    # Owner auth
│   │   ├── dashboard/        # Overview, form, cards, schedules, members,
│   │   │                     # recordings, runs (attention panel), reports, settings
│   │   ├── f/[slug]/         # Public payment form + simulated checkout (shareable link)
│   │   └── api/              # Auth, form, cards, schedules, recordings, members,
│   │                         # runs, reports, settings, stats, cron/tick, public/*
│   ├── components/           # shadcn/ui + dashboard components (sidebar, auto-tick)
│   └── lib/
│       ├── auth.ts crypto.ts # Sessions, AES-256-GCM, scrypt
│       ├── providers/        # Plugin interfaces + simulation providers
│       │                     # (whatsapp, telephony, payment, email)
│       └── scheduler/        # Engine (work items, tick, events), timezone math, templates
└── tests/engine.test.ts      # Unit tests
```

## Reference projects

This project is built with heavy reference to six repositories. Each one is analyzed in depth — exact architecture, complete feature inventory, project-handling model, and what this project borrows from it — in [`REFERENCES.md`](REFERENCES.md).

| # | Repository | What it is | Referenced here for |
| --- | --- | --- | --- |
| 1 | [OpenHands/OpenHands](https://github.com/OpenHands/OpenHands/) | Agent Canvas — the self-hosted developer control center for coding agents and automations | Automation server pattern: schedules + webhook events → dispatched runs; multi-backend architecture; repository-boundary ownership model; self-hosting security hardening |
| 2 | [opencode-ai/opencode](https://github.com/opencode-ai/opencode) | Go-based terminal AI coding assistant (archived; continued as [charmbracelet/crush](https://github.com/charmbracelet/crush)) | Provider abstraction with user-supplied API keys; non-interactive scriptable mode (`-p`, JSON output); session persistence; MCP tool integration; scoped config (user vs project) |
| 3 | [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) | `dsh` — open-source agent harness on an everything-is-a-plugin architecture, powered by Cordis | Plugin architecture for plugging in WhatsApp/call/payment providers without core changes; Web UI distribution model (`npx`); monorepo layout |
| 4 | [deepseek-ai/dsh-superagent-prototype](https://github.com/deepseek-ai/dsh-superagent-prototype) | Research prototype: proactive coding agent for one GitHub repo, packaged as a DeepSeek Harness bundle | Event-listener + work-item execution model; allowlist authorization; "answer in the original conversation" pattern (maps to replying in the member's WhatsApp thread); web panel for human-attention items; numbered docs structure |
| 5 | [Rilan-Dev/Doable](https://github.com/Rilan-Dev/Doable/tree/upstream-main) (`upstream-main` branch) | The self-hosted AI app builder for teams — multi-tenant, sandboxed, audit-logged, MFA, RBAC | The platform blueprint: multi-tenant workspaces with row-level security; plans & quotas (Free/Pro/Business/Enterprise with overridable limits — the model for our 3-cards-standard + paid 4th-card rule); TOTP MFA; audit logs; deployment paths (Docker/VPS/PaaS) |
| 6 | [Rilan-Dev/Clara-AI-Platform](https://github.com/Rilan-Dev/Clara-AI-Platform/tree/codex/clara-agent-tools-v1) (`codex/clara-agent-tools-v1` branch) | Multi-tenant platform for building AI assistants on documents, with chat, voice and phone-line publishing | Closest architectural sibling: publish-to-phone-line and voice agents (ElevenLabs/Sarvam) for FR-5; subscription billing with plan guard (`PLAN_GUARD_FAIL_MODE`) for the 4th-card payment; embeddable public pages for the FR-1 payment form link; RabbitMQ event bridge; APCP project governance |

## Project handling and governance model

How work is organized in this repository, and where each practice comes from:

| Practice | Source reference |
| --- | --- |
| Requirements tracked as one epic issue per FR area (FR-1 … FR-6) with sub-requirement checklists | dsh-superagent's work-item model + OpenHands issue decomposition automations |
| Open decisions listed explicitly before production integration (BRD Section 9 / issue #7) | dsh-superagent `002-authorization.md` — act only within explicit rules; never assume undecided parameters |
| Every message/call is a work item with run history; failures visible and retryable (attention panel) | dsh-superagent work items + OpenHands automation run history |
| Everything-is-a-plugin: WhatsApp provider, call provider, payment provider, email channel | deepseek-harness plugin architecture (`dsh-plugin` topic) |
| Provider credentials supplied per-tenant, encrypted at rest, never shared | Doable BYOK (53+ providers) + opencode provider config model |
| Plan-gated feature unlock (4th subscription card) fails closed when payment can't be verified | Clara-AI-Platform `PLAN_GUARD_FAIL_MODE=closed` |
| Audit logging of privileged actions (key saves, cancels, reports, unlocks) | Doable audit log + Clara Q&A audit trail (PII redaction noted for production) |
| Monthly data delivery as a scheduled job with delivery status per channel | OpenHands automation server (schedule + event dispatch, run history) |
| Clear ownership boundaries — which module owns which behavior | OpenHands repository-boundaries table |
| Numbered, ordered documentation that builds on itself | dsh-superagent's `docs/000-philosophy.md` … `008-cookbook.md` |
| Repository-first continuity (state recoverable from the repo itself) | Clara-AI-Platform's APCP governance (`NAVIGATION.md` → `CHAT_CONTINUITY.md` → `NEXT_ACTION.md` → ledgers) |

## Items to confirm before production integration

1. The exact additional fixed amount for the 4th subscription card.
2. Which payment providers are supported by the API key feature.
3. Which services will be used to send WhatsApp messages and place phone calls.
4. How often the pending-payment reminder is sent, and whether it repeats.
5. Time zone to use for scheduled dates and times.
6. Customer permission (opt-in) requirements for WhatsApp messages and phone calls.
7. How the platform detects that a member has cancelled his membership.

Details and decision options: [issue #7](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/7) and [BRD Section 9](docs/BRD.md#9-items-to-confirm). V1 ships pragmatic defaults for each (documented in the issue) so the flow is testable today.

## Status

- BRD: Draft for review (Version 1)
- **Implementation: V1 complete + SaaS layer** — all FRs + platform admin, tenant subscriptions, Meta WhatsApp Cloud API (BYOK) implemented; 34 admin-flow API checks + browser-verified
- Next step: decide open item #7 (remaining production providers), then implement real telephony / payment plugins behind the existing provider interfaces

## License

Proprietary — for internal use.
