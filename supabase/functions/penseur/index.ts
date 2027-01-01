// La porte de l'Agent Penseur : GitHub demande des idées, les cerveaux libres du fondateur (Gemini, OpenRouter) répondent. Les clés restent ici.
// Seuls penseur.yml, images-controle.yml et reparateur.yml de la branche main peuvent entrer (signature GitHub). Aucune donnée de client ne passe par ici.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
// deno-lint-ignore no-explicit-any
type O = Record<string, any>;
// Garde : si la base refuse une demande, l'erreur est notée et l'Agent Surveillant prévient. Avant, elle pouvait rester cachée.
const garde = (agent: string) => async (u: RequestInfo | URL, o?: RequestInit): Promise<Response> => {
  const r = await fetch(u, o), B = Deno.env.get("SUPABASE_URL")!, K = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, a = u instanceof Request ? u.url : String(u);
  if (r.status >= 400 && ![406, 409].includes(r.status) && a.startsWith(B + "/rest/v1/")) {
    const m = await r.clone().json().then((x) => String(x?.message ?? "")).catch(() => "");
    await fetch(B + "/rest/v1/rpc/panne_noter", { method: "POST", headers: { "Content-Type": "application/json", apikey: K, Authorization: "Bearer " + K }, body: JSON.stringify({ p_agent: agent, p_quoi: new URL(a).pathname.replace(/^\/rest\/v1\/(rpc\/)?/, ""), p_message: r.status + " " + m }), signal: AbortSignal.timeout(5000) }).then((x) => x.body?.cancel()).catch(() => {});
  }
  return r;
};
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { fetch: garde("Agent Penseur") } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks")), DEPOT = "Makancissoko999-hue/makcisscapital-site.";
const BASES: Record<string, string> = { gemini: "https://generativelanguage.googleapis.com/v1beta/openai", openrouter: "https://openrouter.ai/api/v1", groq: "https://api.groq.com/openai/v1", mistral: "https://api.mistral.ai/v1", cerebras: "https://api.cerebras.ai/v1" };
// Uniquement des modèles gratuits, du plus fort au plus simple
const GRATUITS: Record<string, RegExp[]> = { gemini: [/^gemini-flash-latest$/, /^gemini-[\d.]+-flash$/, /^gemini-flash-lite-latest$/], openrouter: [/(deepseek|glm|qwen|gpt-oss|nemotron|gemma).*:free$/, /:free$/], groq: [/gpt-oss-120b/, /llama.*70b/], mistral: [/^mistral-(medium|small)-latest/], cerebras: [/gpt-oss-120b/, /llama|qwen/] };
async function permis(j: string | null) {
  if (!j) return false;
  try { const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-penseur" }); return p.repository === DEPOT && p.ref === "refs/heads/main" && ["penseur.yml", "images-controle.yml", "reparateur.yml"].some((f) => p.job_workflow_ref === `${DEPOT}/.github/workflows/${f}@refs/heads/main`); } catch { return false; }
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await permis(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d: O = await req.json().catch(() => ({})), base = String(d.systeme ?? "").slice(0, 12000), demande = String(d.demande ?? "").slice(0, 60000), role = ["juger", "reparer"].includes(d.role) ? d.role : "inventer"; if (!base || !demande) return Response.json({ erreur: "vide" }, { status: 400 });
  // La mémoire de l'École : celui qui invente lit d'abord les leçons prouvées de la publicité. Une panne ici ne bloque pas le travail
  let savoir = ""; if (role === "inventer") { const { data: s } = await sb.rpc("ecole_savoir", { p_classes: [3, 9, 36, 37, 39, 67, 101, 103] }); if (s) savoir = "\n\nCe que notre École a appris (des conseils, jamais des faits à citer) :\n" + String(s).slice(0, 4000); }
  const systeme = base + savoir;
  const { data: C } = await sb.from("pilote_cerveaux").select("id,fournisseur,cle,modeles").eq("actif", true).in("fournisseur", Object.keys(BASES)); const essais: string[] = [];
  const fin = Date.now() + 130000; // le serveur coupe à 150 secondes : on répond avant
  // Celui qui juge n'est pas celui qui invente, quand il y en a deux
  const ordre = (C ?? []).sort((a: O, b: O) => (a.fournisseur === "gemini" ? -1 : b.fournisseur === "gemini" ? 1 : 0) * (role === "juger" ? -1 : 1));
  for (const c of ordre as O[]) {
    const l: string[] = c.modeles ?? [], M = [...new Set((GRATUITS[c.fournisseur] ?? []).flatMap((x) => l.filter((m) => x.test(m)).slice(0, 2)))].slice(0, 4); if (!M.length) continue;
    const { data: ok } = await sb.rpc("cerveau_compter", { p_id: c.id }); if (ok !== true) { essais.push(c.fournisseur + " : limite du jour"); continue; }
    for (const model of M) {
      const reste = fin - Date.now(); if (reste < 8000) { essais.push("temps écoulé"); break; }
      try {
        const r = await fetch(BASES[c.fournisseur] + "/chat/completions", { method: "POST", redirect: "error", signal: AbortSignal.timeout(Math.min(65000, reste)), headers: { Authorization: "Bearer " + c.cle, "Content-Type": "application/json" }, body: JSON.stringify({ model, temperature: role === "inventer" ? 1 : .2, max_tokens: 7000, messages: [{ role: "system", content: systeme }, { role: "user", content: demande }] }) });
        if (!r.ok) { essais.push(`${model} : ${r.status}`); await r.body?.cancel(); continue; }
        const t = String((await r.json()).choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, ""), a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z < a) { essais.push(model + " : sans réponse"); continue; }
        return Response.json({ modele: model, reponse: JSON.parse(t.slice(a, z + 1)) });
      } catch (e) { essais.push(`${model} : ${(e as Error).name}`); }
    }
  }
  return Response.json({ erreur: "aucun cerveau libre", essais }, { status: 503 });
});
