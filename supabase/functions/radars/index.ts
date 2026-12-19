// Les radars et la veille de MAKCISS CAPITAL, directement sur le serveur (plus besoin d'ordinateur).
// Appelée toutes les 3 heures par la base (pg_cron), avec le secret partagé rangé dans prive_config.
// Ne contacte personne, ne publie rien : dépose seulement dans l'espace privé du fondateur.
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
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

async function deposer(table: string, lignes: Record<string, unknown>[], cle: string) {
  let n = 0;
  for (let i = 0; i < lignes.length; i += 500) {
    const { error, count } = await sb.from(table).upsert(lignes.slice(i, i + 500), { onConflict: cle, count: "exact" });
    if (error) throw new Error(table + " : " + error.message);
    n += count ?? 0;
  }
  return n;
}

// Radar Europe : appels d'achat publics de fournitures (Journal officiel de l'UE, TED)
async function radarEurope(): Promise<Agent> {
  const depuis = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  const r = await fetch("https://api.ted.europa.eu/v3/notices/search", {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA },
    body: JSON.stringify({
      query: `contract-nature IN (supplies) AND form-type=competition AND publication-date>=${depuis} SORT BY publication-number DESC`,
      fields: ["publication-number", "publication-date", "notice-title", "buyer-name", "buyer-country", "deadline-receipt-tender-date-lot", "classification-cpv"],
      limit: 250, page: 1, scope: "ALL", paginationMode: "PAGE_NUMBER",
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error("TED " + r.status);
  const d = await r.json();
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
  const depuis = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  const r = await fetch("https://api.ted.europa.eu/v3/notices/search", {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA },
    body: JSON.stringify({
      query: `contract-nature IN (supplies) AND form-type=result AND publication-date>=${depuis} SORT BY publication-number DESC`,
      fields: ["publication-number", "publication-date", "notice-title", "buyer-name", "buyer-country", "classification-cpv", "organisation-name-tenderer", "organisation-country-tenderer"],
      limit: 250, page: 1, scope: "ALL", paginationMode: "PAGE_NUMBER",
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error("TED " + r.status + " " + (await r.text()).slice(0, 120));
  const d = await r.json();
  const lignes: Record<string, unknown>[] = [], vus = new Set<string>();
  for (const n of (d.notices ?? []) as Record<string, unknown>[]) {
    const num = premier(n["publication-number"]);
    const titre = premier(n["notice-title"]);
    const secteur = secteurCPV(premier(n["classification-cpv"])) ?? secteurMots(titre);
    if (!num || !secteur) continue;
    const noms = toutes(n["organisation-name-tenderer"]).map((x) => x.trim()).filter(Boolean);
    const pays = toutes(n["organisation-country-tenderer"]);
    noms.slice(0, 10).forEach((nom, i) => {
      const id = ("ted-" + num + "-" + nom.toLowerCase()).slice(0, 200);
      if (vus.has(id)) return; vus.add(id);
      lignes.push({
        id, nom: nom.slice(0, 160), pays: pays.length === noms.length ? pays[i] : (pays.length === 1 ? pays[0] : null), secteur,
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
  const u = "https://search.worldbank.org/api/v2/procnotices?" + new URLSearchParams({ format: "json", rows: "500", os: "0", srt: "noticedate", order: "desc", apilang: "fr" });
  const r = await fetch(u, { headers: { Accept: "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error("Banque mondiale " + r.status);
  const d = await r.json();
  let notices = d.procnotices ?? d.documents ?? [];
  if (!Array.isArray(notices)) notices = Object.values(notices);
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

// Veille : derniers titres de sources officielles (lien d'origine, rien n'est réécrit)
const SOURCES = [
  ["Organisation mondiale du commerce", "https://www.wto.org/library/rss/latest_news_e.xml"],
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

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!data?.valeur || req.headers.get("x-makciss-secret") !== data.valeur) return new Response("Refusé", { status: 401 });

  const taches: [string, () => Promise<Agent>][] = [["Radar Europe", radarEurope], ["Radar Monde", radarMonde], ["Radar Fournisseurs", radarFournisseurs], ["Veille", veille]];
  const etats: Agent[] = [];
  for (const [nom, f] of taches) {
    try { etats.push(await f()); }
    catch (e) {
      // Un échec n'efface rien : les anciens résultats restent, l'Orchestrateur te prévient.
      etats.push({ nom, statut: "echec", resultat: String(e).slice(0, 200), dernier_passage: maintenant() });
      await sb.rpc("alerter_serveur", { p_titre: `${nom} en échec`, p_detail: String(e).slice(0, 200), p_empreinte: `echec-${nom}-${maintenant().slice(0, 13)}` });
    }
  }
  for (const a of etats) {
    const ligne: Record<string, unknown> = { nom: a.nom, statut: a.statut, resultat: a.resultat, dernier_passage: a.dernier_passage };
    if (a.dernier_succes) ligne.dernier_succes = a.dernier_succes;
    await sb.from("prive_agents").upsert(ligne, { onConflict: "nom" });
  }
  return Response.json(etats);
});
