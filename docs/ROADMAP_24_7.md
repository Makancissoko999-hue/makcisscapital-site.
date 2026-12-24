# MAKCISS CAPITAL — Roadmap to reliable 24/7 agent execution

Objective: make every important agent mission durable, observable, resumable, secure and measurable. This roadmap is an implementation specification, not a claim that the work is already deployed.

## 1. Target architecture

Use Supabase as the durable control plane, with a small number of dispatchers and bounded workers. Keep Cloudflare and GitHub Actions as execution adapters where their capabilities are appropriate.

### Control plane

Recommended logical entities:
- agent_registry: agent identity, version, capabilities, department, owner, enabled state, concurrency and policy.
- agent_tasks: durable task request, payload reference, priority, dependency, schedule, state and idempotency key.
- agent_runs: each execution attempt, worker, start/end time, duration, provider, cost and outcome.
- agent_leases: claim owner, claimed time, lease expiry and heartbeat.
- agent_events: append-only state transitions and sanitized diagnostics.
- agent_dead_letters: exhausted or permanently failed tasks with explicit resolution.
- agent_quotas: provider/model/account quota and reset windows.
- agent_approvals: founder approvals and decision evidence.
- integration_health: provider connection state, last success, last error and next retry.
- agent_metrics: queue depth, oldest age, throughput and business output.

Names are proposals. Before migration, inspect existing tables and functions to avoid duplicate concepts.

## 2. Task lifecycle

Use an explicit state machine:

queued → claimed → running → succeeded

Alternative transitions:
- running → waiting_dependency
- running → waiting_approval
- running → failed_retryable → queued
- running → failed_permanent → dead_letter
- claimed/running → queued when a lease expires and the task is safe to retry
- any non-final state → cancelled when authorized

Every transition must be validated server-side and recorded.

### Atomic claim

A worker should claim a bounded batch in a transaction using FOR UPDATE SKIP LOCKED, then write:
- worker ID;
- lease token;
- claimed timestamp;
- lease expiry;
- attempt number;
- idempotency key.

A task must not be claimable by two workers at once. The lease token must be checked on heartbeat and completion.

### Lease and recovery

- Short jobs: short leases and frequent heartbeat.
- Long jobs: renew lease periodically.
- Worker crash: lease expires and the task returns to retryable queue.
- External action with uncertain response: enter reconciliation_required; do not blindly resend.
- Exhausted attempts: dead-letter and notify the founder/owner.

### Retry policy

Classify errors:
- transient network/5xx/timeouts: retry with exponential backoff and jitter;
- provider rate limit: wait for provider reset;
- invalid credentials: blocked until owner reconnects;
- invalid input/policy refusal: permanent failure;
- missing founder approval: waiting approval;
- no eligible work: idle, not failure;
- quota exhaustion: blocked/degraded, with next eligible time.

Never use unbounded retries.

## 3. Dispatching and capacity

The current travail_reel() list has 1,865 distinct work items against 950 specialist slots. The replacement must not require one permanent specialist row for every persistent monitoring item.

Use:
- priority queues by department;
- per-department concurrency limits;
- weighted fair scheduling;
- task age escalation;
- maximum active leases;
- a reserved capacity for P0/P1 tasks;
- dynamic worker pool sizing;
- a clear queue-depth and oldest-task-age dashboard.

Persistent monitoring should be a recurring task definition that creates bounded executions, not a permanent assignment that occupies a specialist forever.

## 4. Agent execution adapters

Each task type should declare one adapter:
- sql: short database-only logic;
- edge_function: external API or bounded Deno task;
- github_action: heavy batch or CI operation;
- cloudflare_worker: edge/API or scheduled worker;
- llm: model inference with provider and quota policy;
- human: founder/admin action.

The orchestrator chooses an adapter based on capability, policy, budget and availability. Do not run an expensive LLM when deterministic SQL or a normal HTTP call is sufficient.

## 5. AI provider router

For each AI mission, define:
- task/model requirement;
- provider order;
- maximum tokens/time;
- daily and monthly budget;
- image capability;
- data handling rules;
- retry rules;
- quality checks;
- fallback model;
- model/version used for the result.

For product judging:
1. Validate source data and product policy without AI first.
2. Use image-capable model only when required.
3. Validate generated copy against supplier source and numeric claims.
4. Record model, prompt version, image-read status and verdict.
5. Keep waiting when photos are not successfully inspected.
6. Use local Qwen as a bounded provider, not as an untracked infinite job.
7. Avoid having two schedulers claim the same product.

The existing Cloudflare AI and Qwen paths must be unified behind the same task claim and verdict contract.

## 6. Monitoring and observability

The founder dashboard must separate:

### Technical health
- last heartbeat;
- last run start/end;
- execution duration;
- last successful run;
- current queue depth;
- oldest pending task;
- expired leases;
- retries and dead letters;
- provider latency and quota;
- last deployment version.

### Business outcome
- records discovered;
- records verified;
- products approved/published;
- posts confirmed published;
- clicks and visits;
- qualified leads;
- reservations/orders;
- verified payments;
- fulfilments;
- commissions reconciled.

### Blocked reason
Examples:
- missing credential;
- disconnected account;
- daily quota exhausted;
- no eligible product;
- supplier stock stale;
- shipping/margin below threshold;
- founder approval required;
- provider unavailable;
- no customer demand/traffic.

A task can be technically healthy but commercially blocked. Display that accurately.

## 7. External action safety

