# MAKCISS-COMMERCE-ECOSYSTEM-002 — Moteur mondial d'opportunités, commerce, affiliation et partenariats

- Date : 20 décembre 2026.
- Statut : architecture cible et feuille de route — à valider avant migration de données.
- Dépendances : `MAXIS-SPEC-REVENUE-001`, `ECOMMERCE-MARKET-BENCHMARK-001`.
- Règle : étendre les composants MAKCISS existants ; aucune table ni intégration externe n'est créée/activée par cette spécification.

## 1. Vision et résultat obligatoire

MAKCISS CAPITAL doit devenir un moteur commercial qui travaille en continu pour trouver, qualifier et transformer des opportunités réelles en valeur économique.

Le résultat attendu n'est pas d'avoir beaucoup d'agents, de messages ou de fiches. Le résultat est :
- des acheteurs qualifiés et des demandes réelles ;
- des fournisseurs et partenaires fiables ;
- des offres qui répondent à une demande vérifiée ;
- des commandes réelles suivies jusqu'à livraison ;
- des commissions prévues, validées et encaissées avec preuve ;
- des formations utiles et vendables dans l'Académie ;
- des collaborations répétables avec des entreprises, plateformes, créateurs, transporteurs et prestataires.

L'orchestrateur doit toujours chercher le meilleur prochain travail selon quatre critères : valeur nette probable, preuve disponible, temps/coût nécessaire et risque. Il ne doit pas confondre possibilité commerciale, promesse et revenu encaissé.

La surveillance et les traitements planifiés doivent pouvoir fonctionner 24/7 avec des quotas, des files de travaux, des alertes et des mécanismes de reprise. Cela ne signifie pas que tous les agents restent actifs en permanence.

## 2. Modèles de revenus à prendre en charge

Chaque transaction doit déclarer son modèle commercial. Un même produit peut exister dans plusieurs modèles, mais les événements, les responsabilités et les commissions doivent rester séparés.

### 2.1 Place de marché MAKCISS

- Le vendeur publie ses produits et fixe ses conditions.
- Le client commande sur MAKCISS.
- La commande est attribuée au vendeur et au mode de livraison autorisé.
- Le vendeur reçoit les fonds par le moyen de paiement prévu ; MAKCISS suit les événements et les preuves.
- La commission MAKCISS est calculée selon le contrat, facturée et rapprochée séparément.
- Un panier multi-vendeurs doit conserver un regroupement parent et créer une sous-commande par vendeur, sans mélanger les stocks, les états ou les bénéficiaires.

**Contrôle à faire :** la table `commandes` inspectée contient un `produit_id`, une quantité et un vendeur par ligne de commande. Aucune table dédiée aux lignes de commande n'a été trouvée dans la liste des tables inspectées. Il faut vérifier si le regroupement multi-articles est déjà représenté dans le client ou dans une autre structure avant de concevoir `commande_groupes` et `commande_lignes`.

### 2.2 Apport d'affaires et courtage B2B

- Radar ou demande commerciale identifie un besoin réel.
- Le système rapproche un acheteur, un fournisseur et éventuellement un vendeur MAKCISS.
- Les informations utiles sont réunies : besoin, quantité, pays, échéance, spécification, budget ou enveloppe estimée.
- La commission est présentée et acceptée avant tout partage de contact ou information commerciale confidentielle.
- Un humain valide le message externe et l'envoi.
- L'entreprise contracte et se fait payer directement par son acheteur.
- MAKCISS facture sa commission d'apport selon la preuve et l'événement prévus au contrat.

Les tables et fonctions existantes `prive_radar`, `prive_fournisseurs`, `affaires`, `affaire_messages`, `correspondances`, `agent_negociateur()`, `valider_message_affaire()`, `regler_commission_affaire()` et `declarer_marche_gagne()` constituent le point de départ. Le futur développement doit tester leurs transitions et leurs contrôles avant d'en créer d'autres.

### 2.3 Affiliation

- MAKCISS rejoint un programme et est officiellement accepté.
- Les produits, annonces et liens sont récupérés uniquement par les API, flux ou moyens autorisés.
- MAKCISS produit des contenus utiles et des liens de suivi propres à chaque programme.
- Le client effectue son achat sur le site du partenaire.
- Le partenaire attribue, valide, annule ou paie la commission selon ses règles.
- MAKCISS rapproche la transaction et le versement externe.
- Le revenu n'est considéré encaissé qu'après preuve de versement.

