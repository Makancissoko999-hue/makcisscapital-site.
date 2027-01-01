-- Trois agents (annonces, annonceur-affilies, videos-tiktok-shop) perdaient leurs alertes : type inconnu (« annonces »), et deux d'entre eux ne sont pas inscrits dans prive_postes.
-- Un type inconnu devient vide ; un agent non inscrit passe par l'orchestrateur, avec son nom dans le détail. L'alerte arrive toujours.
do $m$
declare d text := pg_get_functiondef('public.alerter(text,text,text,text,text,uuid,text)'::regprocedure); a text := 'values (p_agent, p_gravite, p_titre, p_detail, p_type, p_id, p_empreinte)';
begin
  if position('then p_type end' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'alerter a changé : à relire'; end if;
  execute replace(d, a, $b$select coalesce(k.code, 'orchestrateur'), p_gravite, p_titre, case when k.code is null then '[' || p_agent || '] ' else '' end || coalesce(p_detail, ''), case when p_type in ('profil', 'produit', 'commande') then p_type end, p_id, p_empreinte
  from (select 1) u left join public.prive_postes k on k.code = p_agent$b$);
end $m$;
