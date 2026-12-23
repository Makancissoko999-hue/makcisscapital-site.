// Agent Affiliation : lit le catalogue officiel des marques (Awin), choisit de nouveaux produits, met les prix à jour, retire ce qui n'existe plus.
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
// Tirage au sort équilibré : toutes les marques passent, pas seulement les premières lignes
export async function choisir(lignes, connus, place, hasard = Math.random) {
  const deja = new Map(connus.map(([ref, prix, statut]) => [ref, { prix: Number(prix), statut }])), par = new Map(), prix = [], vu = new Set(); let tete = null, lus = 0;
  for await (const b of lignes) {
    if (!tete) { tete = b.map((x) => x.replace(/^\uFEFF/, "").trim()); if (!tete.includes("aw_deep_link") || !tete.includes("aw_product_id")) throw new Error("il manque les colonnes aw_deep_link et aw_product_id : choisissez « toutes les colonnes »"); continue; }
    if (b.length < tete.length - 2) continue; lus++;
    const p = trier(Object.fromEntries(tete.map((t, i) => [t, b[i]]))); if (!p) continue;
    const k0 = "awin-" + p.ref, d = deja.get(k0); if (d) { if (!vu.has(k0) && (d.prix !== p.prix || d.statut !== "publie")) prix.push([k0, p.prix]); vu.add(k0); continue; }
    const m = par.get(p.marque_id) || { n: 0, l: [] }; par.set(p.marque_id, m); m.n++;
    if (m.l.length < place) m.l.push(p); else { const k = Math.floor(hasard() * m.n); if (k < place) m.l[k] = p; }
  }
  const nouveaux = [], titres = new Set(), files = [...par.values()].map((m) => m.l);
  while (nouveaux.length < place && files.some((f) => f.length)) for (const f of files) { const p = f.shift(); if (!p || nouveaux.length >= place) continue; const t = p.titre.toLowerCase().slice(0, 40); if (!titres.has(t)) { titres.add(t); nouveaux.push(p); } }
  // Un catalogue anormalement court ne fait rien retirer : c'est peut-être une panne chez la marque
  const enLigne = [...deja].filter(([, d]) => d.statut === "publie").map(([k]) => k), absents = enLigne.filter((k) => !vu.has(k)), retires = absents.length <= enLigne.length / 2 ? absents : [];
  return { nouveaux, prix, retires, lus, prudent: absents.length !== retires.length };
}
async function base(corps) {
  const j = (await (await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=makciss-affiliation", { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } })).json()).value;
  const r = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", "x-github-identite": j }, body: JSON.stringify(corps) }); if (!r.ok) throw new Error("base " + r.status); return r.json();
}
async function principal() {
  const d = await base({}); if (!d.url) return console.log("Rien à lire : catalogue non relié ou agent en pause.");
  console.log("::add-mask::" + d.url); const cle = d.url.match(/apikey\/([A-Za-z0-9]+)/)?.[1]; if (cle) console.log("::add-mask::" + cle);
  try {
    const r = await fetch(d.url, { signal: AbortSignal.timeout(1500000) }); if (!r.ok) throw new Error("Awin répond " + r.status);
    let flux = Readable.fromWeb(r.body); if (/compression\/gzip/.test(d.url)) flux = flux.pipe(createGunzip()); else if (/compression\/(zip|bzip)/.test(d.url)) throw new Error("choisissez la compression gzip dans Awin");
    const x = await choisir(lireCSV(flux), d.connus || [], d.place), total = { neufs: 0, maj: 0, retires: 0 }; console.log("Lignes lues", x.lus, "· nouveaux", x.nouveaux.length, "· prix", x.prix.length, "· disparus", x.retires.length, x.prudent ? "(catalogue trop court : rien retiré)" : "");
    const envoyer = async (c) => { const r = await base({ ranger: c }); if (r.erreur) throw new Error(r.erreur); for (const k in total) total[k] += r[k] || 0; };
    for (const [nom, l] of [["nouveaux", x.nouveaux], ["prix", x.prix], ["retires", x.retires]]) for (let i = 0; i < l.length; i += 500) await envoyer({ [nom]: l.slice(i, i + 500) });
    await envoyer({ fin: true, lus: x.lus, total }); console.log(total);
  } catch (e) { await base({ ranger: { erreur: String(e.message).replace(/https?:\S+/g, "adresse") } }); throw new Error("Lecture ratée : " + String(e.message).replace(/https?:\S+/g, "adresse")); }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
