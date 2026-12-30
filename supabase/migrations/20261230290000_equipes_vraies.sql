-- Équipes : marché, atelier, clients. Et la vérité sur les agents : un programme est un agent, une fiche suivie n'en est pas un.
create table public.equipes_missions (id bigint generated always as identity primary key, equipe text not null check (equipe in ('marche','atelier','clients')), de text not null, pour text not null, titre text not null, pourquoi text, statut text not null check (statut in ('faite','a_faire','attend_fondateur')), resultat text, preuves jsonb not null default '[]', cree_le timestamptz not null default now());
create index equipes_missions_le on public.equipes_missions (cree_le desc);
create table public.equipes_etat (cle text primary key, valeur jsonb not null, maj_le timestamptz not null default now());
create table public.numeriques (cle text primary key check (cle ~ '^[a-z-]{3,40}$'), noms jsonb not null, statut text not null default 'prete' check (statut in ('prete','en_vente','retiree')), prix numeric check (prix between 1 and 500), prix_conseille numeric, empreinte text, fichiers jsonb, controle jsonb, propose jsonb, fabrique_le timestamptz not null default now(), decide_le timestamptz);
alter table public.equipes_missions enable row level security; alter table public.equipes_etat enable row level security; alter table public.numeriques enable row level security;
revoke all on public.equipes_missions, public.equipes_etat, public.numeriques from anon, authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('numeriques', 'numeriques', false, 5242880, array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) on conflict do nothing;
create policy "fondateur voit les produits numeriques" on storage.objects for select to authenticated using (bucket_id = 'numeriques' and (select public.est_fondateur()));

-- D'où viennent les visiteurs : le nom du site d'où ils arrivent, jamais une personne
create or replace function public.canal_connu(c text) returns text language sql immutable set search_path to 'public' as $f$ select case when c in ('whatsapp','facebook','instagram','tiktok','annonces','google','pinterest','telegram','bing','youtube','linkedin','fiverr','gumroad','etsy','hotmart','autre') then c else 'site' end $f$;

create or replace function public.equipes_faits() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare d date := greatest(current_date - 14, coalesce((select min(jour) from parcours), current_date)); begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  return jsonb_build_object('arret', agents_arretes(), 'jours', current_date - d + 1,
    'visites', (select coalesce(jsonb_object_agg(canal, e), '{}') from (select canal, jsonb_object_agg(etape, n) e from (select canal, etape, sum(nb) n from parcours where jour >= d group by 1, 2) x group by 1) y),
    'publications', (select coalesce(jsonb_object_agg(r, n), '{}') from (select reseau r, count(*) n from diffusions where statut = 'publiee' and publie_le >= d group by 1 union all select 'tiktok', count(*) from tiktok_envois where statut = 'publiee' and publie_le >= d) x),
    'idees', (select coalesce(jsonb_object_agg(m, n), '{}') from (select split_part(cle, '-', 1) m, sum(fois) n from idees_touchees where jour >= current_date - 30 group by 1) x),
    'commerces', (select coalesce(jsonb_object_agg(metier, n), '{}') from (select metier, count(*) n from tournee_lieux where metier is not null group by 1) x),
    'produits', (select coalesce(jsonb_object_agg(cle, jsonb_build_object('empreinte', coalesce(propose->>'empreinte', empreinte), 'statut', statut)), '{}') from numeriques)); end $f$;

