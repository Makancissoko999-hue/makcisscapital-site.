// Agent Ménage : chaque nuit, efface les photos CJ qui ne servent plus (produits refusés, ou photo citée par aucune fiche).
// La liste vient de la base (photos_inutiles), qui cherche chaque photo dans toutes les tables. Jamais une photo de vendeur ni de client.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const PLAFOND = 700;
Deno.serve(async (req) => {
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  try {
    const { data: ok } = await sb.rpc("agents_autorises"); if (ok !== true) return Response.json({ arret: true });
    const o = await req.json().catch(() => ({})), essai = o.essai === true, heures = Math.max(1, Number(o.heures) || 48);
    const { data, error } = await sb.rpc("photos_inutiles", { p_heures: heures }); if (error) throw error;
    const noms = ((data ?? []) as string[]).filter((n) => /^cj\/[0-9A-Za-z-]+\.(jpg|png|webp)$/.test(n)).slice(0, PLAFOND);
    if (essai) return Response.json({ essai: true, trouvees: noms.length });
    const faites: string[] = [];
    for (let i = 0; i < noms.length; i += 100) {
      const { data: d, error: x } = await sb.storage.from("produits").remove(noms.slice(i, i + 100)); if (x) throw x;
      faites.push(...(d ?? []).map((f) => f.name));
    }
    const { data: bilan, error: y } = await sb.rpc("photos_effacees", { p_noms: faites }); if (y) throw y;
    return Response.json({ effacees: faites.length, bilan });
  } catch (e) { return Response.json({ erreur: String((e as Error)?.message ?? e).slice(0, 300) }, { status: 500 }); }
});
