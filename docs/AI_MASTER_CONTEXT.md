# MAKCISS CAPITAL — Master context for AI systems

Version: 1.0  
Audit baseline: 24 December 2026  
Purpose: Give any authorized AI, coding agent, developer or operator a common and accurate understanding of the business, product, architecture, constraints and intended destination.

## 1. Identity and purpose

MAKCISS CAPITAL is an integrated commerce and business-services platform. It is intended to help people and businesses discover products, suppliers, customers, commercial opportunities and services, then move from discovery to a verified transaction or partnership.

The platform should become a dependable digital operating system for commerce and business development, with AI agents doing repeatable research, preparation, quality checks, content production, monitoring, reporting and workflow coordination.

The business goal is measurable value: relevant opportunities, trustworthy listings, qualified contacts, real visits, genuine reservations, verified sales and transparent commissions. A large number of agents, database rows, generated pages or successful cron calls is not itself a business outcome.

## 2. Core vision

Build one connected platform with five capabilities:

1. Commerce: customers discover and buy physical products; sellers list products; suppliers fulfil orders directly where the model supports it; delivery partners complete fulfilment.
2. Opportunity intelligence: research public procurement notices, buyer needs, suppliers, market trends, business leads and new revenue channels.
3. Commission network: connect qualified buyers, vendors, suppliers, creators and partners under recorded commission terms.
4. Marketing and media: prepare product content, videos, affiliate links and social campaigns; publish through approved integrations and measure resulting traffic and conversions.
5. AI-assisted operations: agents coordinate research, verification, translation, publishing preparation, monitoring, reporting and recovery while the founder retains control of reserved decisions.

## 3. Initial markets and commercial model

- Initial commercial corridor: Mali and Spain, with Spain/EU as a first customer and fulfilment market.
- The system is designed to expand to additional countries and supplier markets.
- Physical goods are the first marketplace focus; initial categories include clothing and footwear, with broader categories only after safety and supplier checks.
- MAKCISS CAPITAL is intended to operate as a commission-based marketplace/intermediary rather than buying stock for speculative resale.
- Suppliers should ship directly where the supplier and destination logistics are verified.
- Country, currency, taxes, payment availability, shipping, delivery terms and consumer rights must be determined per destination.
- Seller and supplier approval is controlled; do not assume every signup is an approved vendor.
- Payment provider availability must be checked country by country. Do not display unsupported payment methods.

## 4. User spaces and roles

The product model includes Client, Vendor, Supplier, Delivery partner, Administrator and Super Administrator/founder.

The founder is the highest authority for company governance and financial approval. Role changes, sensitive access and founder controls must be enforced server-side, not only hidden in the interface.

Authentication is based on OTP flows. Existing accounts, roles and founder multi-factor protection must be preserved during changes.

## 5. Non-negotiable business and privacy rules

1. MAKCISS CAPITAL must not hold customer funds.
2. No AI agent, automated workflow, administrator or technical operator can withdraw or transfer funds.
3. No agent may make an autonomous payment or purchase.
4. The founder authorizes financial actions and reserved commitments.
5. Commission terms must be agreed and recorded before confidential parties are introduced.
6. Suppliers should not receive buyer identity or private contact data unless required for an authorized fulfilment step.
7. Delivery workflows should reveal only the information needed to deliver.
8. Never claim a payment, order, reservation, sale, delivery or commission is complete without the required evidence.
9. Product descriptions must not invent dimensions, performance, certification, safety, stock, origin, price or delivery claims.
10. Respect platform rules, consumer law, email consent, unsubscribe requirements, privacy obligations and provider rate limits.

## 6. Main product modules

### Marketplace and catalogue
- Public catalogue and product pages.
- Product detail, price, currency, stock, shipping destinations and media.
- Multi-vendor order separation.
- Seller/vendor spaces and moderation.
- Country-aware checkout and payment options.
- Order and delivery tracking.
- Supplier-direct fulfilment when verified.

### Supplier and product intelligence
- Supplier discovery and catalogues.
- CJ Dropshipping integration for eligible products and European warehouse availability.
- Product cost, shipping, margin and stock checks.
- Product deduplication.
- Image and description inspection.
- French and Spanish listing preparation.
- Revalidation when supplier price or stock becomes stale.

### Public procurement and market radars
- European public procurement and TED notices.
- World Bank and international procurement opportunities.
- Buyer needs, supplier discovery and market research.
- Source URL, publication date, deadline and buyer identity where public.
- Private founder workspace for opportunities.
- No automatic bid submission, contract signature or financial commitment.

### Commission brokerage and partnerships
- Buyer/seller matching.
- Supplier and vendor outreach preparation.
- Drafts, negotiation and agreement tracking.
- Record commission and consent before sharing protected contacts.
- Email sending only when founder settings, consent rules and service configuration permit it.

### Affiliate and partner catalogues
- Partner feeds and product catalogues.
- Affiliate click tracking and conversion reconciliation.
- Approved programme credentials.
- No invented commission rate or unverified partner sale.
- Country and programme eligibility checks.

### Content, social distribution and MAKCISS TV
- Product videos and marketing assets.
- French and Spanish content; Bambara and other languages progressively.
- Buffer integration for TikTok publishing.
- Meta integration for Facebook and Instagram.
- Public product pages and social links.
- Provider-confirmed post status and analytics.
- Human controls, daily limits and emergency stop.

### Academy and business support
- Practical learning material and resources.
- Business assistance, translations and guidance.
- Founder-private notes and operational summaries.
- Content source and attribution preserved.

## 7. System architecture

### Frontend
Static HTML/CSS/JavaScript files in the repository. The frontend calls approved backend APIs and Supabase endpoints. UI visibility is not an authorization boundary.

