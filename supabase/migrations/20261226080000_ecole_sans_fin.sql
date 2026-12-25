-- L'école ne s'arrête plus faute de leçons : une bibliothèque libre (Wikipédia, avec le lien de chaque page), des leçons choisies pour la classe, et chaque élève relit ce qu'il a raté.
alter table public.prive_academie add column if not exists ecole_branche smallint references public.ecole_branches(id);
alter table public.ecole_lecons add column if not exists a_remplacer boolean not null default false;
create table if not exists public.ecole_sources (id bigint generated always as identity primary key, branche smallint not null references public.ecole_branches(id), recherche text not null, rang integer not null default 0, finie boolean not null default false, vu_le timestamptz, unique (branche, recherche));
create table if not exists public.ecole_acquis (eleve integer not null, question_id bigint not null references public.ecole_questions(id) on delete cascade, juste integer not null default 0, faux integer not null default 0, dernier boolean not null, le timestamptz not null default now(), primary key (eleve, question_id));
create index if not exists ecole_acquis_question on public.ecole_acquis (question_id);
create unique index if not exists prive_academie_bibliotheque on public.prive_academie (source) where theme = 'Bibliothèque';
alter table public.ecole_sources enable row level security; alter table public.ecole_acquis enable row level security;
revoke all on public.ecole_sources, public.ecole_acquis from public, anon, authenticated;
insert into public.ecole_sources (branche, recherche) select b.id, trim(x) from public.ecole_branches b join (values
 ('Service client', 'service après-vente relation client|gestion de la relation client|satisfaction du client|droit de rétractation consommateur|garantie légale de conformité|gestion des réclamations client|fidélisation client|écoute active communication|médiation de la consommation|centre d’appels qualité'),
 ('Finances', 'marge brute prix de revient|seuil de rentabilité|besoin en fonds de roulement|flux de trésorerie entreprise|taxe sur la valeur ajoutée facture|compte de résultat comptabilité|coût variable coût fixe|politique de prix|retour sur investissement|facturation délai de paiement'),
 ('Textes et vidéos', 'rédaction publicitaire|AIDA marketing attention intérêt désir|storytelling communication|vidéo marketing internet|optimisation pour les moteurs de recherche rédaction|slogan publicitaire|scénario plan montage vidéo|publicité mensongère loi|sous-titrage vidéo|titre accroche presse'),
 ('Fiches produits', 'commerce en ligne fiche produit|étiquetage des produits consommateur|photographie de produit|code article international EAN|marquage CE|taux de conversion site marchand|merchandising présentation produit|qualité perçue produit|catalogue produits données|prix psychologique'),
 ('Fournisseurs', 'achat fonction entreprise fournisseur|qualité fournisseur évaluation|chaîne logistique approvisionnement|incoterms commerce international|cahier des charges|sous-traitance contrat|douane importation|contrefaçon produit|gestion des stocks|commerce de gros grossiste'),
 ('Vendre sur les marketplaces', 'place de marché en ligne|commerce électronique plateforme|vente à distance obligations|affiliation internet marketing|système de réputation avis en ligne|livraison directe dropshipping|règlement sur les services numériques|logistique commerce en ligne|paiement en ligne sécurité|algorithme de recommandation'),
 ('Problèmes et solutions', 'résolution de problème méthode|analyse de cause racine|cinq pourquoi|diagramme d’Ishikawa|amélioration continue kaizen|roue de Deming|TRIZ|pensée design conception|principe de Pareto|arbre de décision'),
 ('Trouver des acheteurs', 'prospection commerciale|étude de marché|segmentation marketing|besoin du client vente|entonnoir de conversion|persona marketing|commerce interentreprises|bouche à oreille marketing|marketing direct|technique de vente'),
 ('Réseaux sociaux', 'marketing par médias sociaux|marketing d’influence|gestionnaire de communauté animateur|contenu généré par les utilisateurs|taux d’engagement médias sociaux|vidéo virale|marketing de contenu|hashtag mot-dièse|réseau social internet modération|pourriel réseaux sociaux'),
 ('Occasions de revenus', 'entrepreneuriat création d’entreprise|modèle économique entreprise|proposition de valeur|microentrepreneur|plan d’affaires|avantage concurrentiel|économie collaborative|courtage commission intermédiaire|innovation marché nouveau produit|lean startup'),
 ('Mémoire des revenus', 'indicateur clé de performance|tableau de bord gestion|test A/B|analyse des ventes statistiques|corrélation et causalité|chiffre d’affaires calcul|valeur vie client|biais du survivant|prévision des ventes|retour d’expérience'),
 ('Connaissance', 'vérification des faits|esprit critique|fiabilité des sources|apprentissage espacé répétition|biais cognitif|gestion des connaissances|méthode scientifique|pédagogie transmission|effet de test mémoire|taxonomie de Bloom'),
 ('Développement', 'test de régression logiciel|test unitaire|intégration continue|revue de code|débogage|déploiement continu logiciel|gestion de versions|dette technique|accessibilité du web|sauvegarde informatique reprise'),
 ('Marchés', 'marché public|appel d’offres|droit des marchés publics|achat public durable|cahier des clauses administratives particulières|offre économiquement la plus avantageuse|vocabulaire commun pour les marchés publics|groupement momentané d’entreprises|accord-cadre marché public|commande publique'),
 ('Négociation', 'négociation raisonnée|négociation|meilleure solution de rechange|contrat commercial formation|écoute active|persuasion influence|gestion des conflits|médiation|communication non violente|accord de confidentialité'),
 ('Sécurité', 'hameçonnage|ingénierie sociale sécurité|authentification forte|escroquerie en ligne|usurpation d’identité|règlement général sur la protection des données|mot de passe sécurité|fraude à la carte bancaire|chiffrement données|attaque par déni de service'),
 ('Direction', 'gestion des priorités matrice Eisenhower|management équipe|délégation management|gestion de projet|gestion des risques|objectifs et résultats clés|leadership|prise de décision|conduite du changement|responsabilité sociétale des entreprises')
) v(nom, r) on v.nom = b.nom, unnest(string_to_array(v.r, '|')) x on conflict do nothing;

