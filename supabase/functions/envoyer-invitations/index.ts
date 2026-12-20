// Envoyeur d'invitations fournisseurs — réservation SQL atomique et reprise idempotente.
 // Aucun envoi sans activation explicite du fondateur et configuration du fournisseur email.
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);
const CLE = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>";
const maintenant = () => new Date().toISOString();
const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Invitation = {
  id: string;
  jeton: string;
  reservation_id: string;
  email: string;
  message_id: string;
  texte: string;
};

async function etat(resultat: string, statut = "ok") {
  const { error } = await sb.from("prive_agents").upsert(
    {
      nom: "Envoyeur d’invitations",
      statut,
      resultat,
      dernier_passage: maintenant(),
      ...(statut === "ok" ? { dernier_succes: maintenant() } : {}),
    },
    { onConflict: "nom" },
  );
  if (error) console.error("Impossible de mettre à jour l'état de l'agent:", error.message);
}

async function liberer(inv: Invitation, raison: string, revue = false) {
  const { error } = await sb.rpc("liberer_reservation_invitation", {
    p_affaire: inv.id,
    p_reservation: inv.reservation_id,
    p_erreur: raison.slice(0, 500),
    p_revue_humaine: revue,
  });
  if (error) throw new Error("Échec de libération de réservation: " + error.message);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });

  const { data: secret, error: secretError } = await sb
    .from("prive_config")
    .select("valeur")
    .eq("cle", "push_secret")
    .single();
  if (secretError || !secret?.valeur || req.headers.get("x-makciss-secret") !== secret.valeur) {
    return new Response("Refusé", { status: 401 });
  }

  const pret = Boolean(CLE && DE);
  const { error: configError } = await sb.from("prive_config").upsert(
    { cle: "email_pret", valeur: pret ? "oui" : "non" },
    { onConflict: "cle" },
  );
  if (configError) {
    await etat("Impossible de vérifier la configuration email : " + configError.message.slice(0, 120), "echec");
    return Response.json({ erreur: "configuration email indisponible" }, { status: 500 });
  }

  if (!pret) {
    await etat("En attente de la clé Resend et de l'adresse expéditrice configurée.");
    return Response.json({ envoye: 0, raison: "service email absent" });
  }

  const { data: lot, error } = await sb.rpc("invitations_pretes");
  if (error) {
    await etat("Erreur de réservation SQL : " + error.message.slice(0, 150), "echec");
    return Response.json({ erreur: "réservation SQL impossible" }, { status: 500 });
  }

  const liste = (lot ?? []) as Invitation[];
  if (!liste.length) {
    await etat("Aucune invitation réservable : envoi automatique désactivé, quota atteint ou aucune invitation admissible.");
    return Response.json({ envoye: 0 });
  }

  let ok = 0;
  const erreurs: string[] = [];

  for (const inv of liste) {
    const lignes = inv.texte.split("\n");
    const objet = (lignes[0] ?? "").replace(/^Objet\s*:\s*/, "").slice(0, 150) || "MAKCISS CAPITAL";
    const corps = lignes.slice(1).join("\n").trim();
    const lienStop = "https://makcisscapital.com/desinscription.html?j=" + encodeURIComponent(inv.jeton);
    const texte = corps
      + "\n\n—\nMAKCISS CAPITAL · makcisscapital.com"
      + "\nVous recevez ce message car votre entreprise apparaît dans un avis public d’attribution de marché."
      + "\nNe plus recevoir de messages / Unsubscribe : " + lienStop;
    const html = "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1B2150\">"
      + echapper(corps).replace(/\n/g, "<br>")
      + "<hr style=\"border:0;border-top:1px solid #ddd;margin:24px 0\"><p style=\"font-size:12px;color:#666\">"
      + "MAKCISS CAPITAL · <a href=\"https://makcisscapital.com\">makcisscapital.com</a><br>"
      + "Vous recevez ce message car votre entreprise apparaît dans un avis public d’attribution de marché.<br>"
      + "<a href=\"" + lienStop + "\">Ne plus recevoir de messages / Unsubscribe</a></p></div>";

    // La clé reste identique après expiration d'une réservation : si Resend a accepté
    // le premier appel mais que la réponse SQL s'est perdue, le nouvel appel ne duplique pas l'email.
    const idempotencyKey = "makciss-invitation-" + inv.id + "-" + inv.jeton;

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + CLE,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          from: DE,
          to: [inv.email],
          subject: objet,
          text: texte,
          html,
          headers: { "List-Unsubscribe": "<" + lienStop + ">" },
        }),
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) {
        const detail = response.status + " " + (await response.text()).slice(0, 160);
        // Une réponse 4xx confirme le rejet de la requête ; les erreurs 5xx/429
        // restent réservées jusqu'à expiration pour une reprise avec la même clé.
        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          try { await liberer(inv, detail, response.status === 401 || response.status === 403); }
          catch (releaseError) { erreurs.push(String(releaseError).slice(0, 180)); continue; }
        }
        erreurs.push(detail);
        continue;
      }

      const payload = await response.json().catch(() => null) as { id?: string } | null;
      if (!payload?.id) {
        // Réponse positive sans identifiant : résultat ambigu, ne pas libérer.
        erreurs.push("Resend a répondu positivement sans identifiant ; réservation conservée pour reprise idempotente.");
        continue;
      }

      const { error: confirmationError } = await sb.rpc("marquer_invitation_envoyee", {
        p_affaire: inv.id,
        p_message: inv.message_id,
        p_reservation: inv.reservation_id,
        p_email: inv.email,
        p_email_id: payload.id,
      });

      if (confirmationError) {
        // Ne pas libérer : Resend a accepté l'email. La prochaine tentative réutilisera
        // la même clé d'idempotence et pourra confirmer le même envoi.
        erreurs.push("Email accepté par Resend, confirmation SQL en attente : " + confirmationError.message.slice(0, 140));
        continue;
      }
      ok++;
    } catch (error) {
      // Timeout / perte réseau : impossible de savoir si le fournisseur a accepté.
      // Conserver la réservation ; elle sera reprise après son bail avec la même clé.
      erreurs.push("Résultat réseau incertain pour " + inv.id + " : " + String(error).slice(0, 120));
    }
  }

  const statut = erreurs.length && !ok ? "echec" : "ok";
  await etat(
    ok + " invitation(s) confirmée(s) en base"
      + (erreurs.length ? " · " + erreurs.length + " résultat(s) à reprendre ou à vérifier : " + erreurs[0] : ""),
    statut,
  );
  if (erreurs.length) {
    const { error: alertError } = await sb.rpc("alerter_serveur", {
      p_titre: "Envoi d’invitations : " + erreurs.length + " résultat(s) à vérifier",
      p_detail: erreurs.join(" | ").slice(0, 200),
      p_empreinte: "envoi-" + maintenant().slice(0, 13),
    });
    if (alertError) console.error("Alerte serveur non enregistrée:", alertError.message);
  }

  return Response.json({ envoye: ok, erreurs });
});
