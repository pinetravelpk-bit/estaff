# Workforce AI

A multi-tenant "AI employees" product for eClick.pk: a business signs up, configures role-based AI
employees, gives them approved knowledge, and lets them answer questions, capture leads and take
appointment requests — with a person approving anything sensitive.

This folder is a **working early build**, not a finished product. What works, what is simulated and
what is not built is listed in [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md). The original brief
and specification are kept in [docs/spec/](docs/spec/).

It lives in the `workforce-ai/` folder of the estaff.pk repository but is a separate application:
its own `package.json`, database and build. The estaff.pk site does not import it and its deploy
script does not ship it (see "Relationship to the estaff.pk site").

## What you can do today

1. Create an organization and sign in; invite team members with roles.
2. Pick one of 20 role templates (or a blank one) and edit its name, instructions and tone.
3. Add approved knowledge (pasted text or a `.txt` / `.md` / `.csv` file).
4. Choose which tools the employee may use and whether a person must approve each one.
5. Test it in a sandbox that writes nothing, then activate, pause, archive or roll back.
6. Chat with it inside the dashboard: answers quote your knowledge and name the source; if nothing
   matches, it says so and offers a person.
7. See captured leads, appointment requests, the approvals queue, simple workflows, usage against
   plan limits, and an audit log.

## Run it locally (no paid service needed)

Requirements: Node.js 22.13+, PostgreSQL 16 with the `pgvector` and `btree_gist` extensions.
Redis is optional (only for the background worker).

```bash
cd workforce-ai
```

```bash
docker compose up -d db redis
```

```bash
cp .env.example .env.local
```

```bash
npm ci
```

```bash
npm run db:migrate
```

```bash
npm run dev
```

Open http://localhost:3000 and create a workspace. Optional demo data (a fictional guest house, with a
random password printed once):

```bash
npm run db:seed
```

Without Docker, install PostgreSQL 16 and pgvector yourself (on Debian/Ubuntu:
`apt-get install postgresql-16 postgresql-16-pgvector`), create a database, and point `DATABASE_URL`
at it. The first migration runs `CREATE EXTENSION vector` and `btree_gist`, which needs a superuser
(or have a superuser create both extensions once, then use a normal role).

To run the whole stack in containers (web + worker + migrations):

```bash
docker compose --profile app up --build
```

### Configuration

All settings are in [.env.example](.env.example). None is a secret.

| Variable | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | local `workforce_dev` | PostgreSQL connection string |
| `APP_URL` | `http://localhost:3000` | Public base URL. Requests from any other origin are rejected, so it must match the address in the browser |
| `QUEUE_MODE` | `inline` | `inline` runs jobs inside the request; `bullmq` queues them in Redis for `npm run worker` |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Only used when `QUEUE_MODE=bullmq` |
| `AI_PROVIDER` | `offline` | `offline` or `ollama` |
| `OLLAMA_URL`, `OLLAMA_MODEL` | — | Local Ollama server and chat model |
| `EMBEDDINGS_PROVIDER` | `offline` | `offline` or `ollama` |
| `OLLAMA_EMBED_MODEL` | — | A 768-dimension embedding model, e.g. `nomic-embed-text` |
| `COOKIE_SECURE` | `false` | Set `true` when served over HTTPS |
| `SITE_INDEXING_ENABLED` | `false` | Public pages ask search engines not to index them unless this is `true` |

### The two AI modes — read this before judging answer quality

- **Offline mode (default)** is *not* a language model. It finds the passages in your knowledge
  that share words with the question and quotes the best-matching sentences, naming the source. It
  is deterministic and free, and it cannot rephrase, reason, translate or follow the "instructions"
  field. Search is word-overlap, so "car" does not find "vehicle". It exists so the whole product can
  be developed and tested with no model at all. The interface labels every such reply.
- **Ollama mode** sends the question, the retrieved passages (fenced as untrusted data) and the
  employee's instructions to a model on your own Ollama server and streams the reply. The adapter is
  tested against a protocol stand-in only. **It has not been run against a real model in this
  build**, so answer quality, speed and prompt-injection resistance with a real model are unknown.

In both modes, tool use (saving a lead, requesting an appointment, handing over) is decided by fixed
rules — an email address, a phone number, a date and time, a request for a person — not by the model.
That makes actions predictable, and it also means the employee misses requests phrased in ways the
rules do not cover.

## Tests

```bash
npm run typecheck
```

```bash
npm test
```

`npm test` needs a database whose name contains `test` (default `workforce_test`; the suite refuses
any other name because it truncates tables). The queue test uses Redis and is skipped if Redis is
not reachable.

Browser run of the whole journey against a running app, with screenshots:

```bash
BASE_URL=http://localhost:3000 npm run test:e2e
```

This needs Playwright and a Chromium build, which are **not** dependencies of this project
(`npm i -D playwright && npx playwright install chromium` — free and open source).

### Results from this build (27 Dec 2026)

| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| `next build` | succeeds |
| `vitest run` | 55 tests in 7 files, all pass (including the Redis worker test) |
| Browser journey (`tests/e2e/slice.mjs`, production build, offline mode) | 14 of 14 steps pass; no console errors or 5xx responses; 13 pages checked for sideways scrolling at phone width |

The browser run found two phone-layout faults (the Leads and Usage pages scrolled sideways) which
were fixed before the final run. Screenshots from the final run are in
[docs/screenshots/](docs/screenshots/).

What the automated tests cover: the full sign-up-to-usage journey; cross-tenant access to every
resource type; each role's permissions; invitations; same-origin checks; sign-in rate limiting;
approve-twice, reject and retry races; overlapping appointment requests; idempotency keys; contact
de-duplication; workflow run-once guarantees; sandbox isolation; handover; pause and rollback;
instruction-like passages in knowledge; monthly budget; streaming.

