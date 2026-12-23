// Agent Diffuseur : publie sur la page Facebook et le compte Instagram du fondateur ce que l'Agent Publicitaire a écrit.
// GET  : retour de Facebook après « Relier ma page » (code + jeton d'état à usage unique, créé par la base pour le fondateur).
// POST : appelé par la base seulement (secret). Il ne lit aucun message, n'écrit à personne et ne dépense rien.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const G = "https://graph.facebook.com/v25.0", RETOUR = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/diffuseur", APP = "https://makcisscapital.com/app.html";
type O = Record<string, any>;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const aller = (etat: string) => new Response(null, { status: 302, headers: { Location: APP + "?reseaux=" + etat + "#prive/reseaux", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
class Refus extends Error { sur: boolean; constructor(m: string, sur: boolean) { super(m); this.sur = sur; } } // sur : Facebook a répondu non, rien n'a été publié
async function graph(chemin: string, corps: O, methode = "GET"): Promise<O> {
  const p = new URLSearchParams(Object.entries(corps).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
  const r = await fetch(G + chemin + (methode === "GET" ? "?" + p : ""), { method: methode, ...(methode === "POST" ? { body: p } : {}), signal: AbortSignal.timeout(30000) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.error) throw new Refus(String(d?.error?.message ?? "Facebook ne répond pas (" + r.status + ")").slice(0, 200) + (d?.error?.code ? " [" + d.error.code + "]" : ""), !!d?.error && r.status < 500);
  return d;
}
async function secret(nom: string) { const { data } = await sb.rpc("diffuseur_secret", { p_nom: nom }); return data ? JSON.parse(data) : null; }
async function relier(u: URL) {
  const code = u.searchParams.get("code") ?? "", etat = u.searchParams.get("state") ?? "";
  if (!/^[0-9a-f]{48}$/.test(etat)) return aller("refuse");
  const { data: bon } = await sb.rpc("diffuseur_etat_valide", { p_etat: etat }); if (bon !== true) return aller("expire");
  if (!code) return aller("annule");
  try {
    const a = await secret("meta_app"); if (!a) return aller("cle");
    const court = await graph("/oauth/access_token", { client_id: a.id, client_secret: a.secret, redirect_uri: RETOUR, code });
    const long = await graph("/oauth/access_token", { grant_type: "fb_exchange_token", client_id: a.id, client_secret: a.secret, fb_exchange_token: court.access_token });
    const l = await graph("/me/accounts", { fields: "id,name,access_token,tasks,instagram_business_account{id,username}", limit: 25, access_token: long.access_token });
    const pages = (l.data ?? []).filter((p: O) => p.access_token && (p.tasks ?? ["CREATE_CONTENT"]).includes("CREATE_CONTENT")).map((p: O) => ({ id: p.id, nom: p.name, jeton: p.access_token, ig: p.instagram_business_account?.id ?? null, ig_nom: p.instagram_business_account?.username ?? null }));
    if (!pages.length) return aller("sanspage");
    const { error } = await sb.rpc("diffuseur_relier", { p_pages: pages }); return aller(error ? "erreur" : "ok");
  } catch (e) { await sb.rpc("diffuseur_note", { p_statut: "echec", p_texte: "Liaison refusée : " + String((e as Error).message) }); return aller("erreur"); }
}
async function publier(d: O, page: O): Promise<string> {
  if (d.lien) { const r = await fetch(d.lien, { signal: AbortSignal.timeout(12000) }); await r.body?.cancel(); if (!r.ok) throw new Refus("page du produit pas encore en ligne", true); }
  if (d.reseau === "facebook") {
    if (d.image) { const r = await graph("/" + page.id + "/photos", { url: d.image, caption: d.texte, access_token: page.jeton }, "POST"); return r.post_id ?? r.id; }
    return (await graph("/" + page.id + "/feed", { message: d.texte, link: d.lien, access_token: page.jeton }, "POST")).id;
  }
  if (!page.ig) throw new Refus("aucun compte Instagram professionnel relié à cette page", true);
  const c = await graph("/" + page.ig + "/media", { image_url: d.image, caption: d.texte, access_token: page.jeton }, "POST");
  for (let i = 0; i < 10; i++) { const s = await graph("/" + c.id, { fields: "status_code", access_token: page.jeton }); if (s.status_code === "FINISHED") break; if (s.status_code === "ERROR" || i === 9) throw new Refus("Instagram n’a pas accepté la photo", true); await pause(3000); }
  return (await graph("/" + page.ig + "/media_publish", { creation_id: c.id, access_token: page.jeton }, "POST")).id;
}
Deno.serve(async (req) => {
  if (req.method === "GET") return relier(new URL(req.url));
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const page = await secret("meta_page"); if (!page?.jeton) return Response.json({ attente: "page non reliée" });
  const { data: file, error } = await sb.rpc("diffuseur_prendre"); if (error) return Response.json({ erreur: error.message }, { status: 500 });
  const out: O[] = [];
  for (const d of file ?? []) {
    let r: O; try { r = { statut: "publiee", post: await publier(d, page) }; } catch (e) { const f = e as Refus; r = { statut: f.sur === true ? "refusee" : "incertaine", erreur: String(f.message).slice(0, 220) }; }
    await sb.rpc("diffuseur_rendre", { p_id: d.id, p_resultat: r }); out.push({ reseau: d.reseau, ...r });
  }
  return Response.json({ publies: out });
});
