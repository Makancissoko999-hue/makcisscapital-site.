-- Migration 55 : droits de mise à jour des notifications limités au champ lu.
-- Les membres peuvent uniquement passer leurs notifications de non lue à lue.

revoke update on table public.notifications from authenticated;
grant update (lu) on table public.notifications to authenticated;

drop policy if exists "marquer lue" on public.notifications;
create policy "marquer lue"
  on public.notifications
  for update
  to authenticated
  using (profil_id = auth.uid() and lu = false)
  with check (profil_id = auth.uid() and lu = true);

comment on table public.notifications is
  'Boîte de notification personnelle : lecture et passage de non lue à lue uniquement, sous RLS.';
