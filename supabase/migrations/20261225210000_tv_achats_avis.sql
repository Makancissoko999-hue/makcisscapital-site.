-- Acheter depuis une vidéo, et lire les vrais avis sur chaque produit.
alter table public.videos add column if not exists partenaire_produit_id uuid references public.produits_partenaires(id) on delete set null;
create index if not exists videos_partenaire on public.videos (partenaire_produit_id) where partenaire_produit_id is not null;

create or replace function public.proteger_video() returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare pr public.profils;
begin
  if tg_op = 'UPDATE' and current_setting('makciss.compteur', true) = '1' then return new; end if;
  if not public.contexte_serveur() and not public.est_fondateur() then
    if tg_op = 'INSERT' then
      new.statut := 'en_verification'; new.nb_jaime := 0; new.nb_vues := 0; new.cree_le := now();
      if (select count(*) from public.videos where auteur_id = new.auteur_id and cree_le > now() - interval '1 day') >= 10 then
        raise exception 'Limite atteinte : 10 vidéos par jour';
      end if;
    else
      if new.statut = 'publie' and old.statut <> 'publie' then raise exception 'La publication est validée par le fondateur'; end if;
      if (new.titre, new.legende, new.chemin, new.produit_id) is distinct from (old.titre, old.legende, old.chemin, old.produit_id) then new.statut := 'en_verification'; end if;
      new.cree_le := old.cree_le; new.auteur_id := old.auteur_id; new.nb_jaime := old.nb_jaime; new.nb_vues := old.nb_vues;
    end if;
    if (storage.foldername(new.chemin))[1] is distinct from new.auteur_id::text then raise exception 'Fichier vidéo invalide'; end if;
    -- Un lien qui rapporte une commission à la plateforme : le fondateur seul le pose
    if new.partenaire_produit_id is not null and (tg_op = 'INSERT' or new.partenaire_produit_id is distinct from old.partenaire_produit_id) then raise exception 'Ce produit partenaire est réservé au fondateur'; end if;
  end if;
  -- Son propre produit, ou un produit reçu : l'acheteur peut donner son avis en vidéo
  if new.produit_id is not null and not exists (select 1 from public.produits where id = new.produit_id and vendeur_id = new.auteur_id)
     and not exists (select 1 from public.commandes where produit_id = new.produit_id and client_id = new.auteur_id and statut = 'livree') then
    raise exception 'Vous pouvez présenter vos produits, ou un produit que vous avez reçu';
  end if;
  select * into pr from public.profils where id = new.auteur_id;
  new.auteur_affiche := coalesce(nullif(pr.entreprise, ''), pr.nom, '');
  return new;
end $function$;

-- Les avis d'un produit viennent seulement de commandes livrées. On montre le prénom, rien d'autre.
create or replace function public.produit_avis(p_id uuid) returns json language sql stable security definer set search_path to 'public'
as $$ select json_build_object('note', (select round(avg(a.note)::numeric, 1) from public.avis a join public.commandes c on c.id = a.commande_id where c.produit_id = p_id),
    'nb', (select count(*) from public.avis a join public.commandes c on c.id = a.commande_id where c.produit_id = p_id),
    'avis', (select coalesce(json_agg(y order by y.cree_le desc), '[]') from (select a.note, a.commentaire, a.cree_le, split_part(coalesce(pr.nom, 'Client'), ' ', 1) client
      from public.avis a join public.commandes c on c.id = a.commande_id left join public.profils pr on pr.id = a.client_id where c.produit_id = p_id order by a.cree_le desc limit 20) y))
  where exists (select 1 from public.produits p where p.id = p_id and (p.statut = 'publie' or p.vendeur_id = auth.uid() or public.est_fondateur())) $$;
revoke all on function public.produit_avis(uuid) from public, anon; grant execute on function public.produit_avis(uuid) to authenticated;