-- Les leçons hors sujet ou répétées : remplacées dès que la classe a trois bonnes leçons. Rien n'est effacé.
update public.ecole_lecons set a_remplacer = true where source in ('TechCrunch', 'Cloudflare (blog)', 'Hacker News (meilleurs)', 'GitHub (nouveautés)') or (source = 'Radars (achats publics réels)' and (branche <> 5 or id > (select min(id) from public.ecole_lecons where branche = 5 and source = 'Radars (achats publics réels)'))) or (branche = 5 and titre like 'CFE :%');
create or replace function public.ecole_servir(p_branche smallint) returns setof bigint language sql stable security definer set search_path to 'public' as $$
  select l.id from ecole_lecons l where l.branche = p_branche and exists (select 1 from ecole_questions q where q.lecon_id = l.id) and (not l.a_remplacer or (select count(*) from ecole_lecons g where g.branche = p_branche and not g.a_remplacer) < 3) $$;

-- La bibliothécaire : quand la réserve baisse, elle choisit la classe la plus pauvre et une recherche pas encore lue
create or replace function public.ecole_a_lire() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare s ecole_sources; begin
  if agents_arretes() or (select count(*) from prive_academie a where a.theme = 'Bibliothèque' and not exists (select 1 from ecole_vues v where v.academie_id = a.id)) >= 20 then return null; end if;
  perform pg_advisory_xact_lock(778132);
  if not exists (select 1 from ecole_sources where not finie) then update ecole_sources set finie = false, rang = 0; end if;
  select x.* into s from ecole_sources x where not x.finie and (x.vu_le is null or x.vu_le < now() - interval '2 minutes')
    order by (select count(*) from ecole_lecons l where l.branche = x.branche and not l.a_remplacer) + 2 * (select count(*) from prive_academie a where a.ecole_branche = x.branche and not exists (select 1 from ecole_vues v where v.academie_id = a.id)), x.rang, random() limit 1;
  if s.id is null then return null; end if;
  update ecole_sources set vu_le = now() where id = s.id;
  return jsonb_build_object('id', s.id, 'recherche', s.recherche, 'rang', s.rang); end $$;
create or replace function public.ecole_ranger(p_source bigint, p_lus integer, p_textes jsonb) returns integer language plpgsql security definer set search_path to 'public' as $$
declare s ecole_sources; n int; begin
  update ecole_sources set rang = rang + p_lus, finie = p_lus = 0 or rang + p_lus >= case when recherche like 'morelike:%' then 8 else 12 end where id = p_source returning * into s; if s.id is null then return 0; end if;
  insert into prive_academie (theme, titre, contenu, source, auteur, ecole_branche) select 'Bibliothèque', left(t->>'titre', 190), left(t->>'texte', 6000), left(t->>'source', 400), 'Bibliothécaire', s.branche from jsonb_array_elements(p_textes) t where length(t->>'texte') >= 700 on conflict do nothing;
  get diagnostics n = row_count; return n; end $$;

