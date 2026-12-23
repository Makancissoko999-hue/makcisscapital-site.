-- Agent Diffuseur : publie seul sur la page Facebook et l'Instagram du fondateur. La clé et les jetons sont chiffrés dans le coffre ; personne ne peut les relire depuis le site.
create table if not exists public.diffusions (id uuid primary key default gen_random_uuid(), reseau text not null check (reseau in ('facebook','instagram')), genre text not null check (genre in ('produit','vendeurs','acheteurs')), annonce_id uuid references public.annonces_produits(id) on delete set null, produit_id uuid references public.produits(id) on delete set null,
  texte text not null, lien text, image text, statut text not null default 'en_envoi' check (statut in ('en_envoi','publiee','refusee','incertaine')), post text, erreur text, cree_le timestamptz not null default now(), publie_le timestamptz);
alter table public.diffusions enable row level security; revoke all on public.diffusions from anon, authenticated;
create index if not exists diffusions_le on public.diffusions (cree_le desc); create index if not exists diffusions_annonce on public.diffusions (annonce_id); create index if not exists diffusions_produit on public.diffusions (produit_id);

create or replace function public.coffre_ecrire(p_nom text, p_valeur text) returns void language plpgsql security definer set search_path to 'public' as $$
declare i uuid; begin if p_nom not in ('meta_app','meta_page','meta_pages') then raise exception 'Nom refusé'; end if;
  select id into i from vault.secrets where name = p_nom; if i is null then perform vault.create_secret(p_valeur, p_nom, 'Agent Diffuseur'); else perform vault.update_secret(i, p_valeur); end if; end $$;
create or replace function public.diffuseur_secret(p_nom text) returns text language sql stable security definer set search_path to 'public'
as $$ select nullif(decrypted_secret, 'vide') from vault.decrypted_secrets where name = p_nom and p_nom in ('meta_app','meta_page','meta_pages') $$;
create or replace function public.diffuseur_note(p_statut text, p_texte text) returns void language sql security definer set search_path to 'public'
as $$ insert into prive_agents (nom, statut, resultat, dernier_passage, dernier_succes) values ('Agent Diffuseur', p_statut, left(p_texte, 300), now(), case when p_statut = 'ok' then now() end)
  on conflict (nom) do update set statut = excluded.statut, resultat = excluded.resultat, dernier_passage = now(), dernier_succes = coalesce(excluded.dernier_succes, prive_agents.dernier_succes) $$;

create or replace function public.diffuseur_app(p_id text, p_secret text) returns text language plpgsql security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  p_id := trim(coalesce(p_id, '')); p_secret := trim(coalesce(p_secret, ''));
  if p_id !~ '^\d{8,20}$' then raise exception 'L’identifiant de l’application contient seulement des chiffres.'; end if;
  if p_secret !~ '^[0-9a-f]{32}$' then raise exception 'La clé secrète a 32 caractères. Copiez-la en entier.'; end if;
  perform coffre_ecrire('meta_app', jsonb_build_object('id', p_id, 'secret', p_secret)::text);
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Clé Facebook enregistrée', 'Agent Diffuseur'); return 'ok'; end $$;
create or replace function public.diffuseur_lien(p_instagram boolean) returns text language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare e text := encode(gen_random_bytes(24), 'hex'); a jsonb; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  a := diffuseur_secret('meta_app')::jsonb; if a is null then raise exception 'Donnez d’abord la clé de votre application Facebook'; end if;
  insert into prive_config (cle, valeur) values ('meta_etat', encode(digest(e, 'sha256'), 'hex') || ' ' || extract(epoch from now() + interval '15 minutes')::bigint) on conflict (cle) do update set valeur = excluded.valeur;
  return 'https://www.facebook.com/v25.0/dialog/oauth?client_id=' || (a->>'id') || '&redirect_uri=https%3A%2F%2Fenwpmycfpbuavyvihiov.supabase.co%2Ffunctions%2Fv1%2Fdiffuseur&response_type=code&locale=fr_FR&state=' || e || '&scope=pages_show_list,pages_read_engagement,pages_manage_posts' || case when p_instagram then ',instagram_basic,instagram_content_publish' else '' end; end $$;
