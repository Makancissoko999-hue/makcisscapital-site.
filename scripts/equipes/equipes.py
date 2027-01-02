"""Les équipes : Éclaireur → Stratège → Atelier → Contrôleur → Clients. Chacun lit le travail du précédent, écrit ce qu'il a vraiment fait, et donne la suite.
Règle : un fait non lu reste « non lu ». Rien n'est estimé à la place d'une source. Aucun achat, aucun message, aucune mise en vente : cela reste au fondateur.
essai : python equipes.py --essai   (n'écrit pas dans la base)"""
import json, os, sys, math, time, html, urllib.request, urllib.parse, datetime, tempfile, hashlib
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
PORTE = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/equipes"; ESSAI = "--essai" in sys.argv
UA = {"User-Agent": "MAKCISS-CAPITAL-equipes/1.0 (https://makcisscapital.com; contact@makcisscapital.com)", "Accept": "application/json"}
B = json.load(open(os.path.join(ICI, "besoins.json"), encoding="utf-8")); MISSIONS = []
nb = lambda n: f"{int(n):,}".replace(",", " ")

def lire(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            err = e
        except Exception as e: err = e
        time.sleep(3 * (k + 1))
    print("non lu :", url[:90], str(err)[:80]); return False
def identite():
    r = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=makciss-equipes", headers={"Authorization": "Bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}); return json.load(urllib.request.urlopen(r, timeout=30))["value"]
def base(corps):
    r = urllib.request.Request(PORTE, data=json.dumps(corps).encode(), headers={"Content-Type": "application/json", "x-github-identite": identite()}, method="POST")
    try: return json.load(urllib.request.urlopen(r, timeout=90))
    except urllib.error.HTTPError as e: raise SystemExit("La base a refusé : " + str(e.code) + " " + e.read().decode()[:300])
def mission(equipe, de, pour, titre, pourquoi, statut="faite", resultat="", preuves=None):
    MISSIONS.append(dict(equipe=equipe, de=de, pour=pour, titre=titre[:140], pourquoi=pourquoi[:400], statut=statut, resultat=resultat[:400], preuves=preuves or [])); print(f"[{equipe}] {de} → {pour} · {titre} · {statut} · {resultat}")

# Ce que l'Atelier sait fabriquer. Une nouvelle recette = un fichier qui fabrique, un fichier qui refait les comptes, une ligne ici, et « recette » dans besoins.json.
RECETTES = {"cuisine": dict(fabrique="cuisine", controle="controle_cuisine", fichiers=["cuisine.py"]), "stock": dict(fabrique="stock", controle="controle_stock", fichiers=["stock.py", "classeur.py"]),
            "fidelite": dict(fabrique="fidelite", controle="controle_fidelite", fichiers=["fidelite.py", "classeur.py"]),
            "sitemaker": dict(fabrique="sitemaker", controle="controle_sitemaker", fichiers=["sitemaker.py", "controle_sitemaker.py", "sitemaker"])}
