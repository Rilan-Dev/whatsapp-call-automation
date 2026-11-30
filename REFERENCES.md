# Reference Projects — Deep Analysis

This document analyzes the six repositories referenced by this project. For each one it records: **what it is** (exact), its **architecture and stack**, its **complete feature inventory**, its **project-handling and governance model**, and **what this project references from it** (mapped to FR-1 … FR-6 and the open items).

The goal is that nothing from these references is lost: every relevant feature and project-handling practice is recorded and mapped to a requirement of the WhatsApp Message & Phone Call Automation System.

| # | Repository | Referenced URL | Branch |
| --- | --- | --- | --- |
| 1 | OpenHands (Agent Canvas) | https://github.com/OpenHands/OpenHands/ | `main` |
| 2 | OpenCode | https://github.com/opencode-ai/opencode | `main` (archived) |
| 3 | DeepSeek Harness (`dsh`) | https://github.com/deepseek-ai/deepseek-harness | default |
| 4 | dsh-superagent (prototype) | https://github.com/deepseek-ai/dsh-superagent-prototype | default |
| 5 | Doable | https://github.com/Rilan-Dev/Doable/tree/upstream-main | `upstream-main` |
| 6 | Clara AI Platform | https://github.com/Rilan-Dev/Clara-AI-Platform/tree/codex/clara-agent-tools-v1 | `codex/clara-agent-tools-v1` |

---

## 1. OpenHands / OpenHands — Agent Canvas

**URL:** https://github.com/OpenHands/OpenHands/
**License:** open source (repository docs) · **Role here: automation architecture reference**

### 1.1 What it is (exact)

> "The self-hosted developer control center for coding agents and automations." Agent Canvas turns coding agents into a self-hosted, always-on engineering team — a developer control center for starting conversations and automating everyday tasks, like generating reports that publish to Slack or automatically decomposing GitHub issues into tasks. Runs the open source OpenHands agent out-of-the-box, but can use third-party agents such as Claude Code, Codex, Gemini CLI, Pi, and OpenCode, or any agent with Agent-Client Protocol (ACP).

### 1.2 Architecture

- **Agent Canvas** — frontend / user-facing control center, backend selection, local-stack orchestration (this repository).
- **OpenHands Agent Server** — a REST API for running multiple agents on a single machine (from `OpenHands/software-agent-sdk`); each Agent Server runs on a single host/port; Canvas can connect to multiple Agent Servers and flip between them.
- **Automation Server** (`OpenHands/automation`) — automation definitions, scheduling, webhooks, run history, and dispatching; decides *when* work runs and dispatches conversations to the Agent Server/SDK, which decides *what* runs.
- **TypeScript client** (`OpenHands/typescript-client`) — browser-compatible client for the Agent Server API.
- Backends: local machine, Docker containers, VMs, company infrastructure, OpenHands Cloud / Enterprise.
- Distribution: `npm install -g @openhands/agent-canvas`; Docker image `ghcr.io/openhands/agent-canvas`; multiple Docker sandbox modes (single sandbox, per-conversation sandboxes).

### 1.3 Complete feature inventory

**Core platform**
- Run OpenHands, Claude Code, Codex, Gemini, Pi, OpenCode, or any ACP-compatible agent across local, remote, and cloud backends.
- Switch between different backends (local, remote, cloud) without losing focus.
- Self-host your way: run agents locally, in Docker, on VMs, or anywhere an agent-server backend can run.
- Bring your own model — works with any LLM (LLM profiles).
- Automation server: automations and workflows that run **on a schedule or in response to webhook events**.
- Integrations: Slack, GitHub, Linear, Notion, Datadog and more.
- Multi-sandbox mode: each new conversation runs in its own Docker container with its own Agent Server and tools; workspace files and conversation history survive container replacement.
- Web UI quickstart: single command launch; `--frontend-only` / `--backend-only` splits.
- Crash-visible supervision: container exits with code 1 when the Agent Server stops answering `/alive` for ~30s; restart policy recommended (`--restart unless-stopped`).

**Security model (self-hosting hardening)**
- Loopback-only listeners for npm/source launches (`127.0.0.1`) so the auto-injected session key is not reachable from the network.
- Session-key injection controlled per launch mode (`AGENT_CANVAS_ALLOW_LAN_SESSION_KEY`, `--public`, `--host 0.0.0.0`).
- DNS-rebinding protection: loopback listeners answer only to loopback `Host`/`Origin` names; `OH_ALLOWED_HOSTS` allow-list for reverse proxies.
- `LOCAL_BACKEND_API_KEY` for strong keys; generated key retrievable from the state volume.
- A dedicated self-hosting guide (`docs/SELF_HOSTING.md`) for internet-facing installs.

