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

### 3.2 État actuel des pays, tarifs et moyens de paiement
Le contrôle du client dans `assets/app.js` confirme les problèmes d'expérience suivants :
- L'inscription historique demande le téléphone et le pays dans deux champs texte libres ; elle ne détecte pas automatiquement le pays, ne normalise pas le pays en code ISO et ne compare pas le pays du téléphone.
- L'écran vendeur `vueArgent()` affiche les choix de paiement de la constante globale `MOYENS`, sans filtrage par pays vérifié.
- Le texte des plans affiche simultanément « EUR ou XOF / mois » à tous les membres, sans utiliser le pays du compte.
- Les moyens utilisés pour régler MAKCISS (`moyens_makciss`) sont chargés par le seul critère `actif = true`, sans champ pays, devise, prestataire ou type d'opération.
- Les préférences du vendeur (`paiement_vendeur.moyens`) sont stockées comme une liste de textes sans code pays ni référence vérifiée au compte de paiement.
- Le tableau fondateur présente les moyens MAKCISS et les tarifs de manière globale, alors que les comptes et les encaissements ont des pays et devises différents.

Ces constats concordent avec les données agrégées ci-dessus : aucun moyen MAKCISS actif et aucun moyen vendeur n'est configuré. Le futur écran ne doit donc pas déduire qu'un moyen est utilisable du seul fait qu'il figure dans la constante de l'interface.


Une vérification agrégée de Supabase a constaté :
- 3 plans tarifaires actifs : Gratuit (0 EUR / 0 XOF), Pro (5 EUR / 3 000 XOF), Entreprise (20 EUR / 13 000 XOF).
- Les plans n'ont pour le moment que deux colonnes de prix : EUR et XOF ; il n'existe pas encore de grille de prix par pays.
- 0 moyen de paiement MAKCISS actif dans `moyens_makciss`.
- 0 profil vendeur configuré dans `paiement_vendeur`.
- Les valeurs pays existantes ne sont pas normalisées : une valeur `Espagne` et une valeur `malai` ont été relevées. Elles ne doivent pas être converties automatiquement sans confirmation de l'utilisateur.

Conséquence : l'interface ne doit pas montrer une liste de moyens de paiement comme s'ils étaient opérationnels. Tant qu'aucun prestataire et moyen de paiement n'est réellement activé pour le pays concerné, l'expérience doit afficher clairement « Aucun moyen de paiement local n'est encore disponible » et ne proposer aucun bouton de paiement inactif.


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
| `country_payment_capabilities` | Matrice pays/devise/prestataire/méthode/opération/statut de validation | comptes PSP serveur, `moyens_makciss` |
| `country_pricing` | Prix local par pays, devise, service/plan, période et règle fiscale | `formules`, catalogue |
| `country_verifications` | Pays déclaré/détecté/téléphone vérifié, état de cohérence et revue humaine | `profils`, Auth OTP |
| `payout_accounts` | Pays légal, bénéficiaire et compte de règlement vérifié, avec jeton secret référencé | partenaires PSP, `paiement_vendeur` |

### Règles de schéma

- `profils.pays` reste temporairement comme libellé historique ; ajouter un `pays_code` ISO 3166-1 alpha-2 et un état de vérification, avec migration en lecture/écriture rétrocompatible.
- La migration des valeurs pays existantes doit produire une liste de correspondances proposées. Les valeurs non reconnues ou ambiguës passent en revue manuelle : aucune conversion silencieuse d'une valeur comme `malai`.
- Les données du compte, du téléphone, de l'IP, de l'adresse de livraison et du bénéficiaire légal sont stockées séparément.
- Ne pas persister la latitude/longitude GPS précise pour la seule création du compte ; la demander seulement pour un cas d'usage et après permission.
- Les tables de capacités et les références de comptes PSP sont privées au serveur/fondateur ; le navigateur reçoit uniquement la liste filtrée et non les jetons ou les données sensibles.

