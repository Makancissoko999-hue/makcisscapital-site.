-- Livraison vérifiée chaque heure : tous les fichiers payés sont là, au bon prix. Le fondateur est prévenu si quelque chose manque.
-- Fiche honnête : pas de gain promis, pas de faux avis, pas de fausse urgence, les limites sont dites. Et un produit sans réponse ne bloque plus le suivant.
alter table public.vitrines add column livraison jsonb;

create or replace function public.fiche_refus(f jsonb) returns text language sql immutable set search_path to 'public' as $f$
  select case
    when jsonb_typeof(f) is distinct from 'object' or coalesce(f->>'nom', '') = '' or coalesce(f->>'permalien', '') !~ '^[a-z0-9-]{3,60}$' then 'La fiche est incomplète.'
    when length(coalesce(f->>'description', '')) < 600 then 'La description est trop courte pour dire ce que le client reçoit.'
    when d ~* '\m(guaranteed?|garanti[es]?|garantizad[oa]s?|risk[- ]free|sans risque|sin riesgo|get rich|devenir riche|hacerte rico|passive income|revenus? passifs?|ingresos pasivos)\M' then 'La fiche promet un gain ou une garantie.'
    when d ~* '(best[- ]?seller|meilleure vente|más vendido|\m#\s?1\M|numéro 1|número 1|trusted by|thousands of (customers|sellers)|des milliers de clients|miles de clientes|★|⭐|[0-9][.,]?[0-9]?\s?/\s?5)' then 'La fiche annonce des avis ou un succès sans preuve.'
    when d ~* '(only [0-9]+ left|last chance|dernière chance|última oportunidad|plus que [0-9]+ exemplaires|offer ends|offre se termine)' then 'La fiche crée une fausse urgence.'
    when d !~* 'do not promise any earnings' or d !~* 'no prometemos ganancias' or d !~* 'ne promettons pas de gains' then 'La fiche ne dit pas, dans les trois langues, qu’aucun gain n’est promis.'
    when d !~* 'made up for the example' then 'La fiche ne dit pas que l’exemple est inventé.'
    when jsonb_array_length(case when jsonb_typeof(f->'couvertures') = 'array' then f->'couvertures' else '[]' end) < 3 then 'Il faut au moins trois images vraies du produit.' end
  from (select concat_ws(' ', f->>'nom', f->>'resume', f->>'description') d) x $f$;

create or replace function public.fiche_honnete() returns trigger language plpgsql set search_path to 'public' as $f$ declare r text; begin
  if new.fiche is not null then r := fiche_refus(new.fiche); if r is not null then raise exception '%', r; end if; end if; return new; end $f$;
create trigger fiche_honnete before insert or update of fiche on public.numeriques for each row execute function public.fiche_honnete();
revoke all on function public.fiche_refus(jsonb), public.fiche_honnete() from public, anon, authenticated;

do $m$ declare s text; d text; begin
  -- La livraison vérifiée est gardée, et un défaut nouveau prévient le fondateur une seule fois
  s := pg_get_functiondef('public.gumroad_rendre'::regproc);
  d := replace(s, 'declare v vitrines; begin', 'declare v vitrines; bon boolean; begin');
  d := replace(d, '  update vitrines set statut = case', '  select (livraison->>''ok'')::boolean into bon from vitrines where numerique = p->>''numerique'';
  update vitrines set livraison = coalesce(p->''livraison'', livraison), statut = case');
  d := replace(d, '  if v.erreur is null and p->>''avant'' <> v.statut then', '  if (p#>>''{livraison,ok}'') = ''false'' and bon is distinct from false then
    perform notifier_fondateurs(''produit'', ''Livraison Gumroad à vérifier'', left(''Un acheteur ne recevrait pas tout : '' || coalesce((select string_agg(x, '', '') from jsonb_array_elements_text(p#>''{livraison,manque}'') x), ''raison inconnue''), 180), ''#prive/equipes''); end if;
  if v.erreur is null and p->>''avant'' <> v.statut then');
  if length(d) < length(s) + 500 then raise exception 'gumroad_rendre a changé'; end if; execute d;
  -- Le bilan des équipes apporte la fiche de vente du produit. Une fiche refusée n'est pas gardée, et le fondateur sait pourquoi
  s := pg_get_functiondef('public.equipes_rendre'::regproc);
  d := replace(s, 'insert into numeriques (cle, noms, prix_conseille, propose) values (x->>''cle'', x->''noms'', (x->>''prix_conseille'')::numeric, x)', 'if jsonb_typeof(x->''fiche'') = ''object'' and fiche_refus(x->''fiche'') is not null then perform notifier_fondateurs(''produit'', ''Fiche de vente refusée'', fiche_refus(x->''fiche''), ''#prive/equipes''); x := x - ''fiche''; end if;
    insert into numeriques (cle, noms, prix_conseille, propose, fiche) values (x->>''cle'', x->''noms'', (x->>''prix_conseille'')::numeric, x - ''fiche'', nullif(x->''fiche'', ''null''))');
  d := replace(d, 'propose = excluded.propose, fabrique_le = now()', 'propose = excluded.propose, fiche = coalesce(numeriques.fiche, excluded.fiche), fabrique_le = now()');
  d := replace(d, '''Lancer deux produits à la fois''', '''Laisser plus de trois produits en attente''');
  if length(d) < length(s) + 300 then raise exception 'equipes_rendre a changé'; end if; execute d;
end $m$;
update public.prive_postes set interdits = array_replace(interdits, 'Lancer deux produits à la fois', 'Laisser plus de trois produits en attente') where code = 'stratege_produits';
update public.prive_postes set mission = 'Vérifie chaque heure que l’acheteur recevra tous ses fichiers, compte les ventes et vous prévient. Prépare seul le brouillon des produits contrôlés. Met en vente seulement après votre accord.', interdits = array['Mettre en vente sans accord', 'Changer un prix seul', 'Promettre un gain', 'Inventer un avis ou une vente'] where code = 'gumroad';
