"""Range la publicité des services parmi nos vidéos : MAKCISS TV la montre, et les agents la diffusent comme les autres (Facebook, Instagram, TikTok, Telegram)."""
import datetime, json, subprocess, sys
from pathlib import Path
credit = sys.argv[1]; I = Path("data/videos-ia.json"); L = json.loads(I.read_text("utf8"))
M = {"fr": ("Vidéo, affiche, site : nous créons pour vous", "Voir les prix", "Votre commerce mérite de belles images. Vidéo 29 €, affiche 15 €, site complet sur devis. makcisscapital.com/services.html", "#MAKCISSTV #MAKCISS #commerce #siteweb"),
     "es": ("Vídeo, cartel, web: lo creamos para ti", "Ver los precios", "Tu negocio merece buenas imágenes. Vídeo 29 €, cartel 15 €, web completa a medida. makcisscapital.com/services.html", "#MAKCISSTV #MAKCISS #negocios #paginaweb"),
     "en": ("Video, poster, website: made for you", "See the prices", "Your business deserves great visuals. Video €29, poster €15, full website on quote. makcisscapital.com/services.html", "#MAKCISSTV #MAKCISS #smallbusiness #website")}
for g, (titre, appel, legende, mots) in M.items():
    n = f"tv/ia/maison-services-v1-{g}-m11"; duree = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", n + ".mp4"], capture_output=True, text=True, check=True).stdout)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", n + ".mp4", "-vn", "-c:a", "copy", n + ".m4a"], check=True); L = [x for x in L if x["id"] != f"maison-services-v1-{g}"]
    L.insert(0, {"id": f"maison-services-v1-{g}", "type": "maison", "langue": g, "titre": titre, "lien": "services.html", "appel": appel, "legende": legende, "hashtags": mots, "produit_id": None, "modele": 11, "video": n + ".mp4", "voix": n + ".m4a", "image": n + ".jpg", "musique": credit, "duree": round(duree, 1), "cree": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")})
I.write_text(json.dumps(L, ensure_ascii=False, indent=1), "utf8")
