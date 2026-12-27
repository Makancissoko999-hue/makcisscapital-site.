// Connexion sans clé : le fondateur accepte chez OpenRouter, le code reçu devient une clé ici, puis la fonction « cerveaux » la range (elle vérifie le fondateur).
const CORS = { "Access-Control-Allow-Origin": "https://makcisscapital.com", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ erreur: "Méthode refusée" }, 405);
  const d = await req.json().catch(() => ({})), code = String(d.code ?? ""), secret = String(d.secret ?? "");
  if (!/^[\w.~-]{8,300}$/.test(code) || !/^[\w.~-]{43,128}$/.test(secret)) return rep({ erreur: "Connexion expirée. Recommencez." }, 400);
  const tete = { Authorization: req.headers.get("authorization") ?? "", apikey: req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY")!, "Content-Type": "application/json" };
  const F = Deno.env.get("SUPABASE_URL") + "/functions/v1/cerveaux", ranger = (corps: unknown) => fetch(F, { method: "POST", headers: tete, body: JSON.stringify(corps), signal: AbortSignal.timeout(70000) });
  const qui = await ranger({ action: "verifier" }); await qui.body?.cancel(); if (qui.status === 401 || qui.status === 403) return rep({ erreur: "Réservé au fondateur, avec la double protection." }, 403);
  try {
    const r = await fetch("https://openrouter.ai/api/v1/auth/keys", { method: "POST", redirect: "error", signal: AbortSignal.timeout(20000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, code_verifier: secret, code_challenge_method: "S256" }) });
    const cle = (await r.json().catch(() => ({}))).key; if (!r.ok || !cle) return rep({ erreur: "Connexion refusée ou expirée. Recommencez." }, 400);
    const x = await ranger({ action: "brancher", fournisseur: "openrouter", cle }); return rep(await x.json().catch(() => ({ erreur: "Réessayez." })), x.status);
  } catch { return rep({ erreur: "La connexion n’a pas répondu. Recommencez." }, 502); }
});
