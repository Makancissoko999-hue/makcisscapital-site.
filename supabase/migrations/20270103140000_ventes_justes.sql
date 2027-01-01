-- Vendre juste : le prix du jour partout, un seul message par entreprise, et Telegram obéit au bouton d'arrêt.
-- 1. « Commerces à aider » montrait 149 euros, l'ancien prix. Un changement de prix met maintenant les fiches à jour tout seul
create or replace function prix_fiches_suivre() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin if new.niveau = 'simple' and new.prix is distinct from old.prix then update tournee_lieux set prix = new.prix where solution = new.genre and prix is distinct from new.prix; end if; return null; end $f$;
revoke all on function prix_fiches_suivre() from public, anon, authenticated;
drop trigger if exists prix_fiches_suivre on creations_prix;
create trigger prix_fiches_suivre after update of prix on creations_prix for each row execute function prix_fiches_suivre();
update tournee_lieux t set prix = c.prix from creations_prix c where c.niveau = 'simple' and c.genre = t.solution and t.prix is distinct from c.prix;

-- 2. Une même entreprise ne reçoit jamais deux messages : même email, ou même nom dans le même pays. On garde le plus ancien, les autres sont écartés, pas effacés
create or replace function prospect_en_double(p_id uuid, p_nom text, p_pays text, p_email text, p_le timestamptz) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from prospects_partenaires e where e.id <> p_id and (lower(e.nom) = lower(p_nom) and e.pays is not distinct from p_pays or lower(e.email) = lower(p_email))
    and (e.statut in ('valide', 'envoye', 'repondu', 'opposition') or e.statut = 'brouillon' and (e.trouve_le, e.id) < (p_le, p_id))) $f$;
revoke all on function prospect_en_double(uuid, text, text, text, timestamptz) from public, anon, authenticated;
update prospects_partenaires b set statut = 'ecarte' where b.statut = 'brouillon' and prospect_en_double(b.id, b.nom, b.pays, b.email, b.trouve_le);

create or replace function prospect_unique() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin if new.statut = 'brouillon' and prospect_en_double(new.id, new.nom, new.pays, new.email, coalesce(new.trouve_le, now())) then new.statut := 'ecarte'; end if; return new; end $f$;
revoke all on function prospect_unique() from public, anon, authenticated;
drop trigger if exists prospect_unique on prospects_partenaires;
create trigger prospect_unique before insert on prospects_partenaires for each row execute function prospect_unique();

-- 3. Le bouton d'arrêt des publications arrête aussi Telegram
do $do$ declare d text; n text; begin
  d := pg_get_functiondef('creation_telegram_suivante()'::regprocedure); n := replace(d, 'where c.statut = ''publiee'' and', 'where (select valeur from prive_config where cle = ''diffusion_auto'') = ''oui'' and c.statut = ''publiee'' and');
  if n = d then raise exception 'creation_telegram_suivante a changé'; end if; execute n; end $do$;
