// Envoyeur d'invitations : envoie par email les invitations aux fournisseurs que l'analyse en 3 passes a jugées sûres.
// Ne fait RIEN tant que le fondateur n'a pas activé l'envoi automatique (Privé > Affaires) ET qu'un service d'email est branché.
// Service d'email : Resend (resend.com). Secrets à mettre dans Supabase > Edge Functions > Secrets (jamais dans le code ni en chat) :
//   RESEND_API_KEY      la clé du compte Resend
//   MAKCISS_EXPEDITEUR  (facultatif) l'adresse d'envoi ; par défaut « MAKCISS CAPITAL <contact@makcisscapital.com> »
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLE = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>"; // domaine vérifié chez Resend le 19/12/2026
const maintenant = () => new Date().toISOString();
const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function etat(resultat: string, statut = "ok") {
  await sb.from("prive_agents").upsert({ nom: "Envoyeur d’invitations", statut, resultat, dernier_passage: maintenant(), ...(statut === "ok" ? { dernier_succes: maintenant() } : {}) }, { onConflict: "nom" });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });

  const pret = Boolean(CLE && DE);
  await sb.from("prive_config").upsert({ cle: "email_pret", valeur: pret ? "oui" : "non" }, { onConflict: "cle" });
  const { data: lot, error } = await sb.rpc("invitations_pretes");
  if (error) { await etat("Erreur : " + error.message.slice(0, 150), "echec"); return Response.json({ erreur: error.message }, { status: 500 }); }
  const liste = (lot ?? []) as { id: string; jeton: string; email: string; texte: string }[];
  const { count: sures } = await sb.from("affaires").select("id", { count: "exact", head: true }).eq("etape", "brouillon_fournisseur").eq("analyse_ia->>decision", "envoyer");
  if (!pret) { await etat("Prêt, en attente d’un service d’email (Resend) · " + (sures ?? 0) + " invitation(s) jugée(s) sûre(s) attendent l’envoi"); return Response.json({ envoye: 0, raison: "service d'email absent" }); }
  // (s'il n'y a aucune invitation, on continue quand même : des propositions de partenariat validées peuvent attendre)

  let ok = 0; const erreurs: string[] = [];
  for (const inv of liste) {
    const lignes = inv.texte.split("\n");
    const objet = (lignes[0] ?? "").replace(/^Objet\s*:\s*/, "").slice(0, 150) || "MAKCISS CAPITAL";
    const corps = lignes.slice(1).join("\n").trim();
    const lienStop = "https://makcisscapital.com/desinscription.html?j=" + inv.jeton;
    const texte = corps + "\n\n—\nMAKCISS CAPITAL · makcisscapital.com\nVous recevez ce message car votre entreprise apparaît dans un avis public d’attribution de marché.\nNe plus recevoir de messages / Unsubscribe : " + lienStop;
    const html = "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1B2150\">" + echapper(corps).replace(/\n/g, "<br>")
      + "<hr style=\"border:0;border-top:1px solid #ddd;margin:24px 0\"><p style=\"font-size:12px;color:#666\">MAKCISS CAPITAL · <a href=\"https://makcisscapital.com\">makcisscapital.com</a><br>"
      + "Vous recevez ce message car votre entreprise apparaît dans un avis public d’attribution de marché.<br><a href=\"" + lienStop + "\">Ne plus recevoir de messages / Unsubscribe</a></p></div>";
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json" },
        body: JSON.stringify({ from: DE, to: [inv.email], subject: objet, text: texte, html, headers: { "List-Unsubscribe": "<" + lienStop + ">" } }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) { erreurs.push(r.status + " " + (await r.text()).slice(0, 80)); continue; }
      await sb.rpc("marquer_invitation_envoyee", { p_affaire: inv.id, p_email: inv.email });
      ok++;
    } catch (e) { erreurs.push(String(e).slice(0, 80)); }
  }
  // Puis les propositions de partenariat validées une par une par le fondateur (même quota quotidien)
  const reste = Math.max(0, 10 - ok);
  const { data: pros } = reste ? await sb.rpc("prospects_a_envoyer", { p_max: reste }) : { data: [] };
  let okP = 0;
  for (const pr of (pros ?? []) as { id: string; jeton: string; email: string; objet: string; texte: string }[]) {
    const lienStop = "https://makcisscapital.com/desinscription.html?j=" + pr.jeton;
    const pied = "\n\n—\nMAKCISS CAPITAL · makcisscapital.com\nVous recevez ce message car votre entreprise publie cette adresse comme contact professionnel.\nNe plus recevoir de messages / Unsubscribe : " + lienStop;
    const html = "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1B2150\">" + echapper(pr.texte).replace(/\n/g, "<br>")
      + "<hr style=\"border:0;border-top:1px solid #ddd;margin:24px 0\"><p style=\"font-size:12px;color:#666\">MAKCISS CAPITAL · <a href=\"https://makcisscapital.com\">makcisscapital.com</a><br>"
      + "Vous recevez ce message car votre entreprise publie cette adresse comme contact professionnel.<br><a href=\"" + lienStop + "\">Ne plus recevoir de messages / Unsubscribe</a></p></div>";
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json" },
        body: JSON.stringify({ from: DE, to: [pr.email], subject: pr.objet, text: pr.texte + pied, html, headers: { "List-Unsubscribe": "<" + lienStop + ">" } }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) { erreurs.push(r.status + " " + (await r.text()).slice(0, 80)); continue; }
      await sb.rpc("marquer_prospect_envoye", { p_id: pr.id });
      okP++;
    } catch (e) { erreurs.push(String(e).slice(0, 80)); }
  }
  ok += okP;
  await etat(ok + " email(s) envoyé(s) (dont " + okP + " proposition(s) de partenariat)" + (erreurs.length ? " · " + erreurs.length + " échec(s) : " + erreurs[0] : ""), erreurs.length && !ok ? "echec" : "ok");
  if (erreurs.length) await sb.rpc("alerter_serveur", { p_titre: "Envoi d’invitations : " + erreurs.length + " échec(s)", p_detail: erreurs.join(" | ").slice(0, 200), p_empreinte: "envoi-" + maintenant().slice(0, 13) });
  return Response.json({ envoye: ok, erreurs });
});
