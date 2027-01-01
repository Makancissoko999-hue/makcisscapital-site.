// Agent Affiches : une affiche par jour au plus pour le compte TikTok 6makciss9. Il ne publie rien : Buffer envoie un rappel sur le téléphone du fondateur, qui ajoute la musique et publie lui-même (photo ou story).
// La base choisit l'affiche, et seulement parmi celles que le fondateur a acceptées. Appelé par la base seulement.
import { createClient } from "npm:@supabase/supabase-js@2";
type O = Record<string, any>;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
async function buffer(cle: string, query: string, variables: O = {}): Promise<O> {
  const r = await fetch("https://api.buffer.com", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + cle }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(30000) });
  const d = await r.json(); if (d.errors?.length) throw new Error(String(d.errors[0].message).slice(0, 200)); return d.data;
}
async function canal(cle: string): Promise<O | null> {
  const { data: m } = await sb.rpc("buffer_mg"); if (!m?.canal_id) return null;
  const a = await buffer(cle, "query { account { organizations { id } } }");
  for (const o of a.account?.organizations ?? []) {
    const c = await buffer(cle, "query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service isDisconnected isLocked hasActiveMemberDevice } }", { o: o.id });
    const t = (c.channels ?? []).find((x: O) => x.id === m.canal_id && String(x.service).toLowerCase() === "tiktok"); if (t) return t;
  }
  return null;
}
const CREER = `mutation($t: String!, $c: ChannelId!, $u: String!, $q: DateTime!, $titre: String!) {
  createPost(input: { text: $t, channelId: $c, schedulingType: notification, mode: customScheduled, dueAt: $q, needsApproval: false, metadata: { tiktok: { title: $titre, isAiGenerated: true } }, assets: [{ image: { url: $u } }] }) {
    __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }`;
Deno.serve(async (req) => {
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (req.method !== "POST" || !s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  const demande = await req.json().catch(() => ({})), { data: k } = await sb.rpc("diffuseur_secret", { p_nom: "buffer" }), cle = k ? JSON.parse(k).cle : null;
  if (!cle) return Response.json({ attente: "clé Buffer absente" });
  const c = await canal(cle).catch((e) => ({ erreur: String((e as Error).message) } as O));
  const etat = !c ? "compte pas relié dans Buffer" : c.erreur ? c.erreur : c.isDisconnected || c.isLocked ? "TikTok est déconnecté dans Buffer : reconnectez-le" : !c.hasActiveMemberDevice ? "l’application Buffer n’est pas prête sur le téléphone" : "ok";
  if (demande.verifier) return Response.json({ etat, compte: c?.name ?? null });
  // 1. Les rappels déjà partis : le fondateur a-t-il publié ?
  const out: O[] = [], { data: partis } = await sb.from("affiches_mg").select("id,buffer_id").eq("statut", "rappel").not("buffer_id", "is", null).limit(5);
  for (const e of partis ?? []) try {
    const p = (await buffer(cle, "query($i: PostId!) { post(input: { id: $i }) { status notificationStatus error { message } } }", { i: e.buffer_id })).post;
    if (p?.notificationStatus === "markedAsPublished") await sb.rpc("affiche_mg_rendre", { p_id: e.id, p: { statut: "publiee" } });
    else if (p?.status === "error") await sb.rpc("affiche_mg_rendre", { p_id: e.id, p: { statut: "echec", erreur: String(p.error?.message ?? "Buffer n’a pas pu envoyer le rappel") } });
    out.push({ suivi: e.id, etat: p?.notificationStatus ?? p?.status });
  } catch (x) { out.push({ suivi: e.id, erreur: String((x as Error).message).slice(0, 200) }); }
  // 2. L'affiche du jour. Téléphone pas prêt ou image absente : rien n'est pris, elle attend.
  const { data: x } = await sb.rpc("affiche_mg_suivante"); if (!x) return Response.json({ envois: out });
  if (etat !== "ok") return Response.json({ envois: out, attente: etat });
  const t = await fetch(x.image, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null);
  if (!t?.ok || !String(t.headers.get("content-type")).startsWith("image/")) return Response.json({ envois: out, attente: "affiche pas en ligne" });
  const { data: a } = await sb.rpc("affiche_mg_prendre"); if (!a) return Response.json({ envois: out, attente: "déjà prise" });
  let r: O; try {
    const p = (await buffer(cle, CREER, { t: a.legende, c: c!.id, u: a.image, titre: a.titre, q: new Date(Date.now() + 5 * 60000).toISOString() })).createPost;
    r = p?.post?.id ? { statut: "rappel", buffer_id: p.post.id } : { statut: "echec", erreur: String(p?.message ?? "refus de Buffer").slice(0, 200) };
  } catch (e) { r = { statut: "echec", erreur: String((e as Error).message).slice(0, 200) }; }
  await sb.rpc("affiche_mg_rendre", { p_id: a.id, p: r }); out.push({ affiche: a.id, ...r });
  return Response.json({ envois: out });
});
