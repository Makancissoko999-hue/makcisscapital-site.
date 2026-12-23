-- Liaison site <-> vitrine TikTok : lien direct par produit, contrôle, et du travail pour les agents en réserve.
-- L'achat, le paiement et la livraison d'un produit TikTok se font chez TikTok : aucun agent ne commande à la place du client.
create table if not exists vitrine_tiktok (produit_id uuid primary key references produits_partenaires(id) on delete cascade, ref text unique, vendeur text, commission numeric, stock integer, vu_le timestamptz not null default now(), lien_le timestamptz);
alter table vitrine_tiktok enable row level security;
revoke all on vitrine_tiktok from anon, authenticated;
insert into vitrine_tiktok (produit_id, ref, vendeur, commission, stock, vu_le)
select p.id, substr(p.ref_externe, 8), substring(p.description from '^Vendu par (.*?) sur TikTok'), x.c, x.s, p.importe_le from produits_partenaires p left join (values
 ('1729509827399293432',10.38,594),('1729858647098498023',5.30,29),('1729641971576248373',4.64,11700),('1729767827802266599',4.12,377),('1729852563142056901',4.40,3100),('1729902523030739685',4.72,4800),('1729876407168440392',4.29,25700),('1729480071013112778',3.49,null),('1729918009032808467',3.00,null),('1729520202862402227',4.40,null),('1729650766125177276',7.06,null),('1729864385656625906',5.70,null),('1729865231244696202',31.50,null),('1729813018555030349',41.60,null),('1729833636998453249',22.08,null),('1729833616520550508',27.28,null),
 ('1729658834976282726',2.07,7500),('1729747429493676134',2.79,440),('1729639569301805158',4.61,980),('1729727999971203331',3.90,293900),('1729884913249130632',4.24,500),('1729653031822072067',4.60,47600),('1729870017219106913',7.84,44),('1729506401698159096',10.38,1500)) x(r,c,s) on x.r = substr(p.ref_externe, 8)
where p.ref_externe like 'tiktok-%' on conflict do nothing;

