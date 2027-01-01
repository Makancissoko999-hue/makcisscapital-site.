-- Les visites venues des réseaux étaient surtout des robots qui vérifient les liens (États-Unis, Suède, Irlande, par groupes de quelques secondes).
-- Désormais seule une personne qui touche ou défile compte. Les anciens nombres sont gardés à part, ils ne guident plus les agents.
create table if not exists public.parcours_robots (like public.parcours including defaults including constraints);
alter table public.parcours_robots enable row level security; revoke all on public.parcours_robots from anon, authenticated;
insert into public.parcours_robots select * from public.parcours where jour <= current_date; delete from public.parcours where jour <= current_date;
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.parcours_pas'::regproc);
  d := replace(replace(s, 'p_idee text DEFAULT ''''::text)', 'p_idee text DEFAULT ''''::text, p_humain boolean DEFAULT false)'), 'begin' || E'\n' || '  if canal_connu', 'begin' || E'\n' || '  if p_humain is not true or canal_connu');
  if d = s or strpos(d, 'p_humain boolean') = 0 or strpos(d, 'p_humain is not true') = 0 then raise exception 'parcours_pas a changé'; end if;
  drop function public.parcours_pas(text, text, text); execute d;
  s := pg_get_functiondef('public.visite_canal'::regproc);
  d := replace(replace(s, 'p_canal text)', 'p_canal text, p_humain boolean DEFAULT false)'), 'if canal_connu(p_canal) = ''site''', 'if p_humain is not true or canal_connu(p_canal) = ''site''');
  if strpos(d, 'p_humain boolean') = 0 or strpos(d, 'p_humain is not true') = 0 then raise exception 'visite_canal a changé'; end if;
  drop function public.visite_canal(uuid, text); execute d;
end $m$;
revoke all on function public.parcours_pas(text, text, text, boolean), public.visite_canal(uuid, text, boolean) from public;
grant execute on function public.parcours_pas(text, text, text, boolean), public.visite_canal(uuid, text, boolean) to anon, authenticated, service_role;
