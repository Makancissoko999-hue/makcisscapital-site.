// L'atelier clients, côté GitHub. « prendre » : reçoit une commande payée et ses photos. « livrer » : dépose le fichier fini ou dit ce qui n'a pas marché.
// Le journal GitHub est PUBLIC : ce programme n'écrit jamais un nom, un email, un lien ou un texte de client.
import fs from "node:fs"; import path from "node:path";
const PORTE = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/atelier-clients", DOS = path.join(process.env.RUNNER_TEMP, "commande"), S = path.join(DOS, "suivi.json");
async function porte(corps) {
  const i = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=makciss-atelier", { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } }); if (!i.ok) throw new Error("identité GitHub absente");
  const r = await fetch(PORTE, { method: "POST", headers: { "Content-Type": "application/json", "x-github-identite": (await i.json()).value }, body: JSON.stringify(corps), signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error("porte : " + r.status); return r.json();
}
const sortie = (x) => fs.appendFileSync(process.env.GITHUB_OUTPUT, x + "\n");
// Musiques libres (auteur cité dans la vidéo) : une différente selon la commande
const L = "https://incompetech.com/music/royalty-free/mp3-royaltyfree/", MUSIQUES = [["Funkorama", L + "Funkorama.mp3", "CC BY 4.0"], ["Chee Zee Jungle", "https://enwpmycfpbuavyvihiov.supabase.co/storage/v1/object/public/sons/biblio-chee-zee-jungle.mp3", "CC BY 3.0"], ["Life of Riley", L + "Life%20of%20Riley.mp3", "CC BY 4.0"], ["Carefree", L + "Carefree.mp3", "CC BY 4.0"]];
// Pour les idées de « Créations » : des beats actuels, tous libres pour un usage commercial, auteur cité dans le fichier
const BEATS = [["Dream Catcher, Kevin MacLeod, incompetech.com", L + "Dream%20Catcher.mp3", "CC BY 4.0"], ["Lewis and Dekalb, Kevin MacLeod, incompetech.com", L + "Lewis%20and%20Dekalb.mp3", "CC BY 4.0"], ["Griphop, Kevin MacLeod, incompetech.com", L + "Griphop.mp3", "CC BY 4.0"], ["MTA, Kevin MacLeod, incompetech.com", L + "MTA.mp3", "CC BY 4.0"], ["My Way, AudioWay, freesound.org", "https://cdn.freesound.org/previews/482/482327_9565159-hq.mp3", "CC BY 4.0"]];
const charger = async (u, f) => { const r = await fetch(u, { signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error("téléchargement : " + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); };

if (process.argv[2] === "prendre") {
  const { commande: c } = await porte({ action: "prendre", v: 2 }); if (!c) { console.log("Aucune commande payée à fabriquer."); process.exit(0); }
  fs.mkdirSync(DOS, { recursive: true }); fs.writeFileSync(S, JSON.stringify({ id: c.id, depot: c.depot, depots: c.depots, offre: c.offre, idee: !!c.mots?.idee })); sortie("travail=1"); sortie("offre=" + (c.offre === "affiche" ? "affiche" : "une")); const idee = /^[a-z]{3,20}-\d{2,6}$/.test(c.mots?.idee ?? ""); if (idee) sortie("idee=1");
  const photos = []; for (const [n, u] of c.photos.entries()) { photos.push(n + 1 + ".jpg"); await charger(u, path.join(DOS, n + 1 + ".jpg")); }
  fs.writeFileSync(path.join(DOS, "commande.json"), JSON.stringify({ ...c.mots, offre: c.offre, langue: c.langue, modele: c.modele, commerce: c.commerce, photos }));
  // Le client reçoit le dessin qu'il a vu : celui du jour de sa commande, même si les agents l'ont amélioré depuis
  if (idee && c.vu) try { const D = "Makancissoko999-hue/makcisscapital-site.", [q] = await (await fetch(`https://api.github.com/repos/${D}/commits?path=data/modeles.json&until=${encodeURIComponent(c.vu)}&per_page=1`, { headers: { Authorization: "Bearer " + process.env.GH_TOKEN }, signal: AbortSignal.timeout(30000) })).json(); if (q?.sha) await charger(`https://raw.githubusercontent.com/${D}/${q.sha}/data/modeles.json`, path.join(DOS, "modeles.json")); } catch { console.log("La version du jour de la commande ne répond pas : la version actuelle est prise."); }
  if (c.offre !== "affiche") for (let k = 0, LISTE = idee ? BEATS : MUSIQUES.map(([t, u, l]) => [t + ", Kevin MacLeod, incompetech.com", u, l]); k < LISTE.length; k++) { // une musique qui ne répond pas est remplacée par la suivante
    const [t, u, l] = LISTE[(c.id + k) % LISTE.length];
    try { await charger(u, path.join(DOS, "musique.mp3")); fs.appendFileSync(process.env.GITHUB_ENV, `MUSIQUE=${path.join(DOS, "musique.mp3")}\nCREDIT=${t} (${l})\n`); break; } catch { console.log("Une musique ne répond pas, la suivante est essayée."); }
  }
  console.log("Une commande payée est prête à fabriquer.");
} else {
  if (!fs.existsSync(S)) process.exit(0);
  const s = JSON.parse(fs.readFileSync(S)), f = path.join(DOS, s.offre === "affiche" ? "affiche.jpg" : "video.mp4"), code = process.env.CODE;
  if (code !== "0") { await porte({ action: "rate", id: s.id, faute: code === "2" ? "photos ou textes à revoir" : code === "3" ? "contrôle non réussi" : "fabrication interrompue", fin: code === "2" }); console.log("Pas livrée : à refaire."); process.exit(1); }
  // Une idée de « Créations » peut donner plusieurs fichiers (Pro, Pro Max) : tous sont déposés dans l'ordre
  const L = s.idee ? JSON.parse(fs.readFileSync(path.join(DOS, "livraison.json"))) : [{ fichier: path.basename(f) }], U = s.idee ? s.depots : [s.depot];
  const poser = async (u, corps, type) => { for (let k = 0; k < 3; k++) { const r = await fetch(u, { method: "PUT", headers: { "Content-Type": type, "x-upsert": "true" }, body: corps }).catch(() => ({ ok: false, status: 0 })); if (r.ok) return true; await new Promise((x) => setTimeout(x, 4000)); } return false; };
  let tout = L.length === U.length; for (const [n, x] of L.entries()) tout = tout && await poser(U[n], fs.readFileSync(path.join(DOS, x.fichier)), x.fichier.endsWith(".jpg") ? "image/jpeg" : "video/mp4");
  if (!tout) { await porte({ action: "rate", id: s.id, faute: "dépôt incomplet", fin: false }); process.exit(1); }
  const l = await porte({ action: "livrer", id: s.id }); console.log("Livrée. Email : " + l.email); fs.rmSync(DOS, { recursive: true, force: true });
}
