-- Vidéos, affiches, sites et classeur : le client est prévenu dans son compte et sur son téléphone quand sa commande avance.
-- Rien ne part quand c'est lui qui vient d'agir, ni pour un site payé en ligne (site_paye le fait déjà).
create or replace function public.video_prevenir_client() returns trigger language plpgsql security definer set search_path = public as $$
declare l int := case new.langue when 'es' then 2 when 'en' then 3 else 1 end; t text[]; c text[]; begin
  if new.client_id is null or new.statut is not distinct from old.statut or auth.uid() = new.client_id or (new.offre = 'site' and coalesce(new.mots ? 'site', false) and new.statut = 'livree') then return null; end if;
  if new.statut = 'devis' and old.statut = 'nouvelle' then
    t := array['Votre devis est prêt', 'Tu presupuesto está listo', 'Your quote is ready']; c := array['Lisez le prix et le contrat, puis décidez.', 'Lee el precio y el contrato, y decide.', 'Read the price and the contract, then decide.'];
  elsif new.statut = 'payee' and old.statut = 'acceptee' then
    t := array['Votre paiement est arrivé', 'Tu pago ha llegado', 'Your payment has arrived']; c := array['Nous préparons votre commande.', 'Preparamos tu pedido.', 'We are preparing your order.'];
  elsif new.statut = 'livree' then
    t := array['Votre commande est prête', 'Tu pedido está listo', 'Your order is ready']; c := array['Ouvrez-la pour la télécharger.', 'Ábrelo para descargarlo.', 'Open it to download it.'];
  elsif new.statut = 'refusee' then
    t := array['Votre demande n’est pas acceptée', 'Tu solicitud no ha sido aceptada', 'Your request was not accepted']; c := array['Vous n’avez rien à payer.', 'No tienes que pagar nada.', 'You have nothing to pay.'];
  else return null; end if;
  perform notifier(new.client_id, 'commande', t[l], 'N° ' || new.id || ' · ' || left(new.commerce, 60) || ' · ' || c[l], '#creation/' || new.jeton);
  return null; end $$;
revoke all on function public.video_prevenir_client() from public, anon, authenticated;
drop trigger if exists video_prevenir_client on public.commandes_video;
create trigger video_prevenir_client after update of statut on public.commandes_video for each row execute function public.video_prevenir_client();