For email, social posts, supplier outreach and other external actions:
1. Validate authorization and founder settings.
2. Validate target, content and policy.
3. Atomically reserve the action with an idempotency key.
4. Send once.
5. Store provider request ID.
6. Poll or reconcile final state.
7. Record a provider-confirmed result.
8. Retry only when the previous outcome is known to be safe.

For email invitations, use an atomic claim/reservation before sending and mark sent only after provider acceptance. For social posts, do not mark a draft as published based only on a successful enqueue response.

## 8. Security and governance

- Keep RLS enabled.
- Review all SECURITY DEFINER functions.
- Set safe search paths.
- Minimize EXECUTE grants.
- Verify Edge Function caller identity or JWT.
- Use GitHub OIDC for GitHub-to-Supabase automation where suitable.
- Store secrets in provider secret stores or protected vault.
- Use least-privilege agent credentials.
- Keep financial operations founder-only.
- Maintain global emergency stop.
- Require explicit approvals for high-impact external or financial actions.
- Audit every privileged operation.

## 9. Implementation phases

### Phase 0 — Baseline and source integrity
- Back up the database and verify restore process.
- Freeze risky production changes.
- Restore missing deployed Edge Function sources to GitHub.
- Reconcile all 237 applied migration records against tracked migration files.
- Export a production schema snapshot.
- Inventory secrets by name and owner without exposing values.
- Record current cron and provider health.

Exit criteria: source and live deployment differences are known; backup/restore is proven; no secret is committed.

### Phase 1 — Agent contract and truthful status
- Introduce canonical state semantics.
- Separate heartbeat from business success.
- Add structured run IDs and event logs.
- Add blocked reason and last useful output.
- Correct the Agent Juge status contract.

Exit criteria: no agent reports ok when blocked, quota-exhausted or unsuccessful.

### Phase 2 — Durable task queue
- Design and migrate task registry, queue, run, lease and dead-letter entities.
- Implement atomic claim and completion.
- Add retry/backoff and idempotency.
- Convert a low-risk agent first.
- Add tests for two workers racing, worker crash, lease expiry and duplicate trigger.

Exit criteria: no task is lost or processed twice in the tested scenarios; pending queue is measurable.

### Phase 3 — Migrate agent families

Migrate in controlled groups:
1. monitoring and page testing;
2. radar/news/research;
3. product discovery and CJ;
4. product judge and publisher;
5. marketing/content;
6. social publishing;
7. outreach and brokerage;
8. finance/reporting.

Keep old cron paths until the new path passes shadow tests and output reconciliation. Then retire duplicate schedules deliberately.

Exit criteria: each family has one authoritative task queue and one authoritative status source.

### Phase 4 — AI and provider resilience
- Implement shared provider router.
- Track model quota and cost.
- Add local Qwen worker pool with bounded concurrency.
- Verify Cerveau scheduled workflow.
- Add provider fallback and explicit waiting states.

Exit criteria: model quota exhaustion cannot silently stall the queue or appear as success.

### Phase 5 — Business funnel
- Instrument product views, clicks, leads and checkout.
- Verify reservation creation.
- Verify payment state with provider evidence.
- Track delivery and commission reconciliation.
- Add country/payment availability matrix.
- Measure each channel's conversion.

Exit criteria: every stage has a real event and a test; no synthetic sale or reservation is counted.

### Phase 6 — CI/CD and quality
Add automated gates:
- TypeScript/Deno checks.
- Python lint and tests.
- JavaScript checks.
- SQL migration lint.
- RLS role tests.
- Edge Function auth tests.
- Frontend smoke tests.
- End-to-end marketplace tests.
- Duplicate-send and retry tests.
- Dependency and secret scanning.
- Deployment health checks and rollback.

Exit criteria: risky code cannot merge without passing relevant tests.

### Phase 7 — Production readiness
- Load test queue and database.
- Verify backup and restore.
- Verify provider outages and recovery.
- Verify emergency stop and manual override.
- Confirm budget and rate limits.
- Run a 24-hour soak test.
- Review logs and business output with the founder.

Exit criteria: no lost tasks, no duplicate external actions, no unauthorized financial action, clear operator alerts and verified business journeys.

## 10. Non-negotiable acceptance tests

1. Kill a worker after claim; task is reclaimed after lease expiry.
2. Start two workers simultaneously; only one claims a task.
3. Deliver the same trigger twice; one external action is produced.
4. Simulate provider timeout after request acceptance; reconciliation prevents duplicate send.
5. Simulate AI quota exhaustion; task becomes blocked/degraded, not successful.
6. Simulate missing credential; task waits for owner action and alerts.
7. Simulate invalid product; product is rejected with a traceable reason.
8. Simulate no eligible product; agent reports idle, not success.
9. Trigger global emergency stop; all prohibited actions stop promptly.
10. Verify an ordinary user cannot access founder-only data or invoke privileged RPCs.
11. Verify no agent can initiate payment, withdrawal or transfer.
12. Verify a real reservation, payment and fulfilment flow with test/sandbox providers before production launch.

## 11. Rollback and change discipline

- Never remove the old execution path before the new path has shadow-run and reconciled results.
- Keep migrations additive and reversible where practical.
- Use feature flags for agent families.
- Keep a global pause.
- Store the deployed version and migration identifier.
- Roll back application code independently from schema only when compatibility is proven.
- If an external action outcome is uncertain, reconcile it before retrying.

## 12. Final target

MAKCISS CAPITAL should operate as a durable, evidence-driven system: tasks are queued, claimed, executed, verified, retried when safe, escalated when blocked and reported truthfully. The founder sees the actual state and keeps authority over money and reserved decisions. AI agents help the business move forward continuously without hiding failures or inventing results.
