"""Atelier numérique : fabrique « Cuisine rentable », un classeur pour restaurants, en français, espagnol et anglais.
Chaque langue donne deux fichiers : un exemple rempli et un classeur vide. controle_cuisine.py recalcule tout à part et refuse la moindre erreur."""
import sys, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, Protection
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.utils import get_column_letter as L

VERSION = "1.0"
NUIT, SAFRAN, PAPIER, SAISIE, GRIS = "15204B", "E0A100", "F5F6FA", "FFF8E1", "5B6384"
NI, NR, NP, D0 = 150, 600, 60, 6          # lignes : ingrédients, recettes, plats ; première ligne de données
FI, FR, FP = D0 + NI - 1, D0 + NR - 1, D0 + NP - 1
UN = 0.5

T = {
 "fr": dict(nom="Cuisine rentable", fichier="Cuisine-rentable", vide="vide", ex="exemple", tva=.10,
  feuilles=["Départ", "Tableau de bord", "Ingrédients", "Recettes", "Carte", "Décisions", "Hausse de prix", "Allergènes", "Semaines"],
  sous="Savoir ce que chaque plat vous rapporte vraiment, et quoi changer demain.",
  etapes=["1. Réglages : remplissez les cases jaunes ci-dessous.", "2. Ingrédients : ce que vous achetez, au prix de votre dernière facture, sans taxe.", "3. Recettes : pour chaque plat, une ligne par ingrédient, avec la quantité nette dans l’assiette.", "4. Carte : le prix de vente et le nombre de ventes par semaine.", "5. Lisez Tableau de bord et Décisions : le classeur vous dit quoi changer.", "6. Chaque semaine : notez les achats et les stocks dans Semaines."],
  regle="Vous écrivez seulement dans les cases jaunes. Le reste se calcule tout seul.",
  reg=["Nom du restaurant", "Taxe sur les ventes (TVA)", "Coût matière visé, en % du prix sans taxe", "Monnaie"],
  aide="Repère courant en restauration : entre 25 % et 35 %. Votre comptable peut vous aider à choisir.",
  exemple="EXEMPLE : restaurant et prix inventés pour montrer le fonctionnement.",
  limites="Ce classeur calcule le coût des ingrédients. Il ne compte ni les salaires, ni le loyer, ni l’énergie. Il ne remplace pas votre comptable.",
  ing=["Ingrédient", "Fournisseur", "Unité", "Quantité achetée", "Prix payé, sans taxe", "Partie utilisable", "Coût par unité utile", "Ancien prix", "Évolution"],
  ing_aide="Partie utilisable : ce qui reste après l’épluchage, les arêtes ou la cuisson. 100 % si rien n’est perdu. Allergène : mettez x.",
  rec=["Plat", "Ingrédient", "Quantité nette", "Unité", "Coût"], rec_aide="Quantité pour toute la recette, dans l’unité de l’ingrédient : 0,150 pour 150 g d’un produit acheté au kilo.",
  car=["Plat", "Famille", "Parts par recette", "Prix de vente, taxe comprise", "Taxe, si différente", "Ventes par semaine", "Coût par part", "Prix sans taxe", "Gagné par part", "Coût matière", "Prix minimum conseillé", "Avis", "Gagné par semaine"],
  car_aide="Le prix minimum conseillé respecte votre coût matière visé, arrondi aux 50 centimes du dessus. Plus haut, vous gagnez plus. C’est vous qui décidez.",
  avis=["Prix manquant", "Bon", "À surveiller", "Prix trop bas"],
  dec=["Plat", "Ventes par semaine", "Gagné par part", "Se vend bien ?", "Rapporte bien ?", "Type", "Que faire"], oui="Oui", non="Non",
  types=["Étoile", "Populaire", "Trésor caché", "À revoir"],
  conseils=["Gardez-le. Ne changez ni la recette ni la qualité. Mettez-le bien en vue.", "Il plaît mais rapporte peu. Montez un peu le prix ou réduisez son ingrédient le plus cher.", "Il rapporte mais se vend peu. Faites-le proposer en salle, changez son nom ou sa place.", "Il se vend peu et rapporte peu. Retirez-le ou refaites la recette."],
  dec_aide="Se vend bien : au moins 70 % de la vente moyenne d’un plat. Rapporte bien : au-dessus du gain moyen par part vendue. Un plat est comparé à sa famille dès qu’elle compte 3 plats, sinon à toute la carte.",
  sim=["Ingrédient qui change", "Changement en %"], sim_t=["Plat", "Coût actuel", "Nouveau coût", "Nouveau coût matière", "Perte par semaine", "Prix pour garder le même gain"], sim_aide="Choisissez jusqu’à 5 ingrédients. Écrivez 15 % pour une hausse, -10 % pour une baisse.", sim_total="Effet sur une semaine",
  al=["Gluten", "Crustacés", "Œufs", "Poisson", "Arachides", "Soja", "Lait", "Fruits à coque", "Céleri", "Moutarde", "Sésame", "Sulfites", "Lupin", "Mollusques"],
  al_aide="Rempli d’après vos ingrédients. Vérifiez toujours les étiquettes des fournisseurs et les traces possibles : vous restez responsable de l’information donnée au client.",
  sem=["Semaine", "Ventes, sans taxe", "Stock au début", "Achats, sans taxe", "Stock à la fin", "Consommé", "Coût matière réel", "Visé", "Perdu ou gagné"], sem_aide="Le stock de la fin devient le stock du début de la semaine suivante. Rouge : vous avez dépassé votre objectif.",
  tab=["Plats sur la carte", "Coût matière moyen", "Gagné par semaine", "Plats au prix trop bas", "Dernier coût réel", "Plats incomplets"], tab_corr="À corriger d’abord", tab_best="Ce qui vous rapporte le plus", tab_g="Gagné par semaine et par plat", sem_g="Coût matière réel et visé", c_corr=["Plat", "Coût matière", "Prix actuel", "Prix minimum conseillé", "Manque par semaine"], c_best=["Plat", "Gagné par semaine"], rien="",
  tab_aide="Gagné : prix sans taxe moins ingrédients, avant salaires, loyer et énergie.",
  fam=["Entrée", "Plat", "Dessert", "Boisson"], unit=["kg", "L", "pièce"], resto="Restaurant Exemple"),
 "es": dict(nom="Cocina rentable", fichier="Cocina-rentable", vide="vacio", ex="ejemplo", tva=.10,
  feuilles=["Inicio", "Panel", "Ingredientes", "Recetas", "Carta", "Decisiones", "Subida de precios", "Alérgenos", "Semanas"],
  sous="Saber lo que cada plato te deja de verdad y qué cambiar mañana.",
  etapes=["1. Ajustes: rellena las casillas amarillas de abajo.", "2. Ingredientes: lo que compras, al precio de tu última factura, sin IVA.", "3. Recetas: para cada plato, una línea por ingrediente, con la cantidad neta del plato.", "4. Carta: el precio de venta y las ventas por semana.", "5. Lee Panel y Decisiones: el libro te dice qué cambiar.", "6. Cada semana: anota compras y existencias en Semanas."],
  regle="Escribe solo en las casillas amarillas. Lo demás se calcula solo.",
  reg=["Nombre del restaurante", "Impuesto sobre las ventas (IVA)", "Coste de materia prima objetivo, en % del precio sin IVA", "Moneda"],
  aide="Referencia habitual en hostelería: entre el 25 % y el 35 %. Tu gestor puede ayudarte a elegir.",
  exemple="EJEMPLO: restaurante y precios inventados para mostrar cómo funciona.",
  limites="Este libro calcula el coste de los ingredientes. No cuenta salarios, alquiler ni energía. No sustituye a tu gestor.",
  ing=["Ingrediente", "Proveedor", "Unidad", "Cantidad comprada", "Precio pagado, sin IVA", "Parte aprovechable", "Coste por unidad útil", "Precio anterior", "Cambio"],
  ing_aide="Parte aprovechable: lo que queda tras pelar, limpiar o cocinar. 100 % si no se pierde nada. Alérgeno: pon una x.",
  rec=["Plato", "Ingrediente", "Cantidad neta", "Unidad", "Coste"], rec_aide="Cantidad para toda la receta, en la unidad del ingrediente: 0,150 para 150 g de un producto comprado por kilo.",
  car=["Plato", "Familia", "Raciones por receta", "Precio de venta, con IVA", "IVA, si es distinto", "Ventas por semana", "Coste por ración", "Precio sin IVA", "Ganado por ración", "Coste de materia prima", "Precio mínimo aconsejado", "Opinión", "Ganado por semana"],
  car_aide="El precio mínimo aconsejado respeta tu coste objetivo, redondeado a los 50 céntimos superiores. Por encima, ganas más. Tú decides.",
  avis=["Falta un precio", "Bien", "A vigilar", "Precio demasiado bajo"],
  dec=["Plato", "Ventas por semana", "Ganado por ración", "¿Se vende bien?", "¿Deja dinero?", "Tipo", "Qué hacer"], oui="Sí", non="No",
  types=["Estrella", "Popular", "Tesoro oculto", "A revisar"],
  conseils=["Mantenlo. No cambies la receta ni la calidad. Ponlo bien a la vista.", "Gusta, pero deja poco. Sube un poco el precio o reduce su ingrediente más caro.", "Deja dinero, pero se vende poco. Que lo recomiende la sala, cambia su nombre o su sitio.", "Se vende poco y deja poco. Quítalo o rehaz la receta."],
  dec_aide="Se vende bien: al menos el 70 % de la venta media de un plato. Deja dinero: por encima de la ganancia media por ración vendida. Un plato se compara con su familia si tiene 3 platos o más; si no, con toda la carta.",
  sim=["Ingrediente que cambia", "Cambio en %"], sim_t=["Plato", "Coste actual", "Coste nuevo", "Nuevo coste de materia prima", "Pérdida por semana", "Precio para ganar lo mismo"], sim_aide="Elige hasta 5 ingredientes. Escribe 15 % para una subida, -10 % para una bajada.", sim_total="Efecto en una semana",
  al=["Gluten", "Crustáceos", "Huevos", "Pescado", "Cacahuetes", "Soja", "Leche", "Frutos de cáscara", "Apio", "Mostaza", "Sésamo", "Sulfitos", "Altramuces", "Moluscos"],
  al_aide="Se rellena según tus ingredientes. Comprueba siempre las etiquetas de los proveedores y las posibles trazas: tú respondes de la información al cliente.",
  sem=["Semana", "Ventas, sin IVA", "Existencias al inicio", "Compras, sin IVA", "Existencias al final", "Consumido", "Coste real", "Objetivo", "Perdido o ganado"], sem_aide="Las existencias del final pasan al inicio de la semana siguiente. Rojo: has superado tu objetivo.",
  tab=["Platos en la carta", "Coste medio de materia prima", "Ganado por semana", "Platos con precio demasiado bajo", "Último coste real", "Platos incompletos"], tab_corr="Corrige esto primero", tab_best="Lo que más dinero te deja", tab_g="Ganado por semana y por plato", sem_g="Coste real y objetivo", c_corr=["Plato", "Coste de materia prima", "Precio actual", "Precio mínimo aconsejado", "Falta por semana"], c_best=["Plato", "Ganado por semana"], rien="",
  tab_aide="Ganado: precio sin IVA menos ingredientes, antes de salarios, alquiler y energía.",
  fam=["Entrante", "Plato", "Postre", "Bebida"], unit=["kg", "L", "unidad"], resto="Restaurante Ejemplo"),
 "en": dict(nom="Profitable Kitchen", fichier="Profitable-Kitchen", vide="blank", ex="example", tva=.20,
  feuilles=["Start", "Dashboard", "Ingredients", "Recipes", "Menu", "Decisions", "Price rise", "Allergens", "Weeks"],
  sous="Know what each dish really earns you, and what to change tomorrow.",
  etapes=["1. Settings: fill in the yellow cells below.", "2. Ingredients: what you buy, at the price on your last invoice, before tax.", "3. Recipes: for each dish, one line per ingredient, with the net quantity on the plate.", "4. Menu: the selling price and how many you sell a week.", "5. Read Dashboard and Decisions: the workbook tells you what to change.", "6. Every week: note purchases and stock in Weeks."],
  regle="Type only in the yellow cells. Everything else is calculated for you.",
  reg=["Restaurant name", "Sales tax (VAT)", "Target food cost, as % of price before tax", "Currency"],
  aide="Common range in restaurants: 25% to 35%. Your accountant can help you choose.",
  exemple="EXAMPLE: invented restaurant and prices, to show how it works.",
  limites="This workbook calculates ingredient cost. It does not count wages, rent or energy. It does not replace your accountant.",
  ing=["Ingredient", "Supplier", "Unit", "Quantity bought", "Price paid, before tax", "Usable part", "Cost per usable unit", "Previous price", "Change"],
  ing_aide="Usable part: what is left after peeling, boning or cooking. 100% if nothing is lost. Allergen: type x.",
  rec=["Dish", "Ingredient", "Net quantity", "Unit", "Cost"], rec_aide="Quantity for the whole recipe, in the ingredient’s unit: 0.150 for 150 g of something bought by the kilo.",
  car=["Dish", "Section", "Portions per recipe", "Selling price, tax included", "Tax, if different", "Sold per week", "Cost per portion", "Price before tax", "Earned per portion", "Food cost", "Suggested minimum price", "Verdict", "Earned per week"],
  car_aide="The suggested minimum price meets your target food cost, rounded up to the next 0.50. Above it, you earn more. You decide.",
  avis=["Price missing", "Good", "Keep an eye on it", "Price too low"],
  dec=["Dish", "Sold per week", "Earned per portion", "Sells well?", "Earns well?", "Type", "What to do"], oui="Yes", non="No",
  types=["Star", "Crowd-pleaser", "Hidden gem", "Rethink"],
  conseils=["Keep it. Don’t change the recipe or the quality. Give it a good spot on the menu.", "People like it but it earns little. Raise the price a little or cut its dearest ingredient.", "It earns well but sells little. Have staff suggest it, rename it or move it on the menu.", "It sells little and earns little. Drop it or rework the recipe."],
  dec_aide="Sells well: at least 70% of the average dish. Earns well: above the average earned per portion sold. A dish is compared with its section once that has 3 dishes, otherwise with the whole menu.",
  sim=["Ingredient that changes", "Change in %"], sim_t=["Dish", "Current cost", "New cost", "New food cost", "Lost per week", "Price to earn the same"], sim_aide="Choose up to 5 ingredients. Type 15% for a rise, -10% for a drop.", sim_total="Effect on one week",
  al=["Gluten", "Crustaceans", "Eggs", "Fish", "Peanuts", "Soya", "Milk", "Tree nuts", "Celery", "Mustard", "Sesame", "Sulphites", "Lupin", "Molluscs"],
  al_aide="Filled in from your ingredients. Always check supplier labels and possible traces: you remain responsible for what you tell customers.",
  sem=["Week", "Sales, before tax", "Opening stock", "Purchases, before tax", "Closing stock", "Used", "Real food cost", "Target", "Lost or gained"], sem_aide="Closing stock becomes the next week’s opening stock. Red: you went over your target.",
  tab=["Dishes on the menu", "Average food cost", "Earned per week", "Dishes priced too low", "Latest real food cost", "Incomplete dishes"], tab_corr="Fix these first", tab_best="What earns you the most", tab_g="Earned per week, by dish", sem_g="Real food cost and target", c_corr=["Dish", "Food cost", "Current price", "Suggested minimum price", "Missing per week"], c_best=["Dish", "Earned per week"], rien="",
  tab_aide="Earned: price before tax minus ingredients, before wages, rent and energy.",
  fam=["Starter", "Main", "Dessert", "Drink"], unit=["kg", "L", "piece"], resto="Example Restaurant"),
}
# Données d'exemple, inventées et signalées comme telles. (fr, es, en), unité, quantité, prix, partie utile, ancien prix, allergènes
ING = [
 (("Riz bomba", "Arroz bomba", "Bomba rice"), 0, 5, 14.5, 1, 13.8, []), (("Crevettes", "Gambas", "Prawns"), 0, 2, 25.8, .55, 23.4, [1]),
 (("Moules", "Mejillones", "Mussels"), 0, 5, 16, .4, 15.5, [13]), (("Calamars", "Calamares", "Squid"), 0, 3, 29.7, .8, 27.9, [13]),
 (("Poulet fermier", "Pollo de corral", "Free-range chicken"), 0, 4, 23.6, .7, 21.2, []), (("Bœuf haché", "Carne picada de vacuno", "Minced beef"), 0, 5, 47.5, 1, 41, []),
 (("Dos de cabillaud", "Lomo de bacalao", "Cod loin"), 0, 3, 50.4, .9, 46.5, [3]), (("Œufs", "Huevos", "Eggs"), 2, 30, 6.9, 1, 5.4, [2]),
 (("Pommes de terre", "Patatas", "Potatoes"), 0, 10, 9.8, .8, 9.5, []), (("Oignons", "Cebollas", "Onions"), 0, 5, 5.5, .88, 5.5, []),
 (("Tomates", "Tomates", "Tomatoes"), 0, 5, 9.5, .95, 8.2, []), (("Salade verte", "Lechuga", "Lettuce"), 2, 6, 5.1, .75, 5.1, []),
 (("Huile d’olive vierge extra", "Aceite de oliva virgen extra", "Extra virgin olive oil"), 1, 5, 27.5, 1, 34, []), (("Pain burger", "Pan de hamburguesa", "Burger bun"), 2, 24, 11.5, 1, 10.8, [0, 2, 6, 10]),
 (("Cheddar", "Queso cheddar", "Cheddar cheese"), 0, 1, 9.9, 1, 9.2, [6]), (("Beurre", "Mantequilla", "Butter"), 0, 1, 9.4, 1, 8.1, [6]),
 (("Chocolat noir 70 %", "Chocolate negro 70 %", "Dark chocolate 70%"), 0, 1, 15.9, 1, 11.9, [5, 6]), (("Farine de blé", "Harina de trigo", "Wheat flour"), 0, 5, 4.6, 1, 4.4, [0]),
 (("Sucre", "Azúcar", "Sugar"), 0, 5, 5.9, 1, 5.9, []), (("Lait entier", "Leche entera", "Whole milk"), 1, 6, 6.3, 1, 6, [6]),
 (("Vin blanc de cuisine", "Vino blanco de cocina", "White cooking wine"), 1, 5, 9.5, 1, 9.5, [11]), (("Café en grains", "Café en grano", "Coffee beans"), 0, 1, 19.5, 1, 15.8, []),
 (("Moutarde", "Mostaza", "Mustard"), 0, 1, 4.8, 1, 4.8, [9]), (("Fumet de poisson", "Caldo de pescado", "Fish stock"), 1, 5, 14, 1, 13, [3, 8])]
