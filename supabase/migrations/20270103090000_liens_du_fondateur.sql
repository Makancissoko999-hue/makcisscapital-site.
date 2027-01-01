-- Une notification du fondateur ouvre l'écran où il peut agir, aussi depuis le téléphone et l'email.
-- Avant, elle ouvrait l'accueil, et des textes citaient des menus qui n'existent plus.
create or replace function lien_fondateur(p_type text, p_titre text, p_lien text) returns text language sql immutable set search_path to 'public' as $f$
  select case when p_lien = '#prive/r-bouclier' then '#prive/bouclier' when coalesce(p_lien, '') not in ('', '#prive', '#prive/agents') then p_lien
    when p_type = 'identite' then '#prive/identites'
    when p_type = 'signalement' then '#prive/signalements'
    when p_type = 'partenariat' then '#prive/partenariats'
    when p_type = 'validation' then case when p_titre ilike 'Produit%' then '#prive/produits' when p_titre ilike 'Vidéo%' then '#prive/tvmembres' else '#prive/publicites' end
    when p_type = 'argent' then '#prive/argent'
    when p_type = 'affaire' then '#prive/negociateur'
    when p_type = 'demande' then '#prive/demandes'
    when p_type = 'radar' then '#prive/radar'
    when p_type = 'equipe' then '#prive/annonces'
    when p_titre ~* 'attaque' then '#prive/bouclier'
    when p_titre ~* 'changé de nom|compte suspect' then '#prive/membres'
    when p_titre ~* 'vos appels' then '#prive/appels'
    when p_titre ~* 'bloque vos ventes' then '#prive/porte'
    when p_titre ~* 'paiement.*(déclaré|vérifier)' then '#prive/argent'
    when p_type in ('alerte', 'detecteur', 'securite') then '#prive/alertes'
    else coalesce(nullif(p_lien, ''), '#prive') end $f$;
revoke all on function lien_fondateur(text, text, text) from public, anon, authenticated;

create or replace function notifier_fondateurs(p_type text, p_titre text, p_corps text, p_lien text) returns void language sql security definer set search_path to 'public' as $f$
  select public.notifier(id, p_type, p_titre, p_corps, public.lien_fondateur(p_type, p_titre, p_lien)) from public.profils where role = 'fondateur' and statut = 'actif'; $f$;

-- Les textes citent les menus d'aujourd'hui. Chaque morceau doit être trouvé, sinon tout s'annule
do $do$ declare d text; n text; c record; o oid; begin
  for c in select * from (values
    ('affiliation_demande', 'Privé → Centre des revenus → Awin', 'Privé → Produits → Sites et programmes'),
    ('agent_auditeur', 'Privé > Identités', 'Privé → Vos décisions'),
    ('agent_auditeur', 'Privé > Argent', 'Privé → Argent → Compte et tarifs'),
    ('agent_auditeur', 'Privé > Alertes des agents', 'Privé → Sécurité → Alertes'),
    ('agent_chercheur', 'Privé > Radar', 'Privé → Clients → Achats publics'),
    ('agent_negociateur', 'Privé > Affaires', 'Privé → Clients → Négociations'),
    ('agent_reparateur', 'Privé → Mes réseaux', 'Privé → Produits → Réseaux sociaux'),
    ('agent_reviseur', 'Privé, Équipes, « Votre vitrine Gumroad »', 'Privé → Agents → Les équipes, « Votre vitrine Gumroad »'),
    ('agent_reviseur', 'Privé, Mes réseaux', 'Privé → Produits → Réseaux sociaux'),
    ('agent_tresorier', 'Privé > Argent', 'Privé → Argent → Compte et tarifs'),
    ('agent_ventes', 'Privé → Mes réseaux', 'Privé → Produits → Réseaux sociaux'),
    ('agent_ventes', 'Privé → Affaires', 'Privé → Clients → Négociations'),
    ('contre_proposer_commission', 'Privé > Affaires', 'Privé → Clients → Négociations'),
    ('decision_vendeur', 'Privé > Affaires', 'Privé → Clients → Négociations'),
    ('equipe_tourner', 'Privé > Affaires', 'Privé → Clients → Négociations'),
    ('lancer_diffuseur', 'Privé → Mes réseaux', 'Privé → Produits → Réseaux sociaux'),
    ('lancer_tiktok', 'Privé → TikTok', 'Privé → Produits → Réseaux sociaux'),
    ('nouveau_profil', 'Privé > À valider', 'Privé → Vos décisions')) v(f, a, b) loop
    select p.oid into strict o from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = c.f;
    d := pg_get_functiondef(o); n := replace(d, c.a, c.b); if n = d then raise exception 'Morceau introuvable dans %', c.f; end if; execute n;
  end loop; end $do$;

-- Les notifications déjà reçues mènent aussi au bon endroit
update notifications n set lien = lien_fondateur(n.type, n.titre, n.lien) from profils p where p.id = n.profil_id and p.role = 'fondateur' and n.lien in ('#prive', '#prive/agents', '#prive/r-bouclier') and lien_fondateur(n.type, n.titre, n.lien) <> n.lien;