# Une recette peut vivre dans le coffre privé seulement. Sans elle (coffre fermé), l'Atelier continue avec les autres.
RECETTES = {k: r for k, r in RECETTES.items() if all(os.path.exists(os.path.join(ICI, f)) for f in r["fichiers"] + [r["controle"] + ".py"])}
TYPES = {"xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "html": "text/html", "txt": "text/plain"}
ATTENTE_MAX = 12   # produits prêts sans réponse du fondateur : au-delà, l'Atelier arrête d'en ajouter
def version(cle):
    r = RECETTES[cle]; m = __import__(r["fabrique"]); L = []
    for f in r["fichiers"]:
        p = os.path.join(ICI, f); L += sorted((os.path.join(d, x) for d, _, N in os.walk(p) if "__pycache__" not in d for x in N), key=lambda x: x.replace(os.sep, "/")) if os.path.isdir(p) else [p]
    return m.VERSION + "-" + hashlib.sha256(b"".join(open(f, "rb").read() for f in L)).hexdigest()[:8]

# 1. L'Éclaireur : que cherchent les gens ? Trois sources ouvertes et officielles, plus nos propres visiteurs.
def eclaireur(faits):
    hier = datetime.date.today().replace(day=1) - datetime.timedelta(days=1); fin = hier.strftime("%Y%m%d"); debut = (hier.replace(day=1) - datetime.timedelta(days=150)).replace(day=1).strftime("%Y%m%d"); etudes, lus = [], 0
    for b in B["besoins"]:
        outils = {}
        for q in b["extensions"]:
            d = lire("https://api.wordpress.org/plugins/info/1.2/?" + urllib.parse.urlencode({"action": "query_plugins", "request[search]": q, "request[per_page]": 24, "request[fields][sections]": 0})); lus += bool(d)
            for p in (d or {}).get("plugins", []):
                vrai = html.unescape(p.get("name", "")); txt = vrai.lower() + " " + p["slug"]   # le nom même de l'outil doit parler de ce besoin
                if any(m in txt for m in b["mots"]): outils[p["slug"]] = dict(nom=vrai.replace(" – ", " - ").replace(": ", " - ").split(" - ")[0][:60], n=int(p.get("active_installs") or 0), lien="https://wordpress.org/plugins/" + p["slug"] + "/")
            time.sleep(.5)
        top = sorted(outils.values(), key=lambda x: -x["n"])[:5]; wiki, tend = {}, []
        for lg, art in b["wiki"].items():
            d = lire(f"https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/{lg}.wikipedia/all-access/user/{urllib.parse.quote(art, safe='')}/monthly/{debut}/{fin}"); lus += bool(d)
            v = [i["views"] for i in (d or {}).get("items", [])]
            if v: wiki[lg] = round(sum(v[-3:]) / len(v[-3:])); tend.append((sum(v[:3]), sum(v[-3:])))
            time.sleep(.2)
        a, z = sum(x for x, _ in tend), sum(y for _, y in tend); chez = sum(int((faits.get("idees") or {}).get(m, 0)) for m in b["metiers"]); clients = sum(int((faits.get("commerces") or {}).get(m, 0)) for m in b["metiers"])
        etudes.append(dict(cle=b["cle"], nom=b["nom"], client=b["client"], outils=top, installations=sum(x["n"] for x in top), wiki=wiki, lectures=sum(wiki.values()), tendance=round((z / a - 1) * 100) if a else None, chez_nous=chez, commerces=clients, gratuit=b.get("gratuit"), repere=b.get("repere"), recette=b.get("recette")))
    if lus < len(B["besoins"]) * 2: raise SystemExit("L’Éclaireur n’a presque rien pu lire : il préfère ne rien dire.")
    mission("marche", "Éclaireur de marché", "Stratège des produits", f"{len(etudes)} besoins étudiés", "Savoir ce que les gens cherchent avant de fabriquer.", "faite", f"{lus} lectures réussies : outils utilisés dans le monde, encyclopédie en 3 langues, nos visiteurs", [dict(nom="Outils WordPress", lien="https://wordpress.org/plugins/"), dict(nom="Lectures Wikipédia", lien="https://pageviews.wmcloud.org/")])
    return etudes

# 2. Le Stratège : une note expliquée, un seul produit à la fois, et le bon endroit pour le vendre.
def stratege(etudes, faits):
    for e in etudes:
        if e.get("repere") and not ("vu le" in e["repere"] and "(" in e["repere"]): print("repère sans source datée, ignoré :", e["cle"]); e["repere"] = None   # un prix sans source et sans date n'est jamais montré
        n = e["installations"]; e["points"] = dict(usage=round(min(35, 7 * max(0, math.log10(n + 1) - 1.5))), interet=round(min(15, 5 * max(0, math.log10(e["lectures"] + 1) - 1))), chez_nous=min(25, e["chez_nous"]), clients=min(25, round(e["commerces"] / 16))); e["note"] = sum(e["points"].values())
        e["decision"] = "Atelier" if e["recette"] in RECETTES else "À apprendre"
    etudes.sort(key=lambda e: -e["note"]); faisables = [e for e in etudes if e["recette"] in RECETTES]; faits_p = faits.get("produits") or {}
    attend = [e for e in faisables if (faits_p.get(e["recette"]) or {}).get("statut") == "prete" and faits_p[e["recette"]].get("empreinte") == version(e["recette"])]; neufs = [e for e in faisables if e["recette"] not in faits_p]; changes = [e for e in faisables if e["recette"] in faits_p and e not in attend and faits_p[e["recette"]].get("statut") in ("prete", "en_vente") and faits_p[e["recette"]].get("empreinte") != version(e["recette"])]
    # Un seul produit par passage : une version améliorée d'abord, puis le meilleur pas encore fabriqué. Un produit sans réponse ne bloque plus les autres, mais jamais plus de douze en attente
    choix = changes[0] if changes else neufs[0] if neufs and len(attend) < ATTENTE_MAX else attend[0] if attend else neufs[0] if neufs else faisables[0] if faisables else None
    if choix:
        b = next(x for x in B["besoins"] if x["cle"] == choix["cle"]); p = b["prix_conseille"]; choix["prix_conseille"] = p; choix["lieux"] = []
        for l in B["lieux_vente"]: net = round(p * (1 - l["pct"] / 100) - l["fixe"], 2); choix["lieux"].append(dict(cle=l["cle"], nom=l["nom"], reste=net if "fichier" in l["pour"] else None, regle=l["regle"], qui=l["qui"], source=l["source"], vu=l["vu"]))
        choix["quantite"] = "Un seul produit, en 3 langues. C’est un fichier : pas de stock, pas d’achat. Douze produits au plus attendent votre réponse en même temps."
        mission("marche", "Stratège des produits", "Atelier numérique", "Fabriquer : " + choix["nom"], f"Note {choix['note']} sur 100. " + ("Il attend votre décision." if choix in attend else "Meilleure note parmi ce que l’Atelier sait fabriquer et n’a pas encore fait." if choix in neufs else "Ce que l’Atelier sait faire est déjà fabriqué : il vérifie que tout est à jour.") + f" {choix['gratuit'] or ''}", "faite", "Prix conseillé : " + str(p) + " €. " + (choix["repere"] or ""))
    apprendre = next((e for e in etudes if not e["recette"]), None)
    if apprendre: mission("marche", "Stratège des produits", "École des agents", "Apprendre à fabriquer : " + apprendre["nom"], f"C’est le besoin le mieux noté parmi ceux qu’on ne sait pas faire ({apprendre['note']} sur 100) : l’Atelier ne sait pas encore le faire bien.", "a_faire", "Pas de fabrication tant que la méthode n’existe pas")
    return choix

# 3 et 4. L'Atelier fabrique, un autre programme contrôle. Une seule faute : rien ne part.
def atelier(choix, faits):
    cle = choix["recette"]; fabrique, controle = __import__(RECETTES[cle]["fabrique"]), __import__(RECETTES[cle]["controle"]); nom = "« " + fabrique.T["fr"]["nom"] + " »"
    empreinte = version(cle); ancien = (faits.get("produits") or {}).get(cle) or {}
    if ancien.get("empreinte") == empreinte: mission("atelier", "Atelier numérique", "Contrôleur de l’Atelier", nom + " est déjà à jour", "Le même fichier existe déjà : le refaire ne servirait à rien.", "faite", "Version " + empreinte); return None
    d = tempfile.mkdtemp(); fichiers = []
    if hasattr(fabrique, "produire"): fichiers = fabrique.produire(d)   # un produit qui n'est pas un classeur dit lui-même ses fichiers
    for lg in () if fichiers else fabrique.T:
        for rempli in (True, False):
            n = fabrique.nom_fichier(lg, rempli); f = os.path.join(d, n); fabrique.fabriquer(lg, rempli, f); fabrique.figer(f); fichiers.append(dict(nom=n, langue=lg, genre="exemple" if rempli else "vide", taille=os.path.getsize(f)))
    mission("atelier", "Atelier numérique", "Contrôleur de l’Atelier", nom + " fabriqué", "Demande du Stratège.", "faite", getattr(fabrique, "DIT", "6 fichiers : 3 langues, un exemple rempli et un classeur vide"))
    c = controle.controler(d)
    if not c["ok"]: mission("atelier", "Contrôleur de l’Atelier", "Atelier numérique", "Refusé : à refaire", "Le résultat ne correspond pas au calcul fait à part.", "a_faire", " · ".join(c["fautes"][:4])); return None
    mission("atelier", "Contrôleur de l’Atelier", "Fondateur", nom + " attend votre accord", "Un autre programme a tout refait à part, sans aucune différence.", "attend_fondateur", f"{c['controles']} contrôles, 0 faute")
    return dict(cle=cle, empreinte=empreinte, version=fabrique.VERSION, noms={lg: t["nom"] for lg, t in fabrique.T.items()}, prix_conseille=choix["prix_conseille"], controle=dict(controles=c["controles"], fautes=0), fichiers=fichiers, dossier=d, fiche=getattr(fabrique, "FICHE", None))

# 5. L'équipe Clients : d'où viennent les gens, et où parler de nous ?
def clients(faits):
    V, P = faits.get("visites") or {}, faits.get("publications") or {}; lieux = []
    for l in B["lieux_visibilite"]:
        v = V.get(l["canal"]) or {}; vis, pub = int(v.get("visite") or 0), int(P.get(l["canal"]) or 0)
        lieux.append(dict(canal=l["canal"], nom=l["nom"], visites=vis, interesses=int(v.get("idee") or 0), commandes=int(v.get("commande") or 0), publications=pub, etat="amene" if vis else "publie" if pub else "vide", par_publication=round(vis / pub, 1) if pub else None))
    total = sum(x["visites"] for x in lieux); lieux.sort(key=lambda x: (-x["visites"], -x["publications"])); jours = int(faits.get("jours") or 0)
    mission("clients", "Mesureur des visites", "Éclaireur de clients", f"{nb(total)} visite(s) dont l’origine est connue", "On ne cherche pas des clients au hasard : on regarde d’abord d’où viennent les vrais.", "faite", " · ".join(f"{x['nom']} {x['visites']}" for x in lieux if x["visites"]) or "Aucune origine connue pour l’instant")
    m = lieux[0]
    if total < 100: mission("clients", "Éclaireur de clients", "Planificateur de publicité", "Continuer à mesurer", f"{nb(total)} visites en {jours} jour(s) : c’est trop peu pour changer de route. Il en faut 100.", "a_faire", (f"Pour l’instant, {m['nom']} amène le plus de monde" if m["visites"] else "Aucun réseau n’amène encore de monde"))
    else: mission("clients", "Éclaireur de clients", "Planificateur de publicité", "Publier davantage sur " + m["nom"], f"{m['nom']} amène {round(100 * m['visites'] / total)} % des visites connues.", "a_faire", f"{m['interesses']} personne(s) ont ouvert une création")
    faibles = [x for x in lieux if x["publications"] >= 10 and x["visites"] * 10 < x["publications"]]
    if faibles: mission("clients", "Planificateur de publicité", "Agent Publicitaire", "Changer la façon de publier sur " + ", ".join(x["nom"] for x in faibles), "Beaucoup de publications, presque aucune visite.", "a_faire", " · ".join(f"{x['nom']} : {x['publications']} publications, {x['visites']} visite(s)" for x in faibles))
    # Rien à changer est aussi une réponse. Sans elle, le Planificateur ne laisse aucune trace et passe pour un agent en retard (vu le 2 janvier 2027)
    else: mission("clients", "Planificateur de publicité", "Éclaireur de clients", "Rien à changer aujourd’hui", "Aucun réseau n’a dix publications presque sans visite.", "faite", f"{len(lieux)} réseaux relus · {sum(x['publications'] for x in lieux)} publication(s), {total} visite(s)")
    return lieux

if __name__ == "__main__":
    faits = json.loads(os.environ.get("FAITS") or "{}") if ESSAI else base({"action": "faits"})
    if faits.get("arret"): print("Arrêt d’urgence : rien n’est fait."); sys.exit(0)
    etudes = eclaireur(faits); choix = stratege(etudes, faits); produit = atelier(choix, faits) if choix else None; lieux = clients(faits)
    print(json.dumps([dict(nom=e["nom"], note=e["note"], points=e["points"], outils=e["installations"], lectures=e["lectures"], tendance=e["tendance"], top=[x["nom"] for x in e["outils"][:3]]) for e in etudes], ensure_ascii=False, indent=1))
    if ESSAI: print("BILAN" + json.dumps(dict(missions=MISSIONS, etudes=etudes, produit={k: v for k, v in (produit or {}).items() if k != "dossier"}, lieux=lieux), ensure_ascii=False)); sys.exit(0)
    if produit:
        dossier = produit.pop("dossier"); depots = base({"action": "deposer", "cle": produit["cle"], "empreinte": produit["empreinte"], "noms": [f["nom"] for f in produit["fichiers"]]})["depots"]
        for f in produit["fichiers"]:
            r = urllib.request.Request(depots[f["nom"]], data=open(os.path.join(dossier, f["nom"]), "rb").read(), headers={"Content-Type": TYPES[f["nom"].rsplit(".", 1)[1]]}, method="PUT"); urllib.request.urlopen(r, timeout=90).read()
    print(base({"action": "rendre", "bilan": dict(missions=MISSIONS, etudes=etudes, produit=produit, lieux=lieux)}))
