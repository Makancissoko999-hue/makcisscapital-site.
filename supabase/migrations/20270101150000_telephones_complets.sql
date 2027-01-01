-- Un téléphone sans indicatif ne permet pas d'écrire au client sur WhatsApp.
-- 1. Chez un commerce local, l'indicatif du commerce est ajouté au numéro du client.
-- 2. Pour une commande à MAKCISS, le numéro complet est demandé.
create or replace function public.tel_local(p text, p_fuseau text) returns text language sql immutable set search_path to 'public' as $$
  select case when t like '+%' or t = '' then nullif(t, '')
    when p_fuseau in ('Europe/Madrid','Atlantic/Canary','Africa/Ceuta') and t ~ '^[6789]\d{8}$' then '+34' || t
    when p_fuseau = 'Europe/Paris' and t ~ '^0[1-9]\d{8}$' then '+33' || substr(t, 2)
    when p_fuseau = 'Europe/Brussels' and t ~ '^0\d{8,9}$' then '+32' || substr(t, 2)
    else t end from (select regexp_replace(regexp_replace(coalesce(p, ''), '[^\d+]', '', 'g'), '^00', '+') t) x $$;
revoke all on function public.tel_local(text, text) from public, anon, authenticated;

do $mig$
declare r record; d text; faux text := 'raise exception ''Écrivez le téléphone avec l’indicatif du pays, par exemple +34 ou +33''';
begin
  for r in select * from (values
    ('boutique_commander', $a$  if length(n) < 2 then raise exception 'Écrivez votre nom'; end if; if t !~$a$, $b$  t := coalesce(tel_local(t, k.donnees->>'fuseau'), '');
  if length(n) < 2 then raise exception 'Écrivez votre nom'; end if; if t !~$b$),
    ('site_demander', $a$  if t is not null and t !~ '^\+?\d{6,15}$'$a$, $b$  t := tel_local(t, k.donnees->>'fuseau');
  if t is not null and t !~ '^\+?\d{6,15}$'$b$),
    ('rdv_prendre', $a$  s := a.prestations -> (p->>'prestation')::int;$a$, $b$  tel := tel_local(tel, a.fuseau);
  s := a.prestations -> (p->>'prestation')::int;$b$),
    ('rdv_decider', $a$trim(p->>'nom'), tel, s->>'nom'$a$, $b$trim(p->>'nom'), tel_local(tel, a.fuseau), s->>'nom'$b$),
    ('reserver_produit', $a$if t is null or t !~ '^\+?\d{8,15}$' then raise exception 'Écrivez votre numéro de téléphone'; end if;$a$, 'if t is null then raise exception ''Écrivez votre numéro de téléphone''; end if; if tel_international(t) is null then ' || faux || '; end if;'),
    ('reserver_produit', $a$t text := nullif(regexp_replace(coalesce(p->>'telephone', ''), '[^\d+]', '', 'g'), '');$a$, $b$t text := nullif(regexp_replace(regexp_replace(coalesce(p->>'telephone', ''), '[^\d+]', '', 'g'), '^00', '+'), '');$b$),
    ('video_demander', $a$if t is not null and t !~ '^\+?\d{8,15}$' then raise exception 'Téléphone non valable'; end if;$a$, 'if t is not null then t := tel_international(t); if t is null then ' || faux || '; end if; end if;')
  ) v(f, a, b) loop
    select replace(pg_get_functiondef(p.oid), chr(13), '') into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then
      if position(r.b in d) > 0 then continue; end if;
      raise exception 'Repère introuvable dans % : %', r.f, left(r.a, 60); end if;
    execute replace(d, r.a, r.b);
  end loop;
end $mig$;
