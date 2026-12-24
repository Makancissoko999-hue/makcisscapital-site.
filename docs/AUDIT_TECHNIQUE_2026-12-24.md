# MAKCISS CAPITAL — Technical audit and gap analysis

Snapshot date: 24 December 2026  
Repository: Makancissoko999-hue/makcisscapital-site.  
Branch audited: main  
Supabase project: enwpmycfpbuavyvihiov  
Method: read-only inspection of repository tree, selected source files and workflows, Supabase project metadata, database catalogue, migration ledger, cron jobs, run history, agent tables, function inventory and security lint findings.

## 1. Executive conclusion

MAKCISS CAPITAL is not an empty prototype. It already contains a substantial working platform and an active automation system. The live Supabase project is healthy, all 133 public tables have RLS enabled, 71 scheduled database jobs are active, and recent GitHub workflows have completed successfully.

However, the system is not yet a reliable autonomous enterprise runtime. The largest weaknesses are:
1. The agent assignment system has 1,865 assignable work items and only 950 specialist slots; 915 items are beyond current assignment capacity.
2. Agent status is too optimistic: some functions write ok even when the result says quota exhausted, waiting or no work completed.
3. The current monitoring/retry system is fragmented across cron, SQL functions, Edge Functions and GitHub Actions.
4. The AI judge has two execution paths and a demonstrated daily quota blocker.
5. The repository and deployed Edge Function source are not fully synchronized.
6. Supabase has a critical SECURITY DEFINER view finding and broad SECURITY DEFINER function exposure that needs function-by-function review.
7. There is no single canonical AI instruction/architecture document in the original repository and no comprehensive CI test gate.
8. The business funnel is not yet producing verified reservations or partner sales, even though several technical agents are active.

This is an evidence-based snapshot. It is not a claim that every frontend screen, every one of the 530 SQL functions or every external provider has been exhaustively penetration-tested.

## 2. Verified infrastructure inventory

| Area | Observed state |
|---|---|
| GitHub repository | Public repository, default branch main |
| Repository tree | Approximately 629 entries |
| Root project README | Not present on audited main |
| Root AI agent instructions | Not present on audited main |
| Cloudflare configuration | wrangler.jsonc present |
| Frontend | Static HTML/CSS/JavaScript |
| Worker entrypoint | worker/index.js |
| Worker bindings | Workers AI and KV |
| Cloudflare Cron Trigger | Every 10 minutes |
| Cloudflare observability | Enabled in configuration |
| Supabase project | ACTIVE_HEALTHY |
| Database | PostgreSQL 17.12, region eu-west-1 |
| Public tables | 133 |
| Public tables with RLS | 133/133 |
| Public SQL functions | 530 |
| SECURITY DEFINER functions | 484 |
| Active pg_cron jobs | 71 |
| pg_cron executions in 24 h | 5,933 |
| pg_cron failures in 24 h | 7 |
| Supabase Edge Functions | 22 deployed entries, including one retired 410 endpoint |
| Applied migration ledger | 237 records returned by Supabase |
| Migration files visible in repository | 70 under supabase/migrations/ plus 31 legacy supabase/migration*.sql files |
| SQL scenario files | 3 under supabase/tests/ |
| GitHub workflow files | 6 current workflow files |

### Architecture observed

- Static frontend and Cloudflare Worker.
- Supabase PostgreSQL as the data/control plane.
- Supabase Edge Functions for external API and bounded execution.
- Supabase pg_cron for recurring database functions and Edge Function dispatch.
- GitHub Actions for Python/Node scheduled jobs and local Qwen3-VL judging.
- External integrations include CJ Dropshipping, Buffer and Meta.

There is no tracked long-running server process. This is not inherently wrong: durable scheduled workers can provide 24/7 service. The missing piece is a robust task queue and execution/recovery contract.

## 3. Agent organisation and measured capacity gap

The database defines 1,000 agent slots:
- 10 level-1 leadership entries.
- 40 level-2 department managers.
- 950 level-3 specialists.

At the snapshot, all 1,000 rows were marked actif. This does not mean 1,000 independent LLMs are running. agent_organisation() assigns registry entries to rows returned by travail_reel(); many entries represent database-backed work items and operational responsibilities.

