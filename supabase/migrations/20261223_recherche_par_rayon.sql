create table if not exists public.rayons_recherche (id serial primary key, rayon text not null, mot_fr text not null, mot_en text not null unique, passages int not null default 0, dernier_le timestamptz, actif boolean not null default true);
alter table public.rayons_recherche enable row level security; revoke all on public.rayons_recherche from anon, authenticated;
insert into public.rayons_recherche (rayon, mot_fr, mot_en) values
('Cuisine','Moules à gâteau','baking mold'),('Cuisine','Boîtes de conservation','food storage container'),('Cuisine','Égouttoir à vaisselle','dish drying rack'),('Cuisine','Bols et saladiers','mixing bowl'),('Cuisine','Théières et carafes','glass teapot'),('Cuisine','Range-épices','spice rack'),
('Salle de bain','Rideaux de douche','shower curtain'),('Salle de bain','Étagères de douche','shower caddy'),('Salle de bain','Porte-savon','soap dish'),('Salle de bain','Tapis de bain','bath mat'),('Salle de bain','Panier à linge','laundry basket'),('Salle de bain','Porte-serviettes','towel rack'),
('Chambre et linge','Housses de couette','duvet cover'),('Chambre et linge','Coussins','cushion cover'),('Chambre et linge','Plaids','throw blanket'),('Chambre et linge','Cintres','clothes hanger'),('Chambre et linge','Rideaux','window curtain'),('Chambre et linge','Range-chaussures','shoe rack'),
('Décoration','Vases','ceramic vase'),('Décoration','Miroirs','wall mirror'),('Décoration','Horloges','wall clock'),('Décoration','Cadres photo','photo frame'),('Décoration','Tapis','area rug'),('Décoration','Fleurs artificielles','artificial flowers'),
('Jardin','Pots de fleurs','flower pot'),('Jardin','Arrosoirs','watering can'),('Jardin','Outils de jardin','garden hand tools'),('Jardin','Tuyaux d’arrosage','garden hose'),('Jardin','Serres et bâches','greenhouse cover'),('Jardin','Mobilier de jardin','garden chair'),
('Bricolage','Clés et douilles','socket wrench set'),('Bricolage','Mètres et niveaux','spirit level'),('Bricolage','Boîtes à outils','tool box'),('Bricolage','Serre-joints','clamp set'),('Bricolage','Crochets et fixations','wall hooks'),('Bricolage','Échelles et marchepieds','step stool'),
('Sacs et bagages','Sacs à dos','backpack'),('Sacs et bagages','Sacs de sport','duffel bag'),('Sacs et bagages','Sacs à main','handbag'),('Sacs et bagages','Portefeuilles','wallet'),('Sacs et bagages','Valises','suitcase'),('Sacs et bagages','Trousses','pouch organizer'),
('Vêtements','Vestes','jacket'),('Vêtements','Pulls','sweater'),('Vêtements','Tabliers','kitchen apron'),('Vêtements','Bonnets et écharpes','scarf hat'),('Vêtements','Chaussettes','socks'),('Vêtements','Chaussons','slippers'),
('Sport et plein air','Tapis de yoga','yoga mat'),('Sport et plein air','Haltères et bandes','resistance band'),('Sport et plein air','Camping','camping tent'),('Sport et plein air','Hamacs','hammock'),('Sport et plein air','Vélo','bicycle bag'),('Sport et plein air','Gourdes','water bottle'),
('Animaux','Lits pour chien','dog bed'),('Animaux','Arbres à chat','cat scratching post'),('Animaux','Gamelles','pet bowl'),('Animaux','Laisses','dog leash'),('Animaux','Transport','pet carrier'),('Animaux','Brosses','pet brush'),
('Auto','Housses de siège','car seat cover'),('Auto','Organisateur de coffre','trunk organizer'),('Auto','Tapis de voiture','car floor mat'),('Auto','Pare-soleil','car sunshade'),('Auto','Bâches','car cover'),('Auto','Balai essuie-glace','wiper blade'),
('Bureau','Supports d’ordinateur','laptop stand'),('Bureau','Range-documents','document organizer'),('Bureau','Tapis de souris','desk mat'),('Bureau','Tableaux blancs','whiteboard'),('Bureau','Chaises de bureau','office chair cushion'),('Bureau','Rangement de tiroir','drawer organizer') on conflict (mot_en) do nothing;

