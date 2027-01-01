// Les radars et la veille de MAKCISS CAPITAL, directement sur le serveur (plus besoin d'ordinateur).
// Appelée toutes les 3 heures par la base (pg_cron), avec le secret partagé rangé dans prive_config.
// Ne contacte personne, ne publie rien : dépose seulement dans l'espace privé du fondateur.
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
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { fetch: garde("Les radars") } });
const UA = "MAKCISS-CAPITAL-agent/1.0 (+https://makcisscapital.com)";
const maintenant = () => new Date().toISOString();

type Agent = { nom: string; statut: string; resultat: string; dernier_passage: string; dernier_succes?: string };

function premier(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.length ? premier(v[0]) : "";
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const l of ["fra", "eng", "spa"]) if (o[l]) return premier(o[l]);
    for (const x of Object.values(o)) { const t = premier(x); if (t) return t; }
  }
  return "";
}
// Les secteurs du marché MAKCISS : on ne garde que ce que nos vendeurs peuvent fournir.
const CPV: [string, string][] = [
  ["337", "Cosmétiques et beauté"], ["03", "Agriculture et matières premières"], ["15", "Agroalimentaire"],
  ["18", "Textile et mode"], ["19", "Textile et mode"], ["30", "Électronique"], ["32", "Électronique"], ["31", "Électronique"],
  ["44", "Matériaux de construction"], ["14", "Matériaux de construction"], ["42", "Machines et équipements"],
  ["43", "Machines et équipements"], ["16", "Machines et équipements"], ["34", "Automobile et pièces"], ["39", "Maison et mobilier"],
];
const secteurCPV = (code: string) => { for (const [p, s] of CPV) if (code.startsWith(p)) return s; return null; };
const MOTS: [RegExp, string][] = [
  [/\b(rice|riz|maize|ma[iï]s|food|aliment|flour|farine|sugar|sucre|oil|huile|milk|lait)/i, "Agroalimentaire"],
  [/\b(seed|semence|fertili[sz]|engrais|livestock|b[ée]tail|cattle|cotton|coton|cocoa|cacao|cashew|cajou)/i, "Agriculture et matières premières"],
  [/\b(uniform|tenue|textile|cloth|tissu|shoe|chaussure|garment)/i, "Textile et mode"],
  [/\b(computer|ordinateur|laptop|tablet|tablette|phone|t[ée]l[ée]phone|it equipment|informatique|printer|imprimante|server|serveur)/i, "Électronique"],
  [/\b(cement|ciment|brick|brique|steel|acier|iron rod|fer [àa] b[ée]ton|roofing|t[ôo]le|pipe|tuyau|construction material)/i, "Matériaux de construction"],
  [/\b(pump|pompe|generator|g[ée]n[ée]rateur|solar|solaire|machine|equipment|[ée]quipement|tractor|tracteur|motor|moteur)/i, "Machines et équipements"],
  [/\b(vehicle|v[ée]hicule|cars?\b|voiture|truck|camion|motorcycles?|motos?\b|tyre|tire|pneu|spare parts|pi[èe]ces)/i, "Automobile et pièces"],
  [/\b(furniture|mobilier|meuble|desks?\b|chair|chaise|beds?\b|lits?\b|mattress|matelas)/i, "Maison et mobilier"],
  [/\b(soap|savon|cosmetic|cosm[ée]tique|hygiene|hygi[èe]ne)/i, "Cosmétiques et beauté"],
];
const secteurMots = (t: string) => { for (const [r, s] of MOTS) if (r.test(t)) return s; return null; };
const jour = (s: string) => (/^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

async function deposer(table: string, recues: Record<string, unknown>[], cle: string) {
  let n = 0;
  // Un avis qui change de page pendant la lecture arrive deux fois : on garde le dernier, sinon la base refuse tout le paquet
  const lignes = [...new Map(recues.map((l) => [cle.split(",").map((c) => String(l[c.trim()])).join("|"), l])).values()];
  for (let i = 0; i < lignes.length; i += 500) {
    const { error, count } = await sb.from(table).upsert(lignes.slice(i, i + 500), { onConflict: cle, count: "exact" });
    if (error) throw new Error(table + " : " + error.message);
    n += count ?? 0;
  }
  return n;
}

const ATTENDRE = "Le site officiel TED demande d’attendre";
// Radar Europe : appels d'achat publics de fournitures (Journal officiel de l'UE, TED)
// Lit plusieurs pages TED (250 avis par page)
async function tedPages(query: string, fields: string[], pages: number): Promise<Record<string, unknown>[]> {
  const tous: Record<string, unknown>[] = [];
  for (let page = 1; page <= pages; page++) {
    let r!: Response;
    for (let essai = 0; essai < 3; essai++) { // 429 ou 503 : le site officiel demande d'attendre. On attend, puis on réessaie
      if (page > 1 || essai) await new Promise((s) => setTimeout(s, essai ? Math.min(Number(r?.headers.get("retry-after")) || 8 * essai, 20) * 1000 : 1200));
      r = await fetch("https://api.ted.europa.eu/v3/notices/search", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA },
        body: JSON.stringify({ query, fields, limit: 250, page, scope: "ALL", paginationMode: "PAGE_NUMBER" }),
        signal: AbortSignal.timeout(45000),
      });
      if (r.status !== 429 && r.status !== 503) break;
    }
    if (!r.ok) { await r.body?.cancel(); if (page === 1) throw new Error(r.status === 429 || r.status === 503 ? ATTENDRE : "Le site officiel TED ne répond pas (code " + r.status + ")"); break; }
    const d = await r.json();
    const l = (d.notices ?? []) as Record<string, unknown>[];
    tous.push(...l);
    if (l.length < 250) break;
  }
  return tous;
}
async function radarEurope(): Promise<Agent> {
  const depuis = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  const notices = await tedPages(`contract-nature IN (supplies) AND form-type=competition AND publication-date>=${depuis} SORT BY publication-number DESC`,
    ["publication-number", "publication-date", "notice-title", "buyer-name", "buyer-country", "deadline-receipt-tender-date-lot", "classification-cpv"], 6);
  const d = { notices };
  const lignes = (d.notices ?? []).map((n: Record<string, unknown>) => {
    const num = premier(n["publication-number"]);
    const secteur = secteurCPV(premier(n["classification-cpv"])) ?? secteurMots(premier(n["notice-title"]));
    return num && secteur && {
      id: "ted-" + num, zone: "Europe", titre: premier(n["notice-title"]).slice(0, 220), acheteur: premier(n["buyer-name"]).slice(0, 140),
      pays: premier(n["buyer-country"]), publie: jour(premier(n["publication-date"])), date_limite: jour(premier(n["deadline-receipt-tender-date-lot"])),
      lien: `https://ted.europa.eu/fr/notice/-/detail/${num}`, releve_le: maintenant(), secteur, categorie: secteur,
    };
  }).filter(Boolean);
  const n = await deposer("prive_radar", lignes, "id");
  return { nom: "Radar Europe", statut: "ok", resultat: `${n} achats publics de marchandises utiles à nos vendeurs (sur ${d.notices?.length ?? 0} lus)`, dernier_passage: maintenant(), dernier_succes: maintenant() };
}

