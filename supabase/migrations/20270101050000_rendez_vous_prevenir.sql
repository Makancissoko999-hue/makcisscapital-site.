-- Rendez-vous : le commerçant est prévenu avant la fin de son essai (sa page se fermait sans un mot),
-- et chaque soir s'il a des clients à rappeler pour demain.
alter table public.agendas add column if not exists rappel smallint not null default 0;
create or replace function public.agenda_rappels() returns integer language plpgsql security definer set search_path = public as $f$
declare a record; n int := 0; c int;
begin
  update agendas set rappel = 0 where rappel > 0 and essai_jusqu_a > now() + interval '6 days';
  for a in select g.* from agendas g join profils p on p.id = g.profil_id where p.role = 'vendeur' and p.statut = 'actif' and g.actif
      and not exists (select 1 from abonnements b where b.vendeur_id = g.profil_id and b.formule in ('agenda', 'entreprise'))
      and ((g.rappel < 1 and g.essai_jusqu_a > now() and g.essai_jusqu_a < now() + interval '5 days') or (g.rappel < 2 and g.essai_jusqu_a <= now() and g.essai_jusqu_a > now() - interval '10 days'))
      for update of g skip locked loop
    if a.essai_jusqu_a > now() then
      perform notifier(a.profil_id, 'argent', 'Votre essai Rendez-vous finit bientôt', 'Après, vos clients ne pourront plus réserver. Vous pouvez garder la page dans « Mon argent ».', '#argent');
      update agendas set rappel = 1 where profil_id = a.profil_id;
    else
      perform notifier(a.profil_id, 'argent', 'Votre page de rendez-vous est fermée', 'Votre essai est fini : vos clients ne peuvent plus réserver. Vous pouvez la rouvrir dans « Mon argent ».', '#argent');
      update agendas set rappel = 2 where profil_id = a.profil_id;
    end if; n := n + 1;
  end loop;
  for a in select g.profil_id, g.fuseau, g.commerce from agendas g where agenda_ouvert(g.profil_id) loop
    select count(*) into c from rdv r where r.profil_id = a.profil_id and r.statut = 'confirme' and r.telephone is not null and r.rappel_le is null
      and (r.debut at time zone a.fuseau)::date = (now() at time zone a.fuseau)::date + 1;
    if c > 0 and not exists (select 1 from notifications where profil_id = a.profil_id and titre = 'Clients à rappeler pour demain' and cree_le > now() - interval '20 hours') then
      perform notifier(a.profil_id, 'rdv', 'Clients à rappeler pour demain', 'Le message WhatsApp est prêt : touchez « Rappeler ».', '#rendezvous'); n := n + 1;
    end if;
  end loop;
  return n;
end $f$;
revoke all on function public.agenda_rappels() from public, anon, authenticated;
select cron.schedule('rendez-vous-rappels', '17 16 * * *', 'select public.agenda_rappels()');

-- La formule Rendez-vous annonce « Tout le Pro » : elle donne maintenant les 15 produits suivis du Pro, pas 3.
create or replace function public.limite_alertes(p uuid) returns integer language sql stable security definer set search_path = public as $f$
  select case when exists (select 1 from profils where id = p and role = 'fondateur') then 50
    else case (select formule from abonnements where vendeur_id = p) when 'entreprise' then 50 when 'pro' then 15 when 'agenda' then 15 else 3 end end $f$;

-- Le badge et les publicités prioritaires n'existent pas encore : on ne les vend pas.
update public.formules set avantages = array_remove(array_remove(avantages, 'Badge « Vendeur Pro »'), 'Publicités prioritaires') where code = 'pro';
