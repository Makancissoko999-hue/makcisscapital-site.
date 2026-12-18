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
    ['Email', 'Correo', 'Email'], ['Mot de passe', 'Contraseña', 'Password'], ['Connexion', 'Inicio de sesión', 'Sign in'], ['Inscription', 'Registro', 'Sign up']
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
    [/^(-\d+ %) jusqu’au (.+)$/, '$1 hasta el $2', '$1 until $2']
  ];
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