The live travail_reel() result contained 1,865 distinct work keys. agent_organisation() has 950 specialist slots and assigns new work to free level-3 agents. The observed department capacity gap is:

| Department | Assignable work | Specialist slots | Difference |
|---|---:|---:|---:|
| Market | 251 | 100 | 151 |
| Products | 194 | 90 | 104 |
| Technical | 167 | 100 | 67 |
| E-commerce | 142 | 100 | 42 |
| Marketing | 460 | 120 | 340 |
| Sales | 135 | 100 | 35 |
| Content | 97 | 80 | 17 |
| Automation | 107 | 70 | 37 |
| Finance | 66 | 50 | 16 |
| Customer | 61 | 50 | 11 |
| Security | 135 | 40 | 95 |
| Innovation | 50 | 50 | 0 |
| **Total** | **1,865** | **950** | **915** |

### Root cause

agent_organisation():
- Creates a temporary set from travail_reel().
- Frees a specialist only when its assigned work key is no longer present.
- Assigns free specialists to new work by department.
- Does not provide a durable FIFO/priority queue for the remaining items.
- Does not expose a clear pending/backlog count as a first-class operational metric.

Many work items are persistent monitoring duties. They remain present and keep their specialist assignment, so the model behaves like static slot assignment rather than a task queue. When all 950 specialist slots are occupied, remaining work can stay unassigned indefinitely.

The actif status is also not a reliable proof of fresh execution. Some travail_reel() rows use now() as their passage timestamp, and leadership rows are refreshed by the organisation function itself.

### Required correction

Keep the agent registry, but move actual work to a durable queue:
- queue state and priority;
- atomic claim;
- lease expiry;
- heartbeat;
- completion/release;
- retry/backoff;
- dead-letter;
- per-department capacity and queue age;
- explicit waiting for dependency/approval.

Do not solve this by simply inserting more agent rows. The system needs work rotation and durable execution, not a larger static list.

## 4. Why agents appear to stop or report success incorrectly

### 4.1 Agent Juge and AI quota

The database status reported: EN ATTENTE : quota d’IA du jour épuisé.

The lancer_juge() SQL path dispatches the cj Edge Function. The product judging code uses Cloudflare Workers AI models with fallback behavior. A separate GitHub Actions workflow runs a local Qwen3-VL 8B model through llama.cpp.

A real manual Cerveau run was inspected:
- Eight matrix jobs started.
- Each restored an approximately 5.8 GB model cache.
- Jobs processed product records in roughly 90–307 seconds per product.
- The inspected run produced 21 verdict attempts: 6 accepted, 4 rejected and 11 left waiting.
- Some waiting results explicitly said that product photos had not yet been read.

This proves that the local model path can execute. It does not prove that the scheduled workflow is consistently running or that the queue is fully drained.

The Cerveau workflow declares a two-hour schedule, but no scheduled Cerveau run was observed in the inspected latest 50 workflow runs; the observed Cerveau runs were manual or push-triggered. This needs a schedule-specific check and a durable fallback.

The prive_agents record for Agent Juge can still be ok while its result text reports quota exhaustion. The helper agent_passage() writes statut='ok' for any passage. This is a semantic defect: execution heartbeat and business success are conflated.

### 4.2 Heavy model execution

The Qwen workflow uses eight parallel GitHub Actions matrix jobs. The model cache is about 5.8 GB and is restored by each runner. The model is CPU-executed and individual product/image reviews take minutes.

Risks:
- large cache transfer/restore per matrix worker;
- high parallel CPU and runner consumption;
- long time to judge each product;
- repeated model startup;
- provider/runner quota or concurrency pressure;
- partial batches and waiting items.

Recommended direction:
- one controlled worker pool with a bounded concurrency setting;
- a durable claim queue and per-product lease;
- cache/model integrity checks;
- provider-aware quota and capacity management;
- local model as a deliberate provider, not a second uncoordinated judging system;
- a fallback policy that records which model produced each verdict.

### 4.3 Monitoring and repair

surveillance_constats() checks selected conditions: stale CJ judging, no new CJ product, Facebook publication, TikTok publication under specific prior-history conditions, and latest failed cron runs.

