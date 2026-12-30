// Porte de l'atelier clients. GitHub fabrique, cette porte seule lit et écrit : la signature GitHub (OIDC), le dépôt, la branche et le fichier sont vérifiés.
// GET ?fichier=JETON : le client ouvre sa vidéo ou son affiche (lien privé, renouvelé à chaque visite). Aucune décision d'argent ici.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks")), DEPOT = "Makancissoko999-hue/makcisscapital-site.", BOITE = "commandes-video", SITE = "https://makcisscapital.com";
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "", DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, nom = (c: { jeton: string; version: number; offre: string }) => `${c.jeton}/livraison-${c.version}.${c.offre === "affiche" ? "jpg" : "mp4"}`;
// Une idée de « Créations » donne 1, 3 ou 15 fichiers selon le niveau. Le premier garde le nom habituel, les autres portent un numéro.
type Mots = { idee?: string; niveau?: string } | null; const LG: Record<string, string> = { fr: "Français", es: "Español", en: "English" };
const PIECES: Record<string, string[]> = { fr: ["Affiche A4", "Publication", "Story", "Liste de prix", "Carte cadeau", "Carte de visite", "Vidéo"], es: ["Cartel A4", "Publicación", "Story", "Lista de precios", "Tarjeta regalo", "Tarjeta de visita", "Vídeo"], en: ["A4 poster", "Post", "Story", "Price list", "Gift card", "Business card", "Video"] };
function pieces(c: { offre: string; langue: string; mots: Mots }) {
  const n = c.mots?.idee ? c.mots.niveau ?? "simple" : "simple", N = PIECES[c.langue] ?? PIECES.fr, L = c.offre === "affiche" ? (n === "max" ? [0, 2, 3, 4, 5] : n === "pro" ? [0, 1, 2] : [0]) : [6];
  return n === "max" ? [c.langue, ...["fr", "es", "en"].filter((g) => g !== c.langue)].flatMap((g) => L.map((k) => `${N[k]} · ${LG[g]}`)) : L.map((k) => N[k]);
}
const numero = (f: string, k: number) => k ? f.replace(/\.(jpg|mp4)$/, `-${k + 1}.$1`) : f;
async function verifie(j: string | null) {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-atelier" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/atelier-clients.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "workflow_run"].includes(String(p.event_name));
  } catch { return false; }
}
const LETTRE = {
  fr: ["Votre commande est prête", "Votre commande est prête. Ouvrez votre page pour la voir et la télécharger. Une correction est comprise pendant 7 jours. Le fichier reste disponible 90 jours.", "Ouvrir ma page"],
  es: ["Tu pedido está listo", "Tu pedido está listo. Abre tu página para verlo y descargarlo. Tienes una corrección incluida durante 7 días. El archivo está disponible 90 días.", "Abrir mi página"],
  en: ["Your order is ready", "Your order is ready. Open your page to view and download it. One round of changes is included for 7 days. The file stays available for 90 days.", "Open my page"],
};
async function prevenir(c: { id: number; jeton: string; email: string | null; langue: "fr" | "es" | "en"; version: number }) {
  if (!RESEND || !c.email) return "sans email";
  const cle = `video-${c.id}-${c.version}`, { data: place } = await sb.rpc("reserver_envoi", { p_cle: cle, p_genre: "video", p_email: c.email }); if (place !== "ok") return String(place);
  const [objet, texte, bouton] = LETTRE[c.langue] ?? LETTRE.fr, lien = `${SITE}/video-pro.html#${c.jeton}`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + RESEND, "Content-Type": "application/json", "Idempotency-Key": cle }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ from: DE, to: [c.email], subject: objet, text: `${texte}\n\n${lien}\n\nMAKCISS CAPITAL`, html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1B2150;max-width:600px"><p>${texte}</p><p><a href="${lien}" style="display:inline-block;background:#1B2150;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${bouton}</a></p><p style="font-size:13px;color:#666">MAKCISS CAPITAL</p></div>` }) });
  if (!r.ok) { await sb.rpc("envoi_rate", { p_cle: cle, p_erreur: String(r.status), p_compte: r.status < 500 }); return "refus " + r.status; }
  await sb.rpc("envoi_parti", { p_cle: cle, p_ids: [] }); return "envoyé";
}
async function ranger() {
  const { data } = await sb.rpc("atelier_clients_a_effacer"); let n = 0;
  for (const j of (data ?? []) as string[]) {
    const { data: f } = await sb.storage.from(BOITE).list(j); if (f?.length) { const { error } = await sb.storage.from(BOITE).remove(f.map((x) => `${j}/${x.name}`)); if (error) continue; }
    await sb.from("commandes_video").update({ statut: "annulee" }).eq("jeton", j).in("statut", ["devis", "acceptee"]); await sb.from("commandes_video").update({ fichiers_effaces_le: new Date().toISOString() }).eq("jeton", j); n++;
  }
  return n;
}
Deno.serve(async (req) => {
  if (req.method === "GET") {
    const tous = new URL(req.url).searchParams.get("liste") ?? "";
    if (UUID.test(tous)) {
      const CORS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" }, { data: c } = await sb.from("commandes_video").select("jeton,offre,version:corrections,mots,langues_video").eq("jeton", tous).in("statut", ["livree", "terminee"]).not("mots", "is", null).maybeSingle(); if (!c) return Response.json({ fichiers: [] }, { status: 404, headers: CORS });
      const P = pieces({ ...c, langue: c.langues_video[0] }), { data: s } = await sb.storage.from(BOITE).createSignedUrls(P.map((_, k) => numero(nom(c), k)), 3600);
      return Response.json({ fichiers: P.map((x, k) => ({ nom: x, url: s?.[k]?.signedUrl })).filter((x) => x.url) }, { headers: CORS });
    }
    const j = new URL(req.url).searchParams.get("fichier") ?? ""; if (!UUID.test(j)) return new Response("Introuvable", { status: 404 });
    const { data: c } = await sb.from("commandes_video").select("jeton,offre,version:corrections,statut").eq("jeton", j).in("statut", ["livree", "terminee"]).not("mots", "is", null).maybeSingle();
    const { data: s } = c ? await sb.storage.from(BOITE).createSignedUrl(nom(c), 3600) : { data: null };
    return s?.signedUrl ? new Response(null, { status: 302, headers: { Location: s.signedUrl, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } }) : new Response("Ce fichier n’est plus disponible.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d = await req.json().catch(() => ({}));
  if (d.action === "prendre") {
    const efface = await ranger(), { data: c, error } = await sb.rpc("atelier_clients_prendre"); if (error) return Response.json({ erreur: error.message }, { status: 500 }); if (!c) return Response.json({ commande: null, efface });
    const B = sb.storage.from(BOITE), { data: f } = await B.list(c.jeton), photos = (f ?? []).map((x) => x.name).filter((x) => /^[1-6]\.jpg$/.test(x)).sort();
    const { data: lire } = await B.createSignedUrls(photos.map((x) => `${c.jeton}/${x}`), 3600), { data: ecrire, error: e2 } = await B.createSignedUploadUrl(nom(c), { upsert: true });
    if (e2 || !ecrire) { await sb.rpc("atelier_clients_rate", { p_id: c.id, p_faute: "dépôt impossible", p_fin: false }); return Response.json({ erreur: "dépôt" }, { status: 500 }); }
    let depots: string[] = [ecrire.signedUrl];
    if (c.mots?.idee) { const E = await Promise.all(pieces(c).slice(1).map((_, k) => B.createSignedUploadUrl(numero(nom(c), k + 1), { upsert: true }))); if (E.some((x) => !x.data)) { await sb.rpc("atelier_clients_rate", { p_id: c.id, p_faute: "dépôt impossible", p_fin: false }); return Response.json({ erreur: "dépôt" }, { status: 500 }); } depots = depots.concat(E.map((x) => x.data!.signedUrl)); }
    const { jeton: _, ...reste } = c; return Response.json({ commande: { ...reste, photos: (lire ?? []).map((x) => x.signedUrl), depot: ecrire.signedUrl, depots } });
  }
  if (d.action === "livrer") { const { data: c, error } = await sb.rpc("atelier_clients_livrer", { p_id: Number(d.id) }); if (error || !c) return Response.json({ erreur: error?.message ?? "fichier absent" }, { status: 409 }); return Response.json({ livre: true, email: await prevenir(c).catch(() => "échec") }); }
  if (d.action === "rate") { const { error } = await sb.rpc("atelier_clients_rate", { p_id: Number(d.id), p_faute: String(d.faute ?? "").slice(0, 200), p_fin: d.fin === true }); return Response.json({ note: !error }); }
  return new Response("Action inconnue", { status: 400 });
});
