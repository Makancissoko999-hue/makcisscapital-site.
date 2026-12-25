// Agent Affiliation : lit la liste officielle des catalogues (Awin), choisit de nouveaux produits chez les marques qui nous ont acceptés, met les prix à jour, retire ce qui n’existe plus.
// Il ne clique jamais sur un lien et ne le modifie jamais. L'adresse du catalogue contient une clé : elle n'est jamais écrite dans le journal.
import { createGunzip } from "node:zlib";
import { Readable } from "node:stream";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
// Taux du jour de la Banque centrale européenne : le monde entier est accepté, la limite de prix se compte en euros
const TAUX = (() => { try { return { EUR: 1, ...JSON.parse(readFileSync(new URL("../data/devises.json", import.meta.url))).taux }; } catch { return { EUR: 1 }; } })();
const BASE = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/affiliation";
const INTERDIT = /\b(sex|sexy|er[oó]tic\w*|[ée]rotique|lencer[ií]a|lingerie|vibrador|condom\w*|preservativ\w*|tabac\w*|cigar\w*|vape\w*|vapeador\w*|nicotin\w*|alcohol|whisky|vodka|ginebra|vino|vin|cerveza|bi[eè]re|cannabis|cbd|arma|armes?|pistola|munici\w*|cuchillo de caza|medicament\w*|m[ée]dicament\w*|suplement\w*|suppl[ée]ment\w*|adelgaza\w*|minceur|p[ií]ldora\w*|beb[ée]s?|casino|apuesta\w*|pari sportif|r[ée]plica|imitaci[oó]n)\b/i;

