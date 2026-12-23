"""Publicité présentée : plateau, présentateur créé par IA, produit en gros plan, sous-titres, prix, musique, mention légale."""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFilter

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / "scripts"))
sys.path.insert(0, str(ICI))
import usine_videos as U  # noqa: E402

L, H, FPS = 1080, 1920, 25
VOIX = {"lucia": ("ef_dora", "es", 1.05), "diego": ("em_alex", "es", 1.04), "aminata": ("ff_siwis", "fr-fr", 1.06), "malik": ("em_santa", "es", 1.04)}
MOTS = {"es": {"role": "Presentadora creada con IA", "roleh": "Presentador creado con IA", "pub": "Publicidad", "fin": "Pídelo en nuestra web", "mus": "Música: "},
        "fr": {"role": "Présentatrice créée par IA", "roleh": "Présentateur créé par IA", "pub": "Publicité", "fin": "Commandez sur notre site", "mus": "Musique : "}}


def ff(*a):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *map(str, a)], check=True, timeout=1500)


def arrondi(d, boite, r, **k):
    d.rounded_rectangle(boite, r, **k)


def bandeau(qui, langue, femme):
    """Haut : marque et mot « publicité ». Bas gauche : nom et mention IA, toujours visibles."""
    c = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(c)
    arrondi(d, (40, 150, 470, 246), 48, fill=(14, 22, 56, 225))
    c.alpha_composite(Image.open(U.LOGO).convert("RGBA").resize((68, 68), Image.LANCZOS), (56, 164))
    d.text((138, 198), "MAKCISS TV", font=U.police(42), fill="white", anchor="lm")
    t = MOTS[langue]["pub"]
    w = int(U.police(30).getlength(t))
    arrondi(d, (L - 40 - w - 44, 164, L - 40, 232), 34, fill=(14, 22, 56, 190))
    d.text((L - 62, 198), t, font=U.police(30), fill="white", anchor="rm")
    if qui:
        t2 = MOTS[langue]["role" if femme else "roleh"]
        w = int(max(U.police(40).getlength(qui), U.police(28).getlength(t2))) + 56
        d.rectangle((40, 1430, 50, 1534), fill=U.OR)
        d.rectangle((50, 1430, 50 + w, 1534), fill=(14, 22, 56, 225))
        d.text((74, 1462), qui, font=U.police(40), fill="white", anchor="lm")
        d.text((74, 1506), t2, font=U.police(28), fill=(225, 229, 246), anchor="lm")
    return c


def sous_titre(texte):
    c = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(c)
    f = U.police(66)
    lignes = U.couper(texte, f, L - 200)
    y = 1400 - len(lignes) * 90
    for l in lignes:
        w = f.getlength(l)
        arrondi(d, ((L - w) / 2 - 26, y, (L + w) / 2 + 26, y + 84), 18, fill=(255, 255, 255, 240))
        d.text((L / 2, y + 41), l, font=f, fill=U.NUIT, anchor="mm")
        y += 90
    return c


def carte_produit(photo, prix, titre):
    c = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    w, h = 350, 460
    x, y = L - 48 - 350, 830
    ombre = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    ImageDraw.Draw(ombre).rounded_rectangle((x + 4, y + 12, x + w + 4, y + h + 12), 34, fill=(0, 0, 0, 120))
    c.alpha_composite(ombre.filter(ImageFilter.GaussianBlur(16)))
    d = ImageDraw.Draw(c)
    arrondi(d, (x, y, x + w, y + h), 34, fill="white")
    m = Image.new("L", (w - 28, w - 28), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 29, w - 29), 24, fill=255)
    c.paste(U.carre(photo).resize((w - 28, w - 28), Image.LANCZOS), (x + 14, y + 14), m)
    d.text((x + w / 2, y + h - 62), prix, font=U.police(70), fill=U.NUIT, anchor="mm")
    return c


def decouper(texte):
    """Sous-titres courts, coupés à la ponctuation puis tous les 5 mots."""
    out = []
    for p in re.findall(r"(?:[^.,?!:]|[.,:](?=\w))+[.,?!:]*", texte):
        m = p.split()
        while m:
            n = 5 if len(m) > 7 else len(m) if len(m) <= 5 else math_moitie(len(m))
            out.append(" ".join(m[:n]))
            m = m[n:]
    fin = []                                                                 # un mot seul ne reste jamais seul à l'écran
    for x in out:
        if fin and (len(fin[-1].split()) < 3 or len(x.split()) < 2) and len((fin[-1] + " " + x).split()) <= 6:
            fin[-1] += " " + x
        elif x:
            fin.append(x)
    return fin


def math_moitie(n):
    return (n + 1) // 2