create or replace function public.diffuseur_etat_valide(p_etat text) returns boolean language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v text; begin update prive_config set valeur = 'utilise' where cle = 'meta_etat' and split_part(valeur, ' ', 1) = encode(digest(p_etat, 'sha256'), 'hex') and nullif(split_part(valeur, ' ', 2), '')::bigint > extract(epoch from now()) returning cle into v; return v is not null; end $$;
create or replace function public.diffuseur_choisir(p_pages jsonb, p_id text) returns void language plpgsql security definer set search_path to 'public' as $$
declare p jsonb; begin select x into p from jsonb_array_elements(p_pages) x where x->>'id' = p_id; if p is null then raise exception 'Page inconnue'; end if;
  perform coffre_ecrire('meta_page', p::text); insert into prive_config (cle, valeur) values ('meta_page', jsonb_build_object('id', p->>'id', 'nom', p->>'nom', 'ig_nom', p->>'ig_nom')::text), ('diffusion_auto', 'oui') on conflict (cle) do update set valeur = excluded.valeur;
  perform diffuseur_note('ok', 'Page « ' || (p->>'nom') || ' » reliée' || coalesce(' · Instagram @' || (p->>'ig_nom'), '')); end $$;
create or replace function public.diffuseur_relier(p_pages jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
begin perform coffre_ecrire('meta_pages', p_pages::text);
  if jsonb_array_length(p_pages) = 1 then perform diffuseur_choisir(p_pages, p_pages->0->>'id'); else perform diffuseur_note('ok', jsonb_array_length(p_pages) || ' pages trouvées : choisissez la bonne'); end if;
  perform notifier_fondateurs('produit', 'Facebook est relié', case when jsonb_array_length(p_pages) = 1 then 'L’Agent Diffuseur peut publier sur votre page.' else 'Choisissez la page où publier.' end, '#prive/reseaux'); end $$;
create or replace function public.diffuseur_regler(p_action text, p_page text default null) returns text language plpgsql security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_action = 'page' then perform diffuseur_choisir(diffuseur_secret('meta_pages')::jsonb, p_page);
  elsif p_action in ('pause','marche') then insert into prive_config (cle, valeur) values ('diffusion_auto', case p_action when 'marche' then 'oui' else 'non' end) on conflict (cle) do update set valeur = excluded.valeur;
  elsif p_action = 'oublier' then perform coffre_ecrire('meta_app', 'vide'); perform coffre_ecrire('meta_page', 'vide'); perform coffre_ecrire('meta_pages', 'vide'); update prive_config set valeur = 'non' where cle = 'diffusion_auto'; update prive_config set valeur = '' where cle = 'meta_page';
  else raise exception 'Action inconnue'; end if;
  insert into prive_journal (acteur, acteur_nom, action, cible, apres) values (auth.uid(), 'Fondateur', 'Publication sur les réseaux', 'Agent Diffuseur', p_action); return 'ok'; end $$;
create or replace function public.diffuseur_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('cle', diffuseur_secret('meta_app') is not null, 'page', (select nullif(valeur, '')::jsonb from prive_config where cle = 'meta_page'), 'auto', coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') = 'oui',
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'nom', x->>'nom', 'ig_nom', x->>'ig_nom')), '[]') from jsonb_array_elements(coalesce(diffuseur_secret('meta_pages')::jsonb, '[]')) x),
    'agent', (select jsonb_build_object('statut', statut, 'resultat', resultat, 'quand', dernier_passage) from prive_agents where nom = 'Agent Diffuseur'),
    'dernieres', (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from (select d.id, d.reseau, d.genre, d.statut, d.erreur, d.post, coalesce(d.publie_le, d.cree_le) le, p.titre from diffusions d left join produits p on p.id = d.produit_id order by d.cree_le desc limit 10) y)); end $$;

