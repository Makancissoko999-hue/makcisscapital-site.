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
const REPONSES = ["contact@makcisscapital.com", "makancissoko999@gmail.com"]; // les réponses arrivent aussi dans le Gmail du fondateur, qui les lit sur son téléphone
const QUOTA = 10;           // invitations et relances, par 24 h
const PARTENAIRES_PASSAGE = 5; // propositions de partenariat par passage (chaque heure) ; la base plafonne à 20 par 24 h
const maintenant = () => new Date().toISOString();
const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function etat(resultat: string, statut = "ok") {
  await sb.from("prive_agents").upsert({ nom: "Envoyeur d’invitations", statut, resultat, dernier_passage: maintenant(), ...(statut === "ok" ? { dernier_succes: maintenant() } : {}) }, { onConflict: "nom" });
}

// Un email au format MAKCISS : texte + HTML, pied avec la raison du contact et le lien de désinscription
// Chaque email est RÉSERVÉ dans la base avant de partir (reserver_envoi) : deux passages en même temps ne peuvent pas envoyer le même.
// Réponse inconnue (coupure, erreur du service) : la réservation reste, et la même clé d'idempotence empêche Resend d'envoyer deux fois.
async function envoyer(cle: string, genre: string, email: string, objet: string, corps: string, jeton: string, raison: string): Promise<{ ok?: true; saute?: true; stop?: true; err?: string }> {
  const { data: place, error: er } = await sb.rpc("reserver_envoi", { p_cle: cle, p_genre: genre, p_email: email });
  if (er) return { stop: true, err: "réservation : " + er.message.slice(0, 80) };
  if (place === "arret" || place === "plafond") return { stop: true };
  if (place !== "ok") return { saute: true };
  const lienStop = "https://makcisscapital.com/desinscription.html?j=" + jeton;
  const texte = corps + "\n\n—\nMAKCISS CAPITAL · makcisscapital.com\n" + raison + "\nNe plus recevoir de messages / Unsubscribe : " + lienStop;
  const html = "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1B2150\">" + echapper(corps).replace(/\n/g, "<br>")
    + "<hr style=\"border:0;border-top:1px solid #ddd;margin:24px 0\"><p style=\"font-size:12px;color:#666\">MAKCISS CAPITAL · <a href=\"https://makcisscapital.com\">makcisscapital.com</a><br>"
    + echapper(raison) + "<br><a href=\"" + lienStop + "\">Ne plus recevoir de messages / Unsubscribe</a></p></div>";
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json", "Idempotency-Key": cle },
      body: JSON.stringify({ from: DE, reply_to: REPONSES, to: [email], subject: objet, text: texte, html, headers: { "List-Unsubscribe": "<" + lienStop + ">" } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) {
      const err = r.status + " " + (await r.text()).slice(0, 80);
      if ([401, 403, 429].includes(r.status)) { await sb.rpc("envoi_rate", { p_cle: cle, p_erreur: err, p_compte: false }); return { stop: true, err }; }
      if (r.status < 500 && r.status !== 409) await sb.rpc("envoi_rate", { p_cle: cle, p_erreur: err });
      return { err };
    }
    // Le numéro de confirmation de Resend : sans lui, un prospect ne passe pas à « contacté »
    const numero = String((await r.json().catch(() => ({}))).id ?? ""); if (numero) await sb.rpc("envoi_identifiant", { p_cle: cle, p_identifiant: numero });
    const { error: em } = await sb.rpc("envoi_parti", { p_cle: cle });
    return em ? { ok: true, err: "email parti, mais pas noté : " + em.message.slice(0, 60) } : { ok: true };
  } catch (e) { return { err: String(e).slice(0, 80) }; }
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

  let ok = 0, stop = false; const erreurs: string[] = [];
  for (const inv of liste) {
    if (reste <= 0 || stop) break;
    const { objet, corps } = decouper(inv.texte);
    const e = await envoyer("inv-" + inv.id, "invitation", inv.email, objet, corps, inv.jeton, RAISON_MARCHE);
    if (e.err) erreurs.push(e.err); if (e.stop) stop = true;
    if (e.ok) { ok++; reste--; }
  }

  // Relances : une seule par entreprise, validée par le fondateur, jamais à une adresse désinscrite
  let okR = 0;
  const { data: rel } = reste && !stop ? await sb.rpc("relances_pretes", { p_max: reste }) : { data: [] };
  for (const r of (rel ?? []) as { id: string; jeton: string; email: string; texte: string }[]) {
    if (stop) break;
    const { objet, corps } = decouper(r.texte);
    const e = await envoyer("rel-" + r.id, "relance", r.email, objet, corps, r.jeton, RAISON_MARCHE);
    if (e.err) erreurs.push(e.err); if (e.stop) stop = true;
    if (e.ok) { okR++; reste--; }
  }

  // Puis les propositions de partenariat validées par le fondateur. Quota À PART (20 par 24 h, tenu par prospects_a_envoyer) :
  // avant le 22/12/2026 il était commun avec les invitations, qui prenaient toutes les places du jour.
  const { data: pros, error: errP } = stop ? { data: [], error: null } : await sb.rpc("prospects_a_envoyer", { p_max: PARTENAIRES_PASSAGE });
  if (errP) erreurs.push("partenaires : " + errP.message.slice(0, 80));
  let okP = 0;
  for (const pr of (pros ?? []) as { id: string; jeton: string; email: string; objet: string; texte: string }[]) {
    if (stop) break;
    const e = await envoyer("par-" + pr.id, "partenaire", pr.email, pr.objet, pr.texte, pr.jeton, "Vous recevez ce message car votre entreprise publie cette adresse comme contact professionnel.");
    if (e.err) erreurs.push(e.err); if (e.stop) stop = true;
    if (e.ok) okP++;
  }
  ok += okR + okP;
  await etat(ok + " email(s) envoyé(s) (dont " + okR + " relance(s) et " + okP + " proposition(s) de partenariat)" + (erreurs.length ? " · " + erreurs.length + " échec(s) : " + erreurs[0] : ""), erreurs.length && !ok ? "echec" : "ok");
  if (erreurs.length) await sb.rpc("alerter_serveur", { p_titre: "Envoi d’invitations : " + erreurs.length + " échec(s)", p_detail: erreurs.join(" | ").slice(0, 200), p_empreinte: "envoi-" + maintenant().slice(0, 13) });
  return Response.json({ envoye: ok, erreurs });
});
