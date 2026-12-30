-- Des missions utiles pour les agents en réserve (demande du fondateur, 30/12/2026). Rien n'est retiré : on ajoute une source de travail.
-- 205 produits à commission, 147 pages d'achats publics, les commerces déjà étudiés. Aucun message envoyé, aucune dépense. Le résultat affiché est toujours mesuré.
create or replace function public.travail_missions() returns table(cle text, dept text, prio numeric, nom text, specialite text, mission text, jour text, semaine text, outils text[], indicateur text, etat text, resultat text, mesure numeric, passage timestamptz) language sql stable security definer set search_path = public as $f$
  with p as (select q.id, coalesce(nullif(q.titre_fr,''), q.titre) titre, coalesce((select count(*) from clics_partenaires c where c.produit_id = q.id and c.quand > now() - interval '30 days'), 0) clics,
      concat_ws(', ', case when length(coalesce(q.description,'')) < 50 then 'une description' end, case when coalesce(q.image,'') = '' then 'une photo' end, case when coalesce(q.titre_es,'') = '' then 'le nom espagnol' end, case when coalesce(q.titre_en,'') = '' then 'le nom anglais' end) manque,
      row_number() over (order by (select count(*) from clics_partenaires c where c.produit_id = q.id) desc, q.id) r from produits_partenaires q where q.statut = 'publie')
  select 'pp:' || id, case when r <= 97 then 'ecommerce' else 'marketing' end, 200 + clics, 'Responsable · ' || left(titre, 80), 'Produit à commission', 'Faire vendre ce produit : une fiche complète, puis des visites, puis des clics vers la boutique qui nous paie.', 'Trouver ce qui manque', 'Un clic de plus', array['Catalogue','Clics mesurés'], 'Clics en 30 jours', 'actif',
    clics || case when clics > 1 then ' clics' else ' clic' end || ' en 30 jours · ' || case when manque = '' then 'fiche complète' else 'il manque ' || manque end, clics, now() from p
  union all select 'ma:' || v.secteur || ':' || v.pays, 'marketing', v.ouverts, 'Éclaireur · ' || v.secteur || ' · ' || n.fr, 'Page trouvée sur Google', 'Amener des vendeurs sur cette page d’achats publics, puis au radar VIP.', 'Page à jour', 'Un abonné au radar', array['Journaux officiels','Pages du site'], 'Abonnés au radar', 'actif',
    v.ouverts || ' achats ouverts' || coalesce(' · prochaine date limite le ' || to_char(v.prochaine, 'DD/MM'), '') || ' · ' || a.n || ' abonné(s)', a.n, v.dernier_passage from radars_vip v join pays_noms n on n.code = v.pays cross join lateral (select count(*) n from radar_vip_abonnes x where x.secteur = v.secteur and x.pays = v.pays and x.confirme_le is not null and x.arrete_le is null) a where v.ouverts >= 5
  union all select 'co:' || t.osm, 'finance', coalesce(t.score, 0), 'Préparateur · ' || left(t.nom, 70), 'Commerce à équiper', 'Préparer ce qui aiderait ce commerce et le prix juste, pour répondre vite le jour où il nous contacte.', 'Proposition prête', 'Un commerce client', array['Fiche publique','Nos créations'], 'Commerce client', 'actif',
    concat_ws(' · ', nullif(t.ville,''), 'À proposer : ' || t.solution || coalesce(', ' || t.prix || ' €', ''), nullif(t.manque[1],'')), 0, t.prepare_le from tournee_lieux t where t.prepare_le is not null and t.solution is not null and coalesce(t.statut,'') = 'nouveau'
$f$;
revoke all on function public.travail_missions() from public, anon, authenticated;
do $m$ declare d text := pg_get_functiondef('public.travail_reel()'::regprocedure); begin
  if position('travail_missions()' in d) = 0 then
    if position('union all select * from travail_occasions()' in d) = 0 then raise exception 'travail_reel a changé : à relire'; end if;
    execute replace(d, 'union all select * from travail_occasions()', 'union all select * from travail_missions() union all select * from travail_occasions()');
  end if; end $m$;
