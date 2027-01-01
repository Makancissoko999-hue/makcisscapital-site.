-- Le 1er janvier à 10 h 55 (UTC), le fondateur a demandé l'arrêt des publications. L'Agent Diffuseur s'est arrêté, pas l'Atelier :
-- il ne lisait pas « diffusion_auto », et deux vidéos sont encore parties sur Instagram. Un seul interrupteur commande maintenant les deux.
create or replace function public.reseau_ferme(p_reseau text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select (p_reseau in ('facebook', 'instagram') and coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') <> 'oui')
    or exists (select 1 from prive_config c where c.cle = 'pause_' || p_reseau and c.valeur = 'oui')
    or exists (select 1 from diffusions d where d.reseau = p_reseau and d.statut = 'refusee' and d.erreur like '%[368]%' and d.cree_le > now() - interval '3 hours' and not exists (select 1 from diffusions z where z.reseau = p_reseau and z.statut = 'publiee' and z.publie_le > d.cree_le)) $f$;
revoke all on function public.reseau_ferme(text) from public, anon, authenticated;

-- L'état des connexions dit la vraie raison : « en pause par votre choix », et non « page reliée ».
do $m$
declare d text := pg_get_functiondef('public.connexions_constats()'::regprocedure);
  a text := $a$when n.c = 'facebook' and reseau_ferme('facebook') then 'attente'$a$; b text := $b$when n.c = 'facebook' and reseau_ferme('facebook') then 'En pause : confirmez$b$;
begin
  if position('par votre choix' in d) > 0 then return; end if;
  if position(a in d) = 0 or position(b in d) = 0 then raise exception 'connexions_constats a changé : à relire'; end if;
  d := replace(d, a, $c$when reseau_ferme(n.c) then 'attente'$c$);
  execute replace(d, b, $c$when n.c = 'instagram' and reseau_ferme('instagram') then 'En pause par votre choix : rien ne part sans vous.' $c$ || b);
end $m$;

-- Les trois vidéos qui attendaient ne partiront pas le jour où la pause sera levée : elles sont de l'ancienne série.
update public.creations_atelier set statut = 'refusee', note = left('Retirée de la file : arrêt demandé le 1er janvier 2027. ' || coalesce(note, ''), 600) where id in (70, 71, 72) and statut = 'approuvee';
