// NON DÉPLOYÉ. Chaque nuit : la liste de Stripe (3 jours) face à nos preuves. Secret : STRIPE_LECTURE_KEY (clé restreinte : Charges et Balance transactions en lecture)
import { createClient } from "npm:@supabase/supabase-js@2";
import { bonneCle, lireListe, memeSecret } from "../payer/coeur.js";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve(async (req) => {
  const { data: c } = await sb.from("prive_config").select("cle, valeur").in("cle", ["push_secret", "paiement_mode"]), v = (k: string) => c?.find((x) => x.cle === k)?.valeur;
  if (!memeSecret(req.headers.get("x-makciss-secret"), v("push_secret"))) return new Response("Refusé", { status: 401 });
  const cle = Deno.env.get("STRIPE_LECTURE_KEY"); if (!bonneCle(cle, v("paiement_mode"))) return Response.json({ resultat: "pas encore relié" });
  const depuis = Date.now() - 3 * 864e5, liste = await lireListe({ cle, fetch }, depuis - 36e5);
  const { data, error } = await sb.rpc("rapprocher_paiements", { p_prestataire: "stripe", p_depuis: new Date(depuis).toISOString(), p_liste: liste });
  if (!error) await sb.rpc("noter_frais", { p_liste: liste.filter((x: { frais?: number }) => x.frais !== undefined) });
  return error ? Response.json({ erreur: "base" }, { status: 500 }) : Response.json({ controles: liste.length, ecarts: data });
});
