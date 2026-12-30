// Agent Atelier : 1) ramasse les créations déposées par l'agent du cloud (branches claude/atelier-AAAA-MM-JJ du dépôt public),
// 2) publie sur Facebook et Instagram celles que le fondateur a approuvées dans son espace. Il n'approuve jamais lui-même.
// Appelé par la base seulement (secret).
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
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { fetch: garde("Agent Atelier") } });
const DEPOT = "Makancissoko999-hue/makcisscapital-site.", G = "https://graph.facebook.com/v25.0";
type O = Record<string, any>;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function lire(url: string, max: number): Promise<Uint8Array> {
  const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!r.ok) { await r.body?.cancel(); throw new Error("fichier absent (" + r.status + ")"); }
  if (Number(r.headers.get("content-length") ?? 0) > max) { await r.body?.cancel(); throw new Error("fichier trop lourd"); }
  const b = new Uint8Array(await r.arrayBuffer()); if (b.length > max) throw new Error("fichier trop lourd"); return b;
}
const estMp4 = (b: Uint8Array) => new TextDecoder().decode(b.slice(4, 8)) === "ftyp", estJpg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
async function ranger(seau: string, nom: string, b: Uint8Array, type: string) { const { error } = await sb.storage.from(seau).upload(nom, b, { contentType: type, upsert: true }); if (error) throw new Error("rangement : " + error.message); }
async function ramasser(): Promise<O[]> {
  const refs = await (await fetch("https://github.com/" + DEPOT + "/info/refs?service=git-upload-pack", { signal: AbortSignal.timeout(20000) })).text();
  const { data: connues, error } = await sb.rpc("atelier_connues"); if (error) throw new Error(error.message);
  const neuves = [...refs.matchAll(/([0-9a-f]{40}) refs\/heads\/claude\/atelier-(\d{4}-\d{2}-\d{2}(?:-\d{1,2})?)\n/g)].filter((m) => !(connues ?? []).includes(m[2])).sort((a, b) => b[2].localeCompare(a[2]));
  // La plus récente, puis une autre au hasard : une création refusée ne bloque jamais les suivantes
  if (neuves.length > 2) neuves.splice(1, neuves.length - 1, neuves[1 + Math.floor(Math.random() * (neuves.length - 1))]);
  const out: O[] = [];
  for (const [, sha, cle] of neuves) {
    try {
      const base = "https://raw.githubusercontent.com/" + DEPOT + "/" + sha + "/creations/" + cle + "/";
      const f: O = JSON.parse(new TextDecoder().decode(await lire(base + "fiche.json", 20000)));
      for (const k of ["titre", "genre", "legende", "fichier"]) if (typeof f[k] !== "string" || !f[k].trim()) throw new Error("fiche incomplète : " + k);
      if (!["video", "affiche", "site"].includes(f.genre)) throw new Error("genre inconnu");
      const film = f.genre === "video"; if (f.fichier !== (film ? "creation.mp4" : "creation.jpg")) throw new Error("nom de fichier inattendu");
      const [corps, vue] = await Promise.all([lire(base + f.fichier, film ? 50e6 : 8e6), lire(base + "apercu.jpg", 4e6)]);
      if (!(film ? estMp4 : estJpg)(corps) || !estJpg(vue)) throw new Error("format inattendu");
      const fichier = cle + "/" + f.fichier, apercu = cle + "/apercu.jpg";
      await Promise.all([ranger("atelier", fichier, corps, film ? "video/mp4" : "image/jpeg"), ranger("atelier", apercu, vue, "image/jpeg")]);
      const { error: e } = await sb.rpc("atelier_deposer", { p: { ...f, cle, fichier, apercu } }); if (e) throw new Error(e.message);
      out.push({ cle, etat: "à valider" });
    } catch (e) { out.push({ cle, erreur: String((e as Error).message).slice(0, 200) }); }
  }
  // Un refus se voit : l'Agent Surveillant le signale s'il dure
  const non = out.filter((x) => x.erreur), le = new Date().toISOString();
  await sb.from("prive_agents").upsert({ nom: "Agent Atelier", statut: non.length ? "echec" : "ok", resultat: (non.length ? non.map((x) => x.cle + " : " + x.erreur).join(" · ") : out.length ? out.length + " création(s) reçue(s)" : "Rien de nouveau à recevoir").slice(0, 300), dernier_passage: le, ...(non.length ? {} : { dernier_succes: le }) }, { onConflict: "nom" });
  return out;
}
async function graph(chemin: string, corps: O, methode = "GET"): Promise<O> {
  const p = new URLSearchParams(Object.entries(corps).map(([k, v]) => [k, String(v)]));
  const r = await fetch(G + chemin + (methode === "GET" ? "?" + p : ""), { method: methode, ...(methode === "POST" ? { body: p } : {}), signal: AbortSignal.timeout(60000) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.error) throw new Error(String(d?.error?.message ?? "pas de réponse claire (" + r.status + ") : vérifiez la page").slice(0, 200)); return d;
}
async function facebook(c: O, url: string, page: O) {
  return c.genre === "video" ? (await graph("/" + page.id + "/videos", { file_url: url, title: c.titre, description: c.legendes?.facebook ?? c.legende, access_token: page.jeton }, "POST")).id
    : await graph("/" + page.id + "/photos", { url, caption: c.legendes?.facebook ?? c.legende, access_token: page.jeton }, "POST").then((r) => r.post_id ?? r.id);
}
async function instagram(c: O, url: string, page: O) {
  if (!page.ig) throw new Error("aucun compte Instagram professionnel relié");
  const m = await graph("/" + page.ig + "/media", { ...(c.genre === "video" ? { media_type: "REELS", video_url: url } : { image_url: url }), caption: c.legendes?.instagram ?? c.legende, access_token: page.jeton }, "POST");
  for (let i = 0; ; i++) { const s = await graph("/" + m.id, { fields: "status_code", access_token: page.jeton }); if (s.status_code === "FINISHED") break; if (s.status_code === "ERROR" || i >= 32) throw new Error("Instagram n’a pas accepté le fichier"); await pause(3000); }
  return (await graph("/" + page.ig + "/media_publish", { creation_id: m.id, access_token: page.jeton }, "POST")).id;
}
async function publier(): Promise<O | null> {
  const { data: c, error } = await sb.rpc("atelier_prendre"); if (error) throw new Error(error.message); if (!c) return null;
  let url = "", vue = ""; const res: O = {};
  try {
    const { data: s } = await sb.rpc("diffuseur_secret", { p_nom: "meta_page" }), page = s ? JSON.parse(s) : null; if (!page?.jeton) throw new Error("page Facebook non reliée");
    const film = c.genre === "video", seau = film ? "videos" : "publicites", nom = "atelier/" + c.fichier, nomVue = "atelier/" + c.apercu;
    const [a, b] = await Promise.all([sb.storage.from("atelier").download(c.fichier), sb.storage.from("atelier").download(c.apercu)]); if (!a.data || !b.data) throw new Error("fichier introuvable");
    await Promise.all([ranger(seau, nom, new Uint8Array(await a.data.arrayBuffer()), film ? "video/mp4" : "image/jpeg"), ranger("publicites", nomVue, new Uint8Array(await b.data.arrayBuffer()), "image/jpeg")]);
    url = sb.storage.from(seau).getPublicUrl(nom).data.publicUrl; vue = sb.storage.from("publicites").getPublicUrl(nomVue).data.publicUrl;
    await Promise.all(c.reseaux.map(async (r: string) => { try { res[r] = { post: String(await (r === "facebook" ? facebook : instagram)(c, url, page)) }; } catch (e) { res[r] = { erreur: String((e as Error).message).slice(0, 220) }; } }));
  } catch (e) { res.general = { erreur: String((e as Error).message).slice(0, 220) }; }
  const { error: x } = await sb.rpc("atelier_rendre", { p_id: c.id, p_resultats: res, p_url: url || null, p_apercu: vue || null }); if (x) throw new Error(x.message);
  return { id: c.id, ...res };
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const dire = (e: unknown) => ({ erreur: String((e as Error).message).slice(0, 200) });
  const [publie, recus] = await Promise.all([publier().catch(dire), ramasser().catch(dire)]);
  return Response.json({ publie, recus });
});
