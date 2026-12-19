// Moteur IA de MAKCISS CAPITAL, qui tourne dans le compte Cloudflare du fondateur.
// Gratuit : Workers AI (10 000 « neurones » offerts par jour). AUCUNE clé : l'IA est reliée directement au programme (binding « AI »).
// Sécurité : chaque demande porte le jeton de connexion du membre. Notre base (fonction ia_reserver) vérifie tout :
// compte actif, produit à soi, fondateur + double protection pour les messages, quotas et plafond du site.
// Les images sont rangées dans le dossier du membre, avec son propre jeton (règles de stockage de la base).
// Tout le reste du site est servi tel quel (fichiers statiques).

const SB = "https://enwpmycfpbuavyvihiov.supabase.co";
const CLE_PUBLIQUE = "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei"; // clé publique (déjà visible dans le site)
const ORIGINES = ["https://makcisscapital.com", "https://www.makcisscapital.com"];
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

async function ecrire(env, systeme, demande, max = 900) {
  let derniere;
  for (const modele of MODELES_TEXTE) {
    try {
      const r = await env.AI.run(modele, {
        messages: [{ role: "system", content: systeme }, { role: "user", content: demande }],
        max_tokens: Math.min(max, 1024),
      });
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
      const octets = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const chemin = `${ok.uid}/ia-${p.id}-${Date.now()}.jpg`;
      const up = await fetch(`${SB}/storage/v1/object/publicites/${chemin}`, {
        method: "POST",
        headers: { apikey: CLE_PUBLIQUE, Authorization: "Bearer " + jeton, "Content-Type": "image/jpeg" },
        body: octets,
      });
      if (!up.ok) throw new Error("Rangement de l’image refusé (" + up.status + ")");
      return json(req, { resultat: { url: `${SB}/storage/v1/object/public/publicites/${chemin}`, chemin } });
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
    return json(req, { erreur: String(e?.message || e).slice(0, 200) }, 502);
  }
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
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === "/api/ia") return ia(req, env);
    if (u.pathname === "/api/sante") return sante(req, env);
    return env.ASSETS.fetch(req);
  },
};
