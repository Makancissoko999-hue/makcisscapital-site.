do $d$ declare s text; begin s := pg_get_functiondef('comite_collaboration'::regproc); execute replace(s, 'when n >= 35 then', 'when n >= 20 then'); end $d$;
drop policy if exists "proposer un partenariat" on partenariats; create policy "proposer un partenariat" on partenariats for insert to anon, authenticated with check (statut = 'nouvelle'); grant insert on partenariats to anon, authenticated;
