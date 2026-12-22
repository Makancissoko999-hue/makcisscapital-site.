// Professeur de revenus (Académie) : lit des flux publics, garde les titres utiles pour gagner sa vie, avec un court extrait et le lien. L'article complet reste chez son auteur.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const FLUX: [string, string][] = [["Ministère de l’Économie", "https://www.economie.gouv.fr/rss/toutesactualites"], ["E-Commerce Nation", "https://ecommerce-nation.fr/feed/"], ["Codeur.com", "https://www.codeur.com/blog/feed/"], ["Dynamique Mag", "https://www.dynamique-mag.com/feed"], ["Journal du Net", "https://www.journaldunet.com/ebusiness/rss/"]];
const FORT = /(gagner (de l.argent|sa vie|plus|des clients)|revenus? compl|complément de revenu|commission|affiliation|dropshipping|marketplace|place de marché|vendre|premi[eè]res? ventes?|augmenter .{0,20}ventes|tiktok shop|micro-?entrepr|auto-?entrepr|freelance|(trouver|attirer|fidéliser) .{0,15}clients|prospection|facturation|appels? d.offres|marchés? publics?|boutique en ligne|produits? (gagnant|tendance|qui se vend)|idées? de business)/i;
const NON = /(crypto|bitcoin|forex|trading|casino|pari sportif|loterie|horoscope)/i;
const propre = (t: string) => t.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 1114111))).replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&(rsquo|apos);/g, "’").replace(/&quot;/g, '"').replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
const bout = (x: string, b: string) => propre(x.match(new RegExp("<" + b + "[^>]*>([\\s\\S]*?)</" + b + ">", "i"))?.[1] ?? "");
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const maintenant = new Date().toISOString(); const tous: { source: string; titre: string; lien: string; extrait: string; note: number }[] = []; let lus = 0, ok = 0;
  await Promise.all(FLUX.map(async ([source, url]) => { try {
    const r = await fetch(url, { headers: { "User-Agent": "MAKCISS-Academie/1.0 (+https://makcisscapital.com)" }, signal: AbortSignal.timeout(20000) }); if (!r.ok) return; ok++;
    for (const m of (await r.text()).matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)) { lus++; const titre = bout(m[1], "title"), lien = bout(m[1], "link"), d = Date.parse(bout(m[1], "pubDate")), desc = bout(m[1], "description");
      if (!/^https:\/\//.test(lien) || titre.length < 12 || NON.test(titre) || (d && d < Date.now() - 12 * 864e5)) continue;
      const note = (FORT.test(titre) ? 2 : 0) + (FORT.test(desc) ? 1 : 0); if (note >= 2) tous.push({ source, titre: titre.slice(0, 190), lien, extrait: desc.split(" ").slice(0, 28).join(" ").slice(0, 200), note }); }
  } catch { /* source absente aujourd'hui */ } }));
  const { data: deja } = await sb.from("prive_academie").select("titre").eq("theme", "Gagner des revenus").gte("cree_le", new Date(Date.now() - 60 * 864e5).toISOString());
  const vus = new Set((deja ?? []).map((x) => x.titre)), par: Record<string, number> = {};
  const choisis = tous.sort((a, b) => b.note - a.note).filter((x) => !vus.has(x.titre) && (par[x.source] = (par[x.source] ?? 0) + 1) <= 2).slice(0, 4);
  if (choisis.length) { const { error } = await sb.from("prive_academie").insert(choisis.map((x) => ({ theme: "Gagner des revenus", titre: x.titre, contenu: (x.extrait ? x.extrait + "…\n\n" : "") + "Source : " + x.lien, source: x.source, auteur: "Professeur de revenus" }))); if (error) return Response.json({ erreur: error.message }, { status: 500 }); }
  await sb.from("prive_agents").upsert({ nom: "Professeur de revenus", statut: ok ? "ok" : "echec", resultat: choisis.length + " nouvelle(s) leçon(s) · " + lus + " article(s) lus dans " + ok + " source(s)", dernier_passage: maintenant, ...(ok ? { dernier_succes: maintenant } : {}) }, { onConflict: "nom" });
  return Response.json({ lus, sources: ok, lecons: choisis.map((x) => x.titre) });
});
