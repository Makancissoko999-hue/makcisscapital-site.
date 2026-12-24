// Porte de l'Agent Affiliation. GitHub signe l'identité du programme (OIDC) : on vérifie la signature, le dépôt, la branche et le fichier exact.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const DEPOT = "Makancissoko999-hue/makcisscapital-site.";
async function verifie(j: string | null): Promise<boolean> {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-affiliation" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/affiliation.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "push"].includes(String(p.event_name));
  } catch { return false; }
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d = await req.json().catch(() => ({}));
  const { data, error } = d.ranger ? await sb.rpc("affiliation_ranger", { p: d.ranger }) : await sb.rpc("affiliation_demande");
  return error ? Response.json({ erreur: error.message }, { status: 500 }) : Response.json(data ?? {});
});
