// Le Bibliothécaire : va chercher de VRAIES sources (encyclopédies libres, 24h/24) et les range dans la bibliothèque.
// But : ne JAMAIS manquer de leçons. Il part des branches les plus pauvres, cherche dans plusieurs sources,
// va de plus en plus loin (plus pointu, plus difficile) à mesure qu'une branche grandit, et si une source ne donne rien il essaie l'autre.
// Aucune clé ne circule : GitHub signe l'identité du programme (OIDC), comme l'école. Un échec n'arrête jamais le reste.
// On ne copie pas l'article : on prend l'introduction en texte simple + le lien ; l'article complet reste chez la source (droit d'auteur respecté).
const BASE = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/ecole";
const UA = "MakcissAcademie/1.0 (https://makcisscapital.com; apprentissage des agents)";
const BRANCHES = Math.min(Math.max(Number(process.env.BRANCHES || 14), 1), 100);
const PAR_BRANCHE = Math.min(Math.max(Number(process.env.PAR_BRANCHE || 8), 1), 30);
const MINUTES = Math.min(Math.max(Number(process.env.MINUTES_BIB || 8), 1), 20);
// Plusieurs vraies sources : on commence en français, et si ça donne peu on cherche de l'autre côté.
const SOURCES = ["fr.wikipedia.org", "fr.wikiversity.org", "fr.wikibooks.org", "en.wikipedia.org"];
const debut = Date.now();
const dort = (ms) => new Promise((r) => setTimeout(r, ms));
const tempsFini = () => Date.now() - debut > MINUTES * 60000;
// Pertinence : un article n'est rangé que s'il parle VRAIMENT du métier de la branche (fini le hors-sujet).
const sansAccent = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PETITS = new Set("avec sans pour dans plus moins leur leurs cette votre entre vrai vraie vraies quand selon chaque autre autres savoir faire sont elle ceux cela aussi tout tous".split(" "));
// Les mots utiles de la branche (sans les petits mots), pour reconnaître un article du sujet.
const motsCle = (b) => [...new Set((sansAccent([b.nom, b.sujet].filter(Boolean).join(" ")).match(/[a-z0-9]{4,}/g) || []).filter((m) => !PETITS.has(m)))];
// L'article parle-t-il vraiment de la branche ? Il doit contenir assez de mots-clés dans le titre ou le début.
const pertinent = (titre, contenu, mots) => {
  if (!mots.length) return true;
  const t = sansAccent(titre + " " + String(contenu).slice(0, 600));
  let n = 0; for (const m of mots) if (t.includes(m)) n++;
  return n >= Math.min(2, mots.length);
};

async function identite() {
  const r = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=makciss-ecole",
    { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } });
  return (await r.json()).value;
}
// La porte peut broncher une seconde : on réessaie avant d'abandonner.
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
// Recherche sur un site MediaWiki (Wikipédia, Wikiversité, Wikibooks…) : renvoie des titres d'articles.
async function chercher(hote, q, limite, offset) {
  const u = `https://${hote}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=${limite}&sroffset=${offset}&srnamespace=0&format=json`;
  const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error("recherche " + r.status);
  return ((await r.json())?.query?.search || []).map((x) => x.title);
}
// Les introductions en texte simple de plusieurs titres d'un coup.
async function intros(hote, titres) {
  if (!titres.length) return [];
  const u = `https://${hote}/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(titres.join("|"))}`;
  const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error("intro " + r.status);
  const pages = (await r.json())?.query?.pages || {};
  const out = [];
  for (const p of Object.values(pages)) {
    if (!p || p.missing !== undefined || !p.extract) continue;
    let t = String(p.extract).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    if (t.length > 2400) { t = t.slice(0, 2400); const d = t.lastIndexOf(". "); if (d > 600) t = t.slice(0, d + 1); }
    if (t.length < 180) continue;
    const lien = `https://${hote}/wiki/` + encodeURIComponent(String(p.title).replace(/ /g, "_"));
    out.push({ titre: p.title, contenu: t, lien });
  }
  return out;
}

const branches = await base({ action: "branches_pauvres", n: BRANCHES });
let ranges = 0, vus = 0, pannes = 0, horsSujet = 0;
for (const b of branches || []) {
  if (tempsFini()) break;
  // On cherche d'abord le métier lui-même (nom en phrase exacte), le sujet aide à cibler.
  const mots = motsCle(b);
  const q = ('"' + b.nom + '" ' + (b.sujet || "")).slice(0, 300);
  let prisBranche = 0;
  for (const hote of SOURCES) {
    if (prisBranche >= PAR_BRANCHE || tempsFini()) break;
    try {
      // On va plus loin (sujets plus pointus, plus difficiles) à mesure que la branche se remplit.
      const offset = (Number(b.deja) + ranges * 3) % 300;
      const titres = await chercher(hote, q, 12, offset);
      const arts = await intros(hote, titres);
      for (const a of arts) {
        if (prisBranche >= PAR_BRANCHE || tempsFini()) break;
        vus++;
        if (!pertinent(a.titre, a.contenu, mots)) { horsSujet++; continue; } // hors-sujet : on ne range pas
        try {
          const res = await base({ action: "ranger", branche: b.id, titre: a.titre, contenu: a.contenu, lien: a.lien });
          if (res?.range) { ranges++; prisBranche++; console.log("rangé | branche", b.id, "|", hote, "|", a.titre); }
        } catch (e) { pannes++; }
        await dort(400); // poli avec la source
      }
    } catch (e) { pannes++; console.log("panne |", b.id, "|", hote, "|", String(e.message).slice(0, 120)); }
    await dort(800);
  }
  if (prisBranche === 0) console.log("rien trouvé cette fois | branche", b.id, "|", q.slice(0, 60));
}
console.log("Bibliothèque :", ranges, "nouvelle(s) leçon(s) rangée(s),", vus, "article(s) vus,", horsSujet, "hors-sujet écarté(s),", pannes, "panne(s)");
