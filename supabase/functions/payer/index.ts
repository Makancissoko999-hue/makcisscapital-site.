// NON DÉPLOYÉ. Secrets posés par le propriétaire dans Supabase : STRIPE_SECRET_KEY (clé restreinte : Checkout Sessions en écriture)
import { createClient } from "npm:@supabase/supabase-js@2";
import { payer } from "./coeur.js";
const SITE = "https://makcisscapital.com", sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const rpc = async (f: string, a: unknown) => { const { data, error } = await sb.rpc(f, a as Record<string, unknown>); if (error) throw new Error(error.message); return data; };
Deno.serve(async (req) => {
  const h = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST", Vary: "Origin" };
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  try {
    const r = await payer(req, { cle: Deno.env.get("STRIPE_SECRET_KEY"), site: SITE, fetch, noter: (m: string) => console.warn("payer", m),
      quiEstLa: async (a: string | null) => { const j = a?.replace(/^Bearer /, ""); if (!j) return null; const { data } = await sb.auth.getUser(j); return data.user?.id ?? null; },
      preparer: (x: Record<string, unknown>) => rpc("preparer_paiement", { p_commande: x.commande, p_jeton: x.jeton, p_client: x.uid, p_langue: x.langue }), ouvrir: (c: string, s: string, u: string) => rpc("ouvrir_paiement", { p_cle: c, p_session: s, p_url: u }) });
    return Response.json(r.corps, { status: r.status, headers: h });
  } catch (e) { console.error("payer", String(e).slice(0, 200)); return Response.json({ erreur: "Réessayez dans un instant." }, { status: 500, headers: h }); }
});
