// NON DÉPLOYÉ. Point d'entrée des messages de paiement : …/functions/v1/paiement?p=stripe ou ?p=paypal
// Secrets à poser par le propriétaire dans Supabase > Edge Functions > Secrets (jamais dans le code ni en chat) :
//   STRIPE_WEBHOOK_SECRET (whsec_…) · PAYPAL_WEBHOOK_ID · PAIEMENT_ESSAI = "oui" tant que l'on teste
import { createClient } from "npm:@supabase/supabase-js@2";
import { recevoir } from "./coeur.js";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const certificats = new Map<string, string>();
Deno.serve(async (req) => {
  const r = await recevoir(req, {
    stripeSecret: Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "", paypalWebhook: Deno.env.get("PAYPAL_WEBHOOK_ID") ?? "", essai: Deno.env.get("PAIEMENT_ESSAI") === "oui",
    lireCertificat: async (u: string) => {
      if (!certificats.has(u)) { const c = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(8000) }); if (!c.ok) throw new Error("certificat " + c.status); certificats.set(u, await c.text()); }
      return certificats.get(u)!;
    },
    enregistrer: async (x: unknown) => { const { data, error } = await sb.rpc("traiter_evenement_paiement", { p: x }); if (error) throw new Error(error.message); return data; },
    noterRefus: async (p: string, m: string) => { console.warn("paiement refusé", p, m); },
  });
  return Response.json(r.corps, { status: r.status });
});
