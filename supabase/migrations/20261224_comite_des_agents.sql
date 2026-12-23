create table if not exists comite_decisions (id uuid primary key default gen_random_uuid(), le timestamptz not null default now(), genre text not null check (genre in ('produit','publicite','collaboration','createur')), objet uuid not null, titre text not null, decision text not null check (decision in ('accepte','refuse','a_completer','a_voir')), note int not null default 0, raisons text[] not null default '{}', annulee_le timestamptz, unique (genre, objet));
alter table comite_decisions enable row level security; revoke all on comite_decisions from anon, authenticated;
insert into prive_config (cle, valeur) values ('comite_auto', 'oui'), ('comite_createurs', 'non') on conflict (cle) do nothing;

create or replace function public.comite_interdit(t text) returns text language sql immutable set search_path to 'public' as $f$
 select (regexp_match(lower(coalesce(t, '')), '(maigrir|perte de poids|perder peso|adelgaz|guérit|guérir|médicament|medicamento|ordonnance|cortisol|\mcbd\M|cannabis|cocaïne|drogue|nicotin|\mvape|cigarette|tabac|\marmes?\M|\marmas?\M|munition|pistolet|pistola|explosi|casino|pari sportif|alcool|vodka|whisky|contrefa|réplique|réplica|\mreplica\M|copie conforme|première qualité 1:1|faux billet|passeport|carte d.identité|permis de conduire|compte bancaire|iptv|\msex|erotic|érotique|escort|ivoire|pesticide)'))[1] $f$;
create or replace function public.comite_noter_decision(p_genre text, p_objet uuid, p_titre text, p_decision text, p_note int, p_raisons text[]) returns void language sql security definer set search_path to 'public' as $f$
 insert into comite_decisions (genre, objet, titre, decision, note, raisons) values (p_genre, p_objet, left(p_titre, 160), p_decision, p_note, p_raisons) on conflict (genre, objet) do update set le = now(), titre = excluded.titre, decision = excluded.decision, note = excluded.note, raisons = excluded.raisons, annulee_le = null $f$;

-- Une proposition de collaboration : note sur 100, d'après ce qui se vérifie
create or replace function public.comite_collaboration(r partenariats) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare n int := 0; rs text[] := '{}'; dom text := lower(split_part(r.email, '@', 2)); s text := lower(regexp_replace(regexp_replace(coalesce(r.site, ''), '^https?://(www\.)?', '', 'i'), '[/?#].*$', '')); m text := lower(coalesce(r.message, '')); mauvais text := comite_interdit(r.organisation || ' ' || r.message); begin
 if mauvais is not null then return jsonb_build_object('decision', 'refuse', 'note', 0, 'raisons', jsonb_build_array('Activité que MAKCISS n’accepte pas')); end if;
 if m ~ '(crypto|bitcoin|forex|trading|prêt d.argent|préstamo|backlink|guest post|seo service|followers|abonnés à vendre|mot de passe|password|frais d.inscription|avance de frais|western union|payer d.abord|pay first|héritage|loterie)' then return jsonb_build_object('decision', 'refuse', 'note', 0, 'raisons', jsonb_build_array('La demande ressemble à une arnaque ou à une publicité sans rapport')); end if;
 if s ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' and s !~ '^(facebook|instagram|tiktok|wa|t|linktr|bit)\.' then n := n + 25; else rs := rs || 'Pas de site internet vérifiable'::text; end if;
 if s <> '' and (dom = s or s like '%.' || dom or dom like '%.' || s) then n := n + 25; else rs := rs || 'L’adresse email n’est pas celle du site'::text; end if;
 if length(m) >= 80 then n := n + 15; else rs := rs || 'Proposition trop courte'::text; end if;
 if m ~ '(prix|price|precio|commission|comisi|livr|deliver|env[ií]o|stock|catalog|produit|product|vend|sell|usine|factory|fábrica|marque|brand|transport|partenar|collabor|colabor)' then n := n + 15; else rs := rs || 'On ne comprend pas ce qui est proposé'::text; end if;
 if r.type in ('fournisseur','marque','plateforme','transport','publicite') then n := n + 10; end if;
 if length(coalesce(r.pays, '')) > 2 then n := n + 5; end if; if length(coalesce(r.telephone, '')) > 6 then n := n + 5; end if;
 if r.type = 'paiement' then return jsonb_build_object('decision', 'a_voir', 'note', n, 'raisons', to_jsonb(rs || 'Service de paiement : le fondateur décide'::text)); end if;
 return jsonb_build_object('decision', case when n >= 70 then 'accepte' when n >= 35 then 'a_completer' else 'refuse' end, 'note', n, 'raisons', to_jsonb(rs)); end $f$;

