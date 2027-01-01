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
const FIN = /^(see also|further reading|next steps?|feedback|additional resources|resources|voir aussi|notes?\b.*|références?.*|bibliographie|liens? externes?|articles? connexes?|annexes?|sources?|galerie)$/i;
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
// Fiches officielles « Entreprendre » (Service-Public.gouv.fr / DILA, Licence Ouverte 2.0) : lues une fois par passage
let FICHES = null;
async function fiches() {
  if (FICHES) return FICHES; FICHES = [];
  try {
    const d = await (await fetch("https://www.data.gouv.fr/api/1/datasets/fiches-pratiques-et-ressources-entreprendre-service-public-gouv-fr/", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) })).json();
    const x = (d.resources || []).filter((r) => /xml|zip/i.test(r.format) && !/sch[ée]ma/i.test(r.title + r.url)).sort((a, b) => (b.filesize || 0) - (a.filesize || 0))[0]; if (!x) throw new Error("fichier introuvable");
    const r = await fetch(x.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error("fichier " + r.status);
    const o = Buffer.from(await r.arrayBuffer()); let xml = "";
    if (o[0] === 0x50 && o[1] === 0x4b) { const { writeFileSync } = await import("node:fs"), { execSync } = await import("node:child_process"); writeFileSync("/tmp/fiches.zip", o); xml = execSync("unzip -p /tmp/fiches.zip '*.xml'", { maxBuffer: 4e8 }).toString("utf8"); } else xml = o.toString("utf8");
    const net = (s) => s.replace(/<(Titre|Paragraphe|Item|Chapitre|SousChapitre|Cas|BlocCas)\b[^>]*>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#?\w+;/g, " ").replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
    for (const m of xml.matchAll(/<Publication\b[^>]*\bID="([A-Z]\d+)"[\s\S]*?<\/Publication>/g)) {
      const titre = net((m[0].match(/<dc:title>([\s\S]*?)<\/dc:title>/) || [])[1] || ""), corps = net((m[0].match(/<Introduction>[\s\S]*?<\/Introduction>/g) || []).join("\n") + "\n" + (m[0].match(/<(Texte|ListeSituations)\b[\s\S]*?<\/\1>/g) || []).join("\n"));
      if (titre && corps.length >= 900) FICHES.push({ titre, corps, cle: simple(titre), debut: simple(corps.slice(0, 900)), source: "https://entreprendre.service-public.gouv.fr/vosdroits/" + m[1] });
    }
    console.log("Fiches officielles lues :", FICHES.length);
  } catch (e) { console.log("Fiches officielles indisponibles :", String(e.message).slice(0, 160)); }
  return FICHES;
}
// Les manuels des métiers (Kdenlive, GIMP, Hugging Face, web.dev, OWASP, Commission européenne…) : un guide, lu page après page.
// « guide:ADRESSE » : le sommaire donne les pages ; seules les pages rangées sous la même adresse sont lues. La source reste toujours écrite.
const clair = (t) => t.replace(/&nbsp;|&#160;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x?(27|39);|&rsquo;/g, "’").replace(/&#x([0-9a-f]+);/gi, (x, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (x, n) => String.fromCodePoint(+n)).replace(/&amp;/g, "&").replace(/&\w+;/g, " ");
async function ouvrirPage(u) {
  const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "fr,en;q=0.7" }, signal: AbortSignal.timeout(25000) });
  if (!r.ok || !/html/.test(r.headers.get("content-type") || "")) throw new Error("page " + r.status); return { html: await r.text(), adresse: r.url };
}
function lirePage(html) {
  const sans = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|nav|footer|aside|form|svg|pre|noscript|button)\b[\s\S]*?<\/\1>/gi, " ");
  const coeur = (sans.match(/<div[^>]*class="[^"]*(?:prose-doc|devsite-article-body)[\s\S]*/i) || sans.match(/<main\b[\s\S]*<\/main>/i) || sans.match(/<article\b[\s\S]*<\/article>/i) || sans.match(/<div[^>]*role="main"[\s\S]*/i) || sans.match(/<body\b[\s\S]*/i) || [sans])[0];
  const net = (t) => clair(t.replace(/<[^>]+>/g, "")).replace(/[¶#]|\s+/g, " ").replace(/\s*(Restez organisé.*|[|] web[.]dev)$/, "").replace(/\s*[|] web[.]dev$/, "").trim();
  const titre = net((coeur.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const texte = clair(coeur.replace(/\s*\n\s*/g, " ").replace(/<h1\b[\s\S]*?<\/h1>/gi, "\n").replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, (x, t) => "\n== " + net(t) + " ==\n").replace(/<\/(p|li|h\d|dd|dt|tr|div|section)>/gi, "\n").replace(/<br[^>]*>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/[ \t\u00a0¶]+/g, " ").split("\n").map((l) => l.trim()).filter((l) => /^== /.test(l) || (l.length > 30 && !/Modern Web Guidance|Enregistrez et classez|Supported Versions|View all (docs|resources)|cookies? (pour|to)|^Copyright/i.test(l))).join("\n");
  return { titre, texte };
}
async function guide(s) {
  const T = [], seule = s.recherche.startsWith("page:"); let html, adresse;
  try { ({ html, adresse } = await ouvrirPage(s.recherche.replace(/^(guide|page):/, ""))); } catch (e) { if (/^page (40[034]|410|200)/.test(e.message)) return { lus: 0, T }; throw e; } // une page disparue ne bloque pas la file
  const depart = adresse.split(/[?#]/)[0], chapitre = depart.replace(/\.html?$/, "/"), suite = chapitre !== depart && html.includes("href=\"" + chapitre.split("/").slice(-2).join("/")), dossier = suite ? chapitre : /\.html?$/.test(depart) ? depart.replace(/[^/]*$/, "") : depart.replace(/\/?$/, "/"), pages = [depart], nu = (p) => p.replace(/\/$/, "");
  if (!seule) for (const m of html.matchAll(/<a\b[^>]*\bhref=["']?([^"'\s>]+)/gi)) {
    let u; try { u = new URL(clair(m[1]), adresse); } catch { continue; }
    const v = u.origin + u.pathname; if (/_fr\.html?$/.test(depart) && !/\/index_fr\.html?$/.test(v)) continue; // Europe : la page en français seulement
    if (v.startsWith(dossier) && !/\.(pdf|zip|png|jpe?g|svg|xml|json|epub)$|\/(search|genindex|edit|print|feed)\b/i.test(v) && !pages.some((p) => nu(p) === nu(v))) pages.push(v);
  }
  const L = pages.slice(s.rang || 0, (s.rang || 0) + 2); // le sommaire, puis les pages une par une
  for (const u of L) {
    try { const x = lirePage(u === depart ? html : (await ouvrirPage(u)).html); parties(x.texte).slice(0, 4).forEach((k, i) => T.push({ titre: (x.titre + (k.nom ? " : " + k.nom : "")).slice(0, 180), texte: k.texte, source: u + (i ? "#partie-" + (i + 1) : "") })); }
    catch (e) { console.log("   page passée |", u, String(e.message).slice(0, 60)); }
    await dort(900);
  }
  return { lus: L.length, T, pages: pages.length };
}
const donnees = new Set();
async function officielles(veut) {
  const L = (await fiches()).map((f) => ({ f, n: veut.reduce((s, m) => s + (f.cle.includes(m.slice(0, 7)) ? 3 : f.debut.includes(m.slice(0, 7)) ? 1 : 0), 0) })).filter((x) => x.n >= Math.min(3, veut.length * 2) && !donnees.has(x.f.source)).sort((a, b) => b.n - a.n).slice(0, 2), T = [];
  for (const { f } of L) { donnees.add(f.source); parties(f.corps).slice(0, 4).forEach((p, i) => T.push({ titre: f.titre, texte: p.texte, source: f.source + (i ? "#partie-" + (i + 1) : "") })); }
  return T;
}
// MDN, la documentation du web (CC BY-SA) : pour les classes d'informatique
const INFO = new Set([13, 18, 19, 20, 21, 23, 30, 31, 35, 40, 84, 85, 86, 102, 103]);
async function mdn(q) {
  const T = []; try {
    const d = await (await fetch("https://developer.mozilla.org/api/v1/search?" + new URLSearchParams({ q, locale: "fr", size: "4" }), { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) })).json();
    for (const x of (d.documents || []).slice(0, 3)) {
      if (!mots(q).some((m) => simple(x.title).includes(m.slice(0, 6)))) continue;   // un guide qui parle vraiment du sujet
      if (!/^\/fr\//.test(x.mdn_url)) continue; const j = await (await fetch("https://developer.mozilla.org" + x.mdn_url + "/index.json", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) })).json(); await dort(400);
      const t = (j.doc?.body || []).filter((b) => b.type === "prose").map((b) => (b.value.title ? "\n" + b.value.title + "\n" : "") + String(b.value.content || "").replace(/<pre[\s\S]*?<\/pre>/g, " ").replace(/<\/(p|li|h\d|dd|dt)>/g, "\n").replace(/<[^>]+>/g, "").replace(/&\w+;/g, " ")).join("\n").replace(/[ \t]+/g, " ");
      parties(t).slice(0, 3).forEach((p, i) => T.push({ titre: x.title, texte: p.texte, source: "https://developer.mozilla.org" + x.mdn_url + (i ? "#partie-" + (i + 1) : "") }));
    }
  } catch (e) { console.log("MDN indisponible :", String(e.message).slice(0, 100)); } return T;
}
async function chercher(s) {
  if (/^(guide|page):/.test(s.recherche)) return guide(s);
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
  if (!libre && !(s.rang > 0)) { T.unshift(...await officielles(veut)); if (INFO.has(s.branche)) T.unshift(...await mdn(s.recherche)); }
  return { lus: Math.max(lus, T.length ? 1 : 0), T };
}
if (ESSAI) { for (const r of process.argv.slice(3)) { const x = await chercher({ recherche: r, rang: 0, branche: 18 }); console.log(r, "|", x.lus, "article(s) |", x.T.length, "partie(s)"); x.T.slice(0, 3).forEach((t) => console.log("   ", t.titre, t.texte.length, t.source)); } process.exit(0); }
let recherches = 0, ranges = 0, pannes = 0, vides = 0;
while (Date.now() - debut < MINUTES * 60000 && pannes < 6) {
  const s = await base({ action: "a_lire" }); if (!s) { console.log("La bibliothèque a assez de réserve pour l'instant."); break; }
  recherches++;
  try { const x = await chercher(s), n = await base({ action: "ranger_lot", source: s.id, lus: x.lus, textes: x.T }); ranges += n || 0; if (!n) vides++; console.log("classe", s.branche ?? "", "|", s.recherche.slice(0, 60), "|", n, "leçon(s) à préparer"); }
  catch (e) { pannes++; console.log("panne |", String(e.message).slice(0, 160)); await dort(4000); }
}
console.log("Bibliothèque :", recherches, "recherche(s),", ranges, "texte(s) rangé(s),", vides, "sans résultat,", pannes, "panne(s)");
if (recherches >= 5 && !ranges) { console.log("::error::Le Bibliothécaire ne trouve plus rien : l'école va manquer de leçons."); process.exit(1); }
