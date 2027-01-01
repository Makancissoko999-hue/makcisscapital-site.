-- 1. L'Atelier respecte la pause d'un réseau, comme l'Agent Diffuseur. Il publie ailleurs, ou il attend.
-- 2. Limite d'Instagram atteinte : une seule reprise, 6 heures plus tard. Un refus dit pourquoi.
-- 3. Une alerte urgente réparée ne reste plus « non lue » : la notification dit « Réglé ».
create or replace function atelier_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c creations_atelier; begin
  update creations_atelier set statut = 'echec', resultats = resultats || '{"erreur":"réponse jamais reçue : vérifiez la page"}' where statut = 'en_envoi' and decide_le < now() - interval '20 minutes';
  if agents_arretes() then return null; end if;
  update creations_atelier set statut = 'en_envoi', decide_le = case when resultats ? 'reprise' then now() else decide_le end
    where id = (select a.id from creations_atelier a where a.statut = 'approuvee' and (not coalesce(a.resultats, '{}') ? 'reprise' or a.decide_le < now() - interval '6 hours')
      and exists (select 1 from unnest(a.reseaux) r where not reseau_ferme(r)) order by a.decide_le limit 1 for update skip locked) returning * into c;
  return case when c.id is null then null else to_jsonb(c) || jsonb_build_object('reseaux', (select jsonb_agg(r) from unnest(c.reseaux) r where not reseau_ferme(r)),
    'legendes', jsonb_build_object('facebook', lien_reseau(c.legende, 'facebook'), 'instagram', lien_reseau(c.legende, 'instagram'))) end; end $f$;

create or replace function atelier_rendre(p_id bigint, p_resultats jsonb, p_url text, p_apercu text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare bon boolean := p_resultats @? '$.*.post'; c creations_atelier; d text; begin
  select * into c from creations_atelier where id = p_id and statut = 'en_envoi' for update; if c.id is null then return; end if;
  if not bon and p_resultats::text ~* 'request limit reached' and not coalesce(c.resultats, '{}') ? 'reprise' then
    update creations_atelier set statut = 'approuvee', decide_le = now(), resultats = p_resultats || '{"reprise":{"erreur":"limite atteinte : nouvel essai dans 6 heures"}}' where id = p_id; return; end if;
  update creations_atelier set statut = case when bon then 'publiee' else 'echec' end, resultats = p_resultats, url_publique = p_url, apercu_public = p_apercu, publie_le = case when bon then now() end where id = p_id;
  select string_agg(initcap(k) || ' : ' || case when v ? 'post' then 'publié' when v->>'erreur' ~* 'request limit' then 'limite atteinte pour aujourd’hui' else left(coalesce(v->>'erreur', 'pas de réponse'), 90) end, ' · ' order by k) into d from jsonb_each(p_resultats) x(k, v) where jsonb_typeof(v) = 'object';
  d := coalesce(d, '') || coalesce((select ' · ' || initcap(r) || ' : en pause' from unnest(c.reseaux) r where not p_resultats ? r and reseau_ferme(r) limit 1), '');
  perform notifier_fondateurs('produit', case when bon then 'Création publiée' else 'Publication refusée' end, left(c.titre, 90) || '. ' || d, '#prive/reseaux'); end $f$;
revoke all on function atelier_prendre() from public, anon, authenticated;
revoke all on function atelier_rendre(bigint, jsonb, text, text) from public, anon, authenticated;

create or replace function alerte_reglee() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  update notifications set lu = true, titre = left('✅ Réglé : ' || new.titre, 120)
    where type = 'alerte' and titre = left('🚨 ' || new.titre, 120) and cree_le between new.cree_le - interval '1 minute' and new.cree_le + interval '1 minute';
  return null;
end $f$;
revoke all on function alerte_reglee() from public, anon, authenticated;
drop trigger if exists alerte_reglee on prive_alertes;
create trigger alerte_reglee after update of statut on prive_alertes for each row when (new.statut = 'traitee' and old.statut is distinct from new.statut and new.gravite = 'urgent') execute function alerte_reglee();

-- Les restes d'hier : le Contrôleur de l'Atelier ne travaille que s'il y a un fichier nouveau, il n'était pas en retard
update prive_alertes set statut = 'traitee' where statut = 'ouverte' and empreinte like 'retard-controleur_atelier-%';
update notifications n set lu = true, titre = left('✅ Réglé : ' || a.titre, 120) from prive_alertes a
  where not n.lu and n.type = 'alerte' and a.statut = 'traitee' and a.gravite = 'urgent' and n.titre = left('🚨 ' || a.titre, 120) and n.cree_le between a.cree_le - interval '1 minute' and a.cree_le + interval '1 minute';
