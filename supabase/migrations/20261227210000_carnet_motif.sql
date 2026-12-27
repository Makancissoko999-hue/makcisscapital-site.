-- Le motif d'un compte entre un membre et son client
alter table public.carnet add column if not exists motif text check (length(motif) <= 120);
