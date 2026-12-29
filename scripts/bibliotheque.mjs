// Le Bibliothécaire : il va chercher de VRAIES sources (encyclopédies libres) et les range dans la bibliothèque de l'école, pour ne jamais manquer de leçons.
// La base choisit la recherche : la classe la plus pauvre d'abord. Il lit l'article entier, le coupe en parties, et garde le lien de la source.
// S'il ne trouve rien du tout, il passe au rouge : le Chef d'atelier le voit et le fait réparer. Avant, il se taisait et l'école répétait les mêmes leçons.
const BASE = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/ecole", UA = "MakcissAcademie/1.0 (https://makcisscapital.com; apprentissage des agents)";
const MINUTES = Math.min(Math.max(Number(process.env.MINUTES_BIB || 20), 1), 40), debut = Date.now(), SITES = ["fr.wikipedia.org", "fr.wikibooks.org", "fr.wikiversity.org"], ESSAI = process.argv[2] === "essai";
const dort = (ms) => new Promise((r) => setTimeout(r, ms));
const simple = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PETITS = new Set("avec sans pour dans plus moins leur leurs cette votre entre selon chaque autre autres faire sont elle".split(" "));
const mots = (s) => [...new Set((simple(s).match(/[a-z0-9]{4,}/g) || []).filter((m) => !PETITS.has(m)))];
async function identite() { const r = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=makciss-ecole", { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } }); return (await r.json()).value; }
async function base(corps) {
  let dernier;
  for (let essai = 0; essai < 3; essai++) {
    try {
      const r = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", "x-github-identite": await identite() }, body: JSON.stringify(corps), signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error("base " + r.status + " " + (await r.text()).slice(0, 200));
      return (await r.json()).donnee;
    } catch (e) { dernier = e; if (essai < 2) await dort(3000 * (essai + 1)); }
  }
  throw dernier;
}
async function wiki(hote, p) {
  const u = `https://${hote}/w/api.php?` + new URLSearchParams({ action: "query", format: "json", maxlag: "5", ...p });
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(30000) });
    if (r.status === 429 || r.status === 503) { await dort(1000 * Math.min(Number(r.headers.get("retry-after")) || 8 * (i + 1), 60)); continue; }
    if (!r.ok) throw new Error(hote + " " + r.status);
    const d = await r.json(); if (d.error?.code === "maxlag") { await dort(6000); continue; } return d.query || {};
  }
  throw new Error(hote + " occupé");
}
const FIN = /^(voir aussi|notes?\b.*|références?.*|bibliographie|liens? externes?|articles? connexes?|annexes?|sources?|galerie)$/i;
// Coupe un article en parties de 700 à 2400 signes, sans casser une phrase, au plus cinq
function parties(texte) {
  const P = []; let nom = "", c = "";
  const range = () => { const t = c.trim(); if (t.length >= 700) P.push({ nom, texte: t }); c = ""; };
  for (const l of texte.split("\n")) {
    const h = l.match(/^(=+)\s*(.+?)\s*\1\s*$/);
    if (h) { if (h[1].length === 2) { range(); nom = h[2]; if (FIN.test(nom)) nom = null; } continue; }
    if (nom === null || !l.trim()) continue;
    if (c.length + l.length > 2400) { range(); if (l.length > 2400) { c = l.slice(0, l.lastIndexOf(". ", 2400) + 1 || 2400); range(); continue; } }
    c += l.trim() + "\n";
  }
  if (nom !== null) range(); return P.slice(0, 5);
}
async function chercher(s) {
  const libre = s.recherche.startsWith("morelike:"), veut = mots(libre ? "" : s.recherche), T = []; let lus = 0;
  for (const hote of libre ? SITES.slice(0, 1) : SITES) {
    const L = ((await wiki(hote, { list: "search", srsearch: s.recherche, srlimit: 4, sroffset: s.rang || 0, srnamespace: 0 })).search || []).map((x) => x.title); if (hote === SITES[0]) lus = L.length;
    for (const titre of L) {
      const p = Object.values((await wiki(hote, { prop: "extracts", explaintext: 1, redirects: 1, titles: titre })).pages || {})[0]; await dort(500); if (!p?.extract) continue;
      if (/homonymie/i.test(p.title) || (veut.length && !veut.some((m) => simple(p.title + " " + p.extract.slice(0, 1500)).includes(m.slice(0, 7))))) continue;
      const lien = `https://${hote}/wiki/` + encodeURIComponent(p.title.replace(/ /g, "_"));
      parties(p.extract).forEach((x, i) => T.push({ titre: p.title + (x.nom ? " : " + x.nom : ""), texte: x.texte, source: lien + (i ? "#" + encodeURIComponent((x.nom || "partie").replace(/ /g, "_")) + "-" + (i + 1) : "") }));
    }
    if (T.length >= 6) break;
  }
  return { lus: Math.max(lus, T.length ? 1 : 0), T };
}
if (ESSAI) { for (const r of process.argv.slice(3)) { const x = await chercher({ recherche: r, rang: 0 }); console.log(r, "|", x.lus, "article(s) |", x.T.length, "partie(s)"); x.T.slice(0, 3).forEach((t) => console.log("   ", t.titre, t.texte.length, t.source)); } process.exit(0); }
let recherches = 0, ranges = 0, pannes = 0, vides = 0;
while (Date.now() - debut < MINUTES * 60000 && pannes < 6) {
  const s = await base({ action: "a_lire" }); if (!s) { console.log("La bibliothèque a assez de réserve pour l'instant."); break; }
  recherches++;
  try { const x = await chercher(s), n = await base({ action: "ranger_lot", source: s.id, lus: x.lus, textes: x.T }); ranges += n || 0; if (!n) vides++; console.log("classe", s.branche ?? "", "|", s.recherche.slice(0, 60), "|", n, "leçon(s) à préparer"); }
  catch (e) { pannes++; console.log("panne |", String(e.message).slice(0, 160)); await dort(4000); }
}
console.log("Bibliothèque :", recherches, "recherche(s),", ranges, "texte(s) rangé(s),", vides, "sans résultat,", pannes, "panne(s)");
if (recherches >= 5 && !ranges) { console.log("::error::Le Bibliothécaire ne trouve plus rien : l'école va manquer de leçons."); process.exit(1); }
