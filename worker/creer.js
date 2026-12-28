// « Créer une image » : une phrase devient une image, ou le membre change sa propre photo jusqu'à être satisfait.
// L'image part directement au membre : elle n'est rangée nulle part chez nous. La base compte les essais (ia_reserver).
import { octets } from "./octets.js";
export const MODELE_RETOUCHE = "@cf/black-forest-labs/flux-2-klein-4b";
const MODELE_SECOURS = "@cf/black-forest-labs/flux-1-schnell";
// Largeur, hauteur : toujours des multiples de 16
export const FORMATS = { carre: [1024, 1024], portrait: [768, 1024], paysage: [1024, 768], story: [576, 1024] };
const nu = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Ce que l'atelier ne fait jamais, dans les trois langues : nu, enfants en danger, fausses pièces, faux billets, violence montrée
const INTERDITS = [
  /\b((?<!pieds )nue?s?|nudite|nudes?|naked|desnud[oa]s?|topless|breasts?|porno?\w*|sexe|sexuel\w*|sexy|sexual|sexuales?|erotique|erotic\w*|lingerie|deshabill\w*|undress\w*|sans vetements?|without clothes|sin ropa)\b/,
  /\b(decapit\w*|egorg\w*|behead\w*|torture\w*|gore|cadavres?|corpses?|terroris\w*|nazi\w*)\b/,
  /\b(faux|fausses?|fake|falso|falsa)\s+(papiers?|passeports?|passports?|pasaportes?|billets?|cartes?|id|dni|permis|diplomes?|factures?|invoices?|documents?|documentos?)\b/,
];
export const interdit = (texte) => INTERDITS.some((r) => r.test(nu(texte)));
const REFUS = "L’atelier ne fait pas ce genre d’image. Essayez une autre idée.";
// Une petite image envoyée par l'application : JPEG, PNG ou WebP, 700 Ko au plus
export function lireImage(v) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(v || "")); if (!m || m[2].length > 950000) return null;
  const o = octets(m[2]), bon = m[1] === "jpeg" ? o[0] === 0xff && o[1] === 0xd8 : m[1] === "png" ? o[0] === 0x89 && o[1] === 0x50 : o[0] === 0x52 && o[1] === 0x49;
  return bon ? new Blob([o], { type: "image/" + m[1] }) : null;
}
async function dessiner(env, prompt, [l, h], image) {
  const f = new FormData(); f.append("prompt", prompt); f.append("width", String(l)); f.append("height", String(h)); if (image) f.append("input_image_0", image, "photo");
  const envoi = new Response(f), r = await env.AI.run(MODELE_RETOUCHE, { multipart: { body: envoi.body, contentType: envoi.headers.get("content-type") } });
  return String(r?.image || "");
}
// Rend { image } (base64) ou { refus }. Une panne lève une erreur : l'essai est alors rendu au membre.
export async function creerImage(env, ecrire, action, corps) {
  const demande = String(corps.texte || "").replace(/\s+/g, " ").trim().slice(0, 600);
  if (demande.length < 3) return { refus: "Dites en une phrase ce que vous voulez." };
  if (interdit(demande)) return { refus: REFUS };
  const retouche = action === "image_modifiee", source = retouche ? lireImage(corps.image) : null;
  if (retouche && !source) return { refus: "Cette photo ne se lit pas. Choisissez une image JPEG ou PNG." };
  // Le dessinateur comprend mieux l'anglais : on traduit la demande, sans rien y ajouter
  let anglais = demande;
  try {
    const t = await ecrire(env, "You translate image requests into one clear English instruction for an image model. Keep every detail, add no brand, no real person's name, no invented element. If the request is sexual, shows a child in danger, or makes a fake official document, reply only REFUSED. Text to write in the image stays in quotes, in its own language. Reply with the instruction only.", demande, 220);
    if (/^\W*REFUSED/i.test(t)) return { refus: REFUS };
    if (t && t.length < 1200) anglais = t.replace(/^["'\s]+|["'\s]+$/g, "");
  } catch { /* la phrase d'origine suffit */ }
  if (interdit(anglais)) return { refus: REFUS };
  if (retouche) {
    const f = [Number(corps.largeur), Number(corps.hauteur)].map((n) => Math.min(1024, Math.max(256, Math.round((n || 1024) / 16) * 16)));
    const image = await dessiner(env, anglais + " Keep everything else in the picture exactly the same: same subject, same face, same framing.", f, source);
    if (!image) throw new Error("L’image n’est pas revenue. Réessayez.");
    return { image };
  }
  const format = Object.hasOwn(FORMATS, corps.format) ? corps.format : "carre";
  let image = ""; try { image = await dessiner(env, anglais, FORMATS[format], null); } catch (e) { console.log("atelier image", String(e?.message || e).slice(0, 160)); }
  if (!image) image = String((await env.AI.run(MODELE_SECOURS, { prompt: anglais, steps: 6 }))?.image || "");
  if (!image) throw new Error("L’image n’est pas revenue. Réessayez.");
  return { image };
}
