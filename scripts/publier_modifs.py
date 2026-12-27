"""Met en ligne les modifications écrites par « Mon IA » et approuvées par le fondateur.
La base ne laisse que le fondateur (double protection) approuver. Ici : seuls les fichiers d'affichage, un texte exact trouvé une seule fois,
rien de dangereux, le site se construit, et les pages s'ouvrent sans erreur. Sinon rien n'est publié et la raison est écrite dans data/modifs.json."""
import json, re, subprocess, sys, urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SUIVI = RACINE / "data" / "modifs.json"
FICHIERS = {"assets/app.js", "assets/site.js", "assets/tvfil.js", "assets/theme.css", "assets/style.css"}
HOTES = ("makcisscapital.com", "makcisscapital-site.makancissoko999.workers.dev", "enwpmycfpbuavyvihiov.supabase.co", "www.w3.org")
DANGER = re.compile(r"\beval\b|Function\s*\(|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\bimport\s*\(|access_token|refresh_token|getSession|localStorage|sessionStorage|cookie|atob|fromCharCode|srcdoc|javascript:|@import|sendBeacon|WebSocket|postMessage|p_mdp|password|\[\s*['\"`]\w*['\"`]\s*\+|\\u00|\\x", re.I)


def refus(c):
    if not isinstance(c, dict) or c.get("fichier") not in FICHIERS:
        return "fichier protégé"
    a, n = str(c.get("ancien", "")), str(c.get("nouveau", ""))
    if not 8 <= len(a) <= 3000 or len(n) > 6000 or a == n:
        return "changement vide ou trop grand"
    for x in DANGER.finditer(n):
        if n.lower().count(x.group(0).lower()) > a.lower().count(x.group(0).lower()):
            return "code sensible : " + x.group(0)[:30]
    for h in re.findall(r"(?:https?:)?//([a-z0-9.-]+\.[a-z]{2,})", n, re.I):
        if h.lower() not in HOTES and h not in a:
            return "adresse inconnue : " + h[:60]
    return None


def lancer(*c, delai=240):
    r = subprocess.run(c, cwd=RACINE, capture_output=True, text=True, timeout=delai)
    if r.returncode:
        raise RuntimeError((r.stdout + r.stderr).strip()[-300:])
    return r.stdout


def appliquer(m):
    l = m.get("changements")
    if not isinstance(l, list) or not 1 <= len(l) <= 5:
        return "nombre de changements"
    for c in l:
        r = refus(c)
        if r:
            return r
        f = RACINE / c["fichier"]
        s = f.read_text(encoding="utf-8")
        if s.count(c["ancien"]) != 1:
            return "le code a changé depuis : redemandez la modification"
        f.write_text(s.replace(c["ancien"], c["nouveau"]), encoding="utf-8")
    try:
        for f in ("assets/app.js", "assets/site.js", "assets/tvfil.js"):
            r = subprocess.run(["node", "--check", "--input-type=module"], input=(RACINE / f).read_text(encoding="utf-8"), capture_output=True, text=True)
            if r.returncode:
                return "le code contient une faute"
        lancer(sys.executable, "scripts/construire.py")
        lancer("node", "scripts/essai_modif.js")
    except Exception as e:
        return "les essais ont échoué : " + str(e)[-160:]
    return None


def lire():
    cfg = (RACINE / "assets" / "config.js").read_text(encoding="utf-8")
    url, cle = re.search(r'supabaseUrl:\s*"([^"]+)"', cfg).group(1), re.search(r'supabaseAnonKey:\s*"([^"]+)"', cfg).group(1)
    q = urllib.request.Request(url + "/rest/v1/rpc/modifs_a_publier", data=b"{}", headers={"apikey": cle, "Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(q, timeout=30).read())


def main():
    suivi = json.loads(SUIVI.read_text(encoding="utf-8")) if SUIVI.exists() else []
    faits = {x["id"] for x in suivi}
    a_faire = [m for m in lire() if m["id"] not in faits][:5]
    if "--compter" in sys.argv:
        print(len(a_faire)); return
    for m in a_faire:
        lancer("git", "fetch", "-q", "origin", "main"); lancer("git", "reset", "-q", "--hard", "origin/main")
        suivi = json.loads(SUIVI.read_text(encoding="utf-8")) if SUIVI.exists() else []
        if any(x["id"] == m["id"] for x in suivi):
            continue
        r = appliquer(m)
        if r:
            lancer("git", "reset", "-q", "--hard", "origin/main"); lancer("git", "clean", "-fdq", "assets")
        suivi = (suivi + [{"id": m["id"], "etat": "refuse" if r else "publie", "raison": r}])[-300:]
        SUIVI.write_text(json.dumps(suivi, ensure_ascii=False, indent=1), encoding="utf-8")
        lancer("git", "add", "-A")
        lancer("git", "commit", "-q", "-m", f"Mon IA : modification {int(m['id'])} " + ("refusée par les essais" if r else "mise en ligne"))
        lancer("git", "push", "-q", "origin", "HEAD:main")
        print(m["id"], r or "en ligne")


if __name__ == "__main__":
    main()