Canaux candidats :
- Awin : premier candidat d'agrégation de programmes, offres, liens et transactions si l'inscription éditeur et l'accès API sont accordés.
- Gumroad : affiliation de cours, guides et produits numériques après accord du créateur ou admission du produit au programme.
- Amazon Associates : uniquement après acceptation du compte, inscription au marché concerné et accès réel à la Creators API.
- TikTok Shop Affiliate : collaborations ouvertes/ciblées après autorisation de l'application et des boutiques.
- Partenariats directs : lien, code ou attribution confirmés par écrit dans l'accord.

### 2.4 Dropshipping / livraison directe du fournisseur

- Le fournisseur publie une offre dont il maîtrise le prix, le stock et les délais.
- MAKCISS présente l'offre avec l'autorisation du fournisseur et la transparence nécessaire.
- La commande est passée dans le canal de paiement du vendeur/partenaire ou chez le marchand de référence.
- Le fournisseur ou son opérateur logistique expédie directement, si la confidentialité et les responsabilités sont acceptables.
- Le tracking externe met à jour la commande.
- MAKCISS reçoit une commission prévue par contrat ou par le programme affilié.

MAKCISS ne doit pas acheter le stock, devenir détenteur des fonds acheteurs, promettre des délais non confirmés ou prendre en charge une garantie fournisseur qu'il n'a pas contractée.

**Condition bloquante confidentialité :** la règle actuelle exige de masquer l'identité de l'acheteur au fournisseur. Un fournisseur qui exige le nom, le téléphone ou l'adresse du client ne peut pas être activé automatiquement. Il faut étudier un transporteur/3PL, une étiquette produite par le transporteur, une adresse de relais ou un modèle contractuel avec données minimisées et validé par le fondateur. Si aucun flux ne respecte la politique, le fournisseur ne sera pas utilisé pour le dropshipping.

### 2.5 Académie et produits numériques

- Le moteur de recherche détecte un besoin réel de formation.
- Le chercheur rassemble des sources fiables, des pratiques vérifiables et des cas concrets.
- Le cours est conçu, sourcé, relu et versionné.
- Les droits sur le texte, les images, les vidéos, les marques et les ressources sont vérifiés.
- L'enseignant ou créateur valide le contenu et la répartition des revenus.
- Le cours est publié gratuitement ou à titre payant selon une décision humaine.
- Les ventes, commissions, remboursements et coûts sont rapprochés.
- Le programme est revu lorsque les outils, règles ou marchés évoluent.

L'Académie apprend en continu, mais ne publie pas une information non vérifiée comme un fait. Chaque leçon conserve auteur/agent, sources, date, version, statut de validation, date de prochaine revue et droits d'utilisation.

## 3. État de l'existant observé dans Supabase

L'inspection du projet `enwpmycfpbuavyvihiov` et des fichiers de la branche `main` a confirmé les briques suivantes.

| Domaine | Structures déjà présentes | Usage à préserver |
|---|---|---|
| Catalogue | `produits`, `correspondances`, `demandes` | Produits vendeurs, demandes acheteurs, rapprochement |
| Commandes | `commandes`, `paiements`, `factures` | Vente, preuves de paiement, commission et facturation |
| Affaires | `affaires`, `affaire_messages` | Négociation, validation de message, étapes et commission |
| Marchés | `prive_radar`, `prive_fournisseurs`, `radar_envois` | Veille acheteurs publics et fournisseurs qui ont déjà gagné |
| Partenariats | `partenariats` | Formulaire de prospect partenaire et suivi du statut |
| Gouvernance | `registre`, `prive_agents`, `prive_config` | Traces, état des agents et configuration privée |
| Académie | `prive_academie` | Espace privé de connaissances/leçons |

