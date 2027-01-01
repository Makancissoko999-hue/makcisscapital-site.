// De vraies pages en espagnol et en anglais pour les pages de vente : Google et les autres moteurs les lisent sans deviner la langue.
// Les mots viennent de assets/langues.js (une seule source). Une page qui a encore une phrase française n'est pas écrite : mieux vaut aucune page qu'une page mélangée.
// Lancé par scripts/construire.py, après build_site.py, sans réseau.   node scripts/pages_langues.mjs [verifier]
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import vm from "node:vm";
const SITE = "https://makcisscapital.com/", VOIR = process.argv[2] === "verifier";
const PAGES = ["index.html", "services.html", "cuisine-rentable.html", "stock-clair.html", "vendre.html", "petit-commerce.html", "rendez-vous.html", "radar-vip.html", "materiel.html", "livrer.html", "comment-faire.html", "catalogue.html", "acheter.html", "je-cherche.html", "partenaires.html", "outils.html", "contact.html", "a-propos.html"];
const LANGUES = ["es", "en"], adresse = (f, l) => l === "fr" ? f : f === "index.html" ? l + ".html" : f.replace(".html", "-" + l + ".html"), lien = (f) => SITE + (f === "index.html" ? "" : f);
const SOURCES = ["rayons.js", "langues.js"].map((f) => readFileSync("assets/" + f, "utf8"));
function dictionnaire(l) {
  const rien = () => {}, w = { localStorage: { getItem: () => null, setItem: rien }, navigator: { language: l, userAgent: "" }, location: { search: "", pathname: "/", href: SITE }, setTimeout: rien, URL, URLSearchParams, Intl, console, alert: rien, confirm: rien, prompt: rien,
    document: { readyState: "loading", addEventListener: rien, documentElement: { getAttribute: (a) => a === "data-langue" ? l : null, lang: l } } };
  w.window = w; vm.createContext(w); for (const s of SOURCES) { try { vm.runInContext(s, w); } catch (e) { if (s === SOURCES[1]) throw e; } } return w.MakLangue.t;
}
const ENT = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": "\u00a0", "&#x27;": "'" };
const lire = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp|#x27);/g, (x) => ENT[x]), ecrire = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FRANCAIS = /[èêàùçœâîôûë’]|é[a-z]|\b(le|les|des|du|vous|votre|vos|et|une|pour|sur|dans|avec|pas|ce|cette|qui|est|au|aux|mes|mon|ma)\b/i;
function traduire(html, l) {
  const t = dictionnaire(l), manque = new Set(), memes = new Set(); let muet = 0, pile = [];
  const mot = (brut) => { const s = lire(brut), n = s.trim(); if (!n) return brut; const r = t(n); if (r) return ecrire(s.replace(n, () => r)); if (FRANCAIS.test(n) && !/^MAKCISS/.test(n)) manque.add(n); else if (/[a-zà-ÿ]{3}/i.test(n)) memes.add(n); return brut; };
  const VIDE = /^(meta|link|img|br|hr|input|source|path|circle|rect|line|base|use|polyline|ellipse|polygon|stop)$/;
  const out = html.replace(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->|<!doctype[^>]*>)|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g, (tout, bloc, fin, nom, attrs, texte) => {
    if (bloc) return bloc;
    if (texte !== undefined) return muet ? texte : mot(texte);
    nom = nom.toLowerCase();
    if (fin) { while (pile.length) { const p = pile.pop(); if (p.muet) muet--; if (p.nom === nom) break; } return tout; }
    const fixe = /translate="no"|data-langue-fixe|data-pas-traduire/.test(attrs);
    if (!VIDE.test(nom) && !/\/\s*$/.test(attrs)) { pile.push({ nom, muet: fixe }); if (fixe) muet++; }
    if (fixe || muet) return tout;
    if (nom === "meta" && !/(name|property)="(description|og:title|og:description)"/.test(attrs)) return tout;
    return "<" + nom + attrs.replace(nom === "meta" ? /\b(content)="([^"]*)"/g : /(?<![\w-])(placeholder|aria-label|title|alt)="([^"]*)"/g, (x, a, v) => v ? a + '="' + mot(v).replace(/"/g, "&quot;") + '"' : x) + ">";
  });
  return { out, manque: [...manque], memes: [...memes] };
}
const jumelles = (f) => ["fr", ...LANGUES].map((l) => `<link rel="alternate" hreflang="${l}" href="${lien(adresse(f, l))}">\n`).join("") + `<link rel="alternate" hreflang="x-default" href="${lien(f)}">\n`;
const faites = new Map();
for (const f of PAGES) {
  const pages = LANGUES.map((l) => [l, traduire(readFileSync(f, "utf8"), l)]), manque = [...new Set(pages.flatMap(([, p]) => p.manque))];
  if (manque.length) console.log(f, ":", manque.length, "phrase(s) sans traduction\n  " + manque.slice(0, VOIR ? 200 : 5).join("\n  ")); else faites.set(f, pages);
}
if (VOIR) { console.log("Pareil dans les trois langues, à relire :\n  " + [...new Set([...faites.values()].flatMap((p) => p.flatMap(([, x]) => x.memes)))].join("\n  ")); process.exit(0); }
for (const f of PAGES) {
  const pages = faites.get(f); if (!pages) { for (const l of LANGUES) if (existsSync(adresse(f, l))) rmSync(adresse(f, l)); continue; }
  for (const [l, { out }] of pages) {
    let h = out.replace('<html lang="fr">', `<html lang="${l}" data-langue="${l}">`).replaceAll(`content="${lien(f)}"`, `content="${lien(adresse(f, l))}"`).replace(`rel="canonical" href="${lien(f)}"`, `rel="canonical" href="${lien(adresse(f, l))}"`);
    // Un lien vers une page traduite reste dans la langue du visiteur
    h = h.replace(/href="([a-z-]+\.html)([#?][^"]*)?"/g, (x, p, reste) => faites.has(p) ? `href="${adresse(p, l)}${reste || ""}"` : x);
    writeFileSync(adresse(f, l), h.replace("</head>", jumelles(f) + "</head>"));
  }
  const fr = readFileSync(f, "utf8"); if (!fr.includes('hreflang="x-default"')) writeFileSync(f, fr.replace("</head>", jumelles(f) + "</head>"));
}
// Les pages des métiers et des marchés sont déjà écrites par langue : leurs liens restent aussi dans la langue du visiteur
let suivies = 0;
for (const d of ["metiers", "marches"]) for (const n of existsSync(d) ? readdirSync(d) : []) {
  if (!n.endsWith(".html")) continue;
  const p = d + "/" + n, avant = readFileSync(p, "utf8"), l = (avant.match(/<html[^>]*data-langue="(es|en)"/) || [])[1]; if (!l) continue;
  const apres = avant.replace(/href="(\/|[a-z-]+\.html)([#?][^"]*)?"/g, (x, q, reste) => { const c = q === "/" ? "index.html" : q; return faites.has(c) ? `href="${adresse(c, l)}${reste || ""}"` : x; });
  if (apres !== avant) { writeFileSync(p, apres); suivies++; }
}
console.log(suivies, "page(s) de métiers et de marchés reliées dans leur langue");
const plan = readFileSync("sitemap.xml", "utf8"), lignes = [...faites.keys()].flatMap((f) => LANGUES.map((l) => `  <url><loc>${lien(adresse(f, l))}</loc></url>\n`)).filter((x) => !plan.includes(x.match(/<loc>.*<\/loc>/)[0]));
writeFileSync("sitemap.xml", plan.replace("</urlset>", lignes.join("") + "</urlset>"));
console.log(faites.size * LANGUES.length, "page(s) en espagnol et en anglais");
