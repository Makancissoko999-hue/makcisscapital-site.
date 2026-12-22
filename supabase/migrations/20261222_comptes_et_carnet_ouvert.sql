-- Inscription par notre propre email + carnet ouvert avant la pièce d'identité (décision du fondateur, 22/12/2026)
create table if not exists public.compte_emails (id bigserial primary key, cle text not null, le timestamptz not null default now());
create index if not exists compte_emails_le on public.compte_emails (le); alter table public.compte_emails enable row level security; revoke all on public.compte_emails from anon, authenticated;
create or replace function public.compte_place(p_email text) returns text language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare k text := encode(digest(lower(p_email), 'sha256'), 'hex'); begin perform pg_advisory_xact_lock(778130);
  if (select count(*) from compte_emails where cle = k and le > now() - interval '1 hour') >= 3 then return 'email'; end if;
  if (select count(*) from compte_emails where le > now() - interval '1 day') >= 60 then return 'jour'; end if;
  insert into compte_emails (cle) values (k); return 'ok'; end $f$;
create or replace function public.compte_etat(p_email text) returns text language sql stable security definer set search_path to 'public' as $f$ select case when u.email_confirmed_at is null then 'a_confirmer' else 'confirme' end from auth.users u where u.email = lower(p_email) limit 1 $f$;
revoke all on function public.compte_place(text), public.compte_etat(text) from public, anon, authenticated; grant execute on function public.compte_place(text), public.compte_etat(text) to service_role;
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.carnet_partager(uuid)'::regprocedure) into s;
  if position('Vérifiez d’abord' in s) = 0 then n := replace(s, '  if not commerce_payant(c.profil_id)', '  if not exists (select 1 from profils p where p.id = c.profil_id and p.statut = ''actif'') then raise exception ''Vérifiez d’abord votre identité (onglet Identité) pour envoyer un suivi à un client.''; end if;
  if not commerce_payant(c.profil_id)'); if n = s then raise exception 'carnet_partager a changé'; end if; execute n; end if;
  select pg_get_functiondef('public.agent_comptable()'::regprocedure) into s; n := replace(s, 'p.statut = ''actif''', 'p.statut <> ''suspendu'''); if n = s and position('suspendu' in s) = 0 then raise exception 'agent_comptable a changé'; end if; execute n; end $m$;
