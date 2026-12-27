-- « Mon IA » : le fondateur parle à une IA qui connaît l'entreprise, prépare les actions, et transmet les travaux au développeur.
-- L'IA n'a aucun droit à elle : elle lit avec la connexion du fondateur, et chaque action part seulement quand il touche « Faire ».
create table if not exists public.pilote_messages (
  id bigint generated always as identity primary key,
  proprietaire_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  conversation uuid not null,
  de text not null check (de in ('fondateur', 'ia')),
  texte text not null check (length(texte) between 1 and 4000),
  actions jsonb not null default '[]' check (jsonb_typeof(actions) = 'array' and length(actions::text) <= 12000),
  cree_le timestamptz not null default now());
create index if not exists pilote_messages_fil on public.pilote_messages (proprietaire_id, conversation, id);
create table if not exists public.pilote_travaux (
  id bigint generated always as identity primary key,
  proprietaire_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  titre text not null check (length(titre) between 3 and 120),
  demande text not null check (length(demande) between 5 and 4000),
  statut text not null default 'nouveau' check (statut in ('nouveau', 'en_cours', 'fini', 'refuse', 'annule')),
  reponse text check (length(reponse) <= 4000),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now());
alter table public.pilote_messages enable row level security;
alter table public.pilote_travaux enable row level security;
revoke all on public.pilote_messages, public.pilote_travaux from anon, authenticated;
grant select, insert, delete on public.pilote_messages to authenticated;
grant update (actions) on public.pilote_messages to authenticated;
grant select on public.pilote_travaux to authenticated;
grant insert (titre, demande) on public.pilote_travaux to authenticated;
grant update (statut, maj_le) on public.pilote_travaux to authenticated;
create policy pilote_messages_moi on public.pilote_messages for all to authenticated
  using (proprietaire_id = (select auth.uid()) and (select public.est_fondateur())) with check (proprietaire_id = (select auth.uid()) and (select public.est_fondateur()));
create policy pilote_travaux_lire on public.pilote_travaux for select to authenticated
  using (proprietaire_id = (select auth.uid()) and (select public.est_fondateur()));
create policy pilote_travaux_demander on public.pilote_travaux for insert to authenticated
  with check (proprietaire_id = (select auth.uid()) and (select public.est_fondateur()));
-- Le fondateur peut seulement annuler ; l'avancement est écrit par le développeur
create policy pilote_travaux_annuler on public.pilote_travaux for update to authenticated
  using (proprietaire_id = (select auth.uid()) and statut = 'nouveau' and (select public.est_fondateur())) with check (proprietaire_id = (select auth.uid()) and statut = 'annule');

