// Porte des maisons : donne un vrai travail à un agent, puis le fait relire par un autre. Aucun argent, aucun envoi.
// Seul le programme GitHub signé (OIDC), sur la branche principale, peut entrer.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks")), DEPOT = "Makancissoko999-hue/makcisscapital-site.";
async function verifie(j: string | null) {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-maisons" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/maisons.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "push"].includes(String(p.event_name));
  } catch { return false; }
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d = await req.json().catch(() => ({})), t = (x: unknown) => x == null ? null : String(x).slice(0, 300);
  const [nom, args] = d.action === "prendre" ? ["maisons_prendre", {}] : d.action === "semer" ? ["maisons_semer", {}]
    : d.action === "rendre" ? ["maisons_rendre", { p_id: Number(d.id), p_agent: Number(d.agent), p_sortie: d.sortie ?? null, p_faute: t(d.faute) }] : d.action === "relire" ? ["maisons_relire", { p_id: Number(d.id), p_agent: Number(d.agent), p_bon: d.bon === true, p_motif: t(d.motif) }] : [null, {}];
  if (!nom) return new Response("Action inconnue", { status: 400 });
  const { data, error } = await sb.rpc(nom as string, args as Record<string, unknown>); return error ? Response.json({ erreur: error.message }, { status: 500 }) : Response.json({ donnee: data });
});
