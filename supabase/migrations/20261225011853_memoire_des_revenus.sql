-- La mémoire des revenus : les agents retiennent ce qui rapporte, ce qui répond et ce qui échoue.
-- Elle s'appuie sur l'existant : prive_apprentissage (priorités), prive_memoire (lue par le Grand Cerveau),
-- affaires, accords, prospects, clics et ventes partenaires. Uniquement des faits enregistrés, aucun montant inventé.

begin;

-- Remplace un passage exact d'une fonction. S'il a changé depuis, tout s'arrête et rien n'est modifié.
create function pg_temp.corriger(p_fonction regprocedure, p_avant text, p_apres text) returns void
language plpgsql as $$
declare d text := pg_get_functiondef(p_fonction); n int;
begin
  n := (length(d) - length(replace(d, p_avant, ''))) / length(p_avant);
  if n <> 1 then raise exception '% : passage attendu trouvé % fois, migration annulée', p_fonction, n; end if;
  execute replace(d, p_avant, p_apres);
end $$;

-- 1. Les agents n'insistent plus là où rien ne répond.
-- Avant : 22 invitations, 0 réponse et 3 refus gardaient un bonus positif parce que l'Académie citait le secteur.
select pg_temp.corriger('public.agent_apprendre()',
  '+ 0.25 * mentions_academie)),',
  '+ case when envoyees >= 10 and reponses = 0 then -0.4 else 0.25 * mentions_academie end)),');
-- Une invitation expirée avant son envoi n'est pas un essai
select pg_temp.corriger('public.agent_apprendre()',
  'where a.email_envoye is not null or a.etape not like ''brouillon%'')',
  'where a.email_envoye is not null or (a.etape not like ''brouillon%'' and a.etape <> ''expiree''))');

-- 2. Un stock inconnu n'est plus traité comme disponible quand un agent choisit un produit à promouvoir
select pg_temp.corriger('public.panier_suivant()', 'coalesce(v.stock, 1) > 0', 'v.stock >= 5');

-- 3. Les clics du fondateur se reconnaissent, pour ne plus passer pour des clients
select pg_temp.corriger('public.clic_partenaire(uuid)',
  'insert into clics_partenaires (produit_id) values (p_id)',
  'insert into clics_partenaires (produit_id, profil_id) values (p_id, auth.uid())');

-- 4. Vue des contacts : le filtre passe toujours avant les conditions de l'appelant.
-- Pas de security_invoker : profils ne montre que sa propre ligne, les noms des contacts disparaîtraient.
alter view public.contacts_profils set (security_barrier = true);

-- 5. La mémoire
create table public.memoire_revenus (
  porte text not null check (porte in ('mise_en_relation', 'partenaires', 'affiliation', 'canal')),
  cle text not null,
  libelle text not null,
  essais int not null default 0,
  interets int not null default 0,
  reponses int not null default 0,
  refus int not null default 0,
  gains int not null default 0,
  gain_eur numeric(14,2) not null default 0,
  verdict text not null check (verdict in ('developper', 'continuer', 'tester', 'changer')),
  maj_le timestamptz not null default now(),
  primary key (porte, cle)
);
alter table public.memoire_revenus enable row level security;
revoke all on public.memoire_revenus from public, anon, authenticated;
grant select on public.memoire_revenus to authenticated;
create policy "fondateur memoire revenus" on public.memoire_revenus for select to authenticated using ((select public.est_fondateur()));

-- Une seule règle pour toutes les portes. p_seuil : nombre d'essais avant de conclure à un échec.
create function public.verdict_revenu(p_essais bigint, p_signes bigint, p_gains bigint, p_seuil int)
 returns text language sql immutable set search_path to 'public'
as $$ select case when p_gains > 0 then 'developper' when p_signes > 0 then 'continuer' when p_essais >= p_seuil then 'changer' else 'tester' end $$;

-- 6. Les pistes, de la plus proche de l'argent à la plus lointaine
create function public.pistes_revenus()
 returns table(rang int, porte text, titre text, constat text, geste text, qui text, lien text, echeance date, commission_eur numeric)
 language sql stable security definer set search_path to 'public'
