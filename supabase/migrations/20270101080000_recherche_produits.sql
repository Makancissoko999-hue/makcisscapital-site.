-- Une seule recherche de produits, dans les trois langues et sans accents : « savon pour les mains » trouve le savon, plus une crème.
create or replace function public.chercher_produits(p_mot text, p_langue text default 'fr', p_souple boolean default false, p_max integer default 5) returns jsonb
language sql stable security definer set search_path = public, extensions as $f$
  -- mots que les gens écrivent autrement que nos fiches
  with phrase as (select regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      unaccent(regexp_replace(lower(left(coalesce(p_mot, ''), 300)), '\mthés?\M', 'infusion', 'g')),
      '\mshampoings?\M', 'shampooing', 'g'), '\m(dentifrices?|toothpaste)\M', 'dentaire', 'g'), '\mperfumes?\M', 'parfum', 'g'), '\m(protection solaire|protector(a|es)? solar(es)?|proteccion solar|sunscreen|sun ?cream)\M', 'solaire', 'g'), '\m(complements? alimentaires?|complementos? alimenticios?|supplements?)\M', 'nutrition', 'g') t),
  mots as (
    select distinct case when length(x) > 3 then regexp_replace(x, '(es|s|x)$', '') else x end m
    from phrase, regexp_split_to_table(phrase.t, '[^[:alnum:]]+') x
    where length(x) >= 3 and x <> all (string_to_array('les,des,une,pour,avec,sans,par,sur,dans,mon,mes,ton,tes,son,ses,vos,nos,votre,notre,qui,que,est,sont,pas,plus,cher,chere,moins,bon,bonne,bien,tout,tous,cherche,chercher,recherche,besoin,veux,voudrais,voudrai,aimerais,acheter,achat,commander,prix,combien,coute,avez,vous,nous,je,bonjour,bonsoir,salut,merci,svp,produit,produits,quel,quelle,comment,cela,cette,ces,los,las,una,unos,unas,para,con,sin,por,mis,sus,hola,buenas,gracias,quiero,quisiera,busco,buscar,necesito,comprar,pedir,precio,cuanto,cuesta,tiene,tienes,tienen,producto,productos,barato,como,esto,este,esta,the,and,for,with,without,you,your,our,have,has,hello,please,thanks,thank,want,need,looking,search,buy,order,price,how,much,product,products,cheap,this,that,what,are,can,about,makciss', ','))
    limit 12),
  tous as (
    select id, titre, titre t_fr, null::text t_es, null::text t_en, prix, devise, 'https://makcisscapital.com/produit.html?id=' || id lien, null::text partenaire_nom, concat_ws(' ', titre, categorie) nom, coalesce(description, '') des from produits where statut = 'publie'
    union all
    select p.id, p.titre, p.titre_fr, p.titre_es, p.titre_en, p.prix, p.devise, p.lien, p.partenaire_nom, concat_ws(' ', p.titre, p.titre_fr, p.titre_es, p.titre_en, p.categorie), concat_ws(' ', p.description, p.description_es, p.description_en)
    from produits_partenaires p where p.statut = 'publie' and p.complet),
  textes as (select t.*, ' ' || regexp_replace(lower(unaccent(nom)), '[^[:alnum:]]+', ' ', 'g') tn, ' ' || regexp_replace(lower(unaccent(des)), '[^[:alnum:]]+', ' ', 'g') td from tous t),
  -- un mot rare (« solaire ») compte plus qu'un mot courant (« crème »)
  poids as (select m, count(t.id) n, ln(1 + (select count(*) from textes)::numeric / greatest(count(t.id), 1)) p from mots left join textes t on strpos(t.tn, ' ' || m) > 0 or strpos(t.td, ' ' || m) > 0 group by m),
  utiles as (select * from poids where n > 0 or not p_souple),
  notes as (select t.*, (select sum(case when strpos(t.tn, ' ' || u.m) > 0 then u.p when strpos(t.td, ' ' || u.m) > 0 then u.p * 0.5 else 0 end) from utiles u) note from textes t),
  bons as (select * from notes where note >= 0.6 * (select sum(p) from utiles) order by note desc, prix limit least(greatest(p_max, 1), 10))
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titre', coalesce(case p_langue when 'es' then t_es when 'en' then t_en else t_fr end, titre), 'prix', prix, 'devise', devise, 'lien', lien, 'partenaire_nom', partenaire_nom) order by note desc, prix), '[]') from bons $f$;
revoke all on function public.chercher_produits(text, text, boolean, integer) from public;
grant execute on function public.chercher_produits(text, text, boolean, integer) to anon, authenticated, service_role;

create or replace function public.produits_pour_besoin(p_mot text) returns jsonb language sql stable security definer set search_path = public as $f$ select chercher_produits(p_mot, 'fr', false, 5) $f$;

-- Le rayon suit d'abord la catégorie du partenaire : déodorant, savon, solaire et nutrition n'étaient rangés nulle part.
create or replace function public.rayon_partenaire(p_titre text, p_categorie text) returns text language sql immutable set search_path = public as $f$
  select case when p_categorie in ('Appareils beauté', 'Cheveux', 'Déodorant', 'Douche', 'Hygiène dentaire', 'Lèvres', 'Mains', 'Maquillage', 'Parfum', 'Pieds', 'Rasage', 'Soin corps', 'Soin visage', 'Soin visage & corps', 'Solaire') then 'Cosmétiques et beauté'
    when p_categorie = 'Nutrition' then 'Agroalimentaire' when p_categorie = 'Maison' then 'Maison et mobilier'
    else rayon_de(p_titre || ' ' || coalesce(p_categorie, '')) end $f$;
create or replace function public.produit_partenaire_rayon() returns trigger language plpgsql security definer set search_path = public as $f$ begin
 if tg_op = 'INSERT' or new.titre is distinct from old.titre or new.categorie is distinct from old.categorie or new.rayon is null then new.rayon := rayon_partenaire(new.titre, new.categorie); end if;
 if tg_op = 'INSERT' or new.pays is null then new.pays := coalesce(new.pays, pays_partenaire((select nom from partenaires_vente where id = new.partenaire_id), new.devise)); end if; return new; end $f$;
do $x$ declare d text; begin
  select pg_get_functiondef('public.agent_controle_partenaires()'::regprocedure) into d;
  if strpos(d, 'rayon_de(titre || '' '' || coalesce(categorie, ''''))') = 0 then raise exception 'agent_controle_partenaires a changé'; end if;
  execute replace(d, 'rayon_de(titre || '' '' || coalesce(categorie, ''''))', 'rayon_partenaire(titre, categorie)');
end $x$;
update public.produits_partenaires set rayon = null where statut = 'publie' and rayon is distinct from rayon_partenaire(titre, categorie);
