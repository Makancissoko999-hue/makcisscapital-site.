-- Le bon rayon pour chaque achat public.
-- Le code officiel « 34 » mélange voitures, trains, bateaux, avions et panneaux : un vendeur de pièces auto recevait des barrages flottants.
-- Chaque avis européen porte son vrai type de produit dans son titre (« Pays – Type – Détail ») : on le lit.
-- Armes et matériel de guerre : plus aucun rayon, donc plus montrés ni envoyés par email. Rien n'est effacé.
create or replace function public.radar_secteur(p_titre text, p_secteur text) returns text language sql immutable set search_path = public as $f$
  select case
    when l is null then p_secteur
    when l ~* '^(armes|munitions|pièces pour armes|véhicules (militaires|blindés)|navires de guerre|pièces pour navires de guerre|équipements? militaire|explosifs|missiles|chars)' then null
    when l ~* '(ferroviaire|chemins? de fer|voies ferrées|locomotive|matériel roulant|tramway|^traverses|^rails)' then 'Machines et équipements'
    when l ~* '(navire|bateau|vedettes|ferry|canots|maritime|flottante|accostage|bouées|aéronef|aérien|avions|hélicoptère|spationef|aéroport|ballons, dirigeables|balisage de piste|bagages|simulateurs)' then 'Machines et équipements'
    when l ~* '^(équipements? médica|consommables médic|appareils et instruments médic|matériels médic|gaze à usage|lentilles intra|dispositifs de stérilis|verrerie de labo|appareils respiratoires|instruments de mesure|matériel de mesure|machines et appareils d.essai)' then 'Machines et équipements'
    when l ~* '^(huile diesel|huiles lubrifiantes|gasoil|carburant|combustible|cartes pour l.achat de carburant)' then 'Machines et équipements'
    when l ~* '(éclairage public|éclairage de tunnel|lampes d.éclairage|réverbère|feux de circulation|contrôle de la circulation|surveillance de la circulation|contrôle de la vitesse|péage)' then 'Électronique'
    when l ~* '(signalisation|marquage routier|mobilier (urbain|routier)|barrières de sécurité|clôture|^balises|fléchage|sel de déneigement|^équipement routier|conteneurs et poubelles|commande et de contrôle, de sécurité)' then 'Matériaux de construction'
    when l ~* '(sacs et sachets à ordures|instruments de musique)' then 'Maison et mobilier'
    when l ~* '^aliments (pour animaux|prêts à l.emploi pour animaux)' then 'Agriculture et matières premières'
    else p_secteur end
  from (select nullif(split_part(coalesce(p_titre, ''), ' – ', 2), '') l) x $f$;
revoke all on function public.radar_secteur(text, text) from public, anon, authenticated;

create or replace function public.radar_bon_rayon() returns trigger language plpgsql set search_path = public as $f$
begin
  if new.id like 'ted-%' then new.secteur := radar_secteur(coalesce(new.titre_original, new.titre), new.secteur); new.categorie := coalesce(new.secteur, 'Réservé'); end if;
  return new;
end $f$;
revoke all on function public.radar_bon_rayon() from public, anon, authenticated;
drop trigger if exists radar_secteur on public.prive_radar;
create trigger radar_secteur before insert or update of titre, secteur, categorie on public.prive_radar for each row execute function public.radar_bon_rayon();

update public.prive_radar set secteur = secteur where id like 'ted-%' and secteur is distinct from radar_secteur(coalesce(titre_original, titre), secteur);

-- « alarme » n'est pas une arme, « droguerie » n'est pas une drogue : on lit les mots entiers, avec ou sans accent, dans la demande et ses détails.
create or replace function public.produit_refuse(p_texte text) returns boolean language sql stable set search_path = public as $f$
  select regexp_replace(lower(extensions.unaccent(coalesce(p_texte, ''))), '\mpistolets? (a|de) (colle|peinture|eau|bulles|massage|clous|air chaud|arrosage)\M', ' ', 'g')
    ~ '\m(armes?|munitions?|fusils?|pistolets?|explosifs?|drogues?|cannabis|cocaine|tabac|cigarettes?|medicaments?|faux papiers|contrefacons?|ivoire|weapons?|guns?|drugs?|tobacco|armas?|drogas?|tabaco|medicamentos?)\M' $f$;
revoke all on function public.produit_refuse(text) from public, anon, authenticated;
do $m$
declare d text := pg_get_functiondef('public.deposer_besoin(jsonb)'::regprocedure);
  a text := $a$m ~* '(arme|munition|drogue|cannabis|cocaïne|médicament|faux papiers|contrefaçon|explosif)'$a$;
begin
  if position(a in d) > 0 then execute replace(d, a, $b$produit_refuse(m || ' ' || coalesce(p->>'details', ''))$b$);
  elsif position('produit_refuse(' in d) = 0 then raise exception 'deposer_besoin a changé : à relire'; end if;
end $m$;
select public.agent_radars_vip();
