"""Images de publicité, dans le même style que les vidéos validées. Une langue par image."""
import pathlib, sys
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; import tempfile; S = pathlib.Path(tempfile.mkdtemp())
P = [("Bientôt ouvert à 100 %","Les inscriptions sont ouvertes. Venez tester.","Muy pronto, abierto al 100 %","Las inscripciones están abiertas. Ven a probar."),
("Des produits sans clients ?","Nous construisons le marché qui réunit vendeurs et acheteurs.","¿Productos sin clientes?","Creamos el mercado que une a vendedores y compradores."),
("Notre vision","Un marché ouvert, de l’Afrique à l’Europe, de l’Asie aux Amériques.","Nuestra visión","Un mercado abierto, de África a Europa, de Asia a América."),
("Vous vendez ?","Créez votre boutique gratuitement. Commission seulement sur vos ventes.","¿Vendes?","Crea tu tienda gratis. Comisión solo cuando vendes."),
("Vous cherchez ?","Créez votre compte et publiez votre demande.","¿Buscas algo?","Crea tu cuenta y publica tu solicitud."),
("Vous livrez ?","Inscrivez-vous comme livreur avant l’ouverture.","¿Eres repartidor?","Inscríbete antes de la apertura."),
("Testez avec nous","Essayez le site et dites-nous ce qui ne va pas.","Prueba con nosotros","Prueba la web y dinos qué falla.")]
F = R / "assets/polices"; logo = (R / "assets/logo.svg").read_text()
css = f"""@font-face{{font-family:B;src:url(file://{F}/bricolage-grotesque-latin-wght-normal.woff2);font-weight:200 800}}@font-face{{font-family:A;src:url(file://{F}/atkinson-hyperlegible-latin-700-normal.woff2);font-weight:700}}
body{{margin:0;width:1080px;height:1080px;overflow:hidden;position:relative;background:#0E1638;color:#fff;font-family:A;font-weight:700}}
i{{position:absolute;width:900px;height:900px;border-radius:50%;background:#E0A100;left:640px;top:720px}}
header{{position:absolute;left:80px;top:76px;display:flex;align-items:center;gap:20px;font:800 36px B}}header img{{width:66px;height:66px;border-radius:16px}}
main{{position:absolute;left:80px;right:80px;top:230px}}h1{{font:800 100px/1.02 B;letter-spacing:-.035em;margin:0;text-wrap:balance}}p{{font-size:42px;line-height:1.3;margin:36px 0 0;color:#C9CFEA;max-width:800px;text-wrap:balance}}
.b{{display:inline-block;margin-top:54px;background:#fff;color:#0E1638;font:800 40px B;padding:24px 46px;border-radius:999px}}
footer{{position:absolute;left:80px;bottom:70px;font:800 44px B;color:#E0A100}}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); g = b.new_page(viewport={"width":1080,"height":1080})
    EN=[("Fully open soon","Sign-up is open. Come and test it."),("Products but no customers?","We are building the market that brings sellers and buyers together."),("Our vision","An open market, from Africa to Europe, from Asia to the Americas."),("Do you sell?","Open your shop for free. Commission only on your sales."),("Looking for something?","Create your account and post your request."),("Do you deliver?","Sign up as a driver before the opening."),("Test with us","Try the site and tell us what does not work.")]
    PIED={"fr":"Inscription gratuite","es":"Registro gratis","en":"Free sign-up"}
    for i,lg,a,c in [(i,lg,*t) for i,(x,y) in enumerate(zip(P,EN),1) for lg,t in (("fr",x[:2]),("es",x[2:]),("en",y))]:
        h = S / f"j{i}{lg}.html"; h.write_text(f"<meta charset=utf-8><style>{css}</style><i></i><header><img src='file://{R}/assets/icone-512.png'>MAKCISS CAPITAL</header><main><h1>{a}</h1><p>{c}</p><span class=b>{PIED[lg]}</span></main><footer>makcisscapital.com</footer>", encoding="utf-8")
        g.goto(h.as_uri()); g.evaluate("document.fonts.ready"); g.screenshot(path=str(R / f"assets/campagne/jour{i}{'' if lg=='fr' else '-'+lg}.jpg"), type="jpeg", quality=90)
    b.close()