-- L'entreprise en ce moment, en chiffres : ni numéro, ni email, ni nom de client
create or replace function public.pilote_situation() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare a jsonb; t jsonb; f jsonb; p jsonb; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  a := agents_tableau(); t := tableau_fondateur()::jsonb; f := finances_fondateur(); p := protection_tableau();
  return jsonb_build_object(
    'heure_madrid', to_char(now() at time zone 'Europe/Madrid', 'DD/MM/YYYY HH24:MI'),
    'membres', jsonb_build_object('total', t->'membres', 'nouveaux_7_jours', t->'membres_7j', 'vendeurs', t->'vendeurs', 'acheteurs', t->'clients', 'livreurs', t->'livreurs', 'identites_a_controler', t->'a_verifier'),
    'produits', jsonb_build_object('en_ligne_partenaires', (select count(*) from produits_partenaires where statut = 'publie'), 'en_ligne_vendeurs', t->'produits_publies', 'a_valider', t->'produits_attente', 'visites_7_jours', t->'vues_7j', 'videos_a_valider', t->'videos_attente'),
    'ventes_payees', f->'ventes', 'commandes_attendent_paiement', f#>'{commandes,attente}',
    'agents', jsonb_build_object('arret_general', a->'arret', 'total', jsonb_array_length(a->'agents'), 'par_etat', (select jsonb_object_agg(e, n) from (select x->>'etat' e, count(*) n from jsonb_array_elements(a->'agents') x group by 1) y),
      'problemes', (select coalesce(jsonb_agg(jsonb_build_object('nom', x->>'nom', 'dernier_resultat', left(x->>'resultat', 160))), '[]') from jsonb_array_elements(a->'agents') x where x->>'etat' = 'probleme'),
      'en_pause', (select coalesce(jsonb_agg(x->>'nom'), '[]') from jsonb_array_elements(a->'agents') x where x->>'etat' = 'arrete')),
    'publications', jsonb_build_object('facebook_instagram_automatique', coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non'), 'tiktok_automatique', coalesce((select nullif(valeur, '')::jsonb->>'auto' from prive_config where cle = 'buffer'), 'false'),
      'reussies_7_jours', (select count(*) from diffusions where statut = 'publiee' and cree_le > now() - interval '7 days') + (select count(*) from tiktok_envois where statut = 'publiee' and cree_le > now() - interval '7 days'),
      'refusees_7_jours', (select count(*) from diffusions where statut = 'refusee' and cree_le > now() - interval '7 days') + (select count(*) from tiktok_envois where statut = 'refusee' and cree_le > now() - interval '7 days'),
      'derniere_erreur', (select left(erreur, 160) from diffusions where statut = 'refusee' and cree_le > now() - interval '7 days' order by cree_le desc limit 1)),
    'emails_automatiques', lire_envoi_auto(),
    'securite', jsonb_build_object('protections_en_place', (select count(*) from jsonb_array_elements(p->'controles') c where (c->>'ok')::boolean), 'protections_total', jsonb_array_length(p->'controles'), 'attaques_actives', (select count(*) from jsonb_array_elements(coalesce(p->'attaques', '[]')) x where (x->>'active')::boolean)),
    'mes_clients', (select jsonb_build_object('fiches', (select count(*) from clients_fiches where proprietaire_id = auth.uid() and archive_le is null), 'on_me_doit', (select string_agg(s || ' ' || devise, ' + ') from (select devise, sum(montant - coalesce(verse, 0)) s from carnet where profil_id = auth.uid() and genre = 'credit' and regle_le is null group by 1) c), 'je_dois', (select string_agg(s || ' ' || devise, ' + ') from (select devise, sum(montant - coalesce(verse, 0)) s from carnet where profil_id = auth.uid() and genre = 'dette' and regle_le is null group by 1) d))),
    'travaux_developpeur', (select coalesce(jsonb_agg(jsonb_build_object('titre', w.titre, 'statut', w.statut)), '[]') from (select titre, statut from pilote_travaux where proprietaire_id = auth.uid() order by id desc limit 5) w));
end $$;

-- Trouver un agent, un produit, un membre ou une fiche client par son nom
create or replace function public.pilote_chercher(p_quoi text, p_mot text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare m text := '%' || replace(replace(replace(left(trim(coalesce(p_mot, '')), 80), '\', '\\'), '%', '\%'), '_', '\_') || '%'; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if length(m) < 4 then return '[]'; end if;
  return case p_quoi
    when 'agents' then (select coalesce(jsonb_agg(jsonb_build_object('id', x->'id', 'nom', x->'nom', 'etat', x->'etat', 'pause', x->'pause', 'info', left(coalesce(x->>'resultat', x->>'mission'), 160)) order by length(x->>'nom')), '[]') from (select x from jsonb_array_elements(agents_tableau()->'agents') x where x->>'nom' ilike m limit 8) y)
    when 'produits' then (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from ((select id, coalesce(titre_fr, titre) nom, statut etat, prix || ' ' || devise || ' · ' || coalesce(partenaire_nom, '') info, 'partenaire' genre from produits_partenaires where titre ilike m or titre_fr ilike m or titre_es ilike m order by length(titre) limit 8) union all (select id, titre, statut::text, prix || ' ' || devise || ' · ' || coalesce(vendeur_affiche, ''), 'vendeur' from produits where titre ilike m order by length(titre) limit 8)) y)
    when 'membres' then (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from (select id, nom, statut::text etat, case when type_compte in ('fournisseur', 'usine', 'partenaire') then type_compte else role::text end info from profils where nom ilike m order by length(nom) limit 8) y)
    when 'clients' then (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from (select id, nom, suivi etat, coalesce(ville, pays, '') info from clients_fiches where proprietaire_id = auth.uid() and nom ilike m order by length(nom) limit 8) y)
    else '[]'::jsonb end;
end $$;
revoke execute on function public.pilote_situation(), public.pilote_chercher(text, text) from public, anon;
grant execute on function public.pilote_situation(), public.pilote_chercher(text, text) to authenticated;
