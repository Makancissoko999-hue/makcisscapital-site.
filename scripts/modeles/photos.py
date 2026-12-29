"""Agent Photothèque. Pour chaque idée d'un métier, il cherche de vraies photos libres (CC0, domaine public), l'IA libre les regarde une par une et garde les meilleures.
Il refuse : marque ou texte visible, visage reconnaissable, dessin, montage. Usage : python photos.py METIER SORTIE"""
import base64, io, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps
sys.path.insert(0, str(Path(__file__).resolve().parent)); from lire_idees import metiers
IA = "http://127.0.0.1:8080/v1/chat/completions"; QUI = {"User-Agent": "MAKCISS-phototheque/1.0 (https://makcisscapital.com; contact@makcisscapital.com)"}
note = {"type": "integer", "minimum": 0, "maximum": 10}; oui = {"type": "boolean"}; pc = {"type": "integer", "minimum": 0, "maximum": 100}
P = dict(description={"type": "string", "minLength": 5, "maxLength": 110}, sujet=note, qualite=note, idee=note, marque_ou_texte=oui, visage_reconnaissable=oui, dessin=oui, sujet_x=pc, sujet_y=pc)
SCHEMA = {"type": "object", "properties": P, "required": list(P), "additionalProperties": False}


def lire(u, t=45):
    with urllib.request.urlopen(urllib.request.Request(u, headers=QUI), timeout=t) as r: return r.read(30_000_000)


def commons(q):
    """Wikimedia Commons garde des milliers de belles photos données en CC0 par leurs auteurs."""
    u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(dict(action="query", format="json", generator="search", gsrsearch=f'{q} "Unsplash" filetype:bitmap', gsrnamespace=6, gsrlimit=20, prop="imageinfo", iiprop="url|size|extmetadata", iiurlwidth=1920))
    for x in sorted((json.loads(lire(u)).get("query") or {}).get("pages", {}).values(), key=lambda x: x.get("index", 99)):
        i = x["imageinfo"][0]; e = i.get("extmetadata", {}); lic = e.get("LicenseShortName", {}).get("value", "")
        if re.search(r"CC0|public domain", lic, re.I): yield dict(id="c" + str(x["pageid"]), url=i.get("thumburl") or i["url"], l=i["width"], h=i["height"], page=i["descriptionurl"], licence=lic, auteur=re.sub(r"<[^>]+>", "", e.get("Artist", {}).get("value", ""))[:80].strip(), titre=x["title"][5:90])


def openverse(q, reste):
    u = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": q, "license": "cc0,pdm", "page_size": 20}) + reste
    for r in json.loads(lire(u))["results"]: yield dict(id=r["id"], url=r["url"], l=r.get("width") or 0, h=r.get("height") or 0, page=r.get("foreign_landing_url"), licence=(r.get("license") or "").upper(), auteur=(r.get("creator") or "")[:80], titre=(r.get("title") or "")[:90])