create or replace function public.vitrine_tiktok_tableau() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
 return jsonb_build_object('agent', (select resultat from prive_agents where nom = 'Agent Vitrine TikTok'), 'produits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'titre', p.titre, 'image', p.image, 'prix', p.prix, 'devise', p.devise, 'statut', p.statut, 'vendeur', v.vendeur, 'commission', v.commission, 'stock', v.stock, 'vu_le', v.vu_le, 'direct', v.lien_le is not null) order by (v.lien_le is not null), v.commission desc nulls last, p.titre), '[]') from vitrine_tiktok v join produits_partenaires p on p.id = v.produit_id)); end $f$;

create or replace function public.vitrine_tiktok_lien_net(p text) returns text language plpgsql immutable set search_path to 'public' as $f$
declare l text := substring(coalesce(p, '') from 'https://[^\s"''<>]+'); begin
 if l is null or l !~* '^https://([a-z0-9-]+\.)?tiktok\.com/.+' then raise exception 'Collez le lien copié dans TikTok : il commence par https:// et contient tiktok.com'; end if;
 if l ~* '^https://(www\.)?tiktok\.com/@[^/]+/?(\?.*)?$' then raise exception 'C’est le lien d’un profil. Ouvrez le produit, puis Partager, puis Copier le lien.'; end if;
 if l ~* '/video/' then raise exception 'C’est le lien d’une vidéo. Il faut le lien du produit.'; end if;
 return left(l, 900); end $f$;

create or replace function public.vitrine_tiktok_lien(p_id uuid, p_lien text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare l text; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
 l := vitrine_tiktok_lien_net(p_lien);
 if exists (select 1 from vitrine_tiktok v join produits_partenaires p on p.id = v.produit_id where p.lien = l and p.id <> p_id) then raise exception 'Ce lien est déjà celui d’un autre produit'; end if;
 update vitrine_tiktok set lien_le = now() where produit_id = p_id; if not found then raise exception 'Produit introuvable'; end if;
 update produits_partenaires set lien = l, maj_le = now() where id = p_id; end $f$;

-- Le fondateur a revu le prix, la commission et le stock chez TikTok
create or replace function public.vitrine_tiktok_revoir(p_id uuid, p_prix numeric, p_commission numeric, p_stock integer) returns void language plpgsql security definer set search_path to 'public' as $f$
declare vd text; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
 if coalesce(p_prix, 0) <= 0 then raise exception 'Écrivez le prix vu sur TikTok'; end if;
 if coalesce(p_stock, 0) < 5 then raise exception 'Moins de 5 en stock : touchez plutôt Retirer'; end if;
 update vitrine_tiktok set commission = coalesce(p_commission, commission), stock = p_stock, vu_le = now() where produit_id = p_id returning vendeur into vd; if not found then raise exception 'Produit introuvable'; end if;
 update produits_partenaires set prix = p_prix, importe_le = now(), maj_le = now(), statut = 'publie', retire_par_agent = false, description = 'Vendu par ' || coalesce(vd, 'le vendeur') || ' sur TikTok Shop. Prix vu le ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM/YYYY') || ' : le prix final est celui de TikTok.' where id = p_id; end $f$;

create or replace function public.vitrine_tiktok_retirer(p_id uuid) returns void language plpgsql security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
 update produits_partenaires set statut = 'retire', maj_le = now() where id = p_id and exists (select 1 from vitrine_tiktok where produit_id = p_id); end $f$;

create or replace function public.vitrine_tiktok_ajouter(p jsonb) returns uuid language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare l text; i uuid; v partenaires_vente; t text := btrim(coalesce(p->>'titre', '')); vd text := btrim(coalesce(p->>'vendeur', '')); px numeric := nullif(p->>'prix', '')::numeric; co numeric := nullif(p->>'commission', '')::numeric; st int := nullif(p->>'stock', '')::int; begin
 if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
 l := vitrine_tiktok_lien_net(p->>'lien');
 if length(t) < 5 or length(vd) < 2 then raise exception 'Écrivez le nom du produit et le nom du vendeur'; end if;
 if coalesce(px, 0) <= 0 then raise exception 'Écrivez le prix vu sur TikTok'; end if;
 if coalesce(st, 0) < 10 then raise exception 'Refusé par le contrôle : il faut au moins 10 en stock'; end if;
 if coalesce(co, 0) < 1 then raise exception 'Refusé par le contrôle : la commission est sous 1 €'; end if;
 if co > px then raise exception 'La commission ne peut pas dépasser le prix'; end if;
 if coalesce(p->>'image', '') !~ '^https://' then raise exception 'Ajoutez la photo du produit'; end if;
 if t ~* '\m(arme|pistolet|couteau|cigarette|vape|puff|tabac|alcool|cbd|médicament|medicament|minceur|perte de poids|nad|peptide|réplique|replica|contrefa)' then raise exception 'Refusé par le contrôle : ce type de produit est risqué ou interdit en publicité'; end if;
 if exists (select 1 from produits_partenaires x join vitrine_tiktok y on y.produit_id = x.id where x.lien = l or (x.statut = 'publie' and y.vendeur = vd and similarity(lower(x.titre), lower(t)) > 0.8)) then raise exception 'Ce produit est déjà sur votre site'; end if;
 select * into v from partenaires_vente where reseau_id = 'tiktok-vitrine';
 insert into produits_partenaires (partenaire_id, partenaire_nom, ref_externe, titre, description, image, prix, devise, lien, categorie, statut, pays)
 values (v.id, v.nom, 'tiktok-l-' || md5(l), left(t, 120), 'Vendu par ' || left(vd, 60) || ' sur TikTok Shop. Prix vu le ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM/YYYY') || ' : le prix final est celui de TikTok.', p->>'image', px, 'EUR', l, nullif(p->>'categorie', ''), 'publie', array['Espagne']) returning id into i;
 insert into vitrine_tiktok (produit_id, ref, vendeur, commission, stock, lien_le) values (i, 'l-' || md5(l), left(vd, 60), co, st, now()); return i; end $f$;

-- L'agent : retire ce qui manque de stock, remet le lien du profil quand le lien direct a plus de 90 jours, prévient une fois par jour
create or replace function public.agent_vitrine_tiktok() returns void language plpgsql security definer set search_path to 'public' as $f$
declare n int; d int; vieux int; r int; e int; begin if agents_arretes() then return; end if;
 update produits_partenaires p set statut = 'retire', retire_par_agent = true from vitrine_tiktok v where v.produit_id = p.id and p.statut = 'publie' and v.stock < 5; get diagnostics r = row_count;
 with x as (update vitrine_tiktok set lien_le = null where lien_le < now() - interval '90 days' returning produit_id) update produits_partenaires p set lien = 'https://www.tiktok.com/@makcisscapital01' from x where p.id = x.produit_id; get diagnostics e = row_count;
 select count(*), count(*) filter (where v.lien_le is not null), count(*) filter (where p.importe_le < now() - interval '7 days') into n, d, vieux from vitrine_tiktok v join produits_partenaires p on p.id = v.produit_id where p.statut = 'publie';
 if vieux > 0 and not exists (select 1 from prive_config where cle = 'vitrine_rappel' and valeur = current_date::text) then
  insert into prive_config (cle, valeur) values ('vitrine_rappel', current_date::text) on conflict (cle) do update set valeur = excluded.valeur;
  perform notifier_fondateurs('produit', 'Prix TikTok à revoir', vieux || ' produit(s) de votre vitrine n’ont pas été revus depuis 7 jours. Sans contrôle, ils quittent le site au bout de 10 jours.', '#prive/vitrine'); end if;
 perform agent_passage('vitrine_tiktok', n || ' produit(s) sur le site · ' || d || ' avec lien direct · ' || (n - d) || ' passent par votre profil' || case when vieux > 0 then ' · ' || vieux || ' prix à revoir' else '' end || case when r > 0 then ' · ' || r || ' retiré(s), plus de stock' else '' end || case when e > 0 then ' · ' || e || ' lien(s) expiré(s)' else '' end); end $f$;
