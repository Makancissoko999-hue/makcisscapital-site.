-- Facebook demande de confirmer l'identité du fondateur : les agents s'arrêtent là-bas, puis reprendront à 3 publications par jour au plus.
-- Reprendre : delete from prive_config where cle = 'pause_facebook';
create or replace function public.reseau_ferme(p_reseau text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from prive_config c where c.cle = 'pause_' || p_reseau and c.valeur = 'oui')
    or exists (select 1 from diffusions d where d.reseau = p_reseau and d.statut = 'refusee' and d.erreur like '%[368]%' and d.cree_le > now() - interval '3 hours' and not exists (select 1 from diffusions z where z.reseau = p_reseau and z.statut = 'publiee' and z.publie_le > d.cree_le)) $f$;
do $m$ declare d text; begin
  d := pg_get_functiondef('public.diffusions_prudence()'::regprocedure);
  if strpos(d, 'if n >= 6 or') = 0 then raise exception 'diffusions_prudence a changé : à relire'; end if;
  execute replace(d, 'if n >= 6 or', 'if n >= 3 or'); end $m$;
insert into public.prive_config (cle, valeur) values ('pause_facebook', 'oui') on conflict (cle) do update set valeur = 'oui';
