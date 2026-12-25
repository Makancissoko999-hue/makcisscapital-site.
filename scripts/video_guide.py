"""Vidéos guides de MAKCISS TV : comment s'inscrire, comment on travaille. Les écrans sont pris sur le vrai site, sans compte, dans chaque langue.
Essai : écrit seulement dans tv/essais. Rien n'est mis à l'antenne."""
La première image est toujours visible : un aperçu ne montre jamais un écran noir.
import io
import subprocess
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import usine_videos as U  # noqa: E402

U.VOIX_PUB["en"] = ("af_heart", "en-us", 1.0)
U.VOIX_PUB["es"] = ("ef_dora", "es", 1.0)
U.VOIX_PUB["fr"] = ("ff_siwis", "fr-fr", 1.0)
U.MOTS["en"] = {"fin": "Join us at makciss capital dot com.", "ia": "AI-generated voice", "ill": "Illustration", "source": "Source: "}
SITE = "https://makcisscapital.com/app.html"
# écran, texte affiché, phrase dite
GUIDE = {
    "fr": ("Comment s’inscrire", "Créer mon compte", "Guide", [
        ("haut", "Une application, chacun son accueil", "Bienvenue sur MAKCISS CAPITAL. C’est une seule application, et chacun a son propre accueil."),
        ("roles", "Dites ce que vous faites", "Dites-nous ce que vous faites. Acheter, vendre, fournir, fabriquer, collaborer ou livrer."),
        ("tel", "Voyez votre page avant", "Vous voyez tout de suite la page qui vous attend."),
        ("compte", "Un email, un mot de passe", "Pour vous inscrire, écrivez votre email et un mot de passe. Puis confirmez dans votre boîte mail."),
        ("travail", "Vous payez le vendeur", "L’acheteur paie le vendeur directement. MAKCISS gagne une commission sur une vente réelle."),
        ("gens", "L’accord est écrit avant", "Pour collaborer, l’accord et le pourcentage sont écrits avant de commencer.")]),
    "es": ("Cómo registrarte", "Crear mi cuenta", "Guía", [
        ("haut", "Una aplicación, cada uno su inicio", "Bienvenido a MAKCISS CAPITAL. Es una sola aplicación, y cada persona tiene su propio inicio."),
        ("roles", "Dinos qué haces", "Dinos qué haces. Comprar, vender, suministrar, fabricar, colaborar o repartir."),
        ("tel", "Mira tu página antes", "Ves enseguida la página que te espera."),
        ("compte", "Un email, una contraseña", "Para registrarte, escribe tu email y una contraseña. Después, confirma en tu correo."),
        ("travail", "Pagas al vendedor", "El comprador paga directamente al vendedor. MAKCISS gana una comisión por una venta real."),
        ("gens", "El acuerdo se escribe antes", "Para colaborar, el acuerdo y el porcentaje se escriben antes de empezar.")]),
    "en": ("How to sign up", "Create my account", "Guide", [
        ("haut", "One app, a home for each person", "Welcome to MAKCISS CAPITAL. It is one single app, and each person gets their own home page."),
        ("roles", "Tell us what you do", "Tell us what you do. Buy, sell, supply, manufacture, collaborate or deliver."),
        ("tel", "See your page first", "You see right away the page that is waiting for you."),
        ("compte", "An email and a password", "To sign up, enter your email and a password. Then confirm in your inbox."),
        ("travail", "You pay the seller", "Buyers pay the seller directly. MAKCISS earns a commission on real sales."),
        ("gens", "The deal is written first", "To collaborate, the agreement and the percentage are written before you start.")]),
}
CIBLES = {"haut": (".bv-tete", 70), "roles": (".bv-roles", 90), "tel": (".bv-tel", 110), "travail": (".bv-regles", 80), "gens": (".bv-regles > section:nth-child(2)", 90)}


def ecrans(nav, g):
    page = nav.new_page(viewport={"width": 390, "height": 735}, device_scale_factor=2, locale={"fr": "fr-FR", "es": "es-ES", "en": "en-GB"}[g])
    out = {}
    photo = lambda: Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    page.goto(f"{SITE}?l={g}#bienvenue/vendeur", wait_until="load")
    page.wait_for_selector(".bv-tel")
    page.wait_for_timeout(2500)
    noms = page.locator(".bv-langues button").all_inner_texts()
    if noms != ["Français", "English", "Español"]:
        raise SystemExit(f"Noms des langues abîmés ({g}) : {noms}")
    for nom, (sel, haut) in CIBLES.items():
        page.evaluate("([s, h]) => { const e = document.querySelector(s); window.scrollTo({top: e.getBoundingClientRect().top + scrollY - h, behavior: 'instant'}); }", [sel, haut])
        page.wait_for_timeout(300)
        out[nom] = photo()
    page.goto(f"{SITE}?l={g}&e=2#inscription-vendeur", wait_until="load")
    page.wait_for_selector("input[name=email]")
    page.wait_for_timeout(4000)  # le temps de la traduction
    page.evaluate("() => window.scrollTo({top: document.querySelector('input[name=email]').getBoundingClientRect().top + scrollY - 210, behavior: 'instant'})")
    page.wait_for_timeout(300)
    out["compte"] = photo()
    page.close()
    return out


def main():
    sortie = U.RACINE / "tv" / "essais"
    with sync_playwright() as p:
        nav = p.chromium.launch(channel="chrome")
        vues = {g: ecrans(nav, g) for g in GUIDE}
        nav.close()
    for g, (titre, appel, etiquette, scenes) in GUIDE.items():
        sc = [{"texte": t, "dit": d, "genre": "ecran", "image": vues[g][e]} for e, t, d in scenes]
        base = sortie / f"guide-inscription-{g}"
        duree = U.monter({"type": "maison", "langue": g, "titre": titre, "appel": appel, "etiquette": etiquette, "scenes": sc}, base.with_suffix(".mp4"), base.with_suffix(".m4a"), base.with_suffix(".jpg"))
        # Planche de contrôle : une image toutes les quatre secondes
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(base.with_suffix(".mp4")), "-vf", "fps=1/4,scale=270:-1,tile=10x1", "-frames:v", "1", str(sortie / f"planche-{g}.jpg")], check=True)
        print("montée :", g, duree, "s")


if __name__ == "__main__":
    main()