create or replace function public.proposer_collaboration(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r partenariats; k jsonb; d text; begin
 insert into partenariats (organisation, contact_nom, email, telephone, pays, site, type, message) values (btrim(coalesce(p->>'organisation','')), btrim(coalesce(p->>'contact_nom','')), p->>'email', nullif(btrim(coalesce(p->>'telephone','')), ''), left(btrim(coalesce(p->>'pays','')), 80), nullif(btrim(coalesce(p->>'site','')), ''), p->>'type', btrim(coalesce(p->>'message',''))) returning * into r;
 if agents_arretes() or (select valeur from prive_config where cle = 'comite_auto') is distinct from 'oui' then return jsonb_build_object('decision', 'recue'); end if;
 k := comite_collaboration(r); d := k->>'decision';
 update partenariats set statut = case d when 'accepte' then 'acceptee' when 'refuse' then 'refusee' else 'en_discussion' end where id = r.id;
 perform comite_noter_decision('collaboration', r.id, r.organisation, d, (k->>'note')::int, array(select jsonb_array_elements_text(k->'raisons')));
 return jsonb_build_object('decision', d, 'manque', case when d = 'a_completer' then k->'raisons' end); end $f$;

create or replace function public.agent_comite() returns void language plpgsql security definer set search_path to 'public' as $f$
declare p produits; a annonces; o createurs_offres; q partenariats; v profils; k jsonb; rs text[]; d text; mot text; ok int := 0; non int := 0; voir int := 0; crea boolean := (select valeur from prive_config where cle = 'comite_createurs') = 'oui'; begin
 if agents_arretes() then return; end if;
 if (select valeur from prive_config where cle = 'comite_auto') is distinct from 'oui' then perform agent_passage('comite', 'En pause (votre réglage)'); return; end if;
 for p in select x.* from produits x where x.statut = 'en_verification' and not exists (select 1 from comite_decisions c where c.genre = 'produit' and c.objet = x.id and c.decision = 'a_voir' and c.le > x.modifie_le) order by x.cree_le limit 50 loop
  rs := '{}'; d := 'accepte'; select * into v from profils where id = p.vendeur_id; mot := comite_interdit(p.titre || ' ' || coalesce(p.description, ''));
  if mot is not null then rs := rs || ('Produit ou promesse non autorisés : ' || mot); d := 'refuse'; end if;
  if v.statut <> 'actif' then rs := rs || 'Vendeur pas encore vérifié'::text; d := 'a_voir'; end if;
  if coalesce(array_length(p.photos, 1), 0) = 0 then rs := rs || 'Ajoutez une vraie photo'::text; end if;
  if length(btrim(p.titre)) < 8 then rs := rs || 'Le nom du produit est trop court'::text; end if;
  if length(btrim(coalesce(p.description, ''))) < 40 then rs := rs || 'Décrivez mieux le produit (40 lettres au moins)'::text; end if;
  if coalesce(p.prix, 0) <= 0 then rs := rs || 'Il manque le prix'::text; end if;
  if p.stock_disponible = 0 then rs := rs || 'Le stock est à zéro'::text; end if;
  if coalesce(array_length(p.pays_livraison, 1), 0) = 0 then rs := rs || 'Indiquez les pays de livraison'::text; end if;
  if exists (select 1 from produits z where z.vendeur_id = p.vendeur_id and z.id <> p.id and z.statut = 'publie' and extensions.similarity(lower(z.titre), lower(p.titre)) > 0.85) then rs := rs || 'Vous vendez déjà ce produit'::text; end if;
  if d = 'accepte' and cardinality(rs) > 0 then d := 'refuse'; end if;
  if d = 'accepte' and exists (select 1 from signalements g where g.cible_profil = p.vendeur_id and g.statut not in ('traite','classe','rejete')) then d := 'a_voir'; rs := rs || 'Un signalement est ouvert sur ce vendeur'::text; end if;
  if d = 'accepte' and p.devise = 'EUR' and p.prix > 3000 then d := 'a_voir'; rs := rs || 'Prix élevé : à regarder'::text; end if;
  if d = 'accepte' and (select count(*) from comite_decisions c join produits z on z.id = c.objet where c.genre = 'produit' and c.decision = 'accepte' and z.vendeur_id = p.vendeur_id and c.le > now() - interval '24 hours') >= 100 then continue; end if;
  if d = 'accepte' then update produits set statut = 'publie' where id = p.id; ok := ok + 1;
  elsif d = 'refuse' then update produits set statut = 'retire' where id = p.id; perform notifier(p.vendeur_id, 'produit', 'À corriger : ' || left(p.titre, 60), array_to_string(rs, ' · '), '#vendre/produits'); non := non + 1;
  else voir := voir + 1; perform notifier_fondateurs('validation', 'Le comité vous demande votre avis', p.titre || ' · ' || array_to_string(rs, ' · '), '#prive/comite'); end if;
  perform comite_noter_decision('produit', p.id, p.titre, d, greatest(0, 100 - 20 * cardinality(rs)), rs); end loop;
 for a in select x.* from annonces x where x.statut = 'en_verification' and not exists (select 1 from comite_decisions c where c.genre = 'publicite' and c.objet = x.id and c.decision = 'a_voir') order by x.cree_le limit 50 loop
  rs := '{}'; mot := comite_interdit(a.titre || ' ' || coalesce(a.texte, '')); select * into v from profils where id = a.vendeur_id;
  if mot is not null then rs := rs || ('Contenu non autorisé : ' || mot); end if; if length(btrim(a.titre)) < 5 then rs := rs || 'Titre trop court'::text; end if;
  if coalesce(a.texte, '') ~* '(garanti|gagnez|devenez riche|100 ?%)' then rs := rs || 'Promesse qu’on ne peut pas prouver'::text; end if;
  if a.produit_id is not null and not exists (select 1 from produits z where z.id = a.produit_id and z.statut = 'publie') then rs := rs || 'Le produit n’est pas en ligne'::text; end if;
  d := case when v.statut <> 'actif' or (a.image is not null and a.produit_id is null) then 'a_voir' when cardinality(rs) = 0 then 'accepte' else 'refuse' end;
  if d = 'a_voir' then rs := rs || 'Image ou vendeur à regarder'::text; voir := voir + 1; perform notifier_fondateurs('validation', 'Le comité vous demande votre avis', a.titre, '#prive/comite');
  elsif d = 'accepte' then update annonces set statut = 'publie' where id = a.id; ok := ok + 1;
  else update annonces set statut = 'retire' where id = a.id; perform notifier(a.vendeur_id, 'publicite', 'Publicité à corriger', array_to_string(rs, ' · '), '#vendre'); non := non + 1; end if;
  perform comite_noter_decision('publicite', a.id, a.titre, d, greatest(0, 100 - 25 * cardinality(rs)), rs); end loop;
 for q in select x.* from partenariats x where x.statut = 'nouvelle' and not exists (select 1 from comite_decisions c where c.genre = 'collaboration' and c.objet = x.id) limit 50 loop
  k := comite_collaboration(q); d := k->>'decision'; update partenariats set statut = case d when 'accepte' then 'acceptee' when 'refuse' then 'refusee' else 'en_discussion' end where id = q.id;
  perform comite_noter_decision('collaboration', q.id, q.organisation, d, (k->>'note')::int, array(select jsonb_array_elements_text(k->'raisons'))); if d = 'accepte' then ok := ok + 1; elsif d = 'refuse' then non := non + 1; else voir := voir + 1; end if; end loop;
 -- Créateurs : les offres des autres vendeurs suivent le contrôle ; les nôtres promettent une commission, donc seulement si le fondateur l'a permis
 for o in select x.* from createurs_offres x where (x.statut = 'a_controler' and x.genre = 'produit') or (x.statut = 'brouillon' and crea and x.auteur_id in (select id from profils where role = 'fondateur')) limit 100 loop
  k := createurs_controler(o.id); rs := array(select jsonb_array_elements_text(k->'problemes'));
  if (k->>'ok')::boolean then update createurs_offres set statut = 'ouverte', controle = k, maj_le = now() where id = o.id; ok := ok + 1; d := 'accepte';
  elsif o.statut = 'a_controler' then update createurs_offres set statut = 'a_corriger', controle = k, maj_le = now() where id = o.id; non := non + 1; d := 'refuse'; perform notifier(o.auteur_id, 'opportunite', 'Proposition à corriger', array_to_string(rs, ' · '), '#createurs/miennes');
  else continue; end if; perform comite_noter_decision('createur', o.id, o.titre, d, (k->>'note')::int, rs); end loop;
 perform agent_passage('comite', ok || ' accepté(s) · ' || non || ' refusé(s) · ' || voir || ' pour vous · ' || (select count(*) from comite_decisions where le > now() - interval '24 hours') || ' décision(s) en 24 h'); end $f$;

create or replace function public.comite_tableau() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
 return jsonb_build_object('auto', (select valeur = 'oui' from prive_config where cle = 'comite_auto'), 'createurs', (select valeur = 'oui' from prive_config where cle = 'comite_createurs'), 'agent', (select resultat from prive_agents where nom = 'Agent Comité'),
  'createurs_prets', (select jsonb_build_object('n', count(*), 'min', min((controle->>'gain')::numeric), 'max', max((controle->>'gain')::numeric)) from createurs_offres where statut = 'brouillon' and (controle->>'ok')::boolean),
  'decisions', (select coalesce(jsonb_agg(to_jsonb(d) order by (d.decision = 'a_voir' and d.annulee_le is null) desc, d.le desc), '[]') from (select * from comite_decisions order by (decision = 'a_voir' and annulee_le is null) desc, le desc limit 60) d)); end $f$;
create or replace function public.comite_regler(p_cle text, p_oui boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if; if p_cle not in ('auto','createurs') then raise exception 'Réglage inconnu'; end if;
 update prive_config set valeur = case when p_oui then 'oui' else 'non' end where cle = 'comite_' || p_cle; perform tracer('Fondateur', 'réglage du comité', p_cle, case when p_oui then 'oui' else 'non' end); if p_oui then perform agent_comite(); end if; end $f$;
create or replace function public.comite_changer(p_id uuid, p_accepter boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
declare d comite_decisions; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
 select * into d from comite_decisions where id = p_id; if not found then raise exception 'Décision introuvable'; end if;
 if d.genre = 'produit' then update produits set statut = case when p_accepter then 'publie' else 'retire' end::statut_produit where id = d.objet;
 elsif d.genre = 'publicite' then update annonces set statut = case when p_accepter then 'publie' else 'retire' end::statut_produit where id = d.objet;
 elsif d.genre = 'collaboration' then update partenariats set statut = case when p_accepter then 'acceptee' else 'refusee' end where id = d.objet;
 else perform createurs_offre_action(d.objet, case when p_accepter then 'ouvrir' else 'pause' end); end if;
 update comite_decisions set decision = case when p_accepter then 'accepte' else 'refuse' end, annulee_le = now(), le = now() where id = p_id; perform tracer('Fondateur', 'décision du comité changée', d.titre, case when p_accepter then 'accepté' else 'refusé' end); end $f$;

insert into prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('comite', 'Agent Comité', 'Analyser et décider : produits, publicités, collaborations', 'Toutes les 10 minutes, il note chaque produit, publicité, collaboration et offre de créateur reçus sur le site, accepte ce qui remplit les règles, refuse le reste en disant pourquoi, et ne vous envoie que les cas douteux.', array['Signer un contrat','Accepter les conditions d’une autre plateforme','Dépenser de l’argent','Valider une pièce d’identité'], 1, 'base', 'toutes les 10 minutes', 75, 'Direction') on conflict (code) do nothing;
select cron.schedule('agent-comite', '9-59/10 * * * *', 'select public.agent_comite()');
drop policy if exists "proposer un partenariat" on partenariats; revoke insert on partenariats from anon, authenticated;
revoke all on function comite_interdit(text), comite_noter_decision(text, uuid, text, text, int, text[]), comite_collaboration(partenariats), proposer_collaboration(jsonb), agent_comite(), comite_tableau(), comite_regler(text, boolean), comite_changer(uuid, boolean) from public, anon, authenticated;
grant execute on function proposer_collaboration(jsonb) to anon, authenticated; grant execute on function comite_tableau(), comite_regler(text, boolean), comite_changer(uuid, boolean) to authenticated;