create or replace function public.ecole_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare a prive_academie; e ecole_eleves; l ecole_lecons; q bigint[]; x bigint; rates jsonb;
begin
  if agents_arretes() then return jsonb_build_object('genre', 'repos'); end if;
  perform pg_advisory_xact_lock(778131);
  delete from ecole_vues where utile is null and pris_le < now() - interval '3 hours';
  select s.* into e from ecole_eleves s where (s.dernier_le is null or s.dernier_le < now() - case when coalesce(s.note, 0) < 60 then interval '4 hours' when s.note < 80 then interval '8 hours' else interval '20 hours' end) and (s.pris_le is null or s.pris_le < now() - interval '1 hour')
    and exists (select 1 from ecole_servir(s.branche)) order by (s.dernier_le is null) desc, coalesce(s.note, 0), s.dernier_le, s.agent_id limit 1 for update skip locked;
  -- Les leçons du fondateur d'abord, puis la bibliothèque pour la classe la plus pauvre et la plus faible. Les nouvelles techniques et les listes répétées ne servent plus de leçon.
  if e.agent_id is null or random() < 0.4 then
    select s.* into a from prive_academie s where not exists (select 1 from ecole_vues v where v.academie_id = s.id) and length(s.contenu) >= 200 and s.theme not in ('Rapport du marché', 'Faiblesses et erreurs') and s.theme not like 'Veille : %' and coalesce(s.source, '') <> 'Radars (achats publics réels)'
      order by (s.theme = 'Bibliothèque'), (select count(*) from ecole_lecons c where c.branche = s.ecole_branche and not c.a_remplacer), (select avg(z.note) from ecole_eleves z where z.branche = s.ecole_branche), s.cree_le limit 1;
    if a.id is not null then
      insert into ecole_vues (academie_id) values (a.id);
      return jsonb_build_object('genre', 'lecon', 'id', a.id, 'titre', a.titre, 'contenu', left(a.contenu, 5000), 'source', coalesce(a.source, a.auteur), 'branches', (select jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'sujet', sujet) order by id) from ecole_branches where a.ecole_branche is null or id = a.ecole_branche));
    end if;
  end if;
  -- Personne n'est en retard et aucune leçon n'attend : l'élève vu il y a le plus longtemps révise
  if e.agent_id is null then select s.* into e from ecole_eleves s where s.dernier_le < now() - interval '2 hours' and (s.pris_le is null or s.pris_le < now() - interval '1 hour') and exists (select 1 from ecole_servir(s.branche)) order by s.dernier_le limit 1 for update skip locked; end if;
  if e.agent_id is null then return jsonb_build_object('genre', 'fini', 'attendre', true); end if;
  update ecole_eleves set pris_le = now() where agent_id = e.agent_id;
  -- Une fois sur deux, il relit la leçon où il se trompe le plus ; sinon il en découvre une nouvelle
  if random() < 0.5 then select c.* into l from ecole_lecons c where c.id in (select k.lecon_id from ecole_acquis r join ecole_questions k on k.id = r.question_id where r.eleve = e.agent_id and not r.dernier) and c.id in (select ecole_servir(e.branche))
    order by (select count(*) from ecole_acquis r join ecole_questions k on k.id = r.question_id where r.eleve = e.agent_id and not r.dernier and k.lecon_id = c.id) desc, random() limit 1; end if;
  if l.id is null then select c.* into l from ecole_lecons c where c.id in (select ecole_servir(e.branche)) and not exists (select 1 from ecole_memoire m where m.eleve = e.agent_id and m.lecon_id = c.id) order by c.a_remplacer, random() limit 1; end if;
  if l.id is null then select c.* into l from ecole_lecons c join ecole_memoire m on m.lecon_id = c.id and m.eleve = e.agent_id where c.id in (select ecole_servir(e.branche)) order by m.cree_le limit 1; end if;
  select jsonb_agg(k.enonce) into rates from ecole_acquis r join ecole_questions k on k.id = r.question_id where r.eleve = e.agent_id and not r.dernier and k.lecon_id = l.id;
  -- L'examen porte sur ce qu'il a étudié : quatre questions au plus sur la leçon du jour, le reste sur les anciennes
  select array_agg(z.id) into q from (select y.id from (select k.id, k.lecon_id = l.id jour, row_number() over (partition by k.lecon_id = l.id order by random()) r from ecole_questions k where k.lecon_id = l.id or k.lecon_id in (select m.lecon_id from ecole_memoire m where m.eleve = e.agent_id and m.lecon_id in (select ecole_servir(e.branche)))) y
    order by (y.jour and y.r > 4), random() limit 10) z;
  update ecole_examens set rendu_le = now(), bonnes = null where eleve = e.agent_id and rendu_le is null;
  insert into ecole_examens (eleve, questions, total) values (e.agent_id, q, cardinality(q)) returning id into x;
  return jsonb_build_object('genre', 'eleve', 'eleve', e.agent_id, 'examen', x, 'branche', (select nom from ecole_branches where id = e.branche),
    'lecon', jsonb_build_object('id', l.id, 'titre', l.titre, 'contenu', l.contenu), 'rates', coalesce(rates, '[]'),
    -- Son carnet : d'abord les pages utiles à cet examen, puis les plus récentes
    'memoire', (select coalesce(jsonb_agg(m.note order by m.utile desc, m.cree_le desc), '[]') from (select note, cree_le, lecon_id in (select k.lecon_id from ecole_questions k where k.id = any (q)) utile from ecole_memoire where eleve = e.agent_id and lecon_id <> l.id order by 3 desc, cree_le desc limit 20) m),
    'questions', (select jsonb_agg(jsonb_build_object('id', k.id, 'enonce', k.enonce) order by array_position(q, k.id)) from ecole_questions k where k.id = any (q)));
