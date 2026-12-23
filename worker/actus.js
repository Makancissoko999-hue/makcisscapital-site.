import { octets } from "./octets.js";
// Actualités MAKCISS TV : chaque information reçoit SA propre image, dessinée par l'IA d'après son sujet,
// et, si elle n'est pas en français, sa traduction. Tout est préparé à l'avance par le cron (jamais à la demande).
const PRE = "actu2:";
const MAX_IMAGES_JOUR = 24;
const STYLE = ", realistic editorial news photograph, natural light, sharp, no text, no letters, no logos, no flags with text, no watermark";

async function lireActus(sb, cle) {
  const r = await fetch(sb + "/rest/v1/tv_actus?select=id,type,titre,texte,photo,lien,source,cree_le&order=cree_le.desc&limit=40",
    {headers: {apikey: cle, Authorization: "Bearer " + cle}});
  return r.ok ? r.json() : [];
}
const francais = (t) => /[éèêàùçâîôû]|\b(le|la|les|des|du|achète|achats|pour|avec)\b/i.test(t);

export async function enrichirActus(env, ecrire, sb, cle) {
  const actus = (await lireActus(sb, cle)).filter((a) => a.type !== "produit");
  const jour = PRE + "jour:" + new Date().toISOString().slice(0, 10);
  let faits = parseInt((await env.EXEMPLES.get(jour)) || "0", 10), n = 0;
  for (const a of actus) {
    if (n >= 3 || faits >= MAX_IMAGES_JOUR) break;
    if (await env.EXEMPLES.get(PRE + "info:" + a.id)) continue;
    let titre = a.titre, prompt = "";
    try {
      const t = await ecrire(env, "Tu prépares des actualités pour une chaîne de télévision du commerce, lue par des commerçants francophones.",
        `Actualité : ${a.titre}\nDétail : ${a.texte || ""}\nRéponds en JSON : {"titre": "le titre en français simple, 90 caractères au plus, sans rien inventer", "prompt": "one English sentence describing a realistic photo that illustrates this exact subject (the goods or activity concerned), without any text"}`, 160);
      const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
      if (j.titre && !francais(a.titre)) titre = String(j.titre).slice(0, 110);
      prompt = String(j.prompt || "").slice(0, 400);
    } catch (e) { prompt = "goods and trade related to: " + a.titre.slice(0, 200); }
    const r = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {prompt: prompt + STYLE, steps: 6});
    const b64 = String(r?.image || "");
    if (b64) {
      await env.EXEMPLES.put(PRE + "img:" + a.id, octets(b64), {metadata: {type: "image/jpeg"}, expirationTtl: 40 * 86400});
      faits++;
    }
    await env.EXEMPLES.put(PRE + "info:" + a.id, JSON.stringify({titre, image: !!b64}), {expirationTtl: 40 * 86400});
    n++;
  }
  await env.EXEMPLES.put(jour, String(faits), {expirationTtl: 3 * 86400});
  return n + " actualité(s) illustrée(s), " + faits + " image(s) aujourd’hui";
}

export async function apiActus(req, env, sb, cle) {
  const actus = await lireActus(sb, cle);
  const out = await Promise.all(actus.map(async (a) => {
    const info = JSON.parse((await env.EXEMPLES.get(PRE + "info:" + a.id)) || "null");
    return {...a, titre: info?.titre || a.titre, image: info?.image ? "/img/actu/" + a.id + ".jpg" : null};
  }));
  return new Response(JSON.stringify({actus: out}), {headers: {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=120", "Access-Control-Allow-Origin": "*"}});
}

export async function imageActu(env, id) {
  const {value, metadata} = await env.EXEMPLES.getWithMetadata(PRE + "img:" + id, {type: "arrayBuffer"});
  if (!value) return new Response("Introuvable", {status: 404});
  return new Response(value, {headers: {"Content-Type": metadata?.type || "image/jpeg", "Cache-Control": "public, max-age=2592000, immutable", "Access-Control-Allow-Origin": "*"}});
}
