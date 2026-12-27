# Development plan, milestones and acceptance

## Phase 1: 13-week target MVP
1. Product requirements, designs, threat model, target architecture
2. Repo setup, migrations, auth, organization onboarding
3. Membership, roles, dashboard, tenant authorization
4. Agent templates and no-code builder, versions, deploy/pause
5. Knowledge ingestion, RAG and source permissions
6. Conversation engine, model providers, streamed responses
7. Website widget and unified inbox, handover
8. CRM, leads, contact deduplication and assignment
9. Calendar availability, request/booking, conflict verification
10. Workflow editor, rules, task approvals and jobs
11. Usage metering, plan entitlements, sandbox payments
12. Security, analytics, super-admin, monitoring
13. Browser/API testing and pilot with existing companies, launch fixes

Target assumptions: experienced small team; 1 product owner, 1 designer (part-time possible), 1 frontend engineer, 1–2 backend/AI engineers, QA, part-time DevOps. This is a planning estimate, not a promise.

## Phases 2–4
Months 4–6: official WhatsApp, inbound voice, email, multilingual support, more integrations, advanced workflow editor, agency accounts. Months 7–9: professional marketplace, additional industry packs, white-label, reporting and enterprise roles. Months 10–12: SDK, mobile application if justified, partner templates, enterprise SSO, advanced multi-agent workflows; regional deployments if needed.
## Pilot
HireStaff.pk: staffing requirement capture, consultation routing; Pine Travel/Pine Park: package/room inquiries, request bookings; Inventive Clicks: marketing lead and consultation handling. Validate with five representative pilots before large-scale marketing. Healthcare only nonclinical admin after separate privacy/compliance review.
## Acceptance criteria
- Auth, org membership, invitation, recovery, tenant switching, and server authorization.
- No cross-tenant API, search, file or worker access under adversarial tests.
- Beginner can create employee, import knowledge, test, activate, pause and rollback.
- Agent response tied to approved accurate sources; unsupported questions escalate.
- Public chat widget has rate limits and public-only data scoped to channel.
- CRM captures real lead and dedupes; appointment confirmed only with verified live availability.
- Approvals cannot be bypassed; failed actions retry without duplicates; audit traces each action.
- Accurate usage and enforced budgets; real billing only after sandbox tests and approval.
- No provider calls without configuration; status visible for unavailable integrations.
- Responsive desktop/mobile, keyboard accessible, clear loading/error states, no fake metrics.
- Security review, backups restored, data export/delete, logs redacted, incident plan.
## KPIs
Correct answers against reference set, task success (verified), escalation, latency, lead quality, actual appointments, customer satisfaction, cost per conversation and revenue/retention. Track spend by model and provider. Revenue scenarios (e.g. 250 customers x $149 = $37,250 monthly gross) are illustrative, not forecasts.
## Acquisition
Pilot first. Pakistan Urdu/English and WhatsApp after provider setup; GCC Arabic/English recruitment and property; USA/UK home services, agencies and receptionist. SEO/AEO/GEO, industry landing pages, real case studies, Search Ads when budget authorized, LinkedIn outreach, demo videos, referral and partner resellers. Validate willingness-to-pay before scaling acquisition.