create or replace function public.equipes_rendre(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare x jsonb := p->'produit'; n int; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if jsonb_typeof(p->'missions') <> 'array' or jsonb_array_length(p->'missions') not between 1 and 30 then raise exception 'Bilan illisible'; end if;
  -- Les agents apparaissent au Centre de contrôle à leur premier vrai passage, pas avant
  insert into prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) select v.* from (values
    ('eclaireur_marche', 'Éclaireur de marché', 'Ce que les gens cherchent', 'Lit chaque jour des sources ouvertes et nos propres visites pour savoir ce que les gens cherchent.', array['Inventer un chiffre','Copier un produit'], 1::smallint, 'base', 'chaque jour', 80::smallint, 'Marché'),
    ('stratege_produits', 'Stratège des produits', 'Quoi fabriquer et où le vendre', 'Note chaque besoin, choisit un seul produit à la fois et compare ce qui reste après la part de chaque site de vente.', array['Lancer deux produits à la fois','Fixer le prix à votre place'], 1::smallint, 'base', 'chaque jour', 81::smallint, 'Marché'),
    ('atelier_numerique', 'Atelier numérique', 'Fabriquer les produits numériques', 'Fabrique le produit choisi, en français, espagnol et anglais.', array['Mettre en vente sans vous'], 1::smallint, 'base', 'chaque jour', 82::smallint, 'Atelier'),
    ('controleur_atelier', 'Contrôleur de l’Atelier', 'Refaire tous les comptes', 'Rouvre chaque fichier, refait les calculs à part et refuse à la moindre différence.', array['Laisser passer une faute'], 1::smallint, 'base', 'chaque jour', 83::smallint, 'Atelier'),
    ('mesureur_visites', 'Mesureur des visites', 'D’où viennent les visiteurs', 'Compte les visites par site d’origine, sans jamais noter une personne.', array['Suivre une personne'], 1::smallint, 'base', 'chaque jour', 84::smallint, 'Clients'),
    ('eclaireur_clients', 'Éclaireur de clients', 'Où trouver des clients', 'Compare les sites qui amènent du monde et choisit où parler de nous.', array['Écrire à des inconnus'], 1::smallint, 'base', 'chaque jour', 85::smallint, 'Clients'),
    ('planificateur_pub', 'Planificateur de publicité', 'Quoi publier et où', 'Demande de changer ce qui n’amène personne.', array['Dépenser de l’argent'], 1::smallint, 'base', 'chaque jour', 86::smallint, 'Clients')) v(code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service)
    where exists (select 1 from jsonb_array_elements(p->'missions') m where m->>'de' = v.nom) on conflict (code) do nothing;
  insert into equipes_missions (equipe, de, pour, titre, pourquoi, statut, resultat, preuves) select m->>'equipe', left(m->>'de', 60), left(m->>'pour', 60), left(m->>'titre', 140), left(m->>'pourquoi', 400), m->>'statut', left(m->>'resultat', 400), coalesce(m->'preuves', '[]') from jsonb_array_elements(p->'missions') m; get diagnostics n = row_count;
  perform agent_passage(q.code, q.r) from (select distinct on (o.code) o.code, left(m->>'titre' || coalesce(' · ' || nullif(m->>'resultat', ''), ''), 240) r from jsonb_array_elements(p->'missions') with ordinality z(m, i) join prive_postes o on o.nom = m->>'de' where o.code in ('eclaireur_marche','stratege_produits','atelier_numerique','controleur_atelier','mesureur_visites','eclaireur_clients','planificateur_pub') order by o.code, z.i) q;
  insert into equipes_etat (cle, valeur) select k, p->k from unnest(array['etudes','lieux']) k where jsonb_typeof(p->k) = 'array' on conflict (cle) do update set valeur = excluded.valeur, maj_le = now();
  if jsonb_typeof(x) = 'object' then
    if coalesce((x#>>'{controle,fautes}')::int, 1) <> 0 or coalesce((x#>>'{controle,controles}')::int, 0) < 100 then raise exception 'Produit non contrôlé'; end if;
    if exists (select 1 from jsonb_array_elements(x->'fichiers') f where not exists (select 1 from storage.objects o where o.bucket_id = 'numeriques' and o.name = (x->>'cle') || '/' || (x->>'empreinte') || '/' || (f->>'nom'))) then raise exception 'Un fichier manque'; end if;
    insert into numeriques (cle, noms, prix_conseille, propose) values (x->>'cle', x->'noms', (x->>'prix_conseille')::numeric, x) on conflict (cle) do update set noms = excluded.noms, prix_conseille = excluded.prix_conseille, propose = excluded.propose, fabrique_le = now();
    perform notifier_fondateurs('produit', 'Un produit attend votre accord', (x#>>'{noms,fr}') || ' · ' || (x#>>'{controle,controles}') || ' contrôles, 0 faute', '#prive/equipes'); end if;
  delete from equipes_missions where cree_le < now() - interval '90 days'; return jsonb_build_object('missions', n, 'produit', x->>'cle'); end $f$;

create or replace function public.equipes_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('arret', agents_arretes(), 'dernier', (select max(cree_le) from equipes_missions), 'missions', (select coalesce(jsonb_agg(to_jsonb(m) order by m.id desc), '[]') from (select * from equipes_missions order by id desc limit 40) m),
    'etudes', (select valeur from equipes_etat where cle = 'etudes'), 'lieux', (select valeur from equipes_etat where cle = 'lieux'), 'maj', (select maj_le from equipes_etat where cle = 'etudes'),
    'produits', (select coalesce(jsonb_agg(to_jsonb(n) || jsonb_build_object('ventes', (select count(*) from commandes_video c where c.numerique = n.cle and c.paye_le is not null)) order by n.fabrique_le desc), '[]') from numeriques n),
    'pret', jsonb_build_object('identite', coalesce((select valeur from prive_config where cle = 'vendeur_identite'), '') not in ('', '{}'), 'paiement', exists (select 1 from moyens_makciss where actif))); end $f$;

create or replace function public.numerique_regler(p_cle text, p_action text, p_prix numeric default null) returns text language plpgsql security definer set search_path to 'public' as $f$ declare n numeriques; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into n from numeriques where cle = p_cle for update; if not found then raise exception 'Produit introuvable'; end if;
  if p_action = 'vendre' then
    if p_prix is null or round(p_prix, 2) not between 1 and 500 then raise exception 'Le prix va de 1 à 500 €'; end if;
    if coalesce((select valeur from prive_config where cle = 'vendeur_identite'), '') in ('', '{}') then raise exception 'Remplissez d’abord « Qui vend ? » : la loi demande de dire qui vend'; end if;
    if not exists (select 1 from moyens_makciss where actif) then raise exception 'Ajoutez d’abord un moyen de recevoir l’argent'; end if;
    update numeriques set statut = 'en_vente', prix = round(p_prix, 2), empreinte = coalesce(propose->>'empreinte', empreinte), fichiers = coalesce(propose->'fichiers', fichiers), controle = coalesce(propose->'controle', controle), propose = null, decide_le = now() where cle = p_cle;
  elsif p_action = 'retirer' then update numeriques set statut = 'retiree', decide_le = now() where cle = p_cle;
  else raise exception 'Action inconnue'; end if;
  perform tracer('Fondateur', 'produit numérique : ' || p_action, n.noms->>'fr', p_prix::text); return 'ok'; end $f$;

create or replace function public.numerique_lire(p_cle text) returns jsonb language sql stable security definer set search_path to 'public' as $f$ select jsonb_build_object('noms', noms, 'prix', prix) from numeriques where cle = p_cle and statut = 'en_vente' $f$;

-- La commande suit le même chemin que les autres créations : devis, contrat, paiement, puis livraison tout de suite
alter table public.commandes_video add column numerique text references public.numeriques(cle), add column numerique_fichiers jsonb;
alter table public.commandes_video drop constraint commandes_video_offre_check, add constraint commandes_video_offre_check check (offre in ('une','trois','cinq','montage','mois','affiche','site','automatisation','numerique'));
create or replace function public.numerique_contrat(l text, nom text, px numeric) returns text language sql immutable set search_path to 'public' as $f$ select case l
  when 'es' then format(E'1. Producto. MAKCISS CAPITAL te entrega «%s»: un libro de Excel vacío y un ejemplo rellenado, en español, francés e inglés.\n2. Precio. %s € en total. No hay ningún otro gasto ni suscripción.\n3. Pago y entrega. Pagas después de aceptar. Los archivos aparecen en esta página cuando comprobamos el pago.\n4. Uso. Puedes usarlo en tu negocio sin límite de tiempo. No puedes revenderlo ni publicarlo.\n5. Cambiar de opinión. Tienes 14 días desde la entrega: te devolvemos todo el dinero.\n6. Límites. Calcula el coste de los ingredientes con los datos que tú escribes. No cuenta salarios, alquiler ni energía, y no sustituye a tu gestor. Comprueba siempre los alérgenos en las etiquetas.\n7. No prometemos ganancias.', nom, replace(to_char(px, 'FM990.00'), '.', ','))
  when 'en' then format(E'1. Product. MAKCISS CAPITAL gives you “%s”: a blank Excel workbook and a filled-in example, in English, Spanish and French.\n2. Price. €%s in total. No other cost and no subscription.\n3. Payment and delivery. You pay after accepting. The files appear on this page once we have checked the payment.\n4. Use. You can use it in your business with no time limit. You cannot resell or publish it.\n5. Changing your mind. You have 14 days from delivery: we refund everything.\n6. Limits. It works out ingredient cost from the figures you type. It does not count wages, rent or energy, and does not replace your accountant. Always check allergens on the labels.\n7. We do not promise earnings.', nom, to_char(px, 'FM990.00'))
  else format(E'1. Produit. MAKCISS CAPITAL vous remet « %s » : un classeur Excel vide et un exemple rempli, en français, espagnol et anglais.\n2. Prix. %s € au total. Aucun autre frais, aucun abonnement.\n3. Paiement et livraison. Vous payez après avoir accepté. Les fichiers apparaissent sur cette page quand nous avons vérifié le paiement.\n4. Usage. Vous pouvez l’utiliser dans votre commerce sans limite de temps. Vous ne pouvez ni le revendre ni le publier.\n5. Changer d’avis. Vous avez 14 jours après la livraison : nous remboursons tout.\n6. Limites. Il calcule le coût des ingrédients avec les chiffres que vous écrivez. Il ne compte ni les salaires, ni le loyer, ni l’énergie, et ne remplace pas votre comptable. Vérifiez toujours les allergènes sur les étiquettes.\n7. Nous ne promettons pas de gains.', nom, replace(to_char(px, 'FM990.00'), '.', ',')) end $f$;

create or replace function public.numerique_commander(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$ declare n numeriques; r jsonb; g text := case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end; begin
  select * into n from numeriques where cle = p->>'cle' and statut = 'en_vente'; if not found then raise exception 'Ce produit n’est pas en vente'; end if;
  if coalesce(p->>'site', '') <> '' then return jsonb_build_object('jeton', gen_random_uuid()); end if;
  r := video_demander(jsonb_build_object('accord', p->'accord', 'nom', p->>'nom', 'commerce', p->>'commerce', 'pays', p->>'pays', 'email', p->>'email', 'langue', g, 'sujet', 'Produit numérique : ' || (n.noms->>g)));
  update commandes_video set offre = 'numerique', numerique = n.cle, prix = n.prix, jours = 1, contrat = numerique_contrat(g, n.noms->>g, n.prix), statut = 'devis' where jeton = (r->>'jeton')::uuid;
  update notifications set titre = 'Commande : ' || (n.noms->>'fr'), corps = n.prix || ' € · livré tout seul dès que vous confirmez l’argent' where type = 'affaire' and cree_le = now() and lien = '#prive/ventes-video'; return r; end $f$;

create or replace function public.numerique_paye() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if new.offre = 'numerique' and new.statut = 'payee' and old.statut = 'acceptee' then
    select jsonb_build_object('empreinte', empreinte, 'fichiers', fichiers) into new.numerique_fichiers from numeriques where cle = new.numerique;
    new.statut := 'livree'; new.livre_le := now(); new.corrections := 1; new.livraison := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/equipes?liste=' || new.jeton; end if; return new; end $f$;
create trigger numerique_paye before update of statut on public.commandes_video for each row execute function public.numerique_paye();

-- Les fils du réseau : les vraies missions que les équipes se passent
do $m$ declare d text; s text; begin
  s := pg_get_functiondef('public.reseau_echanges'::regproc); d := replace(s, 'from radar_envois e where e.envoye_le > p_depuis', E'from radar_envois e where e.envoye_le > p_depuis\n  union all select q.cree_le, q.de, q.pour, q.titre from equipes_missions q where q.cree_le > p_depuis and q.pour <> ''Fondateur'''); if d = s then raise exception 'reseau_echanges'; end if; execute d;
  -- La vérité : un programme qui passe est un agent ; un produit, une page ou une vidéo suivis sont des fiches
  s := pg_get_functiondef('public.organisation_fondateur'::regproc); d := replace(s, '''direction'', (select', E'''reels'', (select jsonb_build_object(''total'', count(*), ''jour'', count(*) filter (where dernier_passage > now() - interval ''24 hours''), ''dernier'', max(dernier_passage)) from prive_agents), ''eleves'', (select count(*) from ecole_eleves),\n    ''fiches'', (select count(*) from agents_ia where niveau = 3 and cle is not null and cle !~ ''^(poste|eleve):''),\n    ''direction'', (select'); if d = s then raise exception 'organisation_fondateur'; end if; execute d;
  s := pg_get_functiondef('public.agents_liste'::regproc); d := replace(s, 'select id, nom, statut, resultat, passage,', 'select id, nom, statut, resultat, passage, coalesce(cle ~ ''^poste:'', false) reel,'); if d = s then raise exception 'agents_liste'; end if; execute d;
  s := pg_get_functiondef('public.agent_brigade'::regproc); d := replace(replace(s, ''' agents de vente · ''', ''' pistes de vente suivies · '''), ''' au travail · '' || m.p', ''' ouvertes · '' || m.p'); if d = s then raise exception 'agent_brigade'; end if; execute d;
  s := pg_get_functiondef('public.agent_organisation'::regproc); d := replace(replace(s, ''' agents au travail · ''', ''' fiches suivies · '''), ' en réserve · 1000 inscrits''', ' places libres'''); if d = s then raise exception 'agent_organisation'; end if; execute d;
end $m$;

revoke all on function public.equipes_faits(), public.equipes_rendre(jsonb), public.equipes_fondateur(), public.numerique_regler(text, text, numeric), public.numerique_lire(text), public.numerique_contrat(text, text, numeric), public.numerique_commander(jsonb), public.numerique_paye() from public, anon, authenticated;
grant execute on function public.equipes_faits(), public.equipes_rendre(jsonb) to service_role;
grant execute on function public.equipes_fondateur(), public.numerique_regler(text, text, numeric), public.numerique_commander(jsonb) to authenticated;
grant execute on function public.numerique_lire(text) to anon, authenticated;
