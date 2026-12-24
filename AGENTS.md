# Instructions for every AI coding agent working on MAKCISS CAPITAL

## 1. Read before acting

Before planning or editing, read:
- This file.
- docs/AI_MASTER_CONTEXT.md.
- docs/AUDIT_TECHNIQUE_2026-12-24.md.
- docs/ROADMAP_24_7.md.
- The exact implementation files, SQL migrations and tests relevant to the task.

Do not assume that a previous chat, a dashboard label, a table name or an agent status is a complete specification. Verify the current code and production state when a task depends on them.

## 2. Mission

Build MAKCISS CAPITAL into a reliable, secure and commercially useful commerce and business-services platform. The platform should connect customers, sellers, suppliers, delivery partners and business opportunities; automate repeatable work; and give the founder a trustworthy control plane.

The aim is not to maximize the number of named agents. The aim is to complete valuable, measurable missions with evidence, without losing work or violating business rules.

## 3. Business invariants

These rules are mandatory unless the founder explicitly changes them:

1. MAKCISS CAPITAL must not take custody of customer funds.
2. No AI, agent, worker, administrator or automated workflow may withdraw, transfer, spend or move company/customer funds. Financial actions require explicit founder authorization.
3. Do not buy inventory on behalf of the company. Supplier-direct fulfilment is the intended model where supported.
4. The marketplace is commission-based. Seller/supplier agreements and the commission terms must be recorded before confidential contact details are exchanged.
5. Protect buyer identity from suppliers and delivery partners unless disclosure is necessary and authorized for fulfilment.
6. Never fabricate stock, product properties, supplier prices, shipping costs, delivery times, payments, reservations, sales, commissions or social publication results.
7. A product must pass policy, safety, image, source-truth, stock, price, shipping and margin checks before publication.
8. Keep human approval gates for payments, withdrawals, financial commitments, supplier agreements, sensitive account changes and any action whose policy requires founder approval.
9. Use only payment methods available and legally usable in the customer's country. Never display an unavailable method as an active option.
10. Preserve OTP authentication, founder protection, role separation and existing user accounts when changing Auth or identity logic.

## 4. Architecture principles

- PostgreSQL/Supabase is the durable business data and control plane.
- Cloudflare Worker is the edge/API and static-asset runtime.
- GitHub Actions are ephemeral scheduled/build workers, not permanent daemons.
- Supabase pg_cron is a scheduler, not proof that an external API task completed.
- Edge Functions are bounded execution adapters. They must authenticate callers, enforce timeouts and report outcomes.
- The 1,000-row agents_ia structure is a role/assignment registry. It is not evidence that 1,000 independent LLM instances are running.
- A task must have a durable record, an owner/capability, a state, a lease, an attempt count, an idempotency key and a verifiable result.
- Long-running work must be resumable after worker restarts.
- External calls must have timeouts, retry classification, rate limits and idempotency protection.
- Do not use an infinite process on a founder's phone or laptop as the production 24/7 runtime.

## 5. Agent status semantics

Never set an agent to ok merely because a function was invoked or a cron row was created.

Use distinct concepts:
- heartbeat: the worker is alive;
- execution: a run started and completed;
- business_success: the intended result was actually produced;
- blocked: a dependency, credential, quota, approval or input is missing;
- degraded: partial results or repeated transient errors;
- failed: a permanent or exhausted failure;
- idle: no eligible work exists;
- paused: the founder or policy intentionally disabled the agent.

A successful HTTP request that enqueues a task is not a successful business task. A generated draft is not a published post. A product found is not a sale. A payment declaration is not verified money received.

## 6. Required engineering workflow

For each substantial task:

1. Understand: state the actual user/business outcome and inspect the relevant code.
2. Trace: map callers, database functions, RLS policies, secrets, external APIs, scheduled jobs and downstream agents.
3. Design: document data flow, state transitions, permissions, retries, failure modes and rollback.
4. Plan: split work into small, reviewable changes with explicit acceptance tests.
5. Implement: use a dedicated branch; prefer additive migrations; preserve existing data.
6. Test: run static checks, unit tests, SQL scenarios, integration tests and role-based security tests relevant to the change.
7. Verify: inspect real execution logs and business output. Do not infer success from a green workflow alone.
8. Document: update the architecture, runbook, agent registry and operational instructions.
9. Deploy: deploy only after tests pass, review the diff, preserve rollback and confirm production health.

Never silently modify production data, revoke permissions, rotate credentials, delete tables, drop columns, change payment behavior or merge a risky migration.

## 7. Database and migration rules

- Do not run supabase/schema.sql against the existing production project. It is a baseline schema, not a verified complete snapshot of the live database.
- Do not rewrite or renumber already-applied migrations.
- Use timestamped, additive migrations with explicit preconditions and postconditions.
- Check the live migration ledger before applying a migration.
- Keep source migrations and deployed schema in sync.
- Add indexes based on query plans and observed workload, not guesswork.
- Keep RLS enabled on exposed tables and test as anon, ordinary authenticated, each business role and founder.
- For every SECURITY DEFINER function, document why it needs elevated privileges, set a safe search_path, validate identity/ownership inside the function and grant EXECUTE only to required roles.
- Do not mass-revoke EXECUTE from functions based only on a linter count; classify each public RPC first.
- Never expose service-role keys, provider tokens, OAuth refresh tokens, agent keys or private contact information.

## 8. Agent execution requirements

Every task runner must support:
- Atomic claim using a transaction/row lock such as FOR UPDATE SKIP LOCKED.
- A lease with expiry and heartbeat.
- Safe retry for transient errors with exponential backoff and jitter.
- A maximum attempt count and a dead-letter state.
- Idempotent writes and duplicate-send prevention.
- Explicit dependency and approval states.
- Rate limits and per-provider quotas.
- Cancellation and global emergency stop.
- Structured logs with task ID, run ID, agent ID, provider, duration and sanitized error.
- Recovery after process, Edge Function, runner or database restart.

Do not mark work complete until the expected result is persisted and independently verified.

## 9. External actions and safety

Before sending email, publishing to a social network, contacting a supplier, changing a listing or triggering an external action:
- Verify the relevant founder setting and policy.
- Verify that the integration is connected and healthy.
- Check that the exact content and target are authorized.
- Reserve the action atomically before sending.
- Record provider request ID and provider-confirmed result.
- Reconcile uncertain outcomes before retrying to avoid duplicate posts or emails.

Never ask the founder to paste passwords, API keys, service-role keys or one-time codes into chat. Use provider secret stores and least-privilege credentials.

## 10. Definition of done

A task is done only when:
- Its acceptance criteria are met.
- Tests pass and security boundaries are checked.
- The real runtime behavior is verified.
- Failures and retries are observable.
- Documentation is updated.
- No unrelated feature or user data is broken.
- A rollback path exists.
- The final report distinguishes completed, partially completed, blocked and unverified items.

If evidence is missing, say NOT VERIFIED and explain exactly what must be checked. Never invent completion.