Fonctions et écrans commerciaux existants retrouvés :
- `agent_negociateur()` prépare des affaires à partir des correspondances et du radar.
- `affaires_fondateur()` expose les affaires à valider au fondateur.
- `valider_message_affaire()` valide un brouillon avant sa transition.
- `regler_commission_affaire()` fixe la commission d'une affaire avant envoi.
- `declarer_marche_gagne()` déclare un contrat apporté gagné et crée une facture de commission de type apport.
- `mes_affaires()` expose le suivi autorisé aux participants.
- `bilan_argent()`, `confirmer_paiement()` et `annuler_facture()` contribuent au suivi financier.
- Le client actuel contient déjà les vues `vueArgent` et `vueAffaires` ainsi que le tableau privé fondateur. Le code de `vueArgent` appelle `bilan_argent()` ; il existe donc déjà une base d'interface de trésorerie à étendre, pas à remplacer.
- La migration financière décrit le principe de paiement direct client → vendeur ; une commande livrée déclenche une facture de commission MAKCISS avec un taux correspondant à la formule du vendeur. Le trésorier automatisé prépare les factures et relances, tandis que le fondateur confirme la réception d'un paiement déclaré.
- `facturer_commission()` possède une protection contre la double facturation par l'identifiant unique de commande ; cette logique d'idempotence doit servir de modèle aux nouvelles intégrations.

### 3.1 Lacunes prouvées ou non résolues

- Aucun identifiant externe de canal (Shopify shop/product/order, WooCommerce product/order, TikTok product/SKU/order) n'a été relevé dans les colonnes inspectées de `produits`, `commandes` ou `affaires`.
- Aucun registre distinct de connexions OAuth par boutique et scopes n'a été identifié.
- Aucun registre d'événements webhooks multi-plateformes, avec déduplication et vérification de signature, n'a été identifié parmi les tables inspectées.
- La table `partenariats` contient des demandes de partenariat ; elle ne suffit pas à représenter les accords actifs, les scopes, l'expiration de contrats, les programmes d'affiliation et leur statut d'acceptation.
- `paiements` suit les paiements associés aux commandes ; il ne doit pas être réutilisé comme registre de conversions affiliées ni comme preuve universelle de paiement d'une commission externe.
- `factures` permet déjà une facture d'apport reliée à une affaire. Il manque un rapprochement structuré des conversions affiliées, commissions validées, annulations et versements réseau.
- `prive_academie` est une table privée de connaissances ; aucun catalogue public de cours, de versions commerciales ou de produits numériques n'a été identifié dans l'inspection.
- La table `commandes` a un seul `produit_id`, un vendeur et une quantité ; aucune table séparée de lignes de commande n'a été trouvée. Le comportement multi-lignes et panier multi-vendeurs du client doit être vérifié avant de modifier ce modèle.
- Les tables existantes ne prouvent pas que les API de tiers sont connectées, que les secrets sont configurés ou que les programmes d'affiliation ont accepté MAKCISS.

Ces constats sont des points d'audit, pas une autorisation à créer immédiatement toutes les tables proposées ci-dessous.

## 4. Architecture cible

### A. Governance & Founder Control

- Définit les objectifs et priorités de revenu.
- Approuve l'ajout d'un partenaire, l'accès aux données d'une boutique, une campagne, un contrat, un contenu commercial et toute action engageant la marque.
- Possède le dernier mot sur les paiements, remboursements, commissions à payer, transferts et retraits.
- Peut suspendre un canal ou un agent immédiatement.

### B. 1051 OS Revenue Orchestrator

- Reçoit les objectifs trimestriels et les plafonds.
- Planifie radars et tâches de recherche.
- Délègue des tâches limitées aux agents.
- Mesure le coût d'exécution de chaque tâche et sa valeur probable.
- Gère idempotence, priorités, reprises, délais, erreurs et file d'échec.
- N'exécute aucun mouvement financier.

### C. Market & Opportunity Intelligence

Agents proposés :
1. **Market Scout** — découvre les nouveaux marchés, besoins, catégories et appels d'achat.
2. **Opportunity Verifier** — vérifie source, date, échéance, authenticité, pays et statut.
3. **Demand Analyst** — identifie acheteurs, volumes, exigences et signaux de demande.
4. **Supplier Scout** — repère fabricants, distributeurs, vendeurs et fournisseurs autorisés.
5. **Supplier Due Diligence** — collecte preuves, licences, certificats, MOQ, délais, retours, qualité et risques.
6. **Product Matcher** — fait correspondre demandes, catalogue MAKCISS et catalogues partenaires autorisés.
7. **Margin Analyst** — calcule coût rendu, commission, marge, délais et scénario défavorable.
8. **Partner Scout** — découvre programmes, plateformes et entreprises qui acceptent des collaborations.

