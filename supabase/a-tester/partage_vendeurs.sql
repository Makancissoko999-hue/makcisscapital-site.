-- NON APPLIQUÉ EN PRODUCTION. À appliquer après page_paiement.sql.
-- Partage au moment du paiement : Stripe envoie sa part au vendeur et la commission à MAKCISS. Aucun agent ne fait de virement.
create table if not exists public.comptes_stripe (vendeur_id uuid primary key, compte text not null unique check (compte ~ '^acct_[A-Za-z0-9]{6,60}$'), mode text not null check (mode in ('essai','reel')), encaisse boolean not null default false, verse boolean not null default false, maj_le timestamptz not null default now());
create table if not exists public.partages (ref text primary key, vendeur_id uuid not null, compte text not null, base numeric not null, taux numeric not null, commission numeric not null check (commission >= 0), frais numeric not null default 0 check (frais >= 0), cree_le timestamptz not null default now(), check (commission + frais < base));
alter table public.comptes_stripe enable row level security; alter table public.partages enable row level security; revoke all on public.comptes_stripe, public.partages from anon, authenticated;
alter table public.preuves_paiement add column if not exists frais numeric check (frais >= 0);
-- Coût d'une carte pour MAKCISS : 1,5 % + 0,25 € (paiement) et 0,25 % + 0,10 € (versement au vendeur). Estimation, remplacée par le vrai coût chaque nuit.
create or replace function public.cout_carte(p_montant numeric, p_vendeur boolean) returns numeric language sql immutable set search_path to 'public' as $f$ select round(p_montant * 0.015 + 0.25, 2) + case when p_vendeur then round(p_montant * 0.0025 + 0.10, 2) else 0 end $f$;
create or replace function public.part_carte(p_ref text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare c commandes; k comptes_stripe; t numeric; b numeric; co numeric; fr numeric; g partages; begin
  if left(p_ref, 2) <> 'c:' then return null; end if; select * into c from commandes where 'c:' || id = p_ref;
  if c.id is null or exists (select 1 from profils where id = c.vendeur_id and role = 'fondateur') then return null; end if;
  select * into k from comptes_stripe where vendeur_id = c.vendeur_id and mode = (select valeur from prive_config where cle = 'paiement_mode');
  if k.compte is null or not k.encaisse or not exists (select 1 from profils where id = c.vendeur_id and statut = 'actif') then return jsonb_build_object('refus', 'Ce vendeur ne reçoit pas encore les cartes'); end if;
  -- Le partage est figé à la première page ouverte : le taux ne change plus pour cette commande
  select * into g from partages where ref = p_ref and compte = k.compte; if g.ref is not null then return jsonb_build_object('compte', g.compte, 'base', g.base, 'taux', g.taux, 'commission', g.commission, 'frais', g.frais); end if;
  select f.commission_pct into t from formules f where f.code = coalesce((select formule from abonnements where vendeur_id = c.vendeur_id), 'gratuit'); t := coalesce(t, 5);
  b := c.quantite * c.prix_unitaire; co := round(b * t / 100, 2); fr := case when (select valeur from prive_config where cle = 'carte_frais_vendeur') = 'oui' then cout_carte(b, true) else 0 end;
  if co + fr < cout_carte(b, true) then return jsonb_build_object('refus', 'Montant trop petit pour la carte'); end if; -- MAKCISS ne vend jamais à perte
  if co + fr >= b then return jsonb_build_object('refus', 'Montant trop petit pour la carte'); end if;
  return jsonb_build_object('compte', k.compte, 'base', b, 'taux', t, 'commission', co, 'frais', fr); end $f$;
do $m$ declare s text; n text; begin
  s := pg_get_functiondef('public.refus_carte(text)'::regprocedure); if position('part_carte' in s) = 0 then
    n := replace(s, 'if not exists (select 1 from profils where id = v and role = ''fondateur'') then return ''Ce vendeur ne reçoit pas encore les cartes''; end if;', ''); if n = s then raise exception 'ancre refus 1'; end if;
    s := n; n := replace(s, 'return null; end', 'return part_carte(p_ref)->>''refus''; end'); if n = s then raise exception 'ancre refus 2'; end if; execute n; end if;
  s := pg_get_functiondef('public.preparer_paiement(uuid,uuid,uuid,text)'::regprocedure); if position('part_carte' in s) = 0 then
    n := replace(s, 'return jsonb_build_object(''ref'', rf,', 'pa := part_carte(rf); if pa is not null then insert into partages (ref, vendeur_id, compte, base, taux, commission, frais) select rf, vendeur_id, pa->>''compte'', (pa->>''base'')::numeric, (pa->>''taux'')::numeric, (pa->>''commission'')::numeric, (pa->>''frais'')::numeric from commandes where ''c:'' || id = rf on conflict (ref) do nothing; end if;
  return jsonb_build_object(''partage'', pa, ''ref'', rf,'); n := replace(n, 'declare rf text;', 'declare pa jsonb; rf text;'); if position('declare pa jsonb' in n) = 0 or position('''partage''' in n) = 0 then raise exception 'ancre preparer'; end if; execute n; end if;
  -- La part de MAKCISS : ce qui a vraiment été retenu, moins le coût de la carte
  s := pg_get_functiondef('public.part_makciss(uuid)'::regprocedure); if position('partages' in s) = 0 then
    n := replace(s, 'else c.quantite * c.prix_unitaire *', 'when exists (select 1 from partages g join preuves_paiement q using (ref) where g.ref = ''c:'' || c.id) then (select g.commission + g.frais from partages g where g.ref = ''c:'' || c.id) else c.quantite * c.prix_unitaire *'); if n = s then raise exception 'ancre part'; end if; execute n; end if;
  s := pg_get_functiondef('public.ventes_reelles()'::regprocedure); if position('frais_carte' in s) = 0 then
    n := replace(s, 'part_makciss(c.id) pa', '(part_makciss(c.id) * (1 - p.rembourse / p.montant) - frais_carte(p.ref)) pa'); n := replace(n, 'where produit_id = r.produit_id limit 1), 0)), r.devise, ''t:''', 'where produit_id = r.produit_id limit 1), 0)) - p.rembourse - frais_carte(p.ref), r.devise, ''t:'''); if (length(n) - length(s)) < 90 then raise exception 'ancre ventes'; end if;
    execute $x$create or replace function public.frais_carte(p_ref text) returns numeric language sql stable security definer set search_path to 'public' as $b$ select coalesce((select case when prestataire <> 'stripe' or devise <> 'EUR' then coalesce(frais, 0) else coalesce(frais, cout_carte(montant, false)) + case when exists (select 1 from partages g where g.ref = q.ref) then cout_carte(montant, true) - cout_carte(montant, false) else 0 end end from preuves_paiement q where ref = p_ref), 0) $b$$x$; execute n; end if;
  -- Livraison : la commission déjà retenue est notée payée, jamais demandée une deuxième fois
  s := pg_get_functiondef('public.facturer_commission()'::regprocedure); if position('partages' in s) = 0 then
    n := replace(s, '    select f.commission_pct into t from', '    if exists (select 1 from partages g join preuves_paiement q using (ref) where g.ref = ''c:'' || new.id) then
      if est_prouvee(''c:'' || new.id) and not est_essai(''c:'' || new.id) then
        insert into factures (vendeur_id, type, libelle, commande_id, base, taux, montant, devise, statut, reference_paiement, payee_le)
          select new.vendeur_id, ''commission'', ''Commission sur la vente '' || new.numero, new.id, g.base - q.rembourse, g.taux, round(g.commission * (1 - q.rembourse / q.montant), 2), new.devise, ''payee'', ''Retenue au paiement par carte'', now() from partages g join preuves_paiement q using (ref) where g.ref = ''c:'' || new.id on conflict (commande_id) do nothing;
        perform notifier(new.vendeur_id, ''argent'', ''Vente livrée : bravo !'', ''La commission est déjà réglée : vous n’avez rien à payer.'', ''#argent''); end if;
      return new; end if;
    select f.commission_pct into t from'); if n = s then raise exception 'ancre facturer'; end if; execute n; end if;
end $m$;
-- Le vendeur relie son compte Stripe (Stripe vérifie son identité et garde ses coordonnées bancaires ; MAKCISS ne les voit pas)
create or replace function public.vendeur_stripe(p_vendeur uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare p profils; m text := (select valeur from prive_config where cle = 'paiement_mode'); begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if m is null or m not in ('essai','reel') then return jsonb_build_object('refus', 'Paiement par carte pas encore ouvert'); end if;
  select * into p from profils where id = p_vendeur; if p.id is null or p.role::text <> 'vendeur' or p.statut::text <> 'actif' then return jsonb_build_object('refus', 'Réservé aux vendeurs vérifiés'); end if;
  return jsonb_build_object('mode', m, 'pays', p.pays, 'compte', (select compte from comptes_stripe where vendeur_id = p.id and mode = m)); end $f$;
create or replace function public.noter_compte_stripe(p_vendeur uuid, p_compte text, p_mode text, p_encaisse boolean, p_verse boolean) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  insert into comptes_stripe (vendeur_id, compte, mode, encaisse, verse) values (p_vendeur, p_compte, p_mode, p_encaisse, p_verse)
    on conflict (vendeur_id) do update set compte = excluded.compte, mode = excluded.mode, encaisse = excluded.encaisse, verse = excluded.verse, maj_le = now() where comptes_stripe.compte = excluded.compte or comptes_stripe.mode <> excluded.mode;
  if not found then raise exception 'Un autre compte est déjà relié'; end if;
  perform tracer('Stripe', 'compte vendeur : ' || case when p_encaisse then 'prêt' else 'à compléter' end, p_vendeur::text, p_mode); end $f$;
create or replace function public.mon_compte_carte() returns text language sql stable security definer set search_path to 'public' as $f$
  select case when m.valeur is null or p.id is null then null when k.compte is null then 'absent' when k.encaisse and k.verse then 'pret' else 'a_completer' end
  from (select 1) u left join prive_config m on m.cle = 'paiement_mode' and m.valeur in ('essai','reel') left join profils p on p.id = auth.uid() and p.role::text = 'vendeur' and p.statut::text = 'actif' left join comptes_stripe k on k.vendeur_id = p.id and k.mode = m.valeur $f$;
-- Chaque nuit, le vrai coût lu chez Stripe remplace l'estimation
create or replace function public.noter_frais(p_liste jsonb) returns int language plpgsql security definer set search_path to 'public' as $f$ declare n int; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  update preuves_paiement q set frais = x.frais from jsonb_to_recordset(p_liste) x(transaction text, frais numeric) where q.prestataire = 'stripe' and q.transaction = x.transaction and x.frais >= 0 and q.frais is distinct from x.frais; get diagnostics n = row_count; return n; end $f$;
do $m$ declare f text; begin foreach f in array array['cout_carte(numeric,boolean)','part_carte(text)','frais_carte(text)','vendeur_stripe(uuid)','noter_compte_stripe(uuid,text,text,boolean,boolean)','mon_compte_carte()','noter_frais(jsonb)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  grant execute on function public.vendeur_stripe(uuid), public.noter_compte_stripe(uuid,text,text,boolean,boolean), public.noter_frais(jsonb) to service_role; grant execute on function public.mon_compte_carte() to authenticated; end $m$;
