"""Vidéo « motion design » : vrai site filmé dans un téléphone, titres animés, voix. Une langue par vidéo.

Usage : python3 fabriquer.py [sujet ...]   (textes dans data/videos-pro.json)
Le site doit être servi sur http://localhost:8765 (python3 -m http.server 8765 à la racine).
L'envoi du formulaire est intercepté : aucun compte n'est créé, aucun email ne part.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from playwright.sync_api import sync_playwright

ICI = Path(__file__).resolve().parent
RACINE = ICI.parent.parent
BASE = "http://localhost:8765/"
VOIX = {"fr": ("ff_siwis", "fr-fr", 1.0), "es": ("ef_dora", "es", 1.02), "en": ("af_heart", "en-us", 1.0)}
FPS = 30

T = {
    "fr": {"ouverture": "Votre compte en 3 étapes", "sous": "Acheter, vendre ou livrer avec MAKCISS CAPITAL.",
           "titres": ["Choisissez votre profil", "Créez votre accès", "Ajoutez vos coordonnées"],
           "fin": "Les inscriptions sont ouvertes", "bouton": "Créez votre compte", "pays": "France", "ville": "Lyon", "quartier": "Confluence", "rue": "12, rue des Docks",
           "voix": ["Créez votre compte en trois étapes.", "D'abord, choisissez votre profil : acheter, vendre, ou livrer.", "Ensuite, votre email et un mot de passe.",
                    "Enfin, vos coordonnées. Validez, puis confirmez avec le lien reçu par email.", "Les inscriptions sont ouvertes. Rendez-vous sur makciss capital point com."]},
    "es": {"ouverture": "Tu cuenta en 3 pasos", "sous": "Compra, vende o reparte con MAKCISS CAPITAL.",
           "titres": ["Elige tu perfil", "Crea tu acceso", "Añade tus datos"],
           "fin": "Las inscripciones están abiertas", "bouton": "Crea tu cuenta", "pays": "Espagne", "ville": "Barcelona", "quartier": "Gràcia", "rue": "Calle Verdi, 12",
           "voix": ["Crea tu cuenta en tres pasos.", "Primero, elige tu perfil: comprar, vender o repartir.", "Después, tu correo y una contraseña.",
                    "Por último, tus datos. Envía el formulario y confirma con el enlace que recibes.", "Las inscripciones están abiertas. Entra en makciss capital punto com."]},
    "en": {"ouverture": "Your account in 3 steps", "sous": "Buy, sell or deliver with MAKCISS CAPITAL.",
           "titres": ["Choose your profile", "Create your login", "Add your details"],
           "fin": "Sign-up is open", "bouton": "Create your account", "pays": "Royaume-Uni", "ville": "London", "quartier": "Camden", "rue": "12 Market Street",
           "voix": ["Create your account in three steps.", "First, choose your profile: buy, sell, or deliver.", "Next, your email and a password.",
                    "Finally, your details. Send the form, then confirm with the link in your email.", "Sign-up is open. Visit makciss capital dot com."]},
}
_k = None


def parler(texte, lg):
    global _k
    if _k is None:
        from kokoro_onnx import Kokoro
        d = Path(os.environ.get("VOIX_DIR", "voix-modele"))
        _k = Kokoro(str(d / "kokoro-v1.0.int8.onnx"), str(d / "voices-v1.0.bin"))
    nom, code, v = VOIX[lg]
    return _k.create(texte, voice=nom, speed=v, lang=code)


def filmer(nav, lg, tmp, scenes):
    """Remplit le vrai formulaire et photographie chaque état, au moment où la vidéo doit le montrer."""
    x = T[lg]
    c = nav.new_context(viewport={"width": 400, "height": 824}, device_scale_factor=2)
    c.add_init_script(f"try{{localStorage.setItem('mk-langue','{lg}')}}catch(e){{}}")
    p = c.new_page()
    p.route("**/functions/v1/compte", lambda r: r.fulfill(status=200, content_type="application/json", body='{"ok":true}',
            headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}))
    p.goto(BASE + "app.html#inscription")
    p.wait_for_timeout(2500)
    etats, clics, defil = [], [], []

    def photo(t, **plus):
        f = tmp / f"{lg}-etat{len(etats)}.png"
        p.evaluate("document.activeElement && document.activeElement.blur()")
        p.screenshot(path=str(f), full_page=True)
        etats.append({"t": t, "img": f.as_uri(), **plus})

    def boite(sel):
        return p.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x+r.width/2,r.y+scrollY+r.height/2]}", sel)

    def toucher(t, sel):
        cx, cy = boite(sel)
        clics.append({"t": t, "x": cx, "y": cy})

    def aller(t, sel, place=330):
        defil.append([t, max(0, boite(sel)[1] - place)])

    haut = tmp / f"{lg}-haut.png"
    p.screenshot(path=str(haut), clip={"x": 0, "y": 0, "width": 400, "height": 70})
    t1, t2, t3, t4 = (scenes[i]["t0"] for i in (1, 2, 3, 4))
    d1, d2, d3 = (scenes[i]["d"] for i in (1, 2, 3))
    photo(0)
    aller(0, "fieldset", 340)
    toucher(t1 + d1 * .62, "input[value=vendeur] + *")
    p.evaluate("(()=>{const i=document.querySelector('input[value=vendeur]');i.checked=true;i.dispatchEvent(new Event('change',{bubbles:true}))})()")
    photo(t1 + d1 * .62)

    def ecrire(nom, valeur, debut, duree):
        sel = f"input[name={nom}]"
        toucher(debut, sel)
        pas = 4
        for n in range(1, pas + 1):
            p.fill(sel, valeur[: max(1, round(len(valeur) * n / pas))])
            photo(debut + duree * n / pas)

    aller(t2 - .15, "input[name=email]", 300)
    ecrire("email", "awa.traore@example.com", t2 + .8, min(1.0, d2 * .35))
    ecrire("motdepasse", "exemple-2026", t2 + d2 * .62, min(.7, d2 * .25))

    reste = [("prenom", "Awa"), ("nom_famille", "Traoré")]
    bas = [("ville", x["ville"]), ("quartier", x["quartier"]), ("rue", x["rue"])]
    aller(t3 - .15, "input[name=prenom]", 300)
    u = d3 * .5 / 6
    t = t3 + .5
    for nom, v in reste:
        toucher(t, f"input[name={nom}]")
        p.fill(f"input[name={nom}]", v)
        photo(t + .2)
        t += u
    p.select_option("select[name=pays]", x["pays"])
    photo(t)
    aller(t, "input[name=ville]", 260)
    t += u
    for nom, v in bas:
        toucher(t + .2, f"input[name={nom}]")
        p.fill(f"input[name={nom}]", v)
        photo(t + .4)
        t += u
    p.fill("input[name=telephone]", {"fr": "+33 6 00 00 00 00", "es": "+34 600 000 000", "en": "+44 7700 900000"}[lg])
    photo(t)
    aller(t, "button[type=submit]", 520)
    envoi = max(t + 1.1, t3 + d3 * .72)
    toucher(envoi, "button[type=submit]")
    p.click("button[type=submit]")
    p.wait_for_timeout(900)
    p.evaluate("scrollTo(0,0)")
    photo(envoi + .35)
    cy = p.evaluate("(()=>{const e=document.querySelector('.accueil-formulaire');return e.getBoundingClientRect().y+scrollY})()")
    defil.append([envoi + .35, max(0, cy - 120), 1])
    c.close()
    return {"etats": etats, "clics": clics, "defil": defil, "haut": haut.as_uri()}


def visiter(nav, lg, tmp, scenes, sujet, x):
    """Les pages publiques du site : on les fait défiler jusqu'aux trois étapes, sans rien envoyer."""
    c = nav.new_context(viewport={"width": 400, "height": 824}, device_scale_factor=2)
    c.add_init_script(f"try{{localStorage.setItem('mk-langue','{lg}')}}catch(e){{}}")
    p = c.new_page()
    p.goto(BASE + x["page"])
    p.wait_for_timeout(2500)
    etats, clics, defil = [], [], [[0, 0]]
    haut = tmp / f"{sujet}-{lg}-haut.png"
    p.screenshot(path=str(haut), clip={"x": 0, "y": 0, "width": 400, "height": 70})

    def photo(t):
        f = tmp / f"{sujet}-{lg}-etat{len(etats)}.png"
        p.evaluate("document.activeElement && document.activeElement.blur()")
        p.screenshot(path=str(f), full_page=True)
        etats.append({"t": t, "img": f.as_uri()})

    def montrer(t, sel, n=0, place=330):
        cx, cy = p.evaluate("([s,n])=>{const r=document.querySelectorAll(s)[n].getBoundingClientRect();return [r.x+r.width/2,r.y+scrollY+r.height/2]}", [sel, n])
        defil.append([t, max(0, cy - place)])
        return cx, cy

    def toucher(t, sel, n=0):
        cx, cy = p.evaluate("([s,n])=>{const r=document.querySelectorAll(s)[n].getBoundingClientRect();return [r.x+r.width/2,r.y+scrollY+r.height/2]}", [sel, n])
        clics.append({"t": t, "x": cx, "y": cy})

    photo(0)
    S = scenes
    if sujet == "chercher":
        ex = x["exemple"]
        champs = [(1, "[name=mot]", ex[0], .3), (1, "[name=details]", ex[1], .62), (2, "[name=budget]", ex[2], .28), (2, "[name=pays]", ex[3], .62)]
        montrer(S[1]["t0"] - .15, "[name=mot]", place=300)
        for i, sel, val, part in champs:
            t = S[i]["t0"] + S[i]["d"] * part
            toucher(t, sel)
            for k in range(1, 4):
                p.fill(sel, val[: max(1, round(len(val) * k / 3))])
                photo(t + .2 * k)
        montrer(S[2]["t0"], "[name=budget]", place=330)
        montrer(S[3]["t0"], "button[type=submit]", place=520)
        toucher(S[3]["t0"] + 1.2, "button[type=submit]")
    else:
        sel = "main ol li"
        ordre = (0, 1, 3) if sujet == "livrer" else (0, 1, 2)
        for i, n in enumerate(ordre, 1):
            montrer(S[i]["t0"] - .1, sel, n, 340)
            toucher(S[i]["t0"] + S[i]["d"] * .5, sel, n)
    c.close()
    from PIL import Image
    r, v, b = Image.open(haut).convert("RGB").getpixel((3, 3))  # barre du téléphone : la couleur exacte de l'en-tête, sans transparence
    barre = f"rgb({r},{v},{b})"
    return {"etats": etats, "clics": clics, "defil": defil, "haut": haut.as_uri(), "barre": barre}