Un score explicable doit présenter adéquation, fraîcheur, source, potentiel, marge nette estimée, délai de conversion, coût, risque juridique et qualité des preuves. Les opportunités sans preuve ou expirées sont bloquées.

### D. Partner & Channel Registry

Un registre central doit distinguer :
- prospect de partenariat ;
- accord de partenariat en discussion ;
- partenaire accepté ;
- programme d'affiliation accepté ;
- boutique connectée par son propriétaire ;
- fournisseur autorisé ;
- transporteur/3PL autorisé ;
- canal suspendu ou révoqué.

Chaque fiche contient : organisation, type, pays/zone, contact professionnel, contrat et version, date d'acceptation, commissions, exclusions, territoires, produits autorisés, durée, URL officielle des conditions, propriétaire interne et état de révocation.

Une simple fiche de prospect ou un lien public ne suffit pas à activer une intégration.

### E. Commerce Connector Layer

Chaque plateforme reçoit un adaptateur isolé, sans logique spécifique dispersée dans le catalogue principal.

Contrat d'adaptateur proposé :
- `connect()` / `disconnect()` ;
- `refreshAuthorization()` ;
- `capabilities()` ;
- `pullCatalog()` ;
- `pushCatalog()` si le scope l'autorise ;
- `syncInventory()` ;
- `pullOrders()` ;
- `verifyWebhook()` ;
- `normalizeEvent()` ;
- `reconcileOrder()` ;
- `getFulfillment()` ;
- `getReturnsAndRefunds()` ;
- `getAffiliatePrograms()` et `getAffiliateTransactions()` selon le fournisseur.

Un adaptateur déclare ses capacités par boutique, pays et version API. Une action non autorisée ou non supportée ne s'affiche pas.

### F. Order & Fulfillment Intelligence

- Vue unifiée des commandes MAKCISS et des références externes.
- État original de la plateforme conservé à côté de l'état normalisé MAKCISS.
- Sous-commandes séparées par vendeur/fournisseur/canal.
- Événements de stock, préparation, expédition, tracking, livraison, annulation, retour, remboursement et litige.
- Alertes en cas de retard, stock incohérent, commande non confirmée ou retour non résolu.
- Réconciliation planifiée avec la plateforme lorsque les webhooks manquent ou arrivent dans le désordre.

### G. Affiliate & Revenue Attribution

- Gestion des programmes et conditions d'acceptation.
- Création de liens profonds officiels et de références de campagne.
- Enregistrement des clics et leads seulement avec la base et la transparence appropriées.
- Import des transactions partenaire par API, webhook ou rapport autorisé.
- Suivi des statuts pending, approved, rejected, reversed, paid.
- Rapprochement avec les relevés/versements réels.
- Calcul du revenu net après annulations, remboursements, frais et taxes.

### H. Academy & Knowledge Engine

- Recherche et veille continue par domaines.
- Catalogue de compétences et besoins de formation.
- Sources, citations, date, version et contrôle qualité.
- Cours, modules, leçons, exercices et ressources autorisées.
- Relecture humaine avant vente ou publication publique.
- Mesure des ventes, satisfaction, remboursements et coûts de production.

### I. Revenue Ledger & Reporting

Les événements financiers doivent être immuables et séparés par nature :
- revenu potentiel ;
- commission attribuée ;
- commission en attente ;
- commission approuvée ;
- facture émise ;
- montant payé par le partenaire ;
- montant encaissé ;
- frais, taxes et change ;
- remboursement, litige ou reprise ;
- revenu net confirmé.

Chaque événement comporte source, référence externe, devise, montant, date, statut, preuve, acteur et identifiant d'idempotence. Les corrections créent des événements compensatoires ; elles ne réécrivent pas silencieusement l'histoire.

## 5. Parcours cible de l'opportunité au revenu

### 5.1 Détection et qualification

1. Un agent collecte une opportunité sur une source autorisée ou une API.
2. Le système enregistre URL, référence, date, collecte, zone et preuve.
3. La donnée est normalisée, dédupliquée et comparée aux dossiers connus.
4. Le système vérifie expiration, éligibilité, restrictions, capacité fournisseur et qualité.
5. Le moteur calcule la marge et le coût complet.
6. Il propose le meilleur vendeur, fournisseur, programme partenaire ou cours.
7. Une fiche d'affaire est créée avec le chemin commercial et la commission possible.
8. L'humain valide toute prise de contact externe ou tout partage de contact.