// Radar Fournisseurs : contrats publics de marchandises déjà ATTRIBUÉS. Les gagnants vendent vraiment : ce sont nos fournisseurs et vendeurs à inviter.
function toutes(v: unknown): string[] {
  if (v == null) return [];
  if (typeof v === "string" || typeof v === "number") return [String(v)];
  if (Array.isArray(v)) return v.flatMap(toutes);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const l of ["fra", "eng", "spa"]) if (o[l]) return toutes(o[l]);
    const vals = Object.values(o); return vals.length ? toutes(vals[0]) : [];
  }
  return [];
}
async function radarFournisseurs(): Promise<Agent> {
  const depuis = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  const d = { notices: await tedPages(`contract-nature IN (supplies) AND form-type=result AND publication-date>=${depuis} SORT BY publication-number DESC`,
    ["publication-number", "publication-date", "notice-title", "buyer-name", "buyer-country", "classification-cpv", "organisation-name-tenderer", "organisation-country-tenderer", "organisation-email-tenderer", "organisation-internet-address-tenderer"], 4) };
  const lignes: Record<string, unknown>[] = [], vus = new Set<string>();
  for (const n of (d.notices ?? []) as Record<string, unknown>[]) {
    const num = premier(n["publication-number"]);
    const titre = premier(n["notice-title"]);
    const secteur = secteurCPV(premier(n["classification-cpv"])) ?? secteurMots(titre);
    if (!num || !secteur) continue;
    const noms = toutes(n["organisation-name-tenderer"]).map((x) => x.trim()).filter(Boolean);
    const pays = toutes(n["organisation-country-tenderer"]);
    const emails = toutes(n["organisation-email-tenderer"]).map((x) => x.trim().toLowerCase());
    const sites = toutes(n["organisation-internet-address-tenderer"]).map((x) => x.trim());
    const assortir = (l: string[], i: number) => (l.length === noms.length ? l[i] : l.length === 1 && noms.length === 1 ? l[0] : null);
    const emailOk = (e: string | null) => (e && e.length <= 160 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : null);
    noms.slice(0, 10).forEach((nom, i) => {
      const id = ("ted-" + num + "-" + nom.toLowerCase()).slice(0, 200);
      if (vus.has(id)) return; vus.add(id);
      lignes.push({
        id, nom: nom.slice(0, 160), pays: pays.length === noms.length ? pays[i] : (pays.length === 1 ? pays[0] : null), secteur,
        email: emailOk(assortir(emails, i)), site_web: (assortir(sites, i) ?? "").slice(0, 300) || null,
        contrat: titre.slice(0, 220), acheteur: premier(n["buyer-name"]).slice(0, 140), pays_acheteur: premier(n["buyer-country"]),
        publie: jour(premier(n["publication-date"])), lien: `https://ted.europa.eu/fr/notice/-/detail/${num}`, releve_le: maintenant(),
      });
    });
  }
  if (!lignes.length) throw new Error(`aucun gagnant lu (sur ${d.notices?.length ?? 0} avis)`);
  const k = await deposer("prive_fournisseurs", lignes, "id");
  return { nom: "Radar Fournisseurs", statut: "ok", resultat: `${k} entreprises gagnantes de contrats de marchandises dans nos secteurs (sur ${d.notices?.length ?? 0} avis lus)`, dernier_passage: maintenant(), dernier_succes: maintenant() };
}