end $$;

create or replace function public.ecole_rendre_lecon(p_id uuid, p_utile boolean, p_branches integer[], p_titre text, p_contenu text, p_questions jsonb) returns integer language plpgsql security definer set search_path to 'public' as $$
declare a prive_academie; b int; l bigint; n int := 0; v int; f int;
begin
  select * into a from prive_academie where id = p_id; if a.id is null or not exists (select 1 from ecole_vues where academie_id = p_id and utile is null) then raise exception 'Leçon non attendue'; end if;
  select count(*) filter (where (k->>'reponse')::boolean), count(*) filter (where not (k->>'reponse')::boolean) into v, f from jsonb_array_elements(coalesce(p_questions, '[]')) k;
  if not coalesce(p_utile, false) or v < 1 or f < 1 or v + f < 3 or v + f > 8 or length(coalesce(p_contenu, '')) not between 80 and 1500 then update ecole_vues set utile = false where academie_id = p_id; return 0; end if;
  foreach b in array case when a.ecole_branche is not null then array[a.ecole_branche::int] else p_branches[1:1] end loop
    if not exists (select 1 from ecole_branches where id = b) or exists (select 1 from ecole_lecons z where z.branche = b and not z.a_remplacer and extensions.similarity(z.titre, p_titre) > 0.75) then continue; end if;
    insert into ecole_lecons (branche, titre, contenu, source, academie_id) values (b, left(p_titre, 160), p_contenu, left(coalesce(nullif(a.source, ''), a.auteur, 'Académie MAKCISS'), 200), p_id) on conflict do nothing returning id into l;
    if l is null then continue; end if; n := n + 1;
    insert into ecole_questions (lecon_id, enonce, reponse, pourquoi) select l, left(k->>'enonce', 300), (k->>'reponse')::boolean, left(k->>'pourquoi', 300) from jsonb_array_elements(p_questions) k where length(k->>'enonce') >= 12;
    -- Une bonne page en appelle d'autres : la bibliothèque grandit seule, sur le même sujet
    if a.theme = 'Bibliothèque' then insert into ecole_sources (branche, recherche) values (b, 'morelike:' || a.titre) on conflict do nothing; end if;
  end loop;
  update ecole_vues set utile = n > 0 where academie_id = p_id; return n;
end $$;

