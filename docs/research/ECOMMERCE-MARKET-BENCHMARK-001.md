# ECOMMERCE-MARKET-BENCHMARK-001 — Analyse comparative des plateformes e-commerce et d'affiliation

- Date de recherche : 20 décembre 2026.
- Type de sources : documentation officielle publique des plateformes.
- Statut : étude d'architecture ; aucune intégration externe n'est activée par ce document.
- Objectif : apprendre des parcours publics et des contrats API, puis construire un système MAKCISS cohérent. Ce document ne copie aucun code, modèle interne ni contenu protégé.

## 1. Résumé exécutif

Les plateformes étudiées ne remplissent pas le même rôle. MAKCISS ne doit pas tenter de faire de chacun de ces services un fournisseur universel.

| Plateforme | Rôle principal | Ce que MAKCISS peut en apprendre | Priorité d'intégration proposée |
|---|---|---|---|
| Shopify | Infrastructure de boutique et de commandes | Installation autorisée par le marchand, scopes minimaux, commandes, fulfillment, retours, remboursements et webhooks | Haute, après pilote sur une boutique test |
| WooCommerce | Boutique WordPress contrôlée par le marchand | API REST d'administration, Store API publique, webhooks signés, clés limitées | Haute, connecteur pilote relativement direct |
| TikTok Shop | Commerce social, commandes, catalogue et affiliation créateurs | Autorisation de boutique, produits/SKU, synchronisation stock, collaborations ouvertes/ciblées et commission créateur | Haute valeur, mais intégration soumise à accès, scopes et revue |
| Alibaba.com | Sourcing B2B et relation acheteur-fournisseur | Qualification fournisseur, demande de prix, négociation, commande protégée, paiement et expédition | À commencer par le sourcing accompagné ; API à confirmer officiellement |
| Gumroad | Vente de produits numériques et collaborations créateurs | Liens affiliés, relation créateur-affilié, partage de revenus, versements du vendeur | Très pertinente pour MAKCISS CAPITAL ACADEMY |
| Awin | Réseau de programmes d'affiliation | Catalogue de programmes, liens profonds, transactions, commissions et rapports via API | Priorité élevée pour un premier moteur d'affiliation multi-annonceurs |
| Amazon Associates | Affiliation et découverte de produits | Attribution par lien conforme et données catalogue via API sous conditions | Après acceptation du programme et atteinte des seuils API |

## 2. Analyse des modèles publics

### 2.1 Shopify — la boutique reste sous le contrôle du commerçant

**Parcours observé**

1. Le commerçant installe une application et autorise explicitement ses permissions.
2. L'application obtient un jeton correspondant aux scopes approuvés.
3. Les opérations d'administration passent par l'API GraphQL Admin ; les droits sont vérifiés à chaque requête.
4. Les changements de commande, fulfillment, retours et remboursements sont suivis par événements/webhooks.
5. Le système doit pouvoir relire l'état courant d'une commande pour réconcilier un événement manquant.

**Éléments à reprendre dans MAKCISS**

- Un commerçant connecte sa boutique depuis son espace vendeur.
- MAKCISS demande uniquement les scopes nécessaires au cas d'usage choisi.
- Les commandes doivent garder un identifiant externe et une correspondance vers le dossier MAKCISS.
- Une timeline affiche commande, paiement externe, préparation, expédition, livraison, retour et remboursement.
- Une tâche de rapprochement périodique vérifie l'état auprès de Shopify ; le webhook seul n'est jamais la preuve finale.

**Points d'attention**

- L'accès aux données client protégées peut demander une approbation supplémentaire.
- Les webhooks doivent être authentifiés par HMAC et dédupliqués à l'aide de l'identifiant de livraison.
- Shopify précise que l'ordre de réception des webhooks n'est pas garanti et recommande des tâches de rapprochement.
- Le branchement ne donne pas à MAKCISS le droit d'utiliser la boutique ou les données en dehors des scopes autorisés.

Sources officielles :
- https://shopify.dev/docs/apps/build/authentication-authorization
- https://shopify.dev/docs/apps/build/webhooks
- https://shopify.dev/docs/api/admin-graphql/latest/objects/order
- https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps

### 2.2 WooCommerce — API d'administration et API publique de boutique

**Parcours observé**