# plat : noms, famille, parts, prix (EUR), ventes, [(ingrédient, quantité pour la recette)]
PLATS = [
 (("Paella aux fruits de mer", "Paella de marisco", "Seafood paella"), 1, 4, 15.5, 62, [(0, .4), (1, .4), (2, .4), (3, .3), (10, .25), (9, .15), (12, .08), (23, 1.2)]),
 (("Burger maison et frites", "Hamburguesa de la casa con patatas", "House burger and chips"), 1, 1, 13.5, 95, [(5, .18), (13, 1), (14, .03), (11, .1), (10, .05), (22, .01), (8, .25), (12, .03)]),
 (("Cabillaud, pommes de terre", "Bacalao con patatas", "Cod with potatoes"), 1, 1, 16.9, 28, [(6, .2), (8, .25), (12, .03), (20, .05), (9, .05)]),
 (("Poulet rôti", "Pollo asado", "Roast chicken"), 1, 4, 11.9, 40, [(4, 1.4), (8, 1), (12, .06), (9, .2)]),
 (("Calamars à la plancha", "Calamares a la plancha", "Grilled squid"), 0, 1, 9.8, 22, [(3, .22), (12, .03), (11, .1)]),
 (("Tortilla de pommes de terre", "Tortilla de patatas", "Spanish potato omelette"), 0, 8, 4.5, 80, [(7, 8), (8, 1), (9, .25), (12, .12)]),
 (("Salade de tomates", "Ensalada de tomate", "Tomato salad"), 0, 1, 7.5, 18, [(10, .25), (9, .03), (12, .025), (11, .15)]),
 (("Moules marinières", "Mejillones al vino blanco", "Mussels in white wine"), 0, 1, 8.9, 16, [(2, .2), (20, .08), (9, .05), (15, .02)]),
 (("Fondant au chocolat", "Coulant de chocolate", "Chocolate fondant"), 2, 6, 5.9, 48, [(16, .2), (15, .15), (7, 4), (18, .12), (17, .06)]),
 (("Crème caramel", "Flan casero", "Crème caramel"), 2, 8, 4.5, 30, [(19, 1), (7, 6), (18, .25)]),
 (("Café au lait", "Café con leche", "Coffee with milk"), 3, 1, 1.9, 260, [(21, .008), (19, .12), (18, .005)])]
