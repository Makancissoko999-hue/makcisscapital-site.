-- L'acheteur qui a payé peut dire qu'il y a un problème avec sa commande : colis pas reçu, abîmé, différent, ou paiement non reconnu.
-- MAKCISS reçoit un signalement, le vendeur reçoit un message dans la discussion, et le journal du colis garde la trace.
create or replace function signaler_commande(p_commande uuid, p_motif text, p_details text default '') returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare moi uuid := auth.uid(); c commandes; l text; lv text; conv uuid; dit boolean := false; d text := left(trim(coalesce(p_details, '')), 800);
begin
  select * into c from commandes where id = p_commande;
  if moi is null or c.id is null or c.client_id <> moi then raise exception 'Commande introuvable.'; end if;
  l := case p_motif when 'pas_recu' then 'Colis pas reçu' when 'abime' then 'Produit abîmé ou incomplet' when 'different' then 'Produit différent de l’annonce' when 'paiement' then 'J’ai payé, mais le vendeur dit non' end;
  if l is null then raise exception 'Choisissez le problème.'; end if;
  if p_motif = 'paiement' and not exists (select 1 from paiements where commande_id = c.id and statut = 'conteste') or p_motif <> 'paiement' and not commande_payee(c.id) then
    raise exception 'Cette commande n’est pas encore payée : parlez au vendeur dans « Discuter ».'; end if;
  perform pg_advisory_xact_lock(hashtext('probleme-' || c.id));
  if exists (select 1 from signalements where auteur_id = moi and statut = 'ouvert' and details like 'Commande ' || c.numero || ' ·%') then raise exception 'Votre problème est déjà signalé. MAKCISS l’examine.'; end if;
  insert into signalements (auteur_id, cible_profil, cible_produit, motif, details) values (moi, c.vendeur_id, c.produit_id, case when p_motif = 'different' then 'faux_produit' else 'autre' end, 'Commande ' || c.numero || ' · ' || l || case when d = '' then '' else ' · ' || d end);
  insert into suivi_colis (commande_id, etape, note, auteur) values (c.id, 'incident', l, moi);
  -- Le vendeur lit le problème dans sa langue. S'il a bloqué l'acheteur, le signalement part quand même chez MAKCISS.
  select a.langue into lv from membres_appareils a where a.profil_id = c.vendeur_id and a.langue is not null order by a.vu_le desc limit 1;
  begin
    conv := ouvrir_conversation(null, c.id);
    insert into messages (conversation_id, auteur_id, contenu) values (conv, moi, case lv when 'es' then 'Problema con el pedido ' when 'en' then 'Problem with order ' else 'Problème avec la commande ' end || c.numero || case when lv in ('es', 'en') then ': ' else ' : ' end
      || case when lv = 'es' then case p_motif when 'pas_recu' then 'paquete no recibido' when 'abime' then 'producto dañado o incompleto' when 'different' then 'producto distinto del anuncio' else 'he pagado, pero el vendedor dice que no' end
         when lv = 'en' then case p_motif when 'pas_recu' then 'parcel not received' when 'abime' then 'product damaged or incomplete' when 'different' then 'product different from the listing' else 'I have paid, but the seller says no' end
         else case p_motif when 'pas_recu' then 'colis pas reçu' when 'abime' then 'produit abîmé ou incomplet' when 'different' then 'produit différent de l’annonce' else 'j’ai payé, mais le vendeur dit non' end end || '.' || case when d = '' then '' else E'\n' || d end);
    dit := true;
  exception when others then dit := false; end;
  return jsonb_build_object('vendeur', dit, 'conversation', case when dit then conv end);
end $f$;
revoke all on function signaler_commande(uuid, text, text) from public, anon;
grant execute on function signaler_commande(uuid, text, text) to authenticated;