create or replace function public.ecole_rendre_eleve(p_examen bigint, p_lecon bigint, p_note text, p_reponses jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare x ecole_examens; e ecole_eleves; ok int; pc int; apprise boolean := false;
begin
  select * into x from ecole_examens where id = p_examen and rendu_le is null for update; if x.id is null then raise exception 'Examen non attendu'; end if;
  with r as (select k.id, p_reponses->>(k.id::text) is not distinct from case when k.reponse then 'vrai' else 'faux' end bon from ecole_questions k where k.id = any (x.questions)),
    g as (insert into ecole_acquis as t (eleve, question_id, juste, faux, dernier) select x.eleve, r.id, r.bon::int, (not r.bon)::int, r.bon from r on conflict (eleve, question_id) do update set juste = t.juste + excluded.juste, faux = t.faux + excluded.faux, dernier = excluded.dernier, le = now())
    select count(*) filter (where bon) into ok from r;
  pc := round(100.0 * ok / x.total);
  update ecole_examens set bonnes = ok, rendu_le = now() where id = x.id;
  if p_lecon is not null and length(coalesce(trim(p_note), '')) >= 20 then
    apprise := not exists (select 1 from ecole_memoire where eleve = x.eleve and lecon_id = p_lecon);
    insert into ecole_memoire (eleve, lecon_id, note) select x.eleve, c.id, left(trim(p_note), 500) from ecole_lecons c join ecole_eleves s on s.agent_id = x.eleve and s.branche = c.branche where c.id = p_lecon on conflict (eleve, lecon_id) do update set note = excluded.note, cree_le = now(); end if;
  -- « Prêt » demande maintenant cinq leçons apprises : une bonne note sur une seule leçon ne suffit plus
  update ecole_eleves set note = pc, examens = examens + 1, lecons = lecons + apprise::int, serie = case when pc >= 80 and x.total >= 10 then serie + 1 when pc >= 80 then serie else 0 end, dernier_le = now(), pris_le = null,
    pret_le = case when pc >= 80 and x.total >= 10 and serie >= 2 and lecons >= 5 then coalesce(pret_le, now()) when pc < 60 then null else pret_le end where agent_id = x.eleve returning * into e;
  if e.pret_le = now() and not exists (select 1 from ecole_eleves o where o.agent_id <> e.agent_id and o.pret_le > now() - interval '20 hours') then perform notifier_fondateurs('agents', 'Des élèves sont prêts', 'Ils ont réussi trois examens de suite. Ils attendent votre décision.', '#prive/r-ecole-des-agents'); end if;
  return jsonb_build_object('note', pc, 'niveau', ecole_niveau(e));
end $$;

-- Les faiblesses, avec leur cause et ce que l'école fait pour les corriger ; et l'état de la bibliothèque et de la mémoire
create or replace function public.ecole_progres() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object(
    'sources', jsonb_build_object('attente', (select count(*) from prive_academie a where a.theme = 'Bibliothèque' and not exists (select 1 from ecole_vues v where v.academie_id = a.id)), 'lus', (select count(*) from prive_academie a where a.theme = 'Bibliothèque' and exists (select 1 from ecole_vues v where v.academie_id = a.id)), 'recherches', (select count(*) from ecole_sources where not finie),
      'derniers', (select coalesce(jsonb_agg(jsonb_build_object('titre', z.titre, 'source', z.source, 'classe', b.nom)), '[]') from (select * from prive_academie where theme = 'Bibliothèque' order by cree_le desc limit 5) z join ecole_branches b on b.id = z.ecole_branche)),
    'memoire', jsonb_build_object('notes', (select count(*) from ecole_memoire), 'justes', (select count(*) from ecole_acquis where dernier), 'fautes', (select count(*) from ecole_acquis where not dernier), 'corrigees', (select count(*) from ecole_acquis where dernier and faux > 0)),
    'faibles', (select coalesce(jsonb_agg(to_jsonb(t) order by t.note nulls first), '[]') from (select b.id, b.nom, (select round(avg(e.note)) from ecole_eleves e where e.branche = b.id) note, (select count(*) from ecole_lecons l where l.branche = b.id and not l.a_remplacer) bonnes, (select count(*) from ecole_lecons l where l.branche = b.id and l.a_remplacer) mauvaises,
      (select k.enonce from ecole_acquis r join ecole_questions k on k.id = r.question_id join ecole_lecons l on l.id = k.lecon_id where l.branche = b.id and not r.dernier group by k.id, k.enonce order by count(*) desc limit 1) ratee from ecole_branches b) t where coalesce(t.note, 0) < 70 or t.bonnes < 3)); end $$;
revoke all on function public.ecole_servir(smallint), public.ecole_a_lire(), public.ecole_ranger(bigint, integer, jsonb) from public, anon, authenticated;
grant execute on function public.ecole_a_lire(), public.ecole_ranger(bigint, integer, jsonb) to service_role;
revoke all on function public.ecole_progres() from public, anon; grant execute on function public.ecole_progres() to authenticated;
