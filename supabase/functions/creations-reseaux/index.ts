// Agent Créations sur les réseaux : il envoie les vidéos de nos créations sur les deux comptes TikTok et sur YouTube (par Buffer, outil approuvé), et toutes les créations sur Telegram. Une seule fois chacune, en français, espagnol et anglais à la suite.
// Sur le compte MG, il envoie aussi les vidéos professionnelles des partenaires.
// La base choisit la vidéo et surveille le rythme. L'Agent TikTok suit ensuite l'envoi. Appelé par la base seulement. Il n'écrit à personne et ne dépense rien.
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
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { fetch: garde("Agent Créations sur les réseaux") } });
type O = Record<string, any>;
async function secret(nom: string) { const { data } = await sb.rpc("diffuseur_secret", { p_nom: nom }); return data ? JSON.parse(data) : null; }
async function buffer(cle: string, query: string, variables: O = {}): Promise<O> {
  const r = await fetch("https://api.buffer.com", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + cle }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(45000) });
  const d = await r.json(); if (d.errors?.length) throw new Error(String(d.errors[0].message).slice(0, 200)); return d.data;
}
let canaux: O[] | null = null;
async function canal(cle: string, compte: string): Promise<O | null> {
  const { data: mg } = await sb.rpc("buffer_mg");
  if (!canaux) { canaux = []; const a = await buffer(cle, "query { account { organizations { id } } }"); for (const o of a.account?.organizations ?? []) canaux.push(...((await buffer(cle, "query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service isDisconnected isLocked } }", { o: o.id })).channels ?? [])); }
  const C = canaux.filter((x) => String(x.service).toLowerCase() === (compte === "youtube" ? "youtube" : "tiktok") && !x.isDisconnected && !x.isLocked);
  if (compte === "mg") return mg?.canal_id ? C.find((x) => x.id === mg.canal_id) ?? null : null;
  return C.find((x) => x.id !== mg?.canal_id && /makciss/i.test(String(x.name) + String(x.displayName))) ?? null;
}
async function versTelegram(): Promise<O | null> {
  const t = await secret("telegram"), { data: c } = await sb.rpc("creation_telegram_suivante"); if (!t || !c) return null;
  const film = c.genre === "video", r = await fetch("https://api.telegram.org/bot" + t.jeton + (film ? "/sendVideo" : "/sendPhoto"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: t.canal, [film ? "video" : "photo"]: c.url, caption: String(c.texte).slice(0, 1000), ...(film ? { supports_streaming: true } : {}) }), signal: AbortSignal.timeout(40000) }).catch(() => null);
  const d = await r?.json().catch(() => null), note = d?.ok ? String(d.result.message_id) : "refus : " + String(d?.description ?? "pas de réponse").slice(0, 150);
  await sb.from("creations_atelier").update({ telegram_post: note }).eq("id", c.id); return { telegram: note };
}
Deno.serve(async (req) => {
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (req.method !== "POST" || !s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  canaux = null; const out: O[] = [], tg = await versTelegram().catch((e) => ({ telegram: String((e as Error).message) })); if (tg) out.push(tg);
  const cle = (await secret("buffer"))?.cle; if (!cle) return Response.json({ envois: out, attente: "clé Buffer absente" });
  for (const compte of ["makcisscapital", "mg", "youtube"]) {
    let { data: x } = await sb.rpc("creation_video_suivante", { p_compte: compte }); if (!x && compte === "mg") x = (await sb.rpc("mg_partenaire_suivant")).data; if (!x) continue;
    try {
      const c = await canal(cle, compte); if (compte === "youtube") await sb.rpc("youtube_absent", { p_absent: !c }); if (!c) { out.push({ compte, attente: "aucun compte relié" }); continue; }
      const t = await fetch(x.video, { method: "HEAD", signal: AbortSignal.timeout(12000) }); if (!t.ok) { out.push({ compte, attente: "vidéo pas en ligne" }); continue; }
      const { data: l, error } = await sb.from("tiktok_envois").insert({ texte: x.texte, langue: x.langue, compte, creation_id: x.id ?? null, partenaire_produit_id: x.ppid ?? null }).select("id").single(); if (error) throw new Error(error.message);
      const m = compte === "youtube" ? { youtube: { title: x.titre, categoryId: "22", privacy: "public", madeForKids: false, isAiGenerated: true, notifySubscribers: true } } : { tiktok: { isAiGenerated: true, isBrandOrganic: true } };
      let r: O; try {
        const p = (await buffer(cle, "mutation($t: String!, $c: ChannelId!, $u: String!, $m: PostInputMetaData) { createPost(input: { text: $t, channelId: $c, schedulingType: automatic, mode: shareNow, needsApproval: false, metadata: $m, assets: [{ video: { url: $u } }] }) { __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", { t: x.texte, c: c.id, u: x.video, m })).createPost;
        r = p?.post?.id ? { buffer_id: p.post.id } : { statut: "refusee", erreur: String(p?.message ?? "refus de Buffer").slice(0, 200) };
      } catch (e) { r = { statut: "incertaine", erreur: String((e as Error).message).slice(0, 200) }; }
      await sb.rpc("tiktok_rendre", { p_id: l.id, p: r }); out.push({ compte, titre: x.titre, ...r });
    } catch (e) { out.push({ compte, erreur: String((e as Error).message).slice(0, 200) }); }
  }
  return Response.json({ envois: out });
});