### What was not verified

- **Docker**: `Dockerfile` and the `app` profile of `docker-compose.yml` were written but never
  built or run (no Docker daemon was available). The `db` and `redis` services use stock images.
- **A real Ollama model**: never run (see above).
- **Accessibility**: built with labels, roles, focus states and keyboard-usable controls, but no
  screen-reader or automated accessibility audit was run.
- **Browsers**: only Chromium, at one desktop and one phone size.
- **Load, backup/restore and security testing**: none performed. No external security review.

## How it is built

- **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4**, one deployable ("modular
  monolith"). The versioned REST API (`/api/v1/...`) is a framework-independent module in
  `src/server/api`, mounted by a single Next route; tests call it directly.
- **PostgreSQL + pgvector** through Drizzle ORM. Every tenant table carries `org_id`; lookups are
  always scoped by it, and cross-tenant references are blocked by composite foreign keys.
- **BullMQ + Redis** for background jobs (knowledge indexing, workflow runs), with an inline mode
  that needs no Redis.
- **Sessions**: scrypt password hashes; an opaque random token in an HttpOnly, SameSite=Lax cookie,
  stored hashed; membership and role re-read on every request.

```
src/app          pages (marketing, auth, dashboard) and the API mount
src/components   interface components
src/server       domain modules: agents, knowledge, engine, tools, tasks, crm, appointments,
                 workflows, usage, orgs, auth, api
drizzle          SQL migrations
tests            unit, API-level and browser tests
worker           background worker entry point
```

### Decisions that differ from the brief, and why

| Brief | Built | Reason |
|---|---|---|
| Prisma "or equivalent ORM" | Drizzle | Plain SQL migrations, native `vector` column, no engine binary to download |
| Modular backend, "NestJS/Fastify" suggested | Modules inside the Next.js app | One process to run and deploy at this stage; the API module has no Next.js dependency and can be moved out |
| Vector search | Exact nearest-neighbour search within a tenant, no ANN index | Correct tenant filtering is simple and exact; fine up to tens of thousands of passages per tenant. An HNSW index is a later optimisation |
| Model decides tool calls | Fixed rules propose tools | Works identically with no model, and a model cannot be talked into an action |
| shadcn/ui | Hand-written components in the same style | No generator step or extra dependencies |

## Security notes

- Permissions and tenant checks are enforced on the server for every API route and page; the
  interface only hides what the server would refuse anyway.
- The AI has no database, shell, file, web or outbound access. Its three tools each write one
  internal record through validated input, and each can be switched off or put behind approval.
- Knowledge and customer messages are treated as untrusted: passages that look like instructions
  to the AI are flagged at indexing time and never used; in Ollama mode sources are fenced in the
  prompt. This reduces prompt-injection risk; it does not eliminate it.
- An action is reported as done only after the record is written and read back.
- **Before putting this on the internet**: serve it over HTTPS with `COOKIE_SECURE=true`; put it
  behind a reverse proxy that sets `X-Forwarded-For` itself (the rate limiter trusts that header);
  note that the rate limiter is in memory, per process, and resets on restart; add password reset
  and email verification (neither exists); change the database password; do not expose PostgreSQL
  or Redis ports.
- No provider secrets are stored today because no provider needs one. Adding a paid provider
  requires encrypted secret storage first.
- Not for regulated or sensitive data (health, HR decisions, payments) without a separate privacy
  and compliance review. Nothing here makes employment or healthcare decisions.

## Costs

Development and local use cost nothing beyond your own computer: every component is open source.
**Running it for real customers is not free.** Expect to pay for:

| Item | Needed when | Rough nature of cost |
|---|---|---|
| A server (VPS) for the app, PostgreSQL and Redis | Any hosted use | Monthly; grows with customers |
| A GPU server, or enough CPU/RAM, for Ollama | Generative answers | Monthly; the largest likely cost. A small VPS will be slow or unusable for real-time chat |
| A commercial model API instead of Ollama | If you choose one (no adapter is built) | Per token |
| Domain, TLS (free via Let's Encrypt), backups, monitoring | Hosted use | Small monthly |
| Email provider | Invitations, password reset, follow-ups (not built) | Free tier, then per message |
| WhatsApp Business, telephony/voice | Those channels (not built) | Per conversation / per minute, plus provider fees |
| Payment processor | Charging customers (not built) | Per transaction |

No paid account was created, no paid API was called and nothing was deployed while building this.

## Deployment (when you decide to)

Not deployed anywhere. To host it: provide PostgreSQL 16 with pgvector and (optionally) Redis; set the
environment variables above with `APP_URL` equal to the public HTTPS address; run `npm ci`,
`npm run build`, `npm run db:migrate`, then `npm run start` (and `npm run worker` if
`QUEUE_MODE=bullmq`) under a process manager behind a TLS reverse proxy. Back up the database with
`pg_dump` on a schedule and test a restore — knowledge, conversations and customer contacts all live
there. With several web processes, the in-memory rate limiter must be replaced by a shared one.

## Relationship to the estaff.pk site

The parent repository is the estaff.pk website. Two small changes keep the two apart:

- the root `tsconfig.json` excludes `workforce-ai`, so the site's type-check ignores it (the site's own
  build was not re-run after this change — its dependencies were not installed in the build environment);
- the root `.gitattributes` marks `workforce-ai` as `export-ignore`, so `scripts/deploy.sh` (which
  uses `git archive`) does not upload it to the estaff.pk server.

If Workforce AI should live in its own repository, this folder can be moved as-is.
