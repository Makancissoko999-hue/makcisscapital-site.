-- Un visiteur regarde ; un membre commande. Décision du fondateur du 29/12/2026.
-- 1. Le lien WhatsApp (donc son numéro) quitte la table lue par tous. Il est donné seulement à un membre connecté, au moment d'acheter.
create table if not exists public.prive_liens_achat (produit_id uuid primary key references public.produits_partenaires(id), lien text not null, maj_le timestamptz not null default now());
alter table public.prive_liens_achat enable row level security;
revoke all on public.prive_liens_achat from anon, authenticated;
create or replace function public.cacher_lien_whatsapp() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if new.lien ~* '^https://(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)/' then
    insert into prive_liens_achat (produit_id, lien) values (new.id, replace(new.lien, 'Hola%20Makan%2C', 'Hola%2C')) on conflict (produit_id) do update set lien = excluded.lien, maj_le = now();
    update produits_partenaires set lien = 'https://makcisscapital.com/pa/' || new.id || '.html' where id = new.id;
  end if; return null; end $f$;
drop trigger if exists zz_cacher_lien_whatsapp on public.produits_partenaires;
create trigger zz_cacher_lien_whatsapp after insert or update of lien on public.produits_partenaires for each row execute function public.cacher_lien_whatsapp();
update public.produits_partenaires set lien = lien where lien ~* '^https://(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)/';

create or replace function public.ouvrir_produit_partenaire(p_id uuid) returns text language plpgsql security definer set search_path to 'public' as $f$
declare l text; code text; prive text; non text; begin
  if auth.uid() is null then raise exception 'Connectez-vous pour acheter'; end if;
  if exists (select 1 from profils where id = auth.uid() and statut = 'suspendu') then raise exception 'Ce compte est suspendu. Écrivez à contact@makcisscapital.com.'; end if;
  select pp.lien, case when pv.accord_preuve like 'Programme officiel%' then null else pv.code_suivi end, z.lien into l, code, prive from produits_partenaires pp join partenaires_vente pv on pv.id = pp.partenaire_id left join prive_liens_achat z on z.produit_id = pp.id
   where pp.id = p_id and pp.statut = 'publie' and pv.statut = 'actif';
  if l is null then raise exception 'Produit indisponible'; end if;
  perform clic_partenaire(p_id);
  if prive is not null then return prive; end if;
  if code is null then return l; end if;
  return l || case when position('?' in l) > 0 then '&' else '?' end || 'ref=' || code || '&utm_source=makciss&utm_medium=marketplace'; end $f$;
revoke execute on function public.ouvrir_produit_partenaire(uuid) from public, anon; grant execute on function public.ouvrir_produit_partenaire(uuid) to authenticated;

-- Le panier gardé avant l'inscription : un seul message pour tous les produits commandés chez nous. Prix et titres relus dans la base.
create or replace function public.panier_whatsapp(p_ids uuid[]) returns text language plpgsql security definer set search_path to 'public' as $f$
declare base text; t text; begin
  if auth.uid() is null then raise exception 'Connectez-vous pour acheter'; end if;
  if exists (select 1 from profils where id = auth.uid() and statut = 'suspendu') then raise exception 'Ce compte est suspendu. Écrivez à contact@makcisscapital.com.'; end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 30 then raise exception 'Choisissez de 1 à 30 produits'; end if;
  select min(split_part(z.lien, '?', 1)), string_agg('- ' || coalesce(p.titre_es, p.titre) || ' (' || replace(to_char(p.prix, 'FM99990.00'), '.', ',') || ' €)', E'\n' order by p.titre) into base, t
    from produits_partenaires p join prive_liens_achat z on z.produit_id = p.id where p.id = any (p_ids) and p.statut = 'publie' and partenaire_actif(p.partenaire_id);
  if base is null then raise exception 'Ces produits ne sont plus en vente'; end if;
  return base || '?text=' || adresse_texte(E'Hola, quiero pedir:\n' || t || E'\n¿Cómo lo pido?'); end $f$;
create or replace function public.adresse_texte(p text) returns text language sql immutable strict set search_path to 'public' as $f$
  select string_agg(case when b between 48 and 57 or b between 65 and 90 or b between 97 and 122 or b in (45, 46, 95, 126) then chr(b) else '%' || upper(lpad(to_hex(b), 2, '0')) end, '' order by i)
  from (select i, get_byte(convert_to(p, 'UTF8'), i) b from generate_series(0, octet_length(convert_to(p, 'UTF8')) - 1) i) x $f$;
revoke all on function public.cacher_lien_whatsapp(), public.panier_whatsapp(uuid[]), public.adresse_texte(text) from public, anon, authenticated;
grant execute on function public.panier_whatsapp(uuid[]) to authenticated;

-- L'agent pilote reconnaissait nos produits à leur lien WhatsApp : il les reconnaît maintenant à notre adresse.
do $do$ declare d text; begin select pg_get_functiondef(oid) into d from pg_proc where pronamespace = 'public'::regnamespace and proname = 'pilote_publier';
  if position('p.lien ~ ''^https://wa\\.me/''' in d) > 0 or position('p.lien ~ ''^https://wa\.me/''' in d) > 0 then d := replace(replace(d, 'p.lien ~ ''^https://wa\\.me/''', 'p.lien ~ ''^https://makcisscapital\\.com/pa/'''), 'p.lien ~ ''^https://wa\.me/''', 'p.lien ~ ''^https://makcisscapital\.com/pa/'''); execute d; end if; end $do$;

-- 2. Une commande de vidéo, d'affiche, de site ou d'automatisation appartient à un membre connecté.
alter table public.commandes_video add column if not exists client_id uuid;
create or replace function public.video_a_son_client() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if tg_op = 'INSERT' then if auth.uid() is not null and not exists (select 1 from profils where id = auth.uid() and role = 'fondateur') then new.client_id := auth.uid(); end if; return new; end if;
  if auth.uid() is not null and new.statut is distinct from old.statut and not exists (select 1 from profils where id = auth.uid() and role = 'fondateur') then
    if old.client_id is null then new.client_id := auth.uid(); elsif old.client_id <> auth.uid() then raise exception 'Cette commande appartient à un autre compte'; end if; end if; return new; end $f$;
drop trigger if exists video_a_son_client on public.commandes_video;
create trigger video_a_son_client before insert or update on public.commandes_video for each row execute function public.video_a_son_client();
revoke all on function public.video_a_son_client() from public, anon, authenticated;
revoke execute on function public.video_express(jsonb), public.video_demander(jsonb), public.video_repondre(uuid, text, text), public.video_corriger(uuid, jsonb) from public, anon;
grant execute on function public.video_express(jsonb), public.video_demander(jsonb), public.video_repondre(uuid, text, text), public.video_corriger(uuid, jsonb) to authenticated;
alter policy "client depose les photos de sa commande" on storage.objects to authenticated;
create or replace function public.mes_creations() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('jeton', jeton, 'numero', id, 'offre', offre, 'commerce', commerce, 'statut', statut, 'prix', prix, 'le', cree_le) order by id desc), '[]') from (select * from commandes_video where client_id = auth.uid() and auth.uid() is not null order by id desc limit 50) x $f$;
revoke all on function public.mes_creations() from public, anon; grant execute on function public.mes_creations() to authenticated;
