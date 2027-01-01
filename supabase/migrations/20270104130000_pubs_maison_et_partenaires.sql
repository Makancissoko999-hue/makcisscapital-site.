-- Décision du fondateur, 1er janvier 2027 : nos propres publicités (sites, affiches, vidéos, produits numériques) continuent, avec notre logo.
-- Les produits des partenaires (LR, Simbi et les autres) : une seule publication par jour et par réseau.
insert into public.prive_config (cle, valeur) values ('pub_partenaires_jour', '1'), ('pub_maison_jour', '5') on conflict (cle) do nothing;

-- Combien de publicités peuvent encore partir aujourd'hui sur ce réseau (jour de Madrid)
create or replace function public.pub_reste(p_reseau text, p_partenaire boolean) returns integer language sql stable security definer set search_path to 'public' as $f$
  with j as (select date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid' d0)
  select coalesce((select valeur::int from prive_config where cle = case when p_partenaire then 'pub_partenaires_jour' else 'pub_maison_jour' end), 1)
    - (select count(*) from diffusions d, j where d.reseau = p_reseau and d.statut <> 'refusee' and d.cree_le >= j.d0 and (d.partenaire_produit_id is not null or d.genre in ('partenaire', 'produit', 'revendeur_lr')) = p_partenaire)::int
    - case when p_partenaire then 0 else (select count(*) from creations_atelier c, j where c.statut in ('publiee', 'en_envoi') and coalesce(c.publie_le, c.decide_le) >= j.d0 and p_reseau = any (c.reseaux) and (c.statut = 'en_envoi' or c.resultats -> p_reseau ? 'post'))::int end $f$;
revoke all on function public.pub_reste(text, boolean) from public, anon, authenticated;

do $m$
declare d text; a text; b text; begin
  -- 1. Le gardien des envois : il compte, et il refuse une affiche sans logo. Facebook reste fermé jusqu'au signal du fondateur (plus d'essai toutes les 12 heures)
  d := pg_get_functiondef('public.diffusions_prudence()'::regprocedure);
  if position('pub_reste' in d) = 0 then
    a := $a$  if new.reseau = 'facebook' then
    -- Un ordre$a$;
    b := substring(d from 'if reseau_ferme\(new\.reseau\).*?then return null; end if;');
    if position(a in replace(d, E'\r', '')) = 0 or b is null then raise exception 'diffusions_prudence a changé : à relire'; end if;
    d := replace(replace(d, E'\r', ''), replace(b, E'\r', ''), 'if reseau_ferme(new.reseau) then return null; end if;');
    d := replace(d, a, $b$  if not exists (select 1 from pilote_ordres o where o.reseau = new.reseau and o.produit = new.partenaire_produit_id and o.pris_le = now())
    and pub_reste(new.reseau, new.partenaire_produit_id is not null or new.genre in ('partenaire', 'produit', 'revendeur_lr')) <= 0 then return null; end if;
  if new.genre = 'annonce' and not exists (select 1 from prive_config c, jsonb_array_elements(c.valeur::jsonb) x where c.cle = 'social_idees' and x ->> 'idee' = new.idee and x ->> 'signe' = '1') then return null; end if;
$b$ || a);
    execute d;
  end if;
  -- 2. L'Agent Diffuseur ne propose que les affiches qui portent le logo
  d := pg_get_functiondef('public.diffuseur_creations(integer)'::regprocedure); a := $a$where c.cle = 'social_idees' and not exists$a$;
  if position('signe' in d) = 0 then if position(a in d) = 0 then raise exception 'diffuseur_creations a changé'; end if; execute replace(d, a, $b$where c.cle = 'social_idees' and x ->> 'signe' = '1' and not exists$b$); end if;
  -- 3. L'Atelier respecte le même maximum, et n'accepte que les créations avec notre logo
  d := pg_get_functiondef('public.atelier_prendre()'::regprocedure); a := 'where not reseau_ferme(r))';
  if position('pub_reste' in d) = 0 then if position(a in d) = 0 then raise exception 'atelier_prendre a changé'; end if; execute replace(d, a, 'where not reseau_ferme(r) and pub_reste(r, false) > 0)'); end if;
  d := pg_get_functiondef('public.atelier_deposer(jsonb)'::regprocedure); a := $a$when length(trim(coalesce(p->>'legende', ''))) < 10$a$;
  if position('Logo MAKCISS' in d) = 0 then if position(a in d) = 0 then raise exception 'atelier_deposer a changé'; end if; execute replace(d, a, $b$when coalesce(p->>'note', '') !~ 'Logo MAKCISS' then 'notre logo manque' $b$ || a); end if;
  -- 4. Les partenaires : un produit ne revient pas avant 14 jours, et la langue change à chaque fois
  d := pg_get_functiondef('public.publication_suivante(text)'::regprocedure); a := 'from c, simples where not c.deja and'; b := 'order by k.en_cours desc, k.trio_pro desc,';
  if position('pub_partenaires_jour' in d) = 0 then
    if position(a in d) = 0 or position(b in d) = 0 then raise exception 'publication_suivante a changé'; end if;
    d := replace(d, a, $b$from c, simples where (c.dernier is null or c.dernier < now() - interval '14 days')
      and (select count(*) from faits f where f.statut <> 'refusee' and f.cree_le >= date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid') < coalesce((select valeur::int from prive_config where cle = 'pub_partenaires_jour'), 1) and not c.deja and$b$);
    execute replace(d, b, 'order by (select max(f.cree_le) from faits f where f.l = k.langue) nulls first, k.trio_pro desc,');
  end if;
  -- 5. L'état des connexions dit vrai
  d := pg_get_functiondef('public.connexions_constats()'::regprocedure);
  execute replace(d, 'Un essai toutes les 12 heures, reprise automatique.', 'Les envois reprennent quand vous le dites.');
end $m$;

-- La reprise : Instagram repart. Facebook reste en pause.
update public.prive_config set valeur = 'non' where cle = 'pause_instagram';
update public.prive_config set valeur = 'oui' where cle = 'diffusion_auto';