SEMAINES = [(5420, 1850, 1690, 1790), (5610, None, 1740, 1735), (4980, None, 1720, 1820), (6040, None, 1980, 1760), (5870, None, 1610, 1705), (6210, None, 1890, 1720)]

def fabriquer(lg, rempli, chemin):
    t = T[lg]; F = t["feuilles"]; q = lambda n: "'" + F[n] + "'!"; w = Workbook(); S = [w.active] + [w.create_sheet() for _ in F[1:]]
    sym = "£" if lg == "en" else "€"; eur = '#,##0.00\\ "' + sym + '"' if sym == "€" else '"£"#,##0.00'; ent = eur.replace(".00", "")
    fin = Side(style="thin", color="D5D9E8"); cadre = Border(bottom=fin)
    for s, n in zip(S, F):
        s.title = n; s.sheet_view.showGridLines = False; s.sheet_properties.tabColor = SAFRAN if n in F[:2] else NUIT
        s.page_setup.orientation = "landscape"; s.page_setup.paperSize = 9; s.page_setup.fitToWidth = 1; s.page_setup.fitToHeight = 0; s.sheet_properties.pageSetUpPr.fitToPage = True
        s.page_margins.left = s.page_margins.right = .4; s.oddFooter.left.text = t["nom"] + " · makcisscapital.com"; s.oddFooter.right.text = "&P/&N"
    def tete(s, titre, aide, dern):
        for r in (1, 2, 3):
            for c in range(1, dern + 1): s.cell(r, c).fill = PatternFill("solid", fgColor=NUIT)
        s.cell(1, 1, titre).font = Font(name="Calibri", size=20, bold=True, color="FFFFFF"); s.cell(2, 1, aide).font = Font(name="Calibri", size=11, color="C9CFEA")
        s.row_dimensions[1].height = 32; s.row_dimensions[2].height = 34; s.row_dimensions[3].height = 5
        s.merge_cells(start_row=2, start_column=1, end_row=2, end_column=dern); s.cell(2, 1).alignment = Alignment(wrap_text=True, vertical="top")
        for c in range(1, dern + 1): s.cell(3, c).fill = PatternFill("solid", fgColor=SAFRAN)
    def entetes(s, r, noms, c0=1, tourne=False):
        for i, n in enumerate(noms):
            c = s.cell(r, c0 + i, n); c.font = Font(name="Calibri", size=11, bold=True, color=NUIT); c.fill = PatternFill("solid", fgColor="E3E7F4")
            c.alignment = Alignment(wrap_text=True, vertical="center" if not tourne else "bottom", horizontal="center" if tourne else "left", text_rotation=90 if tourne else 0); c.border = Border(bottom=Side(style="medium", color=NUIT))
        s.row_dimensions[r].height = 96 if tourne else 48
    def case(s, r, c, v=None, fmt=None, saisie=False, gras=False, centre=False):
        x = s.cell(r, c, v); x.font = Font(name="Calibri", size=12, bold=gras, color="222222" if not gras else NUIT); x.border = cadre
        if fmt: x.number_format = fmt
        if saisie: x.fill = PatternFill("solid", fgColor=SAISIE); x.protection = Protection(locked=False)
        if centre: x.alignment = Alignment(horizontal="center")
        return x
    def largeurs(s, l):
        for i, x in enumerate(l): s.column_dimensions[L(i + 1)].width = x
    def liste(s, plage, f, souple=False):
        d = DataValidation(type="list", formula1=f, allow_blank=True); d.showErrorMessage = not souple; s.add_data_validation(d); d.add(plage)
    def nombre(s, plage, mini, maxi):
        d = DataValidation(type="decimal", operator="between", formula1=str(mini), formula2=str(maxi), allow_blank=True); d.showErrorMessage = True; s.add_data_validation(d); d.add(plage)
    dep, tab, ing, rec, car, dec, sim, alr, sem = S
    # Départ
    tete(dep, t["nom"], t["sous"], 4); largeurs(dep, [58, 24, 60, 4])
    r = 5
    if rempli: dep.cell(r, 1, t["exemple"]).font = Font(name="Calibri", size=13, bold=True, color="9A3412"); r += 2
    for e in t["etapes"]: c = dep.cell(r, 1, e); c.font = Font(name="Calibri", size=13, color="222222"); dep.row_dimensions[r].height = 24; r += 1
    r += 1; dep.cell(r, 1, t["regle"]).font = Font(name="Calibri", size=13, bold=True, color=NUIT); R = r + 2
    for i, (n, v, f) in enumerate(zip(t["reg"], [t["resto"] if rempli else None, t["tva"], .30, sym], [None, "0.0%", "0%", None])):
        case(dep, R + i, 1, n, gras=True); case(dep, R + i, 2, v, f, saisie=i < 3); dep.row_dimensions[R + i].height = 24
    c = dep.cell(R + 2, 3, t["aide"]); c.font = Font(name="Calibri", size=11, color=GRIS); c.alignment = Alignment(wrap_text=True, vertical="top"); dep.row_dimensions[R + 2].height = 34
    c = dep.cell(R + 6, 1, t["limites"]); c.font = Font(name="Calibri", size=11, color=GRIS); c.alignment = Alignment(wrap_text=True, vertical="top"); dep.merge_cells(start_row=R + 6, start_column=1, end_row=R + 6, end_column=3); dep.row_dimensions[R + 6].height = 34
    dep.cell(R + 8, 1, "MAKCISS CAPITAL · makcisscapital.com · v" + VERSION).font = Font(name="Calibri", size=10, color=GRIS)
    TVA, BUT = q(0) + "$B$" + str(R + 1), q(0) + "$B$" + str(R + 2); nombre(dep, f"B{R+1}", 0, 1); nombre(dep, f"B{R+2}", .05, .95)
    # Ingrédients
    tete(ing, F[2], t["ing_aide"], 23); entetes(ing, 5, t["ing"]); entetes(ing, 5, t["al"], 10, True); largeurs(ing, [32, 22, 10, 13, 14, 13, 15, 13, 12] + [5] * 14)
    for i in range(NI):
        r = D0 + i; x = ING[i] if rempli and i < len(ING) else None; k = "£" if lg == "en" else ""
        for c, v, f in ((1, x and x[0]["fr es en".split().index(lg)], None), (2, None, None), (3, x and t["unit"][x[1]], None), (4, x and x[2], "0.###"), (5, x and x[3], eur), (6, x and x[4], "0%")): case(ing, r, c, v, f, True)
        case(ing, r, 7, f'=IF(OR(A{r}="",NOT(ISNUMBER(D{r})),NOT(ISNUMBER(E{r}))),"",IF(D{r}<=0,"",E{r}/D{r}/IF(F{r}="",1,F{r})))', eur, gras=True)
        case(ing, r, 8, x and x[5], eur, True); case(ing, r, 9, f'=IF(OR(NOT(ISNUMBER(H{r})),NOT(ISNUMBER(E{r}))),"",IF(H{r}<=0,"",E{r}/H{r}-1))', "+0.0%;-0.0%;0%")
        for a in range(14): case(ing, r, 10 + a, "x" if x and a in x[6] else None, None, True, centre=True)
    liste(ing, f"C{D0}:C{FI}", '"' + ",".join(t["unit"]) + '"'); liste(ing, f"J{D0}:W{FI}", '"x"'); nombre(ing, f"D{D0}:E{FI}", 0, 1e6); nombre(ing, f"F{D0}:F{FI}", .01, 1); nombre(ing, f"H{D0}:H{FI}", 0, 1e6)
    ing.conditional_formatting.add(f"I{D0}:I{FI}", FormulaRule(formula=[f'AND(ISNUMBER(I{D0}),I{D0}>=0.1)'], font=Font(color="B42318", bold=True)))
    IN, IC = f"{q(2)}$A${D0}:$A${FI}", f"{q(2)}$G${D0}:$G${FI}"
    # Recettes : 14 colonnes cachées portent les allergènes
    tete(rec, F[3], t["rec_aide"], 5); entetes(rec, 5, t["rec"]); largeurs(rec, [40, 36, 16, 12, 14]); lignes = [(p[0], ING[a][0], n) for p in PLATS for a, n in p[5]] if rempli else []; j = "fr es en".split().index(lg)
    for i in range(NR):
        r = D0 + i; x = lignes[i] if i < len(lignes) else None
        case(rec, r, 1, x and x[0][j], None, True); case(rec, r, 2, x and x[1][j], None, True); case(rec, r, 3, x and x[2], "0.000", True)
        case(rec, r, 4, f'=IF(B{r}="","",IFERROR(INDEX({q(2)}$C${D0}:$C${FI},MATCH(B{r},{IN},0))&"",""))')
        case(rec, r, 5, f'=IF(OR(A{r}="",B{r}=""),"",IF(AND(ISNUMBER(C{r}),ISNUMBER(IFERROR(INDEX({IC},MATCH(B{r},{IN},0)),""))),C{r}*INDEX({IC},MATCH(B{r},{IN},0)),"!"))', eur, gras=True)
        for a in range(14): k = L(10 + a); rec.cell(r, 7 + a, f'=IF(OR(A{r}="",B{r}=""),0,IFERROR(IF(INDEX({q(2)}${k}${D0}:${k}${FI},MATCH(B{r},{IN},0))="x",1,0),0))')
    for a in range(14): rec.column_dimensions[L(7 + a)].hidden = True
    liste(rec, f"A{D0}:A{FR}", f"={q(4)}$A${D0}:$A${FP}", True); liste(rec, f"B{D0}:B{FR}", "=" + IN); nombre(rec, f"C{D0}:C{FR}", 0, 1e5)
    rec.conditional_formatting.add(f"E{D0}:E{FR}", FormulaRule(formula=[f'E{D0}="!"'], fill=PatternFill("solid", bgColor="F9D5D0")))
    RA, RB, RE = (f"{q(3)}${k}${D0}:${k}${FR}" for k in "ABE")
    # Carte
    tete(car, F[4], t["car_aide"], 13); entetes(car, 5, t["car"]); largeurs(car, [38, 12, 12, 14, 12, 12, 13, 13, 13, 12, 13, 22, 15])
    for i in range(NP):
        r = D0 + i; x = PLATS[i] if rempli and i < len(PLATS) else None
        for c, v, f in ((1, x and x[0][j], None), (2, x and t["fam"][x[1]], None), (3, x and x[2], "0"), (4, x and x[3], eur), (5, None, "0.0%"), (6, x and x[4], "0")): case(car, r, c, v, f, True)
        ok = f'OR(A{r}="",NOT(ISNUMBER(D{r})),COUNTIFS({RA},A{r})=0,COUNTIFS({RA},A{r},{RE},"!")>0)'
        case(car, r, 7, f'=IF({ok},"",SUMIFS({RE},{RA},A{r})/IF(N(C{r})<=0,1,C{r}))', eur, gras=True)
        case(car, r, 8, f'=IF(G{r}="","",D{r}/(1+IF(ISNUMBER(E{r}),E{r},{TVA})))', eur); case(car, r, 9, f'=IF(G{r}="","",H{r}-G{r})', eur, gras=True); case(car, r, 10, f'=IF(OR(G{r}="",N(H{r})<=0),"",G{r}/H{r})', "0.0%")
        case(car, r, 11, f'=IF(G{r}="","",ROUNDUP(ROUND(G{r}/{BUT}*(1+IF(ISNUMBER(E{r}),E{r},{TVA})),4)/{UN},0)*{UN})', eur, gras=True)
        a = t["avis"]; case(car, r, 12, f'=IF(A{r}="","",IF(OR(G{r}="",J{r}=""),"{a[0]}",IF(J{r}<={BUT},"{a[1]}",IF(J{r}<={BUT}+0.05,"{a[2]}","{a[3]}"))))', gras=True); case(car, r, 13, f'=IF(G{r}="","",I{r}*N(F{r}))', ent, gras=True)
    liste(car, f"B{D0}:B{FP}", '"' + ",".join(t["fam"]) + '"', True); nombre(car, f"C{D0}:C{FP}", 1, 1000); nombre(car, f"D{D0}:D{FP}", 0, 1e5); nombre(car, f"E{D0}:E{FP}", 0, 1); nombre(car, f"F{D0}:F{FP}", 0, 1e5)
    for k, fond, encre in ((0, "E5E7EB", "374151"), (1, "DDF3E4", "14532D"), (2, "FDEFC8", "7A5200"), (3, "F9D5D0", "8A1C10")): car.conditional_formatting.add(f"L{D0}:L{FP}", FormulaRule(formula=[f'$L{D0}="{t["avis"][k]}"'], fill=PatternFill("solid", bgColor=fond), font=Font(color=encre, bold=True)))
    C = lambda k: f"{q(4)}${k}${D0}:${k}${FP}"
    # Décisions
    tete(dec, F[5], t["dec_aide"], 7); entetes(dec, 5, t["dec"]); largeurs(dec, [38, 13, 14, 13, 13, 18, 82])
    for i in range(NP):
        r = D0 + i; m = f"{q(4)}"
        case(dec, r, 1, f'=IF({m}G{r}="","",{m}A{r})', gras=True); case(dec, r, 2, f'=IF(A{r}="","",N({m}F{r}))', "0"); case(dec, r, 3, f'=IF(A{r}="","",{m}I{r})', eur)
        dec.cell(r, 9, f'=IF(A{r}="","",IF({m}B{r}="","-",{m}B{r}))'); H, B_, G_ = f"$I${D0}:$I${FP}", f"$B${D0}:$B${FP}", f"$J${D0}:$J${FP}"; dec.cell(r, 10, f'=IF(A{r}="",0,B{r}*C{r})')
        fam = f"AND(COUNTIF({H},I{r})>=3,SUMIFS({B_},{H},I{r})>0)"
        case(dec, r, 4, f'=IF(OR(A{r}="",SUM({B_})=0),"",IF(B{r}>=0.7*IF({fam},SUMIFS({B_},{H},I{r})/COUNTIF({H},I{r}),SUM({B_})/COUNT({B_})),"{t["oui"]}","{t["non"]}"))')
        case(dec, r, 5, f'=IF(OR(A{r}="",SUM({B_})=0),"",IF(C{r}>=IF({fam},SUMIFS({G_},{H},I{r})/SUMIFS({B_},{H},I{r}),SUM({G_})/SUM({B_})),"{t["oui"]}","{t["non"]}"))')
        y = t["types"]; o = t["oui"]; case(dec, r, 6, f'=IF(D{r}="","",IF(D{r}="{o}",IF(E{r}="{o}","{y[0]}","{y[1]}"),IF(E{r}="{o}","{y[2]}","{y[3]}")))', gras=True)
        z = t["conseils"]; case(dec, r, 7, f'=IF(F{r}="","",IF(F{r}="{y[0]}","{z[0]}",IF(F{r}="{y[1]}","{z[1]}",IF(F{r}="{y[2]}","{z[2]}","{z[3]}"))))')
    dec.column_dimensions["I"].hidden = dec.column_dimensions["J"].hidden = True
    for k, fond, encre in ((0, "DDF3E4", "14532D"), (1, "FDEFC8", "7A5200"), (2, "DCE6FB", "1E3A8A"), (3, "F9D5D0", "8A1C10")): dec.conditional_formatting.add(f"F{D0}:F{FP}", FormulaRule(formula=[f'$F{D0}="{t["types"][k]}"'], fill=PatternFill("solid", bgColor=fond), font=Font(color=encre, bold=True)))
    # Hausse de prix
    tete(sim, F[6], t["sim_aide"], 6); entetes(sim, 5, t["sim"]); largeurs(sim, [38, 18, 16, 18, 18, 22]); demo = [(ING[1][0][j], .15), (ING[5][0][j], .10)] if rempli else []
    for i in range(5): x = demo[i] if i < len(demo) else (None, None); case(sim, 6 + i, 1, x[0], None, True); case(sim, 6 + i, 2, x[1], "+0%;-0%;0%", True)
    liste(sim, "A6:A10", "=" + IN); nombre(sim, "B6:B10", -1, 10); s0 = 15; entetes(sim, s0 - 1, t["sim_t"])
    case(sim, 12, 1, t["sim_total"], gras=True); case(sim, 12, 2, f"=-SUM(E{s0}:E{s0+NP-1})", ent, gras=True)
    for i in range(NP):
        r, p = s0 + i, D0 + i; m = q(4); plus = "+".join(f'IF(OR($A${k}="",NOT(ISNUMBER($B${k}))),0,SUMIFS({RE},{RA},{m}A{p},{RB},$A${k})*N($B${k}))' for k in range(6, 11))
        case(sim, r, 1, f'=IF({m}G{p}="","",{m}A{p})', gras=True); case(sim, r, 2, f'=IF(A{r}="","",{m}G{p})', eur); case(sim, r, 3, f'=IF(A{r}="","",B{r}+({plus})/IF(N({m}C{p})<=0,1,{m}C{p}))', eur, gras=True)
        case(sim, r, 4, f'=IF(OR(A{r}="",N({m}H{p})<=0),"",C{r}/{m}H{p})', "0.0%"); case(sim, r, 5, f'=IF(A{r}="","",(C{r}-B{r})*N({m}F{p}))', eur); case(sim, r, 6, f'=IF(A{r}="","",{m}D{p}+(C{r}-B{r})*(1+IF(ISNUMBER({m}E{p}),{m}E{p},{TVA})))', eur, gras=True)
    sim.conditional_formatting.add(f"D{s0}:D{s0+NP-1}", FormulaRule(formula=[f'AND(ISNUMBER(D{s0}),D{s0}>{BUT}+0.05)'], font=Font(color="B42318", bold=True)))
    # Allergènes
    tete(alr, F[7], t["al_aide"], 15); entetes(alr, 5, [t["car"][0]]); entetes(alr, 5, t["al"], 2, True); largeurs(alr, [40] + [7] * 14)
    for i in range(NP):
        r = D0 + i; case(alr, r, 1, f'=IF({q(4)}A{r}="","",{q(4)}A{r})', gras=True)
        for a in range(14): k = L(7 + a); case(alr, r, 2 + a, f'=IF($A{r}="","",IF(SUMIFS({q(3)}${k}${D0}:${k}${FR},{RA},$A{r})>0,"●",""))', centre=True, gras=True)
    # Semaines
    tete(sem, F[8], t["sem_aide"], 9); entetes(sem, 5, t["sem"]); largeurs(sem, [11, 16, 16, 16, 16, 14, 16, 10, 16])
    for i in range(53):
        r = D0 + i; x = SEMAINES[i] if rempli and i < len(SEMAINES) else (None,) * 4
        case(sem, r, 1, i + 1, "0", centre=True); case(sem, r, 2, x[0], ent, True)
        c = case(sem, r, 3, x[1] if i == 0 else f'=IF(ISNUMBER(E{r-1}),E{r-1},"")', ent, i == 0); case(sem, r, 4, x[2], ent, True); case(sem, r, 5, x[3], ent, True)
        case(sem, r, 6, f'=IF(AND(ISNUMBER(B{r}),ISNUMBER(C{r}),ISNUMBER(D{r}),ISNUMBER(E{r})),C{r}+D{r}-E{r},"")', ent); case(sem, r, 7, f'=IF(OR(F{r}="",N(B{r})<=0),"",F{r}/B{r})', "0.0%", gras=True); case(sem, r, 8, "=" + BUT, "0%"); case(sem, r, 9, f'=IF(G{r}="","",H{r}*B{r}-F{r})', ent + ";[Red]-" + ent, gras=True)
    nombre(sem, f"B{D0}:B{D0+52}", 0, 1e8); nombre(sem, f"D{D0}:E{D0+52}", 0, 1e8); nombre(sem, "C6", 0, 1e8)
    sem.conditional_formatting.add(f"G{D0}:G{D0+52}", FormulaRule(formula=[f'AND(ISNUMBER(G{D0}),G{D0}>H{D0})'], font=Font(color="B42318", bold=True)))
    lc = LineChart(); lc.title = t["sem_g"]; lc.height, lc.width = 9, 18; lc.add_data(Reference(sem, min_col=7, max_col=8, min_row=5, max_row=D0 + 12), titles_from_data=True); lc.set_categories(Reference(sem, min_col=1, min_row=D0, max_row=D0 + 12)); lc.y_axis.number_format = "0%"; lc.y_axis.delete = lc.x_axis.delete = False
    for z_, k in zip(lc.series, (NUIT, SAFRAN)): z_.graphicalProperties.line.solidFill = k; z_.graphicalProperties.line.width = 28000; z_.smooth = False
    sem.add_chart(lc, "K5")
    # Tableau de bord ; colonnes N à Q : rangs, cachées
    tete(tab, F[1], t["tab_aide"], 6); largeurs(tab, [38, 20, 18, 20, 22, 18]); K = t["tab"]; M, Fv = C("M"), C("F")
    vals = [(f'=COUNTIF({C("A")},"?*")', "0"), (f'=IF(SUMPRODUCT(N(+SUM({M})))=0,"",SUMPRODUCT(({C("G")}<>"")*1,{Fv},N("x")+1*({C("A")}<>"")))', "0.0%")]
    for i in range(NP):
        r, p = D0 + i, D0 + i; m = q(4)
        tab.cell(r, 14, f'=IF({m}G{p}="",0,{m}G{p}*N({m}F{p}))'); tab.cell(r, 15, f'=IF({m}G{p}="",0,{m}H{p}*N({m}F{p}))')
        tab.cell(r, 16, f'=IF(N({m}J{p})>{BUT},(N({m}K{p})-{m}D{p})/(1+IF(ISNUMBER({m}E{p}),{m}E{p},{TVA}))*N({m}F{p})+ROW()/1000000,0)'); tab.cell(r, 17, f'=IF(N({m}M{p})>0,{m}M{p}+ROW()/1000000,0)')
    for k in "NOPQ": tab.column_dimensions[k].hidden = True
    vals = [(f'=COUNTIF({C("A")},"?*")', "0"), (f'=IF(SUM(O{D0}:O{FP})=0,"",SUM(N{D0}:N{FP})/SUM(O{D0}:O{FP}))', "0.0%"), (f"=SUM({M})", ent), (f'=COUNTIF({C("L")},"{t["avis"][3]}")', "0"), (f'=IFERROR(LOOKUP(2,1/ISNUMBER({q(8)}$G${D0}:$G${D0+52}),{q(8)}$G${D0}:$G${D0+52}),"")', "0.0%"), (f'=COUNTIF({C("L")},"{t["avis"][0]}")', "0")]
    for i, (n, (v, f)) in enumerate(zip(K, vals)):
        c = tab.cell(5, i + 1, n); c.font = Font(name="Calibri", size=11, color=GRIS); c.fill = PatternFill("solid", fgColor=PAPIER); c.alignment = Alignment(wrap_text=True, vertical="center")
        c = tab.cell(6, i + 1, v); c.number_format = f; c.font = Font(name="Calibri", size=22, bold=True, color=NUIT); c.fill = PatternFill("solid", fgColor=PAPIER); c.alignment = Alignment(horizontal="left")
    tab.row_dimensions[5].height = 34; tab.row_dimensions[6].height = 36
    def titre(r, x): tab.cell(r, 1, x).font = Font(name="Calibri", size=15, bold=True, color=NUIT); tab.row_dimensions[r].height = 26
    titre(8, t["tab_corr"]); entetes(tab, 9, t["c_corr"]); titre(16, t["tab_best"]); entetes(tab, 17, t["c_best"])
    for i in range(5):
        r = 10 + i; ligne = f"MATCH(LARGE($P${D0}:$P${FP},{i+1}),$P${D0}:$P${FP},0)"; a = f"LARGE($P${D0}:$P${FP},{i+1})<=0"
        for c, (k, f) in enumerate((("A", None), ("J", "0.0%"), ("D", eur), ("K", eur))): case(tab, r, c + 1, f'=IF({a},"",INDEX({C(k)},{ligne}))', f, gras=c in (0, 3))
        case(tab, r, 5, f'=IF({a},"",LARGE($P${D0}:$P${FP},{i+1}))', ent, gras=True)
        r = 18 + i; a = f"LARGE($Q${D0}:$Q${FP},{i+1})<=0"; case(tab, r, 1, f'=IF({a},"",INDEX({C("A")},MATCH(LARGE($Q${D0}:$Q${FP},{i+1}),$Q${D0}:$Q${FP},0)))', gras=True); case(tab, r, 2, f'=IF({a},"",LARGE($Q${D0}:$Q${FP},{i+1}))', ent, gras=True)
    bc = BarChart(); bc.type = "bar"; bc.title = t["tab_g"]; bc.height, bc.width = 7, 14.2; bc.add_data(Reference(tab, min_col=2, min_row=18, max_row=22)); bc.set_categories(Reference(tab, min_col=1, min_row=18, max_row=22)); bc.legend = None; bc.gapWidth = 45; bc.y_axis.delete = True; bc.x_axis.delete = False; bc.x_axis.scaling.orientation = "maxMin"; bc.y_axis.number_format = ent; bc.series[0].graphicalProperties.solidFill = NUIT; bc.y_axis.majorGridlines = None
    tab.add_chart(bc, "C16"); tab.page_setup.fitToHeight = 1
    for s, f in ((ing, "B6"), (rec, "A6"), (car, "B6"), (dec, "B6"), (alr, "B6"), (sem, "B6")): s.freeze_panes = f; s.print_title_rows = "5:5"
    for s, h0, r0 in [(x, 5, 6) for x in S[2:]] + [(sim, s0 - 1, s0), (tab, 9, 10), (tab, 17, 18)]:   # titres alignés comme leurs chiffres
        for c in range(2, 14):
            k = s.cell(h0, c)
            if not k.value or k.alignment.text_rotation: continue
            if s.cell(r0, c).number_format != "General": k.alignment = Alignment(wrap_text=True, vertical="center", horizontal="right")
            else:
                k.alignment = Alignment(wrap_text=True, vertical="center", indent=1)
                for r in range(r0, (5 if s is tab else NR if s is rec else NI if s is ing else NP) + r0): s.cell(r, c).alignment = Alignment(indent=1)
    for s in S: s.protection.sheet = True; s.protection.formatColumns = False; s.protection.formatRows = False; s.protection.sort = False; s.protection.autoFilter = False
    w.properties.title, w.properties.creator = t["nom"], "MAKCISS CAPITAL"; w.calculation.fullCalcOnLoad = True; w.save(chemin); return R

