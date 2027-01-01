"""L'Agent Image : il crée des images modernes avec Z-Image-Turbo (Apache 2.0, usage commercial permis), sur l'ordinateur gratuit de GitHub.
Usage : creer.py PART PARTS MINUTES SORTIE   Il saute les images déjà faites (dossier SORTIE) et s'arrête à l'heure."""
import hashlib, json, os, random, re, subprocess, sys, time
from pathlib import Path
R = Path(__file__).resolve().parents[3]; ICI = Path(__file__).resolve().parent
LUMIERE = {"S": "seamless studio colour backdrop, hard direct flash, crisp graphic shadow, bold contemporary art direction",
           "N": "bright contemporary setting, natural daylight, clean modern design, candid premium lifestyle advertising",
           "D": "plain dark background, soft warm light coming from one side, cinematic mood, high contrast"}
TOUJOURS = "Photorealistic high-end advertising photograph, contemporary 2026 look, extremely sharp subject, real textures, natural skin, rich modern colours, plain unbranded surfaces, only the described scene, simple composition with plain empty space around the subject."


def scenes():
    """(clé, lumière, scène) pour chaque ligne de sujets.txt"""
    m = None
    for l in (ICI / "sujets.txt").read_text("utf8").splitlines():
        l = l.strip()
        if not l or l[0] == "#": continue
        if l[0] == "=": m = l[1:].strip(); continue
        n, lum, s = l.split(" ", 2); yield f"{m}-{int(n):02d}", lum, s


PIEGES = json.loads((ICI / "methode.json").read_text("utf8"))["pieges"]   # des mots que l'IA dessine au lieu de les comprendre
def pieges(s): return [m for m in PIEGES if re.search(rf"\b{m}s?\b", s, re.I)]


def nom(cle, k): return f"{cle}_{k}" if k else cle


def sujets(C=None):
    """Les images à faire. La mémoire de l'Agent Contrôleur (C) dit lesquelles recommencer, et avec quelle nouvelle scène."""
    for c, lum, s in scenes():
        x = ((C or {}).get("images") or {}).get(c, {}); s = x.get("scene") or s
        if x.get("etat") in ("bonne", "aide"): continue
        for m in pieges(s): s = re.sub(rf"\b{m}s?\b", "soft light" if "light" in m else "", s, flags=re.I); print("mot piège retiré :", c, m, file=sys.stderr)
        yield nom(c, x.get("k", 0) + (x.get("etat") == "refaire")), f"{s[0].upper()}{s[1:].rstrip('.')}. {LUMIERE[lum]}. {TOUJOURS}"


def une(cle, texte, sortie, graine=None, w=800, h=1000):
    b = next(str(R / "sdbin" / f) for f in ("sd-cli", "sd") if (R / "sdbin" / f).exists()); t = time.time(); f = Path(sortie) / f"{cle}.png"
    g = graine if graine is not None else int(hashlib.md5(cle.encode()).hexdigest()[:7], 16)
    r = subprocess.run([b, "--diffusion-model", str(R / "mo/d.gguf"), "--llm", str(R / "mo/t.gguf"), "--vae", str(R / "mo/v.safetensors"), "-p", texte, "--cfg-scale", "1.0", "--steps", "8", "-W", str(w), "-H", str(h), "--seed", str(g), "-o", str(f), "-t", str(os.cpu_count()), "--diffusion-fa"], capture_output=True, text=True)
    print(cle, "faite" if f.exists() else f"RATÉE code {r.returncode} " + r.stderr[-300:], round(time.time() - t), "s", flush=True)
    if f.exists():
        from PIL import Image
        Image.open(f).convert("RGB").save(f.with_suffix(".jpg"), quality=93, subsampling=0); f.unlink()


if __name__ == "__main__":
    k, n, mn, so = int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3]), Path(sys.argv[4]); so.mkdir(parents=True, exist_ok=True); fin = time.time() + mn * 60; dur = 0
    faits = {x for f in (so / "faites.txt", R / "autres.txt") if f.exists() for x in f.read_text().split()}; C = json.loads((R / 'etat/controle.json').read_text('utf8')) if (R / 'etat/controle.json').exists() else {}; L = list(sujets(C))
    # un métier après l'autre dans chaque part, pour que tous avancent ensemble
    rang = {c: i for i, (c, _, _) in enumerate(sorted(scenes(), key=lambda x: (x[0].split("-")[1], x[0])))}   # le rang ne change jamais : chaque image reste dans sa part
    L = sorted((x for x in L if rang[x[0].split("_")[0]] % n == k and x[0] not in faits), key=lambda x: rang[x[0].split("_")[0]])
    rates = 0
    for c, t in L:
        if rates >= 3: print('Trois ratées de suite : on arrête, il faut corriger.'); sys.exit(1)
        if time.time() + dur * 1.1 > fin: break
        a = time.time(); une(c, t, so); dur = time.time() - a; rates = 0 if (so / f'{c}.jpg').exists() else rates + 1
        if os.environ.get("BRANCHE"):   # chaque image est mise à l'abri dès qu'elle est finie
            with open(so / "faites.txt", "a") as f: f.write(c + "\n") if (so / f"{c}.jpg").exists() else None
            subprocess.run(f"cd {so} && git add -A && git commit -qm 'Image {c}' && git push -q -f origin HEAD:refs/heads/{os.environ['BRANCHE']}", shell=True)
