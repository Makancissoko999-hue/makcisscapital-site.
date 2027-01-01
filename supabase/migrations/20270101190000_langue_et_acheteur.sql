-- 1. La langue choisie par le membre dans l'application, au lieu de la deviner d'après son pays.
-- 2. L'acheteur du marché est prévenu par email : paiement confirmé ou non trouvé, colis en route, commande refusée ou annulée.
alter table membres_appareils add column if not exists langue text check (langue in ('fr','es','en'));
drop function if exists appareil_signaler(text, boolean);
create or replace function appareil_signaler(p_genre text, p_installee boolean, p_langue text default null) returns void language plpgsql security definer set search_path to '' as $f$
declare l text := case when p_langue in ('fr','es','en') then p_langue end;
begin
  if auth.uid() is null or p_genre not in ('android', 'iphone', 'ordinateur') then return; end if;
  insert into public.membres_appareils as a (profil_id, genre, installee, langue) select p.id, p_genre, coalesce(p_installee, false), l from public.profils p where p.id = auth.uid()
    on conflict (profil_id, genre) do update set vu_le = now(), installee = a.installee or excluded.installee, langue = coalesce(excluded.langue, a.langue);
end $f$;
revoke all on function appareil_signaler(text, boolean, text) from public, anon;
grant execute on function appareil_signaler(text, boolean, text) to authenticated;

do $m$
declare d text; v text;
begin
  d := pg_get_functiondef('courrier_pros(integer)'::regprocedure);
  if strpos(d, 'membres_appareils') = 0 then
    v := 'case when p.role = ''fondateur'' then ''fr''';
    if strpos(d, v) = 0 then raise exception 'courrier_pros a changé'; end if;
    execute replace(d, v, '(select a.langue from membres_appareils a where a.profil_id = n.profil_id and a.langue is not null order by a.vu_le desc limit 1),
        ' || v);
  end if;
  d := pg_get_functiondef('courrier_pro_sujet(text,text,text)'::regprocedure);
  if strpos(d, '''achat_paye''') = 0 then
    v := 'when p_type = ''message'' and';
    if strpos(d, v) = 0 then raise exception 'courrier_pro_sujet a changé'; end if;
    execute replace(d, v, 'when p_type = ''argent'' and p_titre = ''Paiement confirmé par le vendeur'' then ''achat_paye''
    when p_type = ''commande'' and p_titre ~ ''^Commande MK-[^ ]+ : payée, '' then ''achat_paye''
    when p_type = ''argent'' and p_titre = ''Paiement contesté par le vendeur'' then ''achat_conteste''
    when p_type = ''commande'' and p_titre ~ ''^Commande MK-[^ ]+ : en route$'' then ''achat_route''
    when p_type = ''commande'' and p_titre ~ ''^Commande MK-[^ ]+ : (refusée, ne payez pas|annulée)$'' then ''achat_arrete''
    ' || v);
  end if;
end $m$;
