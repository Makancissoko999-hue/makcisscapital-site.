// Langues du site MAKCISS CAPITAL : français (de base), espagnol, anglais.
// La langue du téléphone est détectée ; le choix du visiteur est gardé. Les textes non traduits restent en français.
(function () {
  var T = [
    // Navigation, en-tête, pied de page
    ['Aller au contenu', 'Ir al contenido', 'Skip to content'],
    ['Menu', 'Menú', 'Menu'], ['Fermer', 'Cerrar', 'Close'],
    ['Navigation principale', 'Navegación principal', 'Main navigation'],
    ['Accueil', 'Inicio', 'Home'], ['Catalogue', 'Catálogo', 'Catalogue'], ['Comment faire', 'Cómo funciona', 'How it works'],
    ['Acheter', 'Comprar', 'Buy'], ['Vendre', 'Vender', 'Sell'], ['Livrer', 'Repartir', 'Deliver'], ['Collaborer', 'Colaborar', 'Partner with us'],
    ['Espace membres', 'Área de miembros', 'Members area'], ['Se connecter', 'Iniciar sesión', 'Sign in'],
    ['Page introuvable', 'Página no encontrada', 'Page not found'],
    ['Cette page n’existe pas ou a été déplacée.', 'Esta página no existe o se ha movido.', 'This page does not exist or has moved.'],
    ['Retour à l’accueil', 'Volver al inicio', 'Back to home'],
    ['Un marché mondial sans stock. Nous réunissons ceux qui vendent et ceux qui cherchent, avec une vérification humaine à chaque étape.', 'Un mercado mundial sin stock. Reunimos a quienes venden y a quienes buscan, con una verificación humana en cada paso.', 'A worldwide market with no stock. We bring together those who sell and those who search, with a human check at every step.'],
    ['Le marché', 'El mercado', 'The market'], ['Convertisseur de devises', 'Conversor de divisas', 'Currency converter'],
    ['À propos', 'Quiénes somos', 'About'], ['Contact', 'Contacto', 'Contact'], ['Informations', 'Información', 'Information'],
    ['Mentions légales', 'Aviso legal', 'Legal notice'], ['Confidentialité', 'Privacidad', 'Privacy'],
    ['Ce site n’utilise aucun cookie de suivi.', 'Este sitio no usa cookies de seguimiento.', 'This site uses no tracking cookies.'],
    // Accueil
    ['Le marché est ouvert, partout dans le monde', 'El mercado está abierto, en todo el mundo', 'The market is open, all over the world'],
    ['Le marché du monde, dans votre téléphone.', 'El mercado del mundo, en tu teléfono.', 'The world’s market, in your phone.'],
    ['Achetez, vendez, livrez. Vendeurs vérifiés, discussion directe et livraison suivie.', 'Compra, vende, reparte. Vendedores verificados, chat directo y entrega con seguimiento.', 'Buy, sell, deliver. Verified sellers, direct chat and tracked delivery.'],
    ['✓ Vendeur vérifié', '✓ Vendedor verificado', '✓ Verified seller'], ['Livré · photo du livreur', 'Entregado · foto del repartidor', 'Delivered · courier’s photo'],
    ['Que cherchez-vous ?', '¿Qué buscas?', 'What are you looking for?'], ['Catégories', 'Categorías', 'Categories'],
    ['Nourriture', 'Comida', 'Food'], ['Agriculture', 'Agro', 'Farming'], ['Vêtements', 'Ropa', 'Clothing'], ['Téléphones', 'Teléfonos', 'Phones'],
    ['Construction', 'Obras', 'Building'], ['Machines', 'Máquinas', 'Machines'], ['Beauté', 'Belleza', 'Beauty'], ['Voitures', 'Coches', 'Cars'],
    ['Maison', 'Hogar', 'Home'], ['Autres', 'Otros', 'Other'],
    ['À la une', 'Destacados', 'Featured'], ['Faire ma publicité', 'Anunciarme', 'Advertise'],
    ['Nouveautés du marché', 'Novedades del mercado', 'New in the market'], ['Tout voir', 'Ver todo', 'See all'],
    ['Regardez comment faire', 'Mira cómo funciona', 'See how it works'], ['Plein écran', 'Pantalla completa', 'Full screen'],
    ['Les images défilent toutes seules. Touchez ‹ ou › pour aller à votre rythme.', 'Las imágenes avanzan solas. Toca ‹ o › para ir a tu ritmo.', 'The pictures play by themselves. Tap ‹ or › to go at your own pace.'],
    ['Vendeurs vérifiés', 'Vendedores verificados', 'Verified sellers'], ['Identité contrôlée avant toute vente.', 'Identidad comprobada antes de vender.', 'Identity checked before any sale.'],
    ['Argent protégé', 'Dinero protegido', 'Protected money'], ['Nous ne gardons jamais votre argent.', 'Nunca guardamos tu dinero.', 'We never hold your money.'],
    ['Discussion directe', 'Chat directo', 'Direct chat'], ['Messages, photos, vocaux et appels.', 'Mensajes, fotos, audios y llamadas.', 'Messages, photos, voice notes and calls.'],
    ['Livraison suivie', 'Entrega con seguimiento', 'Tracked delivery'], ['Confirmée par une photo du livreur.', 'Confirmada con una foto del repartidor.', 'Confirmed by the courier’s photo.'],
    ['Rejoignez le marché', 'Únete al mercado', 'Join the market'], ['Inscription gratuite pour acheter, vendre ou livrer.', 'Registro gratuito para comprar, vender o repartir.', 'Free sign-up to buy, sell or deliver.'],
    ['Créer mon compte gratuit', 'Crear mi cuenta gratis', 'Create my free account'], ['Créer mon compte', 'Crear mi cuenta', 'Create my account'],
    ['J’achète', 'Compro', 'I buy'], ['Je vends', 'Vendo', 'I sell'], ['Je livre', 'Reparto', 'I deliver'],
    ['Choisir un exemple', 'Elegir un ejemplo', 'Choose an example'], ['Voir le marché', 'Ver el mercado', 'See the market'],
    ['Étape précédente', 'Paso anterior', 'Previous step'], ['Étape suivante', 'Paso siguiente', 'Next step'], ['Pause', 'Pausa', 'Pause'], ['Lecture', 'Reproducir', 'Play'],
    // Publicités maison
    ['Vendez sans boutique : on vous trouve les acheteurs', 'Vende sin tienda: te encontramos compradores', 'Sell without a shop: we find you buyers'],
    ['Publiez vos produits gratuitement. Vendeurs vérifiés, paiement direct.', 'Publica tus productos gratis. Vendedores verificados, pago directo.', 'List your products for free. Verified sellers, direct payment.'],
    ['Dites ce que vous cherchez, on le trouve pour vous', 'Dinos qué buscas, lo encontramos por ti', 'Tell us what you need, we find it for you'],
    ['Le Courtier MAKCISS prévient les vendeurs qui l’ont.', 'El Corredor MAKCISS avisa a los vendedores que lo tienen.', 'The MAKCISS Broker alerts the sellers who have it.'],
    ['Devenez livreur MAKCISS', 'Hazte repartidor MAKCISS', 'Become a MAKCISS courier'],
    ['À moto, à vélo ou en camion : livrez près de chez vous.', 'En moto, bici o camión: reparte cerca de casa.', 'By motorbike, bike or truck: deliver near you.'],
    ['Usines, plateformes, marques : collaborons', 'Fábricas, plataformas, marcas: colaboremos', 'Factories, platforms, brands: let’s work together'],
    ['Catalogue ouvert, vendeurs vérifiés, la porte est ouverte.', 'Catálogo abierto, vendedores verificados, la puerta está abierta.', 'Open catalogue, verified sellers, our door is open.'],
    // Catalogue
    ['Les produits des vendeurs vérifiés. Chaque produit est contrôlé avant d’être publié. Pour commander ou écrire au vendeur, connectez-vous.', 'Los productos de vendedores verificados. Cada producto se revisa antes de publicarse. Para pedir o escribir al vendedor, inicia sesión.', 'Products from verified sellers. Every product is checked before it goes live. To order or message the seller, sign in.'],
    ['Rechercher un produit', 'Buscar un producto', 'Search for a product'], ['Catégorie', 'Categoría', 'Category'], ['Toutes les catégories', 'Todas las categorías', 'All categories'],
    ['Agroalimentaire', 'Alimentación', 'Food & drink'], ['Agriculture et matières premières', 'Agricultura y materias primas', 'Farming & raw materials'],
    ['Textile et mode', 'Textil y moda', 'Textiles & fashion'], ['Électronique', 'Electrónica', 'Electronics'], ['Matériaux de construction', 'Materiales de construcción', 'Building materials'],
    ['Machines et équipements', 'Maquinaria y equipos', 'Machinery & equipment'], ['Cosmétiques et beauté', 'Cosmética y belleza', 'Cosmetics & beauty'],
    ['Automobile et pièces', 'Automóvil y recambios', 'Cars & parts'], ['Maison et mobilier', 'Hogar y muebles', 'Home & furniture'], ['Autre', 'Otro', 'Other'],
    ['Trier', 'Ordenar', 'Sort'], ['Plus récents', 'Más recientes', 'Newest'], ['Prix : du moins cher', 'Precio: de menor a mayor', 'Price: low to high'], ['Prix : du plus cher', 'Precio: de mayor a menor', 'Price: high to low'],
    ['Livré dans quel pays ?', '¿Entrega en qué país?', 'Delivered to which country?'], ['Pays de livraison', 'País de entrega', 'Delivery country'], ['En promotion', 'En oferta', 'On sale'],
    ['Chargement du catalogue…', 'Cargando el catálogo…', 'Loading the catalogue…'], ['Chargement du produit…', 'Cargando el producto…', 'Loading the product…'], ['Chargement de la boutique…', 'Cargando la tienda…', 'Loading the shop…'],
    ['Vous avez des produits à vendre ?', '¿Tienes productos para vender?', 'Do you have products to sell?'],
    ['Créez un compte vendeur : après vérification, vos produits apparaissent ici.', 'Crea una cuenta de vendedor: tras la verificación, tus productos aparecen aquí.', 'Create a seller account: once verified, your products appear here.'],
    ['Le marché démarre. Les produits marqués EXEMPLE vous montrent comment ça marche : ils disparaissent quand les vrais vendeurs publient.', 'El mercado está empezando. Los productos marcados EJEMPLO te muestran cómo funciona: desaparecen cuando publican los vendedores reales.', 'The market is just starting. Products marked EXAMPLE show you how it works: they disappear as real sellers list.'],
    ['EXEMPLE', 'EJEMPLO', 'EXAMPLE'], ['Pas de photo', 'Sin foto', 'No photo'],
    ['Les premiers produits arrivent bientôt.', 'Los primeros productos llegan pronto.', 'The first products are coming soon.'],
    ['Aucun produit ne correspond.', 'Ningún producto coincide.', 'No product matches.'], ['Devenir vendeur', 'Hacerme vendedor', 'Become a seller'],
    ['Le catalogue n’a pas pu être chargé. Réessayez dans quelques minutes.', 'No se pudo cargar el catálogo. Inténtalo en unos minutos.', 'The catalogue could not load. Try again in a few minutes.'],
    // Exemples
    ['Riz parfumé, sac de 25 kg', 'Arroz aromático, saco de 25 kg', 'Fragrant rice, 25 kg bag'], ['Tablette tactile 11 pouces, neuve', 'Tableta de 11 pulgadas, nueva', '11-inch tablet, new'],
    ['Tissus brodés, coupon de 6 yards', 'Telas bordadas, corte de 6 yardas', 'Embroidered fabric, 6-yard cut'], ['Baskets blanches, du 40 au 45', 'Zapatillas blancas, del 40 al 45', 'White sneakers, sizes 40 to 45'],
    ['Parpaings de 15, le lot de 100', 'Bloques de hormigón de 15, lote de 100', '15 cm concrete blocks, lot of 100'], ['Mangues Kent, carton de 10 kg', 'Mangos Kent, caja de 10 kg', 'Kent mangoes, 10 kg box'],
    ['Machine à coudre mécanique, révisée', 'Máquina de coser mecánica, revisada', 'Mechanical sewing machine, serviced'], ['Panneaux solaires 450 W, le panneau', 'Paneles solares de 450 W, por panel', '450 W solar panels, per panel'],
    ['Crème visage hydratante, pot de 50 ml', 'Crema facial hidratante, tarro de 50 ml', 'Moisturising face cream, 50 ml jar'], ['4x4 diesel tout-terrain, occasion', '4x4 diésel todoterreno, de segunda mano', 'Diesel off-road 4x4, used'],
    ['Pneus camion d’occasion, lot de 4', 'Neumáticos de camión usados, lote de 4', 'Used truck tyres, set of 4'], ['Salon complet : canapés et fauteuils', 'Salón completo: sofás y sillones', 'Full living room: sofas and armchairs'],
    ['Vélo de route carbone', 'Bicicleta de carretera de carbono', 'Carbon road bike'], ['Oignons rouges, sac de 25 kg', 'Cebollas rojas, saco de 25 kg', 'Red onions, 25 kg bag'],
    // Page produit et boutique
    ['‹ Retour au marché', '‹ Volver al mercado', '‹ Back to the market'], ['Commander', 'Pedir', 'Order'], ['Écrire au vendeur', 'Escribir al vendedor', 'Message the seller'],
    ['Vous payez le vendeur directement. MAKCISS CAPITAL ne garde jamais votre argent. Livraison confirmée par une photo du livreur.', 'Pagas directamente al vendedor. MAKCISS CAPITAL nunca guarda tu dinero. Entrega confirmada con una foto del repartidor.', 'You pay the seller directly. MAKCISS CAPITAL never holds your money. Delivery confirmed by the courier’s photo.'],
    ['Partager sur WhatsApp', 'Compartir por WhatsApp', 'Share on WhatsApp'], ['Copier le lien', 'Copiar el enlace', 'Copy the link'], ['Lien copié', 'Enlace copiado', 'Link copied'], ['Partager…', 'Compartir…', 'Share…'],
    ['Ce produit n’est plus en vente.', 'Este producto ya no está a la venta.', 'This product is no longer for sale.'], ['Rupture de stock', 'Agotado', 'Out of stock'],
    ['Nouveau vendeur', 'Vendedor nuevo', 'New seller'], ['Voir sa boutique ›', 'Ver su tienda ›', 'See the shop ›'], ['Boutique introuvable.', 'Tienda no encontrada.', 'Shop not found.'],
    ['Cette boutique n’a pas de produit en vente pour l’instant.', 'Esta tienda no tiene productos a la venta por ahora.', 'This shop has no products for sale yet.'],
    // Livrer, acheter, vendre, partenaires, contact
    ['Devenez livreur', 'Hazte repartidor', 'Become a courier'], ['Devenir livreur', 'Hacerme repartidor', 'Become a courier'],
    ['Recevez des livraisons près de chez vous. Chaque remise est confirmée par une photo, et tout le monde voit où en est la commande.', 'Recibe entregas cerca de casa. Cada entrega se confirma con una foto, y todos ven en qué punto está el pedido.', 'Get deliveries near you. Every handover is confirmed with a photo, and everyone can see where the order is.'],
    ['Inscrivez-vous et faites vérifier votre identité', 'Regístrate y verifica tu identidad', 'Sign up and get your identity checked'], ['Recevez une livraison et discutez avec le client', 'Recibe una entrega y habla con el cliente', 'Get a delivery and chat with the customer'],
    ['Récupérez le colis et livrez', 'Recoge el paquete y entrégalo', 'Pick up the parcel and deliver it'], ['Prenez une photo pour confirmer', 'Haz una foto para confirmar', 'Take a photo to confirm'],
    ['Prêt à livrer ?', '¿Listo para repartir?', 'Ready to deliver?'], ['Créez votre compte livreur. Il est activé après vérification.', 'Crea tu cuenta de repartidor. Se activa tras la verificación.', 'Create your courier account. It is activated after verification.'],
    ['Dites-nous ce que vous cherchez', 'Dinos qué buscas', 'Tell us what you are looking for'],
    ['Un produit, une quantité, un budget, un pays de livraison. Nous cherchons le fournisseur, nous le vérifions, puis nous vous mettons en relation.', 'Un producto, una cantidad, un presupuesto, un país de entrega. Buscamos al proveedor, lo verificamos y te ponemos en contacto.', 'A product, a quantity, a budget, a delivery country. We find the supplier, check them, then put you in touch.'],
    ['Ce qui se passe après votre demande', 'Qué pasa después de tu solicitud', 'What happens after your request'], ['Relecture', 'Revisión', 'Review'], ['Recherche', 'Búsqueda', 'Search'], ['Mise en relation', 'Contacto', 'Introduction'],
    ['Une personne relit votre demande et vous contacte si une précision manque.', 'Una persona revisa tu solicitud y te contacta si falta algún detalle.', 'A person reviews your request and contacts you if a detail is missing.'],
    ['Nous comparons votre besoin aux vendeurs partenaires et cherchons de nouveaux fournisseurs si besoin.', 'Comparamos tu necesidad con los vendedores asociados y buscamos nuevos proveedores si hace falta.', 'We match your need with partner sellers and look for new suppliers if needed.'],
    ['Nous vous présentons le fournisseur retenu. Vous traitez directement avec lui, prix et livraison compris.', 'Te presentamos al proveedor elegido. Tratas directamente con él, precio y entrega incluidos.', 'We introduce you to the chosen supplier. You deal with them directly, price and delivery included.'],
    ['Ce que vous pouvez demander', 'Qué puedes pedir', 'What you can ask for'], ['Questions fréquentes', 'Preguntas frecuentes', 'Frequently asked questions'],
    ['Est-ce payant pour l’acheteur ?', '¿Tiene coste para el comprador?', 'Does the buyer pay anything?'],
    ['L’inscription et la commande sont gratuites pour l’acheteur. Notre commission est payée par le vendeur, selon un accord signé avec lui.', 'El registro y el pedido son gratuitos para el comprador. Nuestra comisión la paga el vendedor, según un acuerdo firmado con él.', 'Signing up and ordering are free for buyers. Our commission is paid by the seller, under an agreement signed with them.'],
    ['À qui est-ce que je paie ?', '¿A quién pago?', 'Who do I pay?'],
    ['Directement au vendeur, ou par un prestataire de paiement réglementé. MAKCISS CAPITAL ne détient jamais votre argent.', 'Directamente al vendedor, o mediante un proveedor de pagos regulado. MAKCISS CAPITAL nunca guarda tu dinero.', 'The seller directly, or through a regulated payment provider. MAKCISS CAPITAL never holds your money.'],
    ['Trouvez votre fournisseur', 'Encuentra tu proveedor', 'Find your supplier'],
    ['Créez votre compte client en deux minutes, puis parcourez le catalogue ou écrivez aux vendeurs.', 'Crea tu cuenta de cliente en dos minutos y recorre el catálogo o escribe a los vendedores.', 'Create your customer account in two minutes, then browse the catalogue or message sellers.'],
    ['Vendez plus loin, sans changer votre façon de travailler', 'Vende más lejos, sin cambiar tu forma de trabajar', 'Sell further, without changing how you work'],
    ['Vous gardez votre stock, vos prix et votre livraison. Nous présentons vos produits aux acheteurs qui les cherchent.', 'Mantienes tu stock, tus precios y tu entrega. Presentamos tus productos a los compradores que los buscan.', 'You keep your stock, prices and delivery. We show your products to the buyers looking for them.'],
    ['Pour qui ?', '¿Para quién?', 'Who is it for?'], ['Devenir partenaire', 'Hacerme socio', 'Become a partner'], ['Notre commission', 'Nuestra comisión', 'Our commission'],
    ['Inscription gratuite. L’abonnement Pro est facultatif.', 'Registro gratuito. La suscripción Pro es opcional.', 'Free sign-up. The Pro subscription is optional.'],
    ['Collaborons', 'Colaboremos', 'Let’s work together'], ['Plateformes et marketplaces', 'Plataformas y marketplaces', 'Platforms & marketplaces'], ['Usines et fournisseurs', 'Fábricas y proveedores', 'Factories & suppliers'],
    ['Transport et livraison', 'Transporte y entrega', 'Transport & delivery'], ['Marques et grossistes', 'Marcas y mayoristas', 'Brands & wholesalers'], ['Ce que nous apportons', 'Lo que aportamos', 'What we bring'],
    ['Proposer une collaboration', 'Proponer una colaboración', 'Propose a partnership'], ['Envoyer', 'Enviar', 'Send'], ['Votre nom', 'Tu nombre', 'Your name'], ['Pays', 'País', 'Country'],
    ['Montant', 'Importe', 'Amount'], ['De', 'De', 'From'], ['Vers', 'A', 'To'], ['Inverser les devises', 'Invertir divisas', 'Swap currencies'], ['Chargement des taux…', 'Cargando los tipos…', 'Loading rates…'],
    ['Une affaire', 'Un negocio', 'A deal'], ['Par email', 'Por correo', 'By email'], ['Vos données', 'Tus datos', 'Your data'], ['Politique de confidentialité', 'Política de privacidad', 'Privacy policy'],
    // Guide en images
    ['Touchez « J’achète ».', 'Toca «Compro».', 'Tap “I buy”.'],
    ['Écrivez votre nom, votre email et un mot de passe. Touchez « Créer mon compte ».', 'Escribe tu nombre, tu correo y una contraseña. Toca «Crear mi cuenta».', 'Type your name, email and a password. Tap “Create my account”.'],
    ['Ouvrez votre email et touchez le bouton pour confirmer.', 'Abre tu correo y toca el botón para confirmar.', 'Open your email and tap the button to confirm.'],
    ['Prenez en photo votre pièce d’identité, puis un selfie avec la pièce.', 'Haz una foto de tu documento de identidad y luego un selfi con él.', 'Take a photo of your ID, then a selfie holding it.'],
    ['MAKCISS vérifie votre pièce. Ensuite votre compte s’ouvre.', 'MAKCISS revisa tu documento. Después tu cuenta se abre.', 'MAKCISS checks your ID. Then your account opens.'],
    ['Touchez l’image de ce que vous cherchez.', 'Toca la imagen de lo que buscas.', 'Tap the picture of what you are looking for.'],
    ['Regardez le produit, le prix et les étoiles du vendeur. Touchez « Commander ».', 'Mira el producto, el precio y las estrellas del vendedor. Toca «Pedir».', 'Look at the product, the price and the seller’s stars. Tap “Order”.'],
    ['Écrivez la quantité et votre adresse. Vous payez à la livraison ou avec le vendeur.', 'Escribe la cantidad y tu dirección. Pagas al recibir o con el vendedor.', 'Enter the quantity and your address. You pay on delivery or with the seller.'],
    ['Parlez au vendeur : écrivez, envoyez une photo ou un message vocal.', 'Habla con el vendedor: escribe, envía una foto o un audio.', 'Talk to the seller: write, send a photo or a voice note.'],
    ['Vous pouvez aussi l’appeler, avec ou sans vidéo.', 'También puedes llamarle, con o sin vídeo.', 'You can also call them, with or without video.'],
    ['Le livreur apporte la commande. Il prend une photo comme preuve.', 'El repartidor trae el pedido. Hace una foto como prueba.', 'The courier brings the order and takes a photo as proof.'],
    ['Donnez des étoiles au vendeur.', 'Da estrellas al vendedor.', 'Give the seller stars.'],
    ['Un problème ou une arnaque ? Touchez « Signaler ». MAKCISS s’en occupe.', '¿Un problema o una estafa? Toca «Denunciar». MAKCISS se encarga.', 'A problem or a scam? Tap “Report”. MAKCISS handles it.'],
    ['Touchez « Je vends ».', 'Toca «Vendo».', 'Tap “I sell”.'], ['Touchez « Je livre ».', 'Toca «Reparto».', 'Tap “I deliver”.'],
    ['Créez votre compte avec votre nom, votre email et un mot de passe.', 'Crea tu cuenta con tu nombre, tu correo y una contraseña.', 'Create your account with your name, email and a password.'],
    ['Montrez votre pièce d’identité et faites un selfie avec elle.', 'Muestra tu documento de identidad y hazte un selfi con él.', 'Show your ID and take a selfie with it.'],
    ['MAKCISS vérifie. Ensuite vous pouvez vendre.', 'MAKCISS lo revisa. Después puedes vender.', 'MAKCISS checks. Then you can sell.'],
    ['Prenez votre produit en photo, bien éclairé et en entier.', 'Haz una foto de tu producto, bien iluminado y entero.', 'Photograph your product, well lit and in full.'],
    ['Écrivez le nom, le prix et les pays où vous livrez. Touchez « Envoyer pour vérification ».', 'Escribe el nombre, el precio y los países donde entregas. Toca «Enviar para verificación».', 'Enter the name, the price and the countries you deliver to. Tap “Send for review”.'],
    ['Quand MAKCISS valide, votre produit apparaît au marché. Vous pouvez aussi faire une publicité.', 'Cuando MAKCISS lo valida, tu producto aparece en el mercado. También puedes anunciarte.', 'Once MAKCISS approves, your product appears in the market. You can also advertise.'],
    ['Une commande arrive : touchez « Accepter ».', 'Llega un pedido: toca «Aceptar».', 'An order arrives: tap “Accept”.'],
    ['Parlez au client pour préparer la livraison.', 'Habla con el cliente para preparar la entrega.', 'Talk to the customer to prepare the delivery.'],
    ['Le livreur emporte le colis et le livre au client.', 'El repartidor recoge el paquete y lo entrega al cliente.', 'The courier picks up the parcel and delivers it.'],
    ['Créez votre compte.', 'Crea tu cuenta.', 'Create your account.'], ['MAKCISS vérifie. Ensuite vous recevez des livraisons.', 'MAKCISS lo revisa. Después recibes entregas.', 'MAKCISS checks. Then you receive deliveries.'],
    ['Allez chercher le colis chez le vendeur. Touchez « Colis récupéré ».', 'Recoge el paquete en casa del vendedor. Toca «Paquete recogido».', 'Collect the parcel from the seller. Tap “Parcel collected”.'],
    ['Parlez au client et au vendeur dans la discussion de la commande.', 'Habla con el cliente y el vendedor en el chat del pedido.', 'Talk to the customer and the seller in the order chat.'],
    ['Chez le client, prenez une photo de la livraison et confirmez.', 'En casa del cliente, haz una foto de la entrega y confirma.', 'At the customer’s, take a photo of the delivery and confirm.'],
    // Application : barre et boutons principaux
    ['Le marché', 'El mercado', 'The market'], ['Je cherche', 'Busco', 'Looking for'], ['Commandes', 'Pedidos', 'Orders'], ['Livraisons', 'Entregas', 'Deliveries'], ['Messages', 'Mensajes', 'Messages'],
    ['Mes produits', 'Mis productos', 'My products'], ['Profil', 'Perfil', 'Profile'], ['Privé', 'Privado', 'Private'], ['Identité', 'Identidad', 'Identity'],
    ['Mes commandes', 'Mis pedidos', 'My orders'], ['Mon profil', 'Mi perfil', 'My profile'], ['Se déconnecter', 'Cerrar sesión', 'Sign out'], ['Enregistrer', 'Guardar', 'Save'],
    ['Discuter', 'Chatear', 'Chat'], ['Accepter', 'Aceptar', 'Accept'], ['Refuser', 'Rechazar', 'Decline'], ['Annuler', 'Cancelar', 'Cancel'],
    ['Envoyer la commande', 'Enviar el pedido', 'Place the order'], ['Notifications', 'Notificaciones', 'Notifications'], ['Mon argent', 'Mi dinero', 'My money'],
    ['Inviter des gens', 'Invitar a gente', 'Invite people'], ['Mes invités', 'Mis invitados', 'My invitees'], ['♡ Favori', '♡ Favorito', '♡ Favourite'], ['♥ Dans mes favoris', '♥ En mis favoritos', '♥ In my favourites'],
    ['♥ Mes favoris', '♥ Mis favoritos', '♥ My favourites'], ['+ Publier une vidéo', '+ Publicar un vídeo', '+ Post a video'], ['Voir le produit', 'Ver el producto', 'See the product'],
    ['Commandée', 'Pedido', 'Ordered'], ['Acceptée', 'Aceptado', 'Accepted'], ['Livreur trouvé', 'Repartidor asignado', 'Courier found'], ['En route', 'En camino', 'On the way'], ['Livrée', 'Entregado', 'Delivered'],
    ['Comment payer le vendeur', 'Cómo pagar al vendedor', 'How to pay the seller'], ['Ajouter un produit', 'Añadir un producto', 'Add a product'], ['Envoyer pour vérification', 'Enviar para verificación', 'Send for review'],
    ['Mettre en promotion', 'Poner en oferta', 'Put on sale'], ['Voir', 'Ver', 'View'], ['Retirer', 'Retirar', 'Remove'], ['Publié', 'Publicado', 'Live'], ['En vérification', 'En revisión', 'Under review'],
    ['Publier ma vidéo', 'Publicar mi vídeo', 'Post my video'], ['Chargement des vidéos…', 'Cargando los vídeos…', 'Loading videos…'], ['Les premières vidéos arrivent.', 'Llegan los primeros vídeos.', 'The first videos are coming.'],
    ['Vendeurs : filmez votre produit, votre boutique ou une livraison. Après vérification, tout le monde la verra ici.', 'Vendedores: graba tu producto, tu tienda o una entrega. Tras la verificación, todos lo verán aquí.', 'Sellers: film your product, your shop or a delivery. Once reviewed, everyone will see it here.'], ['Vendeur MAKCISS', 'Vendedor MAKCISS', 'MAKCISS seller'],
    ['Commerce mondial', 'Comercio mundial', 'World trade'], ['Le marché cette semaine', 'El mercado esta semana', 'The market this week'], ['Nouveau produit', 'Producto nuevo', 'New product'], ['Publicité', 'Publicidad', 'Ad'],
    ['Devises du jour', 'Divisas del día', 'Today’s currencies'], ['Les taux de change du jour', 'Los tipos de cambio del día', 'Today’s exchange rates'], ['Convertir un montant', 'Convertir un importe', 'Convert an amount'],
    ['Lire la source', 'Leer la fuente', 'Read the source'], ['Voir les opportunités', 'Ver las oportunidades', 'See the opportunities'], ['Proposer une collaboration', 'Proponer una colaboración', 'Propose a partnership'],
    ['Nouvelle du commerce mondial. Touchez pour lire la source.', 'Noticia del comercio mundial. Toca para leer la fuente.', 'World trade news. Tap to read the source.'], ['Banque centrale européenne', 'Banco Central Europeo', 'European Central Bank'],
    ['Radar MAKCISS (journaux officiels)', 'Radar MAKCISS (diarios oficiales)', 'MAKCISS Radar (official journals)'], ['Marché MAKCISS', 'Mercado MAKCISS', 'MAKCISS market'], ['📁 Dossier du Chercheur', '📁 Expediente del Investigador', '📁 Researcher’s file'],
    ['Email', 'Correo', 'Email'], ['Mot de passe', 'Contraseña', 'Password'], ['Connexion', 'Inicio de sesión', 'Sign in'], ['Inscription', 'Registro', 'Sign up'],
    // ---------- Application : écrans des membres ----------
    ['Client', 'Cliente', 'Customer'], ['Vendeur', 'Vendedor', 'Seller'], ['Livreur', 'Repartidor', 'Courier'],
    ['Nouvelle', 'Nuevo', 'New'], ['Acceptée par le vendeur', 'Aceptado por el vendedor', 'Accepted by the seller'], ['Refusée', 'Rechazado', 'Declined'], ['En livraison', 'En reparto', 'Out for delivery'], ['Annulée', 'Cancelado', 'Cancelled'],
    ['Email ou mot de passe incorrect.', 'Correo o contraseña incorrectos.', 'Wrong email or password.'],
    ['Un compte existe déjà avec cet email. Connectez-vous.', 'Ya existe una cuenta con este correo. Inicia sesión.', 'An account already exists with this email. Sign in.'],
    ['Confirmez d’abord votre email : ouvrez le lien reçu dans votre boîte.', 'Confirma primero tu correo: abre el enlace que recibiste.', 'Confirm your email first: open the link you received.'],
    ['Le mot de passe doit contenir au moins 8 caractères.', 'La contraseña debe tener al menos 8 caracteres.', 'The password must have at least 8 characters.'],
    ['Fermer l’exemple', 'Cerrar el ejemplo', 'Close the example'], ['Exemple en images', 'Ejemplo con imágenes', 'Picture example'], ['Voir l’exemple en images', 'Ver el ejemplo con imágenes', 'See the picture example'],
    ['Mot de passe changé. Vous êtes connecté.', 'Contraseña cambiada. Has iniciado sesión.', 'Password changed. You are signed in.'], ['Nouveau mot de passe', 'Nueva contraseña', 'New password'],
    ['Au moins 8 caractères.', 'Al menos 8 caracteres.', 'At least 8 characters.'], ['Enregistrer le mot de passe', 'Guardar la contraseña', 'Save the password'],
    ['Navigation de l’application', 'Navegación de la aplicación', 'App navigation'], ['Je suis', 'Soy', 'I am'], ['Nom complet', 'Nombre completo', 'Full name'],
    ['Téléphone avec indicatif', 'Teléfono con prefijo', 'Phone with country code'], ['Ville', 'Ciudad', 'City'], ['Nom de votre commerce (facultatif)', 'Nombre de tu negocio (opcional)', 'Your business name (optional)'],
    ['Compte créé. Ouvrez le lien reçu par email pour confirmer, puis connectez-vous.', 'Cuenta creada. Abre el enlace recibido por correo para confirmar y luego inicia sesión.', 'Account created. Open the link in your email to confirm, then sign in.'],
    ['Nouvel email de confirmation envoyé. Regardez aussi dans les spams.', 'Nuevo correo de confirmación enviado. Mira también en spam.', 'New confirmation email sent. Check your spam folder too.'],
    ['Renvoyer l’email de confirmation', 'Reenviar el correo de confirmación', 'Resend the confirmation email'], ['politique de confidentialité', 'política de privacidad', 'privacy policy'],
    ['Saisissez d’abord votre email, puis touchez « Mot de passe oublié ».', 'Escribe primero tu correo y toca «¿Olvidaste la contraseña?».', 'Enter your email first, then tap “Forgot password”.'],
    ['Si un compte existe avec cet email, un lien pour choisir un nouveau mot de passe vient d’être envoyé.', 'Si existe una cuenta con este correo, acabamos de enviar un enlace para elegir una nueva contraseña.', 'If an account exists with this email, a link to choose a new password has just been sent.'],
    ['Mot de passe oublié ?', '¿Olvidaste la contraseña?', 'Forgot password?'], ['Pas encore de compte ?', '¿Aún no tienes cuenta?', 'No account yet?'], ['Déjà inscrit ?', '¿Ya tienes cuenta?', 'Already registered?'], ['Créer un compte', 'Crear una cuenta', 'Create an account'],
    ['Tout', 'Todo', 'All'],
    ['Le marché démarre. Les produits marqués EXEMPLE vous montrent comment ça marche : touchez-en un pour voir comment acheter.', 'El mercado está empezando. Los productos marcados EJEMPLO te muestran cómo funciona: toca uno para ver cómo comprar.', 'The market is just starting. Products marked EXAMPLE show you how it works: tap one to see how to buy.'],
    ['Nouveau ? Regardez comment acheter, en images, en 1 minute.', '¿Nuevo? Mira cómo comprar, con imágenes, en 1 minuto.', 'New here? See how to buy, in pictures, in 1 minute.'],
    ['Nouveau ? Regardez comment vendre votre premier produit.', '¿Nuevo? Mira cómo vender tu primer producto.', 'New here? See how to sell your first product.'],
    ['Nouveau ? Regardez comment se passe une livraison.', '¿Nuevo? Mira cómo es una entrega.', 'New here? See how a delivery works.'],
    ['Aucun produit pour le moment', 'Ningún producto por ahora', 'No products yet'], ['Les produits apparaissent ici dès qu’un vendeur vérifié les publie.', 'Los productos aparecen aquí en cuanto un vendedor verificado los publica.', 'Products appear here as soon as a verified seller lists them.'],
    ['Produit introuvable.', 'Producto no encontrado.', 'Product not found.'], ['Adresse de livraison', 'Dirección de entrega', 'Delivery address'], ['Téléphone pour le livreur', 'Teléfono para el repartidor', 'Phone for the courier'], ['Note pour le vendeur', 'Nota para el vendedor', 'Note for the seller'],
    ['Vous payez le vendeur directement (à la livraison ou selon ses instructions, visibles dès qu’il accepte). MAKCISS CAPITAL ne détient jamais votre argent.', 'Pagas directamente al vendedor (al recibir o según sus instrucciones, visibles cuando acepta). MAKCISS CAPITAL nunca guarda tu dinero.', 'You pay the seller directly (on delivery or following their instructions, shown once they accept). MAKCISS CAPITAL never holds your money.'],
    ['Retour au catalogue', 'Volver al catálogo', 'Back to the catalogue'], ['C’est votre produit.', 'Es tu producto.', 'This is your product.'],
    ['Mes livraisons', 'Mis entregas', 'My deliveries'], ['Toutes les commandes', 'Todos los pedidos', 'All orders'], ['Aucune commande', 'Ningún pedido', 'No orders'],
    ['Parcourez le catalogue pour passer votre première commande.', 'Recorre el catálogo para hacer tu primer pedido.', 'Browse the catalogue to place your first order.'], ['Les commandes apparaîtront ici.', 'Los pedidos aparecerán aquí.', 'Orders will appear here.'], ['Voir le catalogue', 'Ver el catálogo', 'See the catalogue'],
    ['Suivi de la commande', 'Seguimiento del pedido', 'Order tracking'], ['Annuler cette commande ?', '¿Cancelar este pedido?', 'Cancel this order?'], ['Colis récupéré', 'Paquete recogido', 'Parcel collected'],
    ['Photo de livraison et confirmer', 'Foto de entrega y confirmar', 'Delivery photo and confirm'], ['Attribuer un livreur', 'Asignar un repartidor', 'Assign a courier'],
    ['Vous payez le vendeur directement. Ne payez jamais quelqu’un d’autre au nom de MAKCISS.', 'Pagas directamente al vendedor. Nunca pagues a otra persona en nombre de MAKCISS.', 'You pay the seller directly. Never pay anyone else in the name of MAKCISS.'],
    ['Le vendeur n’a pas indiqué de moyen de paiement : demandez-lui dans « Discuter ».', 'El vendedor no ha indicado forma de pago: pregúntale en «Chatear».', 'The seller has not set a payment method: ask them in “Chat”.'],
    ['Merci pour votre avis.', 'Gracias por tu opinión.', 'Thanks for your review.'], ['Voir la preuve', 'Ver la prueba', 'See the proof'], ['Produit', 'Producto', 'Product'],
    ['Aucune conversation', 'Ninguna conversación', 'No conversations'], ['Écrivez à un vendeur depuis une fiche produit, ou discutez d’une commande.', 'Escribe a un vendedor desde una ficha de producto o habla de un pedido.', 'Message a seller from a product page, or chat about an order.'],
    ['Conversation', 'Conversación', 'Conversation'], ['Conversation introuvable.', 'Conversación no encontrada.', 'Conversation not found.'], ['Écrire un message', 'Escribir un mensaje', 'Write a message'], ['Message', 'Mensaje', 'Message'],
    ['Enregistrer un message vocal', 'Grabar un audio', 'Record a voice note'], ['🤖 Assistant automatique MAKCISS', '🤖 Asistente automático MAKCISS', '🤖 MAKCISS automatic assistant'], ['Photo envoyée', 'Foto enviada', 'Photo sent'], ['Document', 'Documento', 'Document'],
    ['Voir le produit et commander', 'Ver el producto y pedir', 'See the product and order'], ['Fichier trop lourd (25 Mo maximum).', 'Archivo demasiado grande (25 MB como máximo).', 'File too large (25 MB maximum).'], ['Envoi en cours…', 'Enviando…', 'Sending…'],
    ['Ce navigateur ne permet pas d’enregistrer un message vocal.', 'Este navegador no permite grabar audios.', 'This browser cannot record voice notes.'], ['Enregistrement… touchez le bouton rouge pour envoyer.', 'Grabando… toca el botón rojo para enviar.', 'Recording… tap the red button to send.'],
    ['Micro refusé : autorisez-le dans votre navigateur.', 'Micrófono denegado: permítelo en tu navegador.', 'Microphone blocked: allow it in your browser.'], ['Envoyer une photo', 'Enviar una foto', 'Send a photo'], ['Envoyer un document', 'Enviar un documento', 'Send a document'],
    ['Code à 6 chiffres', 'Código de 6 cifras', '6-digit code'], ['Valider', 'Validar', 'Confirm'], ['Code de sécurité', 'Código de seguridad', 'Security code'],
    ['Code incorrect. Regardez l’application et réessayez.', 'Código incorrecto. Mira la aplicación y vuelve a intentarlo.', 'Wrong code. Check the app and try again.'],
    ['Ouvrez votre application d’authentification et écrivez le code à 6 chiffres de MAKCISS CAPITAL.', 'Abre tu aplicación de autenticación y escribe el código de 6 cifras de MAKCISS CAPITAL.', 'Open your authenticator app and enter the 6-digit MAKCISS CAPITAL code.'],
    ['🛡 Double protection active', '🛡 Doble protección activa', '🛡 Two-step protection on'], ['Un code à 6 chiffres est demandé à chaque connexion.', 'Se pide un código de 6 cifras en cada inicio de sesión.', 'A 6-digit code is asked at each sign-in.'],
    ['🛡 Protéger mon compte avec un code', '🛡 Proteger mi cuenta con un código', '🛡 Protect my account with a code'],
    ['Même si quelqu’un vole votre mot de passe, il ne pourra pas entrer sans le code de votre téléphone.', 'Aunque alguien robe tu contraseña, no podrá entrar sin el código de tu teléfono.', 'Even if someone steals your password, they cannot get in without your phone’s code.'],
    ['Préparation…', 'Preparando…', 'Preparing…'], ['Activer', 'Activar', 'Turn on'], ['Code incorrect. Réessayez avec le code affiché maintenant.', 'Código incorrecto. Prueba con el código que aparece ahora.', 'Wrong code. Try the code shown now.'],
    ['Installez « Google Authenticator » (gratuit, App Store ou Play Store).', 'Instala «Google Authenticator» (gratis, App Store o Play Store).', 'Install “Google Authenticator” (free, App Store or Play Store).'],
    ['Touchez ce bouton : il ajoute MAKCISS dans l’application.', 'Toca este botón: añade MAKCISS a la aplicación.', 'Tap this button: it adds MAKCISS to the app.'], ['Ajouter dans Google Authenticator', 'Añadir a Google Authenticator', 'Add to Google Authenticator'],
    ['Le bouton ne marche pas ? Autres façons', '¿No funciona el botón? Otras formas', 'Button not working? Other ways'], ['Copiée', 'Copiada', 'Copied'], ['Copier', 'Copiar', 'Copy'], ['Code QR', 'Código QR', 'QR code'],
    ['Depuis un autre téléphone, vous pouvez aussi scanner ce code :', 'Desde otro teléfono también puedes escanear este código:', 'From another phone you can also scan this code:'],
    ['Revenez ici et écrivez le code à 6 chiffres affiché pour MAKCISS (il change toutes les 30 secondes) :', 'Vuelve aquí y escribe el código de 6 cifras de MAKCISS (cambia cada 30 segundos):', 'Come back here and enter the 6-digit MAKCISS code (it changes every 30 seconds):'],
    ['Activer la double protection', 'Activar la doble protección', 'Turn on two-step protection'],
    ['Aucune notification', 'Ninguna notificación', 'No notifications'], ['Messages, commandes, livraisons : tout ce qui vous concerne arrivera ici.', 'Mensajes, pedidos, entregas: todo lo que te concierne llegará aquí.', 'Messages, orders, deliveries: everything about you will arrive here.'],
    ['Notifications activées sur cet appareil.', 'Notificaciones activadas en este dispositivo.', 'Notifications turned on for this device.'], ['Recevoir les notifications sur iPhone', 'Recibir notificaciones en iPhone', 'Get notifications on iPhone'],
    ['Être prévenu sur ce téléphone', 'Recibir avisos en este teléfono', 'Get alerts on this phone'], ['Messages, commandes, livraisons : même quand l’application est fermée.', 'Mensajes, pedidos, entregas: incluso con la aplicación cerrada.', 'Messages, orders, deliveries: even when the app is closed.'],
    ['Appel vidéo MAKCISS', 'Videollamada MAKCISS', 'MAKCISS video call'], ['Appel audio MAKCISS', 'Llamada MAKCISS', 'MAKCISS voice call'], ['Décrocher', 'Contestar', 'Answer'], ['Appel refusé.', 'Llamada rechazada.', 'Call declined.'],
    ['Couper le micro', 'Silenciar el micrófono', 'Mute'], ['Micro coupé', 'Micrófono silenciado', 'Muted'], ['Couper la caméra', 'Apagar la cámara', 'Camera off'], ['Caméra coupée', 'Cámara apagada', 'Camera is off'], ['Raccrocher', 'Colgar', 'Hang up'],
    ['Sonnerie…', 'Llamando…', 'Ringing…'], ['Pas de réponse.', 'Sin respuesta.', 'No answer.'], ['Connexion…', 'Conectando…', 'Connecting…'], ['En communication', 'En llamada', 'In call'],
    ['Vidéo chiffrée de bout en bout.', 'Vídeo cifrado de extremo a extremo.', 'End-to-end encrypted video.'], ['Appel audio chiffré de bout en bout.', 'Llamada cifrada de extremo a extremo.', 'End-to-end encrypted call.'], ['Appel terminé.', 'Llamada terminada.', 'Call ended.'],
    ['Votre compte vendeur est en vérification. Vous pourrez publier dès qu’il sera activé.', 'Tu cuenta de vendedor está en revisión. Podrás publicar en cuanto se active.', 'Your seller account is under review. You can list as soon as it is activated.'],
    ['Produit envoyé. Il sera visible dans le catalogue après vérification.', 'Producto enviado. Será visible en el catálogo tras la verificación.', 'Product sent. It will appear in the catalogue after review.'],
    ['Titre', 'Título', 'Title'], ['Description', 'Descripción', 'Description'], ['Prix', 'Precio', 'Price'], ['Devise', 'Moneda', 'Currency'], ['Unité', 'Unidad', 'Unit'], ['Quantité disponible', 'Cantidad disponible', 'Quantity available'],
    ['Séparés par des virgules.', 'Separados por comas.', 'Separated by commas.'], ['Photos (6 maximum)', 'Fotos (6 como máximo)', 'Photos (6 maximum)'],
    ['vues (7 jours)', 'visitas (7 días)', 'views (7 days)'], ['vues (30 jours)', 'visitas (30 días)', 'views (30 days)'], ['commandes en cours', 'pedidos en curso', 'orders in progress'], ['ventes livrées', 'ventas entregadas', 'delivered sales'], ['favoris', 'favoritos', 'favourites'], ['produits en ligne', 'productos en línea', 'products live'],
    ['Voir ma boutique publique', 'Ver mi tienda pública', 'See my public shop'], ['Partager ma boutique', 'Compartir mi tienda', 'Share my shop'], ['Factures, formule, comment mes clients me paient', 'Facturas, plan, cómo me pagan mis clientes', 'Invoices, plan, how my customers pay me'],
    ['Pub vidéo', 'Anuncio en vídeo', 'Video ad'], ['Créer une vidéo de mon produit pour MAXIS TV', 'Crear un vídeo de mi producto para MAXIS TV', 'Make a video of my product for MAXIS TV'],
    ['Des acheteurs cherchent', 'Compradores que buscan', 'Buyers are looking'], ['Opportunités : grands acheteurs dans le monde', 'Oportunidades: grandes compradores en el mundo', 'Opportunities: big buyers worldwide'], ['Mes publicités', 'Mis anuncios', 'My ads'],
    ['Des administrations et des projets achètent ce que vous vendez. Ouvrez l’annonce officielle pour voir les conditions et y répondre. MAKCISS vous aide : écrivez-nous dans Messages.', 'Administraciones y proyectos compran lo que vendes. Abre el anuncio oficial para ver las condiciones y responder. MAKCISS te ayuda: escríbenos en Mensajes.', 'Governments and projects are buying what you sell. Open the official notice to see the terms and respond. MAKCISS helps: message us.'],
    ['Voir l’annonce officielle', 'Ver el anuncio oficial', 'See the official notice'], ['Aucun produit', 'Ningún producto', 'No products'], ['Ajoutez votre premier produit avec le formulaire.', 'Añade tu primer producto con el formulario.', 'Add your first product with the form.'],
    ['Accepter les commandes automatiquement', 'Aceptar pedidos automáticamente', 'Accept orders automatically'], ['Stock', 'Stock', 'Stock'],
    ['Promotion lancée : le prix barré s’affiche partout. L’ancien prix reviendra tout seul.', 'Oferta lanzada: el precio tachado se muestra en todas partes. El precio anterior volverá solo.', 'Sale started: the crossed-out price shows everywhere. The old price comes back by itself.'],
    ['Démonstration : rien n’est vraiment commandé et aucun argent ne bouge. Touchez le bouton pour voir ce qui se passe.', 'Demostración: no se pide nada de verdad y no se mueve dinero. Toca el botón para ver qué pasa.', 'Demo: nothing is really ordered and no money moves. Tap the button to see what happens.'],
    ['Bonjour, c’est combien ?', 'Hola, ¿cuánto cuesta?', 'Hello, how much is it?'], ['Commande envoyée', 'Pedido enviado', 'Order sent'], ['Le vendeur la reçoit immédiatement.', 'El vendedor lo recibe al instante.', 'The seller gets it right away.'], ['Le stock est réservé pour vous.', 'El stock queda reservado para ti.', 'The stock is reserved for you.'],
    ['Livreur vérifié désigné', 'Repartidor verificado asignado', 'Verified courier assigned'], ['Il récupère le colis chez le vendeur.', 'Recoge el paquete en casa del vendedor.', 'They collect the parcel from the seller.'], ['Vous suivez la livraison et pouvez lui écrire.', 'Sigues la entrega y puedes escribirle.', 'You track the delivery and can message them.'],
    ['Le livreur prend une photo comme preuve. Vous payez à la livraison.', 'El repartidor hace una foto como prueba. Pagas al recibir.', 'The courier takes a photo as proof. You pay on delivery.'], ['Vous notez le vendeur', 'Valoras al vendedor', 'You rate the seller'],
    ['★★★★★ Les étoiles aident les autres acheteurs.', '★★★★★ Las estrellas ayudan a otros compradores.', '★★★★★ Stars help other buyers.'],
    ['C’était une démonstration : aucune vraie commande, aucun argent. Sur le vrai marché, tout se passe exactement comme ça, avec des vendeurs et des livreurs vérifiés.', 'Era una demostración: ningún pedido real, ningún dinero. En el mercado real todo pasa exactamente así, con vendedores y repartidores verificados.', 'That was a demo: no real order, no money. In the real market it works exactly like this, with verified sellers and couriers.'],
    ['Voir les vrais produits', 'Ver los productos reales', 'See the real products'], ['Recommencer', 'Empezar de nuevo', 'Start again'], ['Retour au marché', 'Volver al mercado', 'Back to the market'],
    ['👀 Produit d’exemple : essayez de l’acheter pour voir comment ça marche. Rien n’est vraiment commandé.', '👀 Producto de ejemplo: intenta comprarlo para ver cómo funciona. No se pide nada de verdad.', '👀 Example product: try buying it to see how it works. Nothing is really ordered.'],
    ['Voici à quoi ressemble une fiche produit : photos, prix, pays de livraison, et les étoiles laissées par les acheteurs.', 'Así es una ficha de producto: fotos, precio, países de entrega y las estrellas de los compradores.', 'This is what a product page looks like: photos, price, delivery countries and buyers’ stars.'],
    ['C’est noté. Le Courtier MAKCISS cherche pour vous et prévient les vendeurs. Vous recevrez une notification.', 'Anotado. El Corredor MAKCISS busca por ti y avisa a los vendedores. Recibirás una notificación.', 'Got it. The MAKCISS Broker searches for you and alerts sellers. You will get a notification.'],
    ['Dites ce que vous cherchez', 'Di lo que buscas', 'Say what you are looking for'], ['Ex. riz parfumé, moto Jakarta, ciment…', 'Ej. arroz aromático, moto, cemento…', 'E.g. fragrant rice, motorbike, cement…'], ['Quantité', 'Cantidad', 'Quantity'], ['Ex. 10 sacs', 'Ej. 10 sacos', 'E.g. 10 bags'],
    ['Budget maximum (facultatif)', 'Presupuesto máximo (opcional)', 'Maximum budget (optional)'], ['Précisions', 'Detalles', 'Details'], ['Qualité, couleur, taille, délai…', 'Calidad, color, talla, plazo…', 'Quality, colour, size, deadline…'],
    ['Votre nom et votre téléphone ne sont jamais montrés aux vendeurs : ils vous répondent dans la messagerie MAKCISS.', 'Tu nombre y teléfono nunca se muestran a los vendedores: te responden en la mensajería MAKCISS.', 'Your name and phone are never shown to sellers: they reply in MAKCISS messages.'],
    ['Lancer la recherche', 'Lanzar la búsqueda', 'Start the search'], ['Mes recherches', 'Mis búsquedas', 'My searches'], ['Recherche en cours', 'Búsqueda en curso', 'Searching'], ['Trouvé', 'Encontrado', 'Found'], ['Fermée', 'Cerrada', 'Closed'],
    ['Pas encore de produit trouvé. Les vendeurs voient votre recherche et peuvent vous écrire.', 'Aún no hay producto encontrado. Los vendedores ven tu búsqueda y pueden escribirte.', 'No product found yet. Sellers see your search and can message you.'],
    ['J’ai trouvé', 'Lo encontré', 'I found it'], ['Arrêter la recherche', 'Detener la búsqueda', 'Stop the search'], ['Aucune recherche', 'Ninguna búsqueda', 'No searches'],
    ['Écrivez ce que vous cherchez : le Courtier MAKCISS vous prévient dès qu’un vendeur l’a.', 'Escribe lo que buscas: el Corredor MAKCISS te avisa en cuanto un vendedor lo tenga.', 'Write what you need: the MAKCISS Broker tells you as soon as a seller has it.'],
    ['Proposer mon produit', 'Proponer mi producto', 'Offer my product'], ['Aucune recherche ouverte', 'Ninguna búsqueda abierta', 'No open searches'],
    ['Quand un acheteur cherche quelque chose, sa recherche apparaît ici (sans son identité).', 'Cuando un comprador busca algo, su búsqueda aparece aquí (sin su identidad).', 'When a buyer looks for something, their search appears here (without their identity).'],
    ['Image de la publicité', 'Imagen del anuncio', 'Ad image'], ['Une belle photo, au format paysage de préférence.', 'Una buena foto, mejor en horizontal.', 'A good photo, landscape if possible.'],
    ['Publicité envoyée. Elle s’affichera 30 jours sur l’accueil après vérification.', 'Anuncio enviado. Se mostrará 30 días en la portada tras la verificación.', 'Ad sent. It will show for 30 days on the home page after review.'],
    ['Titre (court et fort)', 'Título (corto y potente)', 'Title (short and strong)'], ['Ex. Riz parfumé : livraison en 48 h', 'Ej. Arroz aromático: entrega en 48 h', 'E.g. Fragrant rice: 48 h delivery'], ['Texte', 'Texto', 'Text'],
    ['Produit mis en avant', 'Producto destacado', 'Featured product'], ['Aucun', 'Ninguno', 'None'], ['Envoyer la publicité', 'Enviar el anuncio', 'Send the ad'], ['Terminée', 'Terminado', 'Ended'], ['Supprimer cette publicité ?', '¿Eliminar este anuncio?', 'Delete this ad?'], ['Supprimer', 'Eliminar', 'Delete'],
    ['Aucune publicité', 'Ningún anuncio', 'No ads'], ['Faites connaître vos produits sur la page d’accueil du marché.', 'Da a conocer tus productos en la portada del mercado.', 'Promote your products on the market’s home page.'], ['+ Créer une publicité', '+ Crear un anuncio', '+ Create an ad'],
    ['Pas encore d’avis', 'Aún sin opiniones', 'No reviews yet'], ['Touchez une étoile pour donner votre note.', 'Toca una estrella para dar tu nota.', 'Tap a star to give your rating.'], ['Vous avez déjà noté cette commande.', 'Ya valoraste este pedido.', 'You already rated this order.'], ['Notez le vendeur', 'Valora al vendedor', 'Rate the seller'],
    ['Un mot sur le produit et le vendeur (facultatif)', 'Una palabra sobre el producto y el vendedor (opcional)', 'A word about the product and seller (optional)'], ['Envoyer mon avis', 'Enviar mi opinión', 'Send my review'],
    ['Arnaque ou tentative d’escroquerie', 'Estafa o intento de estafa', 'Scam or attempted fraud'], ['Faux produit ou photo trompeuse', 'Producto falso o foto engañosa', 'Fake product or misleading photo'], ['Comportement insultant ou menaçant', 'Comportamiento insultante o amenazante', 'Insulting or threatening behaviour'], ['Autre problème', 'Otro problema', 'Other problem'],
    ['Merci. Votre signalement est arrivé chez MAKCISS CAPITAL et sera examiné.', 'Gracias. Tu denuncia ha llegado a MAKCISS CAPITAL y será revisada.', 'Thank you. Your report reached MAKCISS CAPITAL and will be reviewed.'],
    ['Signaler un problème', 'Denunciar un problema', 'Report a problem'], ['Ce qui s’est passé', 'Lo que pasó', 'What happened'], ['Envoyer le signalement', 'Enviar la denuncia', 'Send the report'], ['⚠ Signaler', '⚠ Denunciar', '⚠ Report'],
    ['Espèces à la livraison', 'Efectivo al recibir', 'Cash on delivery'], ['Virement bancaire', 'Transferencia bancaria', 'Bank transfer'], ['Carte bancaire', 'Tarjeta bancaria', 'Bank card'],
    ['À payer', 'Por pagar', 'To pay'], ['Paiement en vérification', 'Pago en revisión', 'Payment under review'], ['Payée', 'Pagada', 'Paid'],
    ['Vos clients vous paient directement.', 'Tus clientes te pagan directamente.', 'Your customers pay you directly.'],
    ['MAKCISS CAPITAL ne garde jamais leur argent. Vous ne réglez à MAKCISS que sa part : une petite commission sur les ventes livrées, et l’abonnement si vous en choisissez un.', 'MAKCISS CAPITAL nunca guarda su dinero. Solo pagas a MAKCISS su parte: una pequeña comisión sobre las ventas entregadas, y la suscripción si eliges una.', 'MAKCISS CAPITAL never holds their money. You only pay MAKCISS its share: a small commission on delivered sales, and the subscription if you choose one.'],
    ['Ce que je dois à MAKCISS', 'Lo que debo a MAKCISS', 'What I owe MAKCISS'], ['Comment payer MAKCISS', 'Cómo pagar a MAKCISS', 'How to pay MAKCISS'], ['Comment mes clients me paient', 'Cómo me pagan mis clientes', 'How my customers pay me'], ['Ma formule', 'Mi plan', 'My plan'],
    ['Instructions de paiement', 'Instrucciones de pago', 'Payment instructions'],
    ['Montrées seulement aux clients dont vous avez accepté la commande. Les visiteurs voient uniquement les moyens cochés.', 'Solo se muestran a los clientes cuyo pedido aceptaste. Los visitantes solo ven los medios marcados.', 'Shown only to customers whose order you accepted. Visitors only see the ticked methods.'],
    ['Moyens de paiement enregistrés.', 'Medios de pago guardados.', 'Payment methods saved.'], ['Gratuit', 'Gratis', 'Free'], ['Votre formule', 'Tu plan', 'Your plan'], ['Choisir', 'Elegir', 'Choose'],
    ['Référence du paiement (n° de transaction, reçu…)', 'Referencia del pago (n.º de transacción, recibo…)', 'Payment reference (transaction no., receipt…)'], ['Aucune facture', 'Ninguna factura', 'No invoices'],
    ['Quand une de vos ventes est livrée, la commission MAKCISS apparaît ici.', 'Cuando se entrega una de tus ventas, la comisión de MAKCISS aparece aquí.', 'When one of your sales is delivered, the MAKCISS commission appears here.'],
    ['Après avoir payé avec un des moyens ci-dessous, indiquez la référence de votre paiement :', 'Después de pagar con uno de los medios de abajo, indica la referencia de tu pago:', 'After paying with one of the methods below, enter your payment reference:'],
    ['Cochez au moins une facture.', 'Marca al menos una factura.', 'Tick at least one invoice.'], ['J’ai payé : envoyer pour vérification', 'He pagado: enviar para verificación', 'I have paid: send for review'],
    ['Les moyens pour régler MAKCISS seront affichés ici. En attendant, rien n’est exigé : vos factures restent simplement en attente.', 'Los medios para pagar a MAKCISS aparecerán aquí. Mientras tanto no se exige nada: tus facturas quedan en espera.', 'Ways to pay MAKCISS will show here. Meanwhile nothing is required: your invoices simply wait.'],
    ['Les premières vidéos arrivent', 'Llegan los primeros vídeos', 'The first videos are coming'],
    ['Filmez votre produit, votre boutique ou une livraison et publiez-la : après vérification, tout le marché la verra ici.', 'Graba tu producto, tu tienda o una entrega y publícalo: tras la verificación, todo el mercado lo verá aquí.', 'Film your product, your shop or a delivery and post it: once reviewed, the whole market sees it here.'],
    ['Publier la première vidéo', 'Publicar el primer vídeo', 'Post the first video'], ['J’aime', 'Me gusta', 'Like'], ['Son', 'Sonido', 'Sound'], ['Partager', 'Compartir', 'Share'], ['Non publiée', 'No publicado', 'Not published'],
    ['En vérification : visible par vous seul', 'En revisión: solo tú lo ves', 'Under review: only you can see it'], ['Membre MAKCISS', 'Miembro MAKCISS', 'MAKCISS member'], ['Supprimer cette vidéo ?', '¿Eliminar este vídeo?', 'Delete this video?'], ['Aucun produit lié', 'Ningún producto vinculado', 'No linked product'],
    ['Choisissez ou filmez une vidéo.', 'Elige o graba un vídeo.', 'Choose or film a video.'], ['Vidéo trop lourde (60 Mo maximum). Filmez moins longtemps (30 à 60 secondes suffisent).', 'Vídeo demasiado grande (60 MB como máximo). Graba menos tiempo (30 a 60 segundos bastan).', 'Video too large (60 MB maximum). Film for less time (30 to 60 seconds is enough).'],
    ['Publier une vidéo', 'Publicar un vídeo', 'Post a video'], ['Vidéo (60 Mo maximum)', 'Vídeo (60 MB como máximo)', 'Video (60 MB maximum)'], ['Produit présenté', 'Producto mostrado', 'Product shown'],
    ['Chaque vidéo est vérifiée avant d’être visible par tous. Interdit : numéros de téléphone, liens pour vendre hors du marché, contenu choquant ou copié.', 'Cada vídeo se revisa antes de ser visible. Prohibido: números de teléfono, enlaces para vender fuera del mercado, contenido ofensivo o copiado.', 'Every video is reviewed before going public. Not allowed: phone numbers, links to sell outside the market, shocking or copied content.'],
    ['Envoi de la vidéo… gardez l’application ouverte.', 'Enviando el vídeo… mantén la aplicación abierta.', 'Uploading the video… keep the app open.'], ['Vidéo envoyée. Elle sera visible sur MAXIS TV après vérification.', 'Vídeo enviado. Será visible en MAXIS TV tras la verificación.', 'Video sent. It will appear on MAXIS TV after review.'],
    ['Studio : créer une pub vidéo avec mes photos', 'Estudio: crear un anuncio en vídeo con mis fotos', 'Studio: make a video ad from my photos'],
    ['Choisissez un de vos produits publiés ci-dessus : le Studio fabrique une vidéo verticale de 12 secondes avec vos photos, le titre, le prix et une musique créée pour vous (libre de droits).', 'Elige uno de tus productos publicados arriba: el Estudio crea un vídeo vertical de 12 segundos con tus fotos, el título, el precio y una música creada para ti (libre de derechos).', 'Pick one of your listed products above: the Studio makes a 12-second vertical video with your photos, title, price and music made for you (royalty-free).'],
    ['Ajouter la musique', 'Añadir la música', 'Add music'], ['Choisissez d’abord le produit présenté.', 'Elige primero el producto mostrado.', 'Choose the product shown first.'], ['Fabrication de la vidéo (12 secondes)…', 'Creando el vídeo (12 segundos)…', 'Making the video (12 seconds)…'],
    ['Publier cette vidéo', 'Publicar este vídeo', 'Post this video'], ['Créer la vidéo', 'Crear el vídeo', 'Make the video'],
    ['Vendeurs, clients, livreurs, fournisseurs : partagez votre lien. Vous êtes prévenu à chaque inscription.', 'Vendedores, clientes, repartidores, proveedores: comparte tu enlace. Te avisamos de cada registro.', 'Sellers, customers, couriers, suppliers: share your link. You are told about each sign-up.'],
    ['Votre lien d’invitation', 'Tu enlace de invitación', 'Your invite link'], ['Copié.', 'Copiado.', 'Copied.'], ['Vérifié', 'Verificado', 'Verified'],
    ['Personne pour l’instant. Envoyez votre lien à 5 personnes de confiance pour commencer.', 'Nadie por ahora. Envía tu enlace a 5 personas de confianza para empezar.', 'Nobody yet. Send your link to 5 people you trust to start.'],
    ['Passeport', 'Pasaporte', 'Passport'], ['Carte d’identité', 'Documento de identidad', 'ID card'], ['Permis de conduire', 'Permiso de conducir', 'Driving licence'], ['Titre de séjour', 'Permiso de residencia', 'Residence permit'],
    ['Photo illisible', 'Foto ilegible', 'Unreadable photo'], ['Prendre la photo', 'Hacer la foto', 'Take the photo'], ['Compte suspendu', 'Cuenta suspendida', 'Account suspended'], ['Chargement…', 'Cargando…', 'Loading…'],
    ['Vérification en cours', 'Verificación en curso', 'Verification in progress'], ['Nous contrôlons votre pièce', 'Estamos revisando tu documento', 'We are checking your ID'],
    ['Dès que c’est validé, votre compte s’ouvre ici automatiquement.', 'En cuanto se valide, tu cuenta se abrirá aquí automáticamente.', 'As soon as it is approved, your account opens here automatically.'], ['Actualiser', 'Actualizar', 'Refresh'],
    ['Choisissez votre pays dans la liste.', 'Elige tu país en la lista.', 'Choose your country from the list.'], ['La photo de la pièce et le selfie sont obligatoires.', 'La foto del documento y el selfi son obligatorios.', 'The ID photo and the selfie are required.'],
    ['Ajoutez aussi la photo du dos de la pièce.', 'Añade también la foto del reverso del documento.', 'Also add a photo of the back of the ID.'], ['Votre pays', 'Tu país', 'Your country'], ['Pays qui a délivré la pièce', 'País que expidió el documento', 'Country that issued the ID'],
    ['Votre pièce', 'Tu documento', 'Your ID'], ['Nom complet écrit sur la pièce', 'Nombre completo escrito en el documento', 'Full name written on the ID'], ['Les photos', 'Las fotos', 'The photos'],
    ['Devant de la pièce', 'Anverso del documento', 'Front of the ID'], ['Toute la pièce, bien nette, sans reflet.', 'Todo el documento, nítido, sin reflejos.', 'The whole ID, sharp, no glare.'], ['Dos de la pièce', 'Reverso del documento', 'Back of the ID'], ['Pas besoin pour un passeport.', 'No hace falta para un pasaporte.', 'Not needed for a passport.'],
    ['Selfie avec la pièce', 'Selfi con el documento', 'Selfie with the ID'], ['Votre visage et la pièce à côté.', 'Tu cara y el documento al lado.', 'Your face with the ID next to it.'],
    ['Vos photos vont dans un coffre privé : seuls vous et le contrôleur MAKCISS CAPITAL pouvez les voir. Elles ne sont jamais montrées aux autres membres.', 'Tus fotos van a una caja fuerte privada: solo tú y el revisor de MAKCISS CAPITAL podéis verlas. Nunca se muestran a otros miembros.', 'Your photos go into a private vault: only you and the MAKCISS CAPITAL checker can see them. They are never shown to other members.'],
    ['Vérifiez votre identité', 'Verifica tu identidad', 'Verify your identity'],
    ['Pour protéger tout le monde, chaque membre montre une pièce officielle avant d’acheter, de vendre, de livrer ou d’écrire.', 'Para proteger a todos, cada miembro muestra un documento oficial antes de comprar, vender, repartir o escribir.', 'To protect everyone, each member shows an official ID before buying, selling, delivering or messaging.'],
    ['Envoyer pour contrôle', 'Enviar para revisión', 'Send for review'], ['Profil enregistré.', 'Perfil guardado.', 'Profile saved.'], ['Téléphone', 'Teléfono', 'Phone'], ['Entreprise', 'Empresa', 'Company'], ['en vérification', 'en revisión', 'under review'],
    ['Pour supprimer votre compte et vos données, écrivez à makancissoko999@gmail.com.', 'Para eliminar tu cuenta y tus datos, escribe a makancissoko999@gmail.com.', 'To delete your account and data, write to makancissoko999@gmail.com.'],
    ['Ce compte est suspendu. Écrivez à makancissoko999@gmail.com pour en connaître la raison.', 'Esta cuenta está suspendida. Escribe a makancissoko999@gmail.com para saber el motivo.', 'This account is suspended. Write to makancissoko999@gmail.com to find out why.']
  ];
  var MOTIFS = [
    [/^Livre : (.+)$/, 'Entrega en: $1', 'Delivers to: $1'],
    [/^Livraison : (.+)$/, 'Entrega: $1', 'Delivery: $1'],
    [/^Livraison possible : (.+)$/, 'Entrega posible: $1', 'Can deliver to: $1'],
    [/^(\d+) produits? publiés?\.$/, '$1 producto(s) publicado(s).', '$1 product(s) listed.'],
    [/^(\d+) disponibles$/, '$1 disponibles', '$1 available'],
    [/^Paiement accepté : (.+) \(directement au vendeur\)$/, 'Pago aceptado: $1 (directamente al vendedor)', 'Payment accepted: $1 (directly to the seller)'],
    [/^Paiement accepté : (.+)$/, 'Pago aceptado: $1', 'Payment accepted: $1'],
    [/^Vendeur vérifié : (.+)$/, 'Vendedor verificado: $1', 'Verified seller: $1'],
    [/^(-\d+ %) jusqu’au (.+)$/, '$1 hasta el $2', '$1 until $2'],
    [/^Commande (\S+) envoyée au vendeur\. Suivez-la dans « Commandes »\.$/, 'Pedido $1 enviado al vendedor. Síguelo en «Pedidos».', 'Order $1 sent to the seller. Track it in “Orders”.'],
    [/^Commande (\S+) acceptée tout de suite par le vendeur\. Un livreur va être désigné : suivez-la dans « Commandes »\.$/, 'Pedido $1 aceptado al momento por el vendedor. Se asignará un repartidor: síguelo en «Pedidos».', 'Order $1 accepted right away by the seller. A courier will be assigned: track it in “Orders”.'],
    [/^Quantité \((.+)\)$/, 'Cantidad ($1)', 'Quantity ($1)'],
    [/^Client : (.+)$/, 'Cliente: $1', 'Customer: $1'], [/^Vendeur : (.+)$/, 'Vendedor: $1', 'Seller: $1'], [/^Livreur : (.+)$/, 'Repartidor: $1', 'Courier: $1'],
    [/^Note : (.+)$/, 'Nota: $1', 'Note: $1'], [/^Votre note : (.+)$/, 'Tu nota: $1', 'Your rating: $1'], [/^Avant le (.+)$/, 'Antes del $1', 'Before $1'],
    [/^Commission : (.+) % sur les ventes livrées$/, 'Comisión: $1 % sobre ventas entregadas', 'Commission: $1 % on delivered sales'],
    [/^(.+) \/ mois$/, '$1 / mes', '$1 / month'], [/^À payer : (.+)$/, 'Por pagar: $1', 'To pay: $1'],
    [/^Ventes livrées : (.+)$/, 'Ventas entregadas: $1', 'Delivered sales: $1'], [/^Rôle : (.+) · Statut : (.+)$/, 'Rol: $1 · Estado: $2', 'Role: $1 · Status: $2'],
    [/^À payer :$/, 'Por pagar:', 'To pay:'], [/^En vérification par MAKCISS : (.+)$/, 'En revisión por MAKCISS: $1', 'Under review by MAKCISS: $1'],
    [/^Commission sur la vente (.+)$/, 'Comisión sobre la venta $1', 'Commission on sale $1'], [/^Abonnement (.+) — (.+)$/, 'Suscripción $1 — $2', '$1 subscription — $2'],
    [/^Un acheteur cherche : (.+)$/, 'Un comprador busca: $1', 'A buyer is looking for: $1'], [/^Vente livrée : bravo !$/, '¡Venta entregada, enhorabuena!', 'Sale delivered: well done!'],
    [/^Paiement reçu, merci$/, 'Pago recibido, gracias', 'Payment received, thank you'], [/^Quelqu’un a rejoint grâce à vous$/, 'Alguien se ha unido gracias a ti', 'Someone joined thanks to you'],
    [/^Votre vidéo est en ligne sur MAXIS TV$/, 'Tu vídeo está en MAXIS TV', 'Your video is live on MAXIS TV'], [/^Votre produit est publié$/, 'Tu producto está publicado', 'Your product is live'],
    [/^(\d+) achats publics en (.+) cette semaine$/, function (x, n, sec) { return n + ' compras públicas: ' + secteurTr(sec, 0).toLowerCase() + ', esta semana'; }, function (x, n, sec) { return n + ' public purchases: ' + secteurTr(sec, 1).toLowerCase() + ', this week'; }],
    [/^Des administrations et des projets dans (\d+) pays achètent en ce moment\. Vous vendez ce produit \? Inscrivez-vous comme vendeur : MAKCISS vous prévient des opportunités\.$/, 'Administraciones y proyectos en $1 países están comprando ahora. ¿Vendes este producto? Regístrate como vendedor: MAKCISS te avisa de las oportunidades.', 'Governments and projects in $1 countries are buying right now. Do you sell this? Sign up as a seller: MAKCISS alerts you to opportunities.'],
    [/^Nouveau au marché : (.+)$/, 'Nuevo en el mercado: $1', 'New in the market: $1'],
    [/^Appel vidéo avec (.+)$/, 'Videollamada con $1', 'Video call with $1'], [/^Appeler (.+)$/, 'Llamar a $1', 'Call $1'], [/^(.+) vous appelle$/, '$1 te llama', '$1 is calling you']
  ];
  var SECTEURS = {'agroalimentaire': ['Alimentación', 'Food & drink'], 'agriculture et matières premières': ['Agricultura y materias primas', 'Farming & raw materials'], 'textile et mode': ['Textil y moda', 'Textiles & fashion'], 'électronique': ['Electrónica', 'Electronics'], 'matériaux de construction': ['Materiales de construcción', 'Building materials'], 'machines et équipements': ['Maquinaria y equipos', 'Machinery & equipment'], 'cosmétiques et beauté': ['Cosmética y belleza', 'Cosmetics & beauty'], 'automobile et pièces': ['Automóvil y recambios', 'Cars & parts'], 'maison et mobilier': ['Hogar y muebles', 'Home & furniture']};
  function secteurTr(sec, k) { var t = SECTEURS[sec.toLowerCase()]; return t ? t[k] : sec; }
  var UNITES = {sac: ['saco', 'bag'], 'pièce': ['unidad', 'piece'], carton: ['caja', 'box'], lot: ['lote', 'lot'], 'véhicule': ['vehículo', 'vehicle'], ensemble: ['conjunto', 'set'], 'vélo': ['bici', 'bike'], paire: ['par', 'pair'], pot: ['tarro', 'jar'], panneau: ['panel', 'panel'], kg: ['kg', 'kg'], tonne: ['tonelada', 'tonne'], litre: ['litro', 'litre'], 'mètre': ['metro', 'metre'], 'carton(s)': ['caja(s)', 'box(es)']};
  var PAYS = {'Espagne': ['España', 'Spain'], 'Sénégal': ['Senegal', 'Senegal'], 'Guinée': ['Guinea', 'Guinea'], 'Côte d’Ivoire': ['Costa de Marfil', 'Ivory Coast'], 'Maroc': ['Marruecos', 'Morocco'], 'Algérie': ['Argelia', 'Algeria'], 'Tunisie': ['Túnez', 'Tunisia'], 'Cameroun': ['Camerún', 'Cameroon'], 'Bénin': ['Benín', 'Benin'], 'Allemagne': ['Alemania', 'Germany'], 'Italie': ['Italia', 'Italy'], 'Belgique': ['Bélgica', 'Belgium'], 'Royaume-Uni': ['Reino Unido', 'United Kingdom'], 'États-Unis': ['Estados Unidos', 'United States'], 'Chine': ['China', 'China'], 'Mauritanie': ['Mauritania', 'Mauritania'], 'Gambie': ['Gambia', 'Gambia']};
  var CHOIX = {fr: 'Français', es: 'Español', en: 'English'};
  function langue() {
    try { var l = localStorage.getItem('mk-langue'); if (CHOIX[l]) return l; } catch (e) {}
    var n = (navigator.language || 'fr').slice(0, 2);
    return n === 'es' ? 'es' : n === 'en' ? 'en' : 'fr';
  }
  var L = langue(), col = L === 'es' ? 1 : 2, D = {};
  document.documentElement.lang = L;
  window.MakLangue = {langue: L, choisir: function (l) { try { localStorage.setItem('mk-langue', l); } catch (e) {} location.reload(); }};
  if (L !== 'fr') T.forEach(function (x) { D[x[0]] = x[col]; });

  function tr(txt) {
    var s = txt.replace(/\s+/g, ' ').trim();
    if (!s) return null;
    if (D[s]) return D[s];
    var m = s.match(/^([\d\s ,.]+ [A-Z]{3}) \/ (.+)$/);
    if (m && UNITES[m[2]]) return m[1] + ' / ' + UNITES[m[2]][col - 1];
    if (/^(Livre|Livraison|Livraison possible) : /.test(s)) s = s.replace(/: (.+)$/, function (x, l) { return ': ' + l.split(', ').map(function (p) { return PAYS[p] ? PAYS[p][col - 1] : p; }).join(', '); });
    for (var i = 0; i < MOTIFS.length; i++) if (MOTIFS[i][0].test(s)) return s.replace(MOTIFS[i][0], MOTIFS[i][col]);
    return null;
  }
  function traduire(racine) {
    if (L === 'fr' || !racine) return;
    var w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, null), n, liste = [];
    while ((n = w.nextNode())) liste.push(n);
    liste.forEach(function (t) {
      var p = t.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName) || p.isContentEditable) return;
      var r = tr(t.nodeValue); if (r && r !== t.nodeValue.trim()) t.nodeValue = t.nodeValue.replace(t.nodeValue.trim(), r);
    });
    if (racine.querySelectorAll) racine.querySelectorAll('[placeholder],[aria-label],[title]').forEach(function (e) {
      ['placeholder', 'aria-label', 'title'].forEach(function (a) { var v = e.getAttribute(a); var r = v && tr(v); if (r && r !== v) e.setAttribute(a, r); });
    });
  }
  function selecteur() {
    var s = document.createElement('select'); s.className = 'choix-langue'; s.setAttribute('aria-label', 'Langue / Idioma / Language');
    Object.keys(CHOIX).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = k.toUpperCase(); o.title = CHOIX[k]; if (k === L) o.selected = true; s.appendChild(o); });
    s.addEventListener('change', function () { window.MakLangue.choisir(s.value); });
    return s;
  }
  function placerSelecteur() {
    var site = document.querySelector('.entete .contenu');
    if (site && !site.querySelector('.choix-langue')) { var b = site.querySelector('.menu-bouton'); site.insertBefore(selecteur(), b || null); }
    var app = document.querySelector('.app-droite');
    if (app && !app.querySelector('.choix-langue')) app.insertBefore(selecteur(), app.firstChild);
  }
  function demarrer() {
    placerSelecteur(); traduire(document.body);
    var attente = null;
    new MutationObserver(function (m) {
      if (attente) return;
      attente = setTimeout(function () { attente = null; placerSelecteur(); traduire(document.body); }, 60);
    }).observe(document.body, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