def figer(chemin):
    """Écrit les résultats déjà calculés dans le fichier : l'aperçu d'un téléphone, qui ne calcule pas, les montre aussi."""
    import re, zipfile, subprocess, tempfile, shutil
    from xml.sax.saxutils import escape
    from openpyxl import load_workbook
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", d, chemin], check=True, capture_output=True, timeout=240)
        w = load_workbook(os.path.join(d, os.path.basename(chemin)), data_only=True); neuf = os.path.join(d, "neuf.xlsx")
        with zipfile.ZipFile(chemin) as a, zipfile.ZipFile(neuf, "w", zipfile.ZIP_DEFLATED) as b:
            for i in a.infolist():
                x = a.read(i.filename); m = re.fullmatch(r"xl/worksheets/sheet(\d+)\.xml", i.filename)
                if m:
                    s = w.worksheets[int(m[1]) - 1]
                    def mettre(k):
                        v = s[k[1]].value; at = re.sub(r' t="[^"]*"', "", k[2])
                        if isinstance(v, (int, float)): return f'<c r="{k[1]}"{at}>{k[3]}<v>{v!r}</v></c>'
                        return f'<c r="{k[1]}"{at} t="str">{k[3]}<v>{escape(str(v or ""))}</v></c>'
                    x = re.sub(r'<c r="([A-Z]+\d+)"([^>]*)>(<f>.*?</f>)<v\s*/?>(?:</v>)?</c>', mettre, x.decode()).encode()
                b.writestr(i.filename, x)
        shutil.copy(neuf, chemin)

def nom_fichier(lg, rempli): return T[lg]["fichier"] + "-" + T[lg]["ex" if rempli else "vide"] + ".xlsx"
if __name__ == "__main__":
    d = sys.argv[1] if len(sys.argv) > 1 else "sortie"; os.makedirs(d, exist_ok=True)
    for lg in T:
        for rempli in (True, False): f = os.path.join(d, nom_fichier(lg, rempli)); fabriquer(lg, rempli, f); figer(f); print(nom_fichier(lg, rempli))
