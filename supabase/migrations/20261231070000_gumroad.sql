-- Agent Gumroad : il prépare la fiche d'un produit numérique sur le compte Gumroad du fondateur, en brouillon. Seul le fondateur met en vente.
alter table public.numeriques add column fiche jsonb;
create table public.vitrines (numerique text primary key references public.numeriques(cle) on delete cascade, statut text not null default 'a_preparer' check (statut in ('a_preparer','brouillon','a_vendre','en_vente','a_retirer','retire')), produit_id text, url text, prix numeric not null check (prix between 1 and 500), empreinte text, installee text, essais int not null default 0, erreur text, ventes int, etape text, decide_le timestamptz not null default now(), maj_le timestamptz);
alter table public.vitrines enable row level security; revoke all on public.vitrines from anon, authenticated;
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.coffre_ecrire(text,text)'::regprocedure); d := replace(s, '''buffer'',', '''buffer'',''gumroad'','); if d = s then raise exception 'coffre_ecrire'; end if; execute d;
end $m$;
create or replace function public.lancer_gumroad() returns void language plpgsql security definer set search_path to 'public', 'extensions' as $f$ begin
  if coalesce((select valeur from prive_config where cle = 'gumroad'), '') = '' or agents_arretes() then return; end if;
  perform net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/gumroad', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{}'::jsonb, timeout_milliseconds := 60000); end $f$;

create or replace function public.gumroad_relier(p_cle text) returns text language plpgsql security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if; p_cle := regexp_replace(coalesce(p_cle, ''), '\s', '', 'g');
  if p_cle !~ '^[A-Za-z0-9_-]{30,200}$' then raise exception 'Cette clé n’est pas complète. Copiez-la en entier dans Gumroad.'; end if;
  perform coffre_ecrire('gumroad', p_cle); insert into prive_config (cle, valeur) values ('gumroad', '{"etat":"essai"}') on conflict (cle) do update set valeur = excluded.valeur;
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Clé Gumroad enregistrée', 'Agent Gumroad'); perform lancer_gumroad(); return 'ok'; end $f$;
create or replace function public.gumroad_regler(p_action text, p_cle text default null, p_prix numeric default null) returns text language plpgsql security definer set search_path to 'public' as $f$ declare n numeriques; v vitrines; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_action = 'oublier' then perform coffre_ecrire('gumroad', 'vide'); update prive_config set valeur = '' where cle = 'gumroad';
  elsif p_action = 'verifier' then update vitrines set essais = 0 where statut in ('a_preparer','a_vendre','a_retirer');
  else
    if coalesce((select valeur from prive_config where cle = 'gumroad'), '')::text not like '%"ok"%' then raise exception 'Reliez d’abord votre compte Gumroad'; end if;
    select * into n from numeriques where cle = p_cle; if n.cle is null then raise exception 'Produit introuvable'; end if; select * into v from vitrines where numerique = p_cle for update;
    if p_action = 'preparer' then
      if n.fiche is null then raise exception 'Ce produit n’a pas encore sa fiche de vente'; end if; if coalesce(n.propose->'fichiers', n.fichiers) is null then raise exception 'Ce produit n’a pas de fichier'; end if;
      if p_prix is null or round(p_prix, 2) not between 1 and 500 then raise exception 'Le prix va de 1 à 500 €'; end if;
      if v.statut in ('en_vente','a_vendre') then raise exception 'Retirez d’abord ce produit de la vente'; end if;
      insert into vitrines (numerique, prix, empreinte) values (p_cle, round(p_prix, 2), coalesce(n.propose->>'empreinte', n.empreinte)) on conflict (numerique) do update set statut = 'a_preparer', prix = excluded.prix, empreinte = excluded.empreinte, essais = 0, erreur = null, decide_le = now();
    elsif p_action = 'vendre' then
      if v.statut is null or v.statut not in ('brouillon','retire') then raise exception 'Préparez d’abord la fiche'; end if;
      if coalesce((select valeur from prive_config where cle = 'vendeur_identite'), '') in ('', '{}') then raise exception 'Remplissez d’abord « Qui vend ? » : la loi demande de dire qui vend'; end if;
      update vitrines set statut = 'a_vendre', essais = 0, erreur = null, decide_le = now() where numerique = p_cle;
    elsif p_action = 'retirer' then if v.statut is null or v.statut not in ('en_vente','a_vendre') then raise exception 'Ce produit n’est pas en vente'; end if; update vitrines set statut = 'a_retirer', essais = 0, erreur = null, decide_le = now() where numerique = p_cle;
    else raise exception 'Action inconnue'; end if;
  end if;
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Gumroad : ' || p_action, coalesce(n.noms->>'fr', 'Agent Gumroad')); if p_action <> 'oublier' then perform lancer_gumroad(); end if; return 'ok'; end $f$;
create or replace function public.gumroad_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('compte', (select nullif(valeur, '')::jsonb from prive_config where cle = 'gumroad'), 'fiches', (select coalesce(jsonb_object_agg(cle, fiche is not null), '{}') from numeriques), 'vitrines', (select coalesce(jsonb_object_agg(numerique, to_jsonb(v) - 'produit_id'), '{}') from vitrines v)); end $f$;

