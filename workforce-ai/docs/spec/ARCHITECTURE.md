# Production architecture and migration

## Current runnable baseline
Dependency-free Node.js 22.13+/SQLite, server-side cookie sessions, tenant-scoped SQL, static responsive dashboard, keyword knowledge retrieval and optional local Ollama chat. It is a development prototype only.

## Target architecture
- Next.js App Router + TypeScript marketing site and dashboard; accessible Tailwind + shadcn UI. Use SSR for public pages; authenticated app uses scoped APIs.
- Modular NestJS/TypeScript service (or equivalent) with REST v1, streaming SSE, OpenAPI; single deployable initially.
- PostgreSQL + Prisma migrations and pgvector; organization-aware constraints and indexed queries. Prefer explicit tenant authorization plus database-level defense in depth.
- Redis for limits/cache, BullMQ for durable asynchronous ingestion/workflows with deduplication and bounded retry.
- S3-compatible private storage; signed URLs, validated uploads, size quotas, malware review.
- Agent engine separates model adapter, scoped retrieval, policy evaluator, tool registry, validators and execution service.
- Dedicated widget frontend with isolated public channel session and anti-abuse controls.
- Object storage, error monitoring, redacted log collection, health checks, CI/CD, secrets management. Docker Compose for development; managed/self-hosted production according to measured load.

## Suggested monorepo
apps/web, apps/api, apps/worker, apps/widget
packages/db, packages/agent-engine, packages/ai-providers, packages/tool-registry, packages/workflow-engine, packages/ui, packages/shared-types, packages/validation, packages/config
infra/docker, infra/deploy, docs, tests, .github/workflows

## Database design (production)
Core: organizations, users, organization_members, roles, permissions, role_permissions, departments, sessions.
Agents: agents, agent_templates, agent_versions, agent_permissions, agent_tools, deployment_channels.
Knowledge: knowledge_bases, knowledge_sources, documents, document_versions, document_chunks, ingestion_jobs.
Business: contacts, leads, appointments, support_tickets, conversations, messages, handovers.
Automation: workflows, workflow_versions, workflow_runs, workflow_step_runs, tasks, task_executions, approvals, idempotency_keys.
Platform: integrations, encrypted_credentials, provider_usage_events, plans, entitlements, subscriptions, invoices, notifications, audit_logs, feedback, settings.
Use UUID IDs, timestamps, org_id on tenant entities, composite constraints to protect tenant relationships; no globally shared tenant embeddings. Example agent fields: id, org_id, department_id, template_id, name, description, status, current_version_id, created_by, timestamps. Versions store schema-validated instructions, model config, language, voice, knowledge scope, permissions, budget and escalation policy. Usage records are immutable and provider-specific. Define retention and deletion interactions with audit requirements.
Use migration tools, test backups and restore. SQLite local schema in src/db.mjs provides a practical starting structure, not finished production schema.

## API contract target
/api/v1/organizations, /organizations/current, /members, /invitations, /roles
/agents, /agents/:id, /agents/:id/test, /deploy, /pause, /rollback
/conversations, /conversations/:id/messages, /handover
/knowledge/sources, /knowledge/documents, /knowledge/search
/contacts, /leads, /appointments, /tickets
/workflows, /workflows/:id/run, /tasks, /approvals/:id/approve, /reject
/integrations, /notifications, /analytics/overview
/billing/usage, /billing/checkout, /webhooks/:provider
/admin/tenants, /admin/templates, /admin/health (platform authorization, not tenant owner).
Methods: GET read, POST create/execute, PATCH modify, DELETE only with authorization. Explicit JSON schemas, pagination, idempotency keys, status/error envelope, signed webhooks. Current local endpoints are /api/* and are documented by src/server.mjs/tests. Keep a compatibility adapter or migrate UI and API together.

## Agent execution architecture
Input → tenant/user/channel check → resolve pinned agent config → classify request → authorized source retrieval → model response or structured proposed tool operation → schema and permission validation → approval when required → durable queued action → result verification → user-facing response/audit/usage.
Model text never authorizes operations; tool contract should include allowed roles, scope, resource ownership, effect, input schema, approval policy, idempotency and timeout. No success claims before tool confirms. Do not inject all documents into prompts. Keep context and token budgets, measure quality and costs, use source citations.
## Migration order
1. Keep current tests as behavioral baseline. Port API to versioned TS modules with validation.
2. Replace SQLite with PostgreSQL/Prisma and tenancy constraints; write migration and test data isolation.
3. Rebuild dashboard/public pages in Next.js; preserve functional API contracts.
4. Add durable jobs, RAG with embeddings, public widget, role management, recovery, secrets, audit.
5. Build provider adapters behind feature flags; verify credentials, regional requirements and costs; sandbox tests.
6. Implement real metered billing, subscription events and authorized production operations.
7. Security/privacy and load review; no regulated production data until approved.
