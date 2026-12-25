// Porte de l'École des agents : donne une leçon à préparer ou un élève à faire travailler, et reçoit le résultat.
// Aucune clé partagée : GitHub signe l'identité du programme (OIDC). On vérifie la signature, le dépôt, la branche et le fichier exact.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks")), DEPOT = "Makancissoko999-hue/makcisscapital-site.";
async function verifie(j: string | null): Promise<boolean> {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-ecole" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/ecole.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "push"].includes(String(p.event_name));
  } catch { return false; }
}
const rep = (d: unknown, e: { message: string } | null) => e ? Response.json({ erreur: e.message }, { status: 500 }) : Response.json({ donnee: d });
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d = await req.json().catch(() => ({}));
  if (d.action === "prendre") { const { data, error } = await sb.rpc("ecole_prendre"); return rep(data, error); }
  if (d.action === "lecon") { const { data, error } = await sb.rpc("ecole_rendre_lecon", { p_id: d.id, p_utile: d.utile === true, p_branches: Array.isArray(d.branches) ? d.branches.map(Number).filter(Number.isInteger) : [], p_titre: String(d.titre ?? ""), p_contenu: String(d.contenu ?? ""), p_questions: Array.isArray(d.questions) ? d.questions : [] }); return rep(data, error); }
  if (d.action === "eleve") { const { data, error } = await sb.rpc("ecole_rendre_eleve", { p_examen: d.examen, p_lecon: d.lecon ?? null, p_note: String(d.note ?? ""), p_reponses: d.reponses && typeof d.reponses === "object" ? d.reponses : {} }); return rep(data, error); }
  return new Response("Action inconnue", { status: 400 });
});
