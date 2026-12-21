// IA générative de MAKCISS CAPITAL : textes de pub, hashtags, messages d'affaires, images de pub.
// S'active toute seule quand les clés sont posées dans Supabase > Edge Functions > Secrets (jamais dans le code ni en chat).
// Gratuit (choisi par le fondateur) : Cloudflare Workers AI, 10 000 « neurones » offerts chaque jour, sans carte bancaire.
//   CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN → textes (Llama 3.1) et images (FLUX.1 schnell)
// Des plafonds par jour (par membre et pour tout le site) gardent l'usage DANS la partie gratuite.
// Facultatif (payant, non utilisé si Cloudflare est branché) : ANTHROPIC_API_KEY, OPENAI_API_KEY
// Sécurité : membre connecté et vérifié seulement ; quotas par jour ; le vendeur n'agit que sur ses propres produits ;
// les messages d'affaires sont réservés au fondateur (double protection).
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CF_COMPTE = Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "";
const CF_JETON = Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "";
const CF = Boolean(CF_COMPTE && CF_JETON);
const CLE_TEXTE = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const CLE_IMAGE = Deno.env.get("OPENAI_API_KEY") ?? "";
const TEXTE_OK = CF || Boolean(CLE_TEXTE);
const IMAGE_OK = CF || Boolean(CLE_IMAGE);
// Par membre et par jour ; puis plafond pour tout le site (reste dans les 10 000 neurones gratuits de Cloudflare)
const QUOTA: Record<string, number> = { texte_pub: 5, image_pub: 3, message: 30, fiche_produit: 5, traduire_radar: 10 };
const PLAFOND_SITE: Record<string, number> = { texte_pub: 12, image_pub: 40, message: 10, fiche_produit: 40, traduire_radar: 20 };
const LANGUES: Record<string, string> = { fr: "français", es: "espagnol", en: "anglais" };
const CORS = { "Access-Control-Allow-Origin": "https://makcisscapital.com", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function cloudflare(modele: string, entree: unknown): Promise<Record<string, unknown>> {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_COMPTE}/ai/run/${modele}`, {
    method: "POST", headers: { Authorization: "Bearer " + CF_JETON, "Content-Type": "application/json" },
    body: JSON.stringify(entree), signal: AbortSignal.timeout(90000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.success === false) throw new Error("IA gratuite (Cloudflare) : " + r.status + " " + JSON.stringify(d.errors ?? "").slice(0, 120));
  return d.result ?? {};
}
async function claude(systeme: string, demande: string, max = 900): Promise<string> {
  if (CF) {
    const res = await cloudflare("@cf/meta/llama-3.1-8b-instruct", { messages: [{ role: "system", content: systeme }, { role: "user", content: demande }], max_tokens: Math.min(max, 1024) });
    return String(res.response ?? "").trim();
  }
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": CLE_TEXTE, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-5-5", max_tokens: max, system: systeme, messages: [{ role: "user", content: demande }] }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error("Service de textes : " + r.status);
  const d = await r.json();
  return (d.content ?? []).map((c: { text?: string }) => c.text ?? "").join("").trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ erreur: "Méthode refusée" }, 405);
  const jeton = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(jeton);
  if (!u?.user) return rep({ erreur: "Connexion requise" }, 401);
  const { data: moi } = await admin.from("profils").select("id, role, statut").eq("id", u.user.id).single();
  if (!moi || (moi.statut !== "actif" && moi.role !== "fondateur")) return rep({ erreur: "Compte à vérifier d’abord" }, 403);

  let corps: Record<string, unknown> = {};
  try { corps = await req.json(); } catch { return rep({ erreur: "Demande illisible" }, 400); }
  const action = String(corps.action ?? "");
  if (action === "statut") return rep({ texte: TEXTE_OK, image: IMAGE_OK, gratuit: CF });
  if (!(action in QUOTA)) return rep({ erreur: "Action inconnue" }, 400);
  if (action === "traduire_radar" && (moi.role !== "fondateur" || moi.statut !== "actif")) {
    return rep({ erreur: "Réservé au fondateur avec un compte actif" }, 403);
  }
  if (action === "image_pub" ? !IMAGE_OK : !TEXTE_OK) return rep({ erreur: "Cette IA n’est pas encore branchée" }, 503);
  // Plafond du site : jamais au-delà de la partie gratuite
  {
    const { count } = await admin.from("ia_usages").select("id", { count: "exact", head: true }).eq("action", action).gt("quand", new Date(Date.now() - 864e5).toISOString());
    if ((count ?? 0) >= PLAFOND_SITE[action]) return rep({ erreur: "L’IA gratuite a atteint sa limite du jour. Réessayez demain." }, 429);
  }

  // Quota par jour et par membre (le fondateur n'a pas de quota)
  if (moi.role !== "fondateur") {
    const { count } = await admin.from("ia_usages").select("id", { count: "exact", head: true }).eq("profil_id", moi.id).eq("action", action).gt("quand", new Date(Date.now() - 864e5).toISOString());
    if ((count ?? 0) >= QUOTA[action]) return rep({ erreur: "Quota du jour atteint, réessayez demain" }, 429);
  }

  try {
    if (action === "traduire_radar") {
      // Traduction manuelle du Radar : fondateur actif + authentification renforcée.
      const segments = jeton.split(".");
      if (segments.length < 2) return rep({ erreur: "Jeton invalide" }, 401);
      const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/");
      const claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
      if (claims.aal !== "aal2") return rep({ erreur: "Double protection exigée" }, 403);

      const limite = Math.max(1, Math.min(5, Number(corps.limite) || 5));
      const aujourd = new Date().toISOString().slice(0, 10);
      const { data: lot, error: lectureErreur } = await admin
        .from("prive_radar")
        .select("id, titre")
        .not("secteur", "is", null)
        .or("date_limite.gte." + aujourd + ",date_limite.is.null")
        .is("titre_fr", null)
        .order("releve_le", { ascending: false })
        .limit(limite);
      if (lectureErreur) throw new Error("Lecture du Radar impossible : " + lectureErreur.message);

      if (!lot?.length) {
        const { count, error: comptageErreur } = await admin
          .from("prive_radar")
          .select("id", { count: "exact", head: true })
          .not("secteur", "is", null)
          .or("date_limite.gte." + aujourd + ",date_limite.is.null")
          .is("titre_fr", null);
        if (comptageErreur) throw new Error("Comptage du Radar impossible : " + comptageErreur.message);
        return rep({ resultat: { traductions: [], traduits: 0, restants: count ?? 0, termines: (count ?? 0) === 0 } });
      }

      const sources = lot.map((x: { id: string; titre: string }) => ({
        id: String(x.id),
        titre: String(x.titre ?? "").slice(0, 450),
      }));
      const consigne = [
        "Tu es traducteur professionnel spécialisé dans les marchés publics internationaux.",
        "Traduis chaque intitulé dans un français clair, fidèle et naturel.",
        "Les titres peuvent contenir un préfixe de pays ou une catégorie déjà en français suivis d'un intitulé en allemand, polonais, croate, grec, tchèque, suédois, lituanien, espagnol ou autre langue.",
        "Traduis uniquement le texte ; conserve les noms propres, noms d'acheteurs, marques, références, acronymes, quantités, capacités, modèles, normes, unités, dates et codes exactement.",
        "N'ajoute aucune caractéristique, obligation, quantité, certification, échéance ou information qui ne figure pas dans le texte source.",
        "Si l'intitulé est déjà en français, renvoie-le inchangé.",
        "Réponds uniquement en JSON valide, sans commentaire, avec exactement un objet par identifiant reçu et sans identifiant supplémentaire.",
        "Format obligatoire : {\"traductions\":[{\"id\":\"identifiant exact\",\"titre_fr\":\"intitulé français\"}]}",
        "Titres sources : " + JSON.stringify(sources),
      ].join("\n");
      const brut = await claude(
        "Traduis fidèlement des intitulés de marchés publics. Respecte strictement les identifiants et les faits. Réponds uniquement en JSON valide.",
        consigne,
        1024
      );
      const debut = brut.indexOf("{");
      const fin = brut.lastIndexOf("}");
      if (debut < 0 || fin <= debut) throw new Error("Réponse de traduction invalide");
      const resultat = JSON.parse(brut.slice(debut, fin + 1));
      const traductions = resultat?.traductions;
      if (!Array.isArray(traductions) || traductions.length !== sources.length) {
        throw new Error("La traduction n'a pas renvoyé tous les intitulés attendus");
      }

      const attendus = new Map(sources.map(x => [x.id, x]));
      const uniques = new Set<string>();
      const valides: Array<{ id: string; titre_fr: string }> = [];
      for (const element of traductions) {
        const id = String(element?.id ?? "");
        const titreFr = String(element?.titre_fr ?? "").trim();
        if (!attendus.has(id) || uniques.has(id) || !titreFr || titreFr.length > 500) {
          throw new Error("La réponse contient une traduction ou un identifiant invalide");
        }
        uniques.add(id);
        valides.push({ id, titre_fr: titreFr });
      }
      if (uniques.size !== sources.length) throw new Error("Identifiants de traduction incomplets");

      // Mise à jour idempotente : ne touche jamais au titre original et ne remplace
      // jamais une traduction qui aurait été écrite entre-temps.
      const enregistrees: Array<{ id: string; titre_fr: string }> = [];
      for (const traduction of valides) {
        const { data: maj, error: majErreur } = await admin
          .from("prive_radar")
          .update({ titre_fr: traduction.titre_fr })
          .eq("id", traduction.id)
          .is("titre_fr", null)
          .select("id")
          .maybeSingle();
        if (majErreur) throw new Error("Enregistrement de traduction impossible : " + majErreur.message);
        if (maj?.id) enregistrees.push(traduction);
      }

      const { count: restants, error: comptageErreur } = await admin
        .from("prive_radar")
        .select("id", { count: "exact", head: true })
        .not("secteur", "is", null)
        .or("date_limite.gte." + aujourd + ",date_limite.is.null")
        .is("titre_fr", null);
      if (comptageErreur) throw new Error("Comptage des traductions restantes impossible : " + comptageErreur.message);

      const { error: usageErreur } = await admin.from("ia_usages").insert({ profil_id: moi.id, action });
      if (usageErreur) throw new Error("Enregistrement du quota IA impossible : " + usageErreur.message);

      return rep({
        resultat: {
          traductions: enregistrees,
          traduits: enregistrees.length,
          restants: restants ?? 0,
          termines: (restants ?? 0) === 0,
        },
      });
    }

    if (action === "texte_pub" || action === "image_pub") {
      const { data: p } = await admin.from("produits").select("id, vendeur_id, titre, description, prix, prix_barre, devise, unite, categorie, pays_livraison, statut").eq("id", String(corps.produit_id ?? "")).single();
      if (!p || (p.vendeur_id !== moi.id && moi.role !== "fondateur")) return rep({ erreur: "Ce produit n’est pas à vous" }, 403);
      const fiche = `Produit : ${p.titre}\nDescription : ${(p.description ?? "").slice(0, 600)}\nPrix : ${p.prix} ${p.devise} / ${p.unite}${p.prix_barre ? ` (au lieu de ${p.prix_barre})` : ""}\nCatégorie : ${p.categorie}\nLivraison : ${(p.pays_livraison ?? []).join(", ")}\nLien : https://makcisscapital.com/produit.html?id=${p.id}`;
      if (action === "texte_pub") {
        const langue = LANGUES[String(corps.langue ?? "fr")] ?? "français";
        const t = await claude(
          "Tu es le rédacteur publicitaire de MAKCISS CAPITAL, un marché mondial où l'on paie directement le vendeur vérifié et où la livraison est confirmée par photo. " +
          "Tu écris des textes courts, vivants et honnêtes : jamais de promesse que la fiche ne contient pas, jamais de faux avis, jamais de prix inventé. Réponds uniquement en JSON valide.",
          `Écris en ${langue} pour ce produit :\n${fiche}\n\nRéponds en JSON : {"tiktok": "texte TikTok/Instagram avec emojis, 4 à 6 lignes", "facebook": "texte Facebook plus complet avec le lien", "whatsapp": "message WhatsApp court avec le lien", "hashtags": "10 hashtags séparés par des espaces", "promptImage": "prompt détaillé en anglais pour générer une photo publicitaire réaliste du produit, sans texte ni logo", "promptVideo": "prompt détaillé en anglais pour une vidéo verticale de 10 secondes"}`,
          1400);
        const json = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
        await admin.from("ia_usages").insert({ profil_id: moi.id, action });
        return rep({ resultat: json });
      }
      // Image : générée puis rangée dans le dossier du vendeur
      const consigneImage = `Professional advertising photo of: ${p.titre}. ${(p.description ?? "").slice(0, 300)}. Realistic, bright natural light, clean modern background, product centered, no text, no logo, no brand names, no people's faces.`;
      if (CF) {
        const res = await cloudflare("@cf/black-forest-labs/flux-1-schnell", { prompt: consigneImage, steps: 6 });
        const b64cf = String(res.image ?? "");
        if (!b64cf) throw new Error("Image vide");
        const oct = Uint8Array.from(atob(b64cf), (c) => c.charCodeAt(0));
        const ch = `${moi.id}/ia-${p.id}-${Date.now()}.jpg`;
        const { error: e2 } = await admin.storage.from("publicites").upload(ch, oct, { contentType: "image/jpeg" });
        if (e2) throw new Error(e2.message);
        await admin.from("ia_usages").insert({ profil_id: moi.id, action });
        return rep({ resultat: { url: admin.storage.from("publicites").getPublicUrl(ch).data.publicUrl, chemin: ch } });
      }
      const r = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST", headers: { Authorization: "Bearer " + CLE_IMAGE, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "gpt-image-1", size: "1024x1024", n: 1,
          prompt: consigneImage }),
        signal: AbortSignal.timeout(120000),
      });
      if (!r.ok) throw new Error("Service d’images : " + r.status);
      const d = await r.json();
      const b64 = d.data?.[0]?.b64_json;
      if (!b64) throw new Error("Image vide");
      const octets = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const chemin = `${moi.id}/ia-${p.id}-${Date.now()}.png`;
      const { error } = await admin.storage.from("publicites").upload(chemin, octets, { contentType: "image/png" });
      if (error) throw new Error(error.message);
      await admin.from("ia_usages").insert({ profil_id: moi.id, action });
      return rep({ resultat: { url: admin.storage.from("publicites").getPublicUrl(chemin).data.publicUrl, chemin } });
    }

    // Message d'affaire réécrit par l'IA : fondateur seulement, avec double protection
    if (action === "message") {
      if (moi.role !== "fondateur") return rep({ erreur: "Réservé au fondateur" }, 403);
      const aal = JSON.parse(atob(jeton.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))?.aal;
      if (aal !== "aal2") return rep({ erreur: "Double protection exigée" }, 403);
      const texte = String(corps.texte ?? "").slice(0, 2000);
      const consigne = String(corps.consigne ?? "plus clair, plus court et plus convaincant").slice(0, 200);
      const t = await claude(
        "Tu es le négociateur de MAKCISS CAPITAL, intermédiaire honnête entre acheteurs et vendeurs. Tu réécris un message sans jamais inventer de fait, de prix, de délai ni de promesse, " +
        "en gardant toutes les informations et la condition de commission. Tu réponds uniquement avec le message réécrit, dans la même langue que l'original.",
        `Réécris ce message (${consigne}) :\n\n${texte}`, 900);
      await admin.from("ia_usages").insert({ profil_id: moi.id, action });
      return rep({ resultat: t });
    }
  } catch (e) {
    return rep({ erreur: String(e instanceof Error ? e.message : e).slice(0, 200) }, 502);
  }
  return rep({ erreur: "Action inconnue" }, 400);
});
