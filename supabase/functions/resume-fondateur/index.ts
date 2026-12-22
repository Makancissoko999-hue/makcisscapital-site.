// Résumé du matin pour le fondateur, par email : ce qui attend sa décision, en grandes icônes,
// avec un bouton qui ouvre directement le bon endroit de l'application. Rien n'est envoyé à quelqu'un d'autre.
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLE = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>";
const APP = "https://makcisscapital.com/app.html#prive/";
const maintenant = () => new Date().toISOString();

async function etat(resultat: string, statut = "ok") {
  await sb.from("prive_agents").upsert({ nom: "Résumé du matin", statut, resultat, dernier_passage: maintenant(), ...(statut === "ok" ? { dernier_succes: maintenant() } : {}) }, { onConflict: "nom" });
}

function ligne(ico: string, n: number, texte: string, cible: string) {
  return `<tr><td style="padding:6px 0"><a href="${APP}${cible}" style="display:block;text-decoration:none;background:#F3F1FF;border-radius:14px;padding:14px 16px;color:#1B2150">
    <span style="font-size:28px;vertical-align:middle">${ico}</span>
    <strong style="font-size:24px;color:#3B4BD8;margin:0 10px;vertical-align:middle">${n}</strong>
    <span style="font-size:16px;vertical-align:middle">${texte}</span>
    <span style="float:right;font-size:22px;color:#3B4BD8">›</span></a></td></tr>`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  if (!CLE) { await etat("En attente du service d’email", "echec"); return Response.json({ envoye: 0 }); }

  const { data: r, error } = await sb.rpc("resume_fondateur");
  if (error || !r) { await etat("Erreur : " + (error?.message ?? "vide").slice(0, 150), "echec"); return Response.json({ erreur: error?.message }, { status: 500 }); }
  // Vidéos de l'IA prêtes (fabriquées par l'usine) et pas encore publiées ni écartées
  let videos = 0;
  try {
    const liste = await (await fetch("https://makcisscapital.com/data/videos-ia.json", { headers: { "Cache-Control": "no-cache" } })).json() as { video: string }[];
    const faites = new Set((r.videos_ia_publiees as string[]).map((x) => x.replace(/\.mp4$/, "")));
    videos = liste.filter((e) => !faites.has(e.video.split("/").pop()!.replace(/\.mp4$/, ""))).length;
  } catch { /* fichier pas encore créé */ }

  const lignes = [
    [videos, "🎬", "vidéo(s) de l’IA prête(s) à publier", "videos"],
    [r.prospects_email, "✉️", "message(s) à de nouvelles boutiques, prêts : un toucher sur « Tout valider » les envoie", "prospection"],
    [r.prospects_manuel, "📞", "entreprise(s) à contacter à la main", "prospection"],
    [r.prospects_repondu, "🙋", "entreprise(s) qui ont répondu", "boutiques"],
    [r.negociateur, "💬", "message(s) du Négociateur à valider", "negociateur"],
    [r.identites, "🛡️", "identité(s) à contrôler", "identites"],
    [r.produits, "📦", "produit(s) à valider", "produits"],
    [r.videos_membres, "📺", "vidéo(s) de membres à valider", "tvmembres"],
    [r.signalements, "⚠️", "signalement(s) ouvert(s)", "signalements"],
  ].filter((l) => Number(l[0]) > 0) as [number, string, string, string][];
  const ko = r.agents_ko as string[];
  const jour = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });

  const html = `<div style="font-family:Arial,sans-serif;background:#F6F7FB;padding:18px"><div style="max-width:560px;margin:auto;background:#fff;border-radius:20px;padding:22px">
    <p style="margin:0;font-size:14px;color:#5b6290">🌅 ${jour}</p>
    <h1 style="margin:6px 0 16px;font-size:24px;color:#1B2150">Bonjour Mak, voici ta journée</h1>
    ${lignes.length ? `<h2 style="font-size:17px;color:#1B2150;margin:0 0 6px">👉 À faire</h2><table width="100%" cellspacing="0" cellpadding="0">${lignes.map((l) => ligne(l[1], l[0], l[2], l[3])).join("")}</table>`
      : `<p style="font-size:17px;background:#E8F7EE;border-radius:14px;padding:14px">✅ Rien n’attend ta décision. Les agents travaillent.</p>`}
    <h2 style="font-size:17px;color:#1B2150;margin:20px 0 6px">📊 Les dernières 24 heures</h2>
    <p style="font-size:16px;line-height:1.8;margin:0">👥 ${r.membres_24h} nouveau(x) membre(s)<br>🛒 ${r.commandes_24h} commande(s)<br>📰 ${r.actus_24h} actualité(s) publiée(s) sur MAXIS TV<br>
    ${ko.length ? "🔴 Agent(s) en panne : " + ko.join(", ") : "🟢 Tous les agents sont à l’heure"}</p>
    <p style="text-align:center;margin:24px 0 6px"><a href="https://makcisscapital.com/app.html#prive" style="background:#F5B700;color:#1B2150;text-decoration:none;font-weight:bold;font-size:17px;padding:14px 26px;border-radius:30px;display:inline-block">🔓 Ouvrir mon espace privé</a></p>
    <p style="font-size:12px;color:#888;text-align:center;margin-top:18px">MAKCISS CAPITAL · résumé envoyé chaque matin au fondateur seulement</p></div></div>`;
  const texte = `Bonjour Mak, voici ta journée (${jour}).\n\n` + (lignes.length ? lignes.map((l) => `${l[1]} ${l[0]} ${l[2]} : ${APP}${l[3]}`).join("\n") : "✅ Rien n’attend ta décision.")
    + `\n\n24 h : ${r.membres_24h} membre(s), ${r.commandes_24h} commande(s), ${r.actus_24h} actualité(s).\n${ko.length ? "Agents en panne : " + ko.join(", ") : "Tous les agents sont à l’heure."}`;
  const total = lignes.reduce((a, l) => a + Number(l[0]), 0);
  const objet = total ? `🌅 ${total} chose(s) t’attendent aujourd’hui` : "🌅 Tout va bien aujourd’hui";

  let envoyes = 0;
  for (const a of r.emails_fondateurs as string[]) {
    const rep = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json" },
      body: JSON.stringify({ from: DE, to: [a], subject: objet, html, text: texte }) });
    if (rep.ok) envoyes++; else await etat("Envoi refusé : " + (await rep.text()).slice(0, 150), "echec");
  }
  if (envoyes) await etat(`Résumé envoyé (${total} chose(s) à faire)`);
  return Response.json({ envoyes, total });
});
