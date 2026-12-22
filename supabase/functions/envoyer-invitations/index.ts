// Envoyeur d'invitations : envoie par email les invitations aux fournisseurs que l'analyse en 3 passes a jugées sûres,
// puis les relances que le fondateur a validées une par une, puis les propositions de partenariat validées.
// Ne fait RIEN tant que le fondateur n'a pas activé l'envoi automatique (Privé > Affaires) ET qu'un service d'email est branché.
// Service d'email : Resend (resend.com). Secrets dans Supabase > Edge Functions > Secrets (jamais dans le code ni en chat) :
//   RESEND_API_KEY      la clé du compte Resend
//   MAKCISS_EXPEDITEUR  (facultatif) l'adresse d'envoi ; par défaut « MAKCISS CAPITAL <contact@makcisscapital.com> »
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLE = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>"; // domaine vérifié chez Resend le 19/12/2026
const QUOTA = 10;           // invitations et relances, par 24 h
const PARTENAIRES_PASSAGE = 5; // propositions de partenariat par passage (chaque heure) ; la base plafonne à 20 par 24 h
const maintenant = () => new Date().toISOString();
const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function etat(resultat: string, statut = "ok") {
  await sb.from("prive_agents").upsert({ nom: "Envoyeur d’invitations", statut, resultat, dernier_passage: maintenant(), ...(statut === "ok" ? { dernier_succes: maintenant() } : {}) }, { onConflict: "nom" });
}

// Un email au format MAKCISS : texte + HTML, pied avec la raison du contact et le lien de désinscription
async function envoyer(email: string, objet: string, corps: string, jeton: string, raison: string): Promise<string | null> {
  const lienStop = "https://makcisscapital.com/desinscription.html?j=" + jeton;
  const texte = corps + "\n\n—\nMAKCISS CAPITAL · makcisscapital.com\n" + raison + "\nNe plus recevoir de messages / Unsubscribe : " + lienStop;
  const html = "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1B2150\">" + echapper(corps).replace(/\n/g, "<br>")
    + "<hr style=\"border:0;border-top:1px solid #ddd;margin:24px 0\"><p style=\"font-size:12px;color:#666\">MAKCISS CAPITAL · <a href=\"https://makcisscapital.com\">makcisscapital.com</a><br>"
    + echapper(raison) + "<br><a href=\"" + lienStop + "\">Ne plus recevoir de messages / Unsubscribe</a></p></div>";
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json" },
      body: JSON.stringify({ from: DE, to: [email], subject: objet, text: texte, html, headers: { "List-Unsubscribe": "<" + lienStop + ">" } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return r.status + " " + (await r.text()).slice(0, 80);
    return null;
  } catch (e) { return String(e).slice(0, 80); }
}

function decouper(t: string) {
  const lignes = t.split("\n");
  return { objet: (lignes[0] ?? "").replace(/^Objet\s*:\s*/, "").slice(0, 150) || "MAKCISS CAPITAL", corps: lignes.slice(1).join("\n").trim() };
}

const RAISON_MARCHE = "Vous recevez ce message car votre entreprise apparaît dans un avis public d’attribution de marché.";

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

  // Quota commun : tout ce qui est parti dans les dernières 24 h (invitations et relances)
  const depuis = new Date(Date.now() - 86400000).toISOString();
  const { count: deja } = await sb.from("affaires").select("id", { count: "exact", head: true }).gt("envoye_auto_le", depuis);
  let reste = Math.max(0, QUOTA - (deja ?? 0));

  let ok = 0; const erreurs: string[] = [];
  for (const inv of liste) {
    if (reste <= 0) break;
    const { objet, corps } = decouper(inv.texte);
    const err = await envoyer(inv.email, objet, corps, inv.jeton, RAISON_MARCHE);
    if (err) { erreurs.push(err); continue; }
    await sb.rpc("marquer_invitation_envoyee", { p_affaire: inv.id, p_email: inv.email });
    ok++; reste--;
  }

  // Relances : une seule par entreprise, validée par le fondateur, jamais à une adresse désinscrite
  let okR = 0;
  const { data: rel } = reste ? await sb.rpc("relances_pretes", { p_max: reste }) : { data: [] };
  for (const r of (rel ?? []) as { id: string; jeton: string; email: string; texte: string }[]) {
    const { objet, corps } = decouper(r.texte);
    const err = await envoyer(r.email, objet, corps, r.jeton, RAISON_MARCHE);
    if (err) { erreurs.push(err); continue; }
    await sb.rpc("marquer_relance_envoyee", { p_affaire: r.id });
    okR++; reste--;
  }

  // Puis les propositions de partenariat validées par le fondateur. Quota À PART (20 par 24 h, tenu par prospects_a_envoyer) :
  // avant le 22/12/2026 il était commun avec les invitations, qui prenaient toutes les places du jour.
  const { data: pros, error: errP } = await sb.rpc("prospects_a_envoyer", { p_max: PARTENAIRES_PASSAGE });
  if (errP) erreurs.push("partenaires : " + errP.message.slice(0, 80));
  let okP = 0;
  for (const pr of (pros ?? []) as { id: string; jeton: string; email: string; objet: string; texte: string }[]) {
    const err = await envoyer(pr.email, pr.objet, pr.texte, pr.jeton, "Vous recevez ce message car votre entreprise publie cette adresse comme contact professionnel.");
    if (err) { erreurs.push(err); continue; }
    await sb.rpc("marquer_prospect_envoye", { p_id: pr.id });
    okP++;
  }
  ok += okR + okP;
  await etat(ok + " email(s) envoyé(s) (dont " + okR + " relance(s) et " + okP + " proposition(s) de partenariat)" + (erreurs.length ? " · " + erreurs.length + " échec(s) : " + erreurs[0] : ""), erreurs.length && !ok ? "echec" : "ok");
  if (erreurs.length) await sb.rpc("alerter_serveur", { p_titre: "Envoi d’invitations : " + erreurs.length + " échec(s)", p_detail: erreurs.join(" | ").slice(0, 200), p_empreinte: "envoi-" + maintenant().slice(0, 13) });
  return Response.json({ envoye: ok, erreurs });
});
