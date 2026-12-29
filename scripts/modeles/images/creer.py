"""L'Agent Image : il crée des images modernes avec Z-Image-Turbo (Apache 2.0, usage commercial permis), sur l'ordinateur gratuit de GitHub.
Usage : creer.py PART PARTS MINUTES SORTIE   Il saute les images déjà faites (dossier SORTIE) et s'arrête à l'heure."""
import hashlib, json, os, random, subprocess, sys, time
from pathlib import Path
R = Path(__file__).resolve().parents[3]; ICI = Path(__file__).resolve().parent
LUMIERE = {"S": "seamless studio colour backdrop, hard direct flash, crisp graphic shadow, bold contemporary art direction",
           "N": "bright contemporary setting, natural daylight, clean modern design, candid premium lifestyle advertising",
           "D": "dark premium set, one sculpted key light and a fine rim light, cinematic, high contrast"}
TOUJOURS = "Photorealistic high-end advertising photograph, contemporary 2026 look, extremely sharp subject, real textures, natural skin, rich modern colours, only the described scene, simple composition with plain empty space around the subject."


def sujets():
    m = None
    for l in (ICI / "sujets.txt").read_text("utf8").splitlines():
        l = l.strip()
        if not l or l[0] == "#": continue
        if l[0] == "=": m = l[1:].strip(); continue
        n, lum, s = l.split(" ", 2); yield f"{m}-{int(n):02d}", f"{s[0].upper()}{s[1:]}. {LUMIERE[lum]}. {TOUJOURS}"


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
    faits = set((so / "faites.txt").read_text().split()) if (so / "faites.txt").exists() else set(); L = [x for x in sujets()]
    # un métier après l'autre dans chaque part, pour que tous avancent ensemble
    L = sorted(L, key=lambda x: (x[0].split("-")[1], x[0])); L = [x for i, x in enumerate(L) if i % n == k and x[0] not in faits]
    rates = 0
    for c, t in L:
        if rates >= 3: print('Trois ratées de suite : on arrête, il faut corriger.'); sys.exit(1)
        if time.time() + dur * 1.1 > fin: break
        a = time.time(); une(c, t, so); dur = time.time() - a; rates = 0 if (so / f'{c}.jpg').exists() else rates + 1
        if os.environ.get("BRANCHE"):   # chaque image est mise à l'abri dès qu'elle est finie
            with open(so / "faites.txt", "a") as f: f.write(c + "\n") if (so / f"{c}.jpg").exists() else None
            subprocess.run(f"cd {so} && git add -A && git commit -qm 'Image {c}' && git push -q -f origin HEAD:refs/heads/{os.environ['BRANCHE']}", shell=True)
