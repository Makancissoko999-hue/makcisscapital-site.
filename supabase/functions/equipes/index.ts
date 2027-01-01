// Porte des équipes. GitHub travaille, cette porte seule lit et écrit : la signature GitHub (OIDC), le dépôt, la branche et le fichier sont vérifiés.
// GET ?liste=JETON : le client qui a payé reçoit ses fichiers (liens privés d'une heure). Aucune décision d'argent ici.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks")), DEPOT = "Makancissoko999-hue/makcisscapital-site.", BOITE = "numeriques";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, NOM = /^[A-Za-z-]{3,60}\.(xlsx|html|txt)$/, EMP = /^[0-9.]{1,8}-[0-9a-f]{8}$/, CLE = /^[a-z-]{3,40}$/;
const GENRE: Record<string, [string, string]> = { fr: ["Classeur vide", "Exemple rempli"], es: ["Libro vacío", "Ejemplo rellenado"], en: ["Blank workbook", "Filled-in example"] }, AUTRE: Record<string, Record<string, string>> = { outil: { fr: "L’outil, à ouvrir dans votre navigateur", es: "La herramienta, se abre en tu navegador", en: "The tool, opens in your browser" }, guide: { fr: "Par où commencer", es: "Por dónde empezar", en: "Where to start" } }, LG: Record<string, string> = { all: "Français, Español, English", fr: "Français", es: "Español", en: "English" };
async function verifie(j: string | null) {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-equipes" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/equipes.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "push"].includes(String(p.event_name));
  } catch { return false; }
}
Deno.serve(async (req) => {
  if (req.method === "GET") {
    const H = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" }, j = new URL(req.url).searchParams.get("liste") ?? ""; if (!UUID.test(j)) return Response.json({ fichiers: [] }, { status: 404, headers: H });
    const { data: c } = await sb.from("commandes_video").select("langue,numerique,numerique_fichiers").eq("jeton", j).eq("offre", "numerique").in("statut", ["livree", "terminee"]).not("paye_le", "is", null).maybeSingle();
    if (!c?.numerique_fichiers) return Response.json({ fichiers: [] }, { status: 404, headers: H });
    const N = GENRE[c.langue] ?? GENRE.fr, F = (c.numerique_fichiers.fichiers as { nom: string; langue: string; genre: string }[]).slice().sort((a, b) => Number(b.genre === "outil") - Number(a.genre === "outil") || Number(b.langue === c.langue) - Number(a.langue === c.langue) || a.langue.localeCompare(b.langue) || b.genre.localeCompare(a.genre));
    const S = await Promise.all(F.map((f) => sb.storage.from(BOITE).createSignedUrl(`${c.numerique}/${c.numerique_fichiers.empreinte}/${f.nom}`, 3600, { download: f.nom })));
    return Response.json({ fichiers: F.map((f, k) => ({ nom: `${AUTRE[f.genre]?.[c.langue] ?? AUTRE[f.genre]?.fr ?? N[f.genre === "vide" ? 0 : 1]} · ${LG[f.langue]}`, url: S[k].data?.signedUrl })).filter((x) => x.url) }, { headers: H });
  }
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d = await req.json().catch(() => ({}));
  if (d.action === "faits") { const { data, error } = await sb.rpc("equipes_faits"); return error ? Response.json({ erreur: error.message }, { status: 500 }) : Response.json(data); }
  if (d.action === "deposer") {
    if (!CLE.test(d.cle) || !EMP.test(d.empreinte) || !Array.isArray(d.noms) || d.noms.length > 12 || !d.noms.every((n: string) => NOM.test(n))) return Response.json({ erreur: "noms" }, { status: 400 });
    const depots: Record<string, string> = {}; for (const n of d.noms) { const { data, error } = await sb.storage.from(BOITE).createSignedUploadUrl(`${d.cle}/${d.empreinte}/${n}`, { upsert: true }); if (error || !data) return Response.json({ erreur: "dépôt" }, { status: 500 }); depots[n] = data.signedUrl; }
    return Response.json({ depots });
  }
  if (d.action === "rendre") { const { data, error } = await sb.rpc("equipes_rendre", { p: d.bilan }); return error ? Response.json({ erreur: error.message }, { status: 500 }) : Response.json(data); }
  return new Response("Action inconnue", { status: 400 });
});
