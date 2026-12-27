// Agent Vidéos TikTok Shop : pour chaque produit TikTok Shop du créateur, l'IA prépare une
// vidéo PRÊTE À FILMER (accroche, plans, texte à l'écran, légende, hashtags) et la dépose dans
// « Textes prêts à poster » (prive_brouillons_pub). Le fondateur filme, tague le produit dans
// TikTok et publie lui-même : RIEN n'est posté automatiquement, rien n'est dépensé.
// Pas de lien : sur TikTok Shop la commission vient du produit taggé dans la vidéo.
// Appelé par GitHub seulement (identité OIDC signée : dépôt, branche et fichier exacts).
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const DEPOT = "Makancissoko999-hue/makcisscapital-site.";
const CF_COMPTE = Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "";
const CF_JETON = Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "";
const CF = Boolean(CF_COMPTE && CF_JETON);
const CLE_TEXTE = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const PAR_TOUR = 8;
const PLATEFORME = "TikTok Shop · vidéo à filmer";
type O = Record<string, any>;

async function verifie(j: string | null): Promise<boolean> {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-videos-tiktok-shop" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" &&
      p.job_workflow_ref === DEPOT + "/.github/workflows/videos-tiktok-shop.yml@refs/heads/main" &&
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
  "Tu es le scénariste vidéo de MAKCISS CAPITAL pour TikTok Shop. Tu écris une vidéo COURTE prête à filmer " +
  "au téléphone pour un produit que le créateur peut taguer dans TikTok Shop. Règles strictes : reste honnête, " +
  "AUCUNE promesse de résultat, AUCUNE allégation santé/médicale ni amincissante (ce sont des compléments ou de l'hygiène), " +
  "pas de faux avis, pas de prix inventé. Ton léger, authentique, angle routine/curiosité/lifestyle. " +
  "Écris en français. Réponds UNIQUEMENT en JSON valide.";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  if (!CF && !CLE_TEXTE) return Response.json({ arret: "IA non branchée" });
  try {
    const { data: ok } = await sb.rpc("agents_autorises");
    if (ok !== true) return Response.json({ arret: true });

    const { data: prods } = await sb.from("produits_tiktok_shop").select("titre, prix, devise, commission, categorie, angle, image, lien").eq("actif", true).limit(60);
    if (!prods?.length) return Response.json({ rien: "aucun produit TikTok Shop" });

    const { data: deja } = await sb.from("prive_brouillons_pub").select("texte").eq("plateforme", PLATEFORME).eq("statut", "a_publier");
    const faits = (deja ?? []).map((b: O) => String(b.texte));
    const aFaire = prods.filter((p: O) => !faits.some((t) => t.includes(p.titre))).slice(0, PAR_TOUR);
    if (!aFaire.length) return Response.json({ rien: "toutes les vidéos sont déjà prêtes" });

    let ecrits = 0;
    const pannes: string[] = [];
    for (const p of aFaire) {
      try {
        const prix = p.prix != null ? `${p.prix} ${p.devise ?? "EUR"}` : "voir en boutique";
        const com = p.commission != null ? `${p.commission} €/vente` : "commission TikTok Shop";
        const fiche = `Produit : ${p.titre}\nPrix : ${prix}\nCatégorie : ${p.categorie ?? ""}\nAngle suggéré : ${p.angle ?? ""}`;
        const brut = await redacteur(SYSTEME,
          `Écris une vidéo TikTok prête à filmer pour ce produit :\n${fiche}\n\nRéponds en JSON : {"hook": "accroche parlée des 3 premières secondes", "plan1": "ce qu'on filme au plan 1", "plan2": "plan 2", "plan3": "plan 3", "ecran": "texte court à afficher à l'écran", "legende": "légende du post, 1 à 2 phrases", "hashtags": "7 hashtags séparés par des espaces dont #tiktokshop"}`,
          1100);
        const j = JSON.parse(brut.slice(brut.indexOf("{"), brut.lastIndexOf("}") + 1)) as O;
        const texte =
          `🎬 Vidéo — ${p.titre} (${prix}) · tu gagnes ${com}\n` +
          `Produit exact à taguer : ${p.titre}\n` +
          `Image du produit : ${p.image ?? "(copie-la depuis ton TikTok Shop)"}\n` +
          (p.lien ? `Fiche TikTok Shop : ${p.lien}\n` : "") +
          `Durée : 15-20 s\n\n` +
          `Accroche (0-3 s) : ${String(j.hook ?? "").trim()}\n` +
          `Plan 1 : ${String(j.plan1 ?? "").trim()}\n` +
          `Plan 2 : ${String(j.plan2 ?? "").trim()}\n` +
          `Plan 3 : ${String(j.plan3 ?? "").trim()}\n` +
          `Texte à l'écran : ${String(j.ecran ?? "").trim()}\n\n` +
          `Légende : ${String(j.legende ?? "").trim()}\n` +
          `${String(j.hashtags ?? "").trim()}\n\n` +
          `👉 Au montage : « + Produits » dans l'éditeur TikTok → tague « ${p.titre} » (celui ci-dessus, pas un autre). La commission se déclenche toute seule. Compte pour l'objectif du mois.`;
        const { error } = await sb.from("prive_brouillons_pub").insert({ produit_id: null, plateforme: PLATEFORME, texte, source: "ia" });
        if (error) { pannes.push(p.titre + " : " + error.message); continue; }
        ecrits++;
      } catch (e) { pannes.push((p.titre ?? "?") + " : " + String((e as Error).message).slice(0, 100)); }
    }
    if (pannes.length) await sb.rpc("alerter", { p_agent: "videos-tiktok-shop", p_gravite: "attention", p_titre: "Vidéos TikTok Shop : " + pannes.length + " en échec", p_detail: pannes.join(" · ").slice(0, 900), p_type: "annonces", p_id: null, p_empreinte: "videos-tiktok-shop-" + new Date().toISOString().slice(0, 10) }).then(() => {}, () => {});
    return Response.json({ ecrits, restants: prods.length - faits.length - ecrits, pannes: pannes.length });
  } catch (e) { console.error("videos-tiktok-shop", (e as Error).message.slice(0, 150)); return new Response("Erreur", { status: 500 }); }
});
