-- Migration 32 : l'IA analyse chaque invitation 3 fois (opportunité, fournisseur, conformité), note le bénéfice et le risque,
-- et l'envoie elle-même par email SEULEMENT si le fondateur a activé l'envoi automatique, dans des limites strictes :
-- 1 invitation par entreprise par mois, quota par jour, lien de désinscription, liste d'opposition respectée pour toujours.

alter table public.affaires add column if not exists jeton uuid not null default gen_random_uuid();
alter table public.affaires add column if not exists analyse_ia jsonb;
alter table public.affaires add column if not exists email_envoye text;
alter table public.affaires add column if not exists envoye_auto_le timestamptz;
create unique index if not exists affaires_jeton on public.affaires (jeton);

create table if not exists public.prive_desinscriptions (
  email text primary key,
  quand timestamptz not null default now()
);
alter table public.prive_desinscriptions enable row level security;
revoke all on public.prive_desinscriptions from anon, authenticated;
grant select on public.prive_desinscriptions to authenticated;
drop policy if exists "fondateur desinscriptions" on public.prive_desinscriptions;
create policy "fondateur desinscriptions" on public.prive_desinscriptions for select to authenticated using (public.est_fondateur());

-- L'analyse en 3 passes
create or replace function public.analyser_invitation(a public.affaires) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r public.prive_radar; v_email text; v_site text; dom text; jours int; nb_secteur int; contrats int; meme_pays boolean;
  benef int := 0; risque int := 0; bloquant boolean := false; pour text[] := '{}'; contre text[] := '{}'; mots text[]; correspond boolean := false; w text;
begin
  select * into r from public.prive_radar where id = a.radar_id;
  select max(pf.email), max(pf.site_web), count(*), bool_or(pf.pays_acheteur = r.pays) into v_email, v_site, contrats, meme_pays
    from public.prive_fournisseurs pf where pf.nom = a.fournisseur_nom;
  -- Passe 1 : l'opportunité
  jours := coalesce(r.date_limite, r.publie + 30) - current_date;
  if jours >= 21 then benef := benef + 3; pour := pour || ('Délai confortable : ' || jours || ' jours');
  elsif jours >= 10 then benef := benef + 2; pour := pour || ('Délai correct : ' || jours || ' jours');
  else risque := risque + 3; contre := contre || ('Délai court : ' || jours || ' jours pour répondre'); end if;
  select count(*) into nb_secteur from public.prive_radar where secteur = r.secteur and coalesce(date_limite, publie + 30, current_date) >= current_date;
  if nb_secteur >= 100 then benef := benef + 2; pour := pour || (nb_secteur || ' achats ouverts dans ce secteur : marché porteur'); end if;
  if a.valeur_estimee is not null then benef := benef + 1; pour := pour || 'Valeur du marché connue'::text; end if;
  if coalesce(r.acheteur, '') <> '' then benef := benef + 1; pour := pour || 'Acheteur identifié'::text; end if;
  -- Passe 2 : le fournisseur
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
  -- Passe 3 : la conformité (règles anti-spam et respect des personnes)
  if v_email is not null and exists (select 1 from public.prive_desinscriptions d where d.email = lower(v_email)) then bloquant := true; contre := contre || 'Cette adresse a demandé à ne plus être contactée'::text; end if;
  if exists (select 1 from public.affaires x where x.fournisseur_nom = a.fournisseur_nom and x.id <> a.id and x.etape = 'invitation_envoyee' and x.maj_le > now() - interval '30 days') then
    bloquant := true; contre := contre || 'Déjà invitée il y a moins de 30 jours'::text; end if;
  return jsonb_build_object('benefice', benef, 'risque', risque, 'bloquant', bloquant, 'pour', to_jsonb(pour), 'contre', to_jsonb(contre), 'email', v_email,
    'decision', case when bloquant then 'bloquee' when risque <= 2 and benef >= 6 then 'envoyer' else 'a_verifier' end, 'analyse_le', now());
end $$;
revoke execute on function public.analyser_invitation(public.affaires) from public, anon, authenticated;

create or replace function public.analyser_invitations() returns integer
language plpgsql security definer set search_path = public as $$
declare a public.affaires; n int := 0;
begin
  for a in select * from public.affaires where etape = 'brouillon_fournisseur' loop
    update public.affaires set analyse_ia = public.analyser_invitation(a) where id = a.id; n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.analyser_invitations() from public, anon, authenticated;

