-- Les affiches du compte 6makciss9 : une par jour au plus, à 18 h (Espagne). Buffer envoie un rappel sur le téléphone du fondateur, qui ajoute la musique et publie lui-même.
-- Une affiche ne part que si le fondateur l'a vue et acceptée (valide_le).
create table if not exists public.affiches_mg (
  id bigint generated always as identity primary key,
  cle text not null unique check (cle ~ '^[a-z0-9-]{3,60}$'),
  image text not null check (image ~ '^https://makcisscapital\.com/affiches/[a-z0-9-]+\.jpg$'),
  titre text not null check (length(titre) between 3 and 90),
  legende text not null check (length(legende) between 30 and 1500),
  valide_le timestamptz,
  statut text not null default 'prete' check (statut in ('prete', 'en_envoi', 'rappel', 'publiee', 'echec', 'retiree')),
  envoye_le timestamptz, publie_le timestamptz, buffer_id text, erreur text,
  cree_le timestamptz not null default now());
alter table public.affiches_mg enable row level security;
revoke all on public.affiches_mg from public, anon, authenticated;
grant select, update on public.affiches_mg to service_role;

create or replace function public.affiche_mg_suivante() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('id', a.id, 'image', a.image, 'titre', a.titre, 'legende', a.legende) from affiches_mg a
  where a.statut = 'prete' and a.valide_le is not null
    and extract(hour from now() at time zone 'Europe/Madrid') = 18
    and not exists (select 1 from prive_config where (cle = 'arret_urgence' and valeur = 'oui') or (cle = 'pause_mg' and valeur = 'oui'))
    and not exists (select 1 from affiches_mg z where z.envoye_le > now() - interval '20 hours')
  order by a.id limit 1 $f$;

-- L'agent rend son résultat ; le fondateur est prévenu dans l'application
create or replace function public.affiche_mg_rendre(p_id bigint, p jsonb) returns void language plpgsql security definer set search_path to 'public' as $f$
declare a affiches_mg; av text; begin
  select statut into av from affiches_mg where id = p_id for update;
  update affiches_mg set statut = coalesce(p->>'statut', statut), buffer_id = coalesce(p->>'buffer_id', buffer_id), erreur = left(p->>'erreur', 220),
    publie_le = case when p->>'statut' = 'publiee' then coalesce(publie_le, now()) else publie_le end where id = p_id returning * into a;
  if a.id is null or a.statut = av then return; end if;
  if a.statut = 'rappel' then perform notifier_fondateurs('produit', 'Votre affiche est prête', 'Ouvrez Buffer sur votre téléphone : « ' || a.titre || ' ». Ajoutez la musique, puis publiez.', '#prive/tiktok');
  elsif a.statut = 'echec' then perform notifier_fondateurs('produit', 'Affiche pas envoyée', coalesce(a.erreur, 'Réponse perdue. Je ne recommence pas tout seul.'), '#prive/tiktok'); end if;
end $f$;

-- Prendre une affiche : une seule fois, même si deux passages arrivent ensemble
create or replace function public.affiche_mg_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare x jsonb; begin
  perform pg_advisory_xact_lock(778142);
  x := affiche_mg_suivante(); if x is null then return null; end if;
  update affiches_mg set statut = 'en_envoi', envoye_le = now() where id = (x->>'id')::bigint; return x;
end $f$;
revoke all on function public.affiche_mg_suivante(), public.affiche_mg_rendre(bigint, jsonb), public.affiche_mg_prendre() from public, anon, authenticated;
grant execute on function public.affiche_mg_suivante(), public.affiche_mg_rendre(bigint, jsonb), public.affiche_mg_prendre() to service_role;

insert into public.affiches_mg (cle, image, titre, legende, valide_le) values
  ('boulangerie', 'https://makcisscapital.com/affiches/mg-boulangerie.jpg', 'Il est parfait. Qui le sait ?', E'Ton croissant est parfait. Mais le soir, quand on cherche une boulangerie sur son téléphone, est-ce qu’on te trouve ?\n\nUn site simple : tes prix, tes horaires, ton adresse. Dès 114 €, un seul paiement, 12 mois en ligne compris. Tu l’essaies 7 jours avant de payer.\n\n👉 makcisscapital.com\n\n(Photo créée avec une IA.)\n\n#boulangerie #petitcommerce #commerçant #makcisscapital', now()),
  ('beignets', 'https://makcisscapital.com/affiches/mg-beignets.jpg', 'Une photo. Un prix. Une affiche.', E'Une bonne affiche dit une seule chose : quoi, combien, où.\n\nChoisis la tienne, mets ton nom, ton prix et ta photo. Tu la vois avant de payer. Dès 14 €.\n\n👉 makcisscapital.com\n\n(Photo créée avec une IA.)\n\n#affiche #petitcommerce #commerçant #makcisscapital', now()),
  ('salon', 'https://makcisscapital.com/affiches/mg-salon.jpg', 'Elle est libre à 15 h. Qui le sait ?', E'Une place vide, c’est un client qui ne savait pas.\n\nAvec ce site, tes clients choisissent leur heure tout seuls, même quand ton salon est fermé. 290 €, une seule fois, 12 mois en ligne compris.\n\n👉 makcisscapital.com\n\n(Photo créée avec une IA.)\n\n#coiffure #salondecoiffure #petitcommerce #makcisscapital', now())
on conflict (cle) do nothing;

select cron.schedule('affiches-mg', '4,34 * * * *', $c$ select net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/affiches-mg', headers := jsonb_build_object('Content-Type','application/json','x-makciss-secret',(select valeur from prive_config where cle='push_secret')), body := '{}'::jsonb, timeout_milliseconds := 90000) where affiche_mg_suivante() is not null or exists (select 1 from affiches_mg where statut = 'rappel' and envoye_le > now() - interval '3 days') $c$);
