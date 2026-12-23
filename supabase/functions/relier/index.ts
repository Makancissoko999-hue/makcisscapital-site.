// NON DÉPLOYÉ. Secret : STRIPE_CONNECT_KEY (clé restreinte : Connect en écriture), différente de celle des paiements
import { createClient } from "npm:@supabase/supabase-js@2";
import { relier } from "./coeur.js";
const SITE = "https://makcisscapital.com", sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const rpc = async (f: string, a: Record<string, unknown>) => { const { data, error } = await sb.rpc(f, a); if (error) throw new Error(error.message); return data; };
Deno.serve(async (req) => {
  const h = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST", Vary: "Origin" };
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  try {
    const r = await relier(req, { cle: Deno.env.get("STRIPE_CONNECT_KEY"), site: SITE, fetch, noter: (m: string) => console.warn("relier", m),
      quiEstLa: async (a: string | null) => { const j = a?.replace(/^Bearer /, ""); if (!j) return null; const { data } = await sb.auth.getUser(j); return data.user ? { id: data.user.id, email: data.user.email } : null; },
      vendeur: (u: string) => rpc("vendeur_stripe", { p_vendeur: u }), enregistrer: (u: string, c: string, m: string, e: boolean, v: boolean) => rpc("noter_compte_stripe", { p_vendeur: u, p_compte: c, p_mode: m, p_encaisse: e, p_verse: v }) });
    return Response.json(r.corps, { status: r.status, headers: h });
  } catch (e) { console.error("relier", String(e).slice(0, 200)); return Response.json({ erreur: "Réessayez dans un instant." }, { status: 500, headers: h }); }
});
