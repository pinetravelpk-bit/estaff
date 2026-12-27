# Feature status — candid

Status words used here:

- **Working** — implemented, stored in PostgreSQL, enforced on the server and covered by an automated test.
- **Local simulation** — behaves as described but stands in for something real (a model, a payment, a delivery).
- **Adapter only** — code exists and is tested against a stand-in, never against the real service.
- **Not built** — nothing in the codebase does this.

Last updated 27 Dec 2026. Evidence: 55 automated tests and a 14-step browser run (see README).

## Vertical slice requested in the brief

| Step | Status | Notes |
|---|---|---|
| Sign up, create tenant | Working | No email verification, no password reset |
| Create / activate agent | Working | 20 templates + blank; immutable versions; activate, pause, archive, roll back |
| Ingest knowledge | Working | Pasted text and `.txt`/`.md`/`.csv` up to 200,000 characters. No PDF, Word or website import |
| Test local chat | Working, **local simulation** by default | Offline mode quotes knowledge; it is not a generative model |
| Conversation history | Working | Transcript with sources and action outcomes; operator takeover and reply |
| Lead capture | Working | From chat (rule-based) or manual; contacts de-duplicated by email/phone |
| Appointment request | Working | A request that holds a slot; a person confirms. No calendar sync |
| Task approval | Working | Approve / reject / retry; runs exactly once; result verified |
| Usage | Working | Replies counted per month against plan limits; limit enforced |

## By area

| Area | Status | What exists | What is missing |
|---|---|---|---|
| Accounts & organizations | Working | Register, sign in/out, several organizations per user, switching | Password reset, email verification, MFA, SSO, account deletion |
| Roles | Working | Owner, admin, operator, analyst, billing; enforced per route and page; last-owner protection | Custom roles, per-employee permissions |
| Invitations | Working | One-time 7-day link, revocable | Email delivery — the link must be shared manually |
| Tenant isolation | Working | `org_id` scoping everywhere, composite foreign keys, cross-tenant requests return 404 | PostgreSQL row-level security as a second layer; external review |
| Agent builder | Working | Name, department, description, instructions, language, tone, knowledge scope, tools and approval rules | Visual flow editor, per-channel settings, evaluation sets |
| Templates ("marketplace") | Working | 20 role templates with duties and boundaries | Publishing, third-party templates, industry packs. Templates are job descriptions, not separately trained models |
| Knowledge base | Working | Chunking, embeddings in pgvector, per-source visibility, employee scoping, duplicate detection, re-index, stale warning, injection flagging | PDF/DOCX/spreadsheet/website import, file storage, scheduled re-crawl |
| Retrieval | Working, **local simulation** by default | Offline vectors are word-overlap, not semantic | Semantic quality depends on a real embedding model (adapter only) |
| AI answers | **Local simulation** (offline) / **Adapter only** (Ollama) | Offline extractive answers with citations; refusal when nothing matches; Ollama streaming adapter | Real-model testing and evaluation; commercial providers; multilingual quality checks |
| Tools | Working | Capture lead, request appointment, hand over — validated input, idempotent, verified | Any tool that contacts the outside world |
| Tool selection | Working (rule-based) | Email, phone, date/time and "talk to a person" patterns, English-centric | Model-driven tool use; Urdu/Arabic phrasing |
| Conversations & handover | Working | Sandbox and internal live channel; streaming; takeover, operator reply, return to AI, close | Assignment, notifications, public channels |
| CRM | Working | Contacts, leads, stages, consent flag, de-duplication | Pipelines, owners, notes, import/export, external CRM sync |
| Appointments | Working | Requests, overlap prevention across the organization, confirm/complete/cancel, timezone-aware | Staff calendars, opening hours, availability, reminders, Google/Outlook sync |
| Approvals & tasks | Working | Queue with decision notes; atomic claim; retry of failures | Assignment, due dates, notifications |
| Workflows | Working (simple) | One trigger (manual or lead created) → one action (task or draft); run-once per event | Multi-step graphs, conditions, schedules, more triggers |
| Drafted messages | **Local simulation** | Approved drafts are recorded as "not sent" | Any sending (no email/WhatsApp/SMS channel) |
| Background jobs | Working | BullMQ worker with retries, or inline mode | Dead-letter handling, job dashboard |
| Usage & plans | Working / **Local simulation** | Real counts and enforced limits; plans switch without charge | Payments, invoices, metered billing, trials |
| Audit log | Working | Who did what, without message bodies or contact details | Tamper-evidence, export, retention policy |
| Integrations page | Working | Honest status and cost note for each model/channel | The integrations themselves |
| Public site | Working | Home, role pages, pricing; not indexed by search engines unless enabled | Legal pages, real pricing decisions, SEO work, case studies |
| Dashboard UI | Working | Responsive (desktop and phone), loading/empty/error states | Accessibility audit, dark mode, localisation (English only) |
| Website chat widget | Not built | — | Embeddable widget, public rate limits, public-only knowledge scope |
| WhatsApp / voice / email / SMS | Not built | — | Provider accounts, consent rules, adapters |
| Calendar sync | Not built | — | — |
| Payments | Not built | — | — |
| Platform (super) admin | Not built | — | — |
| Analytics beyond counts | Not built | Overview shows live counts only | Answer-quality metrics, funnels, exports |
| Data export / deletion | Not built | Sources and workflows can be deleted | Per-contact erasure, full tenant export, retention |
| Monitoring & backups | Not built | `/api/v1/health` only | Error tracking, metrics, automated backups |
| Deployment | Not done | Dockerfile and compose written, **not built or run** | A real deployment, TLS, hardening |

## Not production-ready

This build has not had a security review, load test, accessibility audit or real-model evaluation.
It should not be offered to paying customers, or given real customer data, until those are done and
the "Before putting this on the internet" list in the README is addressed.
