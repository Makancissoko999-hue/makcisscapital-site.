// Agent CJ : cherche des produits stockés en Europe chez CJ Dropshipping (API officielle), calcule le vrai coût et propose un prix.
// Il prépare aussi la commande chez CJ quand le client a payé, sans jamais la payer. Il ne publie rien : il passe le relais à l'Agent Juge, puis à l'Agent Publieur. La clé vit chiffrée dans le coffre de la base.
import { createClient } from "npm:@supabase/supabase-js@2";
// Garde : si la base refuse une demande, l'erreur est notée et l'Agent Surveillant prévient. Avant, elle pouvait rester cachée.
const garde = (agent: string) => async (u: RequestInfo | URL, o?: RequestInit): Promise<Response> => {
  const r = await fetch(u, o), B = Deno.env.get("SUPABASE_URL")!, K = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, a = u instanceof Request ? u.url : String(u);
  if (r.status >= 400 && ![406, 409].includes(r.status) && a.startsWith(B + "/rest/v1/")) {
    const m = await r.clone().json().then((x) => String(x?.message ?? "")).catch(() => "");
    await fetch(B + "/rest/v1/rpc/panne_noter", { method: "POST", headers: { "Content-Type": "application/json", apikey: K, Authorization: "Bearer " + K }, body: JSON.stringify({ p_agent: agent, p_quoi: new URL(a).pathname.replace(/^\/rest\/v1\/(rpc\/)?/, ""), p_message: r.status + " " + m }), signal: AbortSignal.timeout(5000) }).then((x) => x.body?.cancel()).catch(() => {});
  }
  return r;
};
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { fetch: garde("Agent CJ") } });
const API = "https://developers.cjdropshipping.com/api2.0/v1/";
type O = Record<string, any>;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const maintenant = () => new Date().toISOString();
const INTERDIT = /\b(toy|toys|kid|kids|child|children|baby|infant|cosmetic|makeup|lipstick|serum|cream|lotion|perfume|supplement|vitamin|medical|therapy|massager|laser|knife|knives|gun|weapon|vape|cigarette|tobacco|cbd|battery|batteries|cordless|\d+ ?v|\d+ ?w|lithium|chainsaw|trimmer|chargers?|heater|nike|adidas|gucci|chanel|dior|apple|iphone|samsung|disney|marvel|pokemon|lego|dyson|stanley|louis vuitton|drone|helmet|sexy|sex|adult|adults|erotic|vibrators?|dildos?|lingerie|condoms?|bdsm|panties|bra|lash|lashes|eyelash|nail|nails|skin|skincare|beauty|hair|face|facial|tattoo|teeth|dental|slimming|shapewear|essential oil|cleaning cream|cleaner|detergent|chemical|glue|spray|electric|electrical|electronic|usb|rechargeable|wireless|bluetooth|led|lamp|light|lights|lighting|solar|motor|camera|headphones?|earbuds?|speaker|watch|smart|plug|adapter|power|fan|refrigerator|gas|stove|fire|candle|car seat|brake|airbag|crib|stroller|acne|lotion|lips?|gloss|blush|foundation|concealer|eyeshadow|mascara|toner|sunscreen|tap|faucet|dryer|hair dryer|power bank|respirator|gas mask|ladder|pet chew|food|snack|tea|coffee beans|pet food|christmas|halloween|bauble|santa|candy cane|easter|birthday|duvets?|bedding|pillowcases?|gift box|shoes|trainers|sneakers|boots|sandals|size \d\d|hot water|blower|gps|tracker|alarm|silicone ring|lubricant|durex|leather mask|bondage|bullet|plug)\b/i;
// Le rayon CJ décide : seuls les rayons permis passent, et jamais les produits pour adultes, électroniques, de santé, de beauté, pour bébés ou à manger
const RAYONS: [RegExp, string][] = [[/^Home, Garden/i, "Maison et mobilier"], [/^Home Improvement/i, "Machines et équipements"], [/^(Women's Clothing|Men's Clothing|Bags & Shoes)/i, "Textile et mode"], [/^Automobiles/i, "Automobile et pièces"], [/^(Sports & Outdoors|Pet Supplies|Computer & Office)/i, "Autre"]];
const RAYON_NON = /adult|wellness|erotic|sex|underwear|lingerie|intimate|electr|gps|light|lamp|led|batter|charg|camera|phone|audio|video|food|snack|drink|beauty|health|medic|baby|kid|toy|knive|weapon|hunting|self defense|helmet|smok/i;
const rayon = (c: string) => RAYON_NON.test(c) ? null : RAYONS.find(([m]) => m.test(c.trim()))?.[1] ?? null;
const refuses = new Set<string>(["1697200256204677120"]);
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
  const ray = rayon(String(f.categoryName ?? '')); if (!ray && !p.destination) return { refus: 'rayon', cat: f.categoryId } as O;
  // CJ met le stock du pays demandé dans inventoryNum ; inventories est souvent vide
  const stockDe = (v: O) => v.inventoryNum != null ? Number(v.inventoryNum) || 0 : (v.inventories ?? []).filter((i: O) => i.countryCode === p.entrepot).reduce((s: number, i: O) => s + (Number(i.totalInventory) || 0), 0);
  const v = (f.variants ?? []).map((x: O) => ({ x, s: stockDe(x), prix: nombre(x.variantSellPrice) })).filter((x: O) => x.prix > 0).sort((a: O, b: O) => b.s - a.s)[0];
  if (!v) return null; if (v.s < 10 && !p.destination) return { refus: 'stock' } as O; // produit déjà proposé : on veut connaître le stock même faible
  let mieux: O | null = null;
  for (const dest of p.destination ? [p.destination] : ["ES", "FR"]) {
    const ports = await cj("logistic/freightCalculate", { startCountryCode: p.entrepot, endCountryCode: dest, products: [{ quantity: 1, vid: v.x.vid }] }).catch(() => []);
    for (const t of ports ?? []) { const prix = Math.max(nombre(t.totalPostageFee), nombre(t.logisticPrice) + nombre(t.taxesFee) + nombre(t.clearanceOperationFee)), offert = prix === 0 && dest === p.entrepot && t.totalPostageFee != null && t.logisticPrice != null && !!t.logisticName; if ((prix > 0 || offert) && (!mieux || prix < mieux.prix)) mieux = { prix, nom: t.logisticName, delai: String(t.logisticAging ?? ""), dest }; }
    if (mieux) break; // livrable en Espagne : inutile de demander la France
  }
  if (!mieux) return { refus: 'transport' } as O;
  // Prix client TVA 21 % comprise ; il doit rester 25 % du prix avant publicité, retours et impôts
  const cout = (v.prix + mieux.prix) / usd, conseille = Math.max(Math.ceil(cout / (1 / 1.21 - 0.25)) - 0.1, 9.9), reste = conseille / 1.21 - cout;
  const image = String(p.image ?? v.x.variantImage ?? "");
  return { pid: p.pid, titre_original: p.titre, titre: p.titreFr ?? p.titre, image: /^https:\/\//.test(image) ? image : null, vid: v.x.vid, sku: v.x.variantSku ?? null, variante: (f.variants ?? []).length > 1 ? String(v.x.variantKey ?? '') || null : null, categorie: ray ?? p.categorie, entrepot: p.entrepot, stock: Math.round(v.s), prix_usd: v.prix, port_usd: mieux.prix, transport: mieux.nom, delai: mieux.delai, destination: mieux.dest,
    cout_eur: +cout.toFixed(2), prix_conseille: +conseille.toFixed(2), reste_eur: +reste.toFixed(2), listes: p.listes ?? null,
    images: [...new Set([image, ...(Array.isArray(f.productImageSet) ? f.productImageSet : [])].filter((u) => /^https:\/\//.test(String(u))))].slice(0, 5), texte: texteSimple(String(f.description ?? "")) };
}
// Description du fournisseur : sans code, sans promesse exagérée, courte
function texteSimple(h: string, max = 520) {
  const t = h.replace(/<img[^>]*>/gi, " ").replace(/<\/(p|li|div|h\d)>|<br\s*\/?>/gi, ". ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&amp;|&[a-z]+;/g, " ").replace(/[\s\u200b]+/g, " ").replace(/(\s*[.:]\s*){2,}/g, ". ").trim();
  let r = ""; for (const p of t.split(/(?<=[.!])\s+/)) { if (/(best|perfect|100%|guarantee|professional|gift|tested|premium|unique|warranty|satisf|contact us|refund|dhl|amazon|perfekt|garantie|geschenk)/i.test(p) || p.length < 12) continue; if (r.length + p.length > max) break; r += (r ? " " : "") + p; } return r;
}
async function copierPhotos(pid: string, urls: string[]) { const l = await Promise.all(urls.map((u, i) => copierPhoto(i ? pid + "-" + i : pid, u))); return l.filter(Boolean) as string[]; }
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
  try { const r = await fetch("https://makcisscapital-site.makancissoko999.workers.dev/api/traduire-lot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret, langue, textes }), signal: AbortSignal.timeout(20000) }); const d = await r.json(); return d.traductions?.length === textes.length ? d.traductions : textes; } catch { return textes; }
}
// Commande chez le fournisseur : créée sans paiement (payType 3). Seul le fondateur la paie, sur le site de CJ.
const PAYS: Record<string, [string, string]> = { Espagne: ["ES", "Spain"], France: ["FR", "France"] };
const PROVINCES: Record<string, string> = { "01": "Álava", "02": "Albacete", "03": "Alicante", "04": "Almería", "05": "Ávila", "06": "Badajoz", "08": "Barcelona", "09": "Burgos", "10": "Cáceres", "11": "Cádiz", "12": "Castellón", "13": "Ciudad Real", "14": "Córdoba", "15": "A Coruña", "16": "Cuenca", "17": "Girona", "18": "Granada", "19": "Guadalajara", "20": "Gipuzkoa", "21": "Huelva", "22": "Huesca", "23": "Jaén", "24": "León", "25": "Lleida", "26": "La Rioja", "27": "Lugo", "28": "Madrid", "29": "Málaga", "30": "Murcia", "31": "Navarra", "32": "Ourense", "33": "Asturias", "34": "Palencia", "36": "Pontevedra", "37": "Salamanca", "39": "Cantabria", "40": "Segovia", "41": "Sevilla", "42": "Soria", "43": "Tarragona", "44": "Teruel", "45": "Toledo", "46": "Valencia", "47": "Valladolid", "48": "Bizkaia", "49": "Zamora", "50": "Zaragoza" };
function lireAdresse(a: string, pays: string) {
  const t = a.replace(/[\r\n]+/g, ", ").replace(/\s+/g, " ").trim(), codes = [...t.matchAll(/(?<!\d)\d{5}(?!\d)/g)]; if (!PAYS[pays] || !codes.length) return null;
  const m = codes[codes.length - 1], net = (x: string) => x.replace(/^[\s,.;-]+|[\s,.;-]+$/g, ""), avant = net(t.slice(0, m.index)), apres = net(t.slice(m.index! + 5));
  let rue = avant, ville = net(apres.split(/[,(]/)[0] ?? ""); if (!ville) { const p = avant.split(","); ville = net(p.pop() ?? ""); rue = net(p.join(",")); }
  if (rue.length < 4 || ville.length < 2 || /\d/.test(ville)) return null; const province = pays === "Espagne" ? PROVINCES[m[0].slice(0, 2)] : ville; if (!province) return null; // îles, Ceuta et Melilla : le transport change, à voir à la main
  return { zip: m[0], rue, ville, province };
}
async function commander(d: O, essai = false): Promise<string> {
  const a = lireAdresse(String(d.adresse), String(d.pays)); if (!a) throw new Error("Adresse à vérifier : rue, code postal et ville ne sont pas clairs");
  const [code, nom] = PAYS[d.pays];
  const r = await cj("shopping/order/createOrderV2", { orderNumber: d.numero, shippingZip: a.zip, shippingCountryCode: code, shippingCountry: nom, shippingProvince: a.province, shippingCity: a.ville, shippingPhone: d.telephone, shippingCustomerName: String(d.nom).slice(0, 50), shippingAddress: a.rue, payType: 3, isSandbox: essai ? 1 : 0, logisticName: d.transport, fromCountryCode: d.entrepot, products: [{ vid: d.vid, quantity: d.quantite }] });
  const id = String(r?.orderId ?? (typeof r === "string" ? r : "")); if (!id) throw new Error("CJ n’a pas donné de numéro de commande"); return id;
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  try {
    await connecter();
    // Diagnostic (lecture seule) : combien de produits CJ rend pour chaque pays, et un exemple complet
    const demande = await req.json().catch(() => ({}));
    if (demande.essai) {
      const out: O[] = [];
      for (const t of demande.essai as { q: string; corps?: O; champ?: string }[]) { try { const d = await cj(t.q, t.corps); const l = Array.isArray(d?.content) ? d.content.flatMap((c: O) => c.productList ?? []) : t.champ ? d?.[t.champ] : d; out.push({ q: t.q, total: d?.totalRecords, ex: JSON.stringify(l ?? null).slice(0, Number(demande.long) || 700) }); } catch (e) { out.push({ q: t.q, erreur: String((e as Error).message) }); } }
      return Response.json(out);
    }
    if (demande.adresse) return Response.json(lireAdresse(String(demande.adresse), String(demande.pays)));
    if (demande.commande_essai) { try { return Response.json({ ordre: await commander(demande.commande_essai, true) }); } catch (e) { return Response.json({ erreur: String((e as Error).message) }); } }
    if (demande.commander) {
      const { data: d } = await sb.rpc("cj_a_commander", { p_id: demande.commander }); if (!d) return Response.json({ rien: true });
      try { const ordre = await commander(d); await sb.rpc("cj_commande_note", { p_id: d.id, p_ordre: ordre }); return Response.json({ ordre }); }
      catch (e) { const m = String((e as Error).message).slice(0, 200); await sb.rpc("cj_commande_note", { p_id: d.id, p_ordre: "", p_erreur: m }); return Response.json({ erreur: m }); }
    }
    if (demande.juger) {
      const { data: file } = await sb.rpc("cj_a_juger", { p_max: 5 }); const t0 = Date.now(); let oui = 0, non = 0, attente = 0;
      for (const p of file ?? []) {
        if (Date.now() - t0 > 85000) break;
        let f: O = { verdict: "attente", raison: "lecture ratée" };
        try {
          const d = await cj("product/query?pid=" + encodeURIComponent(p.pid) + "&countryCode=" + p.entrepot);
          const texte = texteSimple(String(d.description ?? ""), 1500); // les mesures de l'API sont celles du colis : on ne les annonce jamais
          const r = await fetch("https://makcisscapital-site.makancissoko999.workers.dev/api/juger", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: s.valeur, titre: p.titre_original, variante: p.variante, texte, photos: p.photos }), signal: AbortSignal.timeout(60000) });
          f = await r.json(); if (!f.verdict) f = { verdict: "attente", raison: f.erreur ?? "réponse illisible" };
        } catch (e) { f = { verdict: "attente", raison: String((e as Error).message).slice(0, 120) }; }
        const { error } = await sb.rpc("cj_juger", { p_pid: p.pid, p_avis: f }); if (error) throw new Error(error.message);
        if (f.verdict === "oui") oui++; else if (f.verdict === "non") non++; else attente++;
      }
      return Response.json({ juges: oui + non, oui, non, attente });
    }
    const dv = await (await fetch("https://makcisscapital.com/data/devises.json", { signal: AbortSignal.timeout(10000) })).json(), usd = Number(dv.taux?.USD); if (!(usd > 0.5 && usd < 2)) throw new Error("taux du dollar indisponible");
    const debut = Date.now(), lignes: O[] = [], disparus: string[] = []; let erreurs = 0, derniere = "";
    // Un produit retiré par CJ n'est pas une panne : il quitte la file pour de bon
    const rate = (x: unknown, pid?: string) => { const m = String((x as Error)?.message ?? x); if (pid && /1602002|removed from shelves/i.test(m)) { disparus.push(pid); return; } erreurs++; derniere = m.replace(/\s*,?\s*pid:.*$/, "").slice(0, 80); };
    // Commandes payées chez CJ : on relève l'état et le numéro de suivi, le client le voit sur sa page
    const { data: suivre } = await sb.rpc("cj_a_suivre");
    for (const x of suivre ?? []) { try { const o = await cj("shopping/order/getOrderDetail?orderId=" + encodeURIComponent(x.ordre)); if (/^(UNSHIPPED|SHIPPED|DELIVERED)$/.test(String(o?.orderStatus)) || o?.trackNumber) await sb.rpc("cj_suivi_note", { p_id: x.id, p_suivi: o.trackNumber ?? "" }); } catch { erreurs++; } }
    const { data: anciens } = await sb.rpc("cj_a_verifier");
    for (const a of anciens ?? []) { if (Date.now() - debut > 28000) break; try { const e = await etudier({ pid: a.pid, titre: a.titre_original, titreFr: a.titre, categorie: a.categorie, entrepot: a.entrepot, destination: a.destination, image: a.image, listes: a.listes }, usd); if (e && !e.refus) lignes.push(e); } catch (x) { rate(x, a.pid); } }
    if (disparus.length) await sb.rpc("cj_disparu", { p_pids: disparus });
    // On enregistre à chaque étape : la fonction est coupée au bout de 150 secondes
    const reste = () => 118000 - (Date.now() - debut), deposer = async (l: O[]) => { if (!l.length) return; const { error } = await sb.rpc("cj_deposer", { p_lignes: l }); if (error) throw new Error(error.message); };
    await deposer(lignes);
    const tour = Math.floor(Date.now() / 36e5), vus = new Set<string>(); const nouveaux: O[] = [];
    // Déjà connus (en vente, proposés ou refusés) : on ne les relit pas, on avance vers d'autres pages
    const { data: connus } = await sb.from("cj_produits").select("pid").limit(5000); for (const c of connus ?? []) vus.add(String(c.pid));
    // D'abord ce que de vraies personnes ont demandé, traduit pour CJ ; ensuite nos idées. Pologne : maison, sacs et rangement, livrés en Espagne en 3 à 7 jours. Allemagne : une seule page, presque tout y reste en Allemagne
    const { data: voulu } = await sb.rpc("cj_idees", { p_max: 2 }); const enAnglais = voulu?.length ? await traduire(voulu, s.valeur, "en") : [];
    // Deux façons de chercher : un mot demandé par quelqu'un, ou le parcours page par page des stocks. Mesuré le 28/12 : l'Allemagne a 6000 produits et plus, dont une cinquantaine marqués « pan European » (livrables en Espagne) ; l'Espagne n'a presque que des produits pour adultes, refusés ; Pologne 700, France 54
    const plan: { mot?: string; entrepot: string; page: number }[] = [{ mot: "pan european", entrepot: "DE", page: 1 }, ...enAnglais.map((mot) => ({ mot, entrepot: "DE", page: 1 })), ...[0, 19, 37].map((k) => ({ entrepot: "DE", page: 1 + ((tour + k) % 55) })), { entrepot: "PL", page: 1 + (tour % 7) }, { entrepot: "FR", page: 1 }, { entrepot: "ES", page: 1 + (tour % 20) }];
    const pertes = { lus: 0, interdits: 0, sans_stock: 0, sans_transport: 0, trop_chers: 0 }, refusNotes: O[] = [];
    const { data: rf } = await sb.from("cj_refuses").select("pid").gte("le", new Date(Date.now() - 30 * 864e5).toISOString()).limit(20000); for (const r of rf ?? []) vus.add(String(r.pid));
    // 1. Lire vite plusieurs pages (une seconde chacune) et garder seulement les noms permis et jamais vus
    const files: Record<string, { p: O; entrepot: string; mot: boolean }[]> = { mot: [], PL: [], FR: [], ES: [], DE: [] };
    const lecture = Date.now(); // le contrôle des anciens ne mange plus le temps de la recherche
    for (const { mot, entrepot, page } of plan) {
      if (Date.now() - lecture > 28000) break;
      try { const d = await cj("product/listV2?page=" + page + "&size=100&orderBy=1&sort=desc&startSellPrice=2&endSellPrice=40&countryCode=" + entrepot + "&startWarehouseInventory=20" + (mot ? "&keyWord=" + encodeURIComponent(mot) : ""));
        for (const p of (d.content ?? []).flatMap((c: O) => c.productList ?? []) as O[]) { pertes.lus++; const titre = String(p.nameEn ?? "").trim(), id = String(p.id); if (!titre || INTERDIT.test(titre) || refuses.has(String(p.categoryId)) || vus.has(id)) { pertes.interdits++; continue; } vus.add(id); files[mot ? "mot" : entrepot].push({ p, entrepot, mot: !!mot }); }
      } catch (x) { rate(x); }
    }
    // Mesuré : les noms qui commencent par des espaces viennent d'un grossiste sans transport hors d'Allemagne. On les étudie en dernier
    for (const k in files) files[k].sort((a, b) => Number(/^\s/.test(String(a.p.nameEn))) - Number(/^\s/.test(String(b.p.nameEn))));
    // 2. Étudier à tour de rôle : demandes de clients, puis chaque entrepôt, l'allemand plus souvent
    while (Date.now() - debut < 88000 && nouveaux.length < 10) {
      const lot = ["mot", "DE", "mot", "PL", "DE", "FR", "ES"].map((k) => files[k].shift()).filter(Boolean) as { p: O; entrepot: string }[]; if (!lot.length) break;
      for (const { p, entrepot } of lot) { if (Date.now() - debut > 90000) break; if (refuses.has(String(p.categoryId))) { pertes.interdits++; continue; }
        try { const e = await etudier({ pid: String(p.id), titre: String(p.nameEn).trim(), categorie: "Autre", entrepot, image: p.bigImage, listes: Number(p.listedNum) || 0 }, usd);
          const non = e?.refus ?? (!e || e.stock < 10 ? "stock" : e.prix_conseille > 55 ? "prix" : null);
          if (!non) { nouveaux.push(e as O); continue; } if (non === "rayon") { pertes.interdits++; if (e?.cat) refuses.add(String(e.cat)); } else if (non === "transport") pertes.sans_transport++; else if (non === "prix") pertes.trop_chers++; else pertes.sans_stock++;
          if (non !== "stock") refusNotes.push({ pid: String(p.id), raison: non, le: maintenant() });
        } catch (x) { rate(x, String(p.id)); } }
    }
    if (refusNotes.length) await sb.from("cj_refuses").upsert(refusNotes, { onConflict: "pid" });
    await deposer(nouveaux);
    // Titres et descriptions : l'Agent Juge les écrit en français et en espagnol au passage suivant (mode « juger »)
    // Photos et description en français : une seule fois par produit, et tant qu'elles manquent
    const incomplets = [...nouveaux, ...lignes.filter((l) => (anciens ?? []).find((a: O) => a.pid === l.pid)?.incomplet)].slice(0, 12);
    for (let i = 0; i < incomplets.length; i += 3) if (reste() > 20000) await Promise.all(incomplets.slice(i, i + 3).map(async (n) => { n.photos = await copierPhotos(n.pid, n.images); n.photo = n.photos[0] ?? null; }));
    for (const l of [...lignes, ...nouveaux]) { delete l.images; delete l.texte; }
    await deposer([...lignes, ...nouveaux]);
    // Produits en vente livrés en Espagne : fiche espagnole, une seule fois (sert aux publicités et à la page)
    let espagnol = 0; try {
      const { data: v } = await sb.from("cj_produits").select("produit_id,titre,description").eq("statut", "publie").eq("destination", "ES").not("produit_id", "is", null).not("description", "is", null).limit(60);
      const { data: faits } = await sb.from("produits_langue").select("produit_id").eq("langue", "es"); const deja = new Set((faits ?? []).map((x) => x.produit_id)), aFaire = (v ?? []).filter((x) => !deja.has(x.produit_id)).slice(0, 4);
      if (aFaire.length && reste() > 8000) { const src = aFaire.flatMap((x) => [x.titre, x.description]), t = await traduire(src, s.valeur, "es"); const lignesEs = aFaire.map((x, i) => ({ produit_id: x.produit_id, langue: "es", titre: t[2 * i], description: t[2 * i + 1] })).filter((l, i) => l.titre && l.description && l.description !== aFaire[i].description); if (lignesEs.length) { const { error: ee } = await sb.from("produits_langue").upsert(lignesEs, { onConflict: "produit_id,langue" }); if (!ee) espagnol = lignesEs.length; } }
    } catch { /* prochaine fois */ }
    await etat(nouveaux.length + " produit(s) trouvé(s) en Europe · " + lignes.length + " vérifié(s)" + (disparus.length ? " · " + disparus.length + " disparu(s) chez CJ" : "") + (erreurs ? " · " + erreurs + " lecture(s) ratée(s) : " + derniere : ""), nouveaux.length + lignes.length || !erreurs ? "ok" : "echec");
    return Response.json({ nouveaux: nouveaux.length, verifies: lignes.length, disparus: disparus.length, erreurs, derniere, pertes, espagnol });
  } catch (e) { const m = String((e as Error).message ?? e).slice(0, 160); await etat("Arrêt : " + m, "echec"); return Response.json({ erreur: m }, { status: 500 }); }
});
