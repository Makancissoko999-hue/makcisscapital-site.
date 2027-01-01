"""Atelier numérique : fabrique « Stock clair », un classeur pour épiceries et boutiques, en français, espagnol et anglais.
Chaque langue donne deux fichiers : un exemple rempli et un classeur vide. controle_stock.py recalcule tout à part et refuse la moindre erreur."""
import sys, os, datetime as D, random
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.drawing.line import LineProperties
from classeur import Classeur, figer, VERT, JAUNE, ROUGE, BLEU, NEUTRE, GRIS

VERSION = "1.0"
NP, NM, NL, P0 = 300, 3000, 60, 6      # produits, mouvements, lignes des listes ; première ligne de données
FP, FM = P0 + NP - 1, P0 + NM - 1

T = {
 "fr": dict(nom="Stock clair", fichier="Stock-clair", vide="vide", ex="exemple", tva=.055,
  feuilles=["Départ", "Tableau de bord", "Produits", "Mouvements", "À commander", "Inventaire", "Produits qui dorment", "Mois", "Aide"],
  sous="Savoir ce qu’il reste, quoi racheter, et où votre argent dort.",
  etapes=["1. Réglages : remplissez les cases jaunes ci-dessous.", "2. Produits : un produit par ligne, avec son prix d’achat, son prix de vente et le stock compté le premier jour.", "3. Mouvements : notez chaque vente, achat reçu ou perte. Une ligne par produit et par jour suffit.", "4. À commander : la liste est prête, classée par urgence, fournisseur par fournisseur.", "5. Inventaire : comptez vos rayons une fois par mois et corrigez les écarts."],
  regle="Vous écrivez seulement dans les cases jaunes. Le reste se calcule tout seul.",
  reg=["Nom de la boutique", "Taxe sur les ventes (TVA)", "Premier jour du suivi", "Date du jour (vide : aujourd’hui)", "Jours de vente regardés", "Jours de réserve, par sécurité", "Jours de vente à couvrir par commande", "Un produit dort après (jours sans vente)"],
  exemple="EXEMPLE : boutique, produits et prix inventés pour montrer le fonctionnement.",
  limites="Le gain calculé est le prix de vente sans taxe moins le prix d’achat. Il ne compte ni les salaires, ni le loyer, ni l’énergie. Ce classeur ne remplace pas votre comptable.",
  pro=["Produit", "Rayon", "Fournisseur", "Prix d’achat, sans taxe", "Prix de vente, taxe comprise", "Taxe, si différente", "Stock le premier jour", "Livraison, en jours", "Acheté par lot de", "Stock actuel", "Vendus sur la période", "Jours restants", "État", "À commander", "Valeur du stock", "Gagné par unité", "Marge", "Gagné sur la période"],
  pro_aide="Un nom par produit, toujours écrit pareil. Le prix d’achat est celui d’une unité, sur votre dernière facture, sans taxe.",
  etats=["À compléter", "À vérifier", "Rupture", "À racheter", "Dort", "Bien"],
  mou=["Date", "Produit", "Type", "Quantité", "Prix, si différent", "Contrôle", "Montant, sans taxe"], mou_aide="Vente, achat reçu, perte : quantité toujours positive. Correction : plus ou moins. Prix d’une unité : taxe comprise pour une vente, sans taxe pour un achat.",
  types=["Vente", "Achat reçu", "Perte", "Correction"], ctl=["OK", "Date ?", "Produit ?", "Type ?", "Quantité ?"],
  com=["Rang", "Produit", "Fournisseur", "État", "Stock actuel", "Jours restants", "À commander", "Prix d’achat", "Total, sans taxe"], com_aide="Choisissez un fournisseur dans la case jaune pour ne voir que sa commande. Vide : tous.", four="Fournisseur", tot="Total de la commande, sans taxe",
  inv=["Produit", "Rayon", "Stock calculé", "Stock compté", "Écart", "Valeur de l’écart"], inv_aide="Comptez, écrivez le nombre en jaune. Pour corriger : notez l’écart dans Mouvements, type Correction, puis effacez cette colonne.", inv_t=["Produits comptés", "Produits avec un écart", "Valeur des écarts"],
  dor=["Rang", "Produit", "Stock actuel", "Argent bloqué", "Prix actuel", "Prix avec remise", "Gagné par unité", "Avis"], dor_aide="Ces produits ont du stock mais aucune vente. Essayez une remise : la feuille dit si vous gagnez encore.", rem="Remise essayée", dor_a=["Vous gagnez encore", "Vous vendez à perte"],
  moi=["Mois", "Ventes, sans taxe", "Coût des produits vendus", "Gagné", "Marge", "Achats reçus", "Pertes"], moi_aide="Coût et pertes : au prix d’achat actuel. Gagné : avant salaires, loyer et énergie.",
  tab=["Produits suivis", "À racheter", "Valeur du stock", "Argent qui dort", "Gagné sur la période", "Lignes à corriger"], tab_aide="Ouvrez cette feuille chaque matin. Tout se met à jour avec vos mouvements.", t_rup="À racheter d’abord", t_best="Ce qui vous rapporte le plus", g_mois="Gagné par mois", col_r=["Produit", "État", "Jours restants", "À commander"], col_b=["Produit", "Vendus", "Gagné"],
  aide=[("Par où commencer ?", "Par vos 20 produits les plus vendus. Ajoutez les autres peu à peu : le classeur marche dès le premier."), ("Je vends beaucoup d’articles par jour. Dois-je tout noter ?", "Non. Écrivez une ligne par produit et par jour, ou par semaine, avec le total de votre caisse."), ("Comment la quantité à commander est-elle calculée ?", "Ventes moyennes par jour × (jours de livraison + jours de réserve + jours à couvrir) − stock actuel, arrondi au lot du dessus."), ("Un produit est « À vérifier » ?", "Son stock est passé sous zéro, ou son nom est écrit deux fois. Il manque souvent un achat reçu."), ("Une ligne de Mouvements est en rouge ?", "Le contrôle dit quelle case corriger. Tant qu’elle est rouge, la ligne ne compte pas."), ("Combien de place ai-je ?", "300 produits et 3 000 mouvements. Ensuite : enregistrez une copie, mettez le stock actuel comme stock du premier jour, changez la date de départ et videz les mouvements."), ("Le classeur marche-t-il sans internet ?", "Oui. Il n’a ni macro ni connexion. Excel 2013 ou plus récent, ou LibreOffice.")],
  rayons=["Épicerie", "Boissons", "Frais", "Hygiène", "Maison"], boutique="Épicerie Exemple", fours=["Grossiste A", "Grossiste B", "Producteur C"]),
 "es": dict(nom="Stock claro", fichier="Stock-claro", vide="vacio", ex="ejemplo", tva=.10,
  feuilles=["Inicio", "Panel", "Productos", "Movimientos", "Para pedir", "Inventario", "Productos parados", "Meses", "Ayuda"],
  sous="Saber qué te queda, qué volver a comprar y dónde tienes el dinero parado.",
  etapes=["1. Ajustes: rellena las casillas amarillas de abajo.", "2. Productos: un producto por línea, con su precio de compra, su precio de venta y las existencias contadas el primer día.", "3. Movimientos: anota cada venta, compra recibida o pérdida. Basta una línea por producto y día.", "4. Para pedir: la lista está hecha, ordenada por urgencia, proveedor por proveedor.", "5. Inventario: cuenta tus estantes una vez al mes y corrige las diferencias."],
  regle="Escribe solo en las casillas amarillas. Lo demás se calcula solo.",
  reg=["Nombre de la tienda", "Impuesto sobre las ventas (IVA)", "Primer día del control", "Fecha de hoy (vacío: hoy)", "Días de venta observados", "Días de reserva, por seguridad", "Días de venta que cubre cada pedido", "Un producto está parado tras (días sin venta)"],
  exemple="EJEMPLO: tienda, productos y precios inventados para mostrar cómo funciona.",
  limites="La ganancia es el precio de venta sin IVA menos el precio de compra. No cuenta salarios, alquiler ni energía. Este libro no sustituye a tu gestor.",
  pro=["Producto", "Sección", "Proveedor", "Precio de compra, sin IVA", "Precio de venta, con IVA", "IVA, si es distinto", "Existencias el primer día", "Entrega, en días", "Se compra en lotes de", "Existencias actuales", "Vendidos en el periodo", "Días restantes", "Estado", "Para pedir", "Valor de las existencias", "Ganado por unidad", "Margen", "Ganado en el periodo"],
  pro_aide="Un nombre por producto, escrito siempre igual. El precio de compra es el de una unidad, según tu última factura, sin IVA.",
  etats=["Por completar", "A revisar", "Agotado", "Volver a comprar", "Parado", "Bien"],
  mou=["Fecha", "Producto", "Tipo", "Cantidad", "Precio, si es distinto", "Control", "Importe, sin IVA"], mou_aide="Venta, compra recibida, pérdida: cantidad siempre positiva. Corrección: más o menos. Precio de una unidad: con IVA en una venta, sin IVA en una compra.",
  types=["Venta", "Compra recibida", "Pérdida", "Corrección"], ctl=["OK", "¿Fecha?", "¿Producto?", "¿Tipo?", "¿Cantidad?"],
  com=["Puesto", "Producto", "Proveedor", "Estado", "Existencias actuales", "Días restantes", "Para pedir", "Precio de compra", "Total, sin IVA"], com_aide="Elige un proveedor en la casilla amarilla para ver solo su pedido. Vacío: todos.", four="Proveedor", tot="Total del pedido, sin IVA",
  inv=["Producto", "Sección", "Existencias calculadas", "Existencias contadas", "Diferencia", "Valor de la diferencia"], inv_aide="Cuenta y escribe el número en amarillo. Para corregir: anota la diferencia en Movimientos, tipo Corrección, y borra esta columna.", inv_t=["Productos contados", "Productos con diferencia", "Valor de las diferencias"],
  dor=["Puesto", "Producto", "Existencias actuales", "Dinero parado", "Precio actual", "Precio con descuento", "Ganado por unidad", "Opinión"], dor_aide="Estos productos tienen existencias pero ninguna venta. Prueba un descuento: la hoja dice si sigues ganando.", rem="Descuento que pruebas", dor_a=["Sigues ganando", "Vendes con pérdida"],
  moi=["Mes", "Ventas, sin IVA", "Coste de lo vendido", "Ganado", "Margen", "Compras recibidas", "Pérdidas"], moi_aide="Coste y pérdidas: al precio de compra actual. Ganado: antes de salarios, alquiler y energía.",
  tab=["Productos controlados", "Volver a comprar", "Valor de las existencias", "Dinero parado", "Ganado en el periodo", "Líneas por corregir"], tab_aide="Abre esta hoja cada mañana. Todo se actualiza con tus movimientos.", t_rup="Compra esto primero", t_best="Lo que más dinero te deja", g_mois="Ganado por mes", col_r=["Producto", "Estado", "Días restantes", "Para pedir"], col_b=["Producto", "Vendidos", "Ganado"],
  aide=[("¿Por dónde empiezo?", "Por tus 20 productos más vendidos. Añade los demás poco a poco: el libro funciona desde el primero."), ("Vendo muchos artículos al día. ¿Lo anoto todo?", "No. Escribe una línea por producto y día, o por semana, con el total de tu caja."), ("¿Cómo se calcula la cantidad para pedir?", "Ventas medias por día × (días de entrega + días de reserva + días que cubrir) − existencias actuales, redondeado al lote superior."), ("¿Un producto sale « A revisar »?", "Sus existencias han bajado de cero o su nombre está escrito dos veces. Suele faltar una compra recibida."), ("¿Una línea de Movimientos está en rojo?", "El control dice qué casilla corregir. Mientras esté en rojo, la línea no cuenta."), ("¿Cuánto espacio tengo?", "300 productos y 3.000 movimientos. Después: guarda una copia, pon las existencias actuales como existencias del primer día, cambia la fecha de inicio y vacía los movimientos."), ("¿Funciona sin internet?", "Sí. No tiene macros ni conexión. Excel 2013 o más reciente, o LibreOffice.")],
  rayons=["Alimentación", "Bebidas", "Frescos", "Higiene", "Hogar"], boutique="Tienda Ejemplo", fours=["Mayorista A", "Mayorista B", "Productor C"]),
 "en": dict(nom="Clear Stock", fichier="Clear-Stock", vide="blank", ex="example", tva=.20,
  feuilles=["Start", "Dashboard", "Products", "Movements", "To order", "Stock count", "Slow stock", "Months", "Help"],
  sous="Know what is left, what to reorder, and where your money is sleeping.",
  etapes=["1. Settings: fill in the yellow cells below.", "2. Products: one product per line, with its cost, its selling price and the stock you counted on day one.", "3. Movements: note each sale, delivery or loss. One line per product per day is enough.", "4. To order: the list is ready, most urgent first, supplier by supplier.", "5. Stock count: count your shelves once a month and correct the gaps."],
  regle="Type only in the yellow cells. Everything else is calculated for you.",
  reg=["Shop name", "Sales tax (VAT)", "First day of tracking", "Today’s date (blank: today)", "Days of sales to look at", "Safety days in reserve", "Days of sales each order should cover", "A product is slow after (days without a sale)"],
  exemple="EXAMPLE: invented shop, products and prices, to show how it works.",
  limites="Earnings are the selling price before tax minus the cost. They do not count wages, rent or energy. This workbook does not replace your accountant.",
  pro=["Product", "Section", "Supplier", "Cost, before tax", "Selling price, tax included", "Tax, if different", "Stock on day one", "Delivery, in days", "Bought in packs of", "Current stock", "Sold in the period", "Days left", "Status", "To order", "Stock value", "Earned per unit", "Margin", "Earned in the period"],
  pro_aide="One name per product, always spelled the same way. The cost is for one unit, from your last invoice, before tax.",
  etats=["Incomplete", "Check", "Out of stock", "Reorder", "Slow", "Good"],
  mou=["Date", "Product", "Type", "Quantity", "Price, if different", "Check", "Amount, before tax"], mou_aide="Sale, delivery, loss: quantity always positive. Correction: plus or minus. Price of one unit: tax included for a sale, before tax for a delivery.",
  types=["Sale", "Delivery", "Loss", "Correction"], ctl=["OK", "Date?", "Product?", "Type?", "Quantity?"],
  com=["Rank", "Product", "Supplier", "Status", "Current stock", "Days left", "To order", "Cost", "Total, before tax"], com_aide="Choose a supplier in the yellow cell to see only that order. Blank: all.", four="Supplier", tot="Order total, before tax",
  inv=["Product", "Section", "Calculated stock", "Counted stock", "Gap", "Value of the gap"], inv_aide="Count, then type the number in yellow. To correct: note the gap in Movements, type Correction, then clear this column.", inv_t=["Products counted", "Products with a gap", "Value of the gaps"],
  dor=["Rank", "Product", "Current stock", "Money tied up", "Current price", "Discounted price", "Earned per unit", "Verdict"], dor_aide="These products have stock but no sales. Try a discount: the sheet tells you if you still earn.", rem="Discount to try", dor_a=["You still earn", "You sell at a loss"],
  moi=["Month", "Sales, before tax", "Cost of goods sold", "Earned", "Margin", "Deliveries", "Losses"], moi_aide="Cost and losses: at today’s cost. Earned: before wages, rent and energy.",
  tab=["Products tracked", "To reorder", "Stock value", "Money sleeping", "Earned in the period", "Lines to fix"], tab_aide="Open this sheet every morning. Everything updates with your movements.", t_rup="Reorder these first", t_best="What earns you the most", g_mois="Earned per month", col_r=["Product", "Status", "Days left", "To order"], col_b=["Product", "Sold", "Earned"],
  aide=[("Where do I start?", "With your 20 best sellers. Add the others little by little: the workbook works from the first one."), ("I sell many items a day. Do I note everything?", "No. Write one line per product per day, or per week, with the total from your till."), ("How is the quantity to order calculated?", "Average sales per day × (delivery days + safety days + days to cover) − current stock, rounded up to the next pack."), ("A product says “Check”?", "Its stock has gone below zero, or its name appears twice. A delivery is often missing."), ("A line in Movements is red?", "The check tells you which cell to fix. While it is red, the line does not count."), ("How much room do I have?", "300 products and 3,000 movements. After that: save a copy, use the current stock as the day-one stock, change the start date and clear the movements."), ("Does it work offline?", "Yes. It has no macros and no connection. Excel 2013 or later, or LibreOffice.")],
  rayons=["Groceries", "Drinks", "Fresh", "Toiletries", "Household"], boutique="Example Shop", fours=["Wholesaler A", "Wholesaler B", "Producer C"]),
}
# Exemple inventé et signalé comme tel : noms, rayon, fournisseur, achat, vente TTC, stock de départ, délai, lot, ventes par semaine, dernière semaine vendue
DEBUT, JOUR = D.date(2026, 9, 15), D.date(2026, 12, 15)
REG = dict(periode=30, reserve=3, couvrir=14, dort=45, remise=.30)
PRO = [
 (("Riz long 1 kg", "Arroz largo 1 kg", "Long rice 1 kg"), 0, 0, 1.15, 1.95, 60, 3, 12, 22, 99), (("Pâtes 500 g", "Pasta 500 g", "Pasta 500 g"), 0, 0, .62, 1.20, 80, 3, 24, 34, 99), (("Huile de tournesol 1 L", "Aceite de girasol 1 L", "Sunflower oil 1 L"), 0, 0, 1.70, 2.75, 40, 3, 12, 14, 99),
 (("Huile d’olive 1 L", "Aceite de oliva 1 L", "Olive oil 1 L"), 0, 2, 6.40, 9.50, 24, 5, 6, 6, 99), (("Farine 1 kg", "Harina 1 kg", "Flour 1 kg"), 0, 0, .58, 1.10, 40, 3, 10, 12, 99), (("Sucre 1 kg", "Azúcar 1 kg", "Sugar 1 kg"), 0, 0, .95, 1.60, 40, 3, 10, 11, 99),
 (("Lentilles 500 g", "Lentejas 500 g", "Lentils 500 g"), 0, 0, 1.05, 1.95, 30, 3, 12, 7, 99), (("Thon en boîte", "Atún en lata", "Tinned tuna"), 0, 1, .92, 1.75, 72, 4, 24, 26, 99), (("Tomates pelées", "Tomate pelado", "Peeled tomatoes"), 0, 1, .55, 1.10, 48, 4, 24, 18, 99),
 (("Café moulu 250 g", "Café molido 250 g", "Ground coffee 250 g"), 0, 1, 2.60, 4.20, 30, 4, 12, 9, 99), (("Miel 500 g", "Miel 500 g", "Honey 500 g"), 0, 2, 4.10, 6.90, 18, 7, 6, 3, 99), (("Confiture de figues", "Mermelada de higos", "Fig jam"), 0, 2, 2.30, 3.95, 24, 7, 12, 2, 5),
 (("Eau 1,5 L", "Agua 1,5 L", "Water 1.5 L"), 1, 1, .28, .65, 150, 2, 6, 75, 99), (("Jus d’orange 1 L", "Zumo de naranja 1 L", "Orange juice 1 L"), 1, 1, 1.20, 2.20, 36, 2, 12, 16, 99), (("Cola 33 cl", "Cola 33 cl", "Cola 33 cl"), 1, 1, .42, 1.00, 120, 2, 24, 58, 99),
 (("Thé vert 20 sachets", "Té verde 20 bolsitas", "Green tea 20 bags"), 1, 0, 1.10, 2.30, 24, 3, 12, 4, 99), (("Sirop de grenadine", "Sirope de granadina", "Grenadine syrup"), 1, 1, 2.05, 3.40, 18, 4, 6, 1, 4), (("Lait 1 L", "Leche 1 L", "Milk 1 L"), 2, 1, .78, 1.25, 60, 1, 6, 48, 99),
 (("Œufs, boîte de 12", "Huevos, docena", "Eggs, box of 12"), 2, 2, 2.10, 3.30, 20, 2, 10, 19, 99), (("Beurre 250 g", "Mantequilla 250 g", "Butter 250 g"), 2, 1, 1.95, 2.95, 24, 2, 10, 12, 99), (("Savon de Marseille", "Jabón de Marsella", "Marseille soap"), 3, 2, 1.40, 2.90, 30, 7, 12, 4, 99),
 (("Dentifrice", "Pasta de dientes", "Toothpaste"), 3, 0, 1.25, 2.50, 24, 3, 12, 6, 99), (("Lessive 2 L", "Detergente 2 L", "Laundry liquid 2 L"), 4, 0, 4.30, 7.50, 15, 3, 6, 5, 99), (("Bougies parfumées", "Velas perfumadas", "Scented candles"), 4, 2, 3.20, 6.50, 30, 10, 6, 2, 3)]

