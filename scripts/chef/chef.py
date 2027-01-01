"""L'Agent Chef d'atelier. Toutes les 30 minutes, il fait le tour de tous les agents et remet en marche ceux qui se sont arrêtés, sans attendre personne.

1. Un agent mis en veille par GitHub (dépôt calme) : il le réveille. Un agent arrêté à la main : il n'y touche pas, c'est une décision du fondateur.
2. Un agent qui a manqué son heure : il le lance.
3. Un agent tombé en panne : il relance seulement la partie ratée, trois essais au plus. Après, il appelle l'Agent Réparateur. Si la réparation échoue, il prévient le fondateur (ce contrôle passe au rouge et GitHub envoie un e-mail), une seule fois par panne.
4. Des images manquent et l'Agent Image dort : il le relance, jusqu'à la dernière.      5. L'arrêt d'urgence du fondateur passe avant tout.
Sa mémoire (etat/chef.json) retient ce qui a marché. Le dépôt est public : il n'écrit jamais le contenu d'une panne.      Usage : chef.py [essai]   (essai : il dit ce qu'il ferait, sans rien faire)"""
import datetime as dt, json, os, re, subprocess, sys, urllib.request
from pathlib import Path
R = Path(__file__).resolve().parents[2]; DEPOT = os.environ.get("GITHUB_REPOSITORY", "Makancissoko999-hue/makcisscapital-site."); ESSAI = "essai" in sys.argv[1:]
MEMOIRE = R / "etat/chef.json"; UTC = dt.timezone.utc; MOI = "chef.yml"
def gh(chemin, methode="GET", **corps):
    r = subprocess.run(["gh", "api", "-X", methode, f"repos/{DEPOT}/{chemin}"] + (["--input", "-"] if corps else []), input=json.dumps(corps) if corps else None, capture_output=True, text=True, timeout=90)
    if r.returncode: raise RuntimeError(r.stderr.strip()[:160])
    return json.loads(r.stdout) if r.stdout.strip() else {}
def heure(s): return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def champ(c, bas, haut):
    v = set()
    for p in c.split(","):
        a, _, pas = p.partition("/"); pas = int(pas or 1)
        if a == "*": d, f = bas, haut
        elif "-" in a: d, f = map(int, a.split("-"))
        else: d = int(a); f = haut if "/" in p else d
        v |= set(range(d, f + 1, pas))
    return v


def passages(cron, fin, heures):
    """Les heures prévues par cette horloge, de la plus récente à la plus ancienne."""
    m, h, j, mo, s = cron.split(); M, H, J, MO, S = champ(m, 0, 59), champ(h, 0, 23), champ(j, 1, 31), champ(mo, 1, 12), {x % 7 for x in champ(s, 0, 7)}; t = fin.replace(second=0, microsecond=0)
    for _ in range(heures * 60):
        jour = t.day in J and t.isoweekday() % 7 in S if j == "*" or s == "*" else t.day in J or t.isoweekday() % 7 in S
        if t.minute in M and t.hour in H and t.month in MO and jour: yield t
        t -= dt.timedelta(minutes=1)


def horloges(chemin):
    f = R / chemin
    return re.findall(r"""^\s*-\s*cron:\s*["']([^"']+)["']""", f.read_text("utf8"), re.M) if f.exists() else []


def decider(w, crons, courses, memoire, now):
    """Une décision par agent : (geste, détail). Aucune action ici, pour pouvoir l'essayer."""
    if w["state"] == "disabled_inactivity": return "reveiller", "mis en veille par GitHub"
    if w["state"] != "active" or not crons: return None, ""
    if any(c["status"] != "completed" for c in courses): return None, ""
    prevus = sorted({t for c in crons for t in list(passages(c, now, 24 * 8))[:40]}, reverse=True)
    if not prevus: return None, ""
    ecart = min(((a - b).total_seconds() / 60 for a, b in zip(prevus, prevus[1:])), default=1440); d = courses[0] if courses else None
    if d and d["conclusion"] in ("failure", "timed_out", "startup_failure") and now - heure(d["created_at"]) < dt.timedelta(hours=30):
        if d["run_attempt"] >= 3: return "prevenir", f"en panne après trois essais (course {d['id']})"
        # Un agent qui repasse très vite se rattrape seul au passage suivant ; on insiste seulement si ses trois derniers passages ont raté
        if ecart >= 170: return "relancer", str(d["id"])
        if len(courses) >= 3 and all(c["conclusion"] in ("failure", "timed_out", "startup_failure") for c in courses[:3]): return "prevenir", f"ses trois derniers passages ont raté (course {d['id']})"
    retard = max(90, min(ecart * 2, 240)); attendu = next((t for t in prevus if (now - t).total_seconds() / 60 >= retard), None)
    if attendu and (not d or heure(d["created_at"]) < attendu - dt.timedelta(minutes=5)): return "lancer", f"passage de {attendu:%d/%m %H:%M} manqué"
    return None, ""