insert into prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('vitrine_tiktok', 'Agent Vitrine TikTok', 'Relier la vitrine TikTok et le site', 'Toutes les 30 minutes, il vérifie chaque produit de la vitrine affiché sur le site : lien direct, prix revu, stock. Il retire ce qui n’est plus sûr et prévient quand un prix est à revoir.', array['Acheter à la place d’un client','Se connecter à TikTok','Inventer un prix ou un stock','Compter une vente TikTok sans preuve'], 1, 'base', 'toutes les 30 minutes', 74, 'Ventes') on conflict (code) do nothing;
select cron.schedule('agent-vitrine-tiktok', '22,52 * * * *', 'select public.agent_vitrine_tiktok()');

-- Six rayons de plus pour les chercheurs de tendances (stocks européens du fournisseur CJ)
insert into rayons_recherche (rayon, mot_fr, mot_en) values
('Voyage','sac cabine','cabin travel bag'),('Voyage','cubes de rangement valise','packing cubes'),('Voyage','coussin de voyage','travel pillow'),('Voyage','trousse de toilette','toiletry bag'),('Voyage','étiquette bagage','luggage tag'),('Voyage','sac banane','waist bag'),
('Vélo','support vélo','bike stand'),('Vélo','housse de vélo','bicycle cover'),('Vélo','selle de vélo','bicycle saddle'),('Vélo','antivol vélo','bike lock'),('Vélo','panier vélo','bicycle basket'),('Vélo','gants vélo','cycling gloves'),
('Camping','chaise pliante','folding camping chair'),('Camping','table pliante','folding table'),('Camping','sac de couchage','sleeping bag'),('Camping','bâche','tarpaulin'),('Camping','matelas gonflable','sleeping pad'),('Camping','tapis de pique-nique','picnic blanket'),
('Musculation','barre de traction','pull up bar'),('Musculation','roue abdominale','ab roller'),('Musculation','haltères','dumbbell set'),('Musculation','corde à sauter','jump rope'),('Musculation','rouleau de massage','foam roller'),('Musculation','gants de sport','workout gloves'),
('Loisirs créatifs','boîte à couture','sewing kit'),('Loisirs créatifs','toile à peindre','canvas painting'),('Loisirs créatifs','chevalet','easel'),('Loisirs créatifs','pinceaux','paint brush set'),('Loisirs créatifs','broderie','embroidery kit'),('Loisirs créatifs','boîte à bijoux','jewelry box'),
('Rangement','étagère murale','wall shelf'),('Rangement','panier de rangement','storage basket'),('Rangement','organisateur suspendu','hanging organizer'),('Rangement','chariot à roulettes','rolling cart'),('Rangement','porte-manteau','coat rack'),('Rangement','boîte à chaussures','shoe storage box') on conflict (mot_en) do nothing;

