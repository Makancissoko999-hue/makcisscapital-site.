// Ce qu'un programme peut vérifier, il le vérifie : l'IA n'est pas crue sur parole.
// Trouvé le 01/01/2027 : « protégez-vous contre les maladies » pour un jus, « notre soupe » pour un produit d'une autre marque, des prix faux. Interdit et dangereux.
const INTERDITS = [
  [/immunit|maladi|guéri|soign(?:e|er|ez) (?:vos|votre|les)|maigri|minceur|perte de poids|perdre du poids|perdez|brûle|détox|cancer|diab[eè]t|tension artérielle/iu, "Aucune promesse de santé"],
  [/(?<!\p{L})(?:saine?s?|santé|bien[- ]?[êe]tre\p{L}*|équilibrée?s?|rajeuni\p{L}*|anti-?âge|anti-?rides|miracle|💉)(?!\p{L})/iu, "Aucune promesse de santé ou de jeunesse"],
  [/(?<!\p{L})(?:notre|nos)(?!\p{L})(?! (?:site|page|partenaire)(?!\p{L}))/iu, "Le produit n'est pas à nous : n'écris pas « notre » ni « nos »"],
  [/commission/iu, "Ne parle pas de commission dans l'accroche"],
  [/(?<!\p{L})secrets?(?!\p{L})/iu, "N'écris pas « secret »"],
  [/de confiance|garanti|(?<!\p{L})meilleure?s?(?!\p{L})|recette du succès|livraison (?:rapide|gratuite|offerte|express)|corps parfait|n° ?1|numéro (?:1|un)(?!\p{L})/iu, "Aucune affirmation sans preuve"],
  [/prix (?:spécial|comp[ée]titif|cassé|bas|imbattable)|promo|réduction|économis|dernières pièces|stock limité|offre limitée/iu, "Aucune promotion qui n'est pas dans la fiche"]];
const nombres = (t) => (String(t).match(/\d+(?:[.,]\d+)?/g) || []).map((n) => String(Number(n.replace(",", "."))));
export function fautePub(texte, fiche) {
  const t = String(texte || "").trim(); if (t.length < 25) return "Texte vide ou trop court";
  // Le nom du produit et celui de la marque ne sont pas des promesses : on les met de côté
  let libre = t; for (const nom of [fiche.titre, fiche.partenaire]) if (nom) libre = libre.split(nom).join(" ");
  libre = libre.replace(/#?LR ?Health\p{L}*/giu, " ").replace(/(\p{Ll})(?=\p{Lu})/gu, "$1 "); // « #CheveuxSains » se lit « Cheveux Sains »
  const f = INTERDITS.find(([r]) => r.test(libre)); if (f) return f[1];
  const source = nombres([fiche.titre, fiche.description, fiche.prix].join(" ")), faux = nombres(libre).find((n) => !source.includes(n));
  return faux ? "Chiffre absent de la fiche : " + faux : null;
}
// Les mots-clés : sans virgule, sans doublon, sans petit mot vide (« de », « pour »), huit au plus
export const motsCles = (t, fiche) => [...new Map(String(t || "").split(/[\s,;]+/).map((h) => h.replace(/^#+|[.!]+$/g, "")).filter((h) => h.length > 3 && !/^(pour|avec|dans|sans|votre|vous|cette|plus)$/i.test(h) && !fautePub("#".repeat(25) + " " + h, fiche)).map((h) => [h.toLowerCase(), "#" + h])).values()].slice(0, 8).join(" ");
// Les mots-clés sont déjà écrits à la fin : on les retire du texte pour ne pas les lire deux fois
export const sansMotsCles = (t) => String(t).replace(/[ \t]*#[\p{L}\p{N}_]+/gu, "").replace(/[ \t]+$/gmu, "").replace(/\n{3,}/g, "\n\n").trim();
// Si l'IA échoue deux fois, un texte simple et vrai vaut mieux qu'un beau texte faux
export const textePropre = (f) => `${f.titre}\n${f.prix != null ? `Prix : ${String(Number(f.prix).toFixed(2)).replace(".", ",")} ${f.devise || "EUR"}.\n` : ""}En vente chez ${f.partenaire || "un partenaire"}. Tous les détails sont sur la page.`;
// La partie écrite par l'IA, sans le lien ni la mention légale
export const partieLibre = (t) => String(t).replace(/^Publicité · .*$/gmu, "").replace(/^Commander ici : .*$/gmu, "").replace(/^Visuel à joindre : .*$/gmu, "").trim();