- Clé unique sur `(provider, external_shop_id, external_id)` quand le modèle s'y prête.
- Idempotence sur identifiants d'événements et de transactions externes.
- Devise conservée avec montant ; pas de somme multi-devise sans taux de change et date source.
- Jetons et secrets jamais en clair dans les tables accessibles au navigateur. Stockage de secrets côté serveur, chiffré, rotation et révocation.
- RLS par propriétaire de boutique et rôle ; les employés d'une boutique n'accèdent qu'aux scopes autorisés.
- Journal de synchronisation et audit de chaque action write.
- Les payloads bruts contenant des données personnelles sont minimisés, expurgés ou chiffrés avec durée de conservation définie.

### 6.1 Pays du compte, localisation et vérification territoriale

MAKCISS ne doit pas confondre pays du compte, localisation du visiteur, pays du téléphone, pays de livraison et pays légal du bénéficiaire. Chacun a une signification différente et aucune donnée unique ne doit être utilisée comme preuve absolue.

#### Signaux distincts

| Signal | Source | Utilisation | Ce que ce signal ne prouve pas |
|---|---|---|---|
| Pays déclaré du compte | Choix du membre à l'inscription | Préférence de marché, langue et prix initial | Résidence légale ni éligibilité à recevoir des paiements |
| Pays détecté par IP | Cloudflare `request.cf.country` / `CF-IPCountry` côté serveur | Pré-sélection du pays, détection d'incohérence et adaptation UX | Position exacte ou résidence ; VPN, itinérance, CGNAT et erreurs de base sont possibles |
| Région du numéro vérifié | Numéro validé par une bibliothèque de numérotation internationale et OTP réussi | Vérifier que le membre contrôle un numéro associé au pays indiqué | Identité civile ou adresse de résidence |
| Position de l'appareil | GPS via navigateur/application, uniquement après autorisation explicite | Signal complémentaire en cas d'incohérence ou de livraison locale | Résidence durable ou pays légal |
| Pays de l'entreprise/bénéficiaire | Documents et vérifications demandés par le prestataire de paiement | Éligibilité du vendeur, collecte et versement | Ne doit jamais être déduit d'un numéro de téléphone seul |
| Pays de livraison/facturation | Adresse de la commande et contrôles applicables | Taxes, transport, disponibilité d'un produit et règles de livraison | Pays de résidence du compte |

Cloudflare précise que la géolocalisation IP est une estimation, peut être erronée et ne doit pas servir de signal unique pour une décision importante. La géolocalisation précise du navigateur nécessite l'autorisation de l'utilisateur. Sources : https://developers.cloudflare.com/network/ip-geolocation/ ; https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API.

#### Parcours d'inscription recommandé

1. Après confirmation de l'e-mail OTP, MAKCISS détecte côté serveur le pays IP et pré-remplit le sélecteur de pays.
2. Le membre confirme le pays de son compte ; MAKCISS affiche le nom, le drapeau, la devise et la langue associés. Le choix reste explicite.
3. Le numéro est saisi avec l'indicatif du pays sélectionné. Une bibliothèque telle que libphonenumber valide la région et le format, puis le SMS OTP confirme le contrôle du numéro.
4. Si le numéro vérifié appartient à un autre pays que le pays du compte, l'inscription peut être conservée mais le profil territorial passe en `à vérifier`. Les tarifs et paiements locaux du pays choisi ne sont pas activés avant résolution.
5. Le membre peut corriger son pays ou fournir les justificatifs complémentaires demandés pour un examen humain. Une simple modification de texte ou de devise ne suffit pas.
6. La demande GPS est facultative et ne doit être faite que lorsqu'elle apporte une utilité claire. Sans GPS, le membre peut tout de même créer un compte ; l'application conserve seulement les signaux nécessaires.
7. Une fois le pays vérifié, les connexions suivantes ne changent pas automatiquement le pays du compte. Un déplacement ou un VPN ne doit pas faire basculer le portefeuille dans un autre pays.

