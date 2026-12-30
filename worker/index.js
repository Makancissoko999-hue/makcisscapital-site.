// Moteur IA de MAKCISS CAPITAL, qui tourne dans le compte Cloudflare du fondateur.
// Gratuit : Workers AI (10 000 « neurones » offerts par jour). AUCUNE clé : l'IA est reliée directement au programme (binding « AI »).
// Sécurité : chaque demande porte le jeton de connexion du membre. Notre base (fonction ia_reserver) vérifie tout :
// compte actif, produit à soi, fondateur + double protection pour les messages, quotas et plafond du site.
// Les images sont rangées dans le dossier du membre, avec son propre jeton (règles de stockage de la base).
// Tout le reste du site est servi tel quel (fichiers statiques).

import { avancerUsine, apiKits, imageKit } from "./usine.js";
import { octets } from "./octets.js";
import { apiTraduireLot, apiTraduirePublic } from "./traduire.js";
import { apiComprendre } from "./comprendre.js";
import { apiJuger } from "./juger.js";
import { apiAssistant } from "./assistant.js";
import { apiPilote } from "./pilote.js";
import { apiLibre } from "./libre.js";
import { creerImage } from "./creer.js";
import { lirePhoto } from "./lire-photo.js";
import { apiWhatsApp } from "./whatsapp.js";
import { enrichirActus, apiActus, imageActu } from "./actus.js";

