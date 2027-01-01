-- Deux règles demandées par le fondateur le 31/12/2026 : pas deux fois le même métier le même jour sur un réseau ; 6 publications par jour au plus sur Facebook, dont 3 au moins gardées pour le Studio.
create or replace function public.metier_du_jour(p_reseau text, p_metier text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from diffusions d left join studio_carrousels c on c.id = d.carrousel left join studio_films f on f.id = d.film where d.reseau = p_reseau and d.statut <> 'refusee' and d.genre in ('carrousel','film') and d.cree_le >= date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid' and coalesce(c.metier, split_part(f.id, '-', 4)) = p_metier) $f$;
create or replace function public.diffusions_prudence() returns trigger language plpgsql security definer set search_path to 'public' as $f$ declare n int; hors int; begin
  if new.statut <> 'en_envoi' then return new; end if;
  if reseau_ferme(new.reseau) then return null; end if;
  if new.reseau = 'facebook' then
    -- Un ordre donné par le fondateur dans « Mon IA » passe toujours
    if new.genre = 'partenaire' and exists (select 1 from pilote_ordres o where o.reseau = 'facebook' and o.produit = new.partenaire_produit_id and o.pris_le = now()) then return new; end if;
    select count(*), count(*) filter (where genre not in ('carrousel','film')) into n, hors from diffusions where reseau = 'facebook' and statut <> 'refusee' and cree_le >= date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid';
    if n >= 6 or (new.genre not in ('carrousel','film') and hors >= 3) then return null; end if;
  end if; return new; end $f$;
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.diffuseur_films(int)'::regprocedure); d := replace(s, 'where s.statut = ''pret'' and s.cree_le > now() - interval ''10 days''', 'where s.statut = ''pret'' and s.cree_le > now() - interval ''10 days'' and not metier_du_jour(r, split_part(s.id, ''-'', 4))'); if d = s then raise exception 'diffuseur_films'; end if; execute d;
  s := pg_get_functiondef('public.diffuseur_studio(int)'::regprocedure); d := replace(s, 'where s.statut = ''pret'' and s.cree_le > now() - interval ''10 days''', 'where s.statut = ''pret'' and s.cree_le > now() - interval ''10 days'' and not metier_du_jour(r, s.metier)'); if d = s then raise exception 'diffuseur_studio'; end if; execute d;
  -- Une publication retenue par une règle n'est pas une faute du texte
  s := pg_get_functiondef('public.diffuseur_prendre'::regproc); d := replace(s, 'texte_avec_appel(a.texte, r, lp)) returning id into i;', 'texte_avec_appel(a.texte, r, lp)) returning id into i; continue when i is null;'); if d = s then raise exception 'diffuseur_prendre'; end if; execute d;
end $m$;
revoke all on function public.metier_du_jour(text, text), public.diffusions_prudence() from public, anon, authenticated;