create or replace function public.travail_tiktok() returns table(cle text, dept text, prio numeric, nom text, specialite text, mission text, jour text, semaine text, outils text[], indicateur text, etat text, resultat text, mesure numeric, passage timestamptz) language sql stable security definer set search_path to 'public' as $f$
 select 'tkv:' || p.id, 'contenu', 45::numeric, left('Veilleur vitrine · ' || p.titre, 120), 'Vitrine TikTok', 'Vérifier que la photo, le prix et le vendeur de ce produit TikTok sont justes sur le site.', 'Fiche juste', 'Aucun prix trop ancien', array['Vitrine TikTok','Site'], 'Prix à jour', case when p.importe_le < now() - interval '7 days' or p.image is null then 'alerte' else 'actif' end, case when p.image is null then 'Photo manquante' when p.importe_le < now() - interval '7 days' then 'Prix à revoir sur TikTok' else 'Prix vu le ' || to_char(p.importe_le at time zone 'Europe/Madrid', 'DD/MM') || ' : ' || p.prix || ' €' end, 0::numeric, now() from vitrine_tiktok v join produits_partenaires p on p.id = v.produit_id where p.statut = 'publie'
 union all select 'tka:' || p.id, 'client', 30 + coalesce(v.commission, 0), left('Guide d’achat TikTok · ' || p.titre, 120), 'Chemin d’achat', 'Vérifier que le client arrive au bon endroit pour acheter ce produit.', 'Chemin d’achat ouvert', 'Lien direct vers le produit', array['Site','Vitrine TikTok'], 'Lien direct', 'actif', case when v.lien_le is not null then 'Le client arrive directement sur le produit' else 'Le client arrive sur votre profil. Lien direct à coller.' end, case when v.lien_le is not null then 1 else 0 end, now() from vitrine_tiktok v join produits_partenaires p on p.id = v.produit_id where p.statut = 'publie'
 union all select 'tkc:' || p.id, 'finance', 15 + v.commission, left('Analyste commission · ' || p.titre, 120), 'Commission TikTok', 'Calculer ce que TikTok annonce pour chaque vente de ce produit.', 'Commission connue', 'Garder les plus rentables', array['Vitrine TikTok'], 'Commission en euros', 'actif', 'Prix ' || p.prix || ' € · commission annoncée ' || v.commission || ' € (' || round(100 * v.commission / nullif(p.prix, 0), 1) || ' %)', v.commission, now() from vitrine_tiktok v join produits_partenaires p on p.id = v.produit_id where p.statut = 'publie' and v.commission is not null
 union all select 'tkr:' || r.rayon, 'innovation', 18::numeric, 'Chercheur de produits · ' || r.rayon, r.rayon, 'Chercher chez le fournisseur des produits de ce rayon stockés en Europe.', 'Un mot recherché', 'Un produit accepté', array['Fournisseur CJ'], 'Produits trouvés', 'actif', sum(r.passages) || ' recherche(s) faite(s) · ' || (select count(*) from cj_produits c where exists (select 1 from rayons_recherche z where z.rayon = r.rayon and c.titre_original ilike '%' || z.mot_en || '%')) || ' produit(s) étudié(s)', (select count(*) from cj_produits c where exists (select 1 from rayons_recherche z where z.rayon = r.rayon and c.titre_original ilike '%' || z.mot_en || '%')), max(r.dernier_le) from rayons_recherche r where r.actif group by r.rayon $f$;
do $d$ declare s text; begin
 s := pg_get_functiondef('travail_reel'::regproc); if s !~ 'travail_tiktok' then execute replace(s, 'union all select * from travail_occasions()', 'union all select * from travail_occasions() union all select * from travail_tiktok()'); end if;
 -- Jusqu'à 100 publications par jour, toujours après tous les contrôles (stock, marge, photo, textes, doublons)
 s := pg_get_functiondef('agent_publieur'::regproc); execute replace(s, '^\d{1,2}$', '^\d{1,3}$');
 s := pg_get_functiondef('cj_idees'::regproc); if s !~ 'p_max := ' then execute replace(s, 'm text[]; begin', 'm text[]; begin p_max := greatest(p_max, 4);'); end if;
 s := pg_get_functiondef('cj_a_verifier'::regproc); execute replace(s, 'limit 10', 'limit 12'); end $d$;
update prive_config set valeur = '100' where cle = 'publication_par_jour';
update prive_config set valeur = '400' where cle = 'publication_max';
select cron.schedule('agent-cj', '20 * * * *', 'select public.lancer_cj()');
select cron.schedule('agent-publieur', '26,56 * * * *', 'select public.agent_publieur() from generate_series(1, 4)');

revoke all on function vitrine_tiktok_tableau(), vitrine_tiktok_lien_net(text), vitrine_tiktok_lien(uuid, text), vitrine_tiktok_revoir(uuid, numeric, numeric, integer), vitrine_tiktok_retirer(uuid), vitrine_tiktok_ajouter(jsonb), agent_vitrine_tiktok(), travail_tiktok() from public, anon, authenticated;
grant execute on function vitrine_tiktok_tableau(), vitrine_tiktok_lien(uuid, text), vitrine_tiktok_revoir(uuid, numeric, numeric, integer), vitrine_tiktok_retirer(uuid), vitrine_tiktok_ajouter(jsonb) to authenticated;
