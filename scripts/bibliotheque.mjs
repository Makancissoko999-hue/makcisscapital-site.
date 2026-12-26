// Le Bibliothécaire : va chercher de VRAIES sources (Wikipédia, encyclopédie libre, 24h/24) et les range dans la bibliothèque.
// Aucune clé ne circule : GitHub signe l'identité du programme (OIDC), comme l'école. Un échec sur un sujet n'arrête jamais le reste.
// On ne copie pas l'article : on prend l'introduction en texte simple + le lien ; l'article complet reste chez Wikipédia (droit d'auteur respecté).
const BASE = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/ecole";
const UA = "MakcissAcademie/1.0 (https://makcisscapital.com; apprentissage des agents)";
const MAX = Math.min(Math.max(Number(process.env.SUJETS || 24), 1), 40);

async function identite() {
  const r = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=makciss-ecole",
    { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } });
  return (await r.json()).value;
}
async function base(corps) {
  const r = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", "x-github-identite": await identite() }, body: JSON.stringify(corps), signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error("base " + r.status + " " + (await r.text()).slice(0, 200));
  return (await r.json()).donnee;
}
// Wikipédia en français : introduction en texte simple, suit les redirections.
async function wiki(sujet) {
  const u = "https://fr.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&titles=" + encodeURIComponent(sujet);
  const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error("wiki " + r.status);
  const pages = (await r.json())?.query?.pages || {};
  const p = Object.values(pages)[0];
  if (!p || p.missing !== undefined || !p.extract) return null;
  let t = String(p.extract).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (t.length > 2400) { t = t.slice(0, 2400); const d = t.lastIndexOf(". "); if (d > 600) t = t.slice(0, d + 1); }
  const titre = p.title || sujet;
  const lien = "https://fr.wikipedia.org/wiki/" + encodeURIComponent(String(titre).replace(/ /g, "_"));
  return { titre, contenu: t, lien };
}
const dort = (ms) => new Promise((r) => setTimeout(r, ms));

const sujets = await base({ action: "sources", n: MAX });
let ranges = 0, vus = 0, pannes = 0;
for (const s of sujets || []) {
  vus++;
  try {
    const a = await wiki(s.recherche);
    if (a && a.contenu.length >= 180) {
      const res = await base({ action: "ranger", source_id: s.id, branche: s.branche, titre: a.titre, contenu: a.contenu, lien: a.lien });
      if (res?.range) { ranges++; console.log("rangé | branche", s.branche, "|", a.titre); }
      else console.log("déjà connu | branche", s.branche, "|", a.titre);
    } else {
      await base({ action: "ranger", source_id: s.id, branche: s.branche, titre: "", contenu: "", lien: "" });
      console.log("rien de sûr | branche", s.branche, "|", s.recherche);
    }
  } catch (e) { pannes++; console.log("panne |", s.recherche, "|", String(e.message).slice(0, 120)); }
  await dort(1200); // poli avec Wikipédia
}
console.log("Bibliothèque :", ranges, "vraie(s) leçon(s) rangée(s) sur", vus, "sujet(s),", pannes, "panne(s)");
