-- Le chemin des clients venus des publicités : des nombres par jour et par réseau, jamais une personne.
create table public.parcours (jour date not null default current_date, canal text not null, etape text not null check (etape in ('visite','idee','essai','commande')), idee text not null default '', nb int not null default 1, primary key (jour, canal, etape, idee));
alter table public.parcours enable row level security; revoke all on public.parcours from anon, authenticated;
create function public.parcours_pas(p_canal text, p_etape text, p_idee text default '') returns void language plpgsql security definer set search_path to 'public' as $f$
declare i text := coalesce(p_idee, ''); begin
  if canal_connu(p_canal) = 'site' or p_etape not in ('visite','idee','essai','commande') or p_etape is null or i !~ '^([a-z0-9]+(-[a-z0-9]+)*-[0-9]{2,3})?$' or length(i) > 40 then return; end if;
  if (select count(*) from parcours where jour = current_date) >= 3000 and not exists (select 1 from parcours where jour = current_date and canal = p_canal and etape = p_etape and idee = i) then return; end if;
  insert into parcours (canal, etape, idee) values (p_canal, p_etape, i) on conflict (jour, canal, etape, idee) do update set nb = least(parcours.nb + 1, 100000); end $f$;
revoke all on function public.parcours_pas(text, text, text) from public; grant execute on function public.parcours_pas(text, text, text) to anon, authenticated;
create function public.parcours_bilan() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('canaux', (select coalesce(jsonb_agg(to_jsonb(t) order by t.visite desc nulls last), '[]') from (select canal, sum(nb) filter (where etape = 'visite') visite, sum(nb) filter (where etape = 'idee') idee, sum(nb) filter (where etape = 'essai') essai, sum(nb) filter (where etape = 'commande') commande from parcours where jour > current_date - 30 group by canal) t),
    'idees', (select coalesce(jsonb_agg(to_jsonb(t) order by t.nb desc), '[]') from (select idee, sum(nb) nb from parcours where jour > current_date - 30 and etape = 'idee' group by idee order by 2 desc limit 8) t)); end $f$;
revoke all on function public.parcours_bilan() from public, anon; grant execute on function public.parcours_bilan() to authenticated;
-- Les agents marketing comptent enfin aussi ces visites
create or replace function public.mesure_canaux() returns table(canal text, partages bigint, visites bigint, reservations bigint, ventes bigint) language sql stable security definer set search_path to 'public' as $f$
  select c, (select count(*) from annonces_produits a where a.canal = c and a.etat = 'partagee'), (select coalesce(sum(nb), 0) from visites_canal v where v.canal = c) + (select coalesce(sum(nb), 0) from parcours z where z.canal = c and z.etape = 'visite'), (select count(*) from reservations r where r.canal = c), (select count(*) from reservations r where r.canal = c and r.statut in ('payee','commandee','livree')) from unnest(array['whatsapp','facebook','instagram','tiktok','telegram','annonces','google','pinterest','site']) c $f$;
-- La publicité du café ouvre l'exemple du café ; celle d'un site annonce l'essai gratuit. Une fois sur deux, l'agent choisit le métier qui attire le plus.
do $m$ declare d text; n text; g text; begin
  d := pg_get_functiondef('public.texte_creation(jsonb,text,text)'::regprocedure); n := d;
  foreach g in array array['fr','es','en'] loop
    n := replace(n, 'services.html?l=' || g || '&s=facebook''', 'services.html?l=' || g || ''' || coalesce(''&g='' || case when e->>''genre'' = ''site'' then ''site'' else ''affiche'' end || ''&i='' || (e->>''idee''), '''') || ''&s=facebook'''); end loop;
  n := replace(n, 'services, prix, réservation, galerie.''', 'services, prix, réservation, galerie. Essai de 7 jours gratuit, sans carte bancaire.''');
  n := replace(n, 'servicios, precios, reservas, galería.''', 'servicios, precios, reservas, galería. Prueba gratis de 7 días, sin tarjeta.''');
  n := replace(n, 'services, prices, booking, gallery.''', 'services, prices, booking, gallery. Free 7-day trial, no card needed.''');
  if (length(n) - length(replace(n, '&i=', ''))) / 3 <> 3 or n !~ 'Essai de 7 jours' or n !~ 'Prueba gratis' or n !~ 'Free 7-day' then raise exception 'texte_creation a changé : relire avant'; end if; execute n;
  d := pg_get_functiondef('public.diffuseur_creations(integer)'::regprocedure);
  n := replace(d, 'order by (select count(*) from tournee_lieux', 'order by case when p_h % 2 = 0 then (select coalesce(sum(z.nb), 0) from parcours z where z.etape in (''idee'',''essai'',''commande'') and z.jour > current_date - 30 and regexp_replace(z.idee, ''-[0-9]+$'', '''') = x->>''metier'') else 0 end desc, (select count(*) from tournee_lieux');
  if n = d then raise exception 'diffuseur_creations a changé : relire avant'; end if; execute n; end $m$;