- L'API REST v3 permet à une application autorisée de lire et modifier produits, commandes, clients, coupons et configurations logistiques.
- Les clés API sont créées par l'administrateur du magasin et liées à un utilisateur et à des permissions.
- La Store API expose des fonctions de catalogue, panier, tarifs de livraison et checkout destinées à l'expérience d'achat publique ; elle n'expose pas les données sensibles d'administration.
- Les webhooks peuvent signaler les créations et modifications de commandes et produits. Le secret permet de vérifier un HMAC-SHA256.

**Éléments à reprendre**

- Séparer l'API publique de consultation/checkout de l'API privée de gestion.
- Demander au vendeur une connexion avec droits minimaux, révocable depuis MAKCISS.
- Vérifier les signatures de webhook, dédupliquer les événements et exécuter un rapprochement.
- Permettre une connexion simple par boutique sans exposer de clé API dans le navigateur.

**Limite**

Les clés REST peuvent donner un accès étendu au magasin. MAKCISS doit les stocker côté serveur, limiter leur portée et proposer la révocation immédiate.

Sources officielles :
- https://developer.woocommerce.com/docs/apis/rest-api/
- https://developer.woocommerce.com/docs/apis/store-api/
- https://developer.woocommerce.com/docs/apis/rest-api/v2/webhooks/

### 2.3 TikTok Shop — commerce social et collaborations à commission

**Parcours observé**

- Il existe des applications publiques, des applications personnalisées et des applications créées pour la boutique du développeur.
- Un vendeur doit autoriser l'application avant que celle-ci puisse lire les données de sa boutique.
- Les scopes contrôlent l'accès au catalogue, aux commandes, à la logistique et aux collaborations d'affiliation.
- Les produits comportent des variantes/SKU ; stock, prix, état de publication et examen du catalogue doivent être suivis séparément.
- Les commandes ont un cycle d'état ; une commande peut exister avant que le paiement soit effectué.
- Le Seller Affiliate peut créer des collaborations ouvertes ou ciblées avec un taux de commission.
- Les webhooks signalent les changements mais une réconciliation par API est nécessaire.

**Éléments à reprendre**

- Espace créateur/affilié : trouver les campagnes ouvertes, demander une collaboration ciblée, accepter les conditions et suivre les commissions.
- Espace vendeur : publier ou sélectionner un produit, définir une commission, sélectionner les créateurs et mesurer les ventes.
- Espace opérations : synchroniser commandes, SKU, stock, expédition, retours et transactions.
- Ne pas considérer une demande de création de produit comme une publication réussie : attendre l'état final et les éventuels contrôles de la plateforme.

**Conditions d'accès**

Une application publique doit suivre le parcours de revue adapté à son type, sa catégorie et ses marchés. Les exigences de sécurité, de confidentialité, les scopes et les éventuelles limites de bêta doivent être vérifiés dans Partner Center. Une application privée ne doit pas être présentée comme une intégration ouverte à tous les vendeurs.

Sources officielles :
- https://partner.tiktokshop.com/docv2/page/tts-developer-types
- https://partner.tiktokshop.com/docv2/page/64f19916cb677b0286e76d9d
- https://partner.tiktokshop.com/docv2/page/order-api-overview
- https://partner.tiktokshop.com/docv2/page/solution-guidance-product-api
- https://partner.tiktokshop.com/docv2/page/affiliate-integration
- https://partner.tiktokshop.com/docv2/page/app-review-process

### 2.4 Alibaba.com — approvisionnement B2B et protection de la commande

**Parcours acheteur observé**

1. Chercher des produits et des fournisseurs.
2. Vérifier le fournisseur et demander des informations, devis ou échantillons.
3. Négocier spécifications, quantité minimale, prix, délai, Incoterm, transport et documents.
4. Créer une commande protégée lorsque le fournisseur prend en charge Trade Assurance.
5. Payer dans Alibaba.com selon les moyens proposés pour la commande.
6. Suivre l'expédition et confirmer la réception ; utiliser la procédure de litige si les conditions convenues ne sont pas respectées.

**Point de sécurité essentiel**

La protection Trade Assurance dépend de l'ordre et du paiement réalisés sur Alibaba.com. Un paiement direct hors de la plateforme n'est pas couvert de la même façon. MAKCISS ne doit donc jamais promettre une protection Alibaba à un acheteur si la transaction n'est pas réellement couverte par Alibaba.

**Éléments à reprendre**

