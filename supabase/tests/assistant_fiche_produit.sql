-- À exécuter uniquement après migration53_assistant_fiche_produit.sql.
-- Contrôle lecture seule : ne crée aucun profil, produit, paiement ni usage IA.
do $test$
declare
  definition text;
  contrainte text;
begin
  select pg_get_functiondef('public.ia_reserver(text,uuid)'::regprocedure)
    into definition;

  select pg_get_constraintdef(oid)
    into contrainte
  from pg_constraint
  where conrelid = 'public.ia_usages'::regclass
    and conname = 'ia_usages_action_check';

  if contrainte is null or position('fiche_produit' in contrainte) = 0 then
    raise exception 'La contrainte ia_usages_action_check ne contient pas fiche_produit';
  end if;

  if position('fiche_produit' in definition) = 0
     or position('vendeur' in definition) = 0
     or position('pg_advisory_xact_lock' in definition) = 0 then
    raise exception 'La fonction ia_reserver ne contient pas les contrôles attendus';
  end if;

  raise notice 'Assistant fiche produit : contrainte, rôle vendeur et verrous de quota présents.';
end
$test$;