**Repository handling**
- Repository-boundaries table: which of the four repos owns which behavior (Canvas / SDK / TS client / automation) — changes go to the repo that owns the behavior.
- `AGENTS.md` for contributor/agent-specific boundaries and a required custom code-review guide.
- Docs index, architecture overview, development guide (including embedding Canvas components in a host app), self-hosting guide.
- CI badge culture, x-release-please versioning for image tags, npm release-age filter for supply-chain safety (`npm install --min-release-age=7`).

### 1.4 What this project references from it

| Our requirement | Borrowed pattern |
| --- | --- |
| FR-3 Scheduling (date / time / payment category) | The Automation Server split: a component that owns **schedule + event definitions, run history and dispatching**, separate from the executors (WhatsApp sender, call dialer). A "date" schedule = one-shot cron entry; "time" = recurring daily entry; "payment category" = event-triggered automation (payment webhook → dispatch). |
| FR-4 Payment category automation | Webhook-event-triggered automations (payment provider webhook → pending/confirmed/cancelled handler) with run history for audit. |
| FR-6 Monthly data delivery | Scheduled automation with run history: a month-end job that compiles and delivers the export to WhatsApp + email. |
| Platform architecture | Multi-backend principle: form service, scheduler, WhatsApp gateway and call gateway are separate services behind one control plane, like Canvas ↔ Agent Server ↔ Automation Server. |
| Project handling | Repository-boundaries table in the README — each module's owner is explicit. Security hardening guide for the platform's own hosting (loopback binding, allow-lists, strong keys). |

---

## 2. opencode-ai / opencode

**URL:** https://github.com/opencode-ai/opencode
**Status:** **Archived** — "Project has moved. This repository is no longer maintained and has been archived for provenance. The project has continued under the name [Crush](https://github.com/charmbracelet/crush), developed by the original author and the Charm team." · **License:** MIT · **Role here: provider-abstraction and config reference**

### 2.1 What it is (exact)

> "A powerful terminal-based AI assistant for developers, providing intelligent coding assistance directly in your terminal." A Go-based CLI application that brings AI assistance to your terminal, with a TUI (Terminal User Interface) for interacting with various AI models.

### 2.2 Architecture

- **cmd** — CLI using Cobra.
- **internal/app** — core application services.
- **internal/config** — configuration management.
- **internal/db** — database operations and migrations (SQLite).
- **internal/llm** — LLM providers and tools integration.
- **internal/tui** — terminal UI components and layouts (Bubble Tea).
- **internal/logging**, **internal/message**, **internal/session** — logging, message handling, session management.
- **internal/lsp** — Language Server Protocol integration.

### 2.3 Complete feature inventory