def monter(s, sortie, faire_parler):
    """s : {qui, nom, femme, langue, visage, photos, prix, titre, scenes:[{plan, dit, ecrit?}], musique, credit}"""
    tmp = Path(tempfile.mkdtemp())
    morceaux, sons, hz = [], [], 24000
    for i, sc in enumerate(s["scenes"]):
        son, hz = U.parler(sc["dit"], VOIX[s["qui"]])
        n = int(np.ceil((len(son) / hz + 0.32) * FPS))
        son = np.concatenate([np.zeros(int(0.1 * hz)), son, np.zeros(hz)])[: n * hz // FPS]
        sons.append(son)
        sf.write(tmp / f"v{i}.wav", son, hz)
        plan, muet = sc["plan"], tmp / f"m{i}.mp4"
        if plan in ("face", "carte"):
            brut = tmp / f"p{i}.mp4"
            faire_parler(ICI / "gestes" / sc["geste"] if sc.get("geste") else s["visage"], tmp / f"v{i}.wav", brut, graine=7 + i)
            # deux cadrages comme deux caméras : large, puis plus serré
            z = 1.0 if i % 2 == 0 else 1.14
            ff("-i", brut, "-vf", f"scale={round(L * z / 2) * 2}:{round(H * z / 2) * 2}:force_original_aspect_ratio=increase:flags=lanczos,crop={L}:{H}:(iw-{L})/2:(ih-{H})*0.22,unsharp=5:5:0.35,fps={FPS}", "-frames:v", n, "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p", muet)
        else:
            photo = s["photos"][sc.get("photo", 0) % len(s["photos"])]
            U.fond_scene(photo, "photo").resize((L * 2, H * 2), Image.LANCZOS).save(tmp / f"f{i}.jpg", quality=93)
            ff("-i", tmp / f"f{i}.jpg", "-vf", f"zoompan=z='1+0.09*on/{n}':x='iw/2-(iw/zoom/2)':y='ih*0.42-(ih/zoom*0.42)':d={n}:s={L}x{H}:fps={FPS}", "-frames:v", n, "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p", muet)
        calques = [bandeau(s["nom"] if plan != "produit" else None, s["langue"], s["femme"])]
        if plan == "carte":
            calques[0].alpha_composite(carte_produit(s["photos"][0], s["prix"], s["titre"]))
        calques[0].save(tmp / f"b{i}.png")
        bouts = decouper(sc.get("ecrit", sc["dit"]))
        poids = np.array([len(b) + 3 for b in bouts], float)
        bornes = np.concatenate([[0.06], 0.06 + np.cumsum(poids) / poids.sum() * (n / FPS - 0.3)])
        bornes[-1] = n / FPS
        entrees, filtre, prec = ["-i", muet, "-i", tmp / f"b{i}.png"], "[0:v][1:v]overlay=0:0[a0]", "a0"
        for k, b in enumerate(bouts):
            sous_titre(b).save(tmp / f"t{i}_{k}.png")
            entrees += ["-i", tmp / f"t{i}_{k}.png"]
            filtre += f";[{prec}][{k + 2}:v]overlay=0:0:enable='between(t,{bornes[k]:.3f},{bornes[k + 1] - 0.001:.3f})'[a{k + 1}]"
            prec = f"a{k + 1}"
        ff(*entrees, "-filter_complex", filtre, "-map", f"[{prec}]", "-frames:v", n, "-r", FPS, "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", tmp / f"s{i}.mp4")
        morceaux.append(tmp / f"s{i}.mp4")
    # carton de fin
    fin = U.image_fin(s["titre"], MOTS[s["langue"]]["fin"], s["langue"])
    d = ImageDraw.Draw(fin)
    d.rectangle((0, H - 200, L, H), fill=U.NUIT)
    d.text((L // 2, H - 170), MOTS[s["langue"]]["role" if s["femme"] else "roleh"], font=U.police(32), fill=(190, 196, 226), anchor="mm")
    if s.get("credit"):
        d.text((L // 2, H - 118), MOTS[s["langue"]]["mus"] + re.sub(r"^(Música|Musique) ?: ?", "", s["credit"]), font=U.police(26), fill=(150, 157, 195), anchor="mm")
    fin.save(tmp / "fin.png")
    nf = int(2.2 * FPS)
    ff("-loop", "1", "-i", tmp / "fin.png", "-vf", "fade=t=in:st=0:d=0.25,format=yuv420p", "-frames:v", nf, "-r", FPS, "-c:v", "libx264", "-preset", "medium", "-crf", "20", tmp / "fin.mp4")
    morceaux.append(tmp / "fin.mp4")
    sons.append(np.zeros(nf * hz // FPS))
    sf.write(tmp / "voix.wav", np.concatenate(sons), hz)
    duree = sum(len(x) for x in sons) / hz
    (tmp / "l.txt").write_text("\n".join(f"file '{m}'" for m in morceaux))
    voix = "highpass=f=75,acompressor=threshold=-20dB:ratio=3:attack=8:release=160,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000"
    if s.get("musique"):                                                     # la musique baisse toute seule quand on parle
        son_f = (f"[1:a]{voix},asplit[v1][v2];[2:a]aresample=48000,loudnorm=I=-19:TP=-2,afade=t=in:d=0.4,afade=t=out:st={duree - 1.2:.2f}:d=1.2[m];"
                 "[m][v1]sidechaincompress=threshold=0.03:ratio=7:attack=20:release=350[md];[v2][md]amix=inputs=2:normalize=0,alimiter=limit=0.89[o]")
        ff("-f", "concat", "-safe", "0", "-i", tmp / "l.txt", "-i", tmp / "voix.wav", "-stream_loop", "-1", "-ss", s.get("depart", 0), "-i", s["musique"], "-filter_complex", son_f, "-map", "0:v", "-map", "[o]", "-t", f"{duree:.2f}", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", sortie)
    else:
        ff("-f", "concat", "-safe", "0", "-i", tmp / "l.txt", "-i", tmp / "voix.wav", "-af", voix, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", sortie)
    return round(duree, 1)
