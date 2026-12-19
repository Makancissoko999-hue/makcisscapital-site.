CREATE OR REPLACE FUNCTION public.analyser_invitation(a affaires)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.prive_radar; v_email text; v_site text; dom text; jours int; nb_secteur int; contrats int; meme_pays boolean;
  benef int := 0; risque int := 0; bloquant boolean := false; pour text[] := '{}'; contre text[] := '{}'; mots text[]; correspond boolean := false; w text; sim numeric; proche text;
begin
  select * into r from public.prive_radar where id = a.radar_id;
  select max(pf.email), max(pf.site_web), count(*), bool_or(pf.pays_acheteur = r.pays) into v_email, v_site, contrats, meme_pays
    from public.prive_fournisseurs pf where pf.nom = a.fournisseur_nom;
  jours := coalesce(r.date_limite, r.publie + 30) - current_date;
  if jours >= 21 then benef := benef + 3; pour := pour || ('Délai confortable : ' || jours || ' jours');
  elsif jours >= 10 then benef := benef + 2; pour := pour || ('Délai correct : ' || jours || ' jours');
  else risque := risque + 3; contre := contre || ('Délai court : ' || jours || ' jours pour répondre'); end if;
  select count(*) into nb_secteur from public.prive_radar where secteur = r.secteur and coalesce(date_limite, publie + 30, current_date) >= current_date;
  if nb_secteur >= 100 then benef := benef + 2; pour := pour || (nb_secteur || ' achats ouverts dans ce secteur : marché porteur'); end if;
  if a.valeur_estimee is not null then benef := benef + 1; pour := pour || 'Valeur du marché connue'::text; end if;
  if coalesce(r.acheteur, '') <> '' then benef := benef + 1; pour := pour || 'Acheteur identifié'::text; end if;
  if v_email is null then risque := risque + 5; bloquant := true; contre := contre || 'Aucun email public : impossible d’écrire'::text;
  else
    benef := benef + 2; pour := pour || ('Email public : ' || v_email);
    dom := lower(split_part(v_email, '@', 2));
    mots := regexp_split_to_array(lower(translate(a.fournisseur_nom, 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy')), '[^a-z0-9]+');
    foreach w in array mots loop if length(w) >= 4 and strpos(replace(dom, '-', ''), w) > 0 then correspond := true; end if; end loop;
    if v_site is not null and strpos(lower(v_site), split_part(dom, '.', 1)) > 0 then correspond := true; end if;
    if correspond then benef := benef + 2; pour := pour || 'L’email correspond bien à l’entreprise'::text;
    elsif dom ~ '(gmail|hotmail|outlook|yahoo|wp\.pl|t-com|orange|free|laposte|gmx|web\.de|libero|seznam|abv|o2)\.' then risque := risque + 1; contre := contre || 'Email personnel ou fournisseur d’accès : à vérifier'::text;
    else risque := risque + 3; contre := contre || ('L’email (' || dom || ') ne ressemble pas au nom de l’entreprise : peut-être celui d’un autre organisme'); end if;
  end if;
  if contrats >= 2 then benef := benef + 2; pour := pour || (contrats || ' contrats gagnés : fournisseur actif'); end if;
  if meme_pays then benef := benef + 2; pour := pour || 'A déjà vendu dans le pays de l’acheteur'::text; end if;
  -- Passe « bon fournisseur » : a-t-il déjà gagné un contrat qui ressemble à cet achat ?
  select s, c into sim, proche from (
    select extensions.word_similarity(lower(r.titre), lower(pf.contrat)) + extensions.word_similarity(lower(pf.contrat), lower(r.titre)) s, pf.contrat c
    from public.prive_fournisseurs pf where pf.nom = a.fournisseur_nom and pf.contrat is not null order by 1 desc limit 1) t;
  if coalesce(sim, 0) >= 0.7 then benef := benef + 2; pour := pour || ('A déjà gagné un contrat très proche : ' || left(proche, 120));
  elsif coalesce(sim, 0) >= 0.35 then benef := benef + 1; pour := pour || ('A déjà gagné un contrat assez proche : ' || left(proche, 120));
  else risque := risque + 3; contre := contre || 'Aucun contrat gagné ne ressemble à cet achat : ce n’est peut-être pas le bon fournisseur'::text; end if;
  if v_email is not null and exists (select 1 from public.prive_desinscriptions d where d.email = lower(v_email)) then bloquant := true; contre := contre || 'Cette adresse a demandé à ne plus être contactée'::text; end if;
  if exists (select 1 from public.affaires x where x.fournisseur_nom = a.fournisseur_nom and x.id <> a.id and x.etape = 'invitation_envoyee' and x.maj_le > now() - interval '30 days') then
    bloquant := true; contre := contre || 'Déjà invitée il y a moins de 30 jours'::text; end if;
  return jsonb_build_object('benefice', benef, 'risque', risque, 'bloquant', bloquant, 'pour', to_jsonb(pour), 'contre', to_jsonb(contre), 'email', v_email, 'ressemblance', round(coalesce(sim,0), 2),
    'decision', case when bloquant then 'bloquee' when risque <= 2 and benef >= 6 then 'envoyer' else 'a_verifier' end, 'analyse_le', now());
end $function$
