// Essai réel : ce programme commande comme un client (mêmes portes publiques, aucun droit spécial). Il s'arrête avant le paiement :
// seul le fondateur, ou Stripe, peut confirmer l'argent. Photos d'essai créées par IA.
import fs from "node:fs";
const B = "https://enwpmycfpbuavyvihiov.supabase.co", K = "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei", H = { apikey: K, "Content-Type": "application/json" };
const rpc = async (n, c) => { const r = await fetch(`${B}/rest/v1/rpc/${n}`, { method: "POST", headers: H, body: JSON.stringify(c) }), d = await r.json(); if (!r.ok) throw new Error(n + " : " + d.message); return d; };
const depot = (j, n, f) => fetch(`${B}/storage/v1/object/commandes-video/${j}/${n}`, { method: "POST", headers: { apikey: K, Authorization: "Bearer " + K, "Content-Type": "image/jpeg" }, body: fs.readFileSync(new URL(f, import.meta.url)) });
for (const offre of ["une", "affiche"]) {
  const { jeton } = await rpc("video_express", { p: { offre, langue: "fr", langue_video: "es", modele: "lieu", nom: "Essai MAKCISS", commerce: "Essai atelier", pays: "Espagne", email: "contact@makcisscapital.com", accord: true, site: "", mots: { nom: "Arroz de marisco", atout1: "Hecho al momento", atout2: "Para compartir", prix: "18,50 €", appel: "makcisscapital.com" } } });
  for (const n of offre === "une" ? [1, 2, 3] : [1]) { const r = await depot(jeton, n + ".jpg", `./video_pro/auto/essai/${n}.jpg`); if (!r.ok) throw new Error("photo refusée : " + r.status + " " + (await r.text()).slice(0, 120)); }
  if ((await depot(jeton, "livraison-0.mp4", "./video_pro/auto/essai/1.jpg")).ok) throw new Error("un client a pu déposer un faux fichier fini");
  if ((await fetch(`${B}/storage/v1/object/commandes-video/${jeton}/1.jpg`, { headers: { apikey: K, Authorization: "Bearer " + K } })).ok) throw new Error("une photo privée est lisible");
  const d = await rpc("video_repondre", { p_jeton: jeton, p_action: "accepter", p_texte: "Essai MAKCISS" });
  console.log(offre, ":", d.photos, "photo(s) · devis", d.prix, "€ ·", d.statut);
}
