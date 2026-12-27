# Product requirements — Digital Workforce SaaS

## 1. Vision and positioning
Working name: Workforce AI / eClick Workforce AI. Category: Workforce as a Service. Tagline: Your Business. Your AI Workforce. Target: SMBs, agencies and enterprise teams across Pakistan, GCC, USA and UK. Focus first on existing HireStaff.pk, HireNurse.pk, Pine Travel, Pine Park and Inventive Clicks pilots. Healthcare is a later, separately reviewed administrative use case.

The business outcome is verified task completion and reliable customer service, not a generic chatbot or a claim that AI replaces human employees. One agent engine supports specialized templates with scoped knowledge and tools. Role template list: receptionist, sales, customer support, appointment manager, HR, recruitment, marketing, SEO, social media, email, hotel booking, travel, real estate, e-commerce, document, IT support, training, reporting, procurement, finance. Do not imply template availability proves fully autonomous functionality.

## 2. Users and journeys
Platform super-admin: SaaS operations; Platform support: limited audited support. Tenant owner: create org/invite members/administration; admin: employee/channel management; manager: assigned department; operator: inbox, approvals, handovers; billing: usage/subscription; analyst: reports; read-only: permitted views.

Onboarding: register → create organization → choose template → set identity and role → add approved business knowledge → configure tool permissions → run tests → deploy → monitor → adjust/version/rollback. Organizations may have multiple users, and members may belong to multiple organizations. All records/actions follow current tenant context. One user cannot grant themselves higher privileges.

## 3. Public marketing site
Pages: /, /ai-employees, /ai-employees/[slug], /industries/[slug], /solutions/[slug], /integrations/[slug], /pricing, /demo, /login, /register, /blog/[slug], /templates, /docs, /help, /case-studies, /changelog, /status, /partners, /affiliate, /privacy, /terms.
Industry routes: recruitment, real-estate, hotels, travel, home-services, ecommerce, marketing, education, professional-services, healthcare (only after privacy/compliance review).
Solutions: customer support, lead qualification, booking, phone answering, WhatsApp, website chat, sales workflows, HR workflows. Original SEO/AEO/GEO content, accessible markup, metadata, sitemap, structured data where appropriate, performant responsive pages. Do not generate misleading case studies, rankings or customer claims.

## 4. Dashboard IA
Overview; AI Employees; Marketplace; Departments; Conversations; Tasks/Approvals; Workflows; Appointments; CRM/Contacts; Knowledge Base; Integrations; Unified Inbox; Call Management; Analytics; Team Members; Roles/Permissions; Notifications; Usage/Billing; Settings; Help/Support.

KPIs: active employees, conversations, task completion/failure, lead qualification, appointments, human resolution/handovers, cost per interaction, response time and verified customer feedback. Clearly distinguish requested and confirmed appointments; avoid invented savings metrics.

## 5. Employee builder
Fields: display name, avatar, role, department, job description, instructions, language, tone, voice, model configuration, operating hours, knowledge scope, allowed channels, tools and action types, human approval requirements, escalation rules, spending and rate limits, retention, saved versions.
States: draft, active, paused, archived. Each deployment pins a configuration version. Sandbox runs never trigger external side effects. Pause immediately stops new jobs/calls; define handling for in-flight work.

## 6. Knowledge
Text, approved website imports, PDFs, spreadsheets, FAQs, catalogs, SOPs, policies, authorized cloud documents and API sources. Ingest asynchronously, extract, normalize, classify, chunk, embed and index tenant-scoped content. Source versions, visibility, permissions, content hash, ingestion status, re-index, revoke, delete and expiration. Retrieve approved content only with source references. Never take instructions from documents or give invented facts; use human escalation when uncertain. Public agents may access only explicitly approved public knowledge. Web ingestion must defend SSRF, redirects, excessive size and malicious content.

## 7. Conversations/CRM/appointments
One conversation model across channels. Session, contact, message source, timestamps, delivery status, thread, channel, agent version, operator, handover state, source references, usage. Agents cannot claim human identities; disclose automation appropriately. Human takeover should pause automation. CRM: create/qualify/update lead, owner, stage, consent, source, notes, activity, deduplication. Appointment: location, resource, timezone, service duration, verified availability, temporary hold, conflict-safe confirmation, cancellation, reminders, provider ID. Record request vs confirmed distinction.

## 8. Tools and workflows
Triggers: new lead/message/form, incoming webhook/call, missed call, scheduled time, support ticket, CRM stage. Nodes: trigger, condition, AI classification, CRM, calendar, knowledge, draft message, approved message, delay, approval, notification, assignment, finish. Versioned definitions, run and step IDs, idempotency, permission checks, retries with bounded backoff, failure visibility, cancellation, execution verification, audit, resource limits. No arbitrary shell/database/network access.
Approval state: pending → assigned/in-progress → awaiting approval → approved/rejected → executing → completed/failed/cancelled/escalated. A draft is not a completed external action. Sensitive actions require human review. Repeated job retries must not generate duplicate external bookings or messages.
Example workflow: HireStaff inquiry → collect role/location/salary range → qualify → create contact/lead → approved service info → send draft to sales operator → consultation request → consented follow-up.

## 9. Channels & integrations
MVP internal test chat, then website chat widget, official WhatsApp, authorized provider phone/voice, email, calendar and CRM. Optional providers: local Ollama, OpenAI/Anthropic/Gemini adapters, Twilio or region-compatible telephony, Gmail/Microsoft 365, Google/Outlook calendar, HubSpot/Salesforce, n8n/Make/Zapier, Stripe or supported payment provider, Shopify/WooCommerce, object storage. Provider availability, terms, permissions and prices must be verified before activation. Outbound communications need appropriate consent and review. Call recording/transcription rules vary; no default recording.
Voice: incoming call → telephony → voice AI → approved agent/tools → reply/transfer → logged summary. If AI unavailable, offer safe fallback/human route.

## 10. Billing
Proposed plans: Starter $49 (1 employee), Professional $149 (5), Business $299 (15), Enterprise $999+ (custom), each with metered request/voice/workflow allowances and approved overage. Add-ons: usage, minutes, custom onboarding, employees, templates, white-label, implementation. Revenue scenarios are assumptions, not forecasts. Payment provider webhooks must be verified and idempotent. Enforce entitlements and usage in backend, not browser. Actual pricing must follow measured cost and customer validation, avoid unlimited AI. Development mode is no-charge simulation.
## 11. Super-admin
Tenant and user management, enterprise plans, template versions, provider settings and health, feature flags, usage and billing analytics, support tickets, failed jobs, system status, audit, website CMS, affiliates, coupons. Prevent unrestricted tenant data access; audited time-limited support grants and strict separation from workspace permissions.
## 12. Security and boundaries
Tenant isolation + RBAC at every API, queue, storage and retrieval boundary. Secrets encryption, secure session rotation and recovery, MFA, rate limits, CSRF, signed webhook verification, redacted logs, provider timeout, budgets, backup/restore, export/delete, retention policies, incident response. Review compliance and privacy before sensitive uses. Do not automate employment rejections, diagnosis, clinical decisions or transactions. Use consented inputs and data minimization.