// Lecteur CSV ligne par ligne : guillemets, virgules et retours à la ligne dans les textes
export async function* lireCSV(flux) {
  let champ = "", ligne = [], dans = false, attente = false; const dec = new TextDecoder("utf-8");
  for await (const bloc of flux) {
    for (const c of dec.decode(bloc, { stream: true })) {
      if (attente) { attente = false; if (c === '"') { champ += '"'; continue; } dans = false; }
      if (dans) { if (c === '"') attente = true; else champ += c; }
      else if (c === '"' && champ === "") dans = true;
      else if (c === ",") { ligne.push(champ); champ = ""; }
      else if (c === "\n") { ligne.push(champ.replace(/\r$/, "")); champ = ""; yield ligne; ligne = []; }
      else champ += c;
    }
  }
  if (champ || ligne.length) { ligne.push(champ); yield ligne; }
}
const propre = (t) => String(t || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&amp;|&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
// Un produit convient : en stock, prix lisible, photo de la marque, lien officiel, rien d'interdit
export function trier(l) {
  const prix = Number(l.search_price || l.store_price), titre = propre(l.product_name), cat = propre(l.merchant_category || l.category_name), ref = l.aw_product_id;
  if (!ref || !/^https:\/\/www\.awin1\.com\//.test(l.aw_deep_link || "") || titre.length < 6 || !(prix > 0)) return null;
  const devise = (l.currency || "EUR").trim().toUpperCase(), euros = prix / (TAUX[devise] || NaN); if (!(euros >= 5 && euros <= 300)) return null;
  if (["0", "no", "false"].includes(String(l.in_stock || "").toLowerCase())) return null;
  const image = [l.merchant_image_url, l.large_image, l.aw_image_url].find((u) => /^https:\/\//.test(u || "")); if (!image) return null;
  if (INTERDIT.test(titre + " " + cat)) return null;
  return { ref, marque_id: l.merchant_id, marque: propre(l.merchant_name), titre: titre.slice(0, 140), description: propre(l.description).slice(0, 400), image, prix, devise, lien: l.aw_deep_link, categorie: cat };
}
// Nouveau format d'Awin (Google) : autres noms de colonnes, prix et monnaie ensemble (« 11.95 EUR »)
export function unifier(l) {
  if (l.aw_product_id || !l.id || !l.advertiser_id) return l;
  const [, prix, devise] = /([\d.]+)\s*([A-Z]{3})/.exec(l.sale_price || l.price || "") || [];
  return { ...l, aw_product_id: l.advertiser_id + "-" + l.id, merchant_id: l.advertiser_id, merchant_name: l.advertiser_name, product_name: l.title, search_price: prix, currency: devise,
    in_stock: /^in[_ ]stock$/i.test(l.availability || "in_stock") ? "1" : "0", merchant_image_url: l.image_link, merchant_category: l.product_type || l.google_product_category || "" };
}
// Règles propres à une marque. Simbye (107814) : internet de voyage. Ses numéros de téléphone ne sont jamais proposés (règle de la marque), une seule offre par destination, peu de destinations.
const DESTINATIONS = "FR ES MA SN ML CI GN TR GB IT PT DE DZ TN EG AE US CA BR MX TH JP CN MR GM NG ZA".split(" ");
export const MARQUES = { 107814: { max: 20, preparer(l) {
  const d = (k) => (new RegExp("eSIM:" + k + "[^:\"]*:'([^']*)'").exec(l.product_detail || "") || [])[1] || "", iso = d("Coverage countries"), go = /^(\d+) GB$/.exec(d("Data")), jours = /^(\d+) days$/.exec(d("Validity"));
  if (d("Phone number") !== "no" || /number|voice|sms/i.test(l.title) || !go || !jours) return null;
  const europe = /^Simbye Europe Data /.test(l.title), rang = europe ? -1 : DESTINATIONS.indexOf(iso); if (!europe && rang < 0) return null;
  const lieu = europe ? "Europe" : new Intl.DisplayNames(["fr"], { type: "region" }).of(iso);
  return { groupe: europe ? "EU" : iso, rang, ecart: Math.abs(Number(go[1]) - 5), champs: { product_name: "eSIM " + lieu + " : " + go[1] + " Go, " + jours[1] + " jours", merchant_category: "Internet de voyage",
    description: "Carte eSIM de voyage : " + go[1] + " Go pendant " + jours[1] + " jours. Envoyée par email, sans contrat. Votre téléphone doit accepter les cartes eSIM." } };
} } };
// Tirage au sort équilibré : toutes les marques passent, pas seulement les premières lignes
export async function choisir(lignes, connus, place, { hasard = Math.random, fermees = new Set(), illisibles = new Set() } = {}) {
  const deja = new Map(connus.map(([ref, prix, statut]) => [ref, { prix: Number(prix), statut }])), par = new Map(), prix = [], vu = new Set(), regles = new Map(); let tete = null, lus = 0;
  for await (const b of lignes) {
    if (b === FIN) { tete = null; continue; } // catalogue suivant : ses colonnes peuvent être différentes
    if (!tete) { tete = b.map((x) => x.replace(/^\uFEFF/, "").trim()); if (!tete.includes("aw_deep_link") || !(tete.includes("aw_product_id") || (tete.includes("id") && tete.includes("advertiser_id")))) throw new Error("il manque les colonnes aw_deep_link et aw_product_id : choisissez « toutes les colonnes »"); continue; }
    if (b.length < tete.length - 2) continue; lus++;
    let l = unifier(Object.fromEntries(tete.map((t, i) => [t, b[i]]))); const regle = MARQUES[l.merchant_id], choix = regle ? regle.preparer(l) : null; if (regle && !choix) continue;
    if (choix) l = { ...l, ...choix.champs };
    const p = trier(l); if (!p) continue;
    const k0 = "awin-" + p.ref, d = deja.get(k0); if (d) { if (!vu.has(k0) && (d.prix !== p.prix || d.statut !== "publie")) prix.push([k0, p.prix]); vu.add(k0); if (choix) { const g = regles.get(p.marque_id) || new Map(); regles.set(p.marque_id, g); g.set(choix.groupe, { ...choix, p: null }); } continue; }
    if (choix) { const g = regles.get(p.marque_id) || new Map(), a = g.get(choix.groupe); regles.set(p.marque_id, g); if (!a || (a.p && a.ecart > choix.ecart)) g.set(choix.groupe, { ...choix, p }); continue; }
    const m = par.get(p.marque_id) || { n: 0, l: [] }; par.set(p.marque_id, m); m.n++;
    if (m.l.length < place) m.l.push(p); else { const k = Math.floor(hasard() * m.n); if (k < place) m.l[k] = p; }
  }
  // Marques à règle : les destinations les plus utiles d'abord, sans dépasser la limite avec ce qui est déjà en ligne
  for (const [m, g] of regles) { const l = [...g.values()], deLa = l.filter((x) => !x.p).length; par.set(m, { l: l.filter((x) => x.p).sort((a, b) => a.rang - b.rang).slice(0, Math.max(0, MARQUES[m].max - deLa)).map((x) => x.p) }); }
  const nouveaux = [], titres = new Set(), files = [...par.values()].map((m) => m.l);
  while (nouveaux.length < place && files.some((f) => f.length)) for (const f of files) { const p = f.shift(); if (!p || nouveaux.length >= place) continue; const t = p.titre.toLowerCase().slice(0, 40); if (!titres.has(t)) { titres.add(t); nouveaux.push(p); } }
  // Un catalogue anormalement court ne fait rien retirer : c'est peut-être une panne chez la marque
  // On juge marque par marque. Une marque qui ne travaille plus avec nous : tous ses produits partent. Un catalogue illisible aujourd'hui : on ne touche à rien.
  const groupes = new Map(); for (const [k, d] of deja) if (d.statut === "publie") { const m = (/^awin-(\d+)-/.exec(k) || [])[1] || ""; groupes.set(m, [...(groupes.get(m) || []), k]); }
  const retires = []; let prudent = false;
  for (const [m, l] of groupes) { if (illisibles.has(m)) continue; const absents = l.filter((k) => !vu.has(k)); if (fermees.has(m) || absents.length <= l.length / 2) retires.push(...absents); else prudent = true; }
  return { nouveaux, prix, retires, lus, prudent };
}
const FIN = Symbol("fin d'un catalogue");
// La liste officielle des catalogues : seulement les marques qui nous ont acceptés, un seul pays et une seule langue par marque
export function catalogues(liste) {
  const [tete, ...l] = liste, o = l.filter((x) => x.length >= tete.length - 1).map((x) => Object.fromEntries(tete.map((t, i) => [t.replace(/^\uFEFF/, "").trim(), x[i]]))), par = new Map();
  const note = (x) => ({ French: 0, Spanish: 1, English: 2 }[x.Language] ?? 3) * 10 + ({ ES: 0, FR: 1, GB: 3, US: 4 }[x["Primary Region"]] ?? 2);
  for (const x of o) if (x["Membership Status"] === "active" && /^https:\/\/(ui|productdata)\.awin\.com\//.test(x.URL || "")) par.set(x["Advertiser ID"], [...(par.get(x["Advertiser ID"]) || []), x]);
  const choisis = [...par.values()].flatMap((f) => { const m = Math.min(...f.map(note)); return f.filter((x) => note(x) === m); });
  return { choisis: choisis.map((x) => ({ marque: x["Advertiser ID"], nom: x["Advertiser Name"], url: x.URL })), actives: new Set(par.keys()) };
}
// Chasseur de marques : les entreprises de France et d'Espagne qui paient à la commission et que nous n'avons pas encore rejointes.
// Il garde seulement un catalogue mis à jour depuis moins de 10 jours, et note sur 100 : langue et pays, fraîcheur, nombre de produits.
const MARQUE_NON = /\b(casino|bet|poker|loter\w*|lotto|adult|sex\w*|vape\w*|cbd|cannabis|tabac\w*|crypto|forex|trading|wine|vins?|vinos?|bodega|whisky|spirits?|pharma\w*|farmacia|parafarmacia)\b/i;
export function chasser(liste, maintenant = Date.now()) {
  const [tete, ...l] = liste, o = l.filter((x) => x.length >= tete.length - 1).map((x) => Object.fromEntries(tete.map((t, i) => [t.replace(/^\uFEFF/, "").trim(), x[i]]))), par = new Map();
  for (const x of o) {
    const id = x["Advertiser ID"], nom = propre(x["Advertiser Name"]), pays = x["Primary Region"], langue = x.Language, produits = parseInt(x["No of products"], 10) || 0, active = x["Membership Status"] === "active";
    const jours = (maintenant - Date.parse(String(x["Last Imported"]).replace(" ", "T") + "Z")) / 864e5, ici = ["ES", "FR"].includes(pays), parle = ["French", "Spanish"].includes(langue);
    if (!/^\d{1,9}$/.test(id) || nom.length < 2) continue;
    if (!active && (!(ici || parle) || ["US", "CA"].includes(pays) || !(jours < 10) || produits < 10 || MARQUE_NON.test(nom + " " + x.Vertical))) continue;
    const note = (ici ? 30 : 0) + (parle ? 30 : 0) + (jours < 2 ? 20 : 10) + (produits >= 500 ? 20 : produits >= 100 ? 15 : 8), a = par.get(id);
    if (!a || (active && !a.active) || (active === a.active && note > a.note)) par.set(id, { id, nom, pays, langue, secteur: x.Vertical || "", produits, note, active });
  }
  return [...par.values()].sort((a, b) => b.note - a.note || b.produits - a.produits);
}
// Un catalogue compressé ou non, d'après ses deux premiers octets
async function* ouvrir(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(900000) }); if (!r.ok) throw new Error("Awin répond " + r.status);
  const it = Readable.fromWeb(r.body)[Symbol.asyncIterator](), un = await it.next(); if (un.done) return;
  const tout = Readable.from((async function* () { yield un.value; for (;;) { const x = await it.next(); if (x.done) return; yield x.value; } })());
  yield* lireCSV(un.value[0] === 0x1f && un.value[1] === 0x8b ? tout.pipe(createGunzip()) : tout);
}
async function base(corps) {
  const j = (await (await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=makciss-affiliation", { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } })).json()).value;
  const r = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", "x-github-identite": j }, body: JSON.stringify(corps) }); if (!r.ok) throw new Error("base " + r.status); return r.json();
}
async function principal() {
  const d = await base({}); if (!d.url) return console.log("Rien à lire : catalogue non relié ou agent en pause.");
  console.log("::add-mask::" + d.url); const cle = d.url.match(/(?:apikey|publisher\/\d+)\/([A-Za-z0-9]+)/)?.[1]; if (cle) console.log("::add-mask::" + cle);
  try {
    if (/compression\/(zip|bzip)/.test(d.url)) throw new Error("choisissez la compression gzip dans Awin");
    const fermees = new Set(), illisibles = new Set(); let source = ouvrir(d.url);
    if (/\/feedList$/.test(d.url)) {
      const liste = []; for await (const l of ouvrir(d.url)) liste.push(l); if (!liste[0]?.some((x) => /Advertiser ID/.test(x))) throw new Error("la liste des catalogues est illisible");
      const { choisis, actives } = catalogues(liste); console.log("Marques qui nous ont acceptés :", actives.size, "· catalogues :", choisis.length);
      // La chasse aux marques ne doit jamais empêcher la mise à jour des produits
      try { const m = chasser(liste), r = await base({ ranger: { marques: m } }); if (r.erreur) throw new Error(r.erreur); console.log("Marques à étudier :", m.filter((y) => !y.active).length, "· nouvelles :", r.neuves ?? 0); } catch (e) { console.log("Chasse aux marques remise au prochain passage :", String(e.message).replace(/https?:\S+/g, "adresse")); }
      for (const [ref] of d.connus || []) { const m = (/^awin-(\d+)-/.exec(ref) || [])[1]; if (m && !actives.has(m)) fermees.add(m); }
      source = (async function* () { for (const c of choisis) { yield FIN; try { yield* ouvrir(c.url); } catch (e) { illisibles.add(c.marque); console.log("Catalogue illisible aujourd'hui :", c.nom); } } })();
      if (choisis.length) { const suite = source; source = (async function* () { yield* suite; if (illisibles.size && illisibles.size === new Set(choisis.map((c) => c.marque)).size) throw new Error("aucun catalogue ne s'ouvre"); })(); }
    }
    const x = await choisir(source, d.connus || [], d.place, { fermees, illisibles }), total = { neufs: 0, maj: 0, retires: 0 }; console.log("Lignes lues", x.lus, "· nouveaux", x.nouveaux.length, "· prix", x.prix.length, "· disparus", x.retires.length, x.prudent ? "(catalogue trop court : rien retiré)" : "");
    const envoyer = async (c) => { const r = await base({ ranger: c }); if (r.erreur) throw new Error(r.erreur); for (const k in total) total[k] += r[k] || 0; };
    for (const [nom, l] of [["nouveaux", x.nouveaux], ["prix", x.prix], ["retires", x.retires]]) for (let i = 0; i < l.length; i += 500) await envoyer({ [nom]: l.slice(i, i + 500) });
    await envoyer({ fin: true, lus: x.lus, total }); console.log(total);
  } catch (e) { await base({ ranger: { erreur: String(e.message).replace(/https?:\S+/g, "adresse") } }); throw new Error("Lecture ratée : " + String(e.message).replace(/https?:\S+/g, "adresse")); }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
