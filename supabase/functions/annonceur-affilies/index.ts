// Agent Annonceur affiliés : pour chaque produit affilié publié, l'IA écrit une vraie publicité
// (TikTok/Instagram, Facebook, WhatsApp, hashtags) à partir des VRAIES informations du produit, avec le
// lien de commission, et la dépose dans « Textes prêts à poster » (prive_brouillons_pub). Le fondateur
// copie, publie et valide lui-même : RIEN n'est posté automatiquement, rien n'est dépensé, personne n'est contacté.
// Appelé par GitHub seulement (identité OIDC signée : dépôt, branche et fichier exacts).
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
import { fautePub, partieLibre, textePropre } from "./controle.js";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const DEPOT = "Makancissoko999-hue/makcisscapital-site.";
const CF_COMPTE = Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "";
const CF_JETON = Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "";
const CF = Boolean(CF_COMPTE && CF_JETON);
const CLE_TEXTE = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const PAR_TOUR = 12; // chaque texte peut demander deux essais : au-delà, le passage serait coupé avant la fin. Le reste est fait au passage suivant
type O = Record<string, any>;

async function verifie(j: string | null): Promise<boolean> {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-annonceur-affilies" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" &&
      p.job_workflow_ref === DEPOT + "/.github/workflows/annonceur-affilies.yml@refs/heads/main" &&
      ["schedule", "workflow_dispatch"].includes(String(p.event_name));
  } catch { return false; }
}
async function cloudflare(modele: string, entree: unknown): Promise<O> {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_COMPTE}/ai/run/${modele}`, {
    method: "POST", headers: { Authorization: "Bearer " + CF_JETON, "Content-Type": "application/json" },
    body: JSON.stringify(entree), signal: AbortSignal.timeout(90000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.success === false) throw new Error("IA Cloudflare : " + r.status + " " + JSON.stringify(d.errors ?? "").slice(0, 120));
  return d.result ?? {};
}
async function redacteur(systeme: string, demande: string, max = 1200): Promise<string> {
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
const SYSTEME =
  "Tu es le rédacteur publicitaire de MAKCISS CAPITAL. Tu écris la publicité d'un produit PARTENAIRE : le client achète chez le partenaire " +
  "et MAKCISS peut toucher une commission. Tes textes sont courts, vivants et honnêtes : jamais de promesse ni de prix qui ne sont pas dans la fiche, " +
  "jamais de faux avis. Jamais « notre » ni « nos » : le produit appartient au partenaire. Jamais de promesse de santé, de minceur ou de jeunesse, jamais « secret », « de confiance » ou « meilleur ». Aucun chiffre absent de la fiche. N'écris jamais le mot WhatsApp dans un texte : pour commander, on dit MAKCISS CAPITAL. Écris en français. Réponds UNIQUEMENT en JSON valide.";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  if (!CF && !CLE_TEXTE) { console.log("annonceur-affilies diag", JSON.stringify({ cf: CF, cleTexte: Boolean(CLE_TEXTE) })); return Response.json({ arret: "IA non branchée" }); }
  try {
    const { data: ok } = await sb.rpc("agents_autorises");
    if (ok !== true) return Response.json({ arret: true });

    // Produits affiliés publiés qui n'ont pas encore de texte écrit par l'IA
    const { data: prods } = await sb.from("produits_partenaires")
      .select("id, titre, description, prix, devise, lien, image, partenaire_nom, categorie, pays")
      .eq("statut", "publie").not("lien", "is", null).order("id").limit(1000);
    if (!prods?.length) return Response.json({ rien: "aucun produit affilié publié" });
    // Commande chez nous : la publicité mène à la page du produit sur makcisscapital.com, jamais à WhatsApp (décision du fondateur, 27/12)
    for (const p of prods as O[]) if (/\/\/wa\.me\//.test(p.lien)) p.lien = `https://makcisscapital.com/pa/${p.id}.html`;

    const { data: dejaIa } = await sb.from("prive_brouillons_pub").select("texte").is("produit_id", null).eq("source", "ia").eq("statut", "a_publier");
    const faits = new Set((dejaIa ?? []).map((b: O) => String(b.texte)));
    const ficheDe = (p: O) => ({ titre: p.titre, description: p.description, prix: p.prix, devise: p.devise, partenaire: p.partenaire_nom });
    // Un texte déjà écrit mais fautif est refait : il ne compte pas comme fait
    const manquants = prods.filter((p: O) => p.lien && ![...faits].some((t) => t.includes(p.lien) && t.startsWith("Publicité") && !fautePub(partieLibre(t), ficheDe(p)))), reste = manquants.length;
    // Les textes fautifs d'abord, puis les produits qui n'en ont pas
    const dejaEcrit = (p: O) => [...faits].some((t) => t.includes(p.lien)), aFaire = [...manquants.filter(dejaEcrit), ...manquants.filter((p: O) => !dejaEcrit(p))].slice(0, PAR_TOUR);
    console.log("annonceur-affilies diag", JSON.stringify({ cf: CF, cleTexte: Boolean(CLE_TEXTE), prods: prods.length, dejaIa: faits.size, aFaire: aFaire.length }));
    if (!aFaire.length) return Response.json({ rien: "tout est déjà rédigé par l'IA" });

    // La mémoire de l'École : les leçons prouvées du métier guident l'écriture. Une panne ici ne bloque pas le travail
    const { data: s } = await sb.rpc("ecole_savoir", { p_classes: [3, 4, 9, 36, 47, 67], p_nombre: 5 });
    const savoir = s ? "\n\nCe que notre École a appris (des conseils, jamais des faits à citer) :\n" + String(s).slice(0, 2500) : "";
    let ecrits = 0;
    const pannes: string[] = [];
    for (const p of aFaire) {
      try {
        const prix = p.prix != null ? `${p.prix} ${p.devise ?? "EUR"}` : "voir chez le partenaire";
        const fiche = `Produit : ${p.titre}\nDescription : ${(p.description ?? "").slice(0, 500)}\nPrix : ${prix}\nPartenaire : ${p.partenaire_nom ?? "partenaire"}\nCatégorie : ${p.categorie ?? ""}\nPays : ${(p.pays ?? []).join(", ")}`;
        let bon = "", mots = "", refus: string | null = null;
        for (let essai = 0; essai < 2 && !bon; essai++) {
        const brut = await redacteur(SYSTEME + savoir,
          (refus ? `Ton premier texte a été refusé : ${refus}. Corrige cela.\n\n` : "") + `Écris la publicité de ce produit partenaire :\n${fiche}\n\nRéponds en JSON : {"tiktok": "texte TikTok/Instagram avec emojis, accroche forte, 3 à 5 lignes", "facebook": "texte Facebook un peu plus complet", "whatsapp": "message WhatsApp court", "hashtags": "8 hashtags séparés par des espaces, ciblés (voyage si c'est une eSIM)"}`,
          1200);
        let json: O = {}; try { json = JSON.parse(brut.slice(brut.indexOf("{"), brut.lastIndexOf("}") + 1)); } catch { /* réponse illisible : deuxième essai, puis texte simple */ }
        const t = String(json.tiktok ?? "").trim(); refus = fautePub(t, ficheDe(p)); if (!refus) bon = t;
        mots = String(json.hashtags ?? "").split(/\s+/).map((h) => h.replace(/^#*/, "")).filter((h) => h && !fautePub("#".repeat(25) + " " + h, ficheDe(p))).map((h) => "#" + h).join(" ");
        }
        if (!bon) { bon = textePropre(ficheDe(p)); console.log("annonceur-affilies refus", p.id, refus); }
        // La mention « Publicité » passe en premier : le lecteur doit la voir tout de suite
        const texte = "Publicité · lien partenaire (" + (p.partenaire_nom ?? "partenaire") + ")\n\n" + bon + "\n\n" +
          "Commander ici : " + p.lien + "\n\n" +
          (mots ? mots + "\n\n" : "") +
          "Visuel à joindre : " + (p.image ?? "(aucune image)");
        // Remplace l'ancien brouillon « manuel » de ce produit, s'il y en a un
        const { data: vieux } = await sb.from("prive_brouillons_pub").select("id, texte").is("produit_id", null).eq("statut", "a_publier");
        const aEffacer = (vieux ?? []).filter((b: O) => String(b.texte).includes(p.lien)).map((b: O) => b.id);
        if (aEffacer.length) await sb.from("prive_brouillons_pub").delete().in("id", aEffacer);
        const { error } = await sb.from("prive_brouillons_pub").insert({ produit_id: null, plateforme: "TikTok · Instagram · Facebook · WhatsApp", texte, source: "ia" });
        if (error) { pannes.push(p.titre + " : " + error.message); continue; }
        ecrits++;
      } catch (e) { pannes.push((p.titre ?? "?") + " : " + String((e as Error).message).slice(0, 100)); }
    }
    // sb.rpc() n'a pas de .catch : une alerte ratée est ignorée avec then(ok, erreur)
    if (pannes.length) await sb.rpc("alerter", { p_agent: "annonceur-affilies", p_gravite: "attention", p_titre: "Annonceur affiliés : " + pannes.length + " texte(s) en échec", p_detail: pannes.join(" · ").slice(0, 900), p_type: "annonces", p_id: null, p_empreinte: "annonceur-affilies-" + new Date().toISOString().slice(0, 10) }).then(() => {}, () => {});
    return Response.json({ ecrits, restants: reste - ecrits, pannes: pannes.length });
  } catch (e) { console.error("annonceur-affilies", (e as Error).message.slice(0, 150)); return new Response("Erreur", { status: 500 }); }
});