- Fiche fournisseur vérifiée : pays, identité commerciale, catégorie, MOQ, certifications, historique et preuves.
- Demande de devis structurée : produit, quantité, spécification, échantillon, date limite, pays de livraison et conditions.
- Comparaison du coût rendu : prix fournisseur, transport, douane, assurance, taxes, retours et marge.
- Dossier de négociation et registre des preuves.
- Paiement exécuté auprès du fournisseur/plateforme dans le circuit choisi ; MAKCISS facture séparément sa commission conformément à l'accord.

**État d'intégration**

Les pages publiques consultées prouvent le parcours commercial et Trade Assurance. Elles ne suffisent pas à confirmer un droit général d'accès API à tous les catalogues, commandes et fournisseurs pour MAKCISS. L'automatisation complète doit attendre une confirmation d'accès officielle (programme, partenaire, contrat et scopes). Le premier pilote sera donc une mise en relation et un sourcing assisté, sans scraper les pages ni simuler un statut de commande.

Sources officielles :
- https://buyer.alibaba.com/?lang=en
- https://buyer.alibaba.com/page/HowItWorks/Page.html
- https://helpcenter.alibaba.com/s/buyer/knowledge?categoryId=1000088703&questionId=36e0fb41b3234571af961a0dc69bdaa5sgvpc278077001
- https://helpcenter.alibaba.com/s/buyer/knowledge?categoryId=275875291&m_station=buyer&questionId=92572963d7b2496680fabbb2038ac60asgvpc278077001

### 2.5 Gumroad — produits numériques, affiliés et co-créateurs

**Parcours observé**

- Un créateur vend un produit numérique ou un abonnement.
- Un affilié doit disposer d'un compte et de paramètres de versement ; le créateur peut l'ajouter directement ou un produit Discover peut être ouvert à l'affiliation.
- Les liens affiliés suivent les achats selon les règles de cookies de Gumroad ; les fenêtres publiées diffèrent selon le type de lien.
- Les co-créateurs peuvent recevoir une part automatique des ventes d'un produit ; un produit peut aussi être promu par des affiliés.
- Les ventes et les versements sont deux étapes séparées. Les pays éligibles ont des modes de versement et devises précis ; l'aide consultée indique l'Espagne en EUR pour le virement bancaire local.

**Éléments à reprendre**

- Utiliser Gumroad pour les formations et ressources numériques de l'Académie, ou comme canal affilié après acceptation.
- Distinguer co-création d'un cours, affiliation d'un cours et vente directe MAKCISS.
- Récupérer les rapports de vente disponibles et rapprocher les commissions ; ne pas compter un clic comme une commission encaissée.
- Documenter les droits d'auteur, la part du formateur, la part du co-créateur et la part de l'affilié.

**Limite**

L'affiliation dépend de l'accord du créateur ou de l'éligibilité du produit à Discover. Les liens ne garantissent pas une attribution si les conditions de cookies ou d'attribution ne sont pas remplies. Les paramètres d'encaissement dépendent du pays du compte du bénéficiaire.

Sources officielles :
- https://gumroad.com/help/article/249-affiliate-faq
- https://gumroad.com/help/article/341-collaborations
- https://gumroad.com/help/article/13-getting-paid

### 2.6 Awin — réseau d'affiliation multi-annonceurs

**Parcours observé**

- Un éditeur rejoint le réseau et demande l'accès aux programmes des annonceurs.
- Les APIs Publisher permettent d'obtenir des programmes, offres, liens profonds, transactions, groupes de commission et rapports.
- L'accès API repose sur un jeton OAuth 2.0 / Personal Access Token selon la génération d'API utilisée.
- Les transactions peuvent évoluer avant validation finale ; les rapports distinguent les données de transaction et de validation.

**Éléments à reprendre**

Awin est un candidat utile pour centraliser de nombreux programmes avec une seule famille d'intégration. Le moteur MAKCISS peut proposer des produits autorisés, générer des liens trackés, comparer les commissions et rapprocher les transactions. Les conditions de chaque annonceur restent obligatoires ; l'accès au réseau n'est pas une acceptation automatique à tous les programmes.

Source officielle :
- https://help.awin.com/apis/docs/introduction-to-awins-apis
- https://help.awin.com/apidocs/introduction-to-awins-apis
- https://success.awin.com/articles/en_US/Knowledge/what-is-the-publisher-api-and-what-are-the-benefits

### 2.7 Amazon Associates — affiliation sous conditions

