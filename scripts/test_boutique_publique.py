from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SQL = (ROOT / "supabase/migration54_boutique_publique.sql").read_text(encoding="utf-8")
JS = (ROOT / "assets/boutique-public.js").read_text(encoding="utf-8")
HTML = (ROOT / "boutique.html").read_text(encoding="utf-8")

def require(condition, message):
    if not condition:
        raise AssertionError(message)

require("security definer" in SQL.lower(), "Les RPC doivent être contrôlées explicitement.")
require("set search_path = pg_catalog, public" in SQL.lower(), "search_path fixe absent.")
require("p.role = 'vendeur'" in SQL and "p.statut = 'actif'" in SQL, "La vitrine doit exiger un vendeur actif.")
require("c.statut = 'livree'" in SQL, "Les avis doivent être limités aux commandes livrées.")
require("left(nullif(btrim(p.bio), ''), 600)" in SQL, "La bio publique doit être plafonnée.")
require("grant execute on function public.boutique_publique(uuid) to anon, authenticated" in SQL, "Droits RPC vitrine manquants.")
require("grant execute on function public.avis_boutique_publics(uuid, integer) to anon, authenticated" in SQL, "Droits RPC avis manquants.")
require("from public, anon, authenticated, service_role" in SQL, "Révocation explicite des droits par défaut absente.")
require("client_id" not in SQL[SQL.lower().find("create or replace function public.avis_boutique_publics"):], "La RPC avis ne doit pas retourner l'identité du client.")
require("telephone" not in SQL.lower() and "email" not in SQL.lower(), "Aucune coordonnée de profil ne doit être publiée.")

require("client.rpc('boutique_publique'" in JS, "La vitrine doit utiliser la RPC limitée.")
require("client.rpc('avis_boutique_publics'" in JS, "Les avis doivent utiliser la RPC limitée.")
require(".from('profils')" not in JS and ".from('avis')" not in JS, "Le navigateur ne doit pas lire directement les tables privées.")
require("textContent" in JS and "innerHTML" not in JS, "Le rendu doit échapper le texte utilisateur.")
require("getPublicUrl(clean)" in JS, "La photo doit utiliser le bucket avatars.")
require("boutique-public.css" in HTML and "boutique-public.js" in HTML, "Les ressources doivent être chargées par la page boutique.")
require(r"\n<link" not in HTML and r"\n<script" not in HTML, "Les retours de ligne HTML ne doivent pas rester échappés.")
require(HTML.index("assets/min/site.9b7f75acef.js") < HTML.index("assets/boutique-public.js"), "Le script public doit s'exécuter après le script boutique existant.")

print("OK: contrôles statiques boutique publique (sécurité, avis livrés, données minimales, DOM sûr).")
