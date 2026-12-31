// Porte du Studio : GitHub crée les images, cette porte seule les dépose. La signature GitHub (OIDC), le dépôt, la branche et le fichier sont vérifiés.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks")), DEPOT = "Makancissoko999-hue/makcisscapital-site.", BOITE = "studio";
async function verifie(j: string | null) {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-studio" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/studio.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "push"].includes(String(p.event_name));
  } catch { return false; }
}
// Les images de plus de 21 jours sont déjà copiées par les réseaux : on libère la place
async function menage() {
  const { data } = await sb.from("studio_carrousels").select("id,images").neq("statut", "fini").lt("cree_le", new Date(Date.now() - 21 * 864e5).toISOString()).limit(20);
  for (const c of data ?? []) { const { error } = await sb.storage.from(BOITE).remove((c.images as string[]).map((u) => u.split("/public/" + BOITE + "/")[1])); if (!error) await sb.from("studio_carrousels").update({ statut: "fini" }).eq("id", c.id); }
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d = await req.json().catch(() => ({}));
  if (d.action === "faits") { await menage(); const { data, error } = await sb.rpc("studio_faits"); return error ? Response.json({ erreur: error.message }, { status: 500 }) : Response.json(data); }
  if (d.action === "deposer") {
    const n = Number(d.n); if (!Number.isInteger(n) || n < 3 || n > 8) return Response.json({ erreur: "nombre" }, { status: 400 });
    const dossier = new Date().toISOString().slice(0, 10) + "/" + crypto.randomUUID().slice(0, 8), depots: { depot: string; url: string }[] = [];
    for (let k = 1; k <= n; k++) { const f = `${dossier}/${k}.jpg`, { data, error } = await sb.storage.from(BOITE).createSignedUploadUrl(f); if (error || !data) return Response.json({ erreur: "dépôt" }, { status: 500 }); depots.push({ depot: data.signedUrl, url: sb.storage.from(BOITE).getPublicUrl(f).data.publicUrl }); }
    return Response.json({ depots });
  }
  if (d.action === "rendre") { const { data, error } = await sb.rpc("studio_rendre", { p: d.carrousel }); return error ? Response.json({ erreur: error.message }, { status: 400 }) : Response.json({ id: data }); }
  return new Response("Action inconnue", { status: 400 });
});
