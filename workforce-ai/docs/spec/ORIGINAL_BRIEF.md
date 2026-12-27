# Master coding-agent prompt — Workforce AI

Copy the prompt below into Claude AI or another coding assistant, and attach this ZIP or extract it in that agent's workspace.

---

You are a senior SaaS product engineer, security architect and UI/UX designer. Build an original, production-oriented, multi-tenant AI Employee / Digital Workforce application for eClick.pk, with a standalone product brand named Workforce AI (working title).

## Objective

Businesses create, configure, test and deploy role-based digital employees that answer questions from approved company knowledge and execute explicitly authorized business workflows. Build actual working functionality, not a static demo or mock dashboard. Use the included documents as the requirements source. Inspect the existing runnable MVP and tests if using this code as your starting point. You may rebuild it independently for a fair comparison, but do not pretend unfinished integrations work.

## Cost constraint (mandatory)

- Do not ask me to buy paid development tools, subscriptions, premium themes, paid plugins or API access.
- Use open-source/self-hostable software and zero-cost local development by default.
- Do not silently activate or call paid services.
- Use local Ollama model adapters and an offline deterministic test mode. Clearly label the offline mode and unavailable integrations.
- Add provider-agnostic adapters for optional commercial LLMs, messaging, voice, payment systems and calendars, but keep them disabled unless credentials and authorization are separately provided.
- List actual ongoing costs, if any, for hosting, GPU, telephony, payment processing and production communications. Never promise all live operations are free.

## Target technology

Next.js App Router + TypeScript, accessible Tailwind/shadcn-style design, modular TypeScript/NestJS backend, PostgreSQL + pgvector, Prisma or equivalent ORM, Redis + BullMQ, S3-compatible storage, secure authentication, versioned REST API and streaming UI. Prefer a modular monolith until scaling data supports splitting services. Use Docker Compose for local development and explain local dependency requirements.

## Required product surface

1. Public responsive SaaS marketing site with employee and industry pages, pricing, documentation, demo and authentication.
2. Multi-tenant organizations, membership, invitations, RBAC, owner/admin/operator/analyst/billing roles, audit history, usage policies and settings.
3. Marketplace with at least 20 configurable employee role templates; begin with receptionist, sales, appointment and support; no external access by default.
4. No-code employee builder with identity, role, instructions, language, knowledge scope, model, permissions, tool access, working hours, handover, version history, test sandbox, activation and pause.
5. Knowledge base: text/documents/authorized websites, ingestion jobs, source versions, chunking, embeddings, tenant-scoped retrieval, citations, source permissions, stale-data warning and prompt-injection defenses.
6. Conversations and inbox with channel routing, human handover and conversation audit. Public widget must isolate public-approved data and resist abuse.
7. CRM contacts/leads; calendar appointments with live authorized availability and conflict-safe booking; support tickets.
8. Workflow visual editor with triggers, conditions, approved tool actions, delays, branching, approvals, versioned execution, jobs, retries, idempotency and action verification.
9. Model/provider adapter interface, usage metering, budgets and optional approved voice/WhatsApp/calendar/email integrations.
10. Tenant dashboard, employee metrics, usage/billing, no-charge local plan simulation, notifications, exports.
11. Secure platform super-admin with minimal customer data access, template/configuration management, health, billing/usage, support and audited break-glass access.
12. Original UI, responsive/mobile UX, accessible forms, informative empty/error/loading/success states, no misleading sample metrics.
13. Testing, reproducible install, schema migrations, seed demo, local backup, monitoring, deployment and maintenance docs.

## Security rules

Treat all data from customers, documents and websites as untrusted. Tenant and tool permission checks must be server-side. No arbitrary database queries, shell, unscoped credentials, unrestricted web fetch or external side effects from AI. Store provider secrets securely. Human approval for sensitive actions. Verify actual tool results before confirming success. No automated final employment or healthcare decisions. Review compliance and privacy before using regulated or sensitive data.

## Development approach

First deliver working vertical slice: sign up, create tenant, create/activate agent, ingest knowledge, test local chat, conversation history, lead capture, appointment request, task approval and usage. Add one feature at a time with a working test. Then implement remaining Phase 1 MVP; follow docs for phases 2–4. Distinguish test stubs, local simulated functionality and live integrations.

## Deliverables

- Complete original source, organized repo, README, .env.example without secrets, package lockfile if dependencies used, schema/migrations, sample seed data, test scripts and deployment instructions.
- Provide runnable ZIP and a candid feature-completion matrix.
- Run tests and render/inspect key responsive screens; provide evidence and summarize any failed/unrun tests.
- No paid account, real outbound action, or production deployment without explicit permission.

Begin by reading docs/PRODUCT_SPEC.md, docs/ARCHITECTURE.md, docs/DELIVERY_PLAN.md and docs/FEATURE_MATRIX.md. Work autonomously with sensible defaults and report decisions/limitations instead of asking unnecessary questions.

---