Supabase confirme qu'un OTP prouve le contrôle du numéro présenté ; il ne constitue pas à lui seul une preuve d'identité civile ou de résidence. La vérification téléphone doit aussi être protégée par des limites d'envoi et CAPTCHA. Source : https://supabase.com/docs/guides/auth/phone-login.

#### Règle de cohérence et cas de changement de pays

Le sélecteur n'accepte qu'un pays précis (ex. Espagne `ES`, Mali `ML`) ; « Europe » ou « Afrique » ne sont pas des pays de compte.

Exemple obligatoire : un membre détecté en Afrique sélectionne Espagne, mais présente un téléphone malien non compatible avec la région déclarée. Le système garde le compte en état de vérification et n'active ni prix local espagnol, ni moyens de paiement/versement espagnols. Il propose de corriger vers le pays correspondant au numéro confirmé ou de faire examiner un changement de résidence avec les justificatifs appropriés. Il ne suffit pas de changer le sélecteur.

Un membre dont le pays vérifié est le Mali et qui voyage temporairement en Espagne garde son pays de compte malien. Le système peut proposer les moyens de paiement que le PSP accepte pour cette transaction internationale, mais ne transforme pas automatiquement le profil, sa devise de référence ou ses moyens de versement en compte espagnol.


- Pays du compte `ES` + numéro vérifié de région `ML` : les moyens réservés aux comptes espagnols ne sont pas proposés. Le membre doit corriger le pays du compte ou faire examiner la situation.
- Pays du compte `ML` + numéro malien confirmé `+223` : profil malien cohérent, sous réserve des vérifications requises par le prestataire pour encaisser ou recevoir des fonds.
- Pays IP `ES` + profil vérifié `ML` : ne pas bloquer automatiquement le compte ; cela peut être un voyage, une itinérance ou un VPN. Le compte conserve son pays vérifié ; les moyens de paiement dépendent de la transaction et de l'éligibilité du prestataire.
- Pays choisi `ES` + numéro malien `+223` : l'application ne doit pas laisser passer le profil comme espagnol simplement parce que l'utilisateur a sélectionné Europe. Le pays de compte reste en attente jusqu'à correction ou examen.
- Un changement de pays après vérification nécessite une nouvelle confirmation par OTP, une vérification des moyens de paiement et, pour les fonctions de versement, la validation des informations légales demandées par le PSP.

Un OTP téléphone confirme la possession d'un numéro, pas la résidence. Les contrôles renforcés sur les versements doivent s'appuyer sur les informations d'identité, d'entreprise et de compte bancaire/PSP réellement requises par le prestataire, sans prétendre qu'un indicatif téléphonique suffit.

### 6.2 Moteur de disponibilité des paiements par pays

L'application ne doit jamais afficher tous les moyens de paiement mondiaux. Le serveur calcule la liste réellement disponible pour une opération donnée.

Les conditions minimales sont :
- pays de l'acheteur et contexte de transaction ;
- pays légal et pays d'activation du compte marchand/bénéficiaire ;
- pays pris en charge par le prestataire ;
- devise autorisée pour ce pays et ce type de transaction ;
- moyen de paiement et réseau réellement activés sur le compte du marchand ;
- type d'opération : encaissement, remboursement, versement ou règlement de commission ;
- statut du compte PSP, vérifications et limites ;
- produit, montant minimum/maximum et autres restrictions du prestataire.

Une méthode n'est visible que si toutes les conditions sont remplies et que le compte PSP de production est opérationnel. En cas d'information absente, expirée ou inconnue, le serveur répond « indisponible » (fail closed) ; il ne fait jamais confiance à une liste envoyée par le navigateur.

Les capacités doivent être décrites dans une matrice interne de configuration côté serveur : `provider`, `merchant_country`, `customer_country`, `currency`, `payment_method`, `network`, `operation`, `account_status`, `test_or_live`, `enabled`, `valid_from`, `last_verified_at`. Elle doit être alimentée depuis les capacités réelles du prestataire, ses contrats et ses tests, pas depuis une liste statique universelle.