### 5.2 Vente et livraison

1. Les conditions et la commission sont acceptées.
2. L'offre est envoyée au client.
3. Le checkout et l'encaissement restent chez le vendeur, la marketplace ou le prestataire prévu.
4. La commande externe est rattachée à MAKCISS par ses identifiants.
5. Le fournisseur ou vendeur exécute la commande.
6. Les statuts sont réconciliés jusqu'à livraison.
7. Les retours, litiges et remboursements sont suivis selon le canal.
8. La commission ne devient confirmée qu'après la règle de validation prévue au programme/contrat.

### 5.3 Commission et revenus

1. L'événement externe est importé avec référence et preuve.
2. La conversion est classée en attente.
3. Les annulations, rétractations, litiges et remboursements sont pris en compte.
4. Le réseau ou le partenaire valide la commission.
5. Le paiement est rapproché du compte bancaire/du relevé officiel ou du rapport de paiement.
6. Le tableau de bord affiche le montant réellement reçu.
7. Une commission commerciale directe est facturée dans `factures` lorsque le contrat et l'événement de validation le prévoient.

## 6. Modèle de données cible — à concevoir après mapping des dépendances

Ces entités sont proposées pour combler les écarts. Elles ne doivent pas être créées sans migration examinée et tests sur environnement de validation.

| Entité cible | But | Réutilisation/liaison existante |
|---|---|---|
| `partner_programs` | Conditions et état d'acceptation d'un programme | `partenariats`, `prive_fournisseurs` |
| `channel_connections` | Boutique, propriétaire, scopes, région, jeton référencé, expiration et révocation | `profils`, `partenariats` |
| `external_product_refs` | Correspondance produit/SKU externe et interne | `produits` |
| `external_order_refs` | Identifiants et états de commande des plateformes | `commandes` |
| `integration_events` | Webhooks, signature, déduplication, payload expurgé et tentatives | `registre`, `prive_agents` |
| `sync_jobs` | Jobs de synchronisation, reprise et file d'échec | `prive_agents`, orchestrateur |
| `affiliate_clicks` | Clics et références de campagne autorisées | moteur marketing |
| `affiliate_conversions` | Conversions, statut, valeur et preuve externe | `factures`, registre revenu |
| `commission_entries` | Journal immuable des commissions et corrections | `factures`, `bilan_argent()` |
| `fulfillment_events` | Préparation, tracking, livraison et preuve | `commandes` |
| `returns_cases` | Retours, remboursements, litiges | `commandes`, `paiements` |
| `academy_products` | Cours publiables, versions, prix, droits et validation | `prive_academie` |

### Règles de schéma

- Clé unique sur `(provider, external_shop_id, external_id)` quand le modèle s'y prête.
- Idempotence sur identifiants d'événements et de transactions externes.
- Devise conservée avec montant ; pas de somme multi-devise sans taux de change et date source.
- Jetons et secrets jamais en clair dans les tables accessibles au navigateur. Stockage de secrets côté serveur, chiffré, rotation et révocation.
- RLS par propriétaire de boutique et rôle ; les employés d'une boutique n'accèdent qu'aux scopes autorisés.
- Journal de synchronisation et audit de chaque action write.
- Les payloads bruts contenant des données personnelles sont minimisés, expurgés ou chiffrés avec durée de conservation définie.

## 7. Modèle financier inviolable

### 7.1 Portefeuille de revenus MAKCISS

Le futur écran « Portefeuille MAKCISS » est un registre de suivi et de rapprochement, pas un compte de conservation des fonds d'autrui.

Il affiche séparément :
- **À potentiel** : valeur de commande ou commission estimée, non acquise.
- **En attente** : commission déclarée par une plateforme, mais pas encore validée.
- **Validée** : commission confirmée selon les règles du programme ou du contrat.
- **À recevoir** : montant validé dont le versement est attendu.
- **Reçu** : montant réellement arrivé sur le compte MAKCISS, avec référence de rapprochement.
- **Annulé / repris** : commission refusée, remboursée, annulée ou reprise.
- **Net** : montant reçu diminué des frais, taxes et coûts attribuables.

Chaque ligne porte le canal, la plateforme, la source d'opportunité, la commande externe, la devise, le taux de change éventuel et la preuve de règlement. Le total « reçu » est le seul total qui peut être présenté comme revenu encaissé.

