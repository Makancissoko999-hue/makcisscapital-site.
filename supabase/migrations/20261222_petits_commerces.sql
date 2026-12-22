-- Petits commerces : les outils travaillent ensemble (reçu, carnet, suivi avec le client, rappels, bilan)
alter table public.carnet add column if not exists echeance date, add column if not exists verse numeric not null default 0, add column if not exists jeton uuid, add column if not exists vu_le timestamptz, add column if not exists reponse text, add column if not exists reponse_le timestamptz;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'carnet_verse_ok') then alter table public.carnet add constraint carnet_verse_ok check (verse >= 0 and verse <= montant); end if; end $$;
create unique index if not exists carnet_jeton on public.carnet (jeton) where jeton is not null;
-- Un membre ne peut pas écrire lui-même les champs du suivi : ils viennent seulement des fonctions ci-dessous
create or replace function public.carnet_propre() returns trigger language plpgsql set search_path to 'public' as $f$ begin if current_user in ('authenticated','anon') then new.verse := 0; new.jeton := null; new.vu_le := null; new.reponse := null; new.reponse_le := null; end if; return new; end $f$;
create or replace trigger carnet_propre before insert on public.carnet for each row execute function public.carnet_propre();
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('comptable','Comptable des commerces','Surveiller l’argent dû aux commerçants','Prévient chaque commerçant quand un client est en retard et donne un bilan chaque lundi aux formules payantes.',array['Écrire au client à la place du commerçant','Toucher à l’argent'],1,'base','une fois par jour',45,'Finances') on conflict do nothing;

create or replace function public.commerce_payant(p uuid) returns boolean language sql stable security definer set search_path to 'public' as $f$ select exists (select 1 from abonnements a where a.vendeur_id = p and a.formule <> 'gratuit') or exists (select 1 from profils where id = p and role = 'fondateur') $f$;
create or replace function public.carnet_verser(p_id uuid, p_montant numeric) returns numeric language plpgsql security definer set search_path to 'public' as $f$
declare c carnet; v numeric := round(p_montant, 2); begin
  select * into c from carnet where id = p_id and profil_id = auth.uid() and genre = 'credit' and regle_le is null for update; if not found then raise exception 'Dette introuvable'; end if;
  if v is null or v <= 0 or v > c.montant - c.verse then raise exception 'Écrivez un montant entre 1 et ce qui reste'; end if;
  if v = c.montant - c.verse then update carnet set regle_le = now() where id = c.id; return 0; end if;
  update carnet set verse = verse + v where id = c.id; insert into carnet (profil_id, genre, montant, devise, libelle) values (c.profil_id, 'vente', v, c.devise, left('Versement de ' || coalesce(c.libelle, 'client'), 120)); return c.montant - c.verse - v; end $f$;
create or replace function public.carnet_partager(p_id uuid) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare c carnet; begin
  select * into c from carnet where id = p_id and profil_id = auth.uid() and genre = 'credit' for update; if not found then raise exception 'Dette introuvable'; end if;
  if c.jeton is not null then return c.jeton; end if;
  if not commerce_payant(c.profil_id) and (select count(*) from carnet where profil_id = c.profil_id and jeton is not null and regle_le is null) >= 5 then raise exception 'La formule gratuite permet 5 suivis en même temps. Passez en Pro pour en avoir plus.'; end if;
  update carnet set jeton = gen_random_uuid() where id = c.id returning * into c; return c.jeton; end $f$;
create or replace function public.dette_publique(p_jeton uuid, p_action text default 'lire') returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c carnet; n text; begin
  select * into c from carnet where jeton = p_jeton for update; if not found then raise exception 'Lien inconnu'; end if;
  if p_action = 'vu' and c.vu_le is null then update carnet set vu_le = now() where id = c.id;
  elsif p_action in ('juste','paye','erreur') and c.regle_le is null and (c.reponse is distinct from p_action) and (c.reponse_le is null or c.reponse_le < now() - interval '1 minute') then
    update carnet set reponse = p_action, reponse_le = now(), vu_le = coalesce(vu_le, now()) where id = c.id returning * into c;
    perform notifier(c.profil_id, 'carnet', coalesce(c.libelle, 'Votre client') || case p_action when 'juste' then ' confirme la dette' when 'paye' then ' dit avoir payé' else ' signale une erreur' end, case p_action when 'paye' then 'Vérifiez votre argent, puis touchez « Payé » dans le carnet.' when 'erreur' then 'Parlez avec cette personne pour corriger.' else 'La somme est reconnue par votre client.' end, '#outils/carnet'); end if;
  select coalesce(nullif(p.entreprise, ''), p.nom) into n from profils p where p.id = c.profil_id;
  return jsonb_build_object('commerce', n, 'client', c.libelle, 'montant', c.montant, 'verse', c.verse, 'reste', case when c.regle_le is null then c.montant - c.verse else 0 end, 'devise', c.devise, 'cree_le', c.cree_le, 'echeance', c.echeance, 'regle_le', c.regle_le, 'reponse', c.reponse); end $f$;

