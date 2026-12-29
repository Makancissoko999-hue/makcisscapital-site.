-- Commande d'une idée du marché Créations : la photo devient facultative (celle de l'exemple est libre de droits).
create or replace function public.video_mots(p jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare k text; n int; v text; r jsonb := '{}'; begin
  for k, n in select * from (values ('nom', 40), ('atout1', 46), ('atout2', 46), ('prix', 14), ('appel', 40)) x loop
    v := nullif(trim(regexp_replace(coalesce(p->>k, ''), '[[:cntrl:]\s]+', ' ', 'g')), '');
    if v is null and k in ('nom','atout1','appel') then raise exception 'Remplissez le nom, l’atout et l’adresse pour acheter'; end if;
    if length(v) > n then raise exception 'Un texte est trop long'; end if;
    if v ~ '[^ ]{31,}' then raise exception 'Un mot est trop long pour l’image'; end if;
    r := r || jsonb_build_object(k, v);
  end loop;
  if p->>'idee' ~ '^[a-z]{3,20}-[0-9]{2,6}$' then r := r || jsonb_build_object('idee', p->>'idee'); end if;
  return r; end $f$;
create or replace function public.video_photos_min(p_offre text, p_mots jsonb) returns int language sql immutable set search_path to 'public' as $f$ select case when p_mots ? 'idee' then 0 when p_offre = 'affiche' then 1 else 3 end $f$;
create or replace function public.video_garde_photos() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if new.statut = 'acceptee' and old.statut = 'devis' and new.mots is not null and video_photos_nombre(new.jeton) < video_photos_min(new.offre, new.mots) then raise exception 'Ajoutez vos photos avant d’accepter'; end if; return new; end $f$;
do $$ declare d text; begin
  d := pg_get_functiondef('public.video_lire(uuid)'::regprocedure);
  if position('video_photos_min' in d) = 0 then d := replace(d, 'case offre when ''affiche'' then 1 else 3 end', 'video_photos_min(offre, mots)'); execute d; end if;
  d := pg_get_functiondef('public.video_corriger(uuid,jsonb)'::regprocedure);
  if position('''idee''' in d) = 0 then d := replace(d, 'set mots = m,', 'set mots = m || case when c.mots ? ''idee'' then jsonb_build_object(''idee'', c.mots->>''idee'') else ''{}'' end,'); execute d; end if;
end $$;
revoke execute on function public.video_photos_min(text, jsonb) from public, anon, authenticated;
-- Ce que l'Agent Penseur apprend : ce que le fondateur retire, et ce que les gens touchent. Aucune donnée personnelle.
create table if not exists public.idees_retirees (cle text primary key check (cle ~ '^[a-z]{2,20}-[0-9]{2,6}$'), accroche text not null check (length(accroche) <= 60), raison text not null check (raison in ('phrase','photo','dessin','deja_vu','prix')), cree_le timestamptz not null default now());
create table if not exists public.idees_touchees (cle text not null check (cle ~ '^[a-z]{2,20}-[0-9]{2,6}$'), jour date not null default current_date, accroche text not null check (length(accroche) <= 60), fois int not null default 1, primary key (cle, jour));
alter table public.idees_retirees enable row level security; alter table public.idees_touchees enable row level security;
revoke all on public.idees_retirees, public.idees_touchees from anon, authenticated;
create or replace function public.idee_retirer(p_cle text, p_accroche text, p_raison text) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  insert into idees_retirees (cle, accroche, raison) values (p_cle, left(p_accroche, 60), p_raison) on conflict (cle) do update set raison = excluded.raison; end $f$;
create or replace function public.idee_touchee(p_cle text, p_accroche text) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if p_cle !~ '^[a-z]{2,20}-[0-9]{2,6}$' or (select count(*) from idees_touchees where jour = current_date) > 5000 then return; end if;
  insert into idees_touchees (cle, accroche) values (p_cle, left(p_accroche, 60)) on conflict (cle, jour) do update set fois = least(idees_touchees.fois + 1, 100000); end $f$;
create or replace function public.idees_lecons() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('retirees', coalesce((select jsonb_agg(jsonb_build_object('cle', cle, 'accroche', accroche, 'raison', case raison when 'phrase' then 'la phrase est faible' when 'photo' then 'la photo ne va pas' when 'dessin' then 'le dessin ne va pas' when 'prix' then 'le prix n’est pas juste' else 'déjà vu' end) order by cree_le desc) from (select * from idees_retirees order by cree_le desc limit 3000) r), '[]'),
    'aimees', coalesce((select jsonb_agg(accroche) from (select min(accroche) accroche from idees_touchees t where jour > current_date - 60 and not exists (select 1 from idees_retirees r where r.cle = t.cle) group by cle having sum(fois) >= 5 order by sum(fois) desc limit 8) a), '[]')) $f$;
revoke execute on function public.idee_retirer(text, text, text) from public, anon; grant execute on function public.idee_retirer(text, text, text) to authenticated;
revoke execute on function public.idee_touchee(text, text), public.idees_lecons() from public; grant execute on function public.idee_touchee(text, text), public.idees_lecons() to anon, authenticated;
