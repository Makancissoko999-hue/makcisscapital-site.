-- Diagnostic commercial MAKCISS CAPITAL — LECTURE SEULE
-- À exécuter dans Supabase > SQL Editor avec un rôle autorisé à lire le catalogue.
-- Ce script n'insère, ne modifie et ne supprime aucune donnée.
-- Il vérifie la présence des objets, des permissions, des triggers et du bucket de preuves.

-- 1) Objets de paiement attendus par le front-end.
select
  x.objet,
  to_regclass(x.objet) is not null as present
from (values
  ('public.commandes'),
  ('public.paiements'),
  ('public.factures'),
  ('public.paiement_vendeur')
) as x(objet)
order by x.objet;

-- 2) Colonnes réellement installées : utile pour comparer au code du site.
select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('commandes', 'paiements', 'factures', 'paiement_vendeur', 'profils')
order by table_name, ordinal_position;

-- 3) Procédures de paiement utilisées par le front-end et fonctions de commission.
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'declarer_paiement_commande',
    'repondre_paiement',
    'declarer_paiement',
    'confirmer_paiement',
    'facturer_commission',
    'preparer_commande',
    'avancer_commande',
    'decompter_stock'
  )
order by p.proname, arguments;

-- 4) RLS activée et forcée sur les tables qui portent argent, identité et commandes.
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('commandes', 'paiements', 'factures', 'paiement_vendeur', 'profils')
order by c.relname;

-- 5) Politiques appliquées aux commandes, paiements, profils et preuves stockées.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename in ('commandes', 'paiements', 'factures', 'paiement_vendeur', 'profils'))
   or (schemaname = 'storage' and tablename = 'objects'
       and (policyname ilike '%preuve%' or policyname ilike '%paiement%'))
order by schemaname, tablename, policyname;

-- 6) Le bucket de preuves doit rester privé.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'preuves';

-- 7) Triggers actifs sur les commandes : stock, statut, commissions, notifications.
select
  t.tgname as trigger_name,
  pg_get_triggerdef(t.oid, true) as definition,
  not t.tgisinternal as is_application_trigger
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'commandes'
  and not t.tgisinternal
order by t.tgname;

-- 8) Colonnes de commande susceptibles de porter des données sensibles ou des frais.
select
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'commandes' and column_name = 'adresse_livraison'
  ) as adresse_livraison_present,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'commandes' and column_name = 'telephone_livraison'
  ) as telephone_livraison_present,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'commandes' and column_name in ('frais_livraison', 'livraison_montant')
  ) as colonne_frais_livraison_present,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'commandes' and column_name in ('commission_pct', 'commission_taux')
  ) as colonne_taux_commission_snapshot_present;


-- 9) Circuit Affaires / Négociateur : objets et colonnes d'accord.
select x.objet, to_regclass(x.objet) is not null as present
from (values
  ('public.affaires'),
  ('public.affaire_messages'),
  ('public.conversations'),
  ('public.participants')
) as x(objet)
order by x.objet;

select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('affaires', 'affaire_messages')
order by table_name, ordinal_position;

-- 10) Fonctions de validation et d'accord, droits d'exécution.
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'valider_message_affaire',
    'refuser_affaire',
    'repondre_affaire',
    'decision_vendeur',
    'accord_affaire',
    'contre_proposer_commission',
    'decider_commission',
    'regler_commission_auto',
    'regler_commission_affaire',
    'mes_affaires',
    'affaires_fondateur'
  )
order by p.proname, pg_get_function_identity_arguments(p.oid);

-- 11) Politiques et triggers sur les dossiers et conversations.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('affaires', 'affaire_messages', 'conversations', 'participants')
order by tablename, policyname;

select
  c.relname as table_name,
  t.tgname as trigger_name,
  pg_get_triggerdef(t.oid, true) as definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('affaires', 'affaire_messages', 'conversations')
  and not t.tgisinternal
order by c.relname, t.tgname;


-- 12) Contrats SQL du moteur IA Worker et du dépôt des agents.
-- Les fonctions absentes du catalogue n'apparaîtront simplement pas dans le résultat.
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  p.proconfig as function_settings,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'ia_reserver',
    'ia_rendre',
    'agent_deposer',
    'contexte_serveur',
    'est_fondateur'
  )
order by p.proname, pg_get_function_identity_arguments(p.oid);

-- 13) Table et règles de périmètre des clés agent / configuration privée.
select
  x.objet,
  to_regclass(x.objet) is not null as present
from (values
  ('public.prive_cles_agents'),
  ('public.prive_config'),
  ('public.ia_usages')
) as x(objet)
order by x.objet;

select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('prive_cles_agents', 'prive_config', 'ia_usages')
order by table_name, ordinal_position;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('prive_cles_agents', 'prive_config', 'ia_usages')
order by tablename, policyname;

-- 14) Configuration réelle des buckets touchés par le site.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('produits', 'publicites', 'messages', 'preuves', 'identites', 'videos')
order by id;

-- Les politiques de storage.objects doivent être lues dans leur ensemble :
-- plusieurs policies s'appliquent au même bucket et les droits sont combinés par PostgreSQL.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
order by policyname;

-- 15) Vérifier si des rôles API ont des privilèges d'écriture sur des tables sensibles.
select
  c.relname as table_name,
  has_table_privilege('anon', c.oid, 'INSERT') as anon_can_insert,
  has_table_privilege('anon', c.oid, 'UPDATE') as anon_can_update,
  has_table_privilege('anon', c.oid, 'DELETE') as anon_can_delete,
  has_table_privilege('authenticated', c.oid, 'INSERT') as authenticated_can_insert,
  has_table_privilege('authenticated', c.oid, 'UPDATE') as authenticated_can_update,
  has_table_privilege('authenticated', c.oid, 'DELETE') as authenticated_can_delete
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind in ('r', 'p')
  and c.relname in (
    'profils', 'commandes', 'paiements', 'factures',
    'paiement_vendeur', 'prive_cles_agents', 'prive_config',
    'ia_usages', 'affaires', 'affaire_messages'
  )
order by c.relname;