- Autorité financière automatique des agents : **0 EUR**.
- Aucune IA ne retire, transfère, rembourse, paie un fournisseur, règle une facture ou déplace de l'argent.
- Aucun agent ne possède un jeton bancaire ou une clé de paiement permettant de déplacer les fonds.
- Les paiements acheteur-vendeur sont traités directement par le canal prévu.
- MAKCISS reçoit ses commissions par virement/versement partenaire ou selon une facture acceptée.
- L'interface peut préparer un brouillon, mais le fondateur confirme toute action financière réelle dans un parcours sécurisé.
- Les prévisions, factures et commissions en attente ne sont jamais présentées comme de l'argent disponible.
- Aucun portefeuille MAKCISS ne doit se transformer en compte de conservation des fonds d'autrui.

## 8. Gouvernance et comportement des agents

Chaque agent a :
- mission claire et résultat mesurable ;
- sources autorisées et cadence ;
- périmètre de pays et de catégories ;
- permissions minimales ;
- budget et quota IA ;
- nombre maximal de tentatives et délai ;
- règles de qualité et d'expiration ;
- actions interdites ;
- voie d'escalade humaine ;
- journal des résultats et des erreurs.

L'agent peut proposer une collaboration à une entreprise et préparer le message, mais ne promet pas une intégration, une commission, une livraison ou une couverture de garantie sans preuve contractuelle. Les contacts commerciaux sont envoyés uniquement après validation et contrôle des règles de prospection applicables.

## 9. Feuille de route de développement

### Phase 0 — Vérifier l'existant et établir le revenu réel

- Tester les fonctions d'affaires, commissions, factures et paiements dans Supabase.
- Vérifier les états et contrats : commission acceptée avant partage de contacts.
- Construire le tableau de bord qui distingue prospect, affaire, contrat gagné, facture, commission en attente et argent encaissé.
- Mesurer les coûts opérationnels et la marge nette.
- Pas de nouvelle intégration externe dans cette phase.

**Sortie attendue :** chaque revenu d'apport actuel peut être suivi de sa source à sa facture et à sa preuve de règlement.

### Phase 1 — Affiliate Engine sans stock

- Étudier et rejoindre Awin comme éditeur ; vérifier les programmes accessibles.
- Piloter un programme direct ou Gumroad pour une ressource numérique de l'Académie.
- Enregistrer les liens officiels, conditions, fenêtres d'attribution, commissions et exclusions.
- Importer rapports et transactions et faire le rapprochement.
- Amazon reste conditionné à l'admission et aux prérequis officiels de la Creators API.

**Sortie attendue :** première commission affiliée prouvée du clic au paiement, sans manipulation des fonds du client.

### Phase 2 — Connecteurs vendeur WooCommerce et Shopify

- Commencer avec un commerçant volontaire et un magasin de test.
- OAuth/clé de connexion gérée côté serveur et scopes minimaux.
- Import catalogue, variantes et disponibilité en lecture seule.
- Synchronisation de quelques commandes de test et webhook signé.
- Tests d'annulation, de remboursement, de perte de webhook et de révocation.
- Étendre seulement après validation du commerçant et des règles de données.

**Sortie attendue :** synchronisation fiable d'un magasin partenaire sans accès non autorisé aux données d'un autre magasin.

### Phase 3 — TikTok Shop

- Créer le compte développeur et l'application adaptée.
- Vérifier marché, scopes, revue et accès vendeur.
- Sandbox : autorisation, produits, SKU, commandes, fulfillment, affiliation et rapports.
- Tests de webhook, token refresh, déduplication et réconciliation.
- Soumettre l'application à la revue nécessaire avant distribution publique.

**Sortie attendue :** vendeur et créateur peuvent gérer une collaboration et voir les commissions validées.

### Phase 4 — Alibaba sourcing et dropshipping contrôlé

- Prospecter des fournisseurs et partenaires logistiques.
- Vérifier documents, MOQ, échantillons, délais, coût rendu, retours et protection Trade Assurance.
- Confirmer officiellement les programmes/API disponibles avant développement.
- Piloter d'abord une mise en relation/sourcing assisté.
- Mettre en place relais logistique/étiquette et règles de protection de l'identité acheteur.
- N'activer un flux automatique que si paiement, données personnelles et responsabilités sont compatibles.