def images(memoire, now):
    """L'Agent Image doit tourner tant qu'il manque une image."""
    sys.path.insert(0, str(R / "scripts/modeles/images")); import creer
    e = R / "etat/controle.json"; C = json.loads(e.read_text("utf8")) if e.exists() else {}; faites = set()
    for p in range(12):
        try: faites |= set(urllib.request.urlopen(f"https://raw.githubusercontent.com/{DEPOT}/claude/imgs-{p}/faites.txt", timeout=20).read().decode().split())
        except Exception: pass
    manque = [c for c, _ in creer.sujets(C) if c not in faites]; L = [c for c in gh("actions/workflows/images.yml/runs?per_page=6")["workflow_runs"]]; memoire["images"] = dict(manquent=len(manque), faites=len(faites))
    print(f"Images : {len(faites)} créées, {len(manque)} à créer ou à refaire")
    if not manque or any(c["status"] != "completed" for c in L): return None, ""
    courtes = [c for c in L[:3] if (heure(c["updated_at"]) - heure(c["run_started_at"])).total_seconds() < 1500 and c["conclusion"] in ("failure", "timed_out", "startup_failure")]
    if len(courtes) == 3 and now - heure(L[0]["created_at"]) < dt.timedelta(hours=6): return "prevenir", f"l'Agent Image s'arrête tout de suite, trois fois de suite (course {L[0]['id']})"
    # L'école ouvre moins de salles quand des images manquent. On attend qu'elle ait laissé la place : sinon les commandes des clients feraient la queue.
    E = [r for r in gh("actions/workflows/ecole.yml/runs?per_page=4")["workflow_runs"] if r["status"] != "completed"]; pris = sum(j["status"] != "completed" and j["name"].startswith("ecole") for r in E for j in gh(f"actions/runs/{r['id']}/jobs?per_page=50")["jobs"])
    # Peu d'images à refaire (24 ou moins) : chaque part n'a qu'une ou deux images et rend vite la machine. Avant le 1er janvier 2027, dix images ont attendu deux jours pour rien.
    if pris > 6 and len(manque) > 24: print(f"Images : l'école occupe {pris} machines, l'Agent Image partira dès qu'elle passe à 6"); return None, ""
    return "lancer", f"{len(manque)} images manquent"


def reparation(f, detail, courses, T):
    """Où en est la réparation de cet agent ? Renvoie (geste pour le Réparateur ou None, detail à montrer ou None)."""
    x = next((x for x in reversed(T) if x["agent"] == f), None)
    if x and x["etat"] == "a_verifier":
        c = next((c for c in courses if c["status"] == "completed" and c["conclusion"] != "cancelled" and c["created_at"][:16] >= x["quand"]), None)
        return (None, None) if not c else ("confirmer" if c["conclusion"] == "success" else "annuler", None)
    m = re.search(r"course (\d+)", detail or "")
    if not m: return None, detail
    if x and x["course"] == m[1]: return None, f"{detail} — {x['etat']} : {x['cause']}"
    return "reparer", None


def main():
    now = dt.datetime.now(UTC); M = json.loads(MEMOIRE.read_text("utf8")) if MEMOIRE.exists() else {}; M.setdefault("signales", {}); M.setdefault("gestes", []); rouge = []; fr = R / "etat/reparations.json"; T = json.loads(fr.read_text("utf8"))["reparations"] if fr.exists() else []; attend = {x["agent"] for x in T if x["etat"] == "a_verifier"}
    try:
        q = urllib.request.Request("https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/agents_autorises", b"{}", {"apikey": "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei", "Content-Type": "application/json"}); marche = json.loads(urllib.request.urlopen(q, timeout=20).read())
    except Exception: marche = None
    if marche is not True: print("Agents à l'arrêt (ou base muette) : le chef ne relance rien."); return
    for w in gh("actions/workflows?per_page=100")["workflows"]:
        f = w["path"].split("/")[-1]
        if f in (MOI, "reparateur.yml") or not w["path"].startswith(".github/"): continue
        try:
            if f in attend:
                quoi, _ = reparation(f, "", gh(f"actions/workflows/{w['id']}/runs?branch=main&per_page=5")["workflow_runs"], T); print("Réparation de", w["name"], ":", quoi or "on attend son prochain passage")
                if quoi and not ESSAI: gh("actions/workflows/reparateur.yml/dispatches", "POST", ref="main", inputs=dict(geste=quoi, agent=f))
                continue
            if f == "images.yml": g, d = images(M, now) if w["state"] == "active" else (None, "")
            else: g, d = decider(w, horloges(w["path"]), gh(f"actions/workflows/{w['id']}/runs?branch=main&per_page=5")["workflow_runs"], M, now)
            if not g: M["signales"].pop(f, None) if w["state"] == "active" else None; continue
            print(f"{'(essai) ' if ESSAI else ''}{g.upper():10} {w['name']} : {d}")
            if g == "prevenir":
                quoi, d2 = reparation(f, d, [], T)
                if quoi:
                    print("   -> appel de l'Agent Réparateur")
                    if not ESSAI: gh("actions/workflows/reparateur.yml/dispatches", "POST", ref="main", inputs=dict(geste=quoi, agent=f, course=re.search(r"course (\d+)", d)[1])); M["gestes"].append(dict(quand=now.isoformat()[:16], agent=w["name"], geste="reparer", pourquoi=d))
                    continue
                d = d2
                if M["signales"].get(f) != d: rouge.append(f"{w['name']} : {d}"); M["signales"][f] = d
                continue
            if ESSAI: continue
            if g == "reveiller": gh(f"actions/workflows/{w['id']}/enable", "PUT")
            if g == "relancer": gh(f"actions/runs/{d}/rerun-failed-jobs", "POST")
            if g == "lancer": gh(f"actions/workflows/{w['id']}/dispatches", "POST", ref=os.environ.get("REF", "main"))
            M["gestes"].append(dict(quand=now.isoformat()[:16], agent=w["name"], geste=g, pourquoi=d))
        except Exception as e: print("   impossible pour", f, ":", str(e)[:160])
    M["gestes"] = M["gestes"][-200:]; M["dernier_tour"] = now.isoformat()[:16]; MEMOIRE.parent.mkdir(exist_ok=True); MEMOIRE.write_text(json.dumps(M, ensure_ascii=False, indent=0), "utf8")
    for r in rouge: print(f"::error::{r}")
    print("Tour fini."); (Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "rouge").write_text("1" if rouge else "")


if __name__ == "__main__": main()