-- Pour le serveur seulement
create or replace function public.gumroad_travail() returns jsonb language plpgsql security definer set search_path to 'public' as $f$ declare k text; pris text[]; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if; if agents_arretes() then return null; end if;
  select nullif(decrypted_secret, 'vide') into k from vault.decrypted_secrets where name = 'gumroad'; if k is null then return null; end if;
  with u as (update vitrines set essais = essais + 1 where statut in ('a_preparer','a_vendre','a_retirer') and essais < 4 returning numerique) select coalesce(array_agg(numerique), '{}') into pris from u;
  return jsonb_build_object('cle', k, 'travaux', (select coalesce(jsonb_agg(jsonb_build_object('numerique', v.numerique, 'statut', v.statut, 'produit_id', v.produit_id, 'prix', v.prix, 'empreinte', v.empreinte, 'installee', v.installee, 'fiche', n.fiche, 'fichiers', case when n.propose->>'empreinte' = v.empreinte then n.propose->'fichiers' else n.fichiers end)), '[]') from vitrines v join numeriques n on n.cle = v.numerique where v.statut in ('en_vente','brouillon') or v.numerique = any(pris))); end $f$;
create or replace function public.gumroad_rendre(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $f$ declare v vitrines; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if p ? 'compte' then update prive_config set valeur = (p->'compte')::text where cle = 'gumroad' and valeur <> ''; return; end if;
  update vitrines set statut = case when p->>'avant' = statut then coalesce(p->>'statut', statut) else statut end, produit_id = coalesce(p->>'produit_id', produit_id), url = coalesce(p->>'url', url), installee = coalesce(p->>'installee', installee), ventes = coalesce((p->>'ventes')::int, ventes), erreur = p->>'erreur', essais = case when p->>'erreur' is null then 0 else essais end, maj_le = now() where numerique = p->>'numerique' returning * into v;
  if v.numerique is null then return; end if;
  insert into prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('gumroad', 'Agent Gumroad', 'Tenir la vitrine Gumroad', 'Prépare la fiche et les fichiers en brouillon, met en vente seulement après votre accord, et compte les ventes.', array['Mettre en vente sans accord', 'Changer un prix seul'], 1, 'base', 'chaque heure', 90, 'Ventes') on conflict (code) do nothing;
  perform agent_passage('gumroad', (select count(*) filter (where statut = 'en_vente') || ' produit(s) en vente · ' || coalesce(sum(ventes), 0) || ' vente(s)' from vitrines));
  if v.erreur is null and p->>'avant' <> v.statut then perform notifier_fondateurs('produit', case v.statut when 'brouillon' then 'Votre fiche Gumroad est prête' when 'en_vente' then 'En vente sur Gumroad' else 'Retiré de Gumroad' end, case v.statut when 'brouillon' then 'Regardez-la, puis décidez de la mettre en vente.' else coalesce(v.url, '') end, '#prive/equipes');
  elsif v.erreur is not null and v.essais = 4 then perform notifier_fondateurs('produit', 'Gumroad demande votre aide', left(v.erreur, 180), '#prive/equipes'); end if; end $f$;
revoke all on function public.lancer_gumroad(), public.gumroad_relier(text), public.gumroad_regler(text, text, numeric), public.gumroad_fondateur(), public.gumroad_travail(), public.gumroad_rendre(jsonb) from public, anon, authenticated;
grant execute on function public.gumroad_relier(text), public.gumroad_regler(text, text, numeric), public.gumroad_fondateur() to authenticated; grant execute on function public.gumroad_travail(), public.gumroad_rendre(jsonb) to service_role;
select cron.schedule('agent-gumroad', '37 * * * *', 'select public.lancer_gumroad()');

-- La fiche de « Cuisine rentable » : chaque phrase est vraie et se vérifie dans les fichiers
update public.numeriques set fiche = jsonb_build_object('permalien', 'profitable-kitchen', 'nom', 'Profitable Kitchen: restaurant recipe cost and menu pricing spreadsheet (EN, ES, FR)', 'resume', 'Excel workbook: what each dish really earns, and what to change first.', 'categorie', 'business-and-money',
  'mots', jsonb_build_array('restaurant', 'food cost', 'menu pricing', 'excel template', 'recipe costing', 'spreadsheet'), 'couvertures', jsonb_build_array('assets/numerique/gumroad-cuisine-1.jpg', 'assets/numerique/gumroad-cuisine-2.jpg', 'assets/numerique/gumroad-cuisine-3.jpg', 'assets/numerique/gumroad-cuisine-4.jpg'),
  'description', '<p><strong>Know what each dish really earns you, and what to change tomorrow.</strong></p><p>You type your ingredients, your recipes and what you sell. The workbook shows which dishes to fix first, and what they cost you each week.</p><h3>What it answers</h3><ul><li>Which dishes are priced too low, and by how much.</li><li>Which dishes to keep, promote, rework or drop.</li><li>When an ingredient goes up, which dishes are hit and what the new price should be.</li></ul><h3>What you get</h3><ul><li>A blank Excel workbook, ready for your own dishes.</li><li>The same workbook already filled in, so you can see how it works.</li><li>Both files in English, Spanish and French: six files.</li><li>Room for 150 ingredients, 60 dishes and 52 weeks.</li><li>The 14 EU allergens for each dish, filled in from your ingredients.</li></ul><h3>Good to know</h3><ul><li>You need Excel, LibreOffice or Google Sheets. A computer is easier than a phone for filling it in.</li><li>It counts ingredients. It does not count wages, rent or energy.</li><li>The restaurant and prices in the pictures are made up for the example.</li><li>We do not promise any earnings.</li></ul><h3>Español</h3><p>Sabe lo que te deja de verdad cada plato y qué cambiar mañana. Recibes un libro de Excel vacío y otro ya relleno, en español, inglés y francés. Cuenta los ingredientes, no los sueldos, el alquiler ni la energía. No prometemos ganancias.</p><h3>Français</h3><p>Sachez ce que chaque plat vous rapporte vraiment, et quoi changer demain. Vous recevez un classeur Excel vide et un exemple déjà rempli, en français, anglais et espagnol. Il compte les ingrédients, pas les salaires, le loyer ni l’énergie. Nous ne promettons pas de gains.</p>') where cle = 'cuisine';