def regarder(im, metier, idee):
    p = im.copy(); p.thumbnail((640, 640)); b = io.BytesIO(); p.save(b, "JPEG", quality=85)
    q = (f"Publicité pour : {metier}. Service : {idee[1]}. Phrase : « {idee[0]} ». Cette photo cherchée peut-elle porter cette publicité ? "
         "sujet : la photo montre bien ce métier ou ce service (0 à 10). idee : elle va avec la phrase (0 à 10). qualite : photo moderne, nette, belle lumière, digne d'une vraie agence (0 à 10 ; une photo ancienne, terne, floue ou banale a moins de 6). "
         "marque_ou_texte : on lit une marque, un logo, un mot, un prix ou un filigrane. visage_reconnaissable : on peut reconnaître une personne à son visage. dessin : dessin, peinture, image de synthèse, montage, objet de musée. "
         "sujet_x et sujet_y : où est le sujet principal, en pour cent depuis la gauche et depuis le haut.")
    d = json.dumps({"messages": [{"role": "system", "content": "Tu es directeur artistique. Tu choisis les photos de publicités. Tu es très sévère."}, {"role": "user", "content": [{"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()}}, {"type": "text", "text": q}]}],
                    "max_tokens": 260, "temperature": .1, "response_format": {"type": "json_schema", "json_schema": {"name": "r", "schema": SCHEMA}}}).encode()
    with urllib.request.urlopen(urllib.request.Request(IA, d, {"Content-Type": "application/json"}), timeout=600) as r: t = json.loads(r.read())["choices"][0]["message"]["content"]
    return json.loads(t[t.index("{"):t.rindex("}") + 1])


def chercher(m, idee, deja, fin):
    mots = idee["photo"].split(); bonnes, vues = [], 0; essais = [idee["photo"]] + ([" ".join(mots[:2])] if len(mots) > 2 else []) + ([mots[0]] if len(mots) > 1 else []) + ([mots[1]] if len(mots) > 1 and len(mots[1]) > 3 else [])
    for q in essais:
        for f, nom in ((lambda: commons(q), "commons"), (lambda: openverse(q, "&source=stocksnap"), "stocksnap"), (lambda: openverse(q, "&source=rawpixel&category=photograph"), "rawpixel"), (lambda: openverse(q, "&category=photograph&size=large"), "tout")):
            if len(bonnes) >= 3 or vues >= 16 or time.time() > fin: break
            try: L = list(f())
            except Exception as x: print("   muet :", nom, q, type(x).__name__, getattr(x, "code", "")); time.sleep(3); continue
            time.sleep(1.2)
            for r in L:
                if len(bonnes) >= 3 or vues >= 16 or time.time() > fin: break
                if r["id"] in deja or (r["l"] and r["h"] and (min(r["l"], r["h"]) < 900 or max(r["l"], r["h"]) / min(r["l"], r["h"]) > 1.9)): continue
                deja.add(r["id"])
                try: im = ImageOps.exif_transpose(Image.open(io.BytesIO(lire(r["url"])))).convert("RGB")
                except Exception as x: print("   illisible", nom, type(x).__name__, getattr(x, "code", "")); continue
                if min(im.size) < 850 or max(im.size) / min(im.size) > 1.9: continue
                vues += 1
                try: a = regarder(im, m["noms"]["fr"], idee["t"]["fr"])
                except Exception as x: print("   avis impossible", type(x).__name__); continue
                ok = a["sujet"] >= 7 and a["qualite"] >= 7 and a["idee"] >= 6 and not (a["marque_ou_texte"] or a["visage_reconnaissable"] or a["dessin"])
                print("  ", "OUI" if ok else "non", nom, im.size, a["sujet"], a["qualite"], a["idee"], "texte" if a["marque_ou_texte"] else "", "visage" if a["visage_reconnaissable"] else "", a["description"][:60])
                if ok: bonnes.append((a["sujet"] + a["qualite"] + a["idee"] + (.5 if im.height > im.width else 0), im, r, a))
    return sorted(bonnes, key=lambda x: -x[0])


if __name__ == "__main__":
    m = next(x for x in metiers() if x["cle"] == sys.argv[1]); so = Path(sys.argv[2]); so.mkdir(parents=True, exist_ok=True); deja, I, t0 = set(), [], time.time()
    for n, idee in enumerate(m["idees"]):
        print(idee["cle"], "|", idee["photo"]); fin = min(time.time() + 900, t0 + 80 * 60)
        for k, (nt, im, r, a) in enumerate(chercher(m, idee, deja, fin)):
            if min(im.size) > 1350: im = im.resize([round(c * 1350 / min(im.size)) for c in im.size], Image.LANCZOS)
            f = f"{idee['cle']}-{'abc'[k]}.jpg"; im.save(so / f, quality=86, optimize=True, progressive=True)
            I.append(dict(fichier=f, idee=idee["cle"], note=nt, taille=im.size, x=a["sujet_x"], y=a["sujet_y"], voit=a["description"], auteur=r["auteur"], licence=r["licence"], source=r["page"], titre=r["titre"], id=r["id"]))
        (so / f"{m['cle']}.json").write_text(json.dumps(I, ensure_ascii=False, indent=1), "utf8")
    print("FIN", m["cle"], len(I), "photos pour", len({i["idee"] for i in I}), "idées sur 10")
