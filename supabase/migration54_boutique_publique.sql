-- Migration 54 : boutique publique vendeur + avis issus de commandes livrées.
-- Les champs photo/bio et le bucket avatars existent déjà sur le projet actif.
-- IF NOT EXISTS permet aussi de rétablir ces colonnes sur une installation reconstruite.

alter table public.profils
  add column if not exists photo text,
  add column if not exists bio text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'avatars lisibles'
  ) then
    create policy "avatars lisibles"
      on storage.objects for select to public
      using (bucket_id = 'avatars');
  end if;
end
$$;

create index if not exists avis_vendeur_cree_le_public_idx
  on public.avis (vendeur_id, cree_le desc);

-- Cette fonction est volontairement publique, mais elle ne renvoie que des champs
-- de vitrine. Elle ne donne aucun droit de lecture direct sur la table profils.
create or replace function public.boutique_publique(p_vendeur uuid)
returns table (
  vendeur_id uuid,
  vendeur_affiche text,
  vendeur_pays text,
  vendeur_photo text,
  vendeur_bio text,
  vendeur_note numeric,
  vendeur_nb_avis integer,
  produits_publies bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select
    p.id,
    coalesce(nullif(btrim(p.entreprise), ''), nullif(btrim(p.nom), ''), 'Vendeur MAKCISS')::text,
    nullif(btrim(p.pays), ''),
    case
      when p.photo like p.id::text || '/%'
       and position('..' in p.photo) = 0
       and position(chr(92) in p.photo) = 0
      then p.photo
      else null
    end,
    left(nullif(btrim(p.bio), ''), 600),
    stats.note,
    stats.nb_avis,
    produits.nb_produits
  from public.profils as p
  cross join lateral (
    select
      round(avg(a.note)::numeric, 1) as note,
      count(a.id)::integer as nb_avis
    from public.avis as a
    join public.commandes as c
      on c.id = a.commande_id
     and c.statut = 'livree'::public.statut_commande
    where a.vendeur_id = p.id
  ) as stats
  cross join lateral (
    select count(*)::bigint as nb_produits
    from public.produits as pr
    where pr.vendeur_id = p.id
      and pr.statut = 'publie'::public.statut_produit
  ) as produits
  where p.id = p_vendeur
    and p.role = 'vendeur'::public.role_utilisateur
    and p.statut = 'actif'::public.statut_compte;
$function$;

-- Un avis n'est public que si la commande associée est toujours marquée livrée.
-- Aucun identifiant ou nom de client n'est retourné. Les commentaires susceptibles
-- de contenir une coordonnée ou un lien sont masqués plutôt que publiés.
create or replace function public.avis_boutique_publics(
  p_vendeur uuid,
  p_limite integer default 10
)
returns table (
  note smallint,
  commentaire_public text,
  cree_le timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select
    a.note,
    case
      when coalesce(a.commentaire, '') ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' then null
      when coalesce(a.commentaire, '') ~* '(https?://|www\.)' then null
      when coalesce(a.commentaire, '') ~ '[+]?[0-9][0-9 ./()-]{7,}[0-9]' then null
      else nullif(left(btrim(a.commentaire), 500), '')
    end,
    a.cree_le
  from public.avis as a
  join public.commandes as c
    on c.id = a.commande_id
   and c.statut = 'livree'::public.statut_commande
  join public.profils as p
    on p.id = a.vendeur_id
   and p.role = 'vendeur'::public.role_utilisateur
   and p.statut = 'actif'::public.statut_compte
  where a.vendeur_id = p_vendeur
  order by a.cree_le desc
  limit least(greatest(coalesce(p_limite, 10), 1), 12);
$function$;

-- SECURITY DEFINER contourne la RLS : l'EXECUTE est donc limité explicitement
-- aux deux rôles qui doivent consulter les vitrines publiques.
revoke all on function public.boutique_publique(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.avis_boutique_publics(uuid, integer)
  from public, anon, authenticated, service_role;

grant execute on function public.boutique_publique(uuid) to anon, authenticated;
grant execute on function public.avis_boutique_publics(uuid, integer) to anon, authenticated;

comment on function public.boutique_publique(uuid) is
  'Retourne uniquement les champs publics de la vitrine d’un vendeur actif.';
comment on function public.avis_boutique_publics(uuid, integer) is
  'Retourne au plus 12 avis anonymisés associés à des commandes livrées.';