agent_surveillant() retries a narrow command pattern and caps relaunches. Some retry exceptions are swallowed. agent_reparateur() examines recent cron failures, attempts a bounded replay and writes repair records.

The orchestrator only alerts when one job has at least three failures in one hour. This can miss a burst spread across different jobs.

Monitoring does not fully cover:
- unassigned work items;
- queue age and lease expiry;
- AI quota exhaustion as a first-class blocked state;
- tasks that repeatedly return no useful output;
- a workflow schedule that never fires;
- external actions whose provider response is uncertain;
- a business funnel with no conversion.

## 5. Scheduler reliability

At the snapshot:
- 71 active pg_cron jobs.
- 5,933 run records over 24 hours.
- 7 failures over 24 hours.
- The inspected failures all reported job startup timeout.
- Failures were clustered around 11:55 and 13:03 UTC on 23 December.
- Recent run samples around 03:48–03:49 UTC on 24 December were succeeding.
- Agent Surveillant reported 71 scheduled tasks monitored and producing.

The observed failures look like transient scheduler startup/connection contention rather than a persistent error in the SQL body. This should still be treated as a reliability defect: many independent jobs start at overlapping minute boundaries.

Recommended:
- stagger schedules;
- reduce unnecessary independent cron jobs;
- use a small dispatcher and bounded worker pool;
- track database connection/pool pressure;
- record actual task duration and lock wait;
- add jitter for non-critical work;
- keep a missed-run detector.

## 6. Business funnel and live data

Observed table counts:
- 19 products in produits.
- 25 records in annonces_produits.
- 35 product-video records in videos_produits.
- 128 CJ product records.
- 0 reservations.
- 0 partner sales.
- 0 records in tiktok_programmees.
- 4 records in tiktok_envois, all reported as publiee.
- 161 rows in chaine_journal.

CJ product state:
- 62 proposed and waiting for a verdict.
- 11 proposed and accepted.
- 10 published with accepted verdict.
- 30 rejected.
- 6 excluded with null verdict.
- 9 published legacy rows with null verdict.

Advertising state:
- 9 ready.
- 15 rejected.
- 1 shared.

Social distribution (diffusions):
- Facebook: 3 published, 4 rejected.
- Instagram: 3 published, 1 rejected.
- Total: 6 provider-confirmed published records and 5 rejected records.

This matches the Agent Diffuseur message of six publications online. It does not prove that all ready ads were distributed.

### Interpretation

The platform has working product, content and social distribution components, but the transaction funnel is not yet validated. Zero reservations and zero partner sales mean there is no verified transaction outcome in those tables at this snapshot.

This is not necessarily a software crash. It may be a demand, trust, traffic, payment-availability, product eligibility or conversion problem. The system must expose those blockers separately.

### TikTok

The scheduled-content table is empty, while four historical/sent records are marked published. The current lancer_tiktok() path calls Buffer directly and selects eligible work through database functions; it does not depend solely on tiktok_programmees.

Buffer configuration was present and marked etat=ok, auto=true for both configured account contexts. The actual TikTok account/channel and provider result must still be checked in the live provider dashboard when diagnosing a specific missing post.

Do not interpret an empty tiktok_programmees table by itself as proof that TikTok publishing is broken. Add a clear source-of-truth queue and dashboard for scheduled, reserved, submitted, published, rejected and uncertain posts.

## 7. GitHub Actions and source organisation

The current tracked workflow files are:
- agents.yml
- cerveau.yml
- affiliation.yml
- pages-produits.yml
- radar.yml
- usine-videos.yml

Recent inspected runs included successful pages deployment, agent news/radar/currency work, video production, affiliate processing and manual Cerveau execution. Some earlier Cerveau and experimental presenter runs were cancelled or failed. The current workflow tree does not contain a comprehensive CI workflow that runs all relevant tests on every change.

The repository contains:
- static HTML pages;
- Python scripts for radar, news, currency, video and page generation;
- Node scripts for affiliation and Cerveau;
- Cloudflare Worker source;
- Supabase migrations and Edge Function source;
- three SQL scenario files.

