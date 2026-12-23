-- Vitrine TikTok du fondateur : sélection affichée sur le site et dans l'application.
-- Le lien mène à la vitrine : c'est là que TikTok compte la commission.
insert into partenaires_vente (nom, site, plateforme, statut, commission_pct, accord_preuve, reseau_id)
values ('MAKCISS sur TikTok', 'https://www.tiktok.com/@makcisscapital01', 'tiktok', 'actif', 0,
        'Programme officiel d''affiliation TikTok Shop : produits ajoutés à la vitrine du compte makcisscapital01.', 'tiktok-vitrine')
on conflict (reseau_id) where reseau_id is not null do nothing;

insert into produits_partenaires (partenaire_id, partenaire_nom, ref_externe, titre, description, image, prix, devise, lien, categorie, statut, pays)
select v.id, v.nom, 'tiktok-' || x.ref, x.titre,
       'Vendu par ' || x.vendeur || ' sur TikTok Shop. Prix vu le 23/12/2026 : le prix final est celui de TikTok.',
       'https://makcisscapital.com/assets/vitrine/' || x.ref || '.jpg', x.prix, 'EUR', 'https://www.tiktok.com/@makcisscapital01', x.cat, 'publie', array['Espagne']
from partenaires_vente v, (values
  ('1729658834976282726', 'Treuil électrique VEVOR 510 W avec télécommande', 'VEVOR Store ES', 75.98, 'Bricolage'),
  ('1729747429493676134', 'Presse à chaud VEVOR pour casquettes', 'VEVOR Store ES', 99.97, 'Bricolage'),
  ('1729680383638477193', 'Coffret de tournevis ATuMan 40 en 1', 'ATuMan Store', 39.99, 'Bricolage'),
  ('1729639569301805158', 'Presse à chaud VEVOR 5 en 1', 'VEVOR Store ES', 160.82, 'Bricolage'),
  ('1729727999971203331', 'Lot de 6 polos homme à manches courtes', 'HE WEAR', 45.99, 'Vêtements'),
  ('1729884913249130632', 'Banc de musculation pliable, 7 positions', 'COKEEY', 59.99, 'Sport'),
  ('1729653031822072067', 'Veste d''hiver homme OutdoorKing avec capuche', 'HE WEAR', 52.99, 'Vêtements'),
  ('1729870017219106913', 'Lit rembourré avec lumière LED et sommier', 'Bealife Home', 119.00, 'Maison'),
  ('1729506401698159096', 'Tapis de course pliable et inclinable UMAY', 'Umay ES', 179.99, 'Sport'),
  ('1729869867806136603', 'Parka d''hiver longue pour homme', 'SOAR SKY', 87.99, 'Vêtements'),
  ('1729821175495367138', 'Machine à café BEHOME, 3 adaptateurs de capsules', 'Colella Ricambi', 94.90, 'Maison'),
  ('1729767499321284885', 'Mallette à outils de 232 pièces', 'outlet ocasion', 129.00, 'Bricolage')
) x(ref, titre, vendeur, prix, cat)
where v.reseau_id = 'tiktok-vitrine'
on conflict (partenaire_id, ref_externe) do nothing;

-- L'agent retire la sélection TikTok si personne n'a revérifié les prix depuis 10 jours
create or replace function public.agent_controle_partenaires() returns void language plpgsql security definer set search_path to 'public' as $function$
declare c int; i int; r int := 0; g int := 0; k int := 0; vu timestamptz := (select (nullif(valeur, '')::jsonb->>'le')::timestamptz from prive_config where cle = 'awin'); begin
 if agents_arretes() then return; end if;
 update produits_partenaires set rayon = null where statut = 'publie' and rayon is distinct from rayon_de(titre || ' ' || coalesce(categorie, '')); get diagnostics g = row_count;
 if vu < now() - interval '48 hours' then
  update produits_partenaires q set statut = 'retire', retire_par_agent = true from partenaires_vente v where v.id = q.partenaire_id and v.reseau_id like 'awin-%' and q.statut = 'publie'; get diagnostics r = row_count; end if;
 update produits_partenaires q set statut = 'retire', retire_par_agent = true from partenaires_vente v where v.id = q.partenaire_id and v.reseau_id = 'tiktok-vitrine' and q.statut = 'publie' and q.importe_le < now() - interval '10 days'; get diagnostics k = row_count; r := r + k;
 select count(*) filter (where complet), count(*) filter (where not complet) into c, i from produits_partenaires where statut = 'publie';
 perform agent_passage('controle-partenaires', c || ' produit(s) complet(s) · ' || i || ' lien(s) de boutique' || case when g > 0 then ' · ' || g || ' rayon(s) corrigé(s)' else '' end || case when r > 0 then ' · ' || r || ' retiré(s), prix trop anciens' else '' end); end $function$;
revoke all on function public.agent_controle_partenaires() from public, anon, authenticated;