**Sortie attendue :** une commande expédiée et livrée avec preuve, conditions acceptées et commission confirmée.

### Phase 5 — Academy Revenue Engine

- Construire un catalogue de cours et produits numériques.
- Développer modules de recherche, rédaction sourcée, relecture, droits et versionnement.
- Créer les pages de vente et les canaux partenaires.
- Mesurer vente nette, remboursements, satisfaction et coût de production.
- Mettre à jour automatiquement les contenus dont les sources changent, puis soumettre les nouvelles versions à validation.

**Sortie attendue :** une ressource de formation publiable et une vente mesurée de bout en bout.

### Phase 6 — Orchestration mondiale

- Ouvrir de nouveaux pays/secteurs par paliers.
- Suivre disponibilité des plateformes, restrictions locales, transport, douanes et taxes.
- Comparer les sources et partenaires par revenu net confirmé, pas par volume de leads.
- Ajuster les agents et budgets selon les résultats, erreurs et coûts.

## 10. Indicateurs du cockpit fondateur

### Pipeline commercial
- nouvelles opportunités, vérifiées, qualifiées, rejetées et expirées ;
- demandes d'acheteurs, vendeurs correspondants et fournisseurs validés ;
- accords de commission acceptés et contacts autorisés ;
- taux de réponse, devis, commandes gagnées et délais de conversion.

### Commerce et intégrations
- boutiques connectées, scopes, statut, dernière synchronisation ;
- produits/SKU synchronisés, stock incohérent, erreurs ;
- commandes externes ouvertes, en retard, livrées, annulées, retournées ;
- latence des événements, échecs webhooks, file d'échec.

### Revenus
- montant de commande externe (indicateur de volume, pas revenu MAKCISS) ;
- commissions prévues, en attente, approuvées, rejetées, versées ;
- commissions reçues et rapprochées ;
- coûts de sourcing, publicité, IA, logistique et support ;
- revenu net réel par canal, pays, vendeur, programme et agent.

### Académie
- besoins identifiés, leçons créées, contenus vérifiés, versions expirées ;
- cours publiés et validés ;
- ventes nettes, remboursements, avis, complétion ;
- coût de production et marge de chaque cours.

### Santé et risque
- partenaires en attente d'acceptation ;
- contrats bientôt expirés ;
- restrictions et scopes révoqués ;
- violations de données, plaintes, désinscriptions, litiges ;
- opportunités ou messages bloqués par manque de preuve.

## 11. Critères d'acceptation avant production

Aucune intégration ne passe en production sans :
1. contrat, programme ou autorisation officielle ;
2. compte sandbox ou boutique de test ;
3. scopes minimaux et preuve de révocation ;
4. signature webhook, idempotence, anti-rejeu et réconciliation ;
5. tests de statut de commande, paiement externe, annulation, retour et remboursement ;
6. calcul de commission testé avec frais, devise, taxes et inversion ;
7. séparation des données entre vendeurs ;
8. preuve que les agents ne peuvent pas déplacer de l'argent ;
9. procédure de désactivation et retour arrière ;
10. approbation explicite du fondateur.

## 12. Prochain développement recommandé

Le prochain lot sera **Phase 0 — Extension du cockpit Revenus existant**, pas la création d'un deuxième tableau de bord.

1. Cartographier les transitions actuelles de `affaires`, `factures`, `paiements`, `commandes` et `prive_radar`.
2. Écrire des tests SQL sur la déduplication, les commissions, la livraison, la confirmation humaine et les accès croisés.
3. Étendre `vueArgent` et `vueAffaires` pour faire apparaître ensemble les opportunités, affaires à valider, montants estimés, commissions potentielles, factures dues, paiements déclarés, montants confirmés et versements réellement rapprochés.
4. Ajouter des filtres par canal, secteur, pays, partenaire, devise et vendeur sans modifier la signification des chiffres déjà affichés.
5. Afficher la prochaine action proposée par l'orchestrateur, sa preuve, son coût estimé et le niveau de validation humaine requis.
6. Préparer les connecteurs par adaptateurs séparés après que les tests du socle existant soient verts.

Ce choix réutilise l'interface et les règles financières déjà présentes. Il prépare les nouveaux canaux sans engager de coûts de partenaire, inventaire ou publicité avant d'avoir prouvé la chaîne de revenu existante.