const SB = "https://enwpmycfpbuavyvihiov.supabase.co";
const CLE_PUBLIQUE = "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei"; // clé publique (déjà visible dans le site)
const ORIGINES = ["https://makcisscapital.com", "https://www.makcisscapital.com", "https://makcisscapital-site.makancissoko999.workers.dev"];
// Modèles de texte, du premier choix au secours : si Cloudflare en retire un, le suivant prend le relais tout seul.
const MODELES_TEXTE = ["@cf/google/gemma-4-26b-a4b-it", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
const MODELE_TEXTE = MODELES_TEXTE[0];
const MODELE_IMAGE = "@cf/black-forest-labs/flux-1-schnell";
const LANGUES = { fr: "français", es: "espagnol", en: "anglais" };

function cors(req) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINES.includes(o) ? o : ORIGINES[0],
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req, d, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8" } });

async function rpc(jeton, nom, args) {
  const r = await fetch(`${SB}/rest/v1/rpc/${nom}`, {
    method: "POST",
    headers: { apikey: CLE_PUBLIQUE, Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!r.ok) return { erreur: "Connexion requise", code: r.status === 401 ? 401 : 502 };
  return r.json();
}

// Budget du quota gratuit (10 000 neurones par jour, remis à zéro à 0 h UTC) : chaque appel à l'IA est compté (estimation).
// Les travaux de fond (galerie, vidéos, actualités) s'arrêtent dès 6 000 : le reste est gardé pour les membres (assistant, traduction, aide à la vente).
// L'Analyste d'entreprises a sa propre réserve : comprendre un vendeur passe avant une vidéo de plus.
// Le 30/12/2026, les agents avaient tout pris à 15 h et la photo du premier client a été refusée : les clients ont maintenant leur part, que les agents ne touchent jamais.
const RESERVE_CLIENTS = 4000, PART_AGENTS = 10000 - RESERVE_CLIENTS;
const estPlein = (e) => /4006|daily free allocation/i.test(String(e?.message || e));
const BUDGET_FOND = 3500, BUDGET_ANALYSTE = 2500, PLAFOND_JOUR = PART_AGENTS, BUDGET_TRAD = 1500, BUDGET_LOT = 1500, BUDGET_JUGE = 1800;
const USAGES = ['fond', 'analyste', 'veille', 'trad', 'lot', 'assistant', 'pilote', 'whatsapp', 'ia', 'controle', 'autre'];
function coutEstime(modele, entree) {
  if (/flux-2/.test(modele)) return 115; // une image de 1024 points, avec ou sans photo de départ
  if (/flux/.test(modele)) return 10 + 8 * (entree?.steps || 4); // une image : ~42 à 58
  if (entree?.messages?.some?.((m) => Array.isArray(m.content) && m.content.some((c) => c.image_url))) return Math.ceil(50 + (entree?.max_tokens || 600) * 0.05); // une photo compte pour elle-même, pas pour la longueur de son code
  const lu = JSON.stringify(entree?.messages || entree?.prompt || "").length / 4; // jetons lus (environ)
  return Math.ceil(lu * 0.03 + (entree?.max_tokens || 600) * 0.2);
}
async function compterBudget(env, cout, fond, quoi = 'autre') {
  const cle = "budget:" + new Date().toISOString().slice(0, 10);
  const deja = Number(await env.EXEMPLES.get(cle)) || 0;
  // Compteur par usage : on sait toujours qui consomme la ration du jour
  const cq = cle + ":u:" + quoi, parQuoi = Number(await env.EXEMPLES.get(cq)) || 0;
  if (/^(lot|trad|controle)$/.test(quoi) && deja + cout > PART_AGENTS) throw new Error("part des agents atteinte aujourd’hui (" + deja + ") : le reste est gardé pour les clients");
  if (quoi === 'lot' && parQuoi + cout > BUDGET_LOT) throw new Error("ration de traduction des agents atteinte aujourd’hui (" + parQuoi + ") : les titres restent dans leur langue d’origine");
  if (quoi === 'trad' && parQuoi + cout > BUDGET_TRAD) throw new Error("ration de traduction atteinte aujourd’hui (" + parQuoi + ") : le texte reste dans sa langue d’origine");
  if (quoi === 'controle' && parQuoi + cout > BUDGET_JUGE) throw new Error("ration du Juge atteinte aujourd’hui (" + parQuoi + ") : il reprend demain");
  await env.EXEMPLES.put(cq, String(parQuoi + cout), { expirationTtl: 172800 });
  if (fond === "analyste") {
    const ca = cle + ":analyste", pris = Number(await env.EXEMPLES.get(ca)) || 0;
    if (pris + cout > BUDGET_ANALYSTE || deja + cout > PLAFOND_JOUR) throw new Error("ration de l’Analyste atteinte aujourd’hui (" + pris + " sur " + BUDGET_ANALYSTE + ", total " + deja + ")");
    await env.EXEMPLES.put(ca, String(pris + cout), { expirationTtl: 172800 });
  } else if (fond && deja + cout > BUDGET_FOND) throw new Error("budget de fond atteint (" + deja + " neurones estimés) : le reste est gardé pour les membres");
  await env.EXEMPLES.put(cle, String(deja + cout), { expirationTtl: 172800 });
}
function avecBudget(env, fond, quoi) {
  quoi = quoi || (fond === 'analyste' ? 'analyste' : fond ? 'fond' : 'autre');
  return { ...env, AI: { run: async (m, e, o) => { await compterBudget(env, coutEstime(m, e), fond, quoi); return env.AI.run(m, e, o); } } };
}

async function ecrire(env, systeme, demande, max = 900) {
  let derniere;
  for (const modele of MODELES_TEXTE) {
    try {
      // Jamais plus de 12 secondes par moteur : s'il traîne, on passe au suivant
      const r = await Promise.race([
        env.AI.run(modele, {
          messages: [{ role: "system", content: systeme }, { role: "user", content: demande }],
          max_tokens: Math.min(max, 1024),
        }),
        new Promise((_, non) => setTimeout(() => non(new Error("IA trop lente (" + modele + ")")), 12000)),
      ]);
      // Les modèles récents répondent soit en « response », soit au format « choices »
      const t = typeof r?.response === "string" ? r.response
        : (r?.choices?.[0]?.message?.content ?? (typeof r === "string" ? r : ""));
      if (String(t).trim()) return String(t).trim();
      derniere = new Error("Réponse vide");
    } catch (e) { derniere = e; }
  }
  throw derniere || new Error("IA indisponible");
}

function lireJSON(t) {
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Réponse de l’IA illisible, réessayez");
  return JSON.parse(t.slice(a, b + 1));
}

async function ia(req, env) {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (req.method !== "POST") return json(req, { erreur: "Méthode refusée" }, 405);
  const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jeton) return json(req, { erreur: "Connexion requise" }, 401);
  let corps = {};
  try { corps = await req.json(); } catch { return json(req, { erreur: "Demande illisible" }, 400); }
  const action = String(corps.action || "");
  if (action === "statut") return json(req, { texte: true, image: true, gratuit: true, moteur: "cloudflare" });

  const ok = await rpc(jeton, "ia_reserver", { p_action: action, p_produit: corps.produit_id || null });
  if (!ok || !ok.ok) return json(req, { erreur: ok?.erreur || "Refusé" }, ok?.code || 403);

  try {
    const p = ok.produit;
    if (action === "texte_pub") {
      const fiche = `Produit : ${p.titre}\nDescription : ${p.description}\nPrix : ${p.prix} ${p.devise} / ${p.unite}${p.prix_barre ? ` (au lieu de ${p.prix_barre})` : ""}\nCatégorie : ${p.categorie}\nLivraison : ${(p.pays_livraison || []).join(", ")}\nLien : https://makcisscapital.com/produit.html?id=${p.id}`;
      const langue = LANGUES[String(corps.langue || "fr")] || "français";
      const t = await ecrire(env,
        "Tu es le rédacteur publicitaire de MAKCISS CAPITAL, un marché mondial où l'on paie directement le vendeur vérifié et où la livraison est confirmée par photo. " +
        "Tu écris des textes courts, vivants et honnêtes : jamais de promesse que la fiche ne contient pas, jamais de faux avis, jamais de prix inventé. Réponds uniquement en JSON valide, sans aucun texte autour.",
        `Écris en ${langue} pour ce produit :\n${fiche}\n\nRéponds en JSON : {"tiktok": "texte TikTok/Instagram avec emojis, 4 à 6 lignes", "facebook": "texte Facebook plus complet avec le lien", "whatsapp": "message WhatsApp court avec le lien", "hashtags": "10 hashtags séparés par des espaces", "promptImage": "prompt détaillé en anglais pour une photo publicitaire réaliste du produit, sans texte ni logo", "promptVideo": "prompt détaillé en anglais pour une vidéo verticale de 10 secondes"}`,
        1024);
      return json(req, { resultat: lireJSON(t) });
    }
    if (action === "image_pub") {
      const consigne = `Professional advertising photo of: ${p.titre}. ${String(p.description).slice(0, 300)}. Realistic, bright natural light, clean modern background, product centered, no text, no logo, no brand names, no people's faces.`;
      const r = await env.AI.run(MODELE_IMAGE, { prompt: consigne, steps: 6 });
      const b64 = String(r?.image || "");
      if (!b64) throw new Error("Image vide, réessayez");
      const donnees = octets(b64);
      const chemin = `${ok.uid}/ia-${p.id}-${Date.now()}.jpg`;
      const up = await fetch(`${SB}/storage/v1/object/publicites/${chemin}`, {
        method: "POST",
        headers: { apikey: CLE_PUBLIQUE, Authorization: "Bearer " + jeton, "Content-Type": "image/jpeg" },
        body: donnees,
      });
      if (!up.ok) throw new Error("Rangement de l’image refusé (" + up.status + ")");
      return json(req, { resultat: { url: `${SB}/storage/v1/object/public/publicites/${chemin}`, chemin } });
    }
    // Aide aux membres : fiche produit, description de vidéo, image d'illustration (toujours marquée « IA »)
    if (action === "fiche_produit") {
      const langue = LANGUES[String(corps.langue || "fr")] || "français";
      const infos = `Nom : ${String(corps.titre || "").slice(0, 140)}\nCatégorie : ${String(corps.categorie || "").slice(0, 80)}\nCe que le vendeur a écrit : ${String(corps.notes || "").slice(0, 800)}`;
      const t = await ecrire(env,
        "Tu aides un vendeur de MAKCISS CAPITAL à présenter son produit. Tu écris clair, simple et honnête. Tu n'inventes JAMAIS de caractéristique, de chiffre, de marque, de garantie ni d'origine " +
        "qui ne soit pas dans les informations données : s'il manque une information utile, tu l'écris entre crochets, par exemple [poids à préciser]. Réponds uniquement en JSON valide.",
        `En ${langue}, à partir de ces informations :\n${infos}\n\nRéponds en JSON : {"titre": "titre court et clair, 70 caractères au plus", "description": "4 à 6 phrases : ce que c'est, à quoi ça sert, pour qui, conditionnement si connu"}`,
        700);
      const r = lireJSON(t);
      return json(req, { resultat: { titre: String(r.titre || "").slice(0, 140), description: String(r.description || "").slice(0, 1500) } });
    }
    if (action === "description_video") {
      const langue = LANGUES[String(corps.langue || "fr")] || "français";
      const t = await ecrire(env,
        "Tu écris la description d'une courte vidéo publiée sur MAKCISS TV, la chaîne du marché MAKCISS CAPITAL. Deux phrases au plus, vivantes et honnêtes, puis 4 hashtags. " +
        "Tu n'inventes ni prix, ni promesse, ni avis. Réponds seulement avec le texte, 280 caractères au plus.",
        `En ${langue}. Titre de la vidéo : ${String(corps.titre || "").slice(0, 100)}\nTexte déjà écrit : ${String(corps.texte || "").slice(0, 300)}`, 300);
      if (!t) throw new Error("Réponse vide, réessayez");
      return json(req, { resultat: t.trim().slice(0, 300) });
    }
    if (action === "image_produit") {
      const sujet = `${String(corps.titre || "").slice(0, 140)}. ${String(corps.description || "").slice(0, 300)}`;
      if (sujet.trim().length < 6) throw new Error("Écrivez d’abord le nom du produit");
      const r = await env.AI.run(MODELE_IMAGE, { prompt: `Professional product photo of: ${sujet}. Realistic, soft studio light, plain light background, product centered and sharp, natural colors, no text, no logo, no watermark.`, steps: 6 });
      const b64 = String(r?.image || "");
      if (!b64) throw new Error("Image vide, réessayez");
      const chemin = `${ok.uid}/ia-${Date.now()}.jpg`;
      const up = await fetch(`${SB}/storage/v1/object/produits/${chemin}`, {
        method: "POST", headers: { apikey: CLE_PUBLIQUE, Authorization: "Bearer " + jeton, "Content-Type": "image/jpeg" }, body: octets(b64),
      });
      if (!up.ok) throw new Error("Rangement de l’image refusé (" + up.status + ")");
      return json(req, { resultat: { url: `${SB}/storage/v1/object/public/produits/${chemin}`, chemin } });
    }
    // L'atelier d'images : une phrase, ou la photo du membre. Rien n'est rangé chez nous.
    if (action === "image_libre" || action === "image_modifiee") {
      const r = await creerImage(env, ecrire, action, corps);
      if (r.refus) { await rpc(jeton, "ia_rendre", { p_usage: ok.usage }); return json(req, { erreur: r.refus }, 400); }
      return json(req, { resultat: { image: r.image }, reste: ok.reste ?? null });
    }
    if (action === "lire_photo") {
      const r = await lirePhoto(env, corps);
      if (r.refus) { await rpc(jeton, "ia_rendre", { p_usage: ok.usage }); return json(req, { erreur: r.refus }, 400); }
      return json(req, { resultat: r, reste: ok.reste ?? null });
    }
    if (action === "message") {
      const texte = String(corps.texte || "").slice(0, 2000);
      const consigneM = String(corps.consigne || "plus clair, plus court et plus convaincant").slice(0, 200);
      const t = await ecrire(env,
        "Tu es le négociateur de MAKCISS CAPITAL, intermédiaire honnête entre acheteurs et vendeurs. Tu réécris un message sans jamais inventer de fait, de prix, de délai ni de promesse, " +
        "en gardant toutes les informations et la condition de commission. Tu réponds uniquement avec le message réécrit, dans la même langue que l'original.",
        `Réécris ce message (${consigneM}) :\n\n${texte}`, 900);
      if (!t) throw new Error("Réponse vide, réessayez");
      return json(req, { resultat: t });
    }
    return json(req, { erreur: "Action inconnue" }, 400);
  } catch (e) {
    await rpc(jeton, "ia_rendre", { p_usage: ok.usage }); // l'essai est rendu au membre
    if (estPlein(e)) return json(req, { erreur: "L’IA gratuite a atteint sa limite du jour. Réessayez demain." }, 429);
    return json(req, { erreur: String(e?.message || e).slice(0, 200) }, 502);
  }
}


// ---------- Galerie mondiale d'EXEMPLES : l'IA dessine toute seule, au plus 120 images par jour (partie gratuite) ----------
// Les exemples sont marqués EXEMPLE sur le site et ne sont jamais commandables : ils montrent ce qu'on peut vendre.
const MAX_IMAGES_JOUR = 25; // galerie : ~58 neurones par image. Les actualités (24 images) et les vidéos (8 images) passent avant : total sous les 10 000 gratuits par jour
const V = "v2:"; // version 2 des images (consignes qualité publicitaire)
async function listeTout(env) {
  const r = await env.ASSETS.fetch(new Request("https://makcisscapital.com/data/exemples-monde.json"));
  return (await r.json()).items || [];
}
// Les produits seulement (les « scènes » servent aux publicités de MAKCISS TV), et chaque produit une seule fois :
// pas deux fois « Riz parfumé » dans deux pays, mais un produit différent à chaque image.
async function listeUnique(env) {
  const vus = new Set();
  return (await listeTout(env)).filter((x) => { if (x.scene) return true; if (vus.has(x.titre)) return false; vus.add(x.titre); return true; });
}
async function listeExemples(env) { return (await listeUnique(env)).filter((x) => !x.scene); }
async function prets(env) { return JSON.parse((await env.EXEMPLES.get(V + "prets")) || "[]"); }

// Dessine un lot d'exemples. La liste « déjà dessinés » est gardée en mémoire pendant tout le lot :
// le stockage KV peut renvoyer une copie vieille de 60 s, ce qui faisait redessiner le même produit.
async function dessinerLot(env, combien) {
  const jour = V + "jour:" + new Date().toISOString().slice(0, 10);
  let faits = parseInt((await env.EXEMPLES.get(jour)) || "0", 10);
  const deja = new Set(await prets(env));
  const restants = (await listeUnique(env)).filter((x) => !deja.has(x.id));
  let n = 0;
  for (const item of restants) {
    if (n >= combien || faits >= MAX_IMAGES_JOUR) break;
    const r = await env.AI.run(MODELE_IMAGE, { prompt: item.prompt, steps: item.id.startsWith("ex-") ? 6 : 4 });
    const b64 = String(r?.image || "");
    if (!b64) continue;
    const donnees = octets(b64);
    await env.EXEMPLES.put(V + "img:" + item.id, donnees, { metadata: { type: "image/jpeg" } });
    deja.add(item.id); faits++; n++;
    await env.EXEMPLES.put(V + "prets", JSON.stringify([...deja]));
    await env.EXEMPLES.put(jour, String(faits), { expirationTtl: 3 * 86400 });
  }
  return n + " dessiné(s), " + deja.size + " au total, " + faits + " aujourd’hui";
}

async function apiExemples(req, env) {
  const u = new URL(req.url);
  const ok = new Set(await prets(env));
  const cat = u.searchParams.get("categorie"), pays = u.searchParams.get("pays"), seul = u.searchParams.get("id");
  // Recherche par mots, sans tenir compte des accents ni des majuscules (« telephone » trouve « Téléphone »)
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const mots = norm(u.searchParams.get("q")).split(/[^a-z0-9]+/).filter((m) => m.length > 1).map((m) => m.replace(/s$/, ""));
  let items = (await listeExemples(env)).filter((x) => ok.has(x.id) && (!seul || x.id === seul) && (!cat || x.categorie === cat) && (!pays || x.pays === pays)
    && (!mots.length || mots.every((m) => norm(x.titre + " " + x.categorie + " " + x.pays + " " + x.ville).includes(m))));
  const total = items.length;
  const n = Math.min(parseInt(u.searchParams.get("n") || "24", 10) || 24, 120);
  const page = Math.max(parseInt(u.searchParams.get("page") || "0", 10) || 0, 0);
  const v = await visiteur(req, env);
  items = items.map(({ prompt, ...x }) => pourVisiteur({ ...x, image: "/img/ex/" + x.id + ".jpg" }, v));
  items.sort((a, b) => (b.code === v.code) - (a.code === v.code) || b.livrable - a.livrable); // chez vous et livrable d'abord
  items = items.slice(page * n, page * n + n);
  const objectif = (await listeExemples(env)).length;
  return new Response(JSON.stringify({ total, prets: ok.size, objectif, visiteur: { code: v.code, nom: v.nom, devise: v.devise }, items }), {
    headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, max-age=300" } });
}



// ---------- Le visiteur : son pays (vu par Cloudflare), sa zone de livraison et sa monnaie ----------
const NOMS = { ML: "Mali", SN: "Sénégal", CI: "Côte d'Ivoire", BF: "Burkina Faso", NE: "Niger", GN: "Guinée", GH: "Ghana", TG: "Togo", BJ: "Bénin", NG: "Nigeria", MR: "Mauritanie", GM: "Gambie",
  MA: "Maroc", DZ: "Algérie", TN: "Tunisie", EG: "Égypte", CM: "Cameroun", GA: "Gabon", CD: "RD Congo", CG: "Congo", FR: "France", ES: "Espagne", BE: "Belgique", DE: "Allemagne", IT: "Italie",
  PT: "Portugal", NL: "Pays-Bas", CH: "Suisse", GB: "Royaume-Uni", IE: "Irlande", US: "États-Unis", CA: "Canada", BR: "Brésil", MX: "Mexique", CN: "Chine", IN: "Inde", TR: "Turquie", AE: "Émirats arabes unis", SA: "Arabie saoudite" };
const ZONE_DE = (c) => /^(ML|SN|CI|BF|NE|GN|GH|TG|BJ|NG|MR|GM|GW|SL|LR|CV)$/.test(c) ? "Afrique de l'Ouest"
  : /^(MA|DZ|TN|LY|EG)$/.test(c) ? "Afrique du Nord"
  : /^(FR|ES|BE|DE|IT|PT|NL|LU|AT|IE|GR|FI|SE|DK|PL|CZ|SK|HU|RO|BG|HR|SI|EE|LV|LT|CY|MT|GB|CH|NO|IS)$/.test(c) ? "Europe"
  : /^(US|CA|MX|BR|AR|CL|CO|PE|EC|VE|UY|PY|BO|CR|PA|DO|CU|GT|HN|SV|NI|HT|JM)$/.test(c) ? "Amériques" : "Ailleurs";
const MONNAIE = (c) => /^(FR|ES|BE|DE|IT|PT|NL|LU|AT|IE|GR|FI|SK|SI|EE|LV|LT|CY|MT|HR)$/.test(c) ? "EUR"
  : /^(ML|SN|CI|BF|NE|TG|BJ|GW)$/.test(c) ? "XOF" : /^(CM|GA|CG|TD|CF|GQ)$/.test(c) ? "XAF"
  : ({ GB: "GBP", US: "USD", CA: "CAD", CH: "CHF", CN: "CNY", IN: "INR", BR: "BRL", MA: "MAD", NG: "NGN", JP: "JPY", TR: "TRY", ZA: "ZAR", MX: "MXN", AU: "AUD", PL: "PLN", SE: "SEK", NO: "NOK", DK: "DKK" })[c] || "USD";
const TAUX_SECOURS = { MAD: 10.9, NGN: 1700, GNF: 9300, GHS: 16.5 }; // monnaies absentes de la Banque centrale européenne (approximatif)
async function visiteur(req, env) {
  const code = String(req.cf?.country || "FR").toUpperCase();
  let taux = {};
  try { taux = (await (await env.ASSETS.fetch(new Request("https://makcisscapital.com/data/devises.json"))).json()).taux || {}; } catch (e) {}
  return { code, nom: NOMS[code] || code, zone: ZONE_DE(code), devise: MONNAIE(code), taux: { ...TAUX_SECOURS, ...taux } };
}
function livrable(x, v) {
  if (x.code === v.code) return true;
  const l = x.livraison || [];
  return l.includes("Monde") || l.includes(v.zone);
}
function pourVisiteur(x, v) {
  const y = { ...x, livrable: livrable(x, v) };
  const a = v.taux[x.devise], b = v.taux[v.devise];
  if (x.devise !== v.devise && a && b) {
    const p = x.prix / a * b;
    y.prix_visiteur = p >= 100 ? Math.round(p / 10) * 10 : Math.round(p * 10) / 10; y.devise_visiteur = v.devise;
  }
  return y;
}

// Vitrine façon application média : à la une, catégories, pays (images prêtes seulement)
async function apiVitrine(req, env) {
  const liste = await prets(env);
  const rang = new Map(liste.map((id, i) => [id, i]));
  const v = await visiteur(req, env);
  const tous = (await listeExemples(env)).filter((x) => rang.has(x.id))
    .sort((a, b) => rang.get(b.id) - rang.get(a.id)) // les plus récents d'abord
    .map(({ prompt, ...x }) => pourVisiteur({ ...x, image: "/img/ex/" + x.id + ".jpg" }, v));
  const chezVous = tous.filter((x) => x.code === v.code).concat(tous.filter((x) => x.code !== v.code && x.livrable)).slice(0, 16);
  const grouper = (cle, max) => {
    const g = {};
    for (const x of tous) { (g[x[cle]] = g[x[cle]] || []); if (g[x[cle]].length < max) g[x[cle]].push(x); }
    return Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([nom, items]) => ({ nom, items }));
  };
  // À la une : un par catégorie, pour la variété
  const vus = new Set(), une = [];
  for (const x of tous) { if (!vus.has(x.categorie)) { vus.add(x.categorie); une.push(x); } if (une.length >= 6) break; }
  return new Response(JSON.stringify({ prets: liste.length, objectif: (await listeExemples(env)).length, visiteur: { code: v.code, nom: v.nom, zone: v.zone, devise: v.devise },
    chez_vous: chezVous, une, nouveautes: tous.slice(0, 16), tv: tous.slice(0, 80), categories: grouper("categorie", 16), pays: grouper("pays", 16) }), {
    headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, max-age=300", "Vary": "Origin" } });
}

async function imageExemple(req, env, id) {
  const cache = caches.default;
  const deja = await cache.match(req);
  if (deja) return deja;
  const v = await env.EXEMPLES.get(V + "img:" + id, { type: "arrayBuffer" });
  if (!v) return new Response("Image introuvable", { status: 404 });
  const r = new Response(v, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=2592000, immutable", "Access-Control-Allow-Origin": "*" } });
  await cache.put(req, r.clone());
  return r;
}


// ---------- Académie : veille technologique et innovations, résumées en français par l'IA (toutes les 6 heures) ----------
const SOURCES_VEILLE = [
  ["Technologie", "Cloudflare (blog)", "https://blog.cloudflare.com/rss/"],
  ["Technologie", "Supabase (blog)", "https://supabase.com/rss.xml"],
  ["Technologie", "GitHub (nouveautés)", "https://github.blog/changelog/feed/"],
  ["Intelligence artificielle", "Hugging Face (blog)", "https://huggingface.co/blog/feed.xml"],
  ["Innovation", "Hacker News (meilleurs)", "https://hnrss.org/best"],
  ["Marché et startups", "TechCrunch", "https://techcrunch.com/feed/"],
];
const net = (t) => String(t || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "’").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const tag = (b, n) => { const m = b.match(new RegExp("<" + n + "[^>]*>([\\s\\S]*?)</" + n + ">", "i")); return m ? net(m[1]) : ""; };
async function apiVeille(req, env) {
  const cle = "veille4:" + new Date().toISOString().slice(0, 10) + "-" + Math.floor(new Date().getUTCHours() / 6);
  const deja = (await env.EXEMPLES.get(cle)) || (await env.EXEMPLES.get(cle + ":provisoire"));
  if (deja) return new Response(deja, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=1800" } });
  // 1) Lire toutes les sources en même temps ; 2) résumer toutes les nouveautés en même temps (quelques secondes)
  const lus = await Promise.all(SOURCES_VEILLE.map(async ([branche, source, url]) => {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "MAKCISS-Academie/1.0", Accept: "application/rss+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(10000) });
      if (!r.ok) return [];
      const xml = await r.text();
      return (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || []).slice(0, 2).map((it) => {
        let lien = tag(it, "link"); if (!lien) lien = (it.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || "";
        return { branche, source, titre: tag(it, "title").slice(0, 200), lien, extrait: (tag(it, "description") || tag(it, "summary") || tag(it, "content")).slice(0, 1200) };
      }).filter((x) => x.titre && x.lien.startsWith("http"));
    } catch (e) { return []; }
  }));
  // Chaque leçon n'est traduite qu'une fois (gardée 30 jours) ; 3 à la fois, 40 secondes au plus par passage :
  // ce qui n'est pas fini sera traduit au passage suivant (aucune attente longue, aucun travail refait).
  const debut = Date.now(), tous = lus.flat(), lecons = new Array(tous.length); let ratees = 0;
  const traduire = async (l, i) => {
    const cleL = "lecon:" + l.lien.slice(0, 400);
    const gardee = await env.EXEMPLES.get(cleL, "json");
    if (gardee) { lecons[i] = gardee; return; }
    if (Date.now() - debut > 30000) { ratees++; lecons[i] = { branche: l.branche, source: l.source, titre: l.titre, lien: l.lien, texte: "En bref : résumé en français pas encore prêt, il sera refait au prochain passage." }; return; }
    let titre = l.titre, texte = "";
    try {
      const t = await ecrire(env,
        "Tu es le professeur de l'Académie MAKCISS CAPITAL, une place de marché mondiale (acheteurs, vendeurs, livreurs, fournisseurs, agents IA). Le fondateur ne lit pas l'anglais : tu écris TOUT en français simple, sans inventer : seulement ce que dit la source.",
        `Source : ${l.source}\nTitre : ${l.titre}\nExtrait : ${l.extrait || "(pas d'extrait, déduis seulement du titre)"}\n\nRéponds exactement sur 3 lignes, en français :\nTitre : le titre traduit en français\nEn bref : 2 ou 3 phrases qui expliquent la nouveauté\nPour MAKCISS : 1 phrase sur ce que la plateforme pourrait en tirer, ou « Rien de direct pour nous. »`, 300);
      const mt = t.match(/^\s*\**\s*Titre\s*\**\s*:\s*(.+)$/im);
      if (mt) titre = mt[1].replace(/\*/g, "").trim().slice(0, 200);
      texte = t.replace(/^\s*\**\s*Titre\s*\**\s*:.*$/im, "").replace(/\*\*/g, "").trim();
      if (!/En bref/i.test(texte)) throw new Error("réponse incomplète");
      lecons[i] = { branche: l.branche, source: l.source, titre, titre_original: l.titre, lien: l.lien, texte };
      await env.EXEMPLES.put(cleL, JSON.stringify(lecons[i]), { expirationTtl: 30 * 86400 }).catch(() => {}); // quota de stockage atteint : la leçon reste bonne
    } catch (e) { ratees++; lecons[i] = { branche: l.branche, source: l.source, titre: l.titre, lien: l.lien, texte: "En bref : résumé en français pas encore prêt, il sera refait au prochain passage." }; }
  };
  for (let i = 0; i < tous.length; i += 3) await Promise.all(tous.slice(i, i + 3).map((l, k) => traduire(l, i + k)));
  const corps = JSON.stringify({ le: new Date().toISOString(), lecons });
  // Si l'IA a raté des résumés, on ne garde le résultat que 30 minutes pour réessayer vite
  if (lecons.length) await env.EXEMPLES.put(ratees ? cle + ":provisoire" : cle, corps, { expirationTtl: ratees ? 1800 : 2 * 86400 }).catch(() => {});
  return new Response(corps, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=1800" } });
}


// ---------- Boutiques partenaires : importer le catalogue public d'une boutique qui a donné son accord ----------
// Réservé au fondateur (vérifié par la base). Lit Shopify (/products.json) ou WooCommerce (Store API), sans clé.
const net2 = (t) => net(t).slice(0, 600);
async function apiPartenaireImport(req, env) {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jeton) return json(req, { erreur: "Connexion requise" }, 401);
  const fondateur = await rpc(jeton, "est_fondateur", {});
  if (fondateur !== true) return json(req, { erreur: "Réservé au fondateur" }, 403);
  const u = new URL(req.url);
  let site;
  try { site = new URL(u.searchParams.get("site") || ""); } catch { return json(req, { erreur: "Adresse du site invalide" }, 400); }
  if (site.protocol !== "https:" || /^(localhost|\d+\.\d+\.\d+\.\d+|\[)/i.test(site.hostname) || !site.hostname.includes(".")) return json(req, { erreur: "Le site doit commencer par https:// et être un vrai nom de domaine" }, 400);
  const base = site.origin, devise = (u.searchParams.get("devise") || "EUR").toUpperCase().slice(0, 3);
  const lire = async (chemin) => { const r = await fetch(base + chemin, { headers: { "User-Agent": "MAKCISS-Partenaires/1.0", Accept: "application/json" }, signal: AbortSignal.timeout(15000) }); return r.ok ? r.json() : null; };
  let produits = [], plateforme = "autre";
  try {
    const sh = await lire("/products.json?limit=250");
    if (sh && Array.isArray(sh.products)) {
      plateforme = "shopify";
      produits = sh.products.map((p) => ({
        ref_externe: String(p.id), titre: net(p.title).slice(0, 160), description: net2(p.body_html), image: p.images?.[0]?.src || null,
        prix: p.variants?.[0]?.price ? Number(p.variants[0].price) : null, devise, lien: base + "/products/" + p.handle, categorie: net(p.product_type).slice(0, 80) || null,
        disponible: (p.variants || []).some((v) => v.available !== false),
      }));
    } else {
      const wc = await lire("/wp-json/wc/store/v1/products?per_page=100");
      if (Array.isArray(wc)) {
        plateforme = "woocommerce";
        produits = wc.map((p) => ({
          ref_externe: String(p.id), titre: net(p.name).slice(0, 160), description: net2(p.short_description || p.description), image: p.images?.[0]?.src || null,
          prix: p.prices?.price ? Number(p.prices.price) / Math.pow(10, p.prices.currency_minor_unit ?? 2) : null, devise: p.prices?.currency_code || devise,
          lien: p.permalink, categorie: p.categories?.[0]?.name ? net(p.categories[0].name).slice(0, 80) : null, disponible: p.is_in_stock !== false,
        }));
      }
    }
  } catch (e) { return json(req, { erreur: "Le site ne répond pas : " + String(e?.message || e).slice(0, 80) }, 502); }
  if (!produits.length) return json(req, { erreur: "Aucun catalogue public trouvé sur ce site (ni Shopify ni WooCommerce). Ajoutez les produits à la main ou demandez un fichier au partenaire." }, 404);
  produits = produits.filter((p) => p.titre && p.lien && p.lien.startsWith("https://") && p.disponible).slice(0, 250);
  return json(req, { plateforme, site: base, produits });
}

// Journal des erreurs de son envoyées par les téléphones (sans donnée personnelle : étape, erreur, navigateur).
async function apiDiagSon(req, env) {
  const cle = "diag-son";
  const liste = (await env.EXEMPLES.get(cle, "json")) || [];
  if (req.method === "POST") {
    try { const d = await req.json(); liste.unshift({ quand: new Date().toISOString(), pays: req.cf?.country || "", etape: String(d.etape || "").slice(0, 20), erreur: String(d.erreur || "").slice(0, 160), src: String(d.src || "").slice(0, 120), ua: String(d.ua || "").slice(0, 160), page: String(d.page || "").slice(0, 40) }); } catch (e) {}
    await env.EXEMPLES.put(cle, JSON.stringify(liste.slice(0, 50)));
    // Auto-réparation : un morceau illisible signalé 2 fois est banni pour tout le monde
    const m = (liste[0]?.etape === "fichier" || liste[0]?.etape === "lecture") && /\/tracks\/([A-Za-z0-9]+)\/stream/.exec(liste[0].src);
    if (m) {
      const n = liste.filter((x) => x.src && x.src.includes("/tracks/" + m[1] + "/")).length;
      if (n >= 2) {
        const bannis = (await env.EXEMPLES.get("musique-bannis", "json")) || [];
        if (!bannis.includes(m[1])) { bannis.unshift(m[1]); await env.EXEMPLES.put("musique-bannis", JSON.stringify(bannis.slice(0, 500))); }
      }
    }
    return new Response("ok", { headers: cors(req) });
  }
  return new Response(JSON.stringify(liste), { headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
// ---------- Musique de MAKCISS TV : de vrais enregistrements d'artistes, sous licence libre (Wikimedia Commons) ----------
// Chaque pays a son style ; chaque produit reçoit un morceau différent ; le nom de l'artiste et la licence sont affichés.
// ---------- Musique de MAKCISS TV : rap, drill, amapiano, afro, chansons d'amour d'artistes d'aujourd'hui ----------
// Source : Audius, plateforme où les artistes publient leurs titres pour qu'ils soient écoutés dans les applications
// (API ouverte, gratuite). Le nom de l'artiste et le lien vers sa page sont affichés sous chaque carte.
// Chaque région : des recherches (styles) + des « tendances de l'année » par genre Audius.
// Instrumentaux uniquement : beats de motivation, trap, drill (et leurs versions afro / latino selon la région).
const GENRES_MUSIQUE = {
  AFO: { q: ["afro drill instrumental", "motivational trap beat", "drill beat", "afrobeat instrumental", "hard trap beat"], t: ["Hip-Hop/Rap"] },
  AFN: { q: ["oriental drill beat", "motivational trap beat", "drill beat", "hard trap beat", "epic trap instrumental"], t: ["Hip-Hop/Rap"] },
  FR: { q: ["drill beat", "motivational trap beat", "hard trap beat", "epic trap instrumental", "afro drill instrumental"], t: ["Hip-Hop/Rap"] },
  ES: { q: ["trap beat", "motivational trap beat", "drill beat", "reggaeton instrumental", "epic trap instrumental"], t: ["Hip-Hop/Rap"] },
  EU: { q: ["uk drill beat", "motivational trap beat", "hard trap beat", "epic trap instrumental", "drill instrumental"], t: ["Hip-Hop/Rap"] },
  AM: { q: ["trap beat", "motivational trap beat", "ny drill beat", "hard trap beat", "epic trap instrumental"], t: ["Hip-Hop/Rap"] },
  AS: { q: ["trap beat", "motivational trap beat", "drill beat", "epic trap instrumental", "hard trap beat"], t: ["Hip-Hop/Rap"] },
  MONDE: { q: ["motivational trap beat", "drill beat", "hard trap beat", "epic trap instrumental", "afro drill instrumental"], t: ["Hip-Hop/Rap"] },
};
// Les titres doivent ressembler à un instrumental (beat, instru, prod…) : pas de chanson avec paroles.
const EST_INSTRU = /beat|instru|prod\.?|motivat|epic|type|trap|drill|bpm/i;
function regionMusique(code) {
  if (GENRES_MUSIQUE[code]) return code;
  if (/^(FR|BE|CH|LU|MC)$/.test(code)) return "FR";
  if (/^(ES|MX|AR|CO|CL|PE|VE|EC|DO|PR|CU|BO|PY|UY)$/.test(code)) return "ES";
  if (/^(IN|PK|BD|CN|JP|KR|ID|PH|VN|TH|MY)$/.test(code)) return "AS";
  if (/^(CM|GA|CG|CD|TD|CF|KE|TZ|UG|RW|ZA|AO|ZM|ZW|MZ|ET)$/.test(code)) return "AFO";
  const z = ZONE_DE(code);
  return z === "Afrique de l'Ouest" ? "AFO" : z === "Afrique du Nord" ? "AFN" : z === "Europe" ? "EU" : z === "Amériques" ? "AM" : "MONDE";
}
// Pas de reprises ni de remix de chansons d'autres artistes, pas de contenu explicite, pas d'IA.
const PAS_ORIGINAL = /remix|flip|edit|cover|bootleg|mashup|sample|snippet|snipet|explicit|nsfw|preview|teaser|\(sped|slowed|reverb|8d audio|version\b|\bft\b|\bft\.|feat|smoke|gangsta|demo|mix\b|dj set|podcast|spoken|poetry|sensual|sexy|sex|drunk|weed|kush|fuck|bitch|nigg|hoe\b|xxx|nude|twerk|🍑|💦|🍆/i;
const DEPUIS = Date.parse("2024-01-01");
const recent = (t) => Date.parse(t.release_date || t.created_at || 0) >= DEPUIS;
const API_AUDIUS = "https://api.audius.co/v1";
function propreAudius(liste, style) {
  return (liste || []).filter((t) => t && t.is_streamable !== false && !t.is_stream_gated && !t.is_ai_generated && !t.is_delete && recent(t)
      && !t.parental_warning_type && t.duration >= 90 && t.duration <= 360 && (t.play_count || 0) >= 150
      && !/Podcasts|Spoken Word|Comedy|Audiobooks|Kids/.test(t.genre || "")
      && EST_INSTRU.test((t.title || "") + " " + (t.tags || ""))
      && !PAS_ORIGINAL.test((t.title || "") + " " + (t.tags || "") + " " + (t.orig_filename || "") + " " + (t.description || "").slice(0, 300)))
    .sort((a, b) => (b.play_count || 0) - (a.play_count || 0))
    .map((t) => ({
      titre: String(t.title || "").trim().slice(0, 80), artiste: String(t.user?.name || t.user?.handle || "").trim().slice(0, 50),
      style, annee: String(t.release_date || t.created_at || "").slice(0, 4), url: API_AUDIUS + "/tracks/" + t.id + "/stream?app_name=MAKCISS",
      page: "https://audius.co" + (t.permalink || ""), licence: "Audius", duree: t.duration, ecoutes: t.play_count || 0,
    }));
}
const lireJson = (u) => fetch(u, { headers: { Accept: "application/json" } }).then((r) => r.json()).then((d) => d.data || []).catch(() => []);
const chercherAudius = (q) => lireJson(API_AUDIUS + "/tracks/search?app_name=MAKCISS&limit=100&sort_method=popular&query=" + encodeURIComponent(q)).then((l) => propreAudius(l, q));
const tendancesAudius = (g) => lireJson(API_AUDIUS + "/tracks/trending?app_name=MAKCISS&time=year&genre=" + encodeURIComponent(g)).then((l) => propreAudius(l, g));
async function musiqueEnStock(env, region) {
  const deja = await env.EXEMPLES.get("musique7:" + region, "json");
  return deja && deja.morceaux && deja.morceaux.length ? deja : null;
}
async function remplirMusique(env, region) {
  const g = GENRES_MUSIQUE[region];
  const listes = await Promise.all([...g.t.map(tendancesAudius), ...g.q.map(chercherAudius)]);
  const vus = new Set(), morceaux = [];
  // On alterne les styles (amapiano, rap, drill, amour…) pour que chaque carte ait une ambiance différente.
  for (let i = 0; i < 50; i++) for (const l of listes) { const m = l[i]; if (m && !vus.has(m.url)) { vus.add(m.url); morceaux.push(m); } }
  if (!morceaux.length) return null;
  // On écoute le début de chaque morceau (2 octets) : seuls ceux qui se téléchargent vraiment en audio sont gardés.
  const essais = await Promise.all(morceaux.slice(0, 36).map((m) => fetch(m.url, { headers: { Range: "bytes=0-1" }, redirect: "follow" })
    .then((r) => (r.status === 200 || r.status === 206) && /audio|mpeg|octet/i.test(r.headers.get("content-type") || "") ? m : null).catch(() => null)));
  const verifies = essais.filter(Boolean);
  if (verifies.length >= 5) morceaux.splice(0, morceaux.length, ...verifies);
  const val = { region, morceaux, quand: Date.now(), verifies: verifies.length };
  await env.EXEMPLES.put("musique7:" + region, JSON.stringify(val));
  return val;
}
// Toutes les 10 minutes, le moteur rafraîchit une région (toutes les 12 heures) : les nouveautés des artistes arrivent seules.
async function entretenirMusique(env) {
  for (const region of Object.keys(GENRES_MUSIQUE)) {
    const st = await musiqueEnStock(env, region);
    if (!st || Date.now() - (st.quand || 0) > 12 * 3600e3 || st.morceaux.length < 10) { await remplirMusique(env, region); return; }
  }
}
async function apiMusique(req, env) {
  const u = new URL(req.url);
  const region = regionMusique((u.searchParams.get("pays") || "MONDE").toUpperCase());
  let val = (await musiqueEnStock(env, region)) || (await remplirMusique(env, region));
  if (!val && region !== "MONDE") val = (await musiqueEnStock(env, "MONDE")) || (await remplirMusique(env, "MONDE"));
  const bannis = new Set((await env.EXEMPLES.get("musique-bannis", "json")) || []);
  const morceaux = val ? val.morceaux.filter((x) => !bannis.has(String(x.id || (/\/tracks\/([A-Za-z0-9]+)\//.exec(x.src || x.url || "") || [])[1]))).slice(0, 60) : [];
  return new Response(JSON.stringify({ region, morceaux }), { headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": morceaux.length ? "public, max-age=1800" : "no-store" } });
}

// Vérification de santé : l'IA écrit 1 phrase très courte ; résultat gardé 1 heure (aucun gaspillage du quota gratuit).
async function sante(req, env) {
  const cache = caches.default, cle = new Request("https://makciss.sante/ia");
  const deja = await cache.match(cle);
  if (deja) return deja;
  let d;
  try {
    const t = await ecrire(env, "Réponds en français, en 6 mots au plus.", "Dis bonjour aux vendeurs de MAKCISS CAPITAL.", 30);
    d = { ia: t ? "ok" : "vide", reponse: t, moteurs: MODELES_TEXTE, le: new Date().toISOString() };
  } catch (e) { d = { ia: "erreur", detail: String(e?.message || e).slice(0, 200) }; }
  const r = new Response(JSON.stringify(d), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": d.ia === "ok" ? "public, max-age=3600" : "no-store" } });
  if (d.ia === "ok") await cache.put(cle, r.clone());
  return r;
}

export default {
  async fetch(req, envBrut, ctx) {
    const chemin = new URL(req.url).pathname;
    const env = avecBudget(envBrut, false, chemin === '/api/trad' ? 'trad' : chemin === '/api/traduire-lot' ? 'lot' : chemin === '/api/assistant' ? 'assistant' : chemin === '/api/pilote' ? 'pilote' : chemin === '/api/whatsapp' ? 'whatsapp' : chemin === '/api/ia' ? 'ia' : 'autre'); // les membres passent toujours ; leur usage compte dans le budget du jour
    const u = new URL(req.url);
    if (u.pathname === "/api/ia") return ia(req, env);
    if (u.pathname === "/api/sante") return sante(req, env);
    if (u.pathname === "/api/exemples") return apiExemples(req, env);
    if (u.pathname === "/api/vitrine") return apiVitrine(req, env);
    if (u.pathname === "/api/veille") return apiVeille(req, avecBudget(envBrut, true, "veille"));
    if (u.pathname === "/api/musique") return apiMusique(req, env);
    if (u.pathname === "/api/diag-son") return apiDiagSon(req, env);
    if (u.pathname === "/api/partenaire-import") return apiPartenaireImport(req, env);
    if (u.pathname === "/api/kits") return apiKits(req, env);
    if (u.pathname === "/api/comprendre") return apiComprendre(req, avecBudget(envBrut, "analyste"), SB, CLE_PUBLIQUE, ecrire, lireJSON);
    if (u.pathname === "/api/juger") return apiJuger(req, envBrut, envBrut.AI, (n) => compterBudget(envBrut, n, false, "controle"), SB, CLE_PUBLIQUE, ecrire, lireJSON);
    if (u.pathname === "/api/traduire-lot") return apiTraduireLot(req, env, SB, CLE_PUBLIQUE, ecrire);
    if (u.pathname === "/api/trad") return apiTraduirePublic(req, env, ecrire, cors(req));
    if (u.pathname === "/api/whatsapp") return apiWhatsApp(req, env, ctx, SB, CLE_PUBLIQUE, ecrire);
    if (u.pathname === "/api/pilote") return apiPilote(req, env, SB, CLE_PUBLIQUE, rpc, ecrire, cors(req));
    if (u.pathname === "/api/libre") {
      if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
      const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (req.method !== "POST" || !jeton) return json(req, { erreur: "Connexion requise" }, 401);
      return apiLibre(await req.json().catch(() => ({})), envBrut, SB, CLE_PUBLIQUE, jeton, rpc, cors(req), ctx, (n) => compterBudget(envBrut, n, false, "pilote"));
    }
    if (u.pathname === "/api/assistant") return apiAssistant(req, env, rpc, ecrire, cors(req));
    if (u.pathname === "/api/usine-etat") return new Response(JSON.stringify({...JSON.parse((await env.EXEMPLES.get("cron:dernier")) || "{}"), budget: {jour: new Date().toISOString().slice(0, 10), utilise_estime: Number(await env.EXEMPLES.get("budget:" + new Date().toISOString().slice(0, 10))) || 0, limite_fond: BUDGET_FOND, total_gratuit: 10000, par_usage: Object.fromEntries(await Promise.all(USAGES.map(async q => [q, Number(await env.EXEMPLES.get("budget:" + new Date().toISOString().slice(0, 10) + ":u:" + q)) || 0])))}}), {headers: {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*"}});
    if (u.pathname === "/api/actus") return apiActus(req, env, SB, CLE_PUBLIQUE);
    const ac = u.pathname.match(/^\/img\/actu\/([0-9a-f-]{36})\.jpg$/);
    if (ac) return imageActu(env, ac[1]);
    const k = u.pathname.match(/^\/api\/kit-img\/([a-z]+-[a-z0-9]+)\/([0-3])\.jpg$/);
    if (k) return imageKit(env, k[1], k[2]);
    const m = u.pathname.match(/^\/img\/ex\/([a-z]{2}-\d{4})\.jpg$/);
    if (m) return imageExemple(req, env, m[1]);
    return env.ASSETS.fetch(req);
  },
  // Toutes les 10 minutes : chaque travail est indépendant (l'échec de l'un n'arrête pas les autres),
  // et le compte rendu du passage est gardé pour être lu dans /api/usine-etat.
  async scheduled(event, envBrut, ctx) {
    const env = avecBudget(envBrut, true); // travaux de fond : arrêt à BUDGET_FOND
    // Un seul travail d'images par passage, à tour de rôle (vidéos, actualités, galerie) : chaque passage reste léger.
    const tour = Math.floor(Date.now() / 600000) % 3;
    const travaux = [["videos", () => avancerUsine(env, ecrire)], ["actualites", () => enrichirActus(env, ecrire, SB, CLE_PUBLIQUE)], ["galerie", () => new Date().getUTCHours() < 12 ? "attend midi : actualités et vidéos d’abord" : dessinerLot(env, 3)]];
    ctx.waitUntil((async () => {
      const rapport = JSON.parse((await env.EXEMPLES.get("cron:dernier")) || "{}");
      const noter = async (nom, val) => { rapport[nom] = {le: new Date().toISOString(), resultat: val}; await env.EXEMPLES.put("cron:dernier", JSON.stringify(rapport)); };
      // De 0 h à 3 h (UTC), juste après la remise à zéro de la ration gratuite : vidéos et actualités passent d'abord, à chaque passage.
      const choix = new Date().getUTCHours() < 3 ? [travaux[0], travaux[1]] : [travaux[tour]];
      for (const [nom, f] of choix) {
        await noter(nom, await Promise.resolve().then(f).then((r) => String(r ?? "ok"), (e) => "erreur : " + String(e?.message || e).slice(0, 200)));
      }
      await noter("musique", await entretenirMusique(env).then(() => "ok", (e) => "erreur : " + String(e?.message || e).slice(0, 120)));
    })());
  },
};
