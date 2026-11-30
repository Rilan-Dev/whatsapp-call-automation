# WhatsApp Message & Phone Call Automation System

**Version 1** — Scheduled messaging, calling and payment-linked automation for membership and subscription businesses.

> Business Requirements Document status: **Draft for review** (20 November 2026, prepared by Abu Thagir).
> Full BRD: [`docs/BRD.md`](docs/BRD.md) · Reference analysis: [`REFERENCES.md`](REFERENCES.md)

## What this system does

The platform automates WhatsApp messages and phone calls to a business owner's customers at fixed scheduled times. A business owner (our client) who runs a membership or subscription-based business can use the system to message his customers and to call them with his own recorded voice. It works as a **separate platform**: it collects his customers' data through a payment flow, so the owner does not need to build his own payment form.

### System summary

- Sends WhatsApp messages automatically at a scheduled date and time.
- Places phone calls automatically at the scheduled time, plays the owner's recorded voice, and ends the call automatically.
- Automatically creates a payment form and a shareable link from the owner's payment provider API key.
- Lets the owner create subscription cards that members choose from on the form.
- Sends automated messages based on each member's payment status: pending, confirmed or cancelled.
- Lets the owner download monthly data, and sends that data automatically to his WhatsApp and email.

## Features (Version 1 scope)

| ID | Requirement area | Short description | Tracking issue |
| --- | --- | --- | --- |
| FR-1 | Payment form and link | Auto-create the form and link from the owner's payment provider API key | [#1](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/1) |
| FR-2 | Subscription cards | Up to 3 cards; 4th card for an additional fixed amount | [#2](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/2) |
| FR-3 | Scheduling | Schedule messages and calls by date, time or payment category | [#3](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/3) |
| FR-4 | Payment category automation | Automated messages for pending, confirmed and cancelled | [#4](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/4) |
| FR-5 | Automated phone calls | Call at the scheduled time, play recorded voice, cut call automatically | [#5](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/5) |
| FR-6 | Monthly data | Monthly download; auto-send to WhatsApp and email | [#6](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/6) |
| — | Open items | 7 decisions to confirm before development | [#7](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/7) |

## End-to-end journey for one business owner

1. The owner pastes his payment provider API key, and the system creates the payment form and link.
2. The owner creates up to 3 subscription cards (a 4th for an additional fixed amount).
3. The owner shares the link. Members open the form, choose a card and pay, and the platform stores their data.
4. The owner creates schedules by date, time or payment category, for WhatsApp messages and phone calls.
5. The system sends messages and calls automatically, including pending, confirmed and cancelled messages.
6. Every month, the owner downloads his data, and it is also sent to his WhatsApp and email.

## Stakeholders

| Stakeholder | Role in the system |
| --- | --- |
| Platform owner | Owns and operates the automation platform; sets platform pricing, including the fixed extra amount for a 4th subscription card. |
| Business owner (our client) | Uses the platform: pastes the payment API key, creates subscription cards, uploads recorded voice, creates schedules and receives monthly data. |
| Members (the owner's customers) | Open the payment form link, choose a subscription card, make payments, and receive automated WhatsApp messages and phone calls. |
| Payment provider | Third-party service whose API key the owner provides; processes the members' payments. |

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
| Open decisions listed explicitly before development starts (BRD Section 9 / issue #7) | dsh-superagent `002-authorization.md` — act only within explicit rules; never assume undecided parameters |
| Numbered, ordered documentation that builds on itself | dsh-superagent's `docs/000-philosophy.md` … `008-cookbook.md` |
| Repository-first continuity: state, next action, authorization and verification recoverable from the repo itself | Clara-AI-Platform's APCP governance (`docs/project-control/NAVIGATION.md` → `CHAT_CONTINUITY.md` → `NEXT_ACTION.md` → ledgers) and agent roles (DEV-01/Forge, FIX-01/Sentinel, OPS-01/Shipwright, WORK-01/Rover) |
| Clear ownership boundaries — which package owns which behavior | OpenHands repository-boundaries table (Canvas / SDK / TS client / automation) |
| Everything-is-a-plugin: WhatsApp provider, call provider, payment provider, export channel are plugins, not hardcoded services | deepseek-harness plugin architecture (`dsh-plugin` topic) |
| Provider credentials supplied per-tenant via their own API keys, stored scoped and encrypted | Doable BYOK (53+ providers) + opencode provider config model |
| Plan-gated feature unlock (4th subscription card) must fail closed when the plan cannot be verified | Clara-AI-Platform `PLAN_GUARD_FAIL_MODE=closed` |
| Monthly data delivery as a scheduled automation with run history | OpenHands automation server (schedule + event dispatch, run history) |

## Repository structure

```
.
├── README.md            # This file — project overview and references
├── REFERENCES.md        # Deep analysis of the 6 reference repositories
├── docs/
│   ├── BRD.md           # Business Requirements Document (Markdown, Mermaid figures)
│   └── BRD_WhatsApp_Call_Automation_System.docx   # Original Word BRD (optional manual upload)
└── issues/              # (tracked in the GitHub issue tracker, one epic per FR area)
```

## Items to confirm before development

1. The exact additional fixed amount for the 4th subscription card.
2. Which payment providers are supported by the API key feature.
3. Which services will be used to send WhatsApp messages and place phone calls.
4. How often the pending-payment reminder is sent, and whether it repeats.
5. Time zone to use for scheduled dates and times.
6. Customer permission (opt-in) requirements for WhatsApp messages and phone calls.
7. How the platform detects that a member has cancelled his membership.

Details and decision options: [issue #7](https://github.com/Rilan-Dev/whatsapp-call-automation/issues/7) and [BRD Section 9](docs/BRD.md#9-items-to-confirm).

## Status

- BRD: Draft for review (Version 1)
- Development: not started — requirements tracking and reference analysis only
- Next step: resolve the 7 open items in issue #7, then produce the technical architecture proposal
