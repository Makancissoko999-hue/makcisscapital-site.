-- Migration 55 : droits de mise à jour des notifications limités au champ lu.
revoke update on table public.notifications from authenticated;
grant update (lu) on table public.notifications to authenticated;
comment on table public.notifications is 'Boîte de notification personnelle : lecture et mise à jour du seul champ lu via RLS.';