There is no root README or universal AI contributor contract on the audited main branch. This makes handoff to a new AI agent unreliable.

### Edge Function source drift

Supabase listed 22 deployed Edge Function entries. Inspection of deployed source showed:
- affiliation is deployed, but the repository had no supabase/functions/affiliation/index.ts;
- cerveau is deployed, but the repository had no supabase/functions/cerveau/index.ts;
- sonde is a deployed retired endpoint returning HTTP 410, but its source was not tracked.

The deployed affiliation, cerveau and sonde entrypoints have been recovered into the audit branch. This restores version-control visibility; it does not deploy or change the live functions.

Several Edge Functions have verify_jwt=false. This is not automatically a vulnerability: some implement GitHub OIDC or a shared-secret check inside the function. Every endpoint still needs a documented caller/authentication contract and a negative test.

## 8. Supabase security findings

Supabase security lint reported:

| Finding | Count / state | Priority |
|---|---:|---|
| SECURITY DEFINER view | 1 critical: public.contacts_profils | P0 review |
| SECURITY DEFINER functions callable by anon | 39 | P0/P1 classification |
| SECURITY DEFINER functions callable by authenticated | 220 | P0/P1 classification |
| SECURITY DEFINER functions in public schema | 484 of 530 | Review all, classify |
| RLS auth initialization-plan warnings | 60 | P2 performance |
| Multiple permissive policies | 4 | P1 correctness/performance review |
| Leaked-password protection | Disabled | P1 |

All 133 public tables had RLS enabled. The audit also counted 108 public RLS policies, 51 of which referenced auth.uid() in the policy expression.

### Important nuance

A SECURITY DEFINER function is not automatically exploitable. Many are intentionally used as controlled RPCs and contain their own authorization checks. The linter correctly identifies an expanded attack surface, not 259 proven exploitable vulnerabilities.

Do not blindly revoke all grants. Build a reviewed matrix for each exposed function:
- caller roles;
- expected use case;
- identity/ownership check;
- data read/write scope;
- safe search_path;
- whether it should be public;
- negative tests.

contacts_profils is the critical view finding. Inspect its current view definition and underlying RLS behavior, then consider security_invoker=true or a carefully constrained replacement after testing all roles.

Enable leaked-password protection after verifying the authentication methods and user impact.

## 9. Data and migration drift

Supabase returned 237 applied migration records. The repository tree exposed 70 files under supabase/migrations/ and 32 legacy supabase/migration*.sql files.

This mismatch needs a migration-ledger reconciliation. Do not assume that every applied migration is represented in the current repository, and do not replay old migrations to rebuild production.

supabase/schema.sql is a baseline schema and must not be treated as a complete production snapshot. The live schema contains many more tables and functions.

Required work:
- export a complete schema-only snapshot from production;
- compare it with tracked migration sources and the migration ledger;
- identify missing migration source files;
- restore missing sources where possible;
- add a drift check to CI;
- never modify the live database during this reconciliation without backup and review.

## 10. Testing and deployment gaps

Only three SQL scenario files were found under supabase/tests/. The current GitHub workflows mostly run their task scripts; no comprehensive test gate was found for:
- SQL migrations;
- RLS by role;
- Edge Function authentication;
- duplicate email/social sends;
- agent task recovery;
- product-to-order flow;
- payment verification;
- frontend smoke tests;
- country/currency/payment matrix;
- provider failure and quota behavior.

The Cloudflare config includes Workers AI, KV, assets and observability. The repository does not show a dedicated tracked deployment workflow for every production runtime. Confirm the Cloudflare dashboard/connected deployment mechanism before changing deployment assumptions.

## 11. Prioritized gap list

### P0 — Must fix before calling the platform production-grade
1. Replace static specialist assignment with a durable queue and eliminate the 915-item unassigned backlog.
2. Separate heartbeat, execution success, business success, blocked and failed states.
3. Fix the Agent Juge quota/fallback path and make the local Qwen worker schedule verifiable.
4. Review contacts_profils SECURITY DEFINER view and all high-risk RPC grants.
5. Ensure no autonomous financial action is possible through any agent, Edge Function or SQL RPC.
6. Reconcile production Edge Function source and database migration source with GitHub.
7. Add task leases, idempotency and duplicate-action prevention for external sends.