create or replace function public.cj_idees(p_max integer) returns text[] language plpgsql security definer set search_path to 'public' as $function$
declare l text[]; m text[]; begin
  select array_agg(mot) into l from (select mot from (select lower(mot) mot, 1 rang, 1000 nb from besoins where statut in ('nouveau','en_recherche') union all select mot, 2, sum(nb)::int from recherches where jour > current_date - 14 and trouves = 0 group by mot having sum(nb) >= 2) q
    where not exists (select 1 from cj_idees_faites f where f.mot = q.mot and f.le > now() - interval '3 days') group by mot order by min(rang), max(nb) desc limit least(p_max, 3)) z;
  insert into cj_idees_faites (mot) select unnest(l) on conflict (mot) do update set le = now(); l := coalesce(l, '{}');
  -- Sinon chaque rayon à son tour : le rayon le moins servi d'abord, puis son mot le plus ancien
  with choix as (select id from (select r.id, r.rayon, r.dernier_le, row_number() over (partition by r.rayon order by r.dernier_le nulls first, r.id) k, max(r.dernier_le) over (partition by r.rayon) servi from rayons_recherche r where r.actif) x where k = 1 order by servi nulls first, id limit greatest(p_max - cardinality(l), 0)),
    u as (update rayons_recherche r set dernier_le = now(), passages = passages + 1 from choix where r.id = choix.id returning r.mot_en) select array_agg(mot_en) into m from u;
  return l || coalesce(m, '{}'); end $function$;

create or replace function public.cj_a_juger(p_max integer) returns jsonb language sql stable security definer set search_path to 'public' as $function$
  -- Les quasi-doublons d'un produit déjà en vente, accepté ou refusé n'usent plus l'IA. On sert d'abord les catégories les moins fournies.
  with a as (select c.*, row_number() over (partition by left(regexp_replace(lower(c.titre_original), '[^a-z]', '', 'g'), 22) order by coalesce(c.listes, 0) desc, c.trouve_le) k from cj_produits c where c.statut = 'propose' and c.verdict is null and cardinality(c.photos) > 0 and c.juge_essais < 4 and c.stock >= 20 and (c.destination = 'ES' or pays_payable(array['France']))
      and not exists (select 1 from cj_produits y where y.pid <> c.pid and (y.statut = 'publie' or y.verdict is not null) and extensions.similarity(lower(y.titre_original), lower(c.titre_original)) > 0.5))
  select coalesce(jsonb_agg(jsonb_build_object('pid', x.pid, 'vid', x.vid, 'titre_original', x.titre_original, 'variante', x.variante, 'entrepot', x.entrepot, 'photos', x.photos)), '[]') from (select a.* from a where a.k = 1 order by a.juge_essais, (select count(*) from cj_produits p where p.statut = 'publie' and p.categorie = a.categorie), coalesce(a.listes, 0) desc, a.trouve_le limit least(p_max, 8)) x $function$;

do $m$ declare d text; begin
  d := pg_get_functiondef('public.agent_publieur()'::regprocedure);
  if position('destination = ''FR''' in d) = 0 then
    if position('and destination = ''ES'' and pays_payable(array[''Espagne''])' in d) = 0 or position('''Livraison comprise vers : Espagne''' in d) = 0 or position('least(c.stock, 50), array[''Espagne''], c.photos' in d) = 0 then raise exception 'ancre publieur'; end if;
    d := replace(d, 'and destination = ''ES'' and pays_payable(array[''Espagne''])', 'and (destination = ''ES'' or (destination = ''FR'' and pays_payable(array[''France''])))');
    d := replace(d, '''Livraison comprise vers : Espagne''', '''Livraison comprise vers : '' || case c.destination when ''FR'' then ''France'' else ''Espagne'' end');
    d := replace(d, 'least(c.stock, 50), array[''Espagne''], c.photos', 'least(c.stock, 50), array[case c.destination when ''FR'' then ''France'' else ''Espagne'' end], c.photos'); execute d; end if;
  d := pg_get_functiondef('public.chaine_fondateur()'::regprocedure);
  if position('''rayons''' in d) = 0 then if position('    ''journal'', (select' in d) = 0 then raise exception 'ancre chaine'; end if;
    execute replace(d, '    ''journal'', (select', '    ''rayons'', (select jsonb_agg(to_jsonb(y) order by y.rayon) from (select rayon, count(*) missions, count(*) filter (where dernier_le is not null) faites, sum(passages) passages, max(dernier_le) dernier, string_agg(mot_fr, '', '' order by id) mots from rayons_recherche where actif group by rayon) y),
    ''journal'', (select'); end if;
end $m$;
insert into prive_config (cle, valeur) values ('publication_par_jour', '8') on conflict (cle) do update set valeur = '8';
revoke all on function public.cj_idees(int), public.cj_a_juger(int) from public, anon, authenticated; grant execute on function public.cj_idees(int), public.cj_a_juger(int) to service_role;
