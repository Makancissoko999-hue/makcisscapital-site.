// Agent Panier : prépare chaque jour une publication TikTok d'un produit de la vitrine et la confie à Buffer en mode « rappel ».
// Rien n'est publié tout seul : le fondateur termine dans TikTok et ajoute le panier orange (l'API TikTok Shop est fermée dans l'UE).
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
type O = Record<string, any>;
async function buffer(cle: string, query: string, variables: O = {}): Promise<O> {
  const r = await fetch("https://api.buffer.com", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + cle }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(45000) });
  const d = await r.json(); if (d.errors?.length) throw new Error(String(d.errors[0].message).slice(0, 200)); return d.data;
}
async function canal(cle: string): Promise<string> {
  const { data: mg } = await sb.rpc("buffer_mg"), a = await buffer(cle, "query { account { organizations { id } } }");
  for (const o of a.account?.organizations ?? []) {
    const c = await buffer(cle, "query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name displayName service isDisconnected isLocked } }", { o: o.id });
    const t = (c.channels ?? []).find((x: O) => String(x.service).toLowerCase() === "tiktok" && x.id !== mg?.canal_id && [x.name, x.displayName].some((n) => String(n ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "makcisscapital"));
    if (t && !t.isDisconnected && !t.isLocked) return t.id;
  }
  throw new Error("le compte TikTok makcisscapital n’est pas disponible dans Buffer");
}
const etat = (statut: string, resultat: string) => sb.from("prive_agents").upsert({ nom: "Agent Panier", statut, resultat: resultat.slice(0, 250), dernier_passage: new Date().toISOString(), ...(statut === "ok" ? { dernier_succes: new Date().toISOString() } : {}) }, { onConflict: "nom" });
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  try {
    const { data: brut } = await sb.rpc("diffuseur_secret", { p_nom: "buffer" }); if (!brut) return Response.json({ attente: "clé Buffer absente" });
    const cle = JSON.parse(brut).cle;
    const { data: p, error } = await sb.rpc("panier_suivant"); if (error) throw new Error(error.message); if (!p) { await etat("ok", "Rien à préparer : aucun produit de la vitrine TikTok prêt pour le moment"); return Response.json({ attente: "rien à préparer" }); } // sans ce passage noté, l’écran affichait « Problème »
    // Sans traduction (quota épuisé), jamais de titre français dans une annonce espagnole
    let titre = "";
    try { const r = await fetch("https://makcisscapital-site.makancissoko999.workers.dev/api/traduire-lot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: s.valeur, langue: "es", textes: [p.titre] }), signal: AbortSignal.timeout(20000) }); titre = (await r.json()).traductions?.[0] ?? ""; } catch { /* phrase générale */ }
    if (!titre || titre === p.titre) titre = "Descubre este producto en TikTok Shop.";
    const texte = titre + "\n\nToca la cesta naranja para verlo en TikTok Shop.\n#publicidad #tiktokshop #makcisscapital";
    const c = await canal(cle);
    const { data: ligne, error: e1 } = await sb.from("panier_envois").insert({ produit_id: p.id }).select("id").single(); if (e1) throw new Error(e1.message);
    const d = await buffer(cle, "mutation($t: String!, $c: ChannelId!, $u: String!) { createPost(input: { text: $t, channelId: $c, schedulingType: notification, mode: shareNow, needsApproval: false, assets: [{ image: { url: $u } }] }) { __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", { t: texte, c, u: p.image });
    const id = d.createPost?.post?.id;
    if (!id) { const m = String(d.createPost?.message ?? "refus de Buffer"); await sb.from("panier_envois").update({ statut: "refusee", erreur: m.slice(0, 200) }).eq("id", ligne.id); await etat("echec", "Buffer a refusé : " + m); return Response.json({ erreur: m }); }
    await sb.from("panier_envois").update({ statut: "a_publier", buffer_id: id }).eq("id", ligne.id);
    await sb.rpc("notifier_fondateurs", { p_type: "produit", p_titre: "TikTok : une publication attend votre panier", p_corps: "Ouvrez Buffer, puis dans TikTok : Ajouter un lien > Produit > « " + String(p.titre).slice(0, 90) + " »" + (p.vendeur ? " (" + p.vendeur + ")" : ""), p_lien: "#prive/revenus" });
    await etat("ok", "Rappel envoyé : " + p.titre);
    return Response.json({ prepare: p.titre });
  } catch (e) { const m = String((e as Error).message ?? e); await etat("echec", "Arrêt : " + m); return Response.json({ erreur: m }, { status: 500 }); }
});