### P1 — Reliability and commercial completion
1. Consolidate/stagger 71 cron schedules and add pool-pressure monitoring.
2. Add provider quota, retry, circuit-breaker and dead-letter management.
3. Make social post state explicit and reconcile provider-confirmed results.
4. Complete product → visits → leads → reservation → payment → fulfilment → commission tracking.
5. Add role-based security tests and Edge Function auth tests.
6. Enable leaked-password protection after an impact check.
7. Add missing integration status and owner-facing blocked reasons.

### P2 — Maintainability, performance and scale
1. Optimize 60 RLS initialization-plan warnings after query-plan review.
2. Review four multiple-permissive policy groups.
3. Pin and audit build dependencies and GitHub Actions versions.
4. Add unit, integration, end-to-end and load tests.
5. Add schema documentation, API contracts and runbooks.
6. Establish backup/restore drills, retention policy, cost budgets and capacity limits.
7. Add a product/business KPI dashboard distinct from technical health.

## 12. Audit limitations

The snapshot did not include a full penetration test, exhaustive manual review of all 530 public SQL functions, all frontend pages, every provider account dashboard, billing/backup settings or all historical logs. Those must be separate explicit test tracks. No secrets or service-role credentials were read into this report.

The recovered source files and this documentation are on the audit branch. Production Supabase and the main branch have not been changed by this audit.


## 13. Runtime log investigation added after the initial snapshot

A read-only review of the unified Supabase logs for 23–24 December found additional evidence:

### Supabase Branching migration failure

The Supabase branch inventory contains one branch named main with:
- status: MIGRATIONS_FAILED;
- preview project status: ACTIVE_HEALTHY;
- non-persistent preview branch;
- no copied production data.

The workflow log stream contains 97 repetitions in the 24-hour window of:

Remote migration versions not found in local migrations directory.

These errors are associated with that Supabase branch ID and continue through 03:54 UTC on 24 December. This is a confirmed migration-source synchronization failure in the Supabase branch/preview pipeline. It is separate from the primary production project's ACTIVE_HEALTHY status.

This is stronger evidence than merely comparing file counts: the preview branch is actively unable to reconcile remote migration versions with the local migration directory. It can prevent reliable preview migrations and branch-based validation. Resolve the migration ledger/source mismatch before depending on Supabase Branching for safe previews.

### Edge Function HTTP responses

In the inspected 24-hour window, function_edge_logs contained:
- 400 responses with HTTP 200;
- 4 redirects with HTTP 302;
- 1 HTTP 400;
- 3 HTTP 401;
- 1 HTTP 409;
- no HTTP 5xx responses in this log sample.

This is a positive signal for the sampled Edge Function HTTP layer, but it does not prove that the business operation succeeded. The 4xx responses should be classified as expected validation/authentication outcomes or genuine failures using request IDs and function-specific context.

### PostgreSQL error interpretation

The PostgreSQL log stream contained 83 ERROR-severity entries. Not all represent product defects:
- Several were generated by read-only schema inspection queries used during this audit.
- Some were deliberate negative/security test cases.
- Some were normal business validation messages, such as duplicate contact or invalid key format.
- Two historical invalid-regex errors were associated with Buffer relinking and creator-video submission. The current regex expressions were tested independently and returned valid results, so these log entries are historical evidence rather than proof that the current function still fails.
- One PostgREST call to centre_controle(text,text,text) was cancelled by statement timeout while building the founder counters. This is an application-level performance issue to reproduce and optimize.
- One separate timeout came from Supabase Realtime's internal subscription manager and should be treated as platform/runtime evidence, not attributed to an application SQL function without further proof.

### Scheduler status at the end of the window

Recent PostgreSQL log samples around 03:57 UTC show pg_cron jobs 5, 32, 71 and 74 starting and completing successfully. This supports the interpretation that the earlier job startup timeouts were transient rather than continuously failing at the time of this audit.

### Additional required work

