-- ============ Migration 10 : assistant automatique et vente automatique ============
-- 1. Quand un client écrit au sujet d'un produit, l'Assistant MAKCISS répond tout de suite avec les vraies
--    informations du produit (prix, stock, livraison, comment commander). Il ne promet rien d'autre,
--    ne négocie pas et n'invente rien : il lit la fiche produit. Le vendeur peut répondre en plus.
-- 2. Le vendeur peut activer « acceptation automatique » sur un produit : la commande est acceptée tout de suite
--    si le stock suffit, et le stock baisse. Le paiement reste direct entre client et vendeur
--    (MAKCISS ne détient jamais l'argent des clients).

-- ---------- Messages de l'assistant ----------
alter table public.messages alter column auteur_id drop not null;
alter table public.messages drop constraint messages_type_check;
alter table public.messages add constraint messages_type_check check (type in ('texte', 'photo', 'document', 'vocal', 'appel', 'assistant'));

create or replace function public.message_envoye() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'assistant' and pg_trigger_depth() > 1 then
    new.auteur_id := null;                      -- écrit par l'assistant, depuis la base uniquement
  else
    if new.type = 'assistant' then raise exception 'Type de message réservé'; end if;
    new.auteur_id := auth.uid();
  end if;
  new.envoye_le := clock_timestamp();
  update public.conversations set dernier_message_le = now() where id = new.conversation_id;
  return new;
end $$;

create or replace function public.assistant_repond() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.conversations; p public.produits; t text; rep text := null; prix text; premier boolean; dernier timestamptz;
begin
  if new.type <> 'texte' or new.auteur_id is null then return new; end if;
  select * into c from public.conversations where id = new.conversation_id;
  if c.produit_id is null or c.commande_id is not null then return new; end if;
  select * into p from public.produits where id = c.produit_id;
  if not found or new.auteur_id = p.vendeur_id then return new; end if;
  -- pas plus d'une réponse automatique par minute dans une conversation
  select max(envoye_le) into dernier from public.messages where conversation_id = c.id and type = 'assistant';
  if dernier is not null and dernier > now() - interval '1 minute' then return new; end if;

  t := lower(new.contenu);
  prix := regexp_replace(to_char(p.prix, 'FM999G999G990D00'), '[.,]00$', '') || ' ' || p.devise || ' / ' || p.unite;
  premier := not exists (select 1 from public.messages where conversation_id = c.id and id <> new.id and auteur_id = new.auteur_id);

  if p.statut <> 'publie' then
    rep := 'Ce produit n’est plus en vente pour le moment. Regardez le marché pour d’autres offres.';
  elsif t ~ '(prix|combien|coût|cout|tarif|price|cuanto|cuánto|wari|sɔngɔ|songo)' then
    rep := 'Le prix est de ' || prix || '. Le paiement se fait à la livraison ou directement avec le vendeur.';
  elsif t ~ '(dispo|stock|reste|encore|quantit|available|hay)' then
    rep := case when p.stock_disponible is null then 'Le vendeur n’a pas indiqué de quantité : il va vous confirmer la disponibilité.'
                when p.stock_disponible = 0 then 'Ce produit est épuisé pour le moment.'
                else 'Oui, ' || p.stock_disponible || ' ' || p.unite || ' disponible(s).' end;
  elsif t ~ '(livr|délai|delai|envoi|expédi|expedi|transport|venir|amener|delivery|envío|envio)' then
    rep := 'Livraison possible : ' || coalesce(nullif(array_to_string(p.pays_livraison, ', '), ''), 'à convenir avec le vendeur') ||
           '. Après la commande, un livreur vérifié apporte le colis et prend une photo comme preuve.';
  elsif t ~ '(command|achet|prendre|je prends|veux|order|comprar|quiero)' then
    rep := 'Pour commander : touchez « Commander » sur la fiche du produit, écrivez la quantité et votre adresse, puis « Envoyer la commande ».' ||
           case when p.acceptation_auto then ' Ce vendeur accepte les commandes automatiquement.' else ' Le vendeur reçoit votre commande tout de suite.' end;
  elsif premier then
    rep := 'Bonjour ! Je suis l’assistant automatique de MAKCISS CAPITAL. ' || p.titre || ' : ' || prix ||
           case when p.stock_disponible is not null then ', ' || p.stock_disponible || ' disponible(s)' else '' end ||
           '. Livraison : ' || coalesce(nullif(array_to_string(p.pays_livraison, ', '), ''), 'à convenir') ||
           '. Pour acheter, touchez « Commander » sur la fiche. Le vendeur va aussi vous répondre ici.';
  end if;

  if rep is not null then
    insert into public.messages (conversation_id, type, contenu) values (c.id, 'assistant', rep);
  end if;
  return new;
end $$;
create trigger assistant_repond after insert on public.messages for each row execute function public.assistant_repond();

-- ---------- Acceptation automatique et stock ----------
alter table public.produits add column acceptation_auto boolean not null default false;

create or replace function public.preparer_commande() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.produits;
begin
  select * into p from public.produits where id = new.produit_id and statut = 'publie' for update;
  if not found then raise exception 'Produit indisponible'; end if;
  if p.vendeur_id = auth.uid() then raise exception 'Vous ne pouvez pas commander votre propre produit'; end if;
  if p.stock_disponible is not null and new.quantite > p.stock_disponible then
    raise exception 'Stock insuffisant : % % disponible(s)', p.stock_disponible, p.unite;
  end if;
  new.client_id := auth.uid();
  new.vendeur_id := p.vendeur_id;
  new.prix_unitaire := p.prix;
  new.devise := p.devise;
  new.statut := case when p.acceptation_auto then 'acceptee' else 'nouvelle' end::public.statut_commande;
  new.livreur_id := null;
  return new;
end $$;

-- Le stock baisse quand la commande est acceptée (automatiquement ou par le vendeur).
create or replace function public.decompter_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare reste integer;
begin
  if new.statut = 'acceptee' and (tg_op = 'INSERT' or old.statut is distinct from 'acceptee') then
    update public.produits set stock_disponible = stock_disponible - new.quantite
      where id = new.produit_id and stock_disponible is not null returning stock_disponible into reste;
    if reste is not null and reste < 0 then raise exception 'Stock insuffisant pour accepter cette commande'; end if;
  end if;
  return new;
end $$;
create trigger decompter_stock after insert or update of statut on public.commandes for each row execute function public.decompter_stock();

-- Le vendeur peut changer stock et acceptation automatique sans repasser en vérification
-- (proteger_produit ne surveille que titre, description, prix et photos).
revoke execute on function public.assistant_repond(), public.decompter_stock(), public.message_envoye(), public.preparer_commande() from public, anon, authenticated;
