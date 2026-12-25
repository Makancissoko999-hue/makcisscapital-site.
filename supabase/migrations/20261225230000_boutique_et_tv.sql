-- Un compte, deux côtés : la présentation de la boutique est séparée de celle de MAKCISS TV. Le nom et la photo restent communs.
alter table public.profils add column if not exists bio_boutique text check (char_length(bio_boutique) <= 300);
-- Les deux fonctions gardent leur texte et leurs droits ; un seul mot change dans chacune
do $x$
declare d text; n text;
begin
  d := pg_get_functiondef('public.boutique_vendeur(uuid)'::regprocedure);
  if position('''bio'', p.bio_boutique' in d) = 0 then
    n := replace(d, '''bio'', p.bio,', '''bio'', p.bio_boutique,'); if n = d then raise exception 'boutique_vendeur a changé'; end if; execute n;
  end if;
  d := pg_get_functiondef('public.tv_createur(uuid)'::regprocedure);
  if position('''boutique'', p.role::text in' in d) = 0 then
    n := replace(d, '''boutique'', p.role::text = ''vendeur''', '''boutique'', p.role::text in (''vendeur'', ''fondateur'') and p.type_compte is distinct from ''partenaire'''); if n = d then raise exception 'tv_createur a changé'; end if; execute n;
  end if;
end $x$;
