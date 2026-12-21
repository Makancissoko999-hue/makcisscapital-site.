#!/usr/bin/env python3
"""Contrôles statiques de l'assistant de rédaction des fiches produit."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
worker = (ROOT / "worker/index.js").read_text(encoding="utf-8")
edge = (ROOT / "supabase/functions/ia/index.ts").read_text(encoding="utf-8")
migration = (ROOT / "supabase/migration53_assistant_fiche_produit.sql").read_text(encoding="utf-8")
ui = (ROOT / "assets/assistant-publication.js").read_text(encoding="utf-8")
html = (ROOT / "app.html").read_text(encoding="utf-8")

checks = {
    "Worker: action fiche_produit": 'action === "fiche_produit"' in worker,
    "Edge Function: action fiche_produit": 'action === "fiche_produit"' in edge,
    "Migration: contrainte ia_usages étendue": "fiche_produit" in migration,
    "Migration: quotas sérialisés par verrous transactionnels": migration.count("pg_advisory_xact_lock") >= 2,
    "Migration: vendeur actif obligatoire": "moi.role::text <> 'vendeur'" in migration and "moi.statut::text <> 'actif'" in migration,
    "Worker: charge utile sans prix ni stock": "ficheProduit = { titre, categorie, details, langue }" in worker,
    "Edge Function: rôle vendeur obligatoire": 'moi.role !== "vendeur"' in edge,
    "Interface: aucune lecture ou transmission de photo": "FileReader" not in ui and "createImageBitmap" not in ui,
    "Interface: aucun envoi automatique du formulaire": "requestSubmit" not in ui and "form.submit(" not in ui,
    "Interface: confirmation avant remplacement": "window.confirm(" in ui,
    "Interface: réutilisation de la session existante": "window.MAKCISS_AUTH_CLIENT" in ui and "window.supabase.createClient" in ui,
    "Interface: script chargé dans app.html": 'assets/assistant-publication.js' in html,
}

for label, ok in checks.items():
    print(("OK" if ok else "ÉCHEC") + " — " + label)

if not all(checks.values()):
    raise SystemExit(1)

print(f"{len(checks)} contrôles statiques réussis.")
