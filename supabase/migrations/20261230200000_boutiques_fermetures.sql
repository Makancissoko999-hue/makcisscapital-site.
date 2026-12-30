-- Les jours de fermeture d'une boutique : fêtes et vacances. Ces jours-là, on ne peut pas choisir la date, même en trafiquant la page.
create or replace function public.boutique_fermetures(j jsonb) returns jsonb language plpgsql stable set search_path to 'public' as $f$
declare x jsonb; a date; b date; r jsonb := '[]'; begin
  for x in select * from jsonb_array_elements(case jsonb_typeof(j) when 'array' then j else '[]' end) limit 60 loop
    begin a := (x->>0)::date; b := coalesce((x->>1)::date, a); exception when others then continue; end;
    if a is null or b < current_date - 1 or a > current_date + 730 then continue; end if; if b < a then b := a; end if; if b > a + 120 then b := a + 120; end if;
    r := r || jsonb_build_array(jsonb_build_array(a, b)); end loop;
  return (select coalesce(jsonb_agg(z order by z->>0), '[]') from (select z from jsonb_array_elements(r) z order by z->>0 limit 30) q); end $f$;
revoke all on function public.boutique_fermetures(jsonb) from public, anon, authenticated;
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.boutique_propre(jsonb, uuid)'::regprocedure);
  if position('boutique_fermetures' in d) = 0 then n := replace(d, 'return r || jsonb_build_object(''rayons'', a,', 'return r || jsonb_build_object(''fermetures'', boutique_fermetures(p->''fermetures''), ''rayons'', a,'); if n = d then raise exception 'boutique_propre a changé : relire avant'; end if; execute n; end if;
  d := pg_get_functiondef('public.boutique_commander(text, jsonb)'::regprocedure);
  if position('fermetures' in d) = 0 then n := replace(d, 'or j > loc::date + 14 or not exists', 'or j > loc::date + 45 or exists (select 1 from jsonb_array_elements(coalesce(k.donnees->''fermetures'', ''[]'')) f where j between (f->>0)::date and (f->>1)::date) or not exists'); if n = d then raise exception 'boutique_commander a changé : relire avant'; end if; execute n; end if;
end $m$;
