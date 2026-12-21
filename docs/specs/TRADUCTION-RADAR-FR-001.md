# Traduction française des titres du Radar — spécification 001

## Constat
La colonne `prive_radar.titre` conserve le titre source des opportunités. Les données récentes ne sont pas uniquement en anglais : elles comprennent notamment des titres allemands, polonais, croates, grecs, tchèques, suédois, lituaniens, estoniens et espagnols, parfois précédés d'une catégorie ou d'un pays déjà traduit en français.

Le champ d'origine ne doit donc jamais être écrasé.

## Comportement
- Ajouter `prive_radar.titre_fr` comme traduction française distincte.
- Dans le Radar privé, afficher `titre_fr` lorsqu'il existe ; sinon afficher le titre original.
- Quand une traduction existe et diffère de l'original, afficher aussi le titre source sous le titre traduit.
- Le fondateur lance volontairement la traduction depuis le Radar privé.
- Chaque appel traduit au plus 5 titres actifs sans traduction.
- Un clic de l'interface peut exécuter au plus 8 lots (40 titres maximum).
- Les appels sont soumis à une limite globale de 20 lots sur 24 heures.
- Un titre déjà français est renvoyé inchangé par le traducteur.

## Sécurité
- L'action Edge Function `traduire_radar` exige un compte fondateur actif et un JWT de niveau AAL2.
- Les vendeurs et clients ne peuvent pas lancer la traduction.
- Les appels IA ne peuvent mettre à jour que `titre_fr` ; le titre original, l'acheteur, les dates, le lien et le secteur restent intacts.
- Les identifiants retournés par le modèle sont comparés au lot envoyé avant toute écriture.
- Les traductions sont écrites uniquement si `titre_fr` est toujours NULL, ce qui rend le traitement idempotent.
- Si le titre source change lors d'une réimportation, un trigger remet `titre_fr` à NULL pour qu'il soit retraduit.
- Aucun paiement, commande, contact fournisseur ou message n'est créé par cette fonction.

## Données et limites
La migration ajoute un champ texte nullable, un index partiel des titres à traduire et une contrainte de longueur. Elle étend aussi la contrainte de `ia_usages.action` avec `traduire_radar`.

Aucune traduction n'est exécutée en arrière-plan ou à l'ouverture du site. La traduction est une action explicite du fondateur. La fonction est compatible avec les moteurs texte IA déjà branchés sur la Edge Function.

## Validation
- `supabase/tests/traduction_radar.sql` : contrôles SQL en lecture seule après application de la migration en préproduction.
- `scripts/test_traduction_radar.py` : garde-fous statiques et vérification des bundles compilés.
- CI : vérification JS source, `deno check`, construction esbuild, tests statiques et syntaxe des bundles distribués.

## Activation
Cette livraison est dans une branche/PR de travail. La migration n'est pas appliquée au projet Supabase actif et la fonction Edge n'est pas déployée. Le test SQL en préproduction est obligatoire avant fusion et activation.
