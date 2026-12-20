-- Migration 52 : réservation atomique et confirmation fiable des invitations fournisseurs.
-- L'envoi automatique reste désactivé par défaut. Cette migration ne l'active jamais.
-- Les appels externes utilisent une clé d'idempotence stable dérivée de l'affaire et de son jeton.

alter table public.affaires
  add column if not exists invitation_reservation_id uuid,
  add column if not exists invitation_reservee_le timestamptz,
  add column if not exists invitation_tentatives integer not null default 0,
  add column if not exists invitation_dernier_erreur text,
  add column if not exists invitation_email_id text,
  add column if not exists invitation_revue_requise boolean not null default false,
  add column if not exists invitation_premiere_tentative_le timestamptz;

create unique index if not exists affaires_invitation_reservation_unique
  on public.affaires (invitation_reservation_id)
  where invitation_reservation_id is not null;

create index if not exists affaires_invitation_a_reserver
  on public.affaires (invitation_reservee_le, cree_le)
  where etape = 'brouillon_fournisseur' and invitation_revue_requise = false;

-- Remplace l'ancienne fonction qui retournait les brouillons sans les réserver.
drop function if exists public.marquer_invitation_envoyee(uuid, text);

create or replace function public.invitations_pretes()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  quota integer;
  deja integer;
  places integer;
begin
  if not public.contexte_serveur() then
    raise exception 'Réservé au serveur';
  end if;

  if coalesce((select valeur from public.prive_config where cle = 'envoi_auto'), 'non') <> 'oui'
     or coalesce((select valeur from public.prive_config where cle = 'email_pret'), 'non') <> 'oui' then
    return '[]'::jsonb;
  end if;

  -- Un seul calcul de quota et une seule réservation de lot à la fois.
  perform pg_advisory_xact_lock(hashtext('makciss.invitations.quota'));

  quota := coalesce((select valeur::integer from public.prive_config where cle = 'envoi_quota'), 10);
  if quota < 1 or quota > 50 then
    raise exception 'Quota d’envoi invalide';
  end if;

  select
    count(*) filter (where envoye_auto_le > now() - interval '24 hours')
    + count(*) filter (
        where invitation_reservation_id is not null
          and invitation_reservee_le > now() - interval '10 minutes'
      )
  into deja
  from public.affaires;

  places := greatest(quota - deja, 0);
  if places = 0 then
    return '[]'::jsonb;
  end if;

  -- Un résultat externe peut être incertain. Après 20 h sans confirmation,
  -- on bloque la reprise automatique et on exige une revue humaine.
  update public.affaires
  set invitation_revue_requise = true,
      invitation_dernier_erreur = coalesce(invitation_dernier_erreur, 'Résultat d’envoi incertain : revue humaine requise'),
      invitation_reservation_id = null,
      invitation_reservee_le = null,
      maj_le = now()
  where etape = 'brouillon_fournisseur'
    and invitation_revue_requise = false
    and invitation_reservation_id is not null
    and invitation_reservee_le < now() - interval '10 minutes'
    and invitation_premiere_tentative_le < now() - interval '20 hours';

  perform public.analyser_invitations();

  return (
    with ranked as (
      select
        a.id,
        row_number() over (
          partition by lower(trim(a.fournisseur_nom))
          order by coalesce((a.analyse_ia->>'benefice')::integer, 0) desc, a.cree_le asc
        ) as rang
      from public.affaires a
      where a.etape = 'brouillon_fournisseur'
        and a.analyse_ia->>'decision' = 'envoyer'
        and a.invitation_revue_requise = false
        and (a.invitation_reservation_id is null
             or a.invitation_reservee_le < now() - interval '10 minutes')
        and exists (
          select 1 from public.affaire_messages m
          where m.affaire_id = a.id and m.statut = 'brouillon'
        )
        and not exists (
          select 1 from public.affaires x
          where x.id <> a.id
            and lower(trim(x.fournisseur_nom)) = lower(trim(a.fournisseur_nom))
            and (
              x.envoye_auto_le > now() - interval '30 days'
              or (x.invitation_reservation_id is not null
                  and x.invitation_reservee_le > now() - interval '10 minutes')
            )
        )
    ),
    candidates as (
      select a.id
      from public.affaires a
      join ranked r on r.id = a.id and r.rang = 1
      order by coalesce((a.analyse_ia->>'benefice')::integer, 0) desc, a.cree_le asc
      for update of a skip locked
      limit places
    ),
    claimed as (
      update public.affaires a
      set invitation_reservation_id = gen_random_uuid(),
          invitation_reservee_le = now(),
          invitation_premiere_tentative_le = coalesce(a.invitation_premiere_tentative_le, now()),
          invitation_tentatives = a.invitation_tentatives + 1,
          invitation_dernier_erreur = null
      from candidates c
      where a.id = c.id
      returning a.id, a.jeton, a.invitation_reservation_id, a.analyse_ia->>'email' as email
    )
    select coalesce(
      jsonb_agg(jsonb_build_object(
        'id', c.id,
        'jeton', c.jeton,
        'reservation_id', c.invitation_reservation_id,
        'email', c.email,
        'message_id', m.id,
        'texte', m.texte
      )),
      '[]'::jsonb
    )
    from claimed c
    join lateral (
      select am.id, am.texte
      from public.affaire_messages am
      where am.affaire_id = c.id and am.statut = 'brouillon'
      order by am.cree_le desc
      limit 1
    ) m on true
  );
