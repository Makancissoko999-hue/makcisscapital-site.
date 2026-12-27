-- « Mon IA » devient un vrai collaborateur : une mémoire, et Claude qui prend les travaux et répond dans la même discussion.
create table if not exists public.pilote_memoire (
  id bigint generated always as identity primary key,
  proprietaire_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  texte text not null check (length(texte) between 3 and 400),
  cree_le timestamptz not null default now());
alter table public.pilote_memoire enable row level security;
revoke all on public.pilote_memoire from anon, authenticated;
grant select, insert, delete on public.pilote_memoire to authenticated;
create policy pilote_memoire_moi on public.pilote_memoire for all to authenticated
  using (proprietaire_id = (select auth.uid()) and (select public.est_fondateur())) with check (proprietaire_id = (select auth.uid()) and (select public.est_fondateur()));

alter table public.pilote_travaux add column if not exists conversation uuid;
grant insert (conversation) on public.pilote_travaux to authenticated;

-- La liaison avec Claude : l'adresse et le jeton de réveil restent dans le coffre, l'application ne peut jamais les relire
create or replace function public.pilote_relier(p_url text, p_jeton text) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if coalesce(p_url, '') = '' and coalesce(p_jeton, '') = '' then delete from prive_config where cle = 'claude_reveil'; return 'coupee'; end if;
  if trim(p_url) !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]+/fire$' then raise exception 'Cette adresse n’est pas la bonne. Elle commence par https://api.anthropic.com et finit par /fire.'; end if;
  if trim(p_jeton) !~ '^sk-ant-[A-Za-z0-9_-]{20,300}$' then raise exception 'Ce jeton n’est pas le bon. Il commence par sk-ant-.'; end if;
  insert into prive_config (cle, valeur) values ('claude_reveil', jsonb_build_object('url', trim(p_url), 'jeton', trim(p_jeton))::text) on conflict (cle) do update set valeur = excluded.valeur;
  return 'reliee';
end $$;
create or replace function public.pilote_liaison() returns boolean language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return exists (select 1 from prive_config where cle = 'claude_reveil' and nullif(valeur, '') is not null);
end $$;
revoke execute on function public.pilote_relier(text, text), public.pilote_liaison() from public, anon;
grant execute on function public.pilote_relier(text, text), public.pilote_liaison() to authenticated;

-- Nouveau travail : Claude est réveillé tout de suite si la liaison existe. Rien de la demande ne part dans l'appel. Un échec ne bloque jamais la demande.
create or replace function public.pilote_reveiller() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare c jsonb; begin
  select nullif(valeur, '')::jsonb into c from prive_config where cle = 'claude_reveil';
  if c is not null then
    perform net.http_post(url := c->>'url', headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (c->>'jeton'), 'anthropic-version', '2023-06-01', 'anthropic-beta', 'experimental-cc-routine-2026-04-01'),
      body := jsonb_build_object('text', 'Un nouveau travail attend dans pilote_travaux.'), timeout_milliseconds := 20000);
  end if;
  return new;
exception when others then return new; end $$;
revoke execute on function public.pilote_reveiller() from public, anon, authenticated;
drop trigger if exists pilote_travaux_reveil on public.pilote_travaux;
create trigger pilote_travaux_reveil after insert on public.pilote_travaux for each row when (new.statut = 'nouveau') execute function public.pilote_reveiller();

-- Côté Claude seulement (jamais depuis l'application) : prendre un travail, puis répondre dans la discussion
create or replace function public.pilote_prendre() returns jsonb language sql security definer set search_path to 'public' as $$
  with un as (update pilote_travaux set statut = 'en_cours', maj_le = now() where id = (select id from pilote_travaux where statut = 'nouveau' or (statut = 'en_cours' and maj_le < now() - interval '3 hours') order by id limit 1 for update skip locked) returning *)
  select jsonb_build_object('id', un.id, 'titre', un.titre, 'demande', un.demande,
    'discussion', (select coalesce(jsonb_agg(jsonb_build_object('de', m.de, 'texte', m.texte, 'quand', m.cree_le) order by m.id), '[]') from (select * from pilote_messages where conversation = un.conversation and proprietaire_id = un.proprietaire_id order by id desc limit 30) m),
    'memoire', (select coalesce(jsonb_agg(x.texte order by x.id), '[]') from pilote_memoire x where x.proprietaire_id = un.proprietaire_id),
    'travaux_precedents', (select coalesce(jsonb_agg(jsonb_build_object('titre', w.titre, 'statut', w.statut, 'reponse', left(w.reponse, 400))), '[]') from (select * from pilote_travaux where proprietaire_id = un.proprietaire_id and id < un.id order by id desc limit 8) w)) from un $$;
create or replace function public.pilote_repondre(p_id bigint, p_statut text, p_texte text) returns text language plpgsql security definer set search_path to 'public' as $$
declare w pilote_travaux; begin
  if p_statut not in ('en_cours', 'fini', 'refuse') then raise exception 'statut inconnu'; end if;
  update pilote_travaux set statut = p_statut, reponse = left(p_texte, 4000), maj_le = now() where id = p_id and statut <> 'annule' returning * into w;
  if w.id is null then return 'annulé par le fondateur'; end if;
  if w.conversation is not null then insert into pilote_messages (proprietaire_id, conversation, de, texte) values (w.proprietaire_id, w.conversation, 'ia', left(p_texte, 4000)); end if;
  return 'ok';
end $$;
revoke execute on function public.pilote_prendre(), public.pilote_repondre(bigint, text, text) from public, anon, authenticated;
