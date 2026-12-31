// Agent Diffuseur : publie sur la page Facebook et le compte Instagram du fondateur ce que l'Agent Publicitaire a écrit.
// GET  : retour de Facebook après « Relier ma page » (code + jeton d'état à usage unique, créé par la base pour le fondateur).
// POST : appelé par la base seulement (secret). Il ne lit aucun message, n'écrit à personne et ne dépense rien.
import { createClient } from "npm:@supabase/supabase-js@2";
// Garde : si la base refuse une demande, l'erreur est notée et l'Agent Surveillant prévient. Avant, elle pouvait rester cachée.
const garde = (agent: string) => async (u: RequestInfo | URL, o?: RequestInit): Promise<Response> => {
  const r = await fetch(u, o), B = Deno.env.get("SUPABASE_URL")!, K = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, a = u instanceof Request ? u.url : String(u);
  if (r.status >= 400 && ![406, 409].includes(r.status) && a.startsWith(B + "/rest/v1/")) {
    const m = await r.clone().json().then((x) => String(x?.message ?? "")).catch(() => "");
    await fetch(B + "/rest/v1/rpc/panne_noter", { method: "POST", headers: { "Content-Type": "application/json", apikey: K, Authorization: "Bearer " + K }, body: JSON.stringify({ p_agent: agent, p_quoi: new URL(a).pathname.replace(/^\/rest\/v1\/(rpc\/)?/, ""), p_message: r.status + " " + m }), signal: AbortSignal.timeout(5000) }).then((x) => x.body?.cancel()).catch(() => {});
  }
  return r;
};
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { fetch: garde("Agent Diffuseur") } });
const G = "https://graph.facebook.com/v25.0", RETOUR = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/diffuseur", APP = "https://makcisscapital.com/app.html";
type O = Record<string, any>;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const aller = (etat: string) => new Response(null, { status: 302, headers: { Location: APP + "?reseaux=" + etat + "#prive/reseaux", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
class Refus extends Error { sur: boolean; constructor(m: string, sur: boolean) { super(m); this.sur = sur; } } // sur : Facebook a répondu non, rien n'a été publié
class Attente extends Error {} // Instagram prépare encore la vidéo : on la reprend au passage suivant
async function graph(chemin: string, corps: O, methode = "GET"): Promise<O> {
  const p = new URLSearchParams(Object.entries(corps).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
  const r = await fetch(G + chemin + (methode === "GET" ? "?" + p : ""), { method: methode, ...(methode === "POST" ? { body: p } : {}), signal: AbortSignal.timeout(60000) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.error) throw new Refus(String(d?.error?.message ?? "Facebook ne répond pas (" + r.status + ")").slice(0, 200) + (d?.error?.code ? " [" + d.error.code + "]" : ""), !!d?.error && r.status < 500);
  return d;
}
async function secret(nom: string) { const { data } = await sb.rpc("diffuseur_secret", { p_nom: nom }); return data ? JSON.parse(data) : null; }
const enPage = (p: O) => ({ id: p.id, nom: p.name, jeton: p.access_token, ig: p.instagram_business_account?.id ?? null, ig_nom: p.instagram_business_account?.username ?? null });
// Une page rangée dans un portefeuille business manque souvent dans /me/accounts : on la demande alors une par une, seulement parmi celles que le fondateur a cochées.
async function trouverPages(a: O, jeton: string): Promise<{ pages: O[]; vu: string }> {
  const champs = "id,name,access_token,instagram_business_account{id,username}";
  const l = await graph("/me/accounts", { fields: champs + ",tasks", limit: 25, access_token: jeton });
  const liste: O[] = l.data ?? [], pages = liste.filter((p) => p.access_token && (p.tasks ?? ["CREATE_CONTENT"]).includes("CREATE_CONTENT")).map(enPage);
  let vu = "liste " + liste.length; if (pages.length) return { pages, vu };
  const t = (await graph("/debug_token", { input_token: jeton, access_token: a.id + "|" + a.secret })).data ?? {};
  const cochees: string[] = (t.granular_scopes ?? []).filter((g: O) => g.scope === "pages_manage_posts").flatMap((g: O) => g.target_ids ?? []);
  const connue = (await secret("meta_page"))?.id, ids = [...new Set(cochees.length ? cochees : (t.scopes ?? []).includes("pages_manage_posts") && connue ? [connue] : [])].slice(0, 10);
  vu += ", cochées " + cochees.length;
  for (const id of ids) {
    try { const p = await graph("/" + id, { fields: champs, access_token: jeton }); if (p.access_token) pages.push(enPage(p)); else vu += ", sans accès"; }
    catch (e) { vu += ", " + (e as Error).message.slice(0, 120); }
  }
  return { pages, vu };
}
async function relier(u: URL) {
  const code = u.searchParams.get("code") ?? "", etat = u.searchParams.get("state") ?? "";
  if (!/^[0-9a-f]{48}$/.test(etat)) return aller("refuse");
  const { data: bon } = await sb.rpc("diffuseur_etat_valide", { p_etat: etat }); if (bon !== true) return aller("expire");
  if (!code) return aller("annule");
  try {
    const a = await secret("meta_app"); if (!a) return aller("cle");
    const court = await graph("/oauth/access_token", { client_id: a.id, client_secret: a.secret, redirect_uri: RETOUR, code });
    const long = await graph("/oauth/access_token", { grant_type: "fb_exchange_token", client_id: a.id, client_secret: a.secret, fb_exchange_token: court.access_token });
    const { pages, vu } = await trouverPages(a, long.access_token);
    if (!pages.length) { await sb.rpc("diffuseur_note", { p_statut: "echec", p_texte: "Aucune page reçue de Facebook (" + vu + ")" }); return aller("sanspage"); }
    const { error } = await sb.rpc("diffuseur_relier", { p_pages: pages }); return aller(error ? "erreur" : "ok");
  } catch (e) { await sb.rpc("diffuseur_note", { p_statut: "echec", p_texte: "Liaison refusée : " + String((e as Error).message) }); return aller("erreur"); }
}
// La vidéo (usine à vidéos) : produit du fondateur via /p/uuid.html, ou produit partenaire LR via son id + prix (vidéo dans la langue du texte). Sinon la photo.
let videos: O[] | null = null;
async function videoDe(d: O): Promise<O | null> {
  if (d.video) { const url = "https://makcisscapital.com/" + d.video, t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null); return t?.ok ? { url, titre: String(d.texte).split("\n")[0].slice(0, 90) } : null; }
  if (d.ppid && d.prix != null) {
    try {
      if (!videos) videos = await (await fetch("https://makcisscapital.com/data/videos-ia.json", { signal: AbortSignal.timeout(12000) })).json();
      const cent = String(Math.round(Number(d.prix) * 100));
      const v = (videos ?? []).find((x) => x.type === "affilie" && x.langue === (d.langue ?? "es") && String(x.id) === "affilie-" + d.ppid + "-" + cent + "-" + (d.langue ?? "es")); if (!v) return null;
      const url = "https://makcisscapital.com/" + v.video, t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }); return t.ok ? { url, titre: v.titre } : null;
    } catch { return null; }
  }
  const m = String(d.lien ?? "").match(/\/p\/([0-9a-f-]{36})(-es)?\.html/); if (!m) return null;
  try {
    if (!videos) videos = await (await fetch("https://makcisscapital.com/data/videos-ia.json", { signal: AbortSignal.timeout(12000) })).json();
    const v = (videos ?? []).find((x) => x.type === "produit" && x.produit_id === m[1] && x.langue === (m[2] ? "es" : "fr") && /-v2-(es|fr)$/.test(x.id)); if (!v) return null;
    const c = String(v.id).slice(45).split("-")[0], prix = c.slice(0, -2) + "," + c.slice(-2); if (!String(d.texte).includes(prix) && !(c.endsWith("00") && String(d.texte).includes(c.slice(0, -2) + " €"))) return null;
    const url = "https://makcisscapital.com/" + v.video, t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }); return t.ok ? { url, titre: v.titre } : null;
  } catch { return null; }
}
// Un carrousel : toutes les images dans une seule publication, dans l'ordre. Si une image manque, rien n'est publié.
async function pret(id: string, page: O) { for (let i = 0; i < 12; i++) { const s = await graph("/" + id, { fields: "status_code", access_token: page.jeton }); if (s.status_code === "FINISHED") return; if (s.status_code === "ERROR") break; await pause(3000); } throw new Refus("Instagram n’a pas accepté une image", true); }
async function carrousel(d: O, page: O): Promise<string> {
  for (const u of d.images) { const t = await fetch(u, { method: "HEAD", signal: AbortSignal.timeout(12000) }); if (!t.ok) throw new Refus("image pas en ligne", true); }
  if (d.reseau === "facebook") {
    const ids: string[] = []; for (const u of d.images) { try { ids.push((await graph("/" + page.id + "/photos", { url: u, published: "false", access_token: page.jeton }, "POST")).id); } catch (e) { throw new Refus(String((e as Error).message), true); } }
    return (await graph("/" + page.id + "/feed", { message: d.texte, attached_media: JSON.stringify(ids.map((x) => ({ media_fbid: x }))), access_token: page.jeton }, "POST")).id;
  }
  if (!page.ig) throw new Refus("aucun compte Instagram professionnel relié à cette page", true);
  const enfants: string[] = []; let c: O;
  try {
    for (const u of d.images) enfants.push((await graph("/" + page.ig + "/media", { image_url: u, is_carousel_item: "true", access_token: page.jeton }, "POST")).id);
    for (const x of enfants) await pret(x, page);
    c = await graph("/" + page.ig + "/media", { media_type: "CAROUSEL", children: enfants.join(","), caption: d.texte, access_token: page.jeton }, "POST"); await pret(c.id, page);
  } catch (e) { throw new Refus(String((e as Error).message), true); } // rien n'est encore public : on pourra recommencer
  return (await graph("/" + page.ig + "/media_publish", { creation_id: c.id, access_token: page.jeton }, "POST")).id;
}
async function publier(d: O, page: O): Promise<string> {
  if (d.lien) { const r = await fetch(d.lien, { signal: AbortSignal.timeout(12000) }); await r.body?.cancel(); if (!r.ok) throw new Refus("page du produit pas encore en ligne", true); }
  if (Array.isArray(d.images) && d.images.length > 1) return await carrousel(d, page);
  if (d.video && !await videoDe(d)) throw new Refus("page du produit pas encore en ligne", true); // le site n'a pas encore reçu la vidéo : on réessaie plus tard
  if (d.reseau === "facebook") {
    const v = await videoDe(d);
    if (v) {
      try { return (await graph("/" + page.id + "/videos", { file_url: v.url, title: v.titre, description: d.texte, access_token: page.jeton }, "POST")).id; }
      catch (e) { if ((e as Refus).sur !== true || !d.image) throw e; } // refus certain : la photo prend le relais ; réponse perdue : on ne republie pas
    }
    if (d.image) { const r = await graph("/" + page.id + "/photos", { url: d.image, caption: d.texte, access_token: page.jeton }, "POST"); return r.post_id ?? r.id; }
    return (await graph("/" + page.id + "/feed", { message: d.texte, link: d.lien, access_token: page.jeton }, "POST")).id;
  }
  if (!page.ig) throw new Refus("aucun compte Instagram professionnel relié à cette page", true);
  const vi = await videoDe(d);
  const c = await graph("/" + page.ig + "/media", { ...(vi ? { media_type: "REELS", video_url: vi.url } : { image_url: d.image }), caption: d.texte, access_token: page.jeton }, "POST");
  const essais = vi ? 20 : 10; for (let i = 0; i < essais; i++) {
    const s = await graph("/" + c.id, { fields: "status_code,status", access_token: page.jeton }); if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR") throw new Refus("Instagram n’a pas accepté la publication : " + String(s.status ?? "").slice(0, 120), true);
    if (i === essais - 1) { if (!vi) throw new Refus("Instagram n’a pas accepté la publication", true); const { error } = await sb.from("diffusions").update({ conteneur: c.id }).eq("id", d.id); if (error) throw new Refus("Instagram prépare trop longtemps", true); throw new Attente(); }
    await pause(3000);
  }
  return (await graph("/" + page.ig + "/media_publish", { creation_id: c.id, access_token: page.jeton }, "POST")).id;
}
// Telegram : le même contenu part dans le canal du fondateur. Le robot n'écrit qu'à ce canal.
async function telegram(methode: string, corps: O): Promise<O> {
  const t = await secret("telegram"); if (!t) throw new Error("absent");
  const r = await fetch("https://api.telegram.org/bot" + t.jeton + "/" + methode, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: t.canal, ...corps }), signal: AbortSignal.timeout(40000) }).catch(() => null);
  const d = await r?.json().catch(() => null); if (!d?.ok) throw new Error(String(d?.description ?? "Telegram ne répond pas").slice(0, 150)); return d.result;
}
async function versTelegram(d: O) {
  if (!await secret("telegram")) return; const texte = String(d.texte).replaceAll("s=facebook", "s=telegram").slice(0, 1000), v = await videoDe(d); let maj: O;
  try { const m = Array.isArray(d.images) && d.images.length > 1 ? (await telegram("sendMediaGroup", { media: d.images.slice(0, 10).map((u: string, i: number) => ({ type: "photo", media: u, ...(i ? {} : { caption: texte }) })) }))[0] : v ? await telegram("sendVideo", { video: v.url, caption: texte, supports_streaming: true }) : d.image ? await telegram("sendPhoto", { photo: d.image, caption: texte }) : await telegram("sendMessage", { text: texte }); maj = { telegram_post: String(m.message_id) }; }
  catch (e) { maj = { telegram_erreur: (e as Error).message }; }
  await sb.from("diffusions").update(maj).eq("id", d.id);
}
// Une fois par heure : les vidéos du Studio déjà en ligne sur le site entrent dans la file
async function noterFilms() {
  try {
    const L: O[] = await (await fetch("https://makcisscapital.com/data/videos-ia.json", { signal: AbortSignal.timeout(12000) })).json();
    const F = L.filter((x) => String(x.id).startsWith("maison-studio-")).slice(0, 30).map((x) => ({ id: x.id, langue: x.langue, titre: x.titre, video: x.video, legende: String(x.legende).replace("dans les images", "dans la vidéo").replace("en las imágenes", "en el vídeo").replace("in the pictures", "in the video") + "\n\n" + x.hashtags, cree: x.cree }));
    if (F.length) await sb.rpc("studio_films_noter", { p: F });
  } catch { /* le prochain passage recommence */ }
}
// Les vidéos laissées en préparation : publiées dès qu'Instagram est prêt, abandonnées après trois heures
async function reprendre(page: O): Promise<O[]> {
  const out: O[] = []; const { data } = await sb.rpc("diffuseur_reprises");
  for (const d of data ?? []) {
    let r: O | null = null;
    try {
      const s = await graph("/" + d.conteneur, { fields: "status_code,status", access_token: page.jeton });
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") r = { statut: "refusee", erreur: "Instagram n’a pas accepté la vidéo : " + String(s.status ?? "").slice(0, 120) };
      else if (s.status_code === "PUBLISHED") r = { statut: "publiee" };
      else if (s.status_code !== "FINISHED") { if (d.vieux) r = { statut: "refusee", erreur: "Instagram n’a pas fini de préparer la vidéo en trois heures" }; }
      else try { r = { statut: "publiee", post: (await graph("/" + page.ig + "/media_publish", { creation_id: d.conteneur, access_token: page.jeton }, "POST")).id }; } catch (e) { const f = e as Refus; r = { statut: f.sur === true ? "refusee" : "incertaine", erreur: String(f.message).slice(0, 220) }; }
    } catch (e) { if (d.vieux) r = { statut: "refusee", erreur: String((e as Error).message).slice(0, 220) }; }
    if (r) { await sb.rpc("diffuseur_rendre", { p_id: d.id, p_resultat: r }); out.push({ reseau: "instagram", ...r }); }
  }
  return out;
}
Deno.serve(async (req) => {
  if (req.method === "GET") return relier(new URL(req.url));
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const demande = await req.json().catch(() => ({}));
  if (demande.verifier === "telegram") {
    try { await telegram("sendMessage", { text: "MAKCISS CAPITAL\n\nAquí llegan nuestros productos nuevos.\nVoici nos nouveaux produits.\n\nhttps://makcisscapital.com/catalogue.html?s=telegram" }); await sb.rpc("telegram_note", { p_etat: "ok" }); return Response.json({ ok: true }); }
    catch (e) { const m = (e as Error).message; await sb.rpc("telegram_note", { p_etat: "echec", p_erreur: m }); return Response.json({ erreur: m }); }
  }
  const page = await secret("meta_page"); if (!page?.jeton) return Response.json({ attente: "page non reliée" });
  if (new Date().getUTCMinutes() < 20) await noterFilms();
  const { data: file, error } = await sb.rpc("diffuseur_prendre"); if (error) return Response.json({ erreur: error.message }, { status: 500 });
  const out: O[] = page.ig ? await reprendre(page) : [];
  for (const d of file ?? []) {
    let r: O; try { r = { statut: "publiee", post: await publier(d, page) }; } catch (e) { if (e instanceof Attente) { out.push({ reseau: d.reseau, attente: true }); continue; } const f = e as Refus; r = { statut: f.sur === true ? "refusee" : "incertaine", erreur: String(f.message).slice(0, 220) }; }
    await sb.rpc("diffuseur_rendre", { p_id: d.id, p_resultat: r }); if (r.statut === "publiee" && d.reseau === "facebook") await versTelegram(d); out.push({ reseau: d.reseau, ...r });
  }
  return Response.json({ publies: out });
});