- L'affilié doit être inscrit au programme de la marketplace concernée et respecter son contrat.
- Les liens spéciaux doivent utiliser les identifiants et formats officiels.
- La Creators API remplace progressivement l'ancienne Product Advertising API 5.0.
- L'accès à la Creators API exige, selon la documentation consultée, l'inscription au programme du marché visé, au moins 10 ventes qualifiantes sur les 30 derniers jours, une demande d'accès et des identifiants API.

**Décision MAKCISS**

Ne pas bâtir un import catalogue Amazon avant l'acceptation de l'affiliation et l'accès effectif à la Creators API. Commencer par un lien affilié officiel, avec les mentions nécessaires, puis automatiser les données produit seulement lorsque les permissions sont obtenues.

Sources officielles :
- https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction
- https://affiliate-program.amazon.com/creatorsapi/docs/en-us/paapiv5-deprecation
- https://affiliate-program.amazon.com/help/operating/agreement

## 3. Principes transversaux à intégrer dans MAKCISS

### 3.1 Une seule fiche interne, plusieurs canaux externes

Un produit interne peut avoir plusieurs références externes : Shopify product/variant, WooCommerce product/variation, TikTok product/SKU, ou identifiant d'un programme d'affiliation. Les identifiants externes ne doivent jamais être confondus avec l'UUID du produit MAKCISS.

### 3.2 Une commande interne avec états propres à chaque canal

La commande externe reste la source de vérité pour le paiement, l'annulation, l'expédition, le retour et le remboursement. MAKCISS conserve un miroir normalisé et traçable, pas une vérité concurrente.

### 3.3 Webhooks plus réconciliation

Chaque événement entrant doit :
- vérifier sa signature ou son mécanisme d'authenticité ;
- être dédupliqué à l'aide de son identifiant externe ;
- être enregistré avant traitement ;
- résister aux événements arrivés dans le désordre ;
- être traité de manière idempotente ;
- déclencher une relecture API lorsque l'état externe est incertain ;
- entrer dans une file d'échec après le nombre de tentatives autorisé.

### 3.4 Attribution des revenus

Séparer strictement :
- clic / visite ;
- lead qualifié ;
- vente rapportée ;
- commission estimée ;
- commission en attente de validation ;
- commission approuvée ;
- commission annulée ou remboursée ;
- commission effectivement versée à MAKCISS ;
- frais, coûts, taxes et revenu net.

La valeur totale de la commande d'un commerçant n'est jamais le chiffre d'affaires de MAKCISS.

### 3.5 Sécurité des données et identité du client

- Les secrets et jetons OAuth restent côté serveur dans un stockage de secrets géré ; jamais dans le navigateur ni dans Git.
- Les scopes sont minimaux et révocables.
- Le client n'est visible que par les acteurs qui en ont réellement besoin.
- La règle MAKCISS qui protège l'identité de l'acheteur vis-à-vis du fournisseur reste obligatoire. Un flux de dropshipping qui exige de transmettre identité, téléphone ou adresse au fournisseur ne peut être activé qu'après validation du modèle de données, de la base légale, du contrat et du mode de livraison. Un relais logistique/3PL ou une étiquette produite par un transporteur peut être requis. Sans solution compatible, le fournisseur ne sera pas activé dans ce flux.
- Ne jamais collecter ou exposer plus de données personnelles que nécessaire.

### 3.6 Paiements et gouvernance financière

- MAKCISS ne devient pas un portefeuille de conservation des fonds des acheteurs.
- Les paiements acheteur-vendeur restent exécutés par le prestataire ou la plateforme autorisés.
- Les programmes affiliés versent les commissions selon leurs propres règles et au compte bénéficiaire validé.
- Dans les contrats d'apport d'affaires ou de dropshipping, le fournisseur paie à MAKCISS la commission convenue, après l'événement de validation défini au contrat.
- Aucun agent, administrateur technique ou orchestrateur ne peut retirer, transférer, rembourser, payer ou déplacer des fonds.
- Les agents peuvent prévoir, calculer, rapprocher, créer une facture brouillon et demander une approbation. Le fondateur autorise l'opération réelle.

### 3.7 Pays du compte et disponibilité locale des paiements

Le modèle de paiement doit être filtré par pays et par capacité réelle du prestataire, pas par une liste globale affichée à tous les membres.