Les paiements clients et les versements aux vendeurs sont deux parcours distincts :
- le moyen de paiement affiché au client dépend de son éligibilité à payer et du prestataire marchand de la commande ;
- le moyen de versement affiché au vendeur dépend de son pays d'entreprise/bénéficiaire et des moyens de règlement réellement activés par le prestataire ;
- les méthodes qui ne permettent que la collecte ne sont jamais présentées comme des méthodes de versement ;
- un paiement par carte international ne signifie pas que le vendeur peut recevoir les fonds dans tous les pays.

#### Exemples de couverture, non promesses commerciales
Le service doit aussi séparer le pays du client et le pays du vendeur. Si un acheteur espagnol commande à un vendeur malien, le système ne peut pas afficher automatiquement Orange Money, Wave ou une carte bancaire : il affiche uniquement l'intersection des moyens autorisés par le compte marchand et le prestataire pour la devise, le pays et l'opération concernés.


Les documentations officielles consultées montrent des couvertures différentes selon les prestataires :
- CinetPay annonce des encaissements dans dix pays africains, dont le Mali, et des paiements par carte depuis l'international ; la liste agrégée des moyens n'implique pas que chaque réseau fonctionne dans chaque pays. Source : https://cinetpay.com/products/payments.
- La documentation API Flutterwave « Francophone Mobile Money » indique le Cameroun, la Côte d'Ivoire, le Mali et le Sénégal, avec devises XAF/XOF et réseau à préciser lors de la charge. L'accès effectif dépend du compte marchand et des capacités autorisées. Source : https://developer.flutterwave.com/api/charge/francophone-mobile-money.
- Stripe adapte ses méthodes au contexte client et à la devise, mais certaines méthodes exigent aussi une entité légale dans le pays concerné ou dans l'Union européenne. Source : https://stripe.com/payments/payment-methods.

Avant mise en production, chaque pays doit faire l'objet d'un test réel ou sandbox autorisé avec vérification d'encaissement, de remboursement, de versement et de rapprochement. L'application n'invente aucune méthode pour combler un pays qui n'est pas encore couvert.

### 6.3 Prix et devises locaux
La grille tarifaire ne doit pas montrer « EUR ou XOF » à tous les membres. La vue vendeur doit afficher le tarif applicable au pays et au plan de l'utilisateur, et le tableau fondateur doit rester segmenté par pays/devise.


- Les prix sont configurés par pays, devise, plan ou produit, période de validité et règle fiscale.
- Les plans actuels EUR/XOF restent compatibles pendant la migration ; le futur modèle doit permettre d'ajouter un pays sans modifier le code de l'interface.
- Les prix destinés à un marché sont des prix locaux décidés et validés, pas une conversion FX improvisée à chaque écran.
- Les montants utilisent les codes ISO 4217, le nombre de décimales adapté à la devise et `Intl.NumberFormat` pour l'affichage.
- Les conversions ponctuelles doivent indiquer source et horodatage du taux. Aucune somme entre devises différentes n'est affichée sans conversion documentée.
- La devise du pays du compte peut personnaliser l'abonnement ; la devise de la transaction peut être différente si le fournisseur l'autorise et si le client est clairement informé avant paiement.


### 6.4 Tests d'acceptation obligatoires pays et paiements