1. Reconcile Supabase Branching's migration history with the tracked repository migrations and clear the MIGRATIONS_FAILED state only after a safe preview migration succeeds.
2. Reproduce the centre_controle counters timeout with a representative founder session; inspect query plans and indexes before changing the function.
3. Classify the 400/401/409 Edge Function responses by endpoint and request ID.
4. Keep audit-generated SQL errors separate from production application defects in future log reports.


### Exact migration filename mismatch

A second read-only check of the live migration ledger confirmed:
- 237 remote migration records;
- all 237 records have stored SQL statements;
- the repository contains 70 SQL files under supabase/migrations/ and 31 legacy numbered SQL files;
- none of the 70 files under supabase/migrations/ has the 14-digit version prefix used by the remote ledger;
- all 70 files in that directory use an 8-digit date prefix.

The remote ledger uses 14-digit versions such as 20261218155632, while the repository files use names such as 20261222_accords.sql. This naming/version mismatch is a concrete explanation for the repeated Supabase Branching error. The original SQL statements remain available in the database migration ledger, so source recovery is possible, but each remote version must be mapped and reconstructed in a controlled way.

Do not simply rename files by guessing, and do not replay the migrations against production. Reconstruct the canonical 14-digit versioned migration history from the stored statements, compare it with the existing SQL files, validate ordering/dependencies in a disposable preview, and only then clear the branch migration failure.


### Additional SECURITY DEFINER and Edge Function checks

A catalogue query confirmed:
- all 484 SECURITY DEFINER functions have an explicit function-level search_path setting;
- 204 of the 484 contain a direct auth.uid() or est_fondateur() marker;
- 5 use dynamic SQL;
- 39 are executable by anon and 220 by authenticated.

The 39 anon-executable functions include public read/telemetry/form endpoints and token-protected operations (for example agreement links, agent ingestion and unsubscribe/consent flows). Therefore the count is not a count of 39 proven vulnerabilities. Each function must be classified by its actual data scope, token strength, rate limiting, ownership check and abuse potential. The five dynamic-SQL functions need a dedicated review for identifier/value separation and injection resistance.

A static source scan of the 22 deployed Edge Function entrypoints found that 19 have platform verify_jwt disabled. The inspected sources generally contain custom secret/header, OIDC or other authentication logic; two functions use platform JWT verification and the retired sonde endpoint returns 410. This is not proof of full protection. Every endpoint still needs a negative test for missing, invalid, expired and wrong-scope credentials.

The current security posture therefore has both positive controls (RLS on every public table and explicit search_path on all SECURITY DEFINER functions) and material review work (view security mode, broad RPC grants, custom Edge Function authentication and dynamic SQL).


### Exact Agent Juge execution paths

The current worker source identifies two Cloudflare Workers AI vision models:
- @cf/google/gemma-4-26b-a4b-it
- @cf/mistralai/mistral-small-3.1-24b-instruct

The worker tries the models in sequence with a 14-second timeout for each inference attempt. If neither returns a usable verdict, the product remains in an attente state. This is a bounded fallback, not an unlimited retry.

The GitHub Cerveau workflow uses a different path: Qwen3-VL 8B through llama.cpp. The script runs for at most the configured MINUTES window (default 200 minutes), requests one reserved product at a time, and exits when no product is returned. The workflow is therefore a scheduled batch worker, not a continuously running service.

Both paths share the product-verdict database contract, but they use different model capacity and schedules. The target architecture should make provider selection, quota, timeout, reservation, model version and retry state explicit in one queue so that one path cannot leave work silently waiting for the other.


### Conversion funnel detail

A separate read-only count showed:
- 2 recorded channel-visit rows in total, both within the last three days;
- 16 partner-click records;
- 0 reservations, including the last seven days;
- 0 partner sales.

The current Agent Chaîne decision rule treats any positive visit count as enough to move from the traffic stage to the reservation stage. With only two recorded visit rows, it reports the next blocker as obtaining the first reservation. That conclusion is technically consistent with its current rule but commercially too optimistic: two visits are not enough evidence that traffic generation is solved.

Replace binary zero/non-zero checks with minimum sample thresholds and funnel ratios. Report low traffic, low click-through, low lead rate, checkout abandonment and payment failure separately. The platform must not claim the marketing stage is complete merely because one or two visits exist.