as $function$
  select 100, 'mise_en_relation', a.titre, 'Cette entreprise a répondu.', 'Lui répondre aujourd’hui', 'fondateur', '#prive/negociateur', r.date_limite, null::numeric
    from affaires a left join prive_radar r on r.id = a.radar_id where a.etape = 'reponse_recue'
  union all
  select 95, 'mise_en_relation', coalesce(k.entreprise, a.fournisseur_nom, a.titre),
         'A ouvert la proposition d’accord le ' || to_char(k.vu_le at time zone 'Europe/Madrid', 'DD/MM') || ', sans signer.',
         'Appeler et demander ce qui manque pour signer', 'fondateur', '#prive/negociateur', r.date_limite, null
    from accords k join affaires a on a.id = k.affaire_id left join prive_radar r on r.id = a.radar_id
    where k.statut = 'propose' and k.vu_le is not null and a.etape not in ('refusee', 'declinee', 'expiree', 'gagnee', 'reponse_recue')
      and coalesce(r.date_limite, current_date) >= current_date
      and not exists (select 1 from appels ap where ap.affaire_id = a.id)
  union all
  select 90, 'mise_en_relation', b.mot, 'Un client cherche ce produit (' || b.pays || ').', 'Lui proposer un vendeur', 'agent', '#prive/besoins', null, null
    from besoins b where b.statut in ('nouveau', 'en_recherche')
  union all
  select 80, 'partenaires', p.nom, 'Ce prospect a répondu (' || p.pays || ').', 'Conclure le partenariat', 'fondateur', '#prive/prospection', null, null
    from prospects_partenaires p where p.statut = 'repondu'
  union all
  select 60, 'affiliation', p.titre, 'Le client doit chercher ce produit lui-même dans TikTok.', 'Coller son lien direct', 'fondateur', '#prive/vitrine', null, v.commission
    from vitrine_tiktok v join produits_partenaires p on p.id = v.produit_id
    where p.statut = 'publie' and v.lien_le is null and v.commission is not null
  union all
  select 50, 'mise_en_relation', a.titre, 'Invitation prête, dans un secteur qui n’a pas échoué.', 'Vérifier et envoyer', 'agent', '#prive/negociateur', r.date_limite, null
    from affaires a join prive_radar r on r.id = a.radar_id
    where a.etape = 'brouillon_fournisseur' and coalesce(r.date_limite, current_date) >= current_date
      and not exists (select 1 from memoire_revenus m where m.porte = 'mise_en_relation' and m.cle = r.secteur || '|' || r.pays and m.verdict = 'changer')
$function$;

create function public.porte_des_revenus(p_max int default 20)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object(
    'pistes', (select coalesce(jsonb_agg(to_jsonb(x) order by x.rang desc, x.commission_eur desc nulls last, x.echeance nulls last), '[]')
               from (select * from pistes_revenus() order by rang desc, commission_eur desc nulls last, echeance nulls last limit least(greatest(p_max, 1), 100)) x),
    'memoire', (select coalesce(jsonb_agg(to_jsonb(m) order by m.gain_eur desc, m.reponses desc, m.essais desc), '[]') from memoire_revenus m where m.essais > 0));
end $function$;

-- 7. L'agent : mesure, retient, partage
create function public.agent_memoire_revenus()
 returns int language plpgsql security definer set search_path to 'public'