| Scénario | Résultat attendu |
|---|---|
| Pays ES sélectionné, téléphone +34 vérifié, compte PSP ES actif, EUR autorisé | Afficher uniquement les méthodes ES réellement activées pour ce compte et cette opération |
| Pays ML sélectionné, téléphone +223 vérifié, compte PSP autorisé, XOF autorisé | Afficher les réseaux Mali confirmés par le compte PSP ; ne pas supposer que tous les réseaux régionaux sont actifs |
| Pays ES choisi avec téléphone +223 | Statut `à vérifier`, aucun moyen local ES ; proposer correction du pays ou revue |
| Pays ML vérifié, IP ES pendant un voyage | Garder le compte ML ; ne pas bloquer l'accès ; évaluer séparément le moyen de paiement de la transaction |
| Pays IP absent, GPS refusé | Inscription possible ; confirmer le pays et le numéro ; pas de GPS obligatoire |
| VPN / IP incohérente | Alerte de cohérence ; ne pas changer le pays automatiquement |
| Pays sans prestataire actif | Aucun moyen de paiement affiché ; message explicite d'indisponibilité |
| Méthode disponible pour encaisser mais non pour verser | La méthode ne figure que dans le parcours d'encaissement |
| Compte vendeur pays ML, client pays ES | Afficher l'intersection des méthodes réellement acceptées ; ne pas exposer les coordonnées mobiles du vendeur à un acheteur non autorisé |
| Prix du plan Pro | Une seule valeur locale validée pour le pays du compte, pas « EUR ou XOF » |
| Ancien pays `malai` | Revue manuelle ; aucune correction automatique silencieuse |
| Pays du compte changé après validation | Nouvelle vérification OTP et contrôles du bénéficiaire avant activation des moyens locaux |

La migration doit également prévoir les comptes existants qui n'ont pas encore de numéro confirmé. Ils conservent leurs données et leur accès de base, mais les moyens spécifiques au pays restent désactivés jusqu'à vérification.

## 7. Modèle financier inviolable

### 7.1 Portefeuille de revenus MAKCISS

Le portefeuille doit être organisé en fonction du rôle et du pays vérifié. Il ne présente pas un catalogue mondial de prestataires ou de méthodes qui ne sont pas accessibles au membre.

#### Organisation de l'écran

- En-tête : pays du compte vérifié, indicateur de vérification et devise locale.
- Synthèse : solde réellement reçu, paiements en attente, revenus potentiels et factures à régler, présentés comme des états distincts.
- Activité : mouvements récents, origine, date, devise, référence et état.
- Paiements disponibles : uniquement les moyens réellement activés pour le pays, l'opération et le compte correspondant.
- Versements : uniquement les options auxquelles le bénéficiaire est éligible.
- Historique : filtres par période, canal et devise ; aucune agrégation trompeuse de monnaies différentes.
- Pays à vérifier : écran d'explication et de correction, plutôt qu'une liste de boutons de paiement inactifs.

Le fondateur peut disposer d'une vue multi-pays, mais les chiffres restent regroupés par devise et par entité de règlement. Les membres voient uniquement leur pays et leurs propres transactions.

Si aucun prestataire n'est activé, l'écran montre une explication simple : « Les paiements dans votre pays ne sont pas encore configurés. Vous ne serez pas débité. » Il n'affiche aucun logo de moyen de paiement comme s'il était opérationnel.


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

Le prochain lot sera **Phase 0 — Extension du cockpit Revenus et du portefeuille par pays**, pas la création d'un deuxième tableau de bord.

1. Cartographier les transitions actuelles de `affaires`, `factures`, `paiements`, `commandes` et `prive_radar`.
2. Écrire les tests SQL sur la déduplication, les commissions, la livraison, la confirmation humaine, la cohérence pays/téléphone et les accès croisés.
3. Concevoir une migration de pays ISO et d'état de vérification, avec traitement manuel des anciennes valeurs ambiguës ; ne pas convertir les valeurs pays de comptes existants sans validation.
4. Ajouter le service serveur de détection pays Cloudflare et le parcours d'inscription pays + téléphone OTP, avec GPS facultatif et gestion des cas de voyage/VPN.
5. Étendre `vueArgent` et `vueAffaires` pour afficher les opportunités, commissions potentielles/en attente/validées, encaissements vérifiés et marge nette dans la devise appropriée.
6. Remplacer la liste universelle des paiements par le moteur de disponibilité serveur, basé sur pays vérifié, devise, prestataire, compte marchand, opération et activation réelle.
7. Afficher la prochaine action de l'orchestrateur, sa preuve, son coût estimé et le niveau de validation humaine requis.
8. Préparer les connecteurs externes par adaptateurs séparés après que les tests du socle existant soient verts.

