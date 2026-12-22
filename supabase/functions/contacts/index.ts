// Chercheur de contacts : pour un vendeur déjà choisi, trouve le téléphone et le site PUBLICS de l'entreprise.
// Sources gratuites : registre officiel des entreprises françaises, OpenStreetMap, puis le site de l'entreprise elle-même.
// Rien n'est envoyé : le contact sert au fondateur, qui appelle ou écrit lui-même.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UA = { "User-Agent": "MAKCISS-Contacts/1.0 (+https://makcisscapital.com; contact@makcisscapital.com)", "Accept-Language": "fr,en" };
const ISO2: Record<string, string> = { FRA: "fr", BEL: "be", LUX: "lu", DEU: "de", POL: "pl", ESP: "es", ITA: "it", PRT: "pt", AUT: "at", NLD: "nl", CHE: "ch", ROU: "ro", CZE: "cz", GBR: "gb", CAN: "ca" };
const INDIC: Record<string, string> = { FRA: "33", BEL: "32", LUX: "352", DEU: "49", POL: "48", ESP: "34", ITA: "39", PRT: "351", AUT: "43", NLD: "31", CHE: "41", ROU: "40", CZE: "420", GBR: "44", CAN: "1" };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const simple = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9 ]/g, " ")
  .replace(/\b(sas|sasu|sa|sarl|eurl|sprl|srl|bv|gmbh|ag|kg|co|ltd|sp|z|o|k|spa|et cie|agence secondaire)\b/g, " ").replace(/\s+/g, " ").trim();
const memeNom = (a: string, b: string) => { const x = simple(a), y = simple(b); if (!x || !y) return false; if (x === y) return true; const mx = x.split(" "), my = new Set(y.split(" ")); return mx.length > 1 && mx.every((m) => my.has(m)); };
async function lire(url: string, ms = 7000): Promise<{ t: string; url: string } | null> {
  try { const r = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(ms) }); if (!r.ok || !/html/.test(r.headers.get("content-type") ?? "")) { await r.body?.cancel(); return null; } return { t: (await r.text()).slice(0, 600000), url: r.url }; } catch { return null; }
}
function telephone(brut: string | null | undefined, pays: string): string | null {
  if (!brut) return null; let t = brut.split(/[;,/]/)[0].replace(/\(0\)/g, "").replace(/[^\d+]/g, ""); if (t.startsWith("00")) t = "+" + t.slice(2);
  if (!t.startsWith("+")) { const i = INDIC[pays]; if (!i) return null; t = "+" + i + (["ITA", "POL", "ESP", "PRT", "CZE", "LUX"].includes(pays) ? t : t.replace(/^0/, "")); }
  return /^\+\d{9,15}$/.test(t) && !/^\+(33|34|39|40|41|43|48|49|351)(8\d0|90\d)/.test(t) ? t : null; // ni numéro gratuit ni surtaxé : injoignable de l'étranger
}
const telDansPage = (h: string, pays: string) => { const m = h.match(/href=["']tel:([^"']+)["']/i); let brut = ""; try { brut = m ? decodeURIComponent(m[1]) : ""; } catch { brut = m?.[1] ?? ""; } const a = telephone(brut, pays); if (a) return a; if (pays !== "FRA") return null; const f = h.replace(/<[^>]+>/g, " ").match(/(?:\+33\s?|0)[1-59](?:[\s.\-]?\d{2}){4}(?!\d)/); return telephone(f?.[0], pays); };

async function chercher(nom: string, pays: string, siteConnu: string | null) {
  const c: Record<string, string | null> = { telephone: null, site: siteConnu, ville: null, siren: null, source: null, sur: null };
  if (pays === "FRA") try {
    const r = await fetch("https://recherche-entreprises.api.gouv.fr/search?per_page=5&q=" + encodeURIComponent(nom), { headers: UA, signal: AbortSignal.timeout(8000) });
    const l = ((await r.json()).results ?? []).filter((e: Record<string, unknown>) => e.etat_administratif === "A" && (memeNom(nom, String(e.nom_complet ?? "")) || memeNom(nom, String(e.nom_raison_sociale ?? ""))));
    if (l.length === 1 || (l.length > 1 && simple(String(l[0].nom_raison_sociale ?? "")) === simple(nom) && simple(String(l[1].nom_raison_sociale ?? "")) !== simple(nom))) { c.siren = String(l[0].siren); c.ville = l[0].siege?.libelle_commune ?? null; c.source = "Registre officiel"; }
  } catch { /* source absente : on continue */ }
  if (ISO2[pays]) try {
    await pause(1100);
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&extratags=1&addressdetails=1&countrycodes=" + ISO2[pays] + "&q=" + encodeURIComponent(simple(nom) + (c.ville ? " " + c.ville : "")), { headers: UA, signal: AbortSignal.timeout(9000) });
    for (const e of await r.json()) { const x = e.extratags ?? {}; if (!memeNom(nom, e.name ?? "")) continue;
      const t = telephone(x.phone ?? x["contact:phone"], pays), s = x.website ?? x["contact:website"] ?? null;
      if (t || s) { c.telephone = t; c.site = c.site ?? s; c.ville = c.ville ?? e.address?.city ?? e.address?.town ?? null; c.source = "OpenStreetMap"; c.sur = "probable"; break; } }
  } catch { /* idem */ }
  // Le site de l'entreprise : accepté seulement si la page prouve que c'est bien elle (numéro SIREN, ou nom complet)
  const essais: string[] = []; if (c.site) essais.push(/^https?:/.test(c.site) ? c.site : "https://" + c.site);
  else { const s = simple(nom); const colle = s.replace(/ /g, ""), tiret = s.replace(/ /g, "-"); const tld = ISO2[pays] === "gb" ? "co.uk" : ISO2[pays];
    if (colle.length >= 5 && tld) for (const d of new Set([colle, tiret])) essais.push("https://www." + d + "." + tld, "https://www." + d + ".com"); }
  for (const u of essais) {
    let o: URL; try { o = new URL(u); } catch { continue; } if (!/^https?:$/.test(o.protocol) || !/\.[a-z]{2,}$/i.test(o.hostname)) continue;
    const p = await lire(o.href); if (!p) continue; const base = new URL(p.url).origin; let tout = p.t;
    for (const l of ["/mentions-legales", "/contact"]) { const q = await lire(base + l, 5000); if (q) tout += q.t; }
    const chiffres = tout.replace(/<[^>]+>/g, " ").replace(/[\s.\u00a0]/g, ""), parSiren = !!c.siren && chiffres.includes(c.siren);
    const texte = " " + simple(tout.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ")) + " ", parNom = simple(nom).length >= 7 && texte.includes(" " + simple(nom) + " ");
    if (!c.site && !parSiren && !parNom) continue;
    c.site = base; const t = telDansPage(tout, pays); if (t && (parSiren || !c.telephone)) c.telephone = t; c.sur = parSiren ? "sûr" : "probable"; c.source = "Site de l’entreprise"; break;
  }
  return c;
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const { data: lot, error } = await sb.rpc("contacts_a_chercher", { p_max: 6 }); if (error) return Response.json({ erreur: error.message }, { status: 500 });
  let ok = 0; const bilan = [];
  for (const v of lot ?? []) { const c = await chercher(v.nom, v.pays, v.site); const trouve = !!(c.telephone || c.site); if (trouve) ok++;
    const { error: e } = await sb.rpc("contact_trouve", { p_nom: v.nom, p_contact: c }); bilan.push({ nom: v.nom, ...c, erreur: e?.message }); }
  return Response.json({ cherches: bilan.length, trouves: ok, bilan });
});
