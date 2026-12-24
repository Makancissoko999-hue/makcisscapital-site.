# MAKCISS CAPITAL

MAKCISS CAPITAL is a commerce and business-services platform designed to connect customers, sellers, suppliers, delivery partners and commercial opportunities. Its initial operating corridor is Mali–Spain, with an extensible European and international supplier network.

The platform combines:
- A multi-vendor marketplace for physical goods.
- Supplier and public-procurement opportunity research.
- Commission-based business introductions and partnerships.
- Affiliate catalogues and product distribution.
- AI-assisted product review, content production and marketing.
- TikTok, Facebook, Instagram and other channel integrations.
- MAKCISS TV, learning resources and business support.
- A governed network of database-backed agents and AI workers.

## Start here

1. Read AGENTS.md before changing code.
2. Read docs/AI_MASTER_CONTEXT.md for the business vision, constraints and system map.
3. Read docs/AUDIT_TECHNIQUE_2026-12-24.md for verified findings from the repository and connected Supabase project.
4. Read docs/ROADMAP_24_7.md before changing the agent runtime.

## Architecture at a glance

- Frontend: static HTML/CSS/JavaScript assets.
- Edge runtime: Cloudflare Worker configured in wrangler.jsonc, with static asset binding, Workers AI, KV and a 10-minute Cron Trigger.
- Database and control plane: Supabase PostgreSQL, Auth, RLS, Storage, Edge Functions and pg_cron.
- Scheduled automation: GitHub Actions workflows and Supabase scheduled database functions.
- AI execution: Cloudflare Workers AI and a Qwen3-VL/llama.cpp worker executed through GitHub Actions.
- External services: CJ Dropshipping, Buffer, Meta and other configured integrations.

The repository is the version-controlled source of truth. Production configuration and secrets remain in their respective providers and must never be copied into source control.

## Important operating rule

An agent being scheduled, running, or marked active does not prove that its business mission succeeded. Always distinguish technical execution, business output, external confirmation and founder approval.

No AI agent may transfer, withdraw, spend, or otherwise move company/customer funds. Financial actions and other reserved decisions require the founder's explicit authorization.

## Current status

This repository contains a large evolving application. The connected production Supabase project has substantially more schema and deployed runtime than can safely be inferred from supabase/schema.sql alone. Do not execute the baseline schema against production. Use reviewed, additive migrations and the audit/roadmap documents.

The audit branch also restores the currently deployed affiliation, cerveau and retired sonde Edge Function entrypoints into version control. These are source-recovery changes, not production deployments.
