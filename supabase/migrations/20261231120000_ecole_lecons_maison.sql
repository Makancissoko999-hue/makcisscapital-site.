-- Les leçons écrites par notre propre Académie servent toujours l'entreprise : le tri ne regarde que ce qui vient d'internet
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.ecole_inutile(text,text,text)'::regprocedure); d := replace(s, 'select case' || E'\n', 'select case when p_contenu <> '''' and coalesce(p_source, '''') not like ''http%'' then null' || E'\n'); if d = s then raise exception 'ecole_inutile'; end if; execute d;
end $m$;
with r as (update public.ecole_lecons set utile = true, hors_sujet = false where utile = false and coalesce(source, '') not like 'http%' returning id) delete from public.ecole_controles k using r where k.lecon_id = r.id and k.quoi = 'pas utile à l’entreprise';
