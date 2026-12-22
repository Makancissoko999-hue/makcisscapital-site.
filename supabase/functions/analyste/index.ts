// Analyste d'entreprises : lit le site public du vendeur choisi, le fait comprendre par notre IA, vérifie la preuve, puis informe l'équipe.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UA = { "User-Agent": "MAKCISS-Analyste/1.0 (+https://makcisscapital.com; contact@makcisscapital.com)", "Accept-Language": "fr,en,de" };
async function lire(url: string): Promise<{ html: string; url: string } | null> {
  try { const r = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(8000) }); if (!r.ok || !/html/.test(r.headers.get("content-type") ?? "")) { await r.body?.cancel(); return null; } return { html: (await r.text()).slice(0, 500000), url: r.url }; } catch { return null; }
}
const ENT: Record<string, string> = { amp: "&", nbsp: " ", eacute: "é", egrave: "è", agrave: "à", ecirc: "ê", ccedil: "ç", rsquo: "’", quot: '"', lt: "<", gt: ">", uuml: "ü", ouml: "ö", auml: "ä", szlig: "ß", ocirc: "ô", icirc: "î" };
const texte = (h: string) => h.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 1114111))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? " ").replace(/\s+/g, " ").trim();
const uni = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ß]+/g, " ").trim();
// Lecture simple, sans IA : les mots du contrat et de l'achat se trouvent-ils sur le site ? La phrase trouvée sert de preuve.
const VIDES = new Set("fourniture fournitures livraison lieferung beschaffung dostawa zakup achat acquisition accord cadre marche marches public publics maintenance prestations associees services service pieces divers diverses produits materiel materiels equipement equipements accessoires france allemagne pologne belgique ville commune departement region pour avec dans neuen neue eines einer einem und der die das des les aux sur par lots lot rahmenvertrag vehicules vehicule gmina oraz ainsi leurs leur annee mise oeuvre groupe".split(" "));
function simple(t: string, e: { achat: string; contrat?: string }) {
  const mots = [...new Set(uni((e.contrat ?? "") + " " + e.achat).split(" "))].filter((m) => m.length >= 5 && !VIDES.has(m) && !/\d/.test(m)); const u = " " + uni(t) + " ";
  const vus = mots.filter((m) => u.includes(" " + m.slice(0, Math.max(5, m.length - 1)))); if (!vus.length) return { verdict: "peut_etre", raison: "Lecture simple : les mots de cet achat ne sont pas sur les pages lues.", mode: "simple" };
  const phrase = t.split(/(?<=[.!?])\s+|\s{2,}| [|•·–] /).map((x) => x.trim()).filter((x) => x.length > 25).map((x) => ({ x, n: vus.filter((m) => uni(x).includes(m.slice(0, Math.max(5, m.length - 1)))).length })).sort((a, b) => b.n - a.n)[0];
  const net = phrase && phrase.n ? phrase.x.split(" ").slice(0, 24).join(" ").slice(0, 220) : null;
  return { verdict: vus.length >= 2 && net && phrase.n >= 2 ? "oui" : "peut_etre", raison: "Lecture simple : son site parle de " + vus.slice(0, 5).join(", ") + ".", produits: vus.slice(0, 5), preuve: net, mode: "simple" };
}
// Homonyme : en France, le nom du produit acheté n'apparaît nulle part sur le site trouvé. Ce n'est sans doute pas la bonne entreprise.
function autreEntreprise(t: string, achat: string) {
  const p = achat.split(" – "); if (p.length < 3 || p[0].trim() !== "France") return false;
  const mots = uni(p[1]).split(" ").filter((m) => m.length >= 5 && !VIDES.has(m)), u = uni(t); return t.length > 600 && mots.length > 0 && !mots.some((m) => u.includes(m.slice(0, Math.max(5, m.length - 2))));
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const { data: lot, error } = await sb.rpc("analyses_a_faire", { p_max: 4 }); if (error) return Response.json({ erreur: error.message }, { status: 500 });
  const bilan = []; let iaDispo = true;
  for (const e of lot ?? []) {
    let fiche: Record<string, unknown> = { verdict: "illisible" };
    let o: URL | null = null; try { o = new URL(/^https?:/.test(e.site) ? e.site : "https://" + e.site); } catch { /* */ }
    const p = o && /^https?:$/.test(o.protocol) && /\.[a-z]{2,}$/i.test(o.hostname) ? await lire(o.href) : null;
    if (p) {
      const base = new URL(p.url); let t = (p.html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i)?.[1] ?? "") + " " + texte(p.html).slice(0, 3200);
      // Une ou deux pages utiles du même site : produits, métier, présentation
      const liens = [...p.html.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => { try { return new URL(m[1], base); } catch { return null; } }).filter((u): u is URL => !!u && u.host === base.host && /(produit|product|produkt|catalog|service|activit|metier|savoir|entreprise|unternehmen|a-propos|about|gamme|leistung)/i.test(u.pathname) && !/\.(pdf|jpg|png|zip)$/i.test(u.pathname));
      for (const u of [...new Set(liens.map((u) => u.href))].slice(0, 2)) { const q = await lire(u); if (q) t += " " + texte(q.html).slice(0, 1200); }
      if (t.trim().length > 200) {
        const doute = autreEntreprise(t, e.achat); fiche = { ...simple(t, e), page: p.url, ...(doute ? { doute, verdict: "peut_etre", raison: "Attention : ce site ne parle pas du produit cherché. C’est peut-être une autre entreprise du même nom." } : {}) };
        if (iaDispo) try {
          const r = await fetch("https://makcisscapital-site.makancissoko999.workers.dev/api/comprendre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: s.valeur, nom: e.nom, achat: e.achat, contrat: e.contrat, texte: t }), signal: AbortSignal.timeout(45000) });
          const d = await r.json(); if (!r.ok || !d.fiche) { if (/ration|budget/.test(String(d.erreur))) iaDispo = false; bilan.push({ nom: e.nom, ia: d.erreur ?? r.status }); }
          else {
            const f = d.fiche, preuve = String(f.preuve ?? ""), vraie = uni(preuve).split(" ").length >= 3 && uni(t).includes(uni(preuve)); let v = ["oui", "peut_etre", "non"].includes(f.verdict) ? f.verdict : "peut_etre";
            if (!vraie && v !== "peut_etre") v = "peut_etre"; // sans preuve retrouvée mot à mot sur le site, on n'affirme rien
            fiche = { ...f, verdict: v, preuve: vraie ? preuve : null, page: p.url, mode: "ia", ...(doute && v !== "oui" ? { doute } : {}) };
          }
        } catch (x) { bilan.push({ nom: e.nom, ia: String(x).slice(0, 80) }); }
      }
    }
    const { error: x } = await sb.rpc("analyse_deposer", { p_nom: e.nom, p_radar: e.radar_id, p_fiche: fiche }); bilan.push({ nom: e.nom, verdict: fiche.verdict, vend: fiche.vend, preuve: fiche.preuve, erreur: x?.message });
  }
  return Response.json({ bilan });
});