- Cloudflare peut fournir un code pays via `CF-IPCountry` ou `request.cf.country`. C'est utile pour présélectionner le pays, mais la géolocalisation IP reste une estimation et ne prouve pas une résidence. Pour les décisions importantes, combiner les signaux avec des informations de première partie et, si nécessaire, une localisation d'appareil demandée avec consentement. Sources : https://developers.cloudflare.com/network/ip-geolocation/ ; https://developers.cloudflare.com/workers/examples/geolocation-hello-world/ ; https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API.
- Supabase Phone OTP prouve que le membre contrôle le numéro capable de recevoir le code. Il ne prouve pas l'identité civile ni le domicile. Les envois doivent être limités et protégés par CAPTCHA. Source : https://supabase.com/docs/guides/auth/phone-login.
- CinetPay annonce des encaissements dans dix pays africains dont le Mali, et des cartes à portée internationale. Sa liste agrégée de moyens de paiement ne doit pas être interprétée comme la garantie que tous les réseaux locaux sont disponibles dans chaque pays. Source : https://cinetpay.com/products/payments.
- La documentation API Flutterwave Francophone Mobile Money cite explicitement le Cameroun, la Côte d'Ivoire, le Mali et le Sénégal, avec devises XAF/XOF ; elle demande aussi de préciser la région et le réseau. L'activation sur le compte marchand et le réseau réellement disponible doivent être testés. Source : https://developer.flutterwave.com/api/charge/francophone-mobile-money.
- Stripe adapte les moyens affichés selon le contexte de l'acheteur et la devise, mais certaines méthodes exigent que le marchand dispose d'une entité légale dans le pays concerné ou dans l'UE. Source : https://stripe.com/payments/payment-methods.

Décision MAKCISS : le moteur serveur vérifie simultanément le pays client, le pays légal du marchand, la devise, l'opération (encaissement ou versement), les moyens effectivement activés et le statut du compte PSP. Si l'une de ces capacités n'est pas confirmée, le moyen n'apparaît pas. Le pays de l'IP ne change jamais le pays du compte d'un membre à chaque connexion ; les voyages et VPN ne doivent pas bloquer automatiquement un compte vérifié.

## 4. Séquence de référence d'une vente sans stock MAKCISS

1. Un agent repère un produit ou une demande et enregistre la preuve, la source et la date.
2. Le moteur vérifie fournisseur, qualité, stock, MOQ, délais, pays desservis, coût rendu, règles d'importation et conditions de retour.
3. L'analyste calcule marge et commission à partir de coûts documentés.
4. Le vendeur et le fournisseur valident les conditions contractuelles ; l'accord de commission est enregistré avant l'échange de contacts.
5. Le client voit une offre avec prix, délai, origine, livraison, garantie et politique de retour.
6. Le client passe commande et paie dans le checkout du vendeur/de la plateforme ou du prestataire autorisé.
7. Le fournisseur ou le vendeur prépare et expédie directement, si le flux de données est approuvé ; sinon le 3PL/transporteur effectue la remise.
8. Le transporteur publie les événements de livraison ; le client confirme ou le transporteur apporte la preuve.
9. La fenêtre de retour/litige et les conditions du contrat sont respectées.
10. La commission passe de potentielle à validée, puis facturée/encaissée selon la preuve externe.
11. Le registre de revenus et le tableau de bord affichent le montant net réellement reçu, séparé du montant estimé.

## 5. Décisions recommandées

1. Réutiliser les fonctions et tables MAKCISS existantes : radar, affaires, correspondances, partenariats, produits, commandes, factures et paiements.
2. Commencer par fiabiliser le pipeline d'apport d'affaires déjà présent.
3. Ouvrir les programmes affiliés et les liens officiels comme canal de revenus à faible coût d'inventaire.
4. Piloter une première intégration WooCommerce ou Shopify avec un magasin volontaire et un compte de test.
5. Construire l'intégration TikTok Shop seulement après les démarches Partner Center et l'autorisation vendeur.
6. Utiliser Gumroad d'abord pour les cours et ressources numériques de l'Académie.
7. Piloter Alibaba comme service de sourcing et de mise en relation avant toute automatisation API.
8. Ne pas activer de flux dropshipping qui oblige à violer la règle de confidentialité acheteur-fournisseur ou à faire détenir les fonds par MAKCISS.

## 6. Sources de référence

Les pages officielles sont mouvantes. Avant d'implémenter chaque connecteur, relire la version actuelle des API, des règles de distribution, des scopes et des programmes dans le portail officiel du partenaire.
