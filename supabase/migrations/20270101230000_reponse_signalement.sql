-- Quand le fondateur classe un signalement, la personne qui l'a envoyé reçoit une réponse dans « Assistance », avec l'email habituel.
-- Trois réponses toutes prêtes partent dans la langue du membre. Un texte libre part tel quel. « rien » classe sans écrire.
create or replace function signalement_repondre(p_id uuid, p_modele text, p_texte text default '') returns boolean language plpgsql security definer set search_path to 'public' as $f$
declare s signalements; lg text; t text; c uuid; ref text;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_modele not in ('examine', 'vendeur', 'suspendu', 'libre', 'rien') or p_modele is null then raise exception 'Choisissez une réponse'; end if;
  if p_modele = 'libre' and coalesce(trim(p_texte), '') = '' then raise exception 'Écrivez d’abord votre réponse'; end if;
  update signalements set statut = 'traite' where id = p_id and statut = 'ouvert' returning * into s;
  if s.id is null then raise exception 'Ce signalement est déjà classé'; end if;
  if p_modele = 'rien' then return false; end if;
  select coalesce((select a.langue from membres_appareils a where a.profil_id = s.auteur_id and a.langue is not null order by a.vu_le desc limit 1),
    case when p.pays in ('Espagne','Mexique','Colombie','Argentine','Chili','Pérou','Équateur','Uruguay') then 'es' when p.pays in ('Royaume-Uni','États-Unis','Irlande','Nigeria','Ghana') then 'en' else 'fr' end)
    into lg from profils p where p.id = s.auteur_id;
  ref := substring(s.details from '^Commande (MK-[0-9]+-[0-9A-Z]+) ·');
  t := case when p_modele = 'libre' then left(trim(p_texte), 2900)
    when lg = 'es' then 'Hemos revisado tu aviso' || coalesce(' sobre el pedido ' || ref, '') || '. ' || case p_modele when 'examine' then 'Gracias: ayuda a proteger a los miembros.' when 'vendeur' then 'El vendedor debe responderte en el chat. Si no responde, escríbenos aquí.' else 'Hemos suspendido esta cuenta. Guarda tus pruebas. Si has pagado, habla también con tu banco o con tu medio de pago.' end
    when lg = 'en' then 'We have reviewed your report' || coalesce(' about order ' || ref, '') || '. ' || case p_modele when 'examine' then 'Thank you: it helps protect our members.' when 'vendeur' then 'The seller must answer you in the chat. If they do not answer, write to us here.' else 'We have suspended this account. Keep your proof. If you have paid, also contact your bank or your payment provider.' end
    else 'Nous avons examiné votre signalement' || coalesce(' sur la commande ' || ref, '') || '. ' || case p_modele when 'examine' then 'Merci : cela aide à protéger les membres.' when 'vendeur' then 'Le vendeur doit vous répondre dans la discussion. S’il ne répond pas, écrivez-nous ici.' else 'Nous avons suspendu ce compte. Gardez vos preuves. Si vous avez payé, parlez aussi à votre banque ou à votre moyen de paiement.' end end;
  insert into assistance_conversations (profil_id, titre) values (s.auteur_id, case lg when 'es' then 'Tu aviso' when 'en' then 'Your report' else 'Votre signalement' end || coalesce(' · ' || ref, '')) returning id into c;
  insert into assistance_messages (profil_id, conversation_id, de, texte) values (s.auteur_id, c, 'fondateur', t);
  perform notifier(s.auteur_id, 'assistance', 'MAKCISS vous a répondu', left(t, 180), '#assistance/' || c);
  return true;
end $f$;
revoke all on function signalement_repondre(uuid, text, text) from public, anon;
grant execute on function signalement_repondre(uuid, text, text) to authenticated;
