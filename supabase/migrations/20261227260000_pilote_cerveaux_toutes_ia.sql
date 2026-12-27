alter table public.pilote_cerveaux drop constraint pilote_cerveaux_fournisseur_check;
alter table public.pilote_cerveaux add constraint pilote_cerveaux_fournisseur_check check (fournisseur in ('gemini', 'groq', 'openrouter', 'mistral', 'cerebras', 'huggingface', 'openai', 'anthropic', 'xai', 'deepseek', 'perplexity', 'together', 'tavily'));
alter table public.pilote_cerveaux add column if not exists principal boolean not null default false, add column if not exists max_jour int not null default 200 check (max_jour between 1 and 2000), add column if not exists jour date not null default current_date, add column if not exists appels int not null default 0;
create or replace function public.cerveaux_lister() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'fournisseur', fournisseur, 'modele', modele, 'modeles', modeles, 'actif', actif, 'erreur', erreur, 'principal', principal, 'max_jour', max_jour, 'appels', case when jour = current_date then appels else 0 end) order by cree_le), '[]') from pilote_cerveaux where proprietaire_id = auth.uid());
end $$;
create or replace function public.cerveau_regler(p_id bigint, p_action text, p_modele text default null) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_action = 'retirer' then delete from pilote_cerveaux where id = p_id and proprietaire_id = auth.uid();
  elsif p_action in ('marche', 'pause') then update pilote_cerveaux set actif = p_action = 'marche', erreur = null where id = p_id and proprietaire_id = auth.uid();
  elsif p_action = 'modele' then update pilote_cerveaux set modele = p_modele, erreur = null where id = p_id and proprietaire_id = auth.uid() and modeles ? p_modele;
  elsif p_action = 'principal' then update pilote_cerveaux set principal = (id = p_id) where proprietaire_id = auth.uid();
  elsif p_action = 'limite' then update pilote_cerveaux set max_jour = least(2000, greatest(1, p_modele::int)) where id = p_id and proprietaire_id = auth.uid();
  else raise exception 'action inconnue'; end if;
  return 'ok';
end $$;
-- Compte chaque appel avant de le faire : la limite du jour ne peut pas être dépassée
create or replace function public.cerveau_compter(p_id bigint) returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  update pilote_cerveaux set appels = case when jour = current_date then appels + 1 else 1 end, jour = current_date, utilise_le = now() where id = p_id and actif and (jour <> current_date or appels < max_jour);
  return found;
end $$;
revoke execute on function public.cerveau_compter(bigint) from public, anon, authenticated;
grant execute on function public.cerveau_compter(bigint) to service_role;