// Radar Monde : avis d'achat des projets financés par la Banque mondiale
const OUVERTS = ["Invitation for Bids", "Request for Expression of Interest", "Invitation for Prequalification", "General Procurement Notice"];
const CATS: Record<string, string> = { GO: "Fournitures", CW: "Travaux", CS: "Conseil", NC: "Autres services" };
const MOIS: Record<string, string> = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
function dateBM(s: string) {
  const m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})/);
  return m ? `${m[3]}-${MOIS[m[2]] ?? "01"}-${m[1].padStart(2, "0")}` : jour(s);
}
async function radarMonde(): Promise<Agent> {
  let notices: unknown[] = [];
  for (const os of ["0", "500"]) {
    const u = "https://search.worldbank.org/api/v2/procnotices?" + new URLSearchParams({ format: "json", rows: "500", os, srt: "noticedate", order: "desc", apilang: "fr" });
    const r = await fetch(u, { headers: { Accept: "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) { if (os === "0") throw new Error("Banque mondiale " + r.status); break; }
    const d = await r.json();
    let l = d.procnotices ?? d.documents ?? [];
    if (!Array.isArray(l)) l = Object.values(l);
    notices = notices.concat(l);
  }
  const lignes = [];
  for (const n of notices as Record<string, unknown>[]) {
    const id = premier(n.id), titre = premier(n.bid_description) || premier(n.project_name);
    if (!id || !titre || !OUVERTS.includes(premier(n.notice_type))) continue;
    if (premier(n.procurement_group) !== "GO") continue; // seulement des marchandises (pas des travaux ni du conseil)
    const projet = premier(n.project_name);
    const secteur = secteurMots(titre + " " + projet);
    if (!secteur) continue;
    lignes.push({
      id: "bm-" + id, zone: "Monde", titre: titre.slice(0, 220), acheteur: projet.slice(0, 160),
      pays: premier(n.project_ctry_name) || premier(n.countryname) || (projet.includes(":") ? projet.split(":")[0].trim() : ""),
      categorie: secteur,
      publie: dateBM(premier(n.noticedate) || premier(n.notice_posted_date)),
      date_limite: jour(premier(n.submission_deadline_date) || premier(n.submission_date)),
      lien: premier(n.url) || `https://projects.worldbank.org/fr/projects-operations/procurement-detail/${id}`, releve_le: maintenant(), secteur,
    });
  }
  if (!lignes.length) throw new Error("aucun avis ouvert reçu");
  const n = await deposer("prive_radar", lignes, "id");
  return { nom: "Radar Monde", statut: "ok", resultat: `${n} achats de marchandises (projets Banque mondiale) dans nos secteurs`, dernier_passage: maintenant(), dernier_succes: maintenant() };
}

// (En réserve) Radar Royaume-Uni : les registres britanniques refusent les serveurs de données (403). Non lancé.
// Radar Royaume-Uni : registres officiels britanniques au format OCDS. Find a Tender d'abord, Contracts Finder en secours.
// Les avis d'appel donnent les acheteurs ; les avis d'attribution donnent les entreprises gagnantes (fournisseurs réels).
const NAV = "Mozilla/5.0 (compatible; MAKCISS-CAPITAL-agent/1.0; +https://makcisscapital.com)";
async function lirePages(premiere: string, pages: number): Promise<Record<string, any>[]> {
  let url: string | null = premiere; const tous: Record<string, any>[] = [];
  for (let i = 0; i < pages && url; i++) {
    let r: Response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(45000) });
    if (r.status === 403) r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": NAV }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) { if (i === 0) throw new Error(new URL(premiere).hostname + " " + r.status); break; }
    const d = await r.json();
    tous.push(...(d.releases ?? []));
    url = d.links?.next ?? null;
  }
  return tous;
}
async function releasesUK(): Promise<{ rels: Record<string, any>[]; source: string; lien: (r: Record<string, any>) => string }> {
  const depuis = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 19);
  try {
    const rels = await lirePages("https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages?" + new URLSearchParams({ updatedFrom: depuis, limit: "100" }), 10);
    return { rels, source: "Find a Tender", lien: (r) => "https://www.find-tender.service.gov.uk/Notice/" + String(r.id ?? "") };
  } catch (e1) {
    const d10 = depuis.slice(0, 10), base = "https://www.contractsfinder.service.gov.uk/Published/Notices/OCDS/Search?";
    const t = await lirePages(base + new URLSearchParams({ stages: "tender", publishedFrom: d10, limit: "100" }), 5).catch(() => []);
    const a = await lirePages(base + new URLSearchParams({ stages: "award", publishedFrom: d10, limit: "100" }), 5).catch(() => []);
    if (!t.length && !a.length) throw new Error("Find a Tender et Contracts Finder refusent : " + String(e1).slice(0, 80));
    return { rels: [...t.map((x) => ({ ...x, tag: ["tender"] })), ...a.map((x) => ({ ...x, tag: ["award"] }))], source: "Contracts Finder",
      lien: (r) => "https://www.contractsfinder.service.gov.uk/Notice/" + String(r.id ?? "").slice(0, 36) };
  }
}
function cpvOCDS(t: Record<string, any>): string {
  const it = t.items?.[0] ?? {};
  return String(t.classification?.id ?? it.classification?.id ?? it.additionalClassifications?.[0]?.id ?? "");
}
async function radarRoyaumeUni(): Promise<Agent> {
  const { rels, source, lien } = await releasesUK();
  const auj = new Date().toISOString().slice(0, 10);
  const lignes: Record<string, unknown>[] = [], fourn: Record<string, unknown>[] = [], vusA = new Set<string>(), vusF = new Set<string>();
  for (const rel of rels) {
    const t = rel.tender ?? {}, titre = String(t.title ?? ""), tags: string[] = rel.tag ?? [];
    const secteur = secteurCPV(cpvOCDS(t)) ?? secteurMots(titre + " " + String(t.description ?? "").slice(0, 300));
    if (!secteur || !rel.id || !titre) continue;
    if (t.mainProcurementCategory && t.mainProcurementCategory !== "goods") continue; // marchandises seulement
    const acheteur = String(rel.buyer?.name ?? rel.parties?.find((p: any) => (p.roles ?? []).includes("buyer"))?.name ?? "").slice(0, 140);
    if (tags.some((x) => x.startsWith("tender")) && !tags.includes("award")) {
      const fin = jour(String(t.tenderPeriod?.endDate ?? ""));
      const id = "uk-" + String(rel.id).slice(0, 60);
      if ((!fin || fin >= auj) && !vusA.has(id)) {
        vusA.add(id);
        lignes.push({ id, zone: "Europe", titre: titre.slice(0, 220), acheteur, pays: "GBR", publie: jour(String(rel.date ?? "")), date_limite: fin,
          lien: lien(rel), releve_le: maintenant(), secteur, categorie: secteur });
      }
    }
    for (const a of rel.awards ?? []) for (const sup of a.suppliers ?? []) {
      const nom = String(sup.name ?? "").trim(); if (!nom) continue;
      const id = ("uk-" + String(rel.id).slice(0, 60) + "-" + nom.toLowerCase()).slice(0, 200);
      if (vusF.has(id)) continue; vusF.add(id);
      fourn.push({ id, nom: nom.slice(0, 160), pays: "GBR", secteur, contrat: titre.slice(0, 220), acheteur, pays_acheteur: "GBR",
        publie: jour(String(a.date ?? rel.date ?? "")), lien: lien(rel), releve_le: maintenant() });
    }
  }
  const n = lignes.length ? await deposer("prive_radar", lignes, "id") : 0;
  const k = fourn.length ? await deposer("prive_fournisseurs", fourn, "id") : 0;
  return { nom: "Radar Royaume-Uni", statut: "ok", resultat: `${source} : ${n} achats de marchandises ouverts et ${k} fournisseurs gagnants dans nos secteurs (sur ${rels.length} avis lus)`, dernier_passage: maintenant(), dernier_succes: maintenant() };
}

