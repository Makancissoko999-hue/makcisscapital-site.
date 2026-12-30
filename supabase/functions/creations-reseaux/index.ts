// Agent Créations sur les réseaux : il envoie les vidéos de nos créations sur TikTok et YouTube, par Buffer (outil approuvé), une seule fois chacune.
// La base choisit la vidéo et surveille le rythme. L'Agent TikTok suit ensuite l'envoi. Appelé par la base seulement. Il n'écrit à personne et ne dépense rien.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
type O = Record<string, any>;
async function buffer(cle: string, query: string, variables: O = {}): Promise<O> {
  const r = await fetch("https://api.buffer.com", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + cle }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(45000) });
  const d = await r.json(); if (d.errors?.length) throw new Error(String(d.errors[0].message).slice(0, 200)); return d.data;
}
async function canal(cle: string, service: string): Promise<O | null> {
  const { data: mg } = await sb.rpc("buffer_mg"), a = await buffer(cle, "query { account { organizations { id } } }"), L: O[] = [];
  for (const o of a.account?.organizations ?? []) L.push(...((await buffer(cle, "query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service isDisconnected isLocked } }", { o: o.id })).channels ?? []));
  const C = L.filter((x) => String(x.service).toLowerCase() === service && x.id !== mg?.canal_id && !x.isDisconnected && !x.isLocked);
  return C.find((x) => /makciss/i.test(String(x.name) + String(x.displayName))) ?? null;
}
Deno.serve(async (req) => {
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (req.method !== "POST" || !s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const { data: k } = await sb.rpc("diffuseur_secret", { p_nom: "buffer" }), cle = k ? JSON.parse(k).cle : null; if (!cle) return Response.json({ attente: "clé Buffer absente" });
  const out: O[] = [];
  for (const compte of ["makcisscapital", "youtube"]) {
    const { data: x } = await sb.rpc("creation_video_suivante", { p_compte: compte }); if (!x) continue;
    try {
      const c = await canal(cle, compte === "youtube" ? "youtube" : "tiktok"); if (compte === "youtube") await sb.rpc("youtube_absent", { p_absent: !c }); if (!c) { out.push({ compte, attente: "aucun compte relié" }); continue; }
      const t = await fetch(x.video, { method: "HEAD", signal: AbortSignal.timeout(12000) }); if (!t.ok) { out.push({ compte, attente: "vidéo pas en ligne" }); continue; }
      const { data: l, error } = await sb.from("tiktok_envois").insert({ texte: x.texte, langue: x.langue, compte, creation_id: x.id }).select("id").single(); if (error) throw new Error(error.message);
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
