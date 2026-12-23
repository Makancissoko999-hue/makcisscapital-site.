import { octets } from "./octets.js";
// Fabrique de contenus MAKCISS : chaque jour, l'IA prépare des « kits » (4 scènes en images + légende)
// sur les fonctions qui marchent VRAIMENT dans l'application. Les textes à l'écran sont écrits à la main
// (jamais une promesse inventée) ; l'IA dessine les images et varie la légende.
// Le montage en vidéo est fait ensuite par GitHub (scripts/usine_videos.py). Rien n'est publié sans le fondateur.

export const SUJETS = [
  {id: "inscription", titre: "Inscription gratuite en 1 minute", lien: "app.html#inscription", icone: "📝",
    scenes: [["Ouvrez makcisscapital.com", "a young man opening a website on his smartphone at a bus stop, morning light, city street"],
      ["Choisissez : j’achète, je vends ou je livre", "close-up of a thumb tapping a big button on a smartphone screen, soft focus background"],
      ["Votre nom, votre email, c’est tout", "hands typing on a smartphone keyboard at a cafe table, warm natural light"],
      ["Bienvenue sur le marché du monde", "a smiling woman holding her phone in a busy colourful market, golden hour"]]},
  {id: "panier", titre: "Plusieurs produits, une seule commande", lien: "app.html#catalogue", icone: "🛒",
    scenes: [["Ajoutez un produit au panier", "close-up of a finger tapping an add to cart button on a smartphone, bright kitchen"],
      ["Puis un autre, chez un autre vendeur", "assorted products laid out on a wooden table, fabrics spices and a phone, top view"],
      ["Touchez « Commander tout »", "a young woman confirming an order on her smartphone sitting on a sofa, cosy light"],
      ["Chaque vendeur prépare son colis", "two parcels being taped and labelled in a small shop, hands only, warm light"]]},
  {id: "acheter", titre: "Acheter en 4 gestes", lien: "app.html#inscription", icone: "🛒",
    scenes: [["Cherchez votre produit", "a smiling young african woman browsing products on her smartphone in a bright modern market"],
      ["Écrivez au vendeur", "close-up of hands typing a chat message on a smartphone, warm light, market stalls blurred behind"],
      ["Payez le vendeur directement", "mobile money payment on a smartphone at a colourful market stall, hands only"],
      ["Recevez votre colis", "delivery courier handing a parcel to a happy customer at a front door, sunny street"]]},
  {id: "vendre", titre: "Votre boutique dans votre téléphone", lien: "app.html#inscription-vendeur", icone: "🏪",
    scenes: [["Photographiez votre produit", "seller photographing colourful sneakers with a smartphone on a clean table, soft daylight"],
      ["Mettez votre prix", "small shop owner smiling behind a counter full of neatly arranged products"],
      ["Les acheteurs vous écrivent", "smartphone on a shop counter with message notifications glowing, cozy boutique background"],
      ["Inscription gratuite", "proud entrepreneur standing in front of a small modern shop, golden hour light"]]},
  {id: "suivi", titre: "Suivez votre colis", lien: "app.html#commandes", icone: "📦",
    scenes: [["Commande validée", "neatly packed cardboard parcel on a table with tape, warm studio light"],
      ["Le vendeur confirme par téléphone", "shopkeeper calling a customer on a phone while holding a parcel"],
      ["Le livreur est en route", "delivery rider on a motorbike with a parcel box riding through a lively city street"],
      ["Livré, confirmé par photo", "courier taking a photo of a delivered parcel at a doorstep with a smartphone"]]},
  {id: "livreur", titre: "Devenez livreur MAKCISS", lien: "livrer.html", icone: "🛵",
    scenes: [["Inscrivez-vous gratuitement", "young delivery rider smiling next to his motorbike, city background, morning light"],
      ["Livrez près de chez vous", "bicycle courier with a delivery bag riding along a sunny neighbourhood street"],
      ["Partagez votre position", "smartphone mounted on a motorbike handlebar showing a map, blurred road"],
      ["Confirmez chaque livraison", "courier handing over a parcel and both people smiling, doorstep"]]},
  {id: "paiement", titre: "Votre argent va droit au vendeur", lien: "app.html#portefeuille", icone: "💸",
    scenes: [["Vous payez le vendeur directement", "customer paying with a smartphone at a market stall, hands and phone in focus"],
      ["Le vendeur confirme la réception", "seller checking his smartphone and nodding with satisfaction in his shop"],
      ["Un reçu pour chaque paiement", "printed receipt next to a smartphone on a wooden table, clean composition"],
      ["MAKCISS ne garde jamais votre argent", "calm confident businesswoman holding a smartphone, bright office"]]},
  {id: "verifies", titre: "Des vendeurs vérifiés", lien: "app.html#inscription", icone: "🛡️",
    scenes: [["Pièce d'identité contrôlée", "identity card lying next to a smartphone on a desk, shallow depth of field, no readable text"],
      ["Selfie de contrôle", "person holding a smartphone at arm's length taking a selfie in a bright room"],
      ["Validé par MAKCISS", "green check mark shaped light reflection on a glass shop window, abstract, no letters"],
      ["Achetez en confiance", "happy family shopping together and looking at a smartphone"]]},
  {id: "cherche", titre: "Dites ce que vous cherchez", lien: "app.html#demandes", icone: "🔎",
    scenes: [["Écrivez ce que vous cherchez", "person typing on a smartphone sitting in a cafe, warm tones"],
      ["Les vendeurs sont prévenus", "several shop owners in different shops looking at their phones"],
      ["Ils vous répondent", "smartphone on a table with incoming messages light glow, cosy setting"],
      ["Vous choisissez le meilleur", "smiling customer comparing two products in her hands in a shop"]]},
  {id: "fournisseurs", titre: "Fournisseurs : trouvez des acheteurs", lien: "app.html#inscription-vendeur", icone: "🏭",
    scenes: [["Nos radars lisent les achats publics", "stack of official documents and a laptop on a desk, soft light, no readable text"],
      ["On trouve ceux qui vous concernent", "warehouse full of pallets and boxes, clean industrial lighting"],
      ["On vous met en relation", "two business people shaking hands in a modern warehouse"],
      ["Vous vendez en grande quantité", "forklift loading pallets onto a truck at a loading dock"]]},
  {id: "maxistv", titre: "MAKCISS TV : le marché en vidéo", lien: "tv.html", icone: "📺",
    scenes: [["Le marché du monde en vidéo", "friends laughing while watching a vertical video on a smartphone together"],
      ["Des produits de partout", "flat lay of colourful products from different countries on a table"],
      ["Avec la musique", "headphones resting on a smartphone, vibrant neon light"],
      ["Regardez, partagez, achetez", "young man sharing a video from his smartphone with a friend outdoors"]]},
  {id: "pub", titre: "Faites votre publicité", lien: "app.html#vendre", icone: "📣",
    scenes: [["L'IA écrit vos textes de pub", "laptop and smartphone on a creative desk with plants, bright and modern"],
      ["Elle prépare vos images", "beautiful product photo setup with lights around a handbag"],
      ["Partagez sur TikTok et WhatsApp", "hand holding a smartphone ready to share, colourful background"],
      ["Plus de clients pour vous", "busy happy shop with customers at the counter"]]},
  {id: "inviter", titre: "Invitez vos proches", lien: "app.html#profil", icone: "🤝",
    scenes: [["Votre lien d'invitation", "two friends looking at one smartphone and smiling, outdoor terrace"],
      ["Envoyez-le sur WhatsApp", "hand sending a message on a smartphone, soft bokeh lights"],
      ["Ils s'inscrivent gratuitement", "group of young entrepreneurs celebrating together in a co-working space"],
      ["Vous êtes prévenu à chaque inscription", "notification glow on a smartphone resting on a desk, evening light"]]},
  {id: "langues", titre: "En français, en espagnol, en anglais", lien: "app.html", icone: "🌍",
    scenes: [["L'application parle votre langue", "people from different countries smiling and holding smartphones"],
      ["Français", "street market in a french-speaking west african city, colourful and lively"],
      ["Español", "sunny spanish street with small shops and orange trees"],
      ["English", "busy london style shopping street with red buses blurred"]]},
];

