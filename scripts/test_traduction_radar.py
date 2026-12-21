from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "assets/app.js").read_text(encoding="utf-8")
EDGE = (ROOT / "supabase/functions/ia/index.ts").read_text(encoding="utf-8")
MIGRATION = (ROOT / "supabase/migration56_titres_fr_radar.sql").read_text(encoding="utf-8")
SQL_TEST = (ROOT / "supabase/tests/traduction_radar.sql").read_text(encoding="utf-8")
BUILDER = (ROOT / "scripts/construire.py").read_text(encoding="utf-8")
HTML = (ROOT / "app.html").read_text(encoding="utf-8")
CSS = (ROOT / "assets/app.css").read_text(encoding="utf-8")

def require(condition, message):
    if not condition:
        raise AssertionError(message)

# Données source préservées, traduction explicitement choisie par le fondateur.
require("r.titre_fr || r.titre" in APP, "La page doit afficher la traduction avec repli sur la source.")
require("Titre original : ' + r.titre" in APP, "Le titre original doit rester consultable.")
require("sb.functions.invoke('ia'" in APP and "traduire_radar" in APP, "L'action Edge Function n'est pas appelée.")
require("maximumLots = 8" in APP and "limite: 5" in APP, "La limite de lots côté interface est absente.")
require("bouton-traduire-radar" in CSS, "Style du bouton de traduction absent.")

# Authentification et contrôle de l'action côté serveur.
require('action === "traduire_radar"' in EDGE, "Action Edge Function absente.")
require('moi.role !== "fondateur" || moi.statut !== "actif"' in EDGE, "L'accès doit être réservé au fondateur actif.")
require('claims.aal !== "aal2"' in EDGE, "AAL2 doit être exigé.")
require('.is("titre_fr", null)' in EDGE, "Écriture idempotente et sans écrasement absente.")
require('.update({ titre_fr:' in EDGE, "L'Edge Function ne doit mettre à jour que titre_fr.")
require("ia_usages" in EDGE and "PLAFOND_SITE" in EDGE, "Quota d'usage manquant.")
require("traduire_radar: 10" in EDGE and "traduire_radar: 20" in EDGE, "Plafonds de traduction absents.")
require("fiche_produit: 5" in EDGE and "fiche_produit: 40" in EDGE, "Compatibilité avec l'assistant produit absente.")
require('.update({ titre_fr:' in EDGE and '.update({ titre:' not in EDGE, "L'action ne doit jamais écraser le titre source.")

# Migration et test SQL.
require("add column if not exists titre_fr text" in MIGRATION.lower(), "Colonne titre_fr absente.")
require("ia_usages_action_check" in MIGRATION and "traduire_radar" in MIGRATION, "Contrainte ia_usages non étendue.")
require("fiche_produit" in MIGRATION, "Compatibilité avec la migration de l'assistant produit absente.")
require("new.titre_fr := null" in MIGRATION, "Changement du titre source doit invalider la traduction.")
require("prive_radar_titre_fr_a_traduire_idx" in MIGRATION, "Index des lignes à traduire absent.")
require("raise exception" in SQL_TEST.lower() and "titre_fr" in SQL_TEST, "Test SQL de migration incomplet.")

# Le constructeur doit bien régénérer les bundles réellement livrés.
require('"app.js"' in BUILDER and '"app.css"' in BUILDER, "Le constructeur ne génère pas les ressources app.")
app_match = re.search(r'<script type="module" src="(assets/min/app[.][a-f0-9]{10}[.]js)"', HTML)
css_match = re.search(r'<link rel="stylesheet" href="(assets/min/app[.][a-f0-9]{10}[.]css)"', HTML)
require(app_match and css_match, "Bundles de l'application non versionnés.")
app_bundle = (ROOT / app_match.group(1)).read_text(encoding="utf-8")
css_bundle = (ROOT / css_match.group(1)).read_text(encoding="utf-8")
require("traduire_radar" in app_bundle and "titre_fr" in app_bundle, "Le bundle distribué ne contient pas la traduction.")
require("bouton-traduire-radar" in css_bundle, "Le bundle CSS distribué ne contient pas le nouveau style.")

print("OK: titres source préservés, traduction fondateur/AAL2, migration, quotas et bundles compilés.")