**Providers (BYOK — bring your own key)**
- OpenAI (GPT-4.1 family, GPT-4.5 Preview, GPT-4o family, O1/O3/O4 families), Anthropic (Claude 4 Opus/Sonnet, 3.5/3.7 Sonnet/Haiku, 3 Haiku/Opus), GitHub Copilot (GPT-4o/4.1, Claude 3.5/3.7, O1/O3-mini, Gemini 2.0/2.5), Google Gemini (2.5, 2.5 Flash, 2.0 Flash/Lite), AWS Bedrock (Claude 3.7), Groq (Llama 4 Maverick/Scout, QWQ-32b, Deepseek R1 distill, Llama 3.3 70b), Azure OpenAI, Google Cloud VertexAI, self-hosted (OpenAI-compatible `LOCAL_ENDPOINT`).
- Provider keys via environment variables (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GITHUB_TOKEN`, `VERTEXAI_*`, `GROQ_API_KEY`, `AWS_*`, `AZURE_OPENAI_*`) or config file.

**Sessions and storage**
- Multiple conversation sessions, saved and managed; SQLite persistence.
- Auto-compact: monitors token usage, auto-summarizes at 95% of the context window, creates a new session with the summary, prevents out-of-context errors (configurable `autoCompact: true`).
- File-change tracking during sessions; external editor support.

**Tools**
- File/code tools: `glob`, `grep`, `ls`, `view`, `write`, `edit`, `patch`, `diagnostics`.
- Other tools: `bash`, `fetch`, `sourcegraph` (code search across public repos), `agent` (sub-tasks).
- Permission dialogs: allow once / allow for session / deny.

**MCP (Model Context Protocol)**
- External tool integration via standardized protocol; tool discovery; stdio and SSE connection types; permission system for MCP tools.

**LSP**
- Multi-language servers; diagnostics; file watching; only diagnostics exposed to the AI in v1.

**Custom commands and config**
- Markdown-file commands in user scope (`$XDG_CONFIG_HOME/opencode/commands/`, `~/.opencode/commands/`) and project scope (`<PROJECT>/.opencode/commands/`) — prefixed `user:` / `project:`.
- Named arguments `$NAME` placeholders; subdirectory organization (`user:git:commit`).
- Config cascade: `$HOME/.opencode.json` → `$XDG_CONFIG_HOME/opencode/.opencode.json` → `./.opencode.json` (local directory wins).
- Shell config (path + args), LSP config, debug flags, provider enable/disable, per-agent model + maxTokens.

**Non-interactive automation mode**
- `opencode -p "prompt"` — single prompt, prints result, exits; all permissions auto-approved for the session.
- Output formats: `text` (default) or `json` (`-f`).
- `--quiet` (`-q`) hides the spinner for scripts; designed for scripting/automation/CI.

### 2.4 What this project references from it

| Our requirement | Borrowed pattern |
| --- | --- |
| FR-1.1 (owner pastes payment provider API key) | The BYOK provider model: credentials live in a scoped config, providers can be enabled/disabled, and every provider behind one interface. Our payment-provider module treats each provider (Stripe/PayPal/Razorpay…) as a swappable provider behind one adapter, keyed by the owner's pasted key. |
| Open item 2 (which payment providers are supported) | Provider registry design: adding a provider = adding an adapter + config entry, not core changes. |
| FR-3/FR-4 scheduling engine | The non-interactive mode philosophy: a headless, scriptable runtime with JSON output that a scheduler can invoke and parse — the scheduler dispatches, the sender/dialer executes and reports status as data. |
| Platform ops | Session persistence model (SQLite) for schedule runs and message logs; auto-compact-style guard rails for long-running jobs. |
| Project handling | Config cascade (platform defaults → workspace → per-schedule) and scoped project commands. Note the archived status: we reference the **patterns**, and the maintained continuation is charmbracelet/crush. |

---

## 3. deepseek-ai / deepseek-harness (`dsh`)

**URL:** https://github.com/deepseek-ai/deepseek-harness
**License:** MIT (third-party notices disclosed in `THIRD_PARTY_NOTICES.md`) · **Status:** developer preview, compatibility-breaking changes expected; review `SAFETY.md` before running · **Role here: plugin architecture reference**

### 3.1 What it is (exact)

> "DeepSeek Harness (`dsh`) is an open-source agent harness developed by DeepSeek AI. It is built on an **everything-is-a-plugin** architecture and powered by Cordis, whose design is described in *A Programming Paradigm for Spatiotemporal Composability* (arXiv:2608.25512)."

### 3.2 Architecture

- Everything-is-a-plugin: capabilities are plugins, not baked-in branches.
- Powered by Cordis (spatiotemporal composability framework).
- Documentation site: https://deepseek-harness.github.io/deepseek-harness/
- `pnpm` monorepo with build artifacts (`pnpm install` → `pnpm run build` → `pnpm dsh web`).
- Community: GitHub Discussions for feedback/bugs; `dsh-plugin` GitHub topic for plugin-repo discoverability; Discord community.
- Development guide (`docs/development.md`) and architecture documentation (`docs/architecture.md`); `AGENTS.md` for agents; `CONTRIBUTING.md`.

### 3.3 Complete feature inventory

- `npx @deepseek-ai/dsh web` — one command starts the Web UI at `http://127.0.0.1:3080` (default) and opens the browser for local launch; SSH launch prints the host URL only; `--no-open` to skip opening.
- Run from source: clone → `pnpm install` → `pnpm run build` → `pnpm dsh web`.
- `pnpm run dev:web` — builds, serves, and rebuilds client bundles on source edits in one terminal.
- Plugin system as the primary extension mechanism (everything is a plugin).
- Safety notice document (`SAFETY.md`) reviewed before running.
- Citation record (BibTeX) for academic provenance.

### 3.4 What this project references from it

| Our requirement | Borrowed pattern |
| --- | --- |
| Open item 3 (which services send WhatsApp messages / place calls) | The everything-is-a-plugin answer: the WhatsApp channel (official Cloud API, BSPs), the voice-call channel (telephony providers) and the payment provider are **plugins**. Open item 3 becomes "which plugins do we ship first", not a hard-coded architecture decision. |
| FR-1, FR-5 | Payment provider adapter and call/voice provider adapter as plugins with their own lifecycle, config schema and versioning. |
| Platform delivery | Single-command Web UI distribution (`npx`-style) so a platform owner can self-host the automation platform quickly; bind to `127.0.0.1` by default. |
| Project handling | A `SAFETY.md`-style document for this platform (opt-in consent, call behavior, data retention) before any deployment; plugin-topic discoverability convention if we open-source plugins later; `THIRD_PARTY_NOTICES.md` discipline for dependencies. |

---

## 4. deepseek-ai / dsh-superagent-prototype

**URL:** https://github.com/deepseek-ai/dsh-superagent-prototype
**License:** MIT · **Status:** research prototype for reference only, not an official DeepSeek product; adapted for publication, not identical to the internal version or to the article *Exploring Super-agent Design: Towards a More Autonomous Agent System* · **Role here: work-item execution, authorization and attention model reference**

### 4.1 What it is (exact)

> "dsh-superagent is a proactive coding agent for one GitHub repository, packaged as a bundle for DeepSeek Harness. It listens to GitHub and, optionally, Feishu. When someone allowed asks the agent for work, it opens a work item, works on it in its own agent session and directory, and answers in the original conversation, for example with a pull request. A web panel shows what needs a person."

Philosophy: **"take as little human attention as possible, and give as much value as possible."** An agent that can act for a whole team can also waste a whole team's attention, so it acts only when asked or when a rule the team wrote allows it, and speaks only when someone must act or can use a result.

### 4.2 Architecture and project handling

- Event listeners: GitHub (and optionally Feishu).
- Authorization: only "someone allowed" can ask for work (allowlist).
- Execution: work item → own agent session and directory → answer in the original conversation (e.g., a pull request).
- Human-attention surface: a web panel that shows what needs a person.
- Numbered documentation that builds on itself: `000-philosophy`, `001-domain`, `002-authorization`, `003-execution`, `004-prompts`, `005-panel`, `006-deployment`, `007-architecture`, `008-cookbook` (adding a Source).
- Agent-assisted setup: "Ask your coding agent: *Read SETUP.md in this repository and set up dsh-superagent with me" — it asks one short question at a time, shows the full plan once, then installs and configures everything.
- Quality gate: `pnpm check` runs typecheck + tests + build in one command.

### 4.3 What this project references from it

| Our requirement | Borrowed pattern |
| --- | --- |
| FR-3/FR-4 (scheduler as work items) | Every scheduled message/call is a **work item**: created by rule (schedule or payment event), executed in its own isolated session, with a recorded outcome. Failed sends are visible, retryable work items — not silent losses. |
| FR-1.3/FR-4.1 (reply in the original context) | "Answer in the original conversation": pending reminders and confirmations reply inside the member's own WhatsApp thread with the payment link, exactly as dsh-superagent answers in the originating GitHub/Feishu thread. |
| Open item 6 (opt-in/consent) | The allowlist principle inverted for our domain: a member is contacted only if consent (opt-in) is on record — a rule written by the team, not an assumption. |
| Platform owner surface | The web-panel concept: a panel that shows only what needs a human (failed payments, undelivered messages, expiring cards), everything else runs unattended. |
| Project handling | The numbered-docs model (adopted in this repo's issue bodies and future `docs/`), the SETUP.md agent-assisted onboarding for new business owners, and `pnpm check`-style one-command quality gates. The explicit "research prototype" framing is also a governance lesson: mark maturity honestly. |

---

## 5. Rilan-Dev / Doable (`upstream-main` branch)

**URL:** https://github.com/Rilan-Dev/Doable/tree/upstream-main
**License:** MIT · **Role here: the multi-tenant platform blueprint (closest structural match to this project)**

### 5.1 What it is (exact)

> "Doable — the self-hosted AI app builder for teams. Your infrastructure. Your data. Your AI. Describe what you want. Doable builds it, deploys it, and hosts it on hardware you control." Tagline properties: *Multi-tenant · Sandboxed by default · Audit logs · MFA · RBAC · MIT*.

### 5.2 Architecture

- **Monorepo** managed with pnpm workspaces + Turborepo.
- Services: **Web** (Next.js 16, Turbopack, React 19.2, Tailwind 4) on 3000; **API** (Hono 4, Node 22, Copilot SDK, Puppeteer 24) on 4000; **WS** (Hono 4, ws 8, Yjs 13 CRDT) on 4001; **DB** (PostgreSQL 16 with pgvector, pgcrypto, pg_trgm) on 5432.
- Purpose-built packages: `dovault` (bubblewrap runtime jail, config guard, process jail, resource limiter) and `docore` (engine, pool, sandbox, isolation backends, policy store).
- `doable` CLI: single-binary Rust TUI for operators — provision a fresh Ubuntu server over SSH or manage an existing one; streams setup phases live; doubles as a platform-admin TUI (users & admins, workspace members & roles, feature flags, AI provider keys, credits & plans, sandbox/system rules, server config).

### 5.3 Complete feature inventory

**Team collaboration & workspaces**
- Multi-user chat where the whole team talks to the AI and each other in one conversation.
- Real-time co-editing of code and design (Yjs CRDT); every collaborator's cursor visible in the live preview.
- Visual co-design: click elements on the live preview and describe changes visually.
- Isolated workspaces per team/client/department with their own members, projects, integrations, MCP servers, custom skills, and AI behavior.
- Role-based access: owner / admin / member / viewer per workspace, plus a platform-admin tier for the operator.
- Per-workspace plans & quotas: free / pro / business / enterprise tiers with configurable project, member, credit, and file-size limits, overridable per workspace.

**AI-powered development**
- Natural language to working app in one conversation.
- 53+ AI providers (Anthropic, OpenAI, Google Gemini, Groq, Mistral, DeepSeek, OpenRouter with 200+ models, Ollama/LM Studio/vLLM local engines, regional providers; any OpenAI-compatible endpoint works with a base URL + key) — BYOK at every layer, per-workspace model defaults.
- File builders: presentations (PPTX), spreadsheets (XLSX), PDFs, Markdown — generated from chat.
- One-click Supabase: AI provisions a database, runs migrations, deploys edge functions.
- Skills: `greeting-card`, `ecommerce-website`, `resume-cv`, `business-card-maker`, `magazine-flipbook` — each with trigger phrases.
- MCP servers built in: PDF Builder, Presentation Builder, Spreadsheet Builder, Markdown Builder, Per-App Database (workspace-scoped).

**Integrations (ActivePieces-powered, 630+)**
- Developer tools: GitHub, GitLab, Linear, Jira, Sentry, Vercel, Netlify.
- Communication: Slack, Discord, Telegram, Microsoft Teams.
- Productivity: Notion, Google Workspace, Airtable, Asana, Trello.
- Finance: **Stripe, PayPal, Shopify, QuickBooks**.
- Database: Supabase (first-class, one-click provisioning).
- AI/ML: OpenAI, Replicate, Hugging Face.

**Publishing, deployment & security**
- Instant publishing to live `*.yourdomain` URLs; custom domains; SSL/CDN handled automatically.
- One-click deploy manifests: DigitalOcean, Render, Railway, Heroku, GitHub Codespaces; plus Coolify, Fly.io, Kubernetes; Docker setup (`./deployment/docker/setup.sh`, PowerShell `setup.ps1` sibling) and Ubuntu VPS `server-setup.sh` with Cloudflare managed domain.
- Local dev: Node 22, pnpm, Postgres 16; 60-second local trial with Docker, no domain or API keys needed to boot.
- First-account-becomes-platform-owner; 5-step setup wizard (Welcome, Sign-in, AI provider, Cloudflare, Plans & billing) — no SSH, no SQL, no `.env` editing.
- Sandboxed code execution, **on by default**: per-project Linux UID isolation (~55,000 slots); `setpriv` privilege drop before `next dev`/`npm install`/`next build` (malicious `postinstall` can never run as root); egress firewall via kernel `nft` rules with npm/PyPI gated through an operator allow-list on a Squid proxy at `127.0.0.1:3128`; systemd hardening (`DynamicUser`, `PrivateUsers`, `ProtectKernel*`, `SystemCallFilter`, `RestrictAddressFamilies`); optional seccomp deny-list.
- `127.0.0.1`-only binding, no public ports (external access via Cloudflare Tunnel), credentials encrypted at rest with `ENCRYPTION_KEY`.
- TOTP MFA (RFC 6238) with encrypted secrets and 10 SHA-256-hashed recovery codes; platform admins can force-reset for compromised accounts.
- RBAC at two tiers, enforced by middleware.
- Row-level security at the PostgreSQL layer: every workspace-scoped query tenant-isolated via `doable.current_user_id` session variables.
- Audit log: every privileged action (admin views, message access, MFA resets, member changes) recorded with actor, IP, user agent, target resource, timestamp; trace & runtime monitoring of conversations, sandbox state, per-project resource usage.
- Air-gapped deployment: local models (Ollama, LM Studio, vLLM), services bound to loopback, self-signed SSL, zero internet dependency.
- PWA generation for built apps; in-process backend with per-project PGlite database and RLS built into every generated app; live preview with the backend and AI wired in; Monaco editor with AI inline edits; export as ZIP or push to GitHub.

### 5.4 What this project references from it

| Our requirement | Borrowed pattern |
| --- | --- |
| Whole platform shape | Doable is the structural blueprint: a **platform owner** operates a multi-tenant service; tenants (our business owners) get isolated workspaces; their end-users (our members) never touch the admin surface. |
| FR-2.3/FR-2.4 (3 cards standard, 4th card paid) | Doable's plans & quotas: per-workspace limits (project/member/credit/file-size) with tier upgrades and per-workspace overrides. Our exact analogue: card limit = 3 on the standard plan; the 4th card = a paid limit increase with a fixed price the platform owner sets (open item 1). |
| FR-1.1 (paste payment API key) | BYOK-at-every-layer: the owner's payment provider key is stored scoped to their workspace, encrypted at rest (`ENCRYPTION_KEY` model), never shared across tenants. |
| FR-6 (monthly data) | Per-tenant data ownership with audit-logged export; exports are workspace-scoped by construction (RLS-style isolation), so a business owner can only ever download **their own** members' data. |
| Platform security baseline | TOTP MFA for business-owner accounts, audit logs of privileged actions, RBAC middleware, loopback binding + tunnel exposure, encrypted credentials at rest. |
| Deployment story | Docker-first local trial, VPS setup script, one-click PaaS manifests — the menu this platform should offer for self-hosting. |
| Project handling | First-account-becomes-owner wizard pattern for onboarding; per-workspace feature flags; a Rust operator CLI is a later-stage option; CONTRIBUTING / CODE_OF_CONDUCT / SECURITY / deployment README discipline. |

---

## 6. Rilan-Dev / Clara-AI-Platform (`codex/clara-agent-tools-v1` branch)

**URL:** https://github.com/Rilan-Dev/Clara-AI-Platform/tree/codex/clara-agent-tools-v1
**License:** Proprietary — for internal use · **Stack:** Next.js 15, TypeScript, Tailwind, PostgreSQL, Qdrant; chat/voice on OpenAI, Gemini, Sarvam and ElevenLabs, configured by the platform admin · **Role here: closest product sibling (multi-tenant + voice + phone + billing)**

### 6.1 What it is (exact)

> "Clara is a multi-tenant platform for building AI assistants on top of your own documents. Organisations create **agents**, attach **knowledge bases** (uploaded files and crawled websites), tune the assistant's persona and models, and publish it as a website chat widget, a hosted public page, a realtime voice agent or **a phone line**."

### 6.2 Architecture and surfaces

| Area | Where | What it does |
| --- | --- | --- |
| Agent workspace | `/orgs/:orgId/agents/:agentId` | Overview, agent persona and AI settings, FAQ, knowledge, capabilities, branches/versions, publish |
| Knowledge bases | Agent → Knowledge → a knowledge base | Upload documents, crawl websites, analytics, Embed & API keys (with usage), Widget design, Phone |
| Organisation | Sidebar → Settings → Organisation | Profile, logo, ElevenLabs Conversational AI agents |
| Platform admin | `/dashboard`, `/subscriptions`, `/analytics`, `/system-status`, `/settings/*` | Plans and billing, Q&A audit trail (PII redacted, audited reveal), service health and runtime configuration, AI providers, payments, email |
| Public site | `/`, `/features`, `/pricing`, `/contact`, `/docs` | Marketing pages, signup and checkout |
| Embeds | `/embed/widget`, `/embed/voice`, `public/embed/clara.js` | Widget and voice surfaces customers put on their own sites |

- Key environment variables: `DATABASE_URL` (only database setting), `AUTH_SECRET` (session signing, ≥32 chars), `QDRANT_URL`/`QDRANT_API_KEY`, provider keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `SARVAM_API_KEY`), `CLARA_SUPPORT_EMAIL`, and **`PLAN_GUARD_FAIL_MODE`** — `closed` refuses requests when plan limits can't be verified (default `open`).
- Runtime switches env-only; effective values visible to the platform admin under System status → Runtime configuration.
- Scripts: `dev`, `build`/`start`, `lint`, `type-check` (CI: `npx tsc --noEmit`), Vitest, `db:migrate`, `seed:dev`/`seed:reset`/`seed:clean`, CLI ingestion (`ingest <file>`, `ingest-web <url>`).
- Docs set: SETUP, DEPLOYMENT (+ Docker/TLS, Vercel/VPS), API reference, SEEDING, TENANT-GUIDE, EMBED-GUIDE, RabbitMQ event bridge + DLQ, ElevenLabs integration, Sarvam AI integration.
- CI runs lint + typecheck + tests on `main`, `Vite-Converted` and `Vercel-Prod`.

### 6.3 Complete feature inventory (product)

- Multi-tenant organisations with agents; agent persona + AI settings; FAQ; capabilities; **branches/versions**; publish.
- Knowledge bases: file upload + website crawling + analytics.
- Publishing surfaces: website chat widget, hosted public page, realtime voice agent, **phone line**.
- Embed & API keys with usage tracking; widget design; phone configuration per knowledge base.
- ElevenLabs Conversational AI agents per organisation; Sarvam AI for language/voice.
- Platform admin: plans and billing, subscriptions, analytics, system status, service health, runtime configuration, AI provider toggles, payments, email.
- Q&A audit trail with PII redaction and audited reveal.
- Public marketing site with signup and checkout.
- Event-driven backend via RabbitMQ with dead-letter queue.
- APCP governance layer (below) that "does not change the product implementation plan."

### 6.4 APCP — project handling and agent governance (exact)

This repository uses **repository-first APCP governance**:

- Start with `docs/project-control/NAVIGATION.md`, then follow `CHAT_CONTINUITY.md` → current state/phase → `NEXT_ACTION.md` → authorization/handoff → verification and ledgers.
- For adaptive requirements, agent routing, no-wait continuation, and copy/paste prompts: `docs/project-control/ADAPTIVE_PROJECT_CONTROL.md`.
- Independently invokable autonomous APCP roles:
  - **DEV-01 / Forge** — product development.
  - **FIX-01 / Sentinel** — error diagnosis and remediation.
  - **OPS-01 / Shipwright** — CI/CD, deployment, and infrastructure.
  - **WORK-01 / Rover** — daily/simple/unplanned safe work and investigations.
- Role behavior in `AGENT_SKILLS.md`; direct assignment prompts in `AGENT_INVOCATION.md`; ownership in `AGENT_REGISTRY.md`; governance file audit in `FILES.md`; human quick guide in `HOW_TO_USE_AGENTS.md`.
- Starting an agent selects its role; **it does not grant authorization**. Shared and role-local memories preserve lessons and prevent repeat mistakes; current GitHub/project-control state remains authoritative. A brand-new chat can begin while another agent is still working — the new agent recovers architecture, current work, authorization, project-control state, shared lessons, known mistakes, sessions, and next action **from GitHub**.

### 6.5 What this project references from it

| Our requirement | Borrowed pattern |
| --- | --- |
| FR-5 (automated phone calls with the owner's recorded voice) | Clara already publishes assistants to **a phone line** and runs realtime **voice agents** on ElevenLabs/Sarvam. The telephony/voice provider model, per-org voice configuration, and the "Phone" section of its knowledge-base settings are the direct precedent for our call module: upload a recording (or synthesize the owner's voice), place the call at the scheduled time, play the audio, hang up. |
| FR-1 (payment form + shareable link) | Clara's **hosted public page / embed widget** model: the platform generates a public, shareable URL (like `/embed/widget` and `public/embed/clara.js`) that tenants hand to their end-users. Our payment form link is the same pattern: a platform-hosted public page generated from the owner's configuration (their API key + cards). |
| FR-2.4 / open item 1 (4th card paid feature) | Plans & billing with **plan guard**: `PLAN_GUARD_FAIL_MODE=closed` refuses requests when plan limits can't be verified. The 4th-card unlock must fail **closed** — if the platform cannot verify the owner paid the fixed amount, the 4th card is not offered. |
| FR-6 (monthly data to WhatsApp + email) | Clara's automated email/billing rails and RabbitMQ event bridge with DLQ: month-end export should be an event-driven job with a dead-letter queue so a failed WhatsApp/email delivery is retried and surfaced, never silently dropped. |
| Multi-tenancy | Org-scoped routes (`/orgs/:orgId/...`), org settings with logo/profile, platform-admin separation — same tenant/owner/admin split we need. |
| Audit & privacy | Q&A audit trail with PII redaction and audited reveal → our member-data exports and message logs need the same redaction-before-export and audited-access discipline. |
| Project handling | The full **APCP governance layer** is adopted for this repository: NAVIGATION → CHAT_CONTINUITY → NEXT_ACTION → authorization/handoff → verification and ledgers, with the four agent roles (Forge / Sentinel / Shipwright / Rover), role selection ≠ authorization, and GitHub as the single source of truth for state. CI discipline (lint + `tsc --noEmit` + tests on every protected branch). |

---

## Cross-reference matrix

Which reference repository informs which requirement of this project:

| Requirement | 1. OpenHands | 2. OpenCode | 3. dsh | 4. dsh-superagent | 5. Doable | 6. Clara |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| FR-1 Payment form and link | webhook-triggered flows | BYOK provider adapter | provider-as-plugin | answer-in-thread | BYOK at every layer | hosted public page / embed link |
| FR-2 Subscription cards (3 + paid 4th) | — | provider enable/disable | plugin config | — | **plans & quotas, per-workspace overrides** | **plan guard, fail closed** |
| FR-3 Scheduling (date/time/category) | **automation server: schedule + webhooks** | scriptable headless mode | plugin runtime | **work-item model** | — | RabbitMQ event bridge |
| FR-4 Payment category automation | webhook events → dispatch | JSON status output | plugin handlers | allowlist + rules | audit logging | event bridge + DLQ |
| FR-5 Automated phone calls | multi-backend execution | — | call provider as plugin | isolated session per item | sandbox isolation | **phone line + voice agents (ElevenLabs/Sarvam)** |
| FR-6 Monthly data delivery | scheduled runs + run history | SQLite persistence | — | web panel for attention items | **per-tenant RLS-scoped export** | automated email rails, DLQ retries |
| Platform: multi-tenancy & security | self-host hardening | config cascade | 127.0.0.1 default | authorization model | **MFA, RBAC, RLS, audit logs, sandbox** | org model, PII redaction |
| Project handling & governance | repo boundaries, AGENTS.md | scoped config conventions | SAFETY.md, plugin topic | **numbered docs, SETUP.md onboarding** | CONTRIBUTING/SECURITY discipline | **APCP governance, agent roles** |
| Open items 1–7 | run history informs #4 | provider registry informs #2 | plugins answer #3 | allowlist informs #6 | quota model informs #1 | plan guard informs #1; timezone handling informs #5 |

## Design decisions drawn from the references

1. **Separate the scheduler from the executors** (OpenHands): a scheduling/automation service owns *when*, provider plugins own *what*, with run history for every dispatched job.
2. **Every external service is a plugin/adapter** (deepseek-harness + opencode): WhatsApp provider, telephony/voice provider, payment provider and delivery channels (WhatsApp file, email) are swappable behind stable interfaces; open item 3 becomes a plugin-selection question.
3. **Work-item execution with an attention panel** (dsh-superagent): each scheduled message/call is a discrete work item with an isolated run and a recorded outcome; humans only see failures and decisions.
4. **Tenant isolation and plan limits modeled on Doable**: workspaces per business owner, RLS-scoped queries, quotas enforced per plan — the 3-card limit and paid 4th card are a quota with a paid override, priced by the platform owner (open item 1).
5. **Fail closed on plan checks** (Clara): the 4th card is offered only when payment of the fixed amount is verified; otherwise refuse (Clara's `PLAN_GUARD_FAIL_MODE=closed`).
6. **Reply in the original conversation** (dsh-superagent): pending reminders, confirmations and cancellations are sent in the member's own WhatsApp thread with the payment link.
7. **Audit and redact** (Clara + Doable): message logs, payment records and monthly exports are audit-logged; PII redaction before any export; audited reveal for privileged access.
8. **Adopt APCP governance for this repository** (Clara): NAVIGATION → continuity → next action → authorization → verification, with agent roles Forge / Sentinel / Shipwright / Rover; the GitHub repo is the single source of truth, so any agent session can resume without context loss.
