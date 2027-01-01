// Agent Marché caché : lit les avis officiels de résultat (TED, © Union européenne) pour les travaux et les services. Le gagnant doit acheter du matériel : c'est un client que personne n'a encore vu.
// Il ne garde ni email ni téléphone, et n'écrit à personne. Appelé par la base seulement (secret).
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
type O = Record<string, any>;
// Code officiel du contrat (CPV) → métier, achats probables, secteurs de nos fournisseurs. Le plus précis d'abord.
const BATIMENT = ["Matériaux de construction", "Machines et équipements"];
const METIERS: [RegExp, string, string[], string[]][] = [
  [/^4531/, "Électricité", ["Câbles et tableaux", "Éclairage", "Outillage", "Vêtements de travail"], ["Matériaux de construction", "Électronique", "Textile et mode"]],
  [/^4533/, "Plomberie et chauffage", ["Tuyaux et raccords", "Chaudières ou pompes à chaleur", "Outillage"], BATIMENT],
  [/^4(526|54)/, "Toiture et finitions", ["Peinture et revêtements", "Isolation", "Échafaudages", "Vêtements de travail"], [...BATIMENT, "Textile et mode"]],
  [/^4523/, "Routes et réseaux", ["Granulats et enrobés", "Tuyaux", "Signalisation", "Location d’engins"], BATIMENT],
  [/^45/, "Construction", ["Matériaux de construction", "Outillage", "Vêtements de travail et protections"], [...BATIMENT, "Textile et mode"]],
  [/^909/, "Nettoyage", ["Produits d’entretien", "Machines de nettoyage", "Tenues de travail"], ["Maison et mobilier", "Machines et équipements", "Textile et mode"]],
  [/^90[57]/, "Déchets", ["Bacs et sacs", "Pièces et pneus de camions", "Tenues de travail"], ["Automobile et pièces", "Machines et équipements", "Textile et mode"]],
  [/^55[35]/, "Restauration", ["Produits alimentaires", "Matériel de cuisine", "Emballages"], ["Agroalimentaire", "Maison et mobilier", "Machines et équipements"]],
  [/^77/, "Espaces verts", ["Plantes et terreau", "Tondeuses et outillage", "Tenues de travail"], ["Agriculture et matières premières", "Machines et équipements", "Textile et mode"]],
  [/^501/, "Réparation de véhicules", ["Pièces détachées", "Pneus et huiles"], ["Automobile et pièces"]],
  [/^60/, "Transport", ["Pneus et pièces", "Carburant et lubrifiants", "Véhicules"], ["Automobile et pièces"]],
  [/^797/, "Sécurité", ["Uniformes", "Radios et caméras"], ["Textile et mode", "Électronique"]],
  [/^983/, "Entretien de bâtiments", ["Produits d’entretien", "Outillage"], ["Maison et mobilier", "Machines et équipements"]],
];
export const metier = (cpv: string[]) => { for (const c of cpv) for (const m of METIERS) if (m[0].test(c)) return m; return null; };
const textes = (v: any): string[] => v == null ? [] : typeof v === "object" ? Array.isArray(v) ? v.flatMap(textes) : textes(v.fra ?? v.eng ?? v.spa ?? Object.values(v)[0]) : [String(v).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&(#39|apos);/g, "’")];
export function lire(n: O): O[] {
  const num = textes(n["publication-number"])[0], cpv = textes(n["classification-cpv"]), m = metier(cpv.slice(0, 1)); // le premier code est l'objet principal : un bureau d'études qui dessine une école n'achète pas de briques
  if (!num || !/^\d+-\d{4}$/.test(num) || !m) return [];
  const noms = [...new Set(textes(n["organisation-name-tenderer"]).map((x) => x.trim()).filter(Boolean))], pays = textes(n["organisation-country-tenderer"]), titre = textes(n["notice-title"])[0] ?? "", uns = noms.length === 1;
  // Trop de gagnants (accords-cadres géants) : on ne sait plus qui fera quoi
  if (!noms.length || noms.length > 6) return []; const total = Number(textes(n["total-value"])[0]), pays1 = new Set(pays).size === 1 ? pays[0] : null, jour = textes(n["publication-date"])[0]?.slice(0, 10); if (!/^\d{4}-\d\d-\d\d$/.test(jour ?? "")) return [];
  return noms.map((nom) => ({ id: "ted-" + num + "-" + nom.toLowerCase().slice(0, 120), entreprise: nom, pays: pays1, metier: m[1], contrat: titre.split(" – ").slice(1).join(" – ") || titre,
    montant: uns && total > 1 ? total : null, monnaie: uns && total > 1 ? textes(n["total-value-cur"])[0] ?? null : null, sous_traite: uns && textes(n["subcontracting"]).some((x) => /^yes/i.test(x)), acheteur: textes(n["buyer-name"])[0] ?? null, publie: jour, lien: "https://ted.europa.eu/fr/notice/-/detail/" + num, besoins: m[2], secteurs: m[3] }));
}
Deno.serve(async (req) => {
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (req.method !== "POST" || !s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const depuis = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10).replaceAll("-", ""), lignes = new Map<string, O>(); let lus = 0;
  try {
    for (let page = 1; page <= 6; page++) {
      let r!: Response; for (let i = 0; i < 3; i++) { if (page > 1 || i) await new Promise((f) => setTimeout(f, i ? 8000 * i : 1500));
        r = await fetch("https://api.ted.europa.eu/v3/notices/search", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "MAKCISS-CAPITAL-agent/1.0 (+https://makcisscapital.com)" }, signal: AbortSignal.timeout(40000), body: JSON.stringify({ query: `contract-nature IN (works, services) AND form-type=result AND publication-date>=${depuis} SORT BY publication-number DESC`,
          fields: ["publication-number", "publication-date", "notice-title", "buyer-name", "classification-cpv", "organisation-name-tenderer", "organisation-country-tenderer", "total-value", "total-value-cur", "subcontracting"], limit: 250, page, scope: "ALL", paginationMode: "PAGE_NUMBER" }) });
        if (r.status !== 429 && r.status !== 503) break; await r.body?.cancel(); }
      if (!r.ok) { if (page === 1) throw new Error("Le site officiel TED ne répond pas (code " + r.status + ")"); break; }
      const L = (await r.json()).notices ?? []; lus += L.length; for (const n of L) for (const x of lire(n)) lignes.set(x.id, x); if (L.length < 250) break;
    }
    const { data, error } = await sb.rpc("marche_cache_deposer", { p: [...lignes.values()], p_lus: lus }); if (error) throw new Error(error.message); return Response.json({ lus, trouvees: lignes.size, nouvelles: data });
  } catch (e) { await sb.rpc("marche_cache_deposer", { p: [], p_lus: lus, p_erreur: (e as Error).message }); return Response.json({ erreur: (e as Error).message }); }
});