// Radar Canada : registre officiel CanadaBuys (appels d'offres ouverts, fichier public mis à jour chaque jour).
function lireCSV(txt: string): string[][] {
  const lignes: string[][] = []; let ligne: string[] = [], champ = "", guill = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (guill) { if (c === '"') { if (txt[i + 1] === '"') { champ += '"'; i++; } else guill = false; } else champ += c; }
    else if (c === '"') guill = true;
    else if (c === ",") { ligne.push(champ); champ = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && txt[i + 1] === "\n") i++; ligne.push(champ); lignes.push(ligne); ligne = []; champ = ""; }
    else champ += c;
  }
  if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes;
}
const UNSPSC: [string, string][] = [
  ["53131", "Cosmétiques et beauté"], ["50", "Agroalimentaire"], ["10", "Agriculture et matières premières"], ["11", "Agriculture et matières premières"],
  ["53", "Textile et mode"], ["43", "Électronique"], ["32", "Électronique"], ["39", "Électronique"], ["45", "Électronique"],
  ["30", "Matériaux de construction"], ["25", "Automobile et pièces"], ["20", "Machines et équipements"], ["21", "Machines et équipements"],
  ["22", "Machines et équipements"], ["23", "Machines et équipements"], ["24", "Machines et équipements"], ["26", "Machines et équipements"],
  ["27", "Machines et équipements"], ["40", "Machines et équipements"], ["56", "Maison et mobilier"],
];
const secteurUNSPSC = (code: string) => { for (const [p, s] of UNSPSC) if (code.startsWith(p)) return s; return null; };
async function radarCanada(): Promise<Agent> {
  // Tous les appels encore ouverts ; à défaut, ceux publiés aujourd'hui.
  let r = await fetch("https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) }).catch(() => null);
  if (!r || !r.ok) r = await fetch("https://canadabuys.canada.ca/opendata/pub/newTenderNotice-nouvelAvisAppelOffres.csv", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error("CanadaBuys " + r.status);
  const t = lireCSV((await r.text()).replace(/^\uFEFF/, ""));
  const tete = t[0] ?? [];
  const col = (...debuts: string[]) => tete.findIndex((h) => debuts.some((d) => h.startsWith(d)));
  const cTitreF = col("title-titre-fra"), cTitreE = col("title-titre-eng"), cRef = col("referenceNumber"), cPub = col("publicationDate"), cFin = col("tenderClosingDate");
  const cUNSPSC = col("unspsc"), cCat = col("procurementCategory"), cAch = col("contractingEntityName"), cStatut = col("tenderStatus-appelOffresStatut-eng");
  const cURL = tete.findIndex((h) => /url/i.test(h) && /fra/i.test(h)) >= 0 ? tete.findIndex((h) => /url/i.test(h) && /fra/i.test(h)) : tete.findIndex((h) => /url/i.test(h));
  if (cRef < 0 || (cTitreF < 0 && cTitreE < 0)) throw new Error("format CanadaBuys inattendu");
  const auj = new Date().toISOString().slice(0, 10), lignes: Record<string, unknown>[] = [], vus = new Set<string>();
  for (const l of t.slice(1)) {
    const ref = (l[cRef] ?? "").trim(); if (!ref || vus.has(ref)) continue;
    const cat = cCat >= 0 ? (l[cCat] ?? "") : "";
    if (cat && !/GD/i.test(cat)) continue; // marchandises seulement
    if (cStatut >= 0 && /cancel|expired/i.test(l[cStatut] ?? "")) continue;
    const titreF = (cTitreF >= 0 ? l[cTitreF] : "") || "", titreE = (cTitreE >= 0 ? l[cTitreE] : "") || "";
    const codes = (cUNSPSC >= 0 ? l[cUNSPSC] ?? "" : "").split(/[^0-9]+/).filter(Boolean);
    const secteur = codes.map(secteurUNSPSC).find(Boolean) ?? secteurMots(titreE + " " + titreF);
    if (!secteur) continue;
    const fin = jour((cFin >= 0 ? l[cFin] : "") ?? "");
    if (fin && fin < auj) continue;
    vus.add(ref);
    lignes.push({ id: "ca-" + ref.slice(0, 80), zone: "Monde", titre: (titreF || titreE).slice(0, 220), acheteur: (cAch >= 0 ? l[cAch] ?? "" : "").slice(0, 140), pays: "CAN",
      publie: jour((cPub >= 0 ? l[cPub] : "") ?? ""), date_limite: fin, releve_le: maintenant(), secteur, categorie: secteur,
      lien: (cURL >= 0 && /^https?:/.test(l[cURL] ?? "")) ? l[cURL] : "https://canadabuys.canada.ca/fr/occasions-de-marche/appels-d-offres?search_filter=" + encodeURIComponent(ref) });
  }
  const n = lignes.length ? await deposer("prive_radar", lignes, "id") : 0;
  return { nom: "Radar Canada", statut: "ok", resultat: `${n} achats de marchandises ouverts dans nos secteurs (sur ${t.length - 1} avis lus)`, dernier_passage: maintenant(), dernier_succes: maintenant() };
}

// Veille : derniers titres de sources officielles (lien d'origine, rien n'est réécrit)
const SOURCES = [
  ["Organisation mondiale du commerce", "https://www.wto.org/library/rss/latest_news_f.xml"],
];
const nettoyer = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#039;|&apos;/g, "’").replace(/&quot;/g, "\"").replace(/\s+/g, " ").trim();
function balise(bloc: string, nom: string) {
  const m = bloc.match(new RegExp(`<${nom}[^>]*>([\\s\\S]*?)</${nom}>`, "i"));
  return m ? nettoyer(m[1]) : "";
}
async function veille(): Promise<Agent> {
  const lignes: Record<string, unknown>[] = [], bilan: string[] = [];
  for (const [nom, url] of SOURCES) {
    try {
      const r = await fetch(url, { headers: { Accept: "application/rss+xml, application/xml, text/xml", "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(String(r.status));
      const xml = await r.text();
      const items = (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? []).slice(0, 10);
      let k = 0;
      for (const it of items) {
        const titre = balise(it, "title");
        let lien = balise(it, "link");
        if (!lien) lien = it.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "";
        const brut = balise(it, "pubDate") || balise(it, "published") || balise(it, "updated") || balise(it, "dc:date");
        const t = Date.parse(brut);
        if (/\b(war|guerre|conflict|conflit|famine|poverty|pauvret|refugee|r[ée]fugi|violence|attack|attaque|killed|tu[ée]s)\b/i.test(titre)) continue;
        if (titre && lien.startsWith("http")) { lignes.push({ lien, titre: titre.slice(0, 220), source: nom, publie: isNaN(t) ? null : new Date(t).toISOString(), releve_le: maintenant() }); k++; }
      }
      bilan.push(`${nom} : ${k}`);
    } catch (e) { bilan.push(`${nom} : échec (${String(e).slice(0, 60)})`); }
  }
  if (!lignes.length) throw new Error(bilan.join(" ; "));
  await deposer("prive_actualites", lignes, "lien");
  return { nom: "Veille", statut: "ok", resultat: bilan.join(" ; "), dernier_passage: maintenant(), dernier_succes: maintenant() };
}


// Académie : chaque passage récupère la veille technologique résumée en français par l'IA MAKCISS (Cloudflare)
async function academie(): Promise<Agent> {
  const r = await fetch("https://makcisscapital-site.makancissoko999.workers.dev/api/veille", { signal: AbortSignal.timeout(110000) });
  if (!r.ok) throw new Error("veille " + r.status);
  const d = await r.json();
  const lecons = (d.lecons ?? []) as { branche: string; source: string; titre: string; lien: string; texte: string }[];
  const { data: deja } = await sb.from("prive_academie").select("titre, contenu").gte("cree_le", new Date(Date.now() - 30 * 864e5).toISOString());
  // Déjà appris si même titre ou même lien source ; les résumés pas encore traduits attendent le prochain passage
  const vus = new Set((deja ?? []).flatMap((x: { titre: string; contenu: string }) => [x.titre, (/Source : (\S+)/.exec(x.contenu || "") || [])[1]]));
  const nouvelles = lecons.filter((l) => !vus.has(l.titre) && !vus.has(l.lien) && !/pas encore prêt/.test(l.texte)).map((l) => ({
    theme: "Veille : " + l.branche, titre: l.titre, contenu: l.texte + "\n\nSource : " + l.lien, source: l.source, auteur: "Académie (veille IA)",
  }));
  if (nouvelles.length) { const { error } = await sb.from("prive_academie").insert(nouvelles); if (error) throw new Error(error.message); }
  return { nom: "Académie", statut: "ok", resultat: `${nouvelles.length} nouvelle(s) leçon(s) apprise(s) · ${lecons.length} lue(s) (technologie, IA, innovation, marché)`, dernier_passage: maintenant(), dernier_succes: maintenant() };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!data?.valeur || req.headers.get("x-makciss-secret") !== data.valeur) return new Response("Refusé", { status: 401 });

  const taches: [string, () => Promise<Agent>][] = [["Radar Europe", radarEurope], ["Radar Monde", radarMonde], ["Radar Fournisseurs", radarFournisseurs], ["Radar Canada", radarCanada], ["Veille", veille], ["Académie", academie]];
  // Tous les radars travaillent en même temps ; un échec n'efface rien et n'arrête pas les autres.
  // TED publie une fois par jour : on le lit toutes les 5 heures, un radar après l'autre. Avant, on le lisait chaque heure, deux fois en même temps, et il nous bloquait.
  const { data: avant } = await sb.from("prive_agents").select("nom,resultat,dernier_succes").in("nom", ["Radar Europe", "Radar Fournisseurs"]);
  const vieux = Object.fromEntries((avant ?? []).map((a) => [a.nom, a])), age = (n: string) => (Date.now() - new Date(vieux[n]?.dernier_succes ?? 0).getTime()) / 36e5;
  let ted: Promise<unknown> = Promise.resolve();
  const lancer = ([nom, f]: [string, () => Promise<Agent>]): Promise<Agent> => {
    if (f !== radarEurope && f !== radarFournisseurs) return f();
    if (age(nom) < 4.5) return Promise.resolve({ nom, statut: "ok", resultat: /^Error|TED 4/.test(vieux[nom].resultat ?? "") ? `Dernière lecture il y a ${Math.round(age(nom))} h. Prochaine lecture dans quelques heures` : vieux[nom].resultat, dernier_passage: maintenant() });
    const p = ted.then(f).catch((e) => { // une lecture reportée n'est pas une panne tant que la dernière date de moins d'un jour
      if (String(e).includes(ATTENDRE) && age(nom) < 26) return { nom, statut: "ok", resultat: `Le site officiel demande d’attendre. Nouvel essai dans une heure. Dernière lecture il y a ${Math.round(age(nom))} h`, dernier_passage: maintenant() };
      throw e; });
    ted = p.catch(() => null); return p;
  };
  const resultats = await Promise.allSettled(taches.map(lancer));
  const etats: Agent[] = [];
  for (let i = 0; i < taches.length; i++) {
    const nom = taches[i][0], r = resultats[i];
    if (r.status === "fulfilled") { etats.push(r.value); continue; }
    etats.push({ nom, statut: "echec", resultat: String(r.reason?.message ?? r.reason).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200), dernier_passage: maintenant() });
    await sb.rpc("alerter_serveur", { p_titre: `${nom} en échec`, p_detail: String(r.reason).slice(0, 200), p_empreinte: `echec-${nom}-${maintenant().slice(0, 13)}` });
  }
  // Traduction : les titres encore en anglais passent en français (30 à la fois, un seul appel groupé à l'IA du moteur)
  try {
    const { data: aTraduire } = await sb.from("prive_radar").select("id,titre").is("titre_original", null).not("id", "like", "ted-%")
      .gte("releve_le", new Date(Date.now() - 20 * 864e5).toISOString()).limit(200);
    const anglais = (aTraduire || []).filter((r) => /\b(the|of|and|for|supply|procurement|purchase|services|equipment|works)\b/i.test(r.titre)).slice(0, 30);
    if (anglais.length) {
      const rep = await fetch("https://makcisscapital-site.makancissoko999.workers.dev/api/traduire-lot", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret: data.valeur, langue: "fr", textes: anglais.map((r) => r.titre) }) });
      const j = await rep.json().catch(() => ({}));
      const tr: string[] = j.traductions || [];
      for (let i = 0; i < tr.length; i++) if (tr[i]) await sb.from("prive_radar").update({ titre: tr[i], titre_original: anglais[i].titre }).eq("id", anglais[i].id);
    }
  } catch (e) { console.log("traduction :", e); }
  for (const a of etats) {
    const ligne: Record<string, unknown> = { nom: a.nom, statut: a.statut, resultat: a.resultat, dernier_passage: a.dernier_passage };
    if (a.dernier_succes) ligne.dernier_succes = a.dernier_succes;
    await sb.from("prive_agents").upsert(ligne, { onConflict: "nom" });
  }
  return Response.json(etats);
});
