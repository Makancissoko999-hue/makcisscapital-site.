// node tests/controle-agents.mjs x  — les vraies fautes du 01/01/2027 doivent être refusées, les bons travaux doivent passer
process.argv[2] = "x";
const { verifier, sansMotCommun } = await import("../scripts/maisons.mjs"), { fautePub, motsCles, partieLibre, sansMotsCles, textePropre } = await import("../supabase/functions/annonceur-affilies/controle.js");
let n = 0, ko = 0; const test = (nom, vrai) => { n++; if (!vrai) { ko++; console.log("FAUTE :", nom); } };
const M = (titre, acheteur, fr, es, en) => verifier("radar", { titre, acheteur }, { fr, es, en, pour_qui: "Vendeur ou fabricant.", mots: ["a", "b"] });
const B = (t) => "Allemagne – Bennes à ordures – " + t;
for (const [t, a, f, e, g] of [
  [B("Seitenlader-Abfallsammelfahrzeug"), "", "Bennes à ordures pour collecte.", "Contenedores de basura.", "Waste bins for collection."],
  [B("Elektrisches Müllsammelfahrzeug"), "", "Camion-poubelle électrique.", "Contenedor eléctrico.", "Electric garbage truck."],
  ["Lituanie – Mobilier – Baldai 159 kv. 2 k.", "", "Chaises de bureau pour une mairie.", "Sillas de oficina para un ayuntamiento.", "Office chairs for a town hall."],
  ["Roumanie – Produits alimentaires – Alimente", "", "Produits alimentaires pour une mairie.", "Productos alimenticios.", "Food products for a town hall."],
  ["Roumanie – Pain – Acord-cadru", "Liceul Teoretic", "Pain pour un hôpital.", "Pan para un hospital.", "Bread for a hospital."]]) test("à refuser : " + f, M(t, a, f, e, g));
for (const [t, a, f, e, g] of [
  [B("Seitenlader-Abfallsammelfahrzeug"), "", "Camion-poubelle à chargement latéral.", "Camión de basura de carga lateral.", "Side-loading garbage truck."],
  ["Grèce – Bennes à déchets – ΚΑΔΩΝ ΑΠΟΡΡΙΜΜΑΤΩΝ", "ΔΗΜΟΣ ΑΘΗΝΑΙΩΝ", "Poubelles pour une mairie.", "Contenedores para un ayuntamiento.", "Bins for a town hall."],
  ["Allemagne – Mobilier de bureau – Büromobiliar", "Stadt Rosenheim", "Mobilier de bureau pour une mairie.", "Mobiliario de oficina para un ayuntamiento.", "Office furniture for a town hall."],
  ["Pologne – Sièges – Dostawa krzeseł biurowych dla urzędu miasta", "", "Chaises de bureau pour une mairie.", "Sillas de oficina para un ayuntamiento.", "Office chairs for a town hall."],
  ["Norvège – Viande – Fresh meat products", "Moss kommune", "Viande fraîche pour une mairie.", "Carne fresca para un ayuntamiento.", "Fresh meat for a town hall."],
  ["Pologne – Mobilier – Dostawa mebli", "IV Szpital", "Mobilier pour un hôpital.", "Mobiliario para un hospital.", "Furniture for a hospital."],
  ["Allemagne – Café – Kaffeegranulat", "Landeskrankenhaus", "Café soluble pour un hôpital.", "Café soluble para un hospital.", "Instant coffee for a hospital."]]) { const r = M(t, a, f, e, g); test("à accepter : " + f + " → " + r, r === null); }
test("imprimantes ≠ chaussures", sansMotCommun({ fr: "Chaussures pour une mairie." }, { titre: "Allemagne – Machines à imprimer – Hochleistung" }));
test("même mot", !sansMotCommun({ fr: "Pain et viennoiseries." }, { titre: "France – Pain – FOURNITURE DE PAIN" }));
const F = { titre: "LR Figuactiv Sopa Yummy Veggie", description: "Sopa de verduras. Se prepara en 5 minutos.", prix: 47.99, devise: "EUR", partenaire: "LR Health & Beauty" };
for (const t of ["Découvrez notre soupe aux légumes préférée ! Prête en 5 minutes.", "Boostez votre système immunitaire et protégez-vous contre les maladies.", "Découvrez le secret de la beauté avec ce produit !", "Une boisson délicieuse et équilibrée, prête en 5 minutes.", "Découvrez le bien-être avec cette boisson aux légumes.", "Achetez et profitez de notre commission dès maintenant.", "Simbye, le partenaire de confiance de vos voyages.", "Une bonne soupe aux légumes pour 39,99 € seulement.", "Une bonne soupe aux légumes, riche et saine pour vous.", "Profitez de son prix spécial, soupe prête en 5 minutes."]) test("pub à refuser : " + t, fautePub(t, F));
for (const t of ["Une soupe aux légumes prête en 5 minutes. 🍲 47,99 € chez LR Health & Beauty.", "Pas le temps de cuisiner ? LR Figuactiv Sopa Yummy Veggie se prépare en 5 minutes.", "Tous les détails sont sur notre site. Une soupe aux légumes, chaude et rapide.", textePropre(F)]) test("pub à accepter : " + t + " → " + fautePub(t, F), !fautePub(t, F));
test("mot-clé collé : santé", !!fautePub("Un shampooing doux pour les cheveux fins #CheveuxSains", F));
test("mot-clé collé : bien-être", motsCles("#BienEtre #PrixCompetitif #CheveuxFins", F) === "#CheveuxFins");
test("mots-clés retirés du texte", sansMotsCles("Partez tranquille ! 🌍 #eSIM #Voyage\n\nPrêt ? #Go") === "Partez tranquille ! 🌍\n\nPrêt ?");
test("livraison rapide", !!fautePub("Achetez en ligne maintenant et profitez de la livraison rapide", F));
test("corps parfait", !!fautePub("Profitez de la crème pour un corps parfait chaque jour", F));
test("recette du succès", !!fautePub("Découvrez la recette du succès pour un teint uni et mat", F));
test("mots-clés", motsCles("#Soupe, #soupe #de #pour #Santé #BienEtre #Légumes", F) === "#soupe #Légumes");
test("partie libre", partieLibre("Publicité · lien partenaire (X)\n\nBonjour\n\nCommander ici : https://a.b/12\n\nVisuel à joindre : z9.jpg") === "Bonjour");
console.log(n + " contrôles, " + ko + " faute(s)"); process.exit(ko ? 1 : 0);
