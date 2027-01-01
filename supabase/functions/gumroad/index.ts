// Agent Gumroad : fiche en brouillon, fichiers, images ; mise en vente seulement quand le fondateur l'a décidé (statut « a_vendre » écrit par la base).
// Appelé par la base seulement (secret). La clé reste dans le coffre. Il ne lit ni nom ni email d'acheteur.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const API = "https://api.gumroad.com/v2", SITE = "https://makcisscapital.com/";
type O = Record<string, any>;
class Refus extends Error {}
let CLE = "";
async function gum(chemin: string, methode = "GET", corps?: O): Promise<O> {
  const r = await fetch(API + chemin, { method: methode, headers: { Authorization: "Bearer " + CLE, ...(corps ? { "Content-Type": "application/json" } : {}) }, body: corps ? JSON.stringify(corps) : undefined, signal: AbortSignal.timeout(50000) });
  const d = await r.json().catch(() => null);
  if (r.status === 401 || r.status === 403) throw new Refus("Gumroad ne reconnaît pas la clé, ou elle n’a pas l’accès complet (« Full access »).");
  const m = String(d?.message ?? d?.error ?? "");
  // Les deux demandes les plus courantes, dites en français
  if (d?.success === false && /confirm/i.test(m) && /email/i.test(m)) throw new Refus("Gumroad attend que vous confirmiez votre email. Ouvrez le message de Gumroad et touchez le lien.");
  if (d?.success === false && /seller plan|\/month/i.test(m)) throw new Refus("Gumroad demande un abonnement payant à ce compte pour mettre en vente (" + (m.match(/\$\d+/)?.[0] ?? "prix sur leur site") + " par mois). Rien n’est payé et rien n’est en vente. À vous de décider.");
  if (d?.success === false && /payment|payout|merchant|bank/i.test(m)) throw new Refus("Gumroad attend que vous disiez où recevoir l’argent. Faites-le dans ses réglages de paiement.");
  if (!r.ok || !d || d.success === false) throw new Refus("Gumroad : " + String(d?.message ?? d?.error ?? "pas de réponse (" + r.status + ")").slice(0, 200));
  return d;
}
const noter = (p: O) => sb.rpc("gumroad_rendre", { p });
// Retrouve la fiche par son adresse : si une réponse s'est perdue, on ne crée jamais un double
async function retrouver(permalien: string): Promise<O | null> {
  let page = "";
  for (let i = 0; i < 20; i++) {
    const d = await gum("/products" + (page ? "?page_key=" + encodeURIComponent(page) : "")), p = (d.products ?? []).find((x: O) => x.custom_permalink === permalien); if (p) return p;
    if (!d.next_page_key) return null; page = d.next_page_key;
  }
  return null;
}
async function televerser(chemin: string, nom: string): Promise<string> {
  const { data, error } = await sb.storage.from("numeriques").download(chemin); if (error || !data) throw new Error("Fichier introuvable : " + nom);
  const o = new Uint8Array(await data.arrayBuffer()), p = await gum("/files/presign", "POST", { filename: nom, file_size: o.length }); if (p.parts.length !== 1) throw new Error("Fichier trop gros : " + nom);
  const r = await fetch(p.parts[0].presigned_url, { method: "PUT", body: o, signal: AbortSignal.timeout(50000) }); await r.body?.cancel(); const etag = r.headers.get("etag"); if (!r.ok || !etag) throw new Error("Envoi refusé : " + nom);
  return (await gum("/files/complete", "POST", { upload_id: p.upload_id, key: p.key, parts: [{ part_number: 1, etag }] })).file_url;
}
const SANS = (n: string) => n.replace(/\.(xlsx|html|txt)$/, "");
const LG: O = { all: "English · Español · Français", en: "English", es: "Español", fr: "Français" };
async function preparer(t: O): Promise<O> {
  const f = t.fiche, F: O[] = [...t.fichiers].sort((a, b) => Object.keys(LG).indexOf(a.langue) - Object.keys(LG).indexOf(b.langue) || (a.genre === "vide" ? -1 : 1)); let p = await retrouver(f.permalien);
  if (p?.published) throw new Refus("Cette fiche est déjà en vente sur Gumroad. Retirez-la d’abord.");
  // Mêmes fichiers déjà en place : on ne renvoie rien
  const complet = p ? (await gum("/products/" + encodeURIComponent(p.id))).product : null, dejaLa = !!t.installee && t.installee === t.empreinte && (complet?.files ?? []).length === F.length;
  const base: O = { name: f.nom, description: f.description, price: Math.round(Number(t.prix) * 100), price_currency_type: "eur", tags: f.mots, custom_summary: f.resume };
  if (!dejaLa) {
    const ids = F.map(() => ["cli-upload-" + crypto.randomUUID(), crypto.randomUUID()]), files: O[] = []; for (const [i, x] of F.entries()) files.push({ id: ids[i][0], url: await televerser(t.numerique + "/" + t.empreinte + "/" + x.nom, x.nom), display_name: SANS(x.nom) });
    const contenu: O[] = []; F.forEach((x, i) => { if (i === 0 || F[i - 1].langue !== x.langue) contenu.push({ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: LG[x.langue] }] }); contenu.push({ type: "fileEmbed", attrs: { id: ids[i][0], uid: ids[i][1], collapsed: false } }); }); contenu.push({ type: "paragraph" });
    // Une fiche qui existe est mise à jour sur place : on n'efface jamais un produit, un client l'a peut-être acheté
    const contenus = { files, rich_content: [{ title: "Files", description: { type: "doc", content: contenu } }] };
    if (p) p = (await gum("/products/" + encodeURIComponent(p.id), "PUT", { ...base, ...contenus })).product; else {
    const cat = await gum("/categories").then((d) => (d.categories ?? []).find((c: O) => c.path === f.categorie)?.id).catch(() => null);
    const corps: O = { ...base, native_type: "digital", draft: true, custom_permalink: f.permalien, ...contenus, ...(cat ? { taxonomy_id: cat } : {}) };
    p = (await gum("/products", "POST", { ...corps, refund_period: "14" }).catch((e) => /refund/i.test(e.message) ? gum("/products", "POST", corps) : Promise.reject(e))).product; }
  } else p = (await gum("/products/" + encodeURIComponent(p!.id), "PUT", base)).product;
  if (p!.published) { await gum("/products/" + encodeURIComponent(p!.id) + "/disable", "PUT"); throw new Error("Gumroad l’avait mise en vente : je l’ai retirée."); }
  const deja = (p!.covers ?? []).length; for (const c of f.couvertures.slice(deja)) await gum("/products/" + encodeURIComponent(p!.id) + "/covers", "POST", { url: SITE + c });
  return { statut: "brouillon", produit_id: p!.id, url: p!.short_url, installee: t.empreinte };
}
// Ce qu'un acheteur reçoit vraiment : chaque fichier attendu est là, avec le bon nom et la bonne taille, et il est posé dans la page de téléchargement. Gumroad ne montre pas un fichier perdu.
function livraison(p: O, t: O): O {
  const attendus: O[] = t.fichiers ?? [], la: O[] = p.files ?? [], page = JSON.stringify(p.rich_content ?? []), manque: string[] = [];
  for (const a of attendus) {
    const f = la.find((x) => SANS(String(x.name ?? "")) === SANS(a.nom));
    if (!f) manque.push(a.nom + " : absent"); else if (f.size != null && a.taille && Number(f.size) !== Number(a.taille)) manque.push(a.nom + " : taille différente"); else if (!page.includes(String(f.id))) manque.push(a.nom + " : pas dans la page de l’acheteur");
  }
  if (p.price !== Math.round(Number(t.prix) * 100) || p.currency !== "eur") manque.push("prix différent de celui que vous avez choisi");
  return { ok: attendus.length > 0 && !manque.length, fichiers: la.length, attendus: attendus.length, manque: manque.slice(0, 8), le: new Date().toISOString() };
}
async function faire(t: O): Promise<O> {
  if (t.statut === "a_preparer") return preparer(t);
  const lire = async () => (await gum("/products/" + encodeURIComponent(t.produit_id))).product; let p = await lire();
  if (t.statut === "a_vendre") {
    if (p.price !== Math.round(Number(t.prix) * 100) || p.currency !== "eur") throw new Refus("Le prix sur Gumroad n’est pas celui que vous avez choisi. Retirez-la, puis préparez-la de nouveau.");
    const l = livraison(p, t); if (!l.ok) throw new Refus("L’acheteur ne recevrait pas tout : " + l.manque.join(", ") + ". Rien n’est mis en vente.");
    if (!p.published) { await gum("/products/" + encodeURIComponent(p.id) + "/enable", "PUT"); p = await lire(); } if (!p.published) throw new Refus("Gumroad n’a pas accepté la mise en vente."); return { statut: "en_vente", url: p.short_url };
  }
  if (t.statut === "a_retirer") { if (p.published) { await gum("/products/" + encodeURIComponent(p.id) + "/disable", "PUT"); p = await lire(); } if (p.published) throw new Refus("Gumroad ne l’a pas retiré."); return { statut: "retire" }; }
  // Suivi : on dit ce que Gumroad montre vraiment
  return { ...(t.installee === t.empreinte ? { livraison: livraison(p, t) } : {}), ventes: Number(p.sales_count ?? 0), url: p.short_url, statut: p.published ? "en_vente" : t.statut === "en_vente" ? "retire" : t.statut };
}
Deno.serve(async (req) => {
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (req.method !== "POST" || !s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const { data: w, error } = await sb.rpc("gumroad_travail"); if (error) return Response.json({ erreur: error.message }, { status: 500 }); if (!w) return Response.json({ attente: "compte non relié" });
  CLE = w.cle;
  try { const u = (await gum("/user")).user; await noter({ compte: { etat: "ok", nom: u.name || u.url || "Compte Gumroad", adresse: u.url ?? null, le: new Date().toISOString() } }); }
  catch (e) { await noter({ compte: { etat: "echec", erreur: (e as Error).message, le: new Date().toISOString() } }); return Response.json({ erreur: (e as Error).message }); }
  const out: O[] = [];
  for (const t of w.travaux) { let r: O; try { r = await faire(t); } catch (e) { r = { erreur: String((e as Error).message).slice(0, 220) }; } await noter({ numerique: t.numerique, avant: t.statut, ...r }); out.push({ numerique: t.numerique, ...r }); }
  return Response.json({ fait: out });
});
