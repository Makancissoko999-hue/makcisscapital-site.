// Agent CJ : cherche des produits stockés en Europe chez CJ Dropshipping (API officielle), calcule le vrai coût et propose un prix.
// Il n'achète rien, ne paie rien et ne publie rien : le fondateur décide. La clé vit chiffrée dans le coffre de la base.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const API = "https://developers.cjdropshipping.com/api2.0/v1/";
type O = Record<string, any>;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const maintenant = () => new Date().toISOString();
const IDEES: [string, string][] = [["kitchen organizer", "Maison et mobilier"], ["storage box", "Maison et mobilier"], ["backpack", "Textile et mode"], ["car organizer", "Automobile et pièces"], ["cleaning brush", "Maison et mobilier"], ["travel bag", "Textile et mode"], ["garden tool", "Machines et équipements"], ["desk shelf", "Maison et mobilier"], ["phone holder", "Automobile et pièces"], ["blanket", "Maison et mobilier"], ["shoe rack", "Maison et mobilier"], ["wallet", "Textile et mode"]];
const INTERDIT = /\b(toy|toys|kid|kids|child|children|baby|infant|cosmetic|makeup|lipstick|serum|cream|lotion|perfume|supplement|vitamin|medical|therapy|massager|laser|knife|knives|gun|weapon|vape|cigarette|tobacco|cbd|battery|charger|heater|nike|adidas|gucci|chanel|dior|apple|iphone|samsung|disney|marvel|pokemon|lego|dyson|stanley|louis vuitton|drone|helmet|sexy|adult)\b/i;
async function etat(resultat: string, statut = "ok") { await sb.from("prive_agents").upsert({ nom: "Agent CJ", statut, resultat, dernier_passage: maintenant(), ...(statut === "ok" ? { dernier_succes: maintenant() } : {}) }, { onConflict: "nom" }); }
let jeton = "";
async function cj(chemin: string, corps?: O): Promise<any> {
  await pause(1150); // CJ : une demande par seconde
  const r = await fetch(API + chemin, { method: corps ? "POST" : "GET", headers: { "Content-Type": "application/json", ...(jeton ? { "CJ-Access-Token": jeton } : {}) }, ...(corps ? { body: JSON.stringify(corps) } : {}), signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => ({})); if (!r.ok || !(d.result === true || d.success === true || d.code === 200)) throw new Error("CJ " + (d.code ?? r.status) + " : " + String(d.message ?? "").slice(0, 120)); return d.data;
}
async function connecter() {
  const { data: garde } = await sb.rpc("cj_secret", { p_nom: "cj_jeton" });
  if (garde) { const g = JSON.parse(garde); if (new Date(g.fin).getTime() > Date.now() + 864e5) { jeton = g.jeton; return; } }
  const { data: cle } = await sb.rpc("cj_secret", { p_nom: "cj_cle" }); if (!cle) throw new Error("clé absente");
  const d = await cj("authentication/getAccessToken", { apiKey: cle }); jeton = d.accessToken;
  await sb.rpc("cj_garder_jeton", { p_valeur: JSON.stringify({ jeton, fin: d.accessTokenExpiryDate }) });
}
const nombre = (x: unknown) => { const n = parseFloat(String(x ?? "").split(/[-–]/).pop() ?? ""); return isNaN(n) ? 0 : n; };
async function etudier(p: { pid: string; titre: string; titreFr?: string; categorie: string; entrepot: string; destination?: string; image?: string; listes?: number }, usd: number) {
  const f = await cj("product/query?pid=" + encodeURIComponent(p.pid) + "&countryCode=" + p.entrepot);
  const stockDe = (v: O) => (v.inventories ?? []).filter((i: O) => i.countryCode === p.entrepot).reduce((s: number, i: O) => s + (Number(i.totalInventory) || 0), 0);
  const v = (f.variants ?? []).map((x: O) => ({ x, s: stockDe(x), prix: nombre(x.variantSellPrice) })).filter((x: O) => x.prix > 0).sort((a: O, b: O) => b.s - a.s)[0];
  if (!v) return null;
  let mieux: O | null = null;
  for (const dest of p.destination ? [p.destination] : ["ES", "FR"]) {
    const ports = await cj("logistic/freightCalculate", { startCountryCode: p.entrepot, endCountryCode: dest, products: [{ quantity: 1, vid: v.x.vid }] }).catch(() => []);
    for (const t of ports ?? []) { const prix = Math.max(nombre(t.totalPostageFee), nombre(t.logisticPrice) + nombre(t.taxesFee) + nombre(t.clearanceOperationFee)); if (prix > 0 && (!mieux || prix < mieux.prix)) mieux = { prix, nom: t.logisticName, delai: String(t.logisticAging ?? ""), dest }; }
  }
  if (!mieux) return null;
  // Prix client TVA 21 % comprise ; il doit rester 25 % du prix avant publicité, retours et impôts
  const cout = (v.prix + mieux.prix) / usd, conseille = Math.max(Math.ceil(cout / (1 / 1.21 - 0.25)) - 0.1, 9.9), reste = conseille / 1.21 - cout;
  const image = String(p.image ?? v.x.variantImage ?? "");
  return { pid: p.pid, titre_original: p.titre, titre: p.titreFr ?? p.titre, image: /^https:\/\//.test(image) ? image : null, vid: v.x.vid, categorie: p.categorie, entrepot: p.entrepot, stock: Math.round(v.s), prix_usd: v.prix, port_usd: mieux.prix, transport: mieux.nom, delai: mieux.delai, destination: mieux.dest,
    cout_eur: +cout.toFixed(2), prix_conseille: +conseille.toFixed(2), reste_eur: +reste.toFixed(2), listes: p.listes ?? null };
}
// La photo est copiée dans notre stockage : elle s'affiche partout comme celles des autres vendeurs
async function copierPhoto(pid: string, url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(12000) }), type = (r.headers.get("content-type") ?? "").split(";")[0], ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[type];
    if (!r.ok || !ext) return null; const o = await r.arrayBuffer(); if (o.byteLength < 500 || o.byteLength > 5e6) return null;
    const chemin = "cj/" + pid.replace(/[^A-Za-z0-9-]/g, "") + "." + ext, { error } = await sb.storage.from("produits").upload(chemin, o, { contentType: type, upsert: true }); return error ? null : chemin;
  } catch { return null; }
}
async function traduire(textes: string[], secret: string, langue = "fr"): Promise<string[]> {
  try { const r = await fetch("https://makcisscapital-site.makancissoko999.workers.dev/api/traduire-lot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret, langue, textes }), signal: AbortSignal.timeout(30000) }); const d = await r.json(); return d.traductions?.length === textes.length ? d.traductions : textes; } catch { return textes; }
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  try {
    await connecter();
    const dv = await (await fetch("https://makcisscapital.com/data/devises.json", { signal: AbortSignal.timeout(10000) })).json(), usd = Number(dv.taux?.USD); if (!(usd > 0.5 && usd < 2)) throw new Error("taux du dollar indisponible");
    const debut = Date.now(), lignes: O[] = []; let erreurs = 0;
    const { data: anciens } = await sb.rpc("cj_a_verifier");
    for (const a of anciens ?? []) { if (Date.now() - debut > 50000) break; try { const e = await etudier({ pid: a.pid, titre: a.titre_original, titreFr: a.titre, categorie: a.categorie, entrepot: a.entrepot, destination: a.destination, image: a.image, listes: a.listes }, usd); if (e) lignes.push(e); } catch { erreurs++; } }
    const tour = Math.floor(Date.now() / 216e5), vus = new Set<string>(); const nouveaux: O[] = [];
    // D'abord ce que de vraies personnes ont demandé, traduit pour CJ ; ensuite nos idées
    const { data: voulu } = await sb.rpc("cj_idees", { p_max: 2 }); const enAnglais = voulu?.length ? await traduire(voulu, s.valeur, "en") : [];
    const plan: [string, string][] = [...enAnglais.map((m): [string, string] => [m, "Autre"]), ...[0, 1, 2].map((k) => IDEES[(tour * 3 + k) % IDEES.length])];
    for (let k = 0; k < Math.min(plan.length, 4) && Date.now() - debut < 100000; k++) {
      const [mot, categorie] = plan[k], entrepot = ["ES", "FR", "DE"][(tour + k) % 3];
      let l: O[] = [];
      try { const d = await cj("product/listV2?size=30&orderBy=1&sort=desc&startSellPrice=2&endSellPrice=25&countryCode=" + entrepot + "&startWarehouseInventory=20&keyWord=" + encodeURIComponent(mot)); l = (d.content ?? []).flatMap((c: O) => c.productList ?? []); } catch { erreurs++; continue; }
      let pris = 0;
      for (const p of l) { const titre = String(p.nameEn ?? ""); if (pris >= 4 || Date.now() - debut > 105000) break; if (!titre || INTERDIT.test(titre) || vus.has(p.id)) continue; vus.add(p.id);
        try { const e = await etudier({ pid: String(p.id), titre, categorie, entrepot, image: p.bigImage, listes: Number(p.listedNum) || 0 }, usd); if (e && e.stock >= 10 && e.prix_conseille <= 79) { nouveaux.push(e); pris++; } } catch { erreurs++; } }
    }
    if (nouveaux.length) { const tr = await traduire(nouveaux.map((n) => n.titre_original), s.valeur); nouveaux.forEach((n, i) => (n.titre = tr[i].slice(0, 140))); await Promise.all(nouveaux.map(async (n) => { n.photo = await copierPhoto(n.pid, n.image); })); }
    const { error } = await sb.rpc("cj_deposer", { p_lignes: [...lignes, ...nouveaux] }); if (error) throw new Error(error.message);
    await etat(nouveaux.length + " produit(s) trouvé(s) en Europe · " + lignes.length + " vérifié(s)" + (erreurs ? " · " + erreurs + " lecture(s) ratée(s)" : ""), nouveaux.length + lignes.length || !erreurs ? "ok" : "echec");
    return Response.json({ nouveaux: nouveaux.length, verifies: lignes.length, erreurs });
  } catch (e) { const m = String((e as Error).message ?? e).slice(0, 160); await etat("Arrêt : " + m, "echec"); return Response.json({ erreur: m }, { status: 500 }); }
});
