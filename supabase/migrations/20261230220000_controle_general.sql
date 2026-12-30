-- Centre de contrôle : l'état de tout le système en une lecture. Lecture seule, réservée au fondateur.
create or replace function public.controle_general() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare j timestamptz := now() - interval '24 hours'; k timestamptz := now() - interval '48 hours';
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('le', now(),
    'ecole', (select jsonb_build_object('examens', count(*) filter (where rendu_le > j), 'examens_hier', count(*) filter (where rendu_le <= j), 'note', round(avg(100.0*bonnes/nullif(total,0)) filter (where rendu_le > j),1), 'note_hier', round(avg(100.0*bonnes/nullif(total,0)) filter (where rendu_le <= j),1), 'dernier', max(rendu_le)) from ecole_examens where bonnes is not null and rendu_le > k)
      || jsonb_build_object('lecons', (select count(*) from ecole_lecons where not coalesce(a_remplacer,false)), 'lecons_jour', (select count(*) from ecole_lecons where cree_le > j), 'eleves', (select count(*) from ecole_eleves), 'faibles', (select coalesce(jsonb_agg(jsonb_build_object('nom', nom, 'note', note)), '[]') from (select b.nom, round(avg(e.note)) note from ecole_eleves e join ecole_branches b on b.id = e.branche group by 1 having avg(e.note) is not null order by 2 limit 3) z)),
    'taches', (select jsonb_build_object('total', count(*), 'pannes', coalesce(jsonb_agg(jobname order by jobname) filter (where st = 'failed'), '[]'), 'passages', sum(n), 'echecs', sum(f), 'dernier', max(d)) from (select c.jobname, (array_agg(x.status order by x.start_time desc))[1] st, count(x.*) n, count(*) filter (where x.status = 'failed') f, max(x.start_time) d from cron.job c left join cron.job_run_details x on x.jobid = c.jobid and x.start_time > j where c.active group by 1) z),
    'agents', (select jsonb_build_object('total', count(*), 'pannes', coalesce(jsonb_agg(nom) filter (where statut <> 'ok'), '[]'), 'retard', coalesce(jsonb_agg(nom) filter (where dernier_passage < now() - interval '8 days' or dernier_passage is null), '[]')) from prive_agents),
    'alertes', (select jsonb_build_object('ouvertes', count(*) filter (where statut <> 'traitee'), 'urgentes', count(*) filter (where statut <> 'traitee' and gravite = 'urgent')) from prive_alertes),
    'reseaux', (select jsonb_build_object('jour', count(*) filter (where statut = 'publiee' and publie_le > j), 'dernier', max(publie_le)) from diffusions),
    'radars', (select jsonb_build_object('achats', sum(ouverts), 'pays', count(distinct pays) filter (where ouverts > 0), 'dernier', max(dernier_passage)) from radars_vip),
    'marche', jsonb_build_object('produits', (select count(*) from produits where statut = 'publie'), 'partenaires', (select count(*) from produits_partenaires where statut = 'publie' and complet), 'attente', (select count(*) from produits where statut = 'en_verification')),
    'videos_attente', (select count(*) from videos where statut = 'en_verification'), 'commandes', (select jsonb_build_object('nouvelles', count(*) filter (where statut = 'nouvelle'), 'total', count(*)) from commandes),
    'membres', (select jsonb_build_object('total', count(*), 'jour', count(*) filter (where cree_le > j), 'verifier', count(*) filter (where statut = 'a_verifier')) from profils),
    'place', jsonb_build_object('base_mo', round(pg_database_size(current_database())/1e6), 'fichiers_mo', (select round(sum((metadata->>'size')::bigint)/1e6) from storage.objects)));
end $$;
revoke all on function public.controle_general() from public, anon;
grant execute on function public.controle_general() to authenticated;