const PREFIXE = "usine1:";
const MAX_KITS_JOUR = 2;
const GARDER = 20;
const STYLE = ", photorealistic, vibrant natural colours, sharp focus, vertical composition, no text, no letters, no words, no logos, no watermark";

async function liste(env) { return JSON.parse((await env.EXEMPLES.get(PREFIXE + "liste")) || "[]"); }
async function ecrireListe(env, l) { await env.EXEMPLES.put(PREFIXE + "liste", JSON.stringify(l)); }

// Un pas par passage du cron (toutes les 10 minutes) : soit on ouvre un kit, soit on dessine 2 images.
export async function avancerUsine(env, ecrire) {
  const l = await liste(env);
  const enCours = l.find((k) => !k.pret);
  const jour = new Date().toISOString().slice(0, 10);
  if (enCours) {
    let faites = 0;
    for (let n = 0; n < enCours.scenes.length && faites < 4; n++) {
      if (enCours.scenes[n].ok) continue;
      const r = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {prompt: enCours.scenes[n].prompt + STYLE, steps: 6});
      const b64 = String(r?.image || "");
      if (!b64) continue;
      await env.EXEMPLES.put(PREFIXE + "img:" + enCours.id + ":" + n, octets(b64), {metadata: {type: "image/jpeg"}});
      enCours.scenes[n].ok = true; faites++;
    }
    if (enCours.scenes.every((s) => s.ok)) enCours.pret = true;
    await ecrireListe(env, l);
    return "kit " + enCours.id + " : " + enCours.scenes.filter((s) => s.ok).length + "/4 image(s)";
  }
  const duJour = l.filter((k) => k.cree.slice(0, 10) === jour).length;
  if (duJour >= MAX_KITS_JOUR) return "kits du jour faits";
  // Sujet suivant dans l'ordre : chaque fonction passe à son tour.
  const tour = parseInt((await env.EXEMPLES.get(PREFIXE + "tour")) || "0", 10);
  const s = SUJETS[tour % SUJETS.length];
  await env.EXEMPLES.put(PREFIXE + "tour", String(tour + 1));
  const faits = s.scenes.map((x) => x[0]).join(" ; ");
  let legende = s.titre + " — " + faits + ". Inscription gratuite sur makcisscapital.com", hashtags = "#MAKCISS #MAKCISSTV #commerce #marché #entrepreneur #afrique #espagne #vendre #acheter #livraison";
  try {
    const t = await ecrire(env, "Tu écris des légendes courtes pour TikTok, Instagram et WhatsApp, en français simple. Tu n'inventes AUCUNE fonction, aucun chiffre, aucun prix, aucune promesse : seulement les faits donnés.",
      `Sujet : ${s.titre}\nFaits (les seuls autorisés) : ${faits}\nSite : makcisscapital.com\nRéponds en JSON : {"legende": "2 à 3 phrases avec 2 emojis au plus, finir par makcisscapital.com", "hashtags": "8 hashtags séparés par des espaces"}`, 400);
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    const j = JSON.parse(t.slice(a, b + 1));
    if (j.legende && String(j.legende).length <= 280) legende = String(j.legende);
    if (j.hashtags) hashtags = String(j.hashtags).slice(0, 200);
  } catch (e) { /* légende de secours, écrite à la main */ }
  const kit = {id: s.id + "-" + Date.now().toString(36), sujet: s.id, titre: s.titre, icone: s.icone, lien: s.lien, legende, hashtags, cree: new Date().toISOString(), pret: false,
    scenes: s.scenes.map(([texte, prompt]) => ({texte, prompt, ok: false}))};
  l.unshift(kit);
  // On ne garde que les derniers kits (et leurs images)
  for (const vieux of l.splice(GARDER)) for (let n = 0; n < 4; n++) await env.EXEMPLES.delete(PREFIXE + "img:" + vieux.id + ":" + n);
  await ecrireListe(env, l);
  return "nouveau kit " + kit.id;
}

export async function apiKits(req, env) {
  const l = (await liste(env)).filter((k) => k.pret).map((k) => ({id: k.id, sujet: k.sujet, titre: k.titre, icone: k.icone, lien: k.lien, legende: k.legende, hashtags: k.hashtags, cree: k.cree,
    scenes: k.scenes.map((s, n) => ({texte: s.texte, image: "/api/kit-img/" + k.id + "/" + n + ".jpg"}))}));
  return new Response(JSON.stringify({kits: l}), {headers: {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*"}});
}

export async function imageKit(env, id, n) {
  const {value, metadata} = await env.EXEMPLES.getWithMetadata(PREFIXE + "img:" + id + ":" + n, {type: "arrayBuffer"});
  if (!value) return new Response("Introuvable", {status: 404});
  return new Response(value, {headers: {"Content-Type": metadata?.type || "image/jpeg", "Cache-Control": "public, max-age=604800, immutable", "Access-Control-Allow-Origin": "*"}});
}