-- Le Négociateur analyse ses invitations à chaque passage
do $$ declare s text;
begin
  s := pg_get_functiondef('public.agent_negociateur()'::regprocedure);
  s := replace(s, '  update public.affaires set etape = ''expiree''', '  perform public.analyser_invitations();
  update public.affaires set etape = ''expiree''');
  if s not like '%analyser_invitations%' then raise exception 'agent_negociateur : remplacement non appliqué'; end if;
  execute s;
end $$;
select public.analyser_invitations();

-- Réglages du fondateur : envoi automatique (désactivé par défaut) et quota par jour
create or replace function public.regler_envoi_auto(p_actif boolean, p_quota int default 10) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_quota < 1 or p_quota > 50 then raise exception 'Quota entre 1 et 50 par jour'; end if;
  insert into public.prive_config (cle, valeur) values ('envoi_auto', case when p_actif then 'oui' else 'non' end) on conflict (cle) do update set valeur = excluded.valeur;
  insert into public.prive_config (cle, valeur) values ('envoi_quota', p_quota::text) on conflict (cle) do update set valeur = excluded.valeur;
end $$;
create or replace function public.lire_envoi_auto() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  return jsonb_build_object('actif', coalesce((select valeur from public.prive_config where cle = 'envoi_auto'), 'non') = 'oui',
    'quota', coalesce((select valeur::int from public.prive_config where cle = 'envoi_quota'), 10),
    'envoyes_24h', (select count(*) from public.affaires where envoye_auto_le > now() - interval '24 hours'),
    'service_email', exists (select 1 from public.prive_config where cle = 'email_pret' and valeur = 'oui'));
end $$;
revoke execute on function public.regler_envoi_auto(boolean, int), public.lire_envoi_auto() from public, anon;
grant execute on function public.regler_envoi_auto(boolean, int), public.lire_envoi_auto() to authenticated;

-- Ce que le serveur d'envoi peut faire (rôle service seulement) : prendre les invitations prêtes, marquer l'envoi
create or replace function public.invitations_pretes() returns jsonb
language plpgsql security definer set search_path = public as $$
declare quota int; deja int;
begin
  if not public.contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if coalesce((select valeur from public.prive_config where cle = 'envoi_auto'), 'non') <> 'oui' then return '[]'::jsonb; end if;
  quota := coalesce((select valeur::int from public.prive_config where cle = 'envoi_quota'), 10);
  select count(*) into deja from public.affaires where envoye_auto_le > now() - interval '24 hours';
  if deja >= quota then return '[]'::jsonb; end if;
  perform public.analyser_invitations();
  return (select coalesce(jsonb_agg(x), '[]') from (
    select a.id, a.jeton, a.analyse_ia->>'email' email, m.id message_id, m.texte
    from public.affaires a join public.affaire_messages m on m.affaire_id = a.id and m.statut = 'brouillon'
    where a.etape = 'brouillon_fournisseur' and a.analyse_ia->>'decision' = 'envoyer'
    order by (a.analyse_ia->>'benefice')::int desc limit (quota - deja)) x);
end $$;
create or replace function public.marquer_invitation_envoyee(p_affaire uuid, p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  update public.affaire_messages set statut = 'envoye', envoye_le = now() where affaire_id = p_affaire and statut = 'brouillon';
  update public.affaires set etape = 'invitation_envoyee', email_envoye = p_email, envoye_auto_le = now(), maj_le = now() where id = p_affaire and etape = 'brouillon_fournisseur';
end $$;
revoke execute on function public.invitations_pretes(), public.marquer_invitation_envoyee(uuid, text) from public, anon, authenticated;
grant execute on function public.invitations_pretes(), public.marquer_invitation_envoyee(uuid, text) to service_role;

-- Désinscription : n'importe qui peut cliquer le lien reçu ; l'adresse n'est plus jamais contactée
create or replace function public.se_desinscrire(p_jeton uuid) returns text
language plpgsql security definer set search_path = public as $$
declare e text;
begin
  select coalesce(email_envoye, analyse_ia->>'email') into e from public.affaires where jeton = p_jeton;
  if e is null then return 'inconnu'; end if;
  insert into public.prive_desinscriptions (email) values (lower(e)) on conflict do nothing;
  update public.affaires set etape = 'refusee', maj_le = now() where (email_envoye = e or analyse_ia->>'email' = e) and etape in ('brouillon_fournisseur', 'invitation_envoyee');
  return 'ok';
end $$;
revoke execute on function public.se_desinscrire(uuid) from public;
grant execute on function public.se_desinscrire(uuid) to anon, authenticated;

-- La liste du fondateur montre l'analyse
do $$ declare s text;
begin
  s := pg_get_functiondef('public.affaires_fondateur(text)'::regprocedure);
  s := replace(s, 'a.fournisseur_nom, a.gagne_montant,', 'a.fournisseur_nom, a.analyse_ia, a.email_envoye, a.envoye_auto_le, a.gagne_montant,');
  if s not like '%a.analyse_ia,%' then raise exception 'affaires_fondateur : remplacement non appliqué'; end if;
  execute s;
end $$;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
  ('envoyeur', 'Envoyeur d’invitations', 'Écrire aux fournisseurs par email',
   'Prend les invitations que l’analyse en 3 passes a jugées sûres et bénéfiques, et les envoie par email, seulement si le fondateur a activé l’envoi automatique : quota par jour, une invitation par entreprise par mois, lien de désinscription dans chaque email, liste d’opposition respectée pour toujours.',
   array['Envoyer sans l’accord du fondateur (envoi automatique désactivé)', 'Écrire à une adresse désinscrite', 'Dépasser le quota', 'Toucher à l’argent'], 2, 'base', 'toutes les heures', 15)
on conflict (code) do update set mission = excluded.mission, interdits = excluded.interdits;
