-- Appliqué le 29/12/2026 (migrations surveillance_legere_alertes_rangees, passages_recents_invocateur, surveiller_ecole).
-- 1. Les agents lisent public.passages_recents (18 000 derniers passages) au lieu de tout cron.job_run_details, qui grandit chaque jour : la base ne sature plus.
-- 2. Un nouveau bilan (ventes, appels, idées, diagnostic) remplace celui d'hier : une seule alerte par sujet. Une information se range après 3 jours, un diagnostic après 24 heures.
-- 3. L'école est surveillée : moins de 20 nouvelles leçons en 24 heures, ou aucun examen depuis 4 heures, prévient le fondateur.
create or replace view public.passages_recents with (security_invoker = true) as select * from cron.job_run_details where runid > (select max(runid) - 18000 from cron.job_run_details);
revoke all on public.passages_recents from public, anon, authenticated;
