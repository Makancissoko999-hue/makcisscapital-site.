-- Le fondateur change les textes et les photos du site à la main. Chaque version est gardée, comme pour les couleurs.
create or replace function public.apparence_regler(p_valeur jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c text := upper(p_valeur->>'couleur'); a jsonb := p_valeur->'annonce'; t text; l text; v jsonb; lum numeric := 0; x numeric; i int; g jsonb; r record; q record;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if c is not null then
    if c !~ '^#[0-9A-F]{6}$' then raise exception 'Cette couleur ne se lit pas'; end if;
    -- Le texte blanc doit rester lisible sur la couleur choisie (contraste 4,5 au moins)
    for i in 0..2 loop
      x := ('x' || substr(c, 2 + i * 2, 2))::bit(8)::int / 255.0;
      x := case when x <= 0.03928 then x / 12.92 else power((x + 0.055) / 1.055, 2.4) end;
      lum := lum + x * (array[0.2126, 0.7152, 0.0722])[i + 1];
    end loop;
    if 1.05 / (lum + 0.05) < 4.5 then raise exception 'Couleur trop claire : le texte blanc ne se lirait plus. Choisissez plus foncé.'; end if;
  end if;
  if coalesce(p_valeur->>'coins', 'doux') not in ('droits', 'doux', 'ronds') then raise exception 'Forme inconnue'; end if;
  t := left(btrim(regexp_replace(coalesce(a->>'texte', ''), '\s+', ' ', 'g')), 160); l := nullif(btrim(coalesce(a->>'lien', '')), '');
  if l is not null and l !~ '^(https://(www\.)?makcisscapital\.com(/|$)|[a-z0-9-]+\.html([?#].*)?$)' then raise exception 'Le lien doit mener à une page de MAKCISS CAPITAL'; end if;
  if coalesce((a->>'marche')::boolean, false) and t = '' then raise exception 'Écrivez le message'; end if;
  -- Les textes et les photos changés à la main. Sans la clé « pages » (ancienne version de l'application), ceux qui sont en ligne restent
  g := case when p_valeur ? 'pages' then p_valeur->'pages' else (select s.valeur->'pages' from site_apparence s order by s.id desc limit 1) end;
  if g is not null and jsonb_typeof(g) = 'object' and g <> '{}'::jsonb then
    if length(g::text) > 60000 then raise exception 'Trop de changements gardés. Remettez quelques textes d’origine.'; end if;
    for r in select key k, value val from jsonb_each(g) loop
      if r.k !~ '^[a-z0-9-]{1,60}\.html$' or jsonb_typeof(r.val) <> 'object' then raise exception 'Page inconnue'; end if;
      for q in select z.genre, e.key k, e.value val from (values ('textes'), ('images')) z(genre), jsonb_each(case when jsonb_typeof(r.val->z.genre) = 'object' then r.val->z.genre else '{}'::jsonb end) e loop
        if jsonb_typeof(q.val) <> 'string' or btrim(q.val #>> '{}') = '' or length(q.val #>> '{}') > 600 or length(q.k) > 2000 then raise exception 'Un texte est vide ou trop long (600 lettres au plus)'; end if;
        if q.genre = 'images' and (q.val #>> '{}') !~ '^https://enwpmycfpbuavyvihiov\.supabase\.co/storage/v1/object/public/produits/[A-Za-z0-9_/.-]+$' then raise exception 'Cette photo ne vient pas de votre espace'; end if;
      end loop;
    end loop;
  else g := null; end if;
  v := jsonb_strip_nulls(jsonb_build_object('couleur', c, 'coins', coalesce(p_valeur->>'coins', 'doux'),
    'annonce', case when t <> '' then jsonb_build_object('texte', t, 'lien', l, 'marche', coalesce((a->>'marche')::boolean, false)) end, 'pages', g));
  insert into site_apparence(valeur) values (v);
  return v;
end $$;
revoke all on function public.apparence_regler(jsonb) from public, anon;
grant execute on function public.apparence_regler(jsonb) to authenticated;
