-- Migration 18 : invitations — chaque membre a son lien personnel pour faire venir des gens.
-- On sait qui a amené qui (sans argent en jeu pour l'instant : aucune récompense automatique).
alter table public.profils add column if not exists code_invitation text unique;
alter table public.profils add column if not exists invite_par uuid references public.profils(id) on delete set null;
update public.profils set code_invitation = upper(substr(md5(id::text || random()::text), 1, 7)) where code_invitation is null;
alter table public.profils alter column code_invitation set default upper(substr(md5(gen_random_uuid()::text), 1, 7));

create or replace function public.nouveau_profil() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'client'); parrain uuid;
begin
  if r not in ('client', 'vendeur', 'livreur') then r := 'client'; end if;
  select id into parrain from public.profils where code_invitation = upper(nullif(trim(new.raw_user_meta_data->>'invite'), ''));
  insert into public.profils (id, role, statut, nom, telephone, pays, ville, entreprise, invite_par)
  values (new.id, r::public.role_utilisateur, 'a_verifier',
          coalesce(new.raw_user_meta_data->>'nom', ''), new.raw_user_meta_data->>'telephone',
          new.raw_user_meta_data->>'pays', new.raw_user_meta_data->>'ville', new.raw_user_meta_data->>'entreprise', parrain);
  if parrain is not null then
    perform public.notifier(parrain, 'invitation', 'Quelqu’un a rejoint grâce à vous',
      coalesce(nullif(new.raw_user_meta_data->>'nom', ''), 'Un nouveau membre') || ' vient de s’inscrire avec votre lien.', '#profil');
  end if;
  return new;
end $$;

-- Le code et le parrain ne se modifient pas depuis l'application
create or replace function public.proteger_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.contexte_serveur() and not public.est_fondateur() and (new.role <> old.role or new.statut <> old.statut) then
    raise exception 'Seul le fondateur peut changer un rôle ou un statut';
  end if;
  if not public.contexte_serveur() then new.code_invitation := old.code_invitation; new.invite_par := old.invite_par; end if;
  return new;
end $$;

-- Mes invités (prénom, rôle, compte vérifié ou non : rien de privé)
create or replace function public.mes_invites() returns table (nom text, role text, verifie boolean, depuis timestamptz)
language sql stable security definer set search_path = public as $$
  select split_part(coalesce(nullif(p.nom, ''), 'Membre'), ' ', 1), p.role::text, p.statut = 'actif', p.cree_le
  from public.profils p where p.invite_par = auth.uid() order by p.cree_le desc limit 200;
$$;
revoke execute on function public.mes_invites() from public, anon;
grant execute on function public.mes_invites() to authenticated;

-- Fondateur : qui fait grandir le marché
create or replace function public.meilleurs_ambassadeurs() returns table (nom text, role text, invites bigint, verifies bigint)
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(a.entreprise, ''), a.nom), a.role::text, count(p.id), count(p.id) filter (where p.statut = 'actif')
  from public.profils a join public.profils p on p.invite_par = a.id
  where public.est_fondateur() group by a.id order by 3 desc limit 30;
$$;
revoke execute on function public.meilleurs_ambassadeurs() from public, anon;
grant execute on function public.meilleurs_ambassadeurs() to authenticated;