def mouvements():
    """Treize semaines de vie d'une boutique inventée, toujours les mêmes : (jour, produit, type, quantité, prix)."""
    h = random.Random(20261215); M = []; S = [p[5] for p in PRO]
    for sem in range(13):
        for i, p in enumerate(PRO):
            j = DEBUT + D.timedelta(days=7 * sem + h.randint(0, 5)); v = 0 if sem > p[9] else max(0, round(p[8] * h.uniform(.75, 1.25)))
            if S[i] - v < p[8] * 1.2 and sem <= p[9] and not (sem > 9 and i in (3, 7, 9, 13, 17, 18, 22)):
                n = -(-p[8] * 3 // p[7]) * p[7]; M.append((DEBUT + D.timedelta(days=7 * sem), i, 1, n, None)); S[i] += n
            v = min(v, S[i])
            if v: M.append((j, i, 0, v, None)); S[i] -= v
            if sem in (4, 9) and i in (17, 18): n = min(2, S[i]); S[i] -= n; n and M.append((j, i, 2, n, None))
    M += [(JOUR - D.timedelta(days=4), 9, 0, 1, 3.50), (JOUR - D.timedelta(days=2), 0, 3, -1, None)]
    return sorted(M, key=lambda m: m[0])
INV = {0: 0, 1: -2, 4: 0, 9: 1, 12: -6, 14: 0}      # produit : écart trouvé en comptant (exemple)

def taxe(lg, rayon):
    """Taxe différente de celle des réglages : produits non alimentaires en France et en Espagne, alimentation de base au Royaume-Uni."""
    return {"fr": .20, "es": .21}.get(lg) if rayon > 2 else 0 if lg == "en" and rayon in (0, 2) else None

def nom_fichier(lg, rempli): t = T[lg]; return f"{t['fichier']}-{t['ex'] if rempli else t['vide']}.xlsx"

def fabriquer(lg, rempli, chemin):
    t = T[lg]; k = Classeur(lg, t["nom"], t["feuilles"], VERSION); De, Ta, Pr, Mo, Co, In, Do, Mi, Ai = k.S; eur, ent = k.eur, k.ent
    R = lambda i: f"{k.q(0)}$B${12 + i}"                         # réglages, un par ligne
    TVA, DEB, PER, RES, COU, DOR = R(1), R(2), R(4), R(5), R(6), R(7); AUJ = f"{k.q(0)}$D$15"
    pl = lambda c: k.plage(2, c, P0, FP); ml = lambda c: k.plage(3, c, P0, FM); E, Y = t["etats"], t["types"]
    # Départ
    k.tete(De, t["nom"], t["sous"], 4); k.largeurs(De, [52, 26, 4, 26])
    for i, x in enumerate(t["etapes"]): k.texte(De, 5 + i, 1, x, haut=36 if len(x) > 88 else 21, jusqua=4)
    k.texte(De, 10, 1, t["regle"], gras=True, encre="15204B", jusqua=4)
    vals = [t["boutique"] if rempli else None, t["tva"], DEBUT if rempli else None, JOUR if rempli else None, REG["periode"], REG["reserve"], REG["couvrir"], REG["dort"]]
    for i, (n, v) in enumerate(zip(t["reg"], vals)):
        k.case(De, 12 + i, 1, n); k.case(De, 12 + i, 2, v, {1: "0.0%", 2: k.jour, 3: k.jour}.get(i, "0" if i else None), saisie=True); De.row_dimensions[12 + i].height = 24
    k.case(De, 15, 4, '=IF(B15="",TODAY(),B15)', k.jour)
    k.nombre(De, "B13", 0, 1); k.nombre(De, "B16:B19", 1, 365, "whole")
    if rempli: k.texte(De, 21, 1, t["exemple"], gras=True, encre="8A1C10", haut=22, jusqua=4)
    k.texte(De, 22, 1, t["limites"], 12, encre=GRIS, haut=52, jusqua=4)
    # Produits. Colonnes S à W : calculs d'aide, cachés
    k.tete(Pr, t["feuilles"][2], t["pro_aide"], 18); k.entetes(Pr, 5, t["pro"], droite=set(range(4, 13)) | {14, 15, 16, 17, 18}); k.largeurs(Pr, [32, 15, 17, 12, 14, 11, 12, 11, 11, 11, 11, 11, 20, 12, 13, 12, 10, 13]); Pr.freeze_panes = "B6"; Pr.row_dimensions[5].height = 62
    for n in range(NP):
        r = P0 + n; p = PRO[n] if rempli and n < len(PRO) else None; i = ("fr", "es", "en").index(lg)
        for c, v, f in ((1, p and p[0][i], None), (2, p and t["rayons"][p[1]], None), (3, p and t["fours"][p[2]], None), (4, p and p[3], eur), (5, p and p[4], eur), (6, taxe(lg, p[1]) if p else None, "0.0%"), (7, p and p[5], "General"), (8, p and p[6], "0"), (9, p and p[7], "General")): k.case(Pr, r, c, v, f, saisie=True)
        v = f'A{r}=""'; tx = f'(1+IF(F{r}="",{TVA},F{r}))'; jours = f'MAX(1,MIN({PER},{AUJ}-{DEB}))'; jl = f'(K{r}/{jours})'
        somme = lambda typ, depuis: f'SUMIFS({ml("D")},{ml("B")},A{r},{ml("C")},"{typ}",{ml("F")},"{t["ctl"][0]}",{ml("A")},">"&({AUJ}-{depuis}))'
        k.case(Pr, r, 10, f'=IF({v},"",ROUND(N(G{r})+SUMIFS({ml("H")},{ml("B")},A{r}),4))', "General", gras=True)
        k.case(Pr, r, 11, f'=IF({v},"",{somme(Y[0], PER)})', "General"); k.case(Pr, r, 12, f'=IF({v},"",IF(K{r}<=0,"",MAX(0,J{r})/{jl}))', "0")
        k.case(Pr, r, 13, f'=IF({v},"",IF(OR(N(D{r})<=0,N(E{r})<=0),"{E[0]}",IF(OR(J{r}<0,S{r}>1),"{E[1]}",IF(J{r}=0,"{E[2]}",IF(AND(K{r}>0,J{r}<={jl}*(N(H{r})+{RES})),"{E[3]}",IF(AND({AUJ}-{DEB}>={DOR},T{r}=0),"{E[4]}","{E[5]}"))))))', gras=True)
        k.case(Pr, r, 14, f'=IF(OR(M{r}="{E[2]}",M{r}="{E[3]}"),ROUNDUP(ROUND(MAX(0,{jl}*(N(H{r})+{RES}+{COU})-J{r})/IF(N(I{r})>0,I{r},1),6),0)*IF(N(I{r})>0,I{r},1),IF({v},"",0))', 'General;-General;"–"', gras=True)
        k.case(Pr, r, 15, f'=IF({v},"",MAX(0,J{r})*N(D{r}))', eur); ok = f'OR({v},N(D{r})<=0,N(E{r})<=0)'
        k.case(Pr, r, 16, f'=IF({ok},"",E{r}/{tx}-D{r})', eur); k.case(Pr, r, 17, f'=IF({ok},"",P{r}/(E{r}/{tx}))', "0%"); k.case(Pr, r, 18, f'=IF({ok},"",SUMIFS({ml("I")},{ml("B")},A{r},{ml("A")},">"&({AUJ}-{PER})))', eur)
        for c, f in ((19, f'=IF({v},0,COUNTIF({pl("A")},A{r}))'), (20, f'=IF({v},0,{somme(Y[0], DOR)})'), (21, f'=IF(AND(N(N{r})>0,OR({k.q(4)}$B$5="",C{r}={k.q(4)}$B$5)),N(L{r})+ROW()/1000000,"")'), (22, f'=IF(N(R{r})>0,R{r}-ROW()/1000000,"")'), (23, f'=IF(M{r}="{E[4]}",O{r}-ROW()/1000000,"")'), (24, f'=IF(N(N{r})>0,N(L{r})+ROW()/1000000,"")')): Pr.cell(r, c, f)
    for c in "STUVWX": Pr.column_dimensions[c].hidden = True
    k.nombre(Pr, f"D{P0}:E{FP}", 0, 1000000); k.nombre(Pr, f"F{P0}:F{FP}", 0, 1); k.nombre(Pr, f"G{P0}:G{FP}", 0, 1000000); k.nombre(Pr, f"H{P0}:H{FP}", 0, 365); k.nombre(Pr, f"I{P0}:I{FP}", 0, 100000)
    COUL = list(zip(E, (NEUTRE, ROUGE, ROUGE, JAUNE, BLEU, VERT))); k.couleurs(Pr, f"M{P0}:M{FP}", f"$M{P0}", COUL); k.alerte(Pr, f"P{P0}:Q{FP}", f"AND(ISNUMBER($P{P0}),$P{P0}<0)"); Pr.auto_filter.ref = f"A5:R{FP}"
    # Mouvements. H : quantité signée ; I : gagné ; J : coût ; K : ligne du produit
    k.tete(Mo, t["feuilles"][3], t["mou_aide"], 7); k.entetes(Mo, 5, t["mou"], droite={4, 5, 7}); k.largeurs(Mo, [15, 34, 18, 13, 15, 15, 17]); Mo.freeze_panes = "A6"; M = mouvements() if rempli else []
    for n in range(NM):
        r = P0 + n; m = M[n] if n < len(M) else None
        for c, v, f in ((1, m and m[0], k.jour), (2, m and PRO[m[1]][0][i], None), (3, m and Y[m[2]], None), (4, m and m[3], "General"), (5, m and m[4], eur)): k.case(Mo, r, c, v, f, saisie=True)
        C = t["ctl"]; px = lambda c: f'N(INDEX({pl(c)},K{r}))'; tx = f'(1+IF(INDEX({pl("F")},K{r})="",{TVA},INDEX({pl("F")},K{r})))'; bon = f'F{r}="{C[0]}"'
        k.case(Mo, r, 6, f'=IF(AND(A{r}="",B{r}="",C{r}="",D{r}=""),"",IF(NOT(ISNUMBER(A{r})),"{C[1]}",IF(OR(A{r}<{DEB},A{r}>{AUJ}),"{C[1]}",IF(K{r}=0,"{C[2]}",IF(ISNA(MATCH(C{r},{{{(chr(44)).join(chr(34) + y + chr(34) for y in Y)}}},0)),"{C[3]}",IF(NOT(ISNUMBER(D{r})),"{C[4]}",IF(AND(D{r}<=0,C{r}<>"{Y[3]}"),"{C[4]}","{C[0]}")))))))')
        k.case(Mo, r, 7, f'=IF({bon},IF(C{r}="{Y[0]}",D{r}*IF(E{r}="",{px("E")},E{r})/{tx},IF(C{r}="{Y[1]}",D{r}*IF(E{r}="",{px("D")},E{r}),IF(C{r}="{Y[2]}",D{r}*{px("D")},""))),"")', eur)
        for c, f in ((8, f'=IF({bon},IF(OR(C{r}="{Y[1]}",C{r}="{Y[3]}"),D{r},-D{r}),0)'), (9, f'=IF(AND({bon},C{r}="{Y[0]}"),G{r}-J{r},0)'), (10, f'=IF(AND({bon},C{r}="{Y[0]}"),D{r}*{px("D")},0)'), (11, f'=IF(B{r}="",0,IFERROR(MATCH(B{r},{pl("A")},0),0))')): Mo.cell(r, c, f)
    for c in "HIJK": Mo.column_dimensions[c].hidden = True
    k.liste(Mo, f"B{P0}:B{FM}", "=" + pl("A"), souple=True); k.liste(Mo, f"C{P0}:C{FM}", '"' + ",".join(Y) + '"'); k.nombre(Mo, f"D{P0}:D{FM}", -1000000, 1000000); k.nombre(Mo, f"E{P0}:E{FM}", 0, 1000000)
    k.couleurs(Mo, f"F{P0}:F{FM}", f"$F{P0}", [(C[0], VERT)] + [(x, ROUGE) for x in C[1:]])
    # Une liste classée : la n-ième ligne va chercher le produit dans la feuille Produits
    def rang(s, r, n, cle, sens, cols):
        s.cell(r, 26, f'=IF(COUNT({pl(cle)})<{n},0,MATCH({sens}({pl(cle)},{n}),{pl(cle)},0))')
        for c, (src, f) in cols.items(): k.case(s, r, c, f'=IF($Z{r}=0,"",INDEX({pl(src)},$Z{r}))', f, gras=c in (2, 7) and s is Co)
        s.column_dimensions["Z"].hidden = True
    # À commander
    k.tete(Co, t["feuilles"][4], t["com_aide"], 9); k.case(Co, 5, 1, t["four"], gras=True); k.case(Co, 5, 2, None, saisie=True); k.liste(Co, "B5", "=" + pl("C"), souple=True); k.case(Co, 5, 6, t["tot"], gras=True); Co.merge_cells("F5:H5"); k.case(Co, 5, 9, f"=SUM(I8:I{7 + NL})", eur, gras=True)
    k.entetes(Co, 7, t["com"], droite={5, 6, 7, 8, 9}); k.largeurs(Co, [13, 34, 18, 20, 12, 12, 14, 13, 15]); Co.freeze_panes = "A8"
    for n in range(1, NL + 1):
        r = 7 + n; rang(Co, r, n, "U", "SMALL", {2: ("A", None), 3: ("C", None), 4: ("M", None), 5: ("J", "General"), 6: ("L", "0"), 7: ("N", "General"), 8: ("D", eur)}); k.case(Co, r, 1, f'=IF(Z{r}=0,"",{n})').alignment = Alignment(horizontal="left"); k.case(Co, r, 9, f'=IF(Z{r}=0,"",G{r}*H{r})', eur)
        Co.cell(r, 3).value = f'=IF($Z{r}=0,"",INDEX({pl("C")},$Z{r})&"")'
    k.couleurs(Co, f"D8:D{7 + NL}", "$D8", COUL)
    # Inventaire
    k.tete(In, t["feuilles"][5], t["inv_aide"], 6); k.largeurs(In, [34, 18, 16, 16, 14, 18]); In.freeze_panes = "A9"
    k.chiffres(In, 5, t["inv_t"], [(f'=COUNT(D9:D{8 + NP})', "0"), (f'=COUNTIF(E9:E{8 + NP},">0")+COUNTIF(E9:E{8 + NP},"<0")', "0"), (f"=SUM(F9:F{8 + NP})", eur)]); k.entetes(In, 8, t["inv"], droite={3, 4, 5, 6})
    for n in range(NP):
        r, p = 9 + n, P0 + n; q = k.q(2)
        k.case(In, r, 1, f'=IF({q}A{p}="","",{q}A{p})'); k.case(In, r, 2, f'={q}B{p}&""'); k.case(In, r, 3, f'={q}J{p}', "General"); k.case(In, r, 4, None, "General", saisie=True)
        k.case(In, r, 5, f'=IF(OR(D{r}="",A{r}=""),"",D{r}-C{r})', '+General;-General;0'); k.case(In, r, 6, f'=IF(E{r}="","",E{r}*N({q}D{p}))', eur)
    k.nombre(In, f"D9:D{8 + NP}", 0, 1000000); k.alerte(In, f"E9:F{8 + NP}", "AND(ISNUMBER($E9),$E9<0)")
    # Produits qui dorment
    k.tete(Do, t["feuilles"][6], t["dor_aide"], 8); k.case(Do, 5, 1, t["rem"], gras=True); k.case(Do, 5, 2, REG["remise"], "0%", saisie=True); k.nombre(Do, "B5", 0, 1); k.entetes(Do, 7, t["dor"], droite={3, 4, 5, 6, 7}); k.largeurs(Do, [18, 34, 13, 15, 13, 15, 15, 24]); Do.freeze_panes = "A8"
    for n in range(1, NL + 1):
        r = 7 + n; rang(Do, r, n, "W", "LARGE", {2: ("A", None), 3: ("J", "General"), 4: ("O", eur), 5: ("E", eur)}); k.case(Do, r, 1, f'=IF(Z{r}=0,"",{n})').alignment = Alignment(horizontal="left"); k.case(Do, r, 6, f'=IF(Z{r}=0,"",ROUND(E{r}*(1-$B$5),2))', eur)
        k.case(Do, r, 7, f'=IF(Z{r}=0,"",F{r}/(1+IF(INDEX({pl("F")},Z{r})="",{TVA},INDEX({pl("F")},Z{r})))-INDEX({pl("D")},Z{r}))', eur); k.case(Do, r, 8, f'=IF(Z{r}=0,"",IF(G{r}>=0,"{t["dor_a"][0]}","{t["dor_a"][1]}"))', gras=True)
    k.couleurs(Do, f"H8:H{7 + NL}", "$H8", [(t["dor_a"][0], VERT), (t["dor_a"][1], ROUGE)])
    # Mois
    k.tete(Mi, t["feuilles"][7], t["moi_aide"], 7); k.entetes(Mi, 5, t["moi"], droite=set(range(2, 8))); k.largeurs(Mi, [16] + [17] * 6)
    for n in range(12):
        r = 6 + n; k.case(Mi, r, 1, f'=IF({DEB}="","",DATE(YEAR({DEB}),MONTH({DEB})+{n},1))', "mm/yyyy"); dans = f'{ml("A")},">="&A{r},{ml("A")},"<"&EDATE(A{r},1)'; s = lambda c, y: f'SUMIFS({ml(c)},{ml("F")},"{C[0]}",{ml("C")},"{y}",{dans})'; v = f'OR(A{r}="",A{r}>{AUJ})'
        for c, f in ((2, s("G", Y[0])), (3, s("J", Y[0])), (4, f"B{r}-C{r}"), (6, s("G", Y[1])), (7, s("G", Y[2]))): k.case(Mi, r, c, f'=IF({v},"",{f})', eur, gras=c == 4)
        k.case(Mi, r, 5, f'=IF({v},"",IF(B{r}=0,"",D{r}/B{r}))', "0%")
    # Tableau de bord
    k.tete(Ta, t["feuilles"][1], t["tab_aide"], 6); k.largeurs(Ta, [32, 21, 21, 21, 21, 21]); q = k.q(2)
    k.chiffres(Ta, 5, t["tab"], [(f'=COUNTIF({pl("A")},"?*")', "0"), (f'=COUNTIF({pl("N")},">0")', "0"), (f'=SUM({pl("O")})', ent), (f'=SUMIFS({pl("O")},{pl("M")},"{E[4]}")', ent), (f'=SUM({pl("R")})', ent),
        (f'=COUNTIF({pl("M")},"{E[0]}")+COUNTIF({pl("M")},"{E[1]}")+COUNTIF({ml("F")},"?*")-COUNTIF({ml("F")},"{C[0]}")', "0")])
    k.titre(Ta, 8, t["t_rup"]); k.entetes(Ta, 9, t["col_r"], droite={3, 4}); k.titre(Ta, 16, t["t_best"]); k.entetes(Ta, 17, t["col_b"], droite={2, 3})
    for s0 in (9, 17): Ta.row_dimensions[s0].height = 24
    for n in range(1, 6):
        rang(Ta, 9 + n, n, "X", "SMALL", {1: ("A", None), 2: ("M", None), 3: ("L", "0"), 4: ("N", "General")}); rang(Ta, 17 + n, n, "V", "LARGE", {1: ("A", None), 2: ("K", "General"), 3: ("R", eur)})
    k.couleurs(Ta, "B10:B14", "$B10", COUL)
    g = BarChart(); g.type = "col"; g.title = t["g_mois"]; g.title.overlay = False; g.legend = None; g.add_data(Reference(Mi, min_col=4, min_row=6, max_row=17)); g.set_categories(Reference(Mi, min_col=1, min_row=6, max_row=17)); g.height, g.width = 7.6, 24; g.gapWidth = 60; g.series[0].graphicalProperties.solidFill = "15204B"; g.x_axis.number_format = "mm/yy"; g.x_axis.delete = g.y_axis.delete = False; g.y_axis.number_format = ent; g.y_axis.majorGridlines.spPr = GraphicalProperties(ln=LineProperties(solidFill="E3E7F4")); Ta.add_chart(g, "A25")
    # Aide
    k.tete(Ai, t["feuilles"][8], t["sous"], 2); k.largeurs(Ai, [44, 92])
    for n, (qn, rp) in enumerate(t["aide"]): k.texte(Ai, 5 + n, 1, qn, gras=True, encre="15204B", haut=54); k.texte(Ai, 5 + n, 2, rp)
    if rempli:
        from collections import Counter
        st = Counter({n: p[5] for n, p in enumerate(PRO)})
        for m in M: st[m[1]] += m[3] if m[2] in (1, 3) else -m[3]
        for n, e in INV.items(): In.cell(9 + n, 4).value = st[n] + e
    k.finir(chemin)

if __name__ == "__main__":
    d = sys.argv[1]; os.makedirs(d, exist_ok=True)
    for lg in sys.argv[2:] or T:
        for rempli in (True, False): f = os.path.join(d, nom_fichier(lg, rempli)); fabriquer(lg, rempli, f); figer(f); print(f)
