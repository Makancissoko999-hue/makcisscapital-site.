// Connexion sans clé : le fondateur accepte chez OpenRouter, le code reçu devient une clé ici, puis la fonction « cerveaux » la range (elle vérifie le fondateur).
// « ia » : l'IA qu'il a touchée (Gemini, ChatGPT…). On choisit son modèle, gratuit s'il existe.
import { createClient } from "npm:@supabase/supabase-js@2";
const CORS = { "Access-Control-Allow-Origin": "https://makcisscapital.com", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const DE: Record<string, [string, RegExp]> = { gemini: ["google/", /gemini.*flash/], openai: ["openai/", /gpt-[\d.]+-mini$/], anthropic: ["anthropic/", /sonnet/], xai: ["x-ai/", /grok/], deepseek: ["deepseek/", /chat|v\d/], mistral: ["mistralai/", /devstral|medium|small/], perplexity: ["perplexity/", /sonar$/] };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ erreur: "Méthode refusée" }, 405);
  const d = await req.json().catch(() => ({})), code = String(d.code ?? ""), secret = String(d.secret ?? ""), ia = String(d.ia ?? "");
  const deja = d.action === "choisir";
  if (!deja && (!/^[\w.~-]{8,300}$/.test(code) || !/^[\w.~-]{43,128}$/.test(secret))) return rep({ erreur: "Connexion expirée. Recommencez." }, 400);
  const auth = req.headers.get("authorization") ?? "", U = Deno.env.get("SUPABASE_URL")!, tete = { Authorization: auth, apikey: req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY")!, "Content-Type": "application/json" };
  const ranger = (corps: unknown) => fetch(U + "/functions/v1/cerveaux", { method: "POST", headers: tete, body: JSON.stringify(corps), signal: AbortSignal.timeout(70000) });
  const qui = await ranger({ action: "verifier" }); await qui.body?.cancel(); if (qui.status !== 400) return rep({ erreur: "Réservé au fondateur, avec la double protection." }, 403);
  try {
    let fin: Record<string, unknown> = { ok: true };
    if (!deja) {
      const r = await fetch("https://openrouter.ai/api/v1/auth/keys", { method: "POST", redirect: "error", signal: AbortSignal.timeout(20000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, code_verifier: secret, code_challenge_method: "S256" }) });
      const cle = (await r.json().catch(() => ({}))).key; if (!r.ok || !cle) return rep({ erreur: "Connexion refusée ou expirée. Recommencez." }, 400);
      const x = await ranger({ action: "brancher", fournisseur: "openrouter", cle }); fin = await x.json().catch(() => ({ erreur: "Réessayez." })); if (!x.ok) return rep(fin, x.status);
    }
    if (Object.hasOwn(DE, ia)) {
      const [debut, gout] = DE[ia], sb = createClient(U, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }), { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
      const l = ((await (await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(15000) })).json()).data ?? []).filter((m: any) => /text/.test(m.architecture?.output_modalities?.join() ?? "text") && !/image|audio|embed|guard/i.test(m.id)).sort((a: any, b: any) => (b.created ?? 0) - (a.created ?? 0)).map((m: any) => String(m.id));
      const siens = l.filter((m: string) => m.startsWith(debut)), modele = siens.find((m: string) => m.endsWith(":free")) ?? siens.find((m: string) => gout.test(m)) ?? siens[0];
      if (!u?.user || !modele) return rep({ ...fin, erreur: "cette IA n’est pas disponible, une autre est choisie" });
      const gratuits = l.filter((m: string) => m.endsWith(":free"));
      const { data: fait, error } = await sb.from("pilote_cerveaux").update({ modele, modeles: [...new Set([modele, ...gratuits, ...siens, ...l])].slice(0, 400), erreur: null, actif: true }).eq("proprietaire_id", u.user.id).eq("fournisseur", "openrouter").select("id");
      if (error || !fait?.length) return rep({ erreur: "Connectez-vous d’abord." }, 400);
      fin = { ok: true, modele, gratuit: modele.endsWith(":free") };
    }
    return rep(fin);
  } catch { return rep({ erreur: "La connexion n’a pas répondu. Recommencez." }, 502); }
});
