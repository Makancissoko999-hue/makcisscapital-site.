"""Met en ligne les sites que le fondateur a publiés dans « Créations du jour », et seulement ceux-là. Usage : python publier_sites.py (à la racine du dépôt)."""
import json, re, shutil, subprocess, urllib.request
from pathlib import Path
RETIRES = {"2026-12-29-3", "2026-12-29-4"}      # retirés par le fondateur : textes coupés. Leur copie reste dans les branches claude/atelier-…
B, K = "https://enwpmycfpbuavyvihiov.supabase.co", "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei"
with urllib.request.urlopen(urllib.request.Request(B + "/rest/v1/rpc/atelier_publiques", b"{}", {"apikey": K, "Content-Type": "application/json"}), timeout=40) as r: L = json.loads(r.read())
liste = Path("data/sites.json"); D = json.loads(liste.read_text("utf8")) if liste.exists() else []; n = 0
for c in L:
    m = re.search(r"/atelier/(\d{4}-\d{2}-\d{2}(?:-\d)?)/creation\.jpg", c["url"] or "")
    if c["genre"] != "site" or not m or m[1] in RETIRES or any(x["cle"] == m[1] for x in D): continue
    cle = m[1]; ref = f"refs/heads/claude/atelier-{cle}"
    if subprocess.run(["git", "fetch", "-q", "--depth=1", "origin", ref]).returncode: continue
    d = Path("sites") / cle; tmp = Path("/tmp/site-" + cle); shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir()
    a = subprocess.run(["git", "archive", "FETCH_HEAD", f"creations/{cle}"], capture_output=True)
    if a.returncode: continue
    subprocess.run(["tar", "-x", "-C", str(tmp)], input=a.stdout, check=True); s = tmp / "creations" / cle
    F = [f for f in (s / "site").glob("*") if f.is_file() and re.fullmatch(r"[a-z]+\.(html|jpg|webp|woff2)", f.name) and f.stat().st_size < 4e6]
    if not any(f.name == "index.html" for f in F): continue
    d.mkdir(parents=True, exist_ok=True); [shutil.copy(f, d / f.name) for f in F]; shutil.copy(s / "apercu.jpg", d / "vue.jpg")
    D.insert(0, {"cle": cle, "nom": json.loads((s / "fiche.json").read_text("utf8"))["commerce"].capitalize()}); n += 1; print("En ligne :", cle)
if n: liste.write_text(json.dumps(D, ensure_ascii=False, indent=1), "utf8")
print(n, "site(s) mis en ligne")
