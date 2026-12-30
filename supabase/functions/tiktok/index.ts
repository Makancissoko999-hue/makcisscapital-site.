// Agent TikTok et YouTube : trois vidéos de produit par jour (français, espagnol, anglais), publiées par Buffer (outil approuvé). Appelé par la base seulement.
// Il ne lit aucun message, n'écrit à personne et ne dépense rien.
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
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { fetch: garde("Agent TikTok") } });
type O = Record<string, any>;
class Refus extends Error { sur: boolean; constructor(m: string, sur: boolean) { super(m); this.sur = sur; } } // sur : réponse claire, rien n'est parti
async function secret(): Promise<string | null> { const { data } = await sb.rpc("diffuseur_secret", { p_nom: "buffer" }); return data ? JSON.parse(data).cle : null; }
async function buffer(cle: string, query: string, variables: O = {}): Promise<O> {
  const r = await fetch("https://api.buffer.com", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + cle }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(45000) }).catch(() => null);
  const d = await r?.json().catch(() => null);
  if (!r || !d || r.status >= 500) throw new Refus("Buffer ne répond pas", false);
  if (d.errors?.length) throw new Refus(r.status === 401 ? "la clé Buffer n’est pas acceptée" : String(d.errors[0].message).slice(0, 200), !d.data);
  return d.data;
}
async function canalTikTok(cle: string): Promise<O> {
  const { data: mg } = await sb.rpc("buffer_mg"), a = await buffer(cle, "query { account { organizations { id } } }");
  for (const o of a.account?.organizations ?? []) {
    const c = await buffer(cle, "query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service isDisconnected isLocked } }", { o: o.id });
    const t = (c.channels ?? []).find((x: O) => String(x.service).toLowerCase() === "tiktok" && x.id !== mg?.canal_id && [x.name, x.displayName].some((n) => String(n ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "makcisscapital")); // l'autre compte porte le même nom : on l'écarte par son numéro
    if (t) { if (t.isDisconnected || t.isLocked) throw new Refus("TikTok est déconnecté dans Buffer : reconnectez-le", true); return t; }
  }
  throw new Refus("le compte TikTok makcisscapital n’est pas relié dans Buffer", true);
}
// Le deuxième compte (MG) : reconnu par son numéro Buffer, donc son nom peut changer sans rien casser
async function canalMG(cle: string): Promise<O> {
  const { data: m } = await sb.rpc("buffer_mg"), a = await buffer(cle, "query { account { organizations { id } } }");
  for (const o of a.account?.organizations ?? []) {
    const c = await buffer(cle, "query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service isDisconnected isLocked } }", { o: o.id });
    const t = (c.channels ?? []).find((x: O) => String(x.service).toLowerCase() === "tiktok" && (m?.canal_id ? x.id === m.canal_id : x.name === m?.nom));
    if (t) { if (t.isDisconnected || t.isLocked) throw new Refus("le compte TikTok MG est déconnecté dans Buffer : reconnectez-le", true); await sb.rpc("buffer_mg_note", { p: { canal_id: t.id, nom: t.name } }); return t; }
  }
  throw new Refus("le compte TikTok MG n’est pas relié dans Buffer", true);
}
async function publierMG(cle: string): Promise<O> {
  const { data: x } = await sb.rpc("tiktok_mg_suivant"); if (!x) return { attente: true };
  let canal: O; try { canal = await canalMG(cle); } catch (e) { const f = e as Refus; if (f.sur) await sb.rpc("buffer_mg_note", { p: { etat: "echec", erreur: f.message } }); return { erreur: f.message }; }
  const films: O[] = await fetch("https://makcisscapital.com/data/videos-ia.json", { signal: AbortSignal.timeout(12000) }).then((r) => r.json()).catch(() => []);
  const v = films.find((f) => f.type === "produit" && f.langue === x.langue && f.produit_id === x.produit && String(f.id).endsWith("-" + centimes(x.prix) + "-v2-" + x.langue)); if (!v) return { attente: "vidéo pas prête" };
  const url = "https://makcisscapital.com/" + v.video, t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null); if (!t?.ok) return { attente: "vidéo pas en ligne" };
  const { data: res } = await sb.rpc("tiktok_mg_reserver", { p_produit: x.produit, p_langue: x.langue }); if (!res?.id) return { attente: "déjà pris" };
  const r = await envoyer(cle, canal.id, res.texte, url); await sb.rpc("tiktok_rendre", { p_id: res.id, p: r });
  if (r.buffer_id) { await new Promise((k) => setTimeout(k, 20000)); return { envoi: r, suivi: await suivre(cle, { id: res.id, buffer_id: r.buffer_id }) }; }
  return { envoi: r };
}
// Notre propre publicité (vidéo validée par le fondateur) : jamais deux fois le même texte
async function publierMarque(cle: string, m: O): Promise<O> {
  const url = "https://makcisscapital.com/" + String(m.video ?? ""), texte = String(m.texte ?? "");
  if (!/^tv\/marque\/[a-z0-9-]+\.mp4$/.test(String(m.video)) || !texte.includes("makcisscapital.com")) return { erreur: "demande refusée" };
  const t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null); if (!t?.ok) return { attente: "vidéo pas en ligne" };
  const { data: deja } = await sb.from("tiktok_envois").select("id").eq("texte", texte).neq("statut", "refusee").limit(1); if (deja?.length) return { attente: "déjà publiée" };
  let canal: O; try { canal = await canalTikTok(cle); } catch (e) { return { erreur: (e as Error).message }; }
  const { data: ligne, error } = await sb.from("tiktok_envois").insert({ texte }).select("id").single(); if (error) return { erreur: "registre : " + error.message };
  const r = await envoyer(cle, canal.id, texte, url); await sb.rpc("tiktok_rendre", { p_id: ligne.id, p: r });
  if (r.buffer_id) { await new Promise((k) => setTimeout(k, 20000)); return { envoi: r, suivi: await suivre(cle, { id: ligne.id, buffer_id: r.buffer_id }) }; }
  return { envoi: r };
}
// Une vidéo LR (partenaire affilié) par jour : même créneau que les produits du fondateur, en repli.
// On parcourt la liste et on prend le PREMIER produit dont la vidéo est déjà prête : la base range les langues à tour de rôle (fr, en, es).
// produit_id reste vide (clé étrangère vers produits) ; anti-doublon par le texte.
async function publierPartenaire(cle: string, films: O[]): Promise<O | null> {
  const { data: liste } = await sb.rpc("tiktok_partenaire_suivant"); if (!liste?.length) return null;
  for (const x of liste) {
    const v = (films ?? []).find((f) => f.type === "affilie" && f.langue === x.langue && String(f.id) === "affilie-" + x.produit + "-" + centimes(x.prix) + "-" + x.langue);
    if (!v) continue;
    const url = "https://makcisscapital.com/" + v.video, t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null); if (!t?.ok) continue;
    const { data: deja } = await sb.from("tiktok_envois").select("id").eq("texte", x.texte).neq("statut", "refusee").limit(1); if (deja?.length) continue;
    let canal: O; try { canal = await canalTikTok(cle); } catch (e) { return { erreur: (e as Error).message }; }
    const { data: ligne, error } = await sb.from("tiktok_envois").insert({ texte: x.texte, langue: x.langue, partenaire_produit_id: x.produit }).select("id").single(); if (error) return { erreur: "registre : " + error.message };
    const r = await envoyer(cle, canal.id, x.texte, url); await sb.rpc("tiktok_rendre", { p_id: ligne.id, p: r });
    if (r.buffer_id) { await new Promise((k) => setTimeout(k, 20000)); return { envoiLR: r, suivi: await suivre(cle, { id: ligne.id, buffer_id: r.buffer_id }) }; }
    return { envoiLR: r };
  }
  return { attente: "aucune vidéo LR prête" };
}
// YouTube Shorts : la chaîne reliée dans Buffer. S'il n'y en a pas, on le note et on n'insiste pas.
async function canalYouTube(cle: string): Promise<O | null> {
  const a = await buffer(cle, "query { account { organizations { id } } }"), trouves: O[] = [];
  for (const o of a.account?.organizations ?? []) {
    const c = await buffer(cle, "query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service isDisconnected isLocked } }", { o: o.id });
    trouves.push(...(c.channels ?? []).filter((x: O) => String(x.service).toLowerCase() === "youtube" && !x.isDisconnected && !x.isLocked));
  }
  return trouves.find((x) => /makciss/i.test(String(x.name) + String(x.displayName))) ?? (trouves.length === 1 ? trouves[0] : null);
}
async function publierYouTube(cle: string, films: O[]): Promise<O | null> {
  const { data: liste } = await sb.rpc("youtube_suivant"); if (!liste?.length) return null;
  let canal: O | null; try { canal = await canalYouTube(cle); } catch (e) { return { youtube: (e as Error).message }; }
  await sb.rpc("youtube_absent", { p_absent: !canal }); if (!canal) return { youtube: "aucune chaîne reliée dans Buffer" };
  for (const x of liste) {
    const v = films.find((f) => f.type === "affilie" && String(f.id) === "affilie-" + x.produit + "-" + centimes(x.prix) + "-" + x.langue); if (!v) continue;
    const url = "https://makcisscapital.com/" + v.video, t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null); if (!t?.ok) continue;
    const { data: ligne, error } = await sb.from("tiktok_envois").insert({ texte: x.texte, langue: x.langue, partenaire_produit_id: x.produit, compte: "youtube" }).select("id").single(); if (error) return { erreur: "registre : " + error.message };
    const r = await envoyer(cle, canal.id, x.texte, url, { youtube: { title: x.titre, categoryId: "22", privacy: "public", madeForKids: false, isAiGenerated: true, notifySubscribers: true } }); await sb.rpc("tiktok_rendre", { p_id: ligne.id, p: r });
    return { youtube: r };
  }
  return { youtube: "aucune vidéo prête" };
}
const centimes = (p: unknown) => String(Math.round(Number(p) * 100));
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const demande = await req.json().catch(() => ({})), cle = await secret(); if (!cle) return Response.json({ attente: "clé Buffer absente" });
  if (demande.verifier) {
    try { const c = await canalTikTok(cle); await sb.rpc("buffer_note", { p: { etat: "ok", canal: c.displayName || c.name, erreur: null } }); await sb.rpc("tiktok_agent_note", { p_statut: "ok", p_texte: "TikTok relié. Une vidéo par jour, vers 18 h 41." }); return Response.json({ ok: true }); }
    catch (e) { const m = (e as Error).message; await sb.rpc("buffer_note", { p: { etat: "echec", erreur: m } }); return Response.json({ erreur: m }); }
  }
  if (demande.compte === "mg") return Response.json(await publierMG(cle));
  if (demande.marque) return Response.json(await publierMarque(cle, demande.marque));
  // 1. Les vidéos déjà confiées à Buffer : TikTok les a-t-il vraiment publiées ?
  const out: O[] = [], { data: suivis } = await sb.from("tiktok_envois").select("id,buffer_id").eq("statut", "en_envoi").not("buffer_id", "is", null);
  for (const e of suivis ?? []) out.push(await suivre(cle, e));
  const films: O[] = await fetch("https://makcisscapital.com/data/videos-ia.json", { signal: AbortSignal.timeout(12000) }).then((r) => r.json()).catch(() => []);
  // 2. La vidéo du jour : produit du fondateur en priorité (même produit, même langue, même prix que l'annonce)
  let poste = false;
  const { data: liste } = await sb.rpc("tiktok_candidats");
  for (const x of liste ?? []) {
    const v = films.find((f) => f.type === "produit" && f.langue === "es" && f.produit_id === x.produit && String(f.id).endsWith("-" + centimes(x.prix) + "-v2-es")); if (!v) continue;
    const url = "https://makcisscapital.com/" + v.video, t = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null); if (!t?.ok) continue;
    let canal: O; try { canal = await canalTikTok(cle); } catch (e) { const f = e as Refus; if (f.sur) await sb.rpc("buffer_note", { p: { etat: "echec", erreur: f.message } }); return Response.json({ erreur: f.message }); }
    const { data: id } = await sb.rpc("tiktok_reserver", { p_produit: x.produit, p_texte: x.texte }); if (!id) break;
    const r = await envoyer(cle, canal.id, x.texte, url);
    await sb.rpc("tiktok_rendre", { p_id: id, p: r }); out.push({ envoi: r }); poste = true;
    if (r.buffer_id) { await new Promise((k) => setTimeout(k, 20000)); out.push(await suivre(cle, { id, buffer_id: r.buffer_id })); }
    break;
  }
  // 3. Sinon, une vidéo LR (partenaire) sur le même créneau du jour
  if (!poste) { const p = await publierPartenaire(cle, films); if (p) out.push(p); }
  // 4. YouTube, si une chaîne est reliée
  const y = await publierYouTube(cle, films); if (y) out.push(y);
  return Response.json({ suivis: out });
});
async function envoyer(cle: string, canal: string, texte: string, url: string, meta: O = { tiktok: { isAiGenerated: true, isBrandOrganic: true } }): Promise<O> {
  try {
    const d = await buffer(cle, "mutation($t: String!, $c: ChannelId!, $u: String!, $m: PostInputMetaData) { createPost(input: { text: $t, channelId: $c, schedulingType: automatic, mode: shareNow, needsApproval: false, metadata: $m, assets: [{ video: { url: $u } }] }) { __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", { t: texte, c: canal, u: url, m: meta });
    const p = d.createPost?.post; return p?.id ? { buffer_id: p.id } : { statut: "refusee", erreur: String(d.createPost?.message ?? "refus de Buffer").slice(0, 200) };
  } catch (e) { const f = e as Refus; return { statut: f.sur ? "refusee" : "incertaine", erreur: f.message }; }
}
async function suivre(cle: string, e: O): Promise<O> {
  try {
    const p = (await buffer(cle, "query($i: PostId!) { post(input: { id: $i }) { id status externalLink error { message } } }", { i: e.buffer_id })).post;
    if (p?.status === "sent") await sb.rpc("tiktok_rendre", { p_id: e.id, p: { statut: "publiee", lien: /^https:\/\/([a-z]+\.)?(tiktok\.com|youtube\.com|youtu\.be)\//.test(p.externalLink ?? "") ? p.externalLink : null } });
    else if (p?.status === "error") await sb.rpc("tiktok_rendre", { p_id: e.id, p: { statut: "refusee", erreur: String(p.error?.message ?? "refus de TikTok") } });
    return { etat: p?.status };
  } catch (x) { return { etat: (x as Error).message }; }
}