-- Ce qu'il faut publier maintenant : 2 produits par jour sur Facebook, 1 sur Instagram, et un appel aux vendeurs ou aux acheteurs tous les 2 jours. Chaque publication est réservée avant l'envoi : jamais deux fois.
create or replace function public.diffuseur_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare h int := extract(hour from now() at time zone 'Europe/Madrid'); d0 timestamptz := (now() at time zone 'Europe/Madrid')::date::timestamp at time zone 'Europe/Madrid'; a record; r text; pris uuid[] := '{}'; i uuid; g text; pg jsonb; begin
  perform pg_advisory_xact_lock(778105);
  if h < 9 or h >= 21 or coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') <> 'oui' or exists (select 1 from prive_config where cle = 'arret_urgence' and valeur = 'oui') then return '[]'; end if;
  select nullif(valeur, '')::jsonb into pg from prive_config where cle = 'meta_page'; if pg is null then return '[]'; end if;
  if (select count(*) from diffusions where statut = 'refusee' and cree_le > now() - interval '24 hours') >= 5 then perform diffuseur_note('echec', 'Arrêté pour aujourd’hui : 5 refus. Dernier : ' || coalesce((select erreur from diffusions where statut = 'refusee' order by cree_le desc limit 1), '')); return '[]'; end if;
  foreach r in array array['facebook','instagram'] loop
    continue when r = 'instagram' and pg->>'ig_nom' is null;
    continue when (select count(*) from diffusions where reseau = r and genre = 'produit' and statut <> 'refusee' and cree_le >= d0) >= case r when 'facebook' then 2 else 1 end;
    continue when exists (select 1 from diffusions where reseau = r and cree_le > now() - interval '4 hours' and statut <> 'refusee');
    select n.id, p.id pid, (select x from unnest(p.photos) x where x ~* '\.jpe?g$' limit 1) photo,
        coalesce(n.texte, (select texte_annonce_es(r, l.titre, l.description, p.prix, extract(doy from now())::int) from produits_langue l where l.produit_id = p.id and l.langue = 'es'), texte_annonce(r, p.titre, p.description, p.prix, p.pays_livraison[1], extract(doy from now())::int)) texte into a
      from produits p join profils v on v.id = p.vendeur_id and v.role = 'fondateur' left join lateral (select z.id, z.texte from annonces_produits z where z.produit_id = p.id and z.canal = r and z.etat = 'prete' and not exists (select 1 from diffusions d where d.annonce_id = z.id) order by z.cree_le limit 1) n on true
      where p.statut = 'publie' and coalesce(p.stock_disponible, 1) > 0 and pays_payable(p.pays_livraison) and p.cree_le < now() - interval '1 hour' and exists (select 1 from unnest(p.photos) x where x ~* '\.jpe?g$')
        and not exists (select 1 from diffusions d where d.produit_id = p.id and d.reseau = r and d.cree_le > now() - case when d.statut = 'refusee' then interval '6 hours' else interval '3 days' end)
      order by (select max(d.cree_le) from diffusions d where d.produit_id = p.id and d.reseau = r) nulls first, p.cree_le desc limit 1;
    continue when a.pid is null;
    insert into diffusions (reseau, genre, annonce_id, produit_id, lien, image, texte) values (r, 'produit', a.id, a.pid, 'https://makcisscapital.com/p/' || a.pid || case when exists (select 1 from produits_langue l where l.produit_id = a.pid and l.langue = 'es') then '-es' else '' end || '.html?s=' || r,
      'https://enwpmycfpbuavyvihiov.supabase.co/storage/v1/object/public/produits/' || a.photo,
      case r when 'instagram' then regexp_replace(a.texte, E'\\n\\n(Enlace para reservar:|Lien pour réserver[^\\n]*)$', '') || E'\n\nmakcisscapital.com' else a.texte || E'\nhttps://makcisscapital.com/p/' || a.pid || case when exists (select 1 from produits_langue l where l.produit_id = a.pid and l.langue = 'es') then '-es' else '' end || '.html?s=facebook' end) returning id into i;
    pris := pris || i;
  end loop;
  if cardinality(pris) = 0 and h >= 11 and not exists (select 1 from diffusions where genre <> 'produit' and statut <> 'refusee' and cree_le > now() - interval '47 hours') and not exists (select 1 from diffusions where reseau = 'facebook' and cree_le > now() - interval '3 hours') then
    g := case when (select genre from diffusions where genre <> 'produit' order by cree_le desc limit 1) = 'vendeurs' then 'acheteurs' else 'vendeurs' end;
    insert into diffusions (reseau, genre, lien, texte) values ('facebook', g, case g when 'vendeurs' then 'https://makcisscapital.com/vendre.html' else 'https://makcisscapital.com/je-cherche.html' end,
      case g when 'vendeurs' then E'¿Tienes una tienda o productos para vender?\n\nEn MAKCISS CAPITAL abres tu tienda en línea gratis. Comprobamos tu identidad para que los clientes confíen, y el cliente te paga a ti directamente. Solo hay una comisión cuando vendes.' else E'¿Buscas un producto y no lo encuentras?\n\nCuéntanos qué necesitas. Buscamos quién lo vende y te respondemos. Preguntar es gratis.' end) returning id into i; pris := pris || i;
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'reseau', reseau, 'texte', texte, 'lien', lien, 'image', image)), '[]') from diffusions where id = any (pris)); end $$;
create or replace function public.diffuseur_rendre(p_id uuid, p_resultat jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare d diffusions; begin
  update diffusions set statut = p_resultat->>'statut', post = p_resultat->>'post', erreur = p_resultat->>'erreur', publie_le = case when p_resultat->>'statut' = 'publiee' then now() end where id = p_id and statut = 'en_envoi' returning * into d; if d.id is null then return; end if;
  if d.statut = 'publiee' then
    update annonces_produits set etat = 'partagee', partagee_le = now() where id = d.annonce_id and etat = 'prete';
    perform chaine_dire('Agent Diffuseur', 'Agent Mesureur', 'Publié sur ' || initcap(d.reseau) || coalesce(' : ' || (select titre from produits where id = d.produit_id), ' : appel aux ' || d.genre) || '. Compte les visites.', d.produit_id);
  elsif d.statut = 'incertaine' then perform chaine_dire('Agent Diffuseur', 'Fondateur', 'Réponse perdue sur ' || initcap(d.reseau) || '. Je ne republie pas, pour éviter un doublon.', d.produit_id); end if;
  perform diffuseur_note(case d.statut when 'refusee' then 'echec' else 'ok' end, case d.statut when 'refusee' then 'Refus de ' || initcap(d.reseau) || ' : ' || coalesce(d.erreur, '') else (select count(*) from diffusions where statut = 'publiee') || ' publication(s) en ligne' end);
  if d.statut = 'refusee' and d.erreur ~ '\[(190|102|10|200)\]' and not exists (select 1 from notifications where titre = 'Facebook demande votre accord' and cree_le > now() - interval '24 hours') then perform notifier_fondateurs('produit', 'Facebook demande votre accord', 'Touchez « Relier ma page » une nouvelle fois.', '#prive/reseaux'); end if; end $$;
create or replace function public.lancer_diffuseur() returns bigint language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  update diffusions set statut = 'incertaine', erreur = 'réponse jamais reçue' where statut = 'en_envoi' and cree_le < now() - interval '20 minutes';
  if diffuseur_secret('meta_page') is null then perform diffuseur_note('ok', 'Attend votre page Facebook (Privé → Mes réseaux)'); return null; end if;
  if coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') <> 'oui' then perform diffuseur_note('ok', 'En pause (votre réglage)'); return null; end if;
  perform diffuseur_note('ok', (select count(*) from diffusions where statut = 'publiee') || ' publication(s) en ligne');
  return net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/diffuseur', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000); end $$;

revoke all on function public.coffre_ecrire(text,text), public.diffuseur_secret(text), public.diffuseur_note(text,text), public.diffuseur_etat_valide(text), public.diffuseur_choisir(jsonb,text), public.diffuseur_relier(jsonb), public.diffuseur_prendre(), public.diffuseur_rendre(uuid,jsonb), public.lancer_diffuseur() from public, anon, authenticated;
grant execute on function public.diffuseur_secret(text), public.diffuseur_note(text,text), public.diffuseur_etat_valide(text), public.diffuseur_relier(jsonb), public.diffuseur_prendre(), public.diffuseur_rendre(uuid,jsonb) to service_role;
revoke all on function public.diffuseur_app(text,text), public.diffuseur_lien(boolean), public.diffuseur_regler(text,text), public.diffuseur_fondateur() from public, anon;
grant execute on function public.diffuseur_app(text,text), public.diffuseur_lien(boolean), public.diffuseur_regler(text,text), public.diffuseur_fondateur() to authenticated;
insert into public.prive_postes (code, nom, poste, mission, service, frequence, interdits, niveau, lieu, ordre) values ('diffuseur', 'Agent Diffuseur', 'Publier sur Facebook et Instagram', 'Publie les annonces sur la page du fondateur : 2 produits par jour sur Facebook, 1 sur Instagram, et un appel aux vendeurs ou aux acheteurs.', 'Publicité', 'toutes les heures', array['Écrire à des inconnus','Dépenser de l’argent','Publier deux fois la même annonce'], 1, 'base', 64) on conflict (code) do nothing;
do $m$ declare d text; begin d := pg_get_functiondef('public.poste_departement(text)'::regprocedure); if position('''publicitaire'',''apporteur''' in d) = 0 then raise exception 'ancre'; end if; execute replace(d, '''publicitaire'',''apporteur''', '''publicitaire'',''apporteur'',''diffuseur''');
  d := pg_get_functiondef('public.chaine_fondateur()'::regprocedure); if position('''Partager les publicités'', ''Vous''' in d) = 0 then raise exception 'ancre 2'; end if; execute replace(d, '''Partager les publicités'', ''Vous''', '''Partager les publicités'', ''Agent Diffuseur'''); d := pg_get_functiondef('public.chaine_fondateur()'::regprocedure); if position('where etat = ''prete''), true)' in d) = 0 then raise exception 'ancre 3'; end if; execute replace(d, 'where etat = ''prete''), true)', 'where etat = ''prete''), diffuseur_secret(''meta_page'') is null)'); end $m$;
select cron.schedule('agent-diffuseur', '26 * * * *', 'select public.lancer_diffuseur()');