def clic_son(hz):
    t = np.arange(int(hz * .045)) / hz
    return (np.sin(2 * np.pi * 1400 * t) * np.exp(-t * 130) * .12).astype(np.float32)


def fabriquer(sujet, lg, sortie, nav):
    x = json.loads((RACINE / "data" / "videos-pro.json").read_text(encoding="utf-8"))["sujets"][sujet][lg]
    with tempfile.TemporaryDirectory() as d:
        tmp = Path(d)
        sons = [parler(v, lg) for v in x["voix"]]
        hz = sons[0][1]
        scenes, t0 = [], 0.0
        minimum = [2.6, 4.2, 4.0, 6.6 if sujet == "inscription" else 4.2, 3.8]
        for (son, _), m in zip(sons, minimum):
            duree = round(max(len(son) / hz + .55, m) * FPS) / FPS
            scenes.append({"t0": t0, "d": duree})
            t0 += duree
        total = t0
        donnees = {**{k: x[k] for k in ("ouverture", "sous", "titres", "fin", "bouton")}, "scenes": scenes,
                   **(filmer(nav, lg, tmp, scenes) if sujet == "inscription" else visiter(nav, lg, tmp, scenes, sujet, x))}
        piste = np.zeros(int(total * hz) + hz, dtype=np.float32)
        for (son, _), s in zip(sons, scenes):
            a = int((s["t0"] + .18) * hz)
            piste[a:a + len(son)] += son
        bip = clic_son(hz)
        for c in donnees["clics"]:
            a = int(c["t"] * hz)
            piste[a:a + len(bip)] += bip
        sf.write(tmp / "voix.wav", piste[: int(total * hz)], hz)

        page = nav.new_page(viewport={"width": 1080, "height": 1920})
        page.goto((ICI / "scene.html").as_uri())
        page.evaluate("d=>charger(d)", donnees)
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-i", "-", "-i", str(tmp / "voix.wav"),
                               "-af", "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=8:release=160,loudnorm=I=-15:TP=-1.5:LRA=7", "-ar", "44100",
                               "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest",
                               "-movflags", "+faststart", str(sortie)], stdin=subprocess.PIPE)
        images = int(total * FPS)
        for n in range(images):
            page.evaluate("t=>voir(t)", n / FPS)
            ff.stdin.write(page.screenshot(type="jpeg", quality=92))
        ff.stdin.close()
        if ff.wait() != 0:
            raise SystemExit("ffmpeg a échoué")
        page.close()
        print(lg, round(total, 1), "s", flush=True)
        return donnees, scenes


def main():
    """python3 fabriquer.py [sujet ...] : fabrique dans tv/marque les vidéos (mp4, son m4a, image) qui manquent."""
    sortie = RACINE / "tv" / "marque"
    sortie.mkdir(parents=True, exist_ok=True)
    sujets = sys.argv[1:] or list(json.loads((RACINE / "data" / "videos-pro.json").read_text(encoding="utf-8"))["sujets"])
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=["--allow-file-access-from-files"])
        for sujet in sujets:
            for lg in VOIX:
                video = sortie / f"{sujet}-{lg}.mp4"
                if video.exists():
                    continue
                provisoire = sortie / f"{sujet}-{lg}.part.mp4"
                fabriquer(sujet, lg, provisoire, nav)
                provisoire.rename(video)
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-vn", "-c:a", "copy", str(video.with_suffix(".m4a"))], check=True)
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1.6", "-i", str(video), "-frames:v", "1", "-vf", "scale=1080:1920", "-q:v", "3", str(video.with_suffix(".jpg"))], check=True)
        nav.close()


if __name__ == "__main__":
    main()
