-- Chaque métier a sa partie. Acheteur : achète. Vendeur : vend, et achète son stock chez fournisseurs et usines. Fournisseur : vend en gros, achète aux usines. Usine : produit et vend en gros. Collaborateur : affaires. Livreur : courses.
alter table public.profils drop constraint if exists profils_type_compte_check;
alter table public.profils add constraint profils_type_compte_check check (type_compte in ('particulier','fournisseur','usine','partenaire'));
alter table public.verifications_entreprise drop constraint if exists verifications_entreprise_type_compte_check;
alter table public.verifications_entreprise add constraint verifications_entreprise_type_compte_check check (type_compte in ('fournisseur','usine','partenaire'));
create or replace function public.metier(p uuid) returns text language sql stable security definer set search_path to 'public' as $f$
  select case when role = 'fondateur' then 'proprietaire' when type_compte in ('fournisseur','usine','partenaire') then type_compte when role = 'vendeur' then 'vendeur' when role = 'livreur' then 'livreur' else 'acheteur' end from profils where id = p $f$;
create or replace function public.peut_acheter(p_client uuid, p_vendeur uuid) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select case metier(p_client) when 'acheteur' then true when 'vendeur' then metier(p_vendeur) in ('fournisseur','usine') when 'fournisseur' then metier(p_vendeur) = 'usine' else false end $f$;
create or replace function public.achat_permis() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare v uuid; begin
  if auth.uid() is null then return new; end if;
  select vendeur_id into v from produits where id = new.produit_id;
  if not peut_acheter(auth.uid(), v) then raise exception '%', case metier(auth.uid()) when 'vendeur' then 'Un compte vendeur vend. Il achète seulement son stock, chez les fournisseurs et les usines. Pour acheter pour vous, créez un compte acheteur.'
    when 'fournisseur' then 'Un compte fournisseur achète seulement aux usines. Pour acheter pour vous, créez un compte acheteur.' else 'Ce compte ne sert pas à acheter. Créez un compte acheteur.' end; end if;
  return new; end $f$;
create or replace trigger a_achat_permis before insert on public.commandes for each row execute function public.achat_permis();
create or replace trigger a_achat_permis before insert on public.panier for each row execute function public.achat_permis();
revoke all on function public.metier(uuid), public.peut_acheter(uuid,uuid), public.achat_permis() from public, anon, authenticated;
alter table public.produits add column if not exists vendeur_type text not null default 'vendeur';
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.proteger_produit()'::regprocedure) into s;
  if position('new.vendeur_type' in s) = 0 then n := replace(s, '  new.vendeur_pays := pr.pays;', '  new.vendeur_pays := pr.pays;
  new.vendeur_type := public.metier(new.vendeur_id);'); if n = s then raise exception 'produit'; end if; execute n; end if;
  select pg_get_functiondef('public.nouveau_profil()'::regprocedure) into s;
  if position('''usine''' in s) = 0 then n := replace(s, 'if r = ''fournisseur'' then r := ''vendeur''; t := ''fournisseur'';', 'if r in (''fournisseur'',''usine'') then t := r; r := ''vendeur'';'); if n = s then raise exception 'profil'; end if; execute n; end if;
  select pg_get_functiondef('public.boutique_vendeur(uuid)'::regprocedure) into s;
  if position('metier(' in s) = 0 then n := replace(s, '''id'', p.id, ''nom'',', '''id'', p.id, ''type'', public.metier(p.id), ''nom'','); if n = s then raise exception 'boutique'; end if; execute n; end if;
end $m$;
update public.produits set vendeur_type = public.metier(vendeur_id) where vendeur_type is distinct from public.metier(vendeur_id);