### Cloudflare Worker
Configured in wrangler.jsonc:
- Static assets.
- Worker entrypoint worker/index.js.
- Workers AI binding.
- KV namespace EXEMPLES.
- Cron trigger every 10 minutes.
- Observability enabled.

Cloudflare is the edge/API runtime. Its Cron Trigger is a scheduled invocation, not a permanent process.

### Supabase
Supabase is the durable business data and control plane:
- PostgreSQL.
- Auth and MFA.
- Row Level Security.
- Storage.
- Edge Functions.
- pg_cron scheduled database functions.
- Vault for selected credentials.
- pg_net for asynchronous HTTP calls.

### GitHub Actions
GitHub Actions provide ephemeral scheduled workers:
- Radar, news and currency scripts.
- Product pages and market pages.
- Affiliate catalogue processing.
- Video production.
- Qwen3-VL/llama.cpp product judging.

A green GitHub job means the workflow steps completed. It does not automatically prove that an external post, sale or business result occurred.

### External integrations
- CJ Dropshipping API.
- Buffer API for TikTok.
- Meta Graph API for Facebook and Instagram.
- Cloudflare Workers AI.
- Resend for transactional and approved outreach email.
- Additional affiliate, supplier and communication integrations as they are formally connected.

Credentials must remain in provider secret stores or protected Supabase storage. Never put secrets in this document or source code.

## 8. Agent organisation

The database currently defines a 1,000-slot organisation:
- 10 leadership agents.
- 40 department managers.
- 950 specialists.
- 12 departments: market, products, technical, e-commerce, marketing, sales, content, automation, finance, customer, security and innovation.

This is a registry and work-assignment model. It must not be described as 1,000 separate AI model processes. Most entries represent database-backed work units or operational responsibilities; only selected tasks invoke an LLM.

The current travail_reel() result contains 1,865 distinct work items, while the specialist pool has 950 slots. The current assignment routine therefore leaves a measured capacity gap. See the audit for the department breakdown.

## 9. Required end-to-end workflows

### Product-to-sale workflow
1. Discover a supplier/product.
2. Verify supplier, source, category and policy eligibility.
3. Verify stock, warehouse, shipping destination, shipping cost and delivery time.
4. Calculate total landed cost, price and conservative margin.
5. Inspect product images and source description.
6. Produce French/Spanish copy without unsupported claims.
7. Run a second quality/policy check.
8. Publish only under configured founder policy and daily limits.
9. Generate product pages and approved marketing assets.
10. Distribute to eligible channels.
11. Track impressions, clicks and leads.
12. Record reservation/order.
13. Verify payment through the approved method.
14. Coordinate supplier fulfilment and delivery.
15. Reconcile return/refund risk and commission.
16. Report the verified result to the founder.

### Supplier opportunity workflow
1. Find a public opportunity or buyer need.
2. Verify the source and deadline.
3. Identify relevant supplier candidates.
4. Verify supplier identity, capabilities and contact method.
5. Prepare a proposal or introduction.
6. Check legal basis and email consent.
7. Obtain required founder approval.
8. Record commission agreement.
9. Share only the minimum authorized contact details.
10. Track response and outcome.

### Social publishing workflow
1. Confirm content and product are approved.
2. Confirm account/channel is connected and healthy.
3. Check platform limits and schedule.
4. Atomically reserve a post.
5. Submit to Buffer/provider.
6. Store provider ID and initial response.
7. Poll provider until published, rejected or uncertain.
8. Reconcile uncertain results before retrying.
9. Record final URL and analytics.
10. Never mark a draft as published.

## 10. What 24/7 means

24/7 means that the platform continues to accept, schedule, execute, retry, monitor and recover durable tasks without requiring the founder's phone or computer to remain open.

It does not mean every AI model must run continuously. Efficient workers may wake on a schedule or event, claim bounded work, complete it and exit.

The production runtime must survive GitHub runner termination, Edge Function timeout, database connection saturation, provider outage or rate limit, model quota exhaustion, worker restart, duplicate trigger, partial external success with lost response, and tasks blocked pending founder approval.

## 11. Required target architecture for agents

Implement a durable queue and execution model with:
- Agent registry and capability definitions.
- Task queue and dependency graph.
- Atomic task claims.
- Lease expiry and heartbeat.
- Run/attempt records.
- Idempotency keys.
- Retry classification and exponential backoff with jitter.
- Dead-letter queue.
- Provider quota and circuit-breaker state.
- Human approval state.
- Structured event log.
- Business result evidence.
- Global pause/emergency stop.

Recommended task states:
queued, claimed, running, waiting_dependency, waiting_approval, succeeded, failed_retryable, failed_permanent, cancelled, dead_letter.

Do not make one cron per task. Use a small number of dispatchers and bounded workers. Keep existing schedules during migration until their behavior is covered by tests.

## 12. Success metrics

### Technical
- Queue age and depth by department.
- Task success rate and retry rate.
- Stuck leases and expired claims.
- Provider error/latency/quota.
- Edge Function errors and duration.
- Cron startup failures and missed schedules.
- Duplicate external actions prevented.
- RLS and authorization tests.
- Deployment and rollback success.

### Business
- Verified eligible products.
- Products published and still in stock.
- Real social posts confirmed by provider.
- Qualified visits and clicks.
- Real leads and reservations.
- Verified payments.
- Fulfilled orders and returns.
- Confirmed affiliate conversions.
- Commission earned and reconciled.

A healthy technical system can still have zero sales. Report the two dimensions separately.

## 13. Definition of a completed platform

The platform is not complete when the UI merely opens or agents appear active. It is complete when each critical business journey can be tested end to end, all external integrations have verified state, every task is observable and recoverable, security boundaries are tested by role, and the founder can see exactly what happened, what failed, what is waiting and what requires a decision.
