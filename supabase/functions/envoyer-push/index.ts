// Envoie une notification sur les téléphones et ordinateurs d'un membre (Web Push).
// Appelée seulement par la base (déclencheur sur la table notifications), avec un secret partagé.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

// Les clés sont rangées dans la table verrouillée prive_config (illisible depuis l'application),
// lue ici avec la clé serveur que Supabase fournit automatiquement à la fonction.
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
let config: Record<string, string> | null = null;
async function lireConfig() {
  if (config) return config;
  const { data } = await sb.from("prive_config").select("cle, valeur").in("cle", ["push_secret", "vapid_public", "vapid_private"]);
  config = Object.fromEntries((data ?? []).map((r) => [r.cle, r.valeur]));
  webpush.setVapidDetails("mailto:makancissoko999@gmail.com", config.vapid_public, config.vapid_private);
  return config;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const secret = (await lireConfig()).push_secret;
  if (!secret || req.headers.get("x-makciss-secret") !== secret) return new Response("Refusé", { status: 401 });
  let id: string | undefined;
  try { id = (await req.json()).id; } catch { return new Response("Requête invalide", { status: 400 }); }
  if (!id) return new Response("Requête invalide", { status: 400 });

  const { data: n } = await sb.from("notifications").select("id, profil_id, titre, corps, lien").eq("id", id).single();
  if (!n) return new Response("Notification introuvable", { status: 404 });
  const { data: abos } = await sb.from("push_abonnements").select("id, endpoint, p256dh, auth").eq("profil_id", n.profil_id);

  let envoyes = 0, retires = 0, erreurs = 0;
  const charge = JSON.stringify({ titre: n.titre, corps: n.corps, lien: n.lien, id: n.id });
  for (const a of abos ?? []) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, charge, { TTL: 86400, urgency: "high" });
      envoyes++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { await sb.from("push_abonnements").delete().eq("id", a.id); retires++; }
      else erreurs++;
    }
  }
  return Response.json({ envoyes, retires, erreurs });
});
