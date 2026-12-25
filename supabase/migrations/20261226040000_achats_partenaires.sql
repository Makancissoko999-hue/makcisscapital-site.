-- Acheter chez un partenaire et garder son reçu chez nous. L'argent va au partenaire. Ces lignes sont privées : seul l'acheteur les lit, jamais le fondateur ni les agents.
-- Un achat noté ici par l'acheteur n'est pas un revenu : seule la vente validée par le partenaire compte.
create table if not exists public.achats_partenaires (id uuid primary key default gen_random_uuid(), profil_id uuid not null references public.profils(id) on delete cascade, produit_id uuid references public.produits_partenaires(id) on delete set null,
  titre text not null, partenaire_nom text not null, image text, prix numeric, devise text, statut text not null default 'ouvert' check (statut in ('ouvert', 'achete')),
  numero text check (length(numero) <= 40), code_esim text check (code_esim ~ '^LPA:1\$[A-Za-z0-9.\-]{4,100}\$[A-Za-z0-9$.\-]{0,120}$'), ouvert_le timestamptz not null default now(), achete_le timestamptz);
create index if not exists achats_partenaires_profil on public.achats_partenaires (profil_id, ouvert_le desc);
alter table public.achats_partenaires enable row level security; revoke all on public.achats_partenaires from anon, authenticated; grant select, delete on public.achats_partenaires to authenticated;
drop policy if exists "Mes achats seulement" on public.achats_partenaires; create policy "Mes achats seulement" on public.achats_partenaires for select to authenticated using (profil_id = (select auth.uid()));
drop policy if exists "J'efface les miens" on public.achats_partenaires; create policy "J'efface les miens" on public.achats_partenaires for delete to authenticated using (profil_id = (select auth.uid()));

create or replace function public.achat_partenaire_commencer(p_id uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare l text; a uuid; begin
  if auth.uid() is null then raise exception 'Connectez-vous d’abord'; end if;
  l := ouvrir_produit_partenaire(p_id);
  delete from achats_partenaires where profil_id = auth.uid() and statut = 'ouvert' and (produit_id = p_id or ouvert_le < now() - interval '7 days');
  if (select count(*) from achats_partenaires where profil_id = auth.uid()) >= 500 then raise exception 'Trop d’achats gardés : effacez les anciens'; end if;
  insert into achats_partenaires (profil_id, produit_id, titre, partenaire_nom, image, prix, devise) select auth.uid(), id, titre, coalesce(partenaire_nom, 'Partenaire'), image, prix, devise from produits_partenaires where id = p_id returning id into a;
  return jsonb_build_object('id', a, 'lien', l); end $f$;
create or replace function public.achat_partenaire_garder(p_id uuid, p_numero text, p_code text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare c text := nullif(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'), ''); n text := nullif(trim(p_numero), ''); begin
  if n is null or length(n) > 40 then raise exception 'Écrivez le numéro de commande reçu par email'; end if;
  if c is not null and c !~ '^LPA:1\$[A-Za-z0-9.\-]{4,100}\$[A-Za-z0-9$.\-]{0,120}$' then raise exception 'Ce code n’est pas un code eSIM. Il commence par LPA:1$'; end if;
  update achats_partenaires set statut = 'achete', numero = n, code_esim = coalesce(c, code_esim), achete_le = coalesce(achete_le, now()) where id = p_id and profil_id = auth.uid(); if not found then raise exception 'Achat introuvable'; end if; end $f$;
revoke all on function public.achat_partenaire_commencer(uuid), public.achat_partenaire_garder(uuid, text, text) from public, anon;
grant execute on function public.achat_partenaire_commencer(uuid), public.achat_partenaire_garder(uuid, text, text) to authenticated;