create or replace function public.agent_comptable() returns int language plpgsql security definer set search_path to 'public' as $f$
declare u record; b record; n int := 0; nb int := 0; begin
  for u in select c.profil_id, count(*) q, (array_agg(c.libelle order by coalesce(c.echeance, c.cree_le::date + 30)))[1] premier from carnet c join profils p on p.id = c.profil_id and p.statut = 'actif' where c.genre = 'credit' and c.regle_le is null and coalesce(c.echeance, c.cree_le::date + 30) < current_date group by 1 loop
    if not exists (select 1 from notifications x where x.profil_id = u.profil_id and x.type = 'carnet_retard' and x.cree_le > now() - interval '71 hours') then
      perform notifier(u.profil_id, 'carnet_retard', u.q || case when u.q > 1 then ' clients en retard de paiement' else ' client en retard de paiement' end, coalesce(u.premier, 'Un client') || case when u.q > 1 then ' et d’autres' else '' end || '. Touchez pour envoyer un rappel.', '#outils/carnet'); n := n + 1; end if; end loop;
  if extract(isodow from now() at time zone 'Europe/Madrid') = 1 then
    for b in select distinct on (c.profil_id) c.profil_id, c.devise, sum(case c.genre when 'vente' then c.montant when 'credit' then case when c.regle_le is not null then c.montant - c.verse else 0 end else 0 end) v, sum(case when c.genre = 'depense' then c.montant else 0 end) d from carnet c join profils p on p.id = c.profil_id and p.statut = 'actif' where (case when c.genre = 'credit' then c.regle_le else c.cree_le end) > now() - interval '7 days' group by c.profil_id, c.devise order by c.profil_id, count(*) desc loop
      if commerce_payant(b.profil_id) and not exists (select 1 from notifications x where x.profil_id = b.profil_id and x.type = 'carnet_bilan' and x.cree_le > now() - interval '6 days') then
        perform notifier(b.profil_id, 'carnet_bilan', 'Votre semaine : ' || trim(to_char(b.v - b.d, 'FM999999999990.99'), '.') || ' ' || b.devise, 'Entrées ' || trim(to_char(b.v, 'FM999999999990.99'), '.') || ', dépenses ' || trim(to_char(b.d, 'FM999999999990.99'), '.') || ' ' || b.devise || '.', '#outils/carnet'); nb := nb + 1; end if; end loop; end if;
  perform agent_passage('comptable', (select count(distinct profil_id) from carnet) || ' commerce(s) avec un carnet · ' || n || ' rappel(s)' || case when nb > 0 then ' · ' || nb || ' bilan(s)' else '' end); return n + nb; end $f$;
update public.formules set avantages = avantages || array['Carnet, reçus et 5 suivis de dettes avec vos clients'] where code = 'gratuit' and not ('Carnet, reçus et 5 suivis de dettes avec vos clients' = any(avantages));
update public.formules set avantages = avantages || array['Suivis de dettes sans limite', 'Bilan de la semaine chaque lundi'] where code = 'pro' and not ('Suivis de dettes sans limite' = any(avantages));
revoke all on function public.carnet_propre(), public.commerce_payant(uuid), public.carnet_verser(uuid,numeric), public.carnet_partager(uuid), public.dette_publique(uuid,text), public.agent_comptable() from public, anon, authenticated;
grant execute on function public.carnet_verser(uuid,numeric), public.carnet_partager(uuid) to authenticated; grant execute on function public.dette_publique(uuid,text) to anon, authenticated;
select cron.schedule('agent-comptable', '12 8 * * *', 'select public.agent_comptable()'); select public.agent_comptable();
