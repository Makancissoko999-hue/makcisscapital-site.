-- Assistance : réponses justes quand l'IA est en panne, réponse du fondateur dans la bonne conversation, rappel si une question attend.
create or replace function public.assistance_tarifs() returns jsonb language sql stable security definer set search_path = public as $f$
  select coalesce(jsonb_object_agg(genre, p), '{}') from (select genre, min(prix) p from creations_prix where ouvert and prix > 0 group by genre) x $f$;
revoke all on function public.assistance_tarifs() from public, anon, authenticated;

create or replace function public.assistance_guide(p_texte text) returns jsonb language plpgsql stable security definer set search_path = public, extensions as $f$
declare t text := replace(lower(unaccent(coalesce(p_texte, ''))), '’', ''''); l text := assistance_langue(p_texte); r text[]; esc boolean := false; d jsonb := assistance_tarifs();
begin
  if t ~ '(parler|discuter|echanger|joindre).{0,20}(quelqu|personne|humain|conseiller|responsable|equipe)|\mun humain\M|hablar con (una persona|alguien|un humano)|(speak|talk) (to|with) (a |an )?(real )?(human|person|someone|agent)' then esc := true;
    r := array['Bien sûr. Je préviens l’équipe MAKCISS : une personne vous répond ici. Écrivez votre problème en une phrase, pour gagner du temps.',
      'Claro. Aviso al equipo de MAKCISS: una persona te responderá aquí. Escribe tu problema en una frase para ganar tiempo.',
      'Of course. I am telling the MAKCISS team: a person will reply here. Write your problem in one sentence to save time.'];
  elsif t ~ '(compte|cuenta|account).{0,20}(bloqu|suspen|block)|(bloqu|suspen|block).{0,20}(compte|cuenta|account)' then esc := true;
    r := array['Pour un compte bloqué, une personne de MAKCISS regarde votre dossier et vous répond ici. Nous ne vous demanderons jamais votre mot de passe.',
      'Para una cuenta bloqueada, una persona de MAKCISS revisa tu caso y te responde aquí. Nunca te pediremos tu contraseña.',
      'For a blocked account, a person at MAKCISS checks your case and replies here. We will never ask for your password.'];
  elsif t ~ '(publier|publicar|publish|upload|subir|mettre en ligne|\mpost (a|my)).{0,20}video' then
    r := array['Ouvrez MAKCISS TV, touchez « Publier une vidéo », choisissez dans la galerie ou filmez, puis touchez « Publier ». Elle est vérifiée avant d’être visible par tous.',
      'Abre MAKCISS TV, toca «Publicar un vídeo», elige de la galería o graba, y toca «Publicar». Se revisa antes de que todos lo vean.',
      'Open MAKCISS TV, tap “Publish a video”, choose from your gallery or film, then tap “Publish”. It is checked before everyone can see it.'];
  elsif t ~ '(trouv|cherch|encontrar|busc|find|look).{0,20}(fournisseur|grossiste|proveedor|mayorista|supplier|wholesaler)' then
    r := array['Touchez « Je cherche » au Marché et écrivez ce que vous voulez (produit, quantité, pays) : MAKCISS vous présente les vendeurs qui l’ont.',
      'Toca «Busco» en el Mercado y escribe lo que quieres (producto, cantidad, país): MAKCISS te presenta a los vendedores que lo tienen.',
      'Tap “Looking for” in the Market and write what you want (product, quantity, country): MAKCISS introduces you to the sellers who have it.'];
  elsif t ~ '(mail|correo).{0,40}(pas recu|rien recu|arrive pas|not (arriv|receiv)|no (me )?(ha )?lleg)|(pas recu|rien recu|recois pas|no (he )?recib|no me (ha )?lleg|did ?n.?t (get|receive)|not receive).{0,30}(mail|correo)' then
    r := array['Regardez d’abord dans les courriers indésirables (spam). Vérifiez aussi que l’adresse est écrite sans faute, puis demandez un nouvel email. S’il n’arrive toujours pas, écrivez ici « parler à une personne ».',
      'Mira primero en el correo no deseado (spam). Comprueba también que la dirección está bien escrita y pide un correo nuevo. Si sigue sin llegar, escribe aquí «hablar con una persona».',
      'First look in your spam folder. Check that the address is spelled correctly, then ask for a new email. If it still does not arrive, write “talk to a person” here.'];
  elsif t ~ '(supprim|effac|ferm|borr|elimin|cerrar|delet|clos|remove).{0,25}(compte|cuenta|account)' then
    r := array['Dans « Moi » > « Paramètres » > « Compte », touchez « Supprimer mon compte ». Vos factures restent gardées, comme la loi l’exige.',
      'En «Perfil» > «Ajustes» > «Cuenta», toca «Eliminar mi cuenta». Tus facturas se conservan, como exige la ley.',
      'In “Profile” > “Settings” > “Account”, tap “Delete my account”. Your invoices are kept, as the law requires.'];
  elsif t ~ '(annul|arret|resil|stop|cancel|quitter|dar de baja|dejar).{0,30}(abonnement|formule|suscripcion|subscription|\mplan\M|\mpro\M)' then
    r := array['Dans « Moi » > « Paramètres » > « Mon commerce », ouvrez « Ma formule et mes moyens de paiement », puis choisissez Gratuit. Attention : vos avantages s’arrêtent tout de suite. Votre compte et vos produits restent.',
      'En «Perfil» > «Ajustes» > «Mi comercio», abre «Mi plan y mis medios de pago» y elige Gratis. Atención: tus ventajas terminan enseguida. Tu cuenta y tus productos se quedan.',
      'In “Profile” > “Settings” > “My business”, open “My plan and payment methods” and choose Free. Please note: your benefits stop right away. Your account and products stay.'];
  elsif t ~ '(devenir|etre|travailler|inscri|\mser|trabajar|become|be a|work as).{0,25}(livreur|repartidor|courier|driver)' then
    r := array['Pour livrer : créez un compte « Je livre », puis envoyez votre pièce d’identité et un selfie. Avec une moto ou une voiture, il faut aussi le permis et l’assurance. Une fois accepté, vous recevez des courses dans « Courses ».',
      'Para repartir: crea una cuenta «Reparto» y envía tu documento de identidad y un selfie. Con moto o coche, también hacen falta el permiso y el seguro. Una vez aceptado, recibes entregas en tu espacio.',
      'To deliver: create a courier account, then send your ID and a selfie. With a motorbike or a car, you also need your licence and insurance. Once accepted, you receive deliveries in your space.'];
  elsif t ~ '(mot de passe|contrasena|password|connexion|connecter|\mlogin|paiement|\mpago|payment)' then return null;
  elsif t ~ '(marche|fonctionne|ouvre|charge|affiche) (pas|plus)|\m(bug|bogue|plante)|no (funciona|carga|se abre)|(not|n.t) (work|load|open)|\merreur|\merror' then esc := true;
    r := array['Fermez l’application, puis rouvrez-la. Si le problème reste, écrivez ici le nom de la page et le message que vous voyez. Je préviens déjà l’équipe MAKCISS.',
      'Cierra la aplicación y vuelve a abrirla. Si el problema sigue, escribe aquí el nombre de la página y el mensaje que ves. Ya aviso al equipo de MAKCISS.',
      'Close the app, then open it again. If the problem is still there, write the name of the page and the message you see. I am already telling the MAKCISS team.'];
  elsif t ~ '(ou est|ou sont|ou en est|pas recu|donde esta|where (is|are)|when will|quand arrive).{0,25}\m(ma|mon|mes|l|mi|mis|my)\M.{0,3}(creation|affiche|video|site|cartel|web|poster)' then esc := true;
    r := array['Pour une création commandée (vidéo, affiche ou site), une personne de MAKCISS regarde et vous répond ici. Pour une vidéo publiée sur MAKCISS TV : elle est vérifiée avant d’être visible par tous.',
      'Para una creación encargada (vídeo, cartel o web), una persona de MAKCISS lo mira y te responde aquí. Para un vídeo publicado en MAKCISS TV: se revisa antes de que todos lo vean.',
      'For a creation you ordered (video, poster or website), a person at MAKCISS will check and reply here. For a video posted on MAKCISS TV: it is checked before everyone can see it.'];
  elsif t ~ '(rendez[- ]?vous|\mrdv\M|reserv|\mcitas?\M|appointment|\mbooking)' then
    r := array['Pour réserver chez un commerçant, ouvrez le lien de réservation qu’il vous a donné. Vous avez un commerce ? Dans « Outils » > « Rendez-vous », créez votre page : 30 jours gratuits, puis 9 € par mois.',
      'Para reservar en un comercio, abre el enlace de reserva que te ha dado. ¿Tienes un comercio? En «Herramientas» > «Citas», crea tu página: 30 días gratis, después 9 € al mes.',
      'To book with a shop, open the booking link it gave you. Do you run a shop? In “Tools” > “Appointments”, create your page: 30 days free, then €9 per month.'];
  elsif t ~ 'cuisine rentable|(cout|coste|\mcost).{0,20}(plat|plato|dish)' then
    r := array['Cuisine rentable est un classeur Excel pour les restaurants : il calcule ce que chaque plat vous rapporte. Le prix est affiché sur la page « Services » du site.',
      'Cuisine rentable es un libro de Excel para restaurantes: calcula lo que te deja cada plato. El precio está en la página «Servicios» del sitio.',
      'Cuisine rentable is an Excel workbook for restaurants: it works out what each dish earns you. The price is shown on the “Services” page of the site.'];
  elsif d ?& array['video', 'affiche', 'site'] and t ~ '\m(une|des|mon|l|vos|d|les)[ '']affiches?\M|\m(cartel|carteles|posters?)\M|(video|videos).{0,20}(pub|promo|commerce|restaurant|boutique|negocio|advert|business|tienda)|(site|pagina) (internet|web)|\msitio web|\mwebsite|(creer|commander|crear|pedir|create|order|make).{0,15}(une?|un|una|an?|mon|mi|my) (video|site|web)' then
    r := array[format('Nous créons des vidéos (dès %s €), des affiches (dès %s €) et des sites (dès %s €). Ouvrez la page « Services » du site : vous voyez les modèles et le prix avant de commander.', d->>'video', d->>'affiche', d->>'site'),
      format('Creamos vídeos (desde %s €), carteles (desde %s €) y webs (desde %s €). Abre la página «Servicios» del sitio: ves los modelos y el precio antes de pedir.', d->>'video', d->>'affiche', d->>'site'),
      format('We create videos (from €%s), posters (from €%s) and websites (from €%s). Open the “Services” page of the site: you see the designs and the price before you order.', d->>'video', d->>'affiche', d->>'site')];
  else return null; end if;
  return jsonb_build_object('texte', r[case l when 'es' then 2 when 'en' then 3 else 1 end], 'escalade', esc);
end $f$;
revoke all on function public.assistance_guide(text) from public, anon, authenticated;

do $x$ declare d text; n text; begin
  d := pg_get_functiondef('public.assistance_langue(text)'::regprocedure);
  n := regexp_replace(d, 'case\s+when t ~', 'case when t ~ ''\\m(quiero|quisiera|necesito|hola|gracias|donde|cuanto|cuando|como|puedo|tengo|mi|mis|cuenta|pedido|paquete|negocio|publicar|encontrar|comprar|vender|buscar|pagar|borrar|verificar|proveedor)\\M'' then ''es'' when t ~ ''\\m(find|post (a|my)|publish|supplier|verify|refund|parcel|where|how|what|my|hello|thanks)\\M'' then ''en'' when t ~');
  if n = d then raise exception 'assistance_langue a changé'; end if; execute n;
  d := pg_get_functiondef('public.assistance_secours(uuid)'::regprocedure);
  n := replace(d, '  elsif t ~ ''(colis|commande|livr|ou est|suivi', '  elsif public.assistance_guide(m.texte) is not null then
    rep := public.assistance_guide(m.texte)->>''texte''; esc := (public.assistance_guide(m.texte)->>''escalade'')::boolean;
  elsif t ~ ''(colis|commande|livr|ou est|suivi');
  if n = d then raise exception 'assistance_secours a changé'; end if;
  n := replace(n, 'Dans « Moi » : touchez l’appareil photo pour changer la photo, et le crayon pour modifier votre nom et vos informations.',
    'Dans « Moi » > « Paramètres » > « Compte », ouvrez « Mes informations » : vous y changez votre photo, votre nom et vos coordonnées.');
  n := replace(n, 'Dans « Moi » > « Partager et rester informé », activez « Recevoir les notifications sur le téléphone ».',
    'Dans « Moi » > « Paramètres » > « Notifications », choisissez ce qui sonne sur votre téléphone.');
  n := replace(n, 'Fournisseurs et partenaires : dans « Moi », le cadre « Votre entreprise » permet d’envoyer la preuve de l’entreprise (registre, licence ou facture). Une fois vérifiée, votre boutique affiche « Fournisseur vérifié ».',
    'Fournisseurs et partenaires : dans « Moi » > « Paramètres » > « Compte », ouvrez « Mon entreprise » pour envoyer la preuve de l’entreprise (registre, licence ou facture). Une fois vérifiée, votre boutique affiche « Fournisseur vérifié ».');
  if n ~ 'Partager et rester informé|cadre « Votre entreprise|le crayon' then raise exception 'textes inattendus'; end if; execute n;
  d := pg_get_functiondef('public.assistance_contexte(uuid)'::regprocedure);
  n := replace(d, '''statut'', p.statut,', '''statut'', p.statut, ''tarifs'', public.assistance_tarifs(),');
  if n = d then raise exception 'assistance_contexte a changé'; end if; execute n;
end $x$;

-- Les traductions disaient encore 5 % et ne correspondaient plus : en espagnol et en anglais, la réponse sortait en français
update public.assistance_traductions set fr = 'Pour vendre : allez dans « Produits », remplissez « Ajouter un produit » (titre, photos, prix, pays de livraison) et touchez « Envoyer pour vérification ». L’IA peut écrire la fiche pour vous. Une fois validé, le produit apparaît au Marché et sur votre page boutique. Commission : 1 % seulement sur les ventes livrées.',
  es = 'Para vender: ve a «Productos», completa «Añadir un producto» (título, fotos, precio, países de entrega) y toca «Enviar para verificación». La IA puede escribir la ficha por ti. Una vez aprobado, el producto aparece en el Mercado y en tu página de tienda. Comisión: solo el 1 % de las ventas entregadas.',
  en = 'To sell: go to “Products”, fill in “Add a product” (title, photos, price, delivery countries) and tap “Send for review”. The AI can write the listing for you. Once approved, the product appears in the Market and on your shop page. Commission: only 1% on delivered sales.' where fr like 'Pour vendre : allez%';
update public.assistance_traductions set fr = 'Pour acheter : ouvrez un produit au Marché, touchez « + Panier » (vous pouvez ajouter plusieurs produits), puis ouvrez le panier et touchez « Commander tout ». Payez ensuite le vendeur : la commande passe quand il a reçu l’argent, puis il envoie le colis.',
  es = 'Para comprar: abre un producto en el Mercado, toca «+ Cesta» (puedes añadir varios productos), luego abre la cesta y toca «Pedir todo». Después paga al vendedor: el pedido se confirma cuando recibe el dinero, y entonces envía el paquete.',
  en = 'To buy: open a product in the Market, tap “+ Cart” (you can add several products), then open the cart and tap “Order everything”. Then pay the seller: the order is confirmed once they have received the money, and they send the parcel.' where fr like 'Pour acheter : ouvrez%';
update public.assistance_traductions set fr = 'L’argent va directement du client au vendeur : MAKCISS ne le garde jamais. Le vendeur confirme « J’ai bien reçu » dans « Argent ». Chaque paiement et chaque facture sont inscrits au registre et ne peuvent pas être effacés. Commission : 1 % sur chaque vente livrée, pour toutes les formules.',
  es = 'El dinero va directamente del cliente al vendedor: MAKCISS nunca lo guarda. El vendedor confirma «Lo he recibido» en «Dinero». Cada pago y cada factura se registran y no se pueden borrar. Comisión: 1 % de cada venta entregada, en todos los planes.',
  en = 'Money goes directly from the customer to the seller: MAKCISS never holds it. The seller confirms “I received it” in “Money”. Every payment and invoice is recorded and cannot be erased. Commission: 1% on each delivered sale, on every plan.' where fr like 'L’argent va directement%';
update public.assistance_traductions set fr = 'Pour publier une vidéo : ouvrez MAKCISS TV, touchez « Publier une vidéo », choisissez dans la galerie ou filmez, ajoutez filtres et texte, puis « Publier ». Elle est vérifiée avant d’être visible par tous.',
  es = 'Para publicar un vídeo: abre MAKCISS TV, toca «Publicar un vídeo», elige de la galería o graba, añade filtros y texto, y luego «Publicar». Se revisa antes de que todos puedan verlo.',
  en = 'To publish a video: open MAKCISS TV, tap “Publish a video”, choose from your gallery or film, add filters and text, then “Publish”. It is reviewed before everyone can see it.' where fr like 'Pour publier une vidéo%';
update public.assistance_traductions set fr = 'Formules : Gratuit, Pro 5 EUR ou 3000 XOF par mois, Entreprise 20 EUR ou 13000 XOF par mois. La commission est de 1 % sur les ventes livrées, pour toutes. Tout est dans « Argent ».',
  es = 'Planes: Gratis, Pro 5 EUR o 3000 XOF al mes, Empresa 20 EUR o 13000 XOF al mes. La comisión es del 1 % sobre las ventas entregadas, para todos. Todo está en «Dinero».',
  en = 'Plans: Free, Pro 5 EUR or 3000 XOF per month, Company 20 EUR or 13000 XOF per month. The commission is 1% on delivered sales, for all plans. Everything is in “Money”.' where fr like 'Formules : Gratuit%';
update public.assistance_traductions set fr = 'Dans « Moi » > « Paramètres » > « Compte », ouvrez « Mes informations » : vous y changez votre photo, votre nom et vos coordonnées.',
  es = 'En «Perfil» > «Ajustes» > «Cuenta», abre «Mis datos»: ahí cambias tu foto, tu nombre y tus datos.',
  en = 'In “Profile” > “Settings” > “Account”, open “My details”: there you change your photo, your name and your details.' where fr like 'Dans « Moi » : touchez%';
update public.assistance_traductions set fr = 'Dans « Moi » > « Paramètres » > « Notifications », choisissez ce qui sonne sur votre téléphone.',
  es = 'En «Perfil» > «Ajustes» > «Notificaciones», elige lo que suena en tu teléfono.',
  en = 'In “Profile” > “Settings” > “Notifications”, choose what rings on your phone.' where fr like 'Dans « Moi » > « Partager%';
update public.assistance_traductions set fr = 'Fournisseurs et partenaires : dans « Moi » > « Paramètres » > « Compte », ouvrez « Mon entreprise » pour envoyer la preuve de l’entreprise (registre, licence ou facture). Une fois vérifiée, votre boutique affiche « Fournisseur vérifié ».',
  es = 'Proveedores y socios: en «Perfil» > «Ajustes» > «Cuenta», abre «Mi empresa» para enviar la prueba de la empresa (registro, licencia o factura). Una vez verificada, tu tienda muestra «Proveedor verificado».',
  en = 'Suppliers and partners: in “Profile” > “Settings” > “Account”, open “My company” to send proof of your business (registration, licence or invoice). Once verified, your shop shows “Verified supplier”.' where fr like 'Fournisseurs et partenaires%';

-- La réponse va dans la conversation où une personne est attendue, jamais vide, et la notification ouvre cette conversation
create or replace function public.assistance_repondre_fondateur(p_profil uuid, p_texte text) returns bigint language plpgsql security definer set search_path = public as $f$
declare i bigint; c uuid; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if coalesce(trim(p_texte), '') = '' then raise exception 'Écrivez d’abord votre réponse'; end if;
  select e.conversation_id into c from assistance_messages e where e.profil_id = p_profil and e.escalade and e.conversation_id is not null
    and not exists (select 1 from assistance_messages f where f.conversation_id = e.conversation_id and f.de = 'fondateur' and f.cree_le > e.cree_le)
    and e.cree_le > coalesce((select max(f.cree_le) from assistance_messages f where f.profil_id = p_profil and f.de = 'fondateur'), '-infinity') order by e.cree_le desc limit 1;
  if c is null then select id into c from assistance_conversations where profil_id = p_profil order by maj_le desc limit 1; end if;
  if c is null then insert into assistance_conversations (profil_id, titre) values (p_profil, 'Message de MAKCISS') returning id into c; end if;
  insert into assistance_messages (profil_id, conversation_id, de, texte) values (p_profil, c, 'fondateur', left(trim(p_texte), 3000)) returning id into i;
  update assistance_conversations set maj_le = now() where id = c;
  perform notifier(p_profil, 'assistance', 'MAKCISS vous a répondu', left(trim(p_texte), 180), '#assistance/' || c); return i; end $f$;

-- Une question transmise à une personne et restée sans réponse : un rappel le lendemain, un autre deux jours après
create or replace function public.assistance_rappel() returns integer language plpgsql security definer set search_path = public as $f$
declare n int; begin
  select count(*) into n from (select m.profil_id, max(m.cree_le) le from assistance_messages m where m.escalade group by 1) q
    where (le between now() - interval '44 hours' and now() - interval '20 hours' or le between now() - interval '92 hours' and now() - interval '68 hours')
      and not exists (select 1 from assistance_messages f where f.profil_id = q.profil_id and f.de = 'fondateur' and f.cree_le > q.le);
  if n > 0 then perform notifier_fondateurs('assistance', n || ' membre(s) attendent votre réponse', 'Leur question est à l’Assistance depuis hier ou plus.', '#prive/assistance'); end if;
  return n; end $f$;
revoke all on function public.assistance_rappel() from public, anon, authenticated;
select cron.schedule('assistance-rappel', '35 8 * * *', 'select public.assistance_rappel()');
