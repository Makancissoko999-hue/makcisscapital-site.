-- 1. Un envoi noté à la main n'est pas une preuve : on garde la date où le fondateur confirme que l'email est parti.
--    Sans envoi automatique ni confirmation, l'affaire est « envoi non prouvé », et elle ne compte plus dans l'apprentissage.
-- 2. Pas de relance quand l'entreprise est trop loin pour un produit frais ou livré souvent.
alter table public.affaires add column if not exists envoi_declare_le timestamptz;

create or replace function public.envoi_non_prouve(a public.affaires) returns boolean
language sql immutable set search_path to 'public' as $f$
  select a.etape = 'invitation_envoyee' and a.envoye_auto_le is null and a.envoi_declare_le is null $f$;
revoke all on function public.envoi_non_prouve(public.affaires) from public, anon, authenticated;
grant execute on function public.envoi_non_prouve(public.affaires) to service_role;

do $m$
declare c record; d text;
begin
  for c in select * from (values
    ('valider_message_affaire', $a$set etape = 'invitation_envoyee', maj_le = now() where id = a.id$a$, $b$set etape = 'invitation_envoyee', envoi_declare_le = now(), maj_le = now() where id = a.id$b$),
    ('affaires_fondateur', $a$a.envoye_auto_le, a.gagne_montant$a$, $b$a.envoye_auto_le, a.envoi_declare_le, public.envoi_non_prouve(a) envoi_non_prouve, a.gagne_montant$b$),
    ('preparer_relances', $a$and f.email_envoye is not null and pays_email_auto$a$, $b$and f.email_envoye is not null and not trop_loin(f.radar_id, coalesce(r.titre, f.titre), f.fournisseur_nom) and pays_email_auto$b$),
    ('relances_pretes', $a$where a.etape = 'relance_prete' and$a$, $b$where a.etape = 'relance_prete' and not public.trop_loin(a.radar_id, coalesce((select r.titre from public.prive_radar r where r.id = a.radar_id), a.titre), a.fournisseur_nom) and$b$),
    ('agent_apprendre', $a$and rd.pays is not null and a.cree_le > now() - interval '90 days'$a$, $b$and rd.pays is not null and not public.envoi_non_prouve(a) and a.cree_le > now() - interval '90 days'$b$),
    ('agent_memoire_revenus', $a$and rd.pays is not null and a.cree_le > now() - interval '180 days'$a$, $b$and rd.pays is not null and not public.envoi_non_prouve(a) and a.cree_le > now() - interval '180 days'$b$)
  ) v(nom, avant, apres) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = c.nom;
    if position(c.apres in d) > 0 then continue; end if;
    if (length(d) - length(replace(d, c.avant, ''))) <> length(c.avant) then raise exception 'Texte introuvable ou en double dans %', c.nom; end if;
    execute replace(d, c.avant, c.apres);
  end loop;
end $m$;
