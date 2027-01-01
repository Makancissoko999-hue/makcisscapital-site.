-- 1. Un compte TikTok parle une seule langue, et jamais avec un vieux prix.
-- Mesuré le 1er janvier 2027 : la même vidéo partait en trois langues sur le même compte. 18 abonnés, aucune visite vers le site. Une vidéo annonçait 149 euros alors que le prix est 114.
create or replace function langue_du_compte(p_compte text) returns text language sql immutable set search_path to 'public' as $f$
  select case when p_compte in ('makcisscapital', 'tiktok') then 'es' when p_compte = 'mg' then 'fr' end $f$;
create or replace function prix_annonce_juste(p_legende text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select case when m is null or g is null then true else coalesce(m::numeric = (select min(prix) from creations_prix c where c.genre = g and c.ouvert), false) end
  from (select (regexp_match(p_legende, '(?:partir de|Desde|From) ([0-9]+) euros'))[1] m, (regexp_match(p_legende, '[?&]g=([a-z]+)'))[1] g) x $f$;
revoke all on function langue_du_compte(text), prix_annonce_juste(text) from public, anon, authenticated;

create or replace function creation_video_suivante(p_compte text) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('id', c.id, 'titre', left(c.titre, 90), 'texte', lien_reseau(c.legende, case when p_compte in ('makcisscapital', 'mg') then 'tiktok' else p_compte end), 'video', c.url_publique, 'langue', c.l)
  from (select a.*, case when a.titre ~* 'espagnol' then 'es' when a.titre ~* 'anglais' then 'en' else 'fr' end l from creations_atelier a) c
  where c.genre = 'video' and c.statut = 'publiee' and c.url_publique ~ '^https://enwpmycfpbuavyvihiov\.supabase\.co/' and coalesce(c.note, '') !~* 'musique est synth' and c.publie_le > now() - interval '30 days'
    and c.l = coalesce(langue_du_compte(p_compte), c.l) and prix_annonce_juste(c.legende)
    and (select case p_compte when 'youtube' then youtube_ouvert() when 'mg' then mg_ouvert() else tiktok_ouvert() end) and extract(hour from now() at time zone 'Europe/Madrid') between 9 and 22
    and not exists (select 1 from tiktok_envois e where e.creation_id = c.id and e.compte = p_compte and (e.statut <> 'refusee' or e.cree_le > now() - interval '2 days')) order by c.id desc limit 1 $f$;

-- Les produits des partenaires suivent la même règle de langue ; Telegram ne montre pas non plus un vieux prix
do $do$ declare d text; n text; begin
  d := pg_get_functiondef('publication_suivante(text)'::regprocedure); n := replace(d, 'where not c.deja and (', 'where not c.deja and c.langue = coalesce(langue_du_compte(p_reseau), c.langue) and (');
  if n = d then raise exception 'publication_suivante a changé'; end if; execute n;
  d := pg_get_functiondef('creation_telegram_suivante()'::regprocedure); n := replace(d, 'c.telegram_post is null and', 'c.telegram_post is null and prix_annonce_juste(c.legende) and');
  if n = d then raise exception 'creation_telegram_suivante a changé'; end if; execute n;
  -- 2. L'École n'accepte plus un sujet déjà enseigné : même titre dans n'importe quelle classe, ou même contenu dans la classe
  d := pg_get_functiondef('ecole_rendre_lecon(uuid,boolean,integer[],text,text,jsonb)'::regprocedure);
  n := replace(d, 'where z.branche = b and not z.a_remplacer and extensions.similarity(z.titre, p_titre) > 0.75)', 'where not z.a_remplacer and not z.hors_sujet and (extensions.similarity(z.titre, p_titre) > 0.9 or z.branche = b and (extensions.similarity(z.titre, p_titre) > 0.5 or extensions.similarity(z.contenu, c) > 0.5)))');
  if n = d then raise exception 'ecole_rendre_lecon a changé'; end if; execute n;
end $do$;

-- Les doublons d'aujourd'hui sont mis de côté, pas effacés. Chaque leçon reste dans la classe de son métier
update ecole_lecons set hors_sujet = true where id in (1, 3, 18, 55, 58, 63) and source is not null and exists (select 1 from ecole_lecons z where z.id <> ecole_lecons.id and z.titre = ecole_lecons.titre and not z.hors_sujet);
update ecole_lecons b set hors_sujet = true where not b.hors_sujet and not b.a_remplacer and coalesce(b.source, '') not like 'Leçon MAKCISS%' and exists (select 1 from ecole_lecons a where a.id < b.id and a.branche = b.branche and not a.hors_sujet and not a.a_remplacer
  and extensions.similarity(a.contenu, b.contenu) > 0.4 and (extensions.similarity(a.contenu, b.contenu) > 0.5 or extensions.similarity(a.titre, b.titre) > 0.5));

-- 3. La mémoire centrale sert au travail : un agent lit les leçons prouvées de son métier avant d'écrire.
-- Seulement les leçons de la maison et celles que les inspecteurs ont acceptées. Réservé au serveur
create or replace function ecole_savoir(p_classes smallint[], p_nombre int default 6) returns text language sql stable security definer set search_path to 'public' as $f$
  select string_agg('- ' || titre || ' : ' || left(contenu, 420), E'\n') from (select l.titre, regexp_replace(l.contenu, '\s+', ' ', 'g') contenu from ecole_lecons l
    where l.branche = any (p_classes) and not l.hors_sujet and not l.a_remplacer and not l.en_controle
      and (l.source like 'Leçon MAKCISS%' or (select count(*) filter (where i.avis) >= 2 and count(*) filter (where not i.avis) = 0 from ecole_inspections i where i.lecon_id = l.id and not i.piege and i.rendu_le is not null))
    order by (l.source like 'Leçon MAKCISS%') desc, random() limit least(greatest(p_nombre, 1), 10)) x $f$;
revoke all on function ecole_savoir(smallint[], int) from public, anon, authenticated;
grant execute on function ecole_savoir(smallint[], int) to service_role;
select ecole_menu_refaire();
