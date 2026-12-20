-- Diagnostic invitations fournisseurs — lecture seule.
-- À exécuter après migration 52 dans Supabase SQL Editor.
-- Ne réserve, n'envoie, ne modifie et ne supprime aucune invitation.

-- 1) Colonnes et index de réservation attendus.
select
  x.column_name,
  exists (
    select 1 from information_schema.columns c
    where c.table_schema = 'public'
      and c.table_name = 'affaires'
      and c.column_name = x.column_name
  ) as present
from (values
  ('invitation_reservation_id'),
  ('invitation_reservee_le'),
  ('invitation_tentatives'),
  ('invitation_dernier_erreur'),
  ('invitation_email_id'),
  ('invitation_revue_requise'),
  ('invitation_premiere_tentative_le')
) as x(column_name)
order by x.column_name;

select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'affaires'
  and indexname like 'affaires_invitation_%'
order by indexname;

-- 2) Contrats SQL, sécurité et droits d'exécution.
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  p.proconfig as function_settings,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'invitations_pretes',
    'marquer_invitation_envoyee',
    'liberer_reservation_invitation'
  )
order by p.proname, arguments;

-- 3) Détecter les dossiers qui exigent une revue humaine ou une confirmation.
select
  count(*) filter (where invitation_revue_requise) as revue_humaine_requise,
  count(*) filter (where invitation_reservation_id is not null) as reservations_actives_ou_expirees,
  count(*) filter (where invitation_email_id is not null and etape <> 'invitation_envoyee') as email_id_sans_etape_envoyee,
  count(*) filter (where etape = 'invitation_envoyee' and invitation_email_id is null) as invitation_envoyee_sans_id_fournisseur
from public.affaires
where etape = 'brouillon_fournisseur'
   or etape = 'invitation_envoyee';

-- 4) Vérifier que le réglage automatique reste désactivé par défaut / en configuration.
select
  coalesce((select valeur from public.prive_config where cle = 'envoi_auto'), 'non') as envoi_auto,
  coalesce((select valeur from public.prive_config where cle = 'email_pret'), 'non') as email_pret,
  coalesce((select valeur from public.prive_config where cle = 'envoi_quota'), '10') as quota;