Ce choix réutilise l'interface et les règles financières existantes. Il ne fait apparaître aucune méthode de paiement non configurée et ne lance pas un nouveau service de paiement tant que le prestataire, le pays et les opérations n'ont pas été vérifiés.

## 13. Expérience utilisateur 2026–2027 et assistant IA

L'objectif UX est une application mobile-first, rapide, lisible, cohérente, accessible et localisée, sans surcharge de menus ni promesses trompeuses.

### 13.1 Interface et catalogue

- Navigation simple, progressive et cohérente entre boutique, commandes, affaires, académies et portefeuille.
- Les fonctionnalités sont affichées selon le rôle, le pays vérifié et les autorisations réellement actives.
- Les prix, taxes, stocks, délais, livraison et moyens de paiement sont affichés avant l'action ; une fonctionnalité indisponible est explicitement signalée.
- Les pages restent utilisables sur téléphone bas débit et réseau instable : chargement progressif, états hors ligne clairement annoncés, reprise d'action et formulaires sauvegardés quand c'est sûr.
- Les catalogues utilisent des images autorisées, réelles, de bonne qualité, recadrées de façon homogène, avec formats modernes (AVIF/WebP si compatibles), variantes responsives, compression, CDN, texte alternatif et contrôle des doublons.
- Les photos générées par IA ne doivent jamais être présentées comme une preuve du produit réel ; elles sont étiquetées comme illustrations si elles sont utilisées.
- Le design est testé pour contraste, navigation clavier, lecteurs d'écran, tailles tactiles, lisibilité et cohérence multilingue.

### 13.2 Assistant IA utile et fiable

L'assistant IA doit pouvoir aider les membres à trouver un produit, comprendre une commande, préparer une offre, comparer des fournisseurs, apprendre un sujet et suivre une démarche de partenariat.

Il doit :
- répondre à partir de la documentation MAKCISS, du catalogue autorisé et de sources vérifiées ;
- tenir compte du pays, de la devise, de la langue, du rôle et des droits d'accès du membre ;
- expliquer les limites d'un service, les délais et moyens de paiement réellement disponibles ;
- donner la source et la date lorsque la réponse dépend d'une information externe ou évolutive ;
- demander confirmation avant d'envoyer un message externe, publier, prendre un engagement commercial ou modifier une donnée importante ;
- transférer à un humain les litiges, demandes sensibles, incertitudes de paiement et questions qu'il ne peut pas résoudre ;
- ne jamais inventer un stock, un prix, une remise, un transporteur, une commission, une disponibilité ou une garantie.

### 13.3 Apprentissage et mémoire opérationnelle

Les agents et l'Académie peuvent apprendre continuellement à partir de sources autorisées, des résultats commerciaux confirmés et des retours utilisateurs.

Chaque élément de connaissance doit conserver : source, date, auteur/agent, version, pays concerné, confiance, date de revue et validation. Les données privées d'un membre ne peuvent pas devenir une connaissance globale sans base et autorisation appropriées. Les erreurs et corrections doivent être conservées pour éviter de répéter une information invalidée.

Le système peut proposer une amélioration ou un apprentissage ; un humain valide les règles de prix, de paiement, de livraison, de sécurité et les changements de comportement de production.

### 13.4 Critères de qualité de l'interface

- Performance mesurée sur appareils bas/moyen de gamme et réseaux mobiles.
- Tests visuels et fonctionnels sur les parcours inscription, pays, téléphone, paiement, commande, livraison, retour et support.
- Accessibilité, internationalisation et formats locaux de date, nombre, devise et téléphone.
- Journaux d'erreurs sans exposer de secrets ni de données personnelles.
- Déploiements progressifs, tests de régression et possibilité de retour arrière.