end
$$;

create or replace function public.marquer_invitation_envoyee(
  p_affaire uuid,
  p_message uuid,
  p_reservation uuid,
  p_email text,
  p_email_id text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  if not public.contexte_serveur() then
    raise exception 'Réservé au serveur';
  end if;
  if p_email_id is null or length(trim(p_email_id)) = 0 then
    raise exception 'Identifiant du fournisseur email manquant';
  end if;

  update public.affaire_messages
  set statut = 'envoye', envoye_le = now()
  where id = p_message and affaire_id = p_affaire and statut = 'brouillon';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'Confirmation refusée : message absent, déjà traité ou incohérent';
  end if;

  update public.affaires
  set etape = 'invitation_envoyee',
      email_envoye = lower(trim(p_email)),
      envoye_auto_le = now(),
      invitation_email_id = p_email_id,
      invitation_reservation_id = null,
      invitation_reservee_le = null,
      invitation_dernier_erreur = null,
      maj_le = now()
  where id = p_affaire
    and etape = 'brouillon_fournisseur'
    and invitation_reservation_id = p_reservation
    and invitation_revue_requise = false;
  get diagnostics n = row_count;
  if n <> 1 then
    -- L'exception annule aussi la mise à jour du message : la réservation reste
    -- récupérable et le même Idempotency-Key sera réutilisé côté Resend.
    raise exception 'Confirmation refusée : réservation expirée ou différente';
  end if;
end
$$;

create or replace function public.liberer_reservation_invitation(
  p_affaire uuid,
  p_reservation uuid,
  p_erreur text,
  p_revue_humaine boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  if not public.contexte_serveur() then
    raise exception 'Réservé au serveur';
  end if;

  update public.affaires
  set invitation_reservation_id = null,
      invitation_reservee_le = null,
      invitation_dernier_erreur = left(coalesce(p_erreur, 'Échec inconnu'), 500),
      invitation_revue_requise = p_revue_humaine or invitation_tentatives >= 5,
      maj_le = now()
  where id = p_affaire
    and etape = 'brouillon_fournisseur'
    and invitation_reservation_id = p_reservation;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'Libération refusée : réservation absente ou déjà remplacée';
  end if;
end
$$;

revoke all on function public.invitations_pretes() from public, anon, authenticated;
revoke all on function public.marquer_invitation_envoyee(uuid, uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.liberer_reservation_invitation(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.invitations_pretes() to service_role;
grant execute on function public.marquer_invitation_envoyee(uuid, uuid, uuid, text, text) to service_role;
grant execute on function public.liberer_reservation_invitation(uuid, uuid, text, boolean) to service_role;
