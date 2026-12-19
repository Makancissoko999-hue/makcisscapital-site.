-- Agent « Chercheur de solutions » : trouve les vrais problèmes du marché dans les données des radars
-- (acheteurs réels qui ne trouvent pas de vendeur) et propose une solution qui reste dans la stratégie MAKCISS :
-- marché sans stock, courtage/commission, aucun argent détenu. Il ne change jamais de stratégie.
create or replace function public.agent_solutions()
returns integer language plpgsql security definer set search_path to 'public' as $$
declare r record; t text := ''; nb int := 0; probleme text; solution text;
begin
  for r in
    with dem as (
      select secteur, pays, count(*) nb_achats, count(distinct acheteur) nb_acheteurs,
             count(distinct date_trunc('month', publie)) nb_mois, min(date_limite) prochaine_limite
      from public.prive_radar
      where secteur is not null and pays is not null
        and publie > current_date - 120
        and coalesce(date_limite, publie + 30) >= current_date
      group by 1, 2),
    fou as (
      select secteur, count(distinct nom) nb_four, count(distinct nom) filter (where email is not null) nb_email,
             array_agg(distinct pays) pays_four
      from public.prive_fournisseurs where secteur is not null group by 1),
    ven as (select categorie secteur, count(*) nb_prod from public.produits where statut = 'publie' group by 1)
    select d.*, coalesce(f.nb_four, 0) nb_four, coalesce(f.nb_email, 0) nb_email,
           coalesce(d.pays = any(f.pays_four), false) four_local, coalesce(v.nb_prod, 0) nb_prod,
           d.nb_achats * (case when coalesce(v.nb_prod, 0) = 0 then 3 else 1 end) + d.nb_mois * 2 score
    from dem d left join fou f using (secteur) left join ven v using (secteur)
    where d.nb_achats >= 2
    order by score desc, d.nb_acheteurs desc
    limit 10
  loop
    nb := nb + 1;
    probleme := r.nb_acheteurs || ' acheteur(s) en ' || r.pays || ' cherchent du « ' || r.secteur || ' » (' || r.nb_achats || ' achat(s) ouvert(s)'
      || case when r.nb_mois >= 2 then ', besoin qui revient depuis ' || r.nb_mois || ' mois' else '' end
      || case when r.prochaine_limite is not null then ', prochaine date limite ' || to_char(r.prochaine_limite, 'DD/MM') else '' end
      || ')' || case when r.nb_prod = 0 then ' et MAKCISS n’a encore aucun vendeur dans ce secteur.' else ', ' || r.nb_prod || ' produit(s) MAKCISS seulement.' end;
    if r.nb_four = 0 then
      solution := 'Aucun fournisseur connu : le Radar Fournisseurs cible ce secteur, et on recrute des vendeurs locaux (affiche, lien d’invitation).';
    elsif r.nb_email > 0 then
      solution := 'Le Négociateur invite les ' || least(r.nb_email, 5) || ' meilleur(s) fournisseur(s) joignable(s) par email'
        || case when r.four_local then ' (dont certains du même pays)' else '' end
        || ' et met l’acheteur en relation contre commission.';
    else
      solution := r.nb_four || ' fournisseur(s) connu(s) mais sans email : chercher leur site, puis invitation par le Négociateur.';
    end if;
    if r.nb_mois >= 2 then
      solution := solution || ' Besoin récurrent : proposer au vendeur un accord durable (commission sur chaque marché).';
    end if;
    t := t || nb || '. ' || probleme || E'\n   → Solution : ' || solution || E'\n\n';
  end loop;
  if nb = 0 then t := E'Aucun besoin non couvert détecté aujourd’hui.\n'; end if;
  insert into public.prive_academie (theme, titre, contenu, source, auteur)
  values ('Problèmes réels et solutions',
          'Marché du ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM/YYYY') || ' : ' || nb || ' problème(s) réel(s) avec solution',
          E'Trouvé uniquement dans les achats publics réels relevés par les radars.\nStratégie inchangée : marché sans stock, courtage et commission, MAKCISS ne détient jamais l’argent.\n\n' || t,
          'Radars (achats publics réels)', 'Chercheur de solutions');
  perform public.agent_passage('solutions', nb || ' problème(s) réel(s) trouvé(s), solutions dans l’Académie');
  return nb;
end $$;
revoke all on function public.agent_solutions() from public, anon, authenticated;

insert into public.prive_agents (nom, statut, resultat) values ('solutions', 'ok', 'Pas encore passé')
on conflict (nom) do nothing;

select cron.schedule('agent-solutions', '13 7,15 * * *', $$select public.agent_solutions()$$);