as $function$
declare n int; nb int; premiere text; prets int;
begin
  if agents_arretes() then return 0; end if;
  delete from memoire_revenus where true;

  insert into memoire_revenus (porte, cle, libelle, essais, interets, reponses, refus, gains, verdict)
  select 'mise_en_relation', s || '|' || p, s || ', ' || p, e, i, r, f, g, verdict_revenu(e, i + r, g, 10)
  from (
    select rd.secteur s, rd.pays p, count(*) e,
      count(*) filter (where exists (select 1 from accords k where k.affaire_id = a.id and k.vu_le is not null)) i,
      count(*) filter (where a.etape in ('reponse_recue', 'discussion', 'gagnee')
        or exists (select 1 from affaire_messages m where m.affaire_id = a.id and m.de <> 'makciss')
        or exists (select 1 from accords k where k.affaire_id = a.id and k.statut = 'signe')
        or exists (select 1 from appels ap where ap.affaire_id = a.id and ap.resultat = 'oui')) r,
      count(*) filter (where a.etape in ('refusee', 'declinee')) f,
      count(*) filter (where a.etape = 'gagnee') g
    from affaires a join prive_radar rd on rd.id = a.radar_id
    where rd.secteur is not null and rd.pays is not null and a.cree_le > now() - interval '180 days'
      and (a.email_envoye is not null or a.envoye_auto_le is not null or a.etape not in ('brouillon_fournisseur', 'expiree'))
    group by 1, 2) x;

  insert into memoire_revenus (porte, cle, libelle, essais, reponses, refus, verdict)
  select 'partenaires', c || '|' || p, c || ', ' || p, e, r, f, verdict_revenu(e, r, 0, 10)
  from (select coalesce(secteur, type) c, pays p, count(*) e, count(*) filter (where statut = 'repondu') r, count(*) filter (where statut = 'opposition') f
        from prospects_partenaires where statut in ('envoye', 'repondu', 'opposition') group by 1, 2) x;

  -- Une vente ne compte comme gain qu'une fois encaissée. Les clics du fondateur ne comptent pas.
  insert into memoire_revenus (porte, cle, libelle, essais, reponses, gains, gain_eur, verdict)
  select 'affiliation', id::text, titre, e, v, g, eur, verdict_revenu(e, v, g, 100)
  from (
    select p.id, p.titre,
      (select count(*) from clics_partenaires c left join profils f on f.id = c.profil_id where c.produit_id = p.id and f.role is distinct from 'fondateur') e,
      (select count(*) from ventes_partenaires w where w.produit_id = p.id and w.statut <> 'contestee') v,
      (select count(*) from ventes_partenaires w where w.produit_id = p.id and w.paye_le is not null) g,
      (select coalesce(sum(w.commission), 0) from ventes_partenaires w where w.produit_id = p.id and w.paye_le is not null and w.devise = 'EUR') eur
    from produits_partenaires p) x where e > 0 or v > 0;

  insert into memoire_revenus (porte, cle, libelle, essais, reponses, gains, verdict)
  select 'canal', canal, canal, e, r, g, verdict_revenu(e, r, g, 100)
  from (select v.canal, sum(v.nb) e,
          (select count(*) from reservations z where z.canal = v.canal) r,
          (select count(*) from reservations z where z.canal = v.canal and z.payee_le is not null) g
        from visites_canal v group by v.canal) x;
  select count(*) into n from memoire_revenus;

  -- Trois leçons au plus dans la mémoire commune : le Grand Cerveau ne lit que les plus récentes
  create temp table if not exists _lecons (ref text, cause text, geste text) on commit drop;
  truncate _lecons;
  insert into _lecons
    select 'revenu-changer', 'Sans aucune réponse après au moins 10 essais : ' || string_agg(libelle || ' (' || essais || ')', ' ; ' order by essais desc), 'Ne plus répéter la même approche ici : changer de message, de canal ou de secteur.'
      from (select * from memoire_revenus where verdict = 'changer' order by essais desc limit 5) x having count(*) > 0
    union all
    select 'revenu-continuer', 'Des signes réels d’intérêt : ' || string_agg(libelle || ' (' || (interets + reponses) || ' sur ' || essais || ')', ' ; ' order by gains desc, interets + reponses desc), 'Donner la priorité à ces pistes et les suivre jusqu’à la signature ou la vente.'
      from (select * from memoire_revenus where verdict in ('developper', 'continuer') order by gains desc, interets + reponses desc limit 5) x having count(*) > 0;
  select count(*) into nb from pistes_revenus() where qui = 'fondateur' and rang >= 80;
  select count(*) into prets from pistes_revenus() where rang = 95;
  if prets > 0 then
    insert into _lecons values ('revenu-porte', prets || ' entreprise(s) ont ouvert l’accord sans signer.', 'Un appel du fondateur vaut mieux qu’un nouvel email : préparer les fiches d’appel de ces entreprises d’abord.');
  end if;
  delete from prive_memoire where ref in ('revenu-changer', 'revenu-continuer', 'revenu-porte') and ref not in (select l.ref from _lecons l);
  insert into prive_memoire (sujet, source, cause, geste, ref) select '*', 'lecon', left(l.cause, 250), l.geste, l.ref from _lecons l
    on conflict (ref) do update set le = now(), cause = excluded.cause, geste = excluded.geste where prive_memoire.cause is distinct from excluded.cause;

  if nb > 0 and not exists (select 1 from prive_config where cle = 'porte_revenus_rappel' and valeur = current_date::text) then
    insert into prive_config (cle, valeur) values ('porte_revenus_rappel', current_date::text) on conflict (cle) do update set valeur = excluded.valeur;
    select titre || ' : ' || geste into premiere from pistes_revenus() where qui = 'fondateur' order by rang desc, echeance nulls last limit 1;
    perform notifier_fondateurs('affaire', nb || ' piste(s) proches d’un revenu', premiere, '#prive/porte');
  end if;
  perform agent_passage('memoire_revenus', n || ' piste(s) mesurée(s) · ' || nb || ' attendent le fondateur · ' || (select count(*) from memoire_revenus where verdict = 'changer') || ' à changer');
  return n;
end $function$;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service)
values ('memoire_revenus', 'Mémoire des revenus', 'Retenir ce qui rapporte',
  'Mesure chaque porte de revenus (mise en relation, partenaires, affiliation, canaux) avec les faits enregistrés, dit quoi développer, continuer ou changer, et classe les pistes de la plus proche de l’argent à la plus lointaine.',
  array['Inventer un résultat ou un montant', 'Compter une vente non encaissée', 'Contacter quelqu’un', 'Toucher à l’argent'],
  1, 'base', 'toutes les 3 heures', 75, 'Ventes');

revoke all on function public.pistes_revenus(), public.agent_memoire_revenus(), public.verdict_revenu(bigint, bigint, bigint, int) from public, anon, authenticated;
revoke all on function public.porte_des_revenus(int) from public, anon;
grant execute on function public.porte_des_revenus(int) to authenticated;

select cron.schedule('agent-memoire-revenus', '43 */3 * * *', 'select public.agent_memoire_revenus()');

commit;
