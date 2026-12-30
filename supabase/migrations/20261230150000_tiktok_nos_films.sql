-- L'Agent TikTok était coupé (8 s au plus) : la même vérification lourde était refaite pour chaque ligne. Elle est faite une seule fois.
-- Et nos créations passent d'abord : au plus un produit partenaire par 24 h (ses trois langues) sur le TikTok principal.
do $m$
declare f record; d text; n text; begin
  for f in select * from (values
    ('tiktok_ouvert()', 'now() - ecart_reseau(''tiktok'')', 'now() - (select ecart_reseau(''tiktok''))'),
    ('mg_ouvert()', 'now() - ecart_reseau(''mg'')', 'now() - (select ecart_reseau(''mg''))'),
    ('youtube_ouvert()', 'now() - ecart_reseau(''youtube'')', 'now() - (select ecart_reseau(''youtube''))'),
    ('creation_video_suivante(text)', 'and case p_compte when ''youtube'' then youtube_ouvert() when ''mg'' then mg_ouvert() else tiktok_ouvert() end and', 'and (select case p_compte when ''youtube'' then youtube_ouvert() when ''mg'' then mg_ouvert() else tiktok_ouvert() end) and'),
    ('mg_partenaire_suivant()', 'where mg_ouvert() and', 'where (select mg_ouvert()) and'),
    ('tiktok_candidats()', 'where tiktok_ouvert() and', 'where (select tiktok_ouvert()) and'),
    ('tiktok_partenaire_suivant()', '  if not tiktok_ouvert() or creation_video_suivante(', '  if (select count(*) from tiktok_envois where compte = ''makcisscapital'' and partenaire_produit_id is not null and statut <> ''refusee'' and cree_le > now() - interval ''24 hours'') >= 3 then return ''[]''; end if;
  if not tiktok_ouvert() or creation_video_suivante(')) v(nom, avant, apres) loop
    d := pg_get_functiondef(('public.' || f.nom)::regprocedure); continue when position(f.apres in d) > 0;
    n := replace(d, f.avant, f.apres); if n = d then raise exception 'texte introuvable dans %', f.nom; end if; execute n;
  end loop;
end $m$;
