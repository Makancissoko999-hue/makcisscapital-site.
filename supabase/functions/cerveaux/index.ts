// Cerveaux de « Mon IA » : les IA (gratuites ou payantes) que le fondateur branche. Sa clé entre ici et ne ressort jamais.
// Chaque appel vérifie le fondateur et sa double protection avec SA connexion. Adresses fixes : aucune autre n'est appelée.
import { createClient } from "npm:@supabase/supabase-js@2";
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
type O = Record<string, any>;
const BASES: Record<string, string> = { gemini: "https://generativelanguage.googleapis.com/v1beta/openai", groq: "https://api.groq.com/openai/v1", openrouter: "https://openrouter.ai/api/v1", mistral: "https://api.mistral.ai/v1", cerebras: "https://api.cerebras.ai/v1", huggingface: "https://router.huggingface.co/v1", openai: "https://api.openai.com/v1", anthropic: "https://api.anthropic.com/v1", xai: "https://api.x.ai/v1", deepseek: "https://api.deepseek.com/v1", perplexity: "https://api.perplexity.ai", together: "https://api.together.xyz/v1", tavily: "https://api.tavily.com" };
const PAYANTS = ["openai", "anthropic", "xai", "deepseek", "perplexity", "together"];
const PREFERE: Record<string, RegExp[]> = { gemini: [/^gemini-[\d.]+-flash$/, /flash/], groq: [/gpt-oss-120b/, /llama.*70b/, /qwen|llama/], openrouter: [/coder.*:free$/, /(deepseek|qwen|gpt-oss|glm).*:free$/, /:free$/], mistral: [/^devstral.*latest/, /^mistral-(medium|small)-latest/], cerebras: [/gpt-oss-120b/, /qwen.*coder|glm/, /llama|qwen/], huggingface: [/gpt-oss-120b/, /coder/i, /deepseek|qwen/i], openai: [/^gpt-[\d.]+-mini$/, /^gpt-[\d.]+$/, /^gpt/], anthropic: [/sonnet/, /haiku/], xai: [/^grok-[\d.-]+$/, /grok/], deepseek: [/^deepseek-chat$/], together: [/coder/i, /llama.*70b/i] };
// Le modèle choisi demande du crédit ? Un modèle gratuit de la même maison répond à sa place.
const REPLI: Record<string, RegExp[]> = { gemini: [/^gemini-flash-latest$/, /^gemini-2\.5-flash$/, /^gemini-flash-lite-latest$/], openrouter: [/glm.*:free$/, /nemotron-3-ultra.*:free$/, /gemma-4-31b.*:free$/], huggingface: [/gpt-oss-120b/], groq: [/gpt-oss-120b/, /llama/] };
const CORS = { "Access-Control-Allow-Origin": "https://makcisscapital.com", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (d: O, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
function phrase(status: number, corps = ""): string {
  if (status === 400 && /credit|billing|balance/i.test(corps)) return "Ce compte n’a pas de crédit : ajoutez-en sur son site.";
  if (status === 429 && /insufficient_quota|billing|credit/i.test(corps)) return "Ce compte n’a pas de crédit, ou sa ration est finie.";
  return status === 401 || status === 403 ? "Cette clé n’est pas acceptée." : status === 429 ? "Ration ou crédit fini pour le moment." : status === 402 ? "Ce modèle demande du crédit : choisissez-en un autre ou ajoutez du crédit." : status === 404 ? "Ce modèle n’existe plus : choisissez-en un autre." : "Cette IA ne répond pas (" + status + ").";
}
const tete = (f: string, cle: string): Record<string, string> => ({ Authorization: "Bearer " + cle, "Content-Type": "application/json", ...(f === "anthropic" ? { "x-api-key": cle, "anthropic-version": "2023-06-01" } : {}) });
async function modeles(f: string, cle: string): Promise<string[]> {
  if (f === "perplexity") return ["sonar", "sonar-pro", "sonar-reasoning-pro"]; if (f === "tavily") return ["recherche"];
  const r = await fetch(BASES[f] + "/models" + (f === "anthropic" ? "?limit=100" : ""), { headers: tete(f, cle), redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(phrase(r.status === 400 ? 401 : r.status));
  const j = await r.json(), l: string[] = (Array.isArray(j) ? j : j.data ?? []).map((m: O) => String(m.id).replace(/^models\//, ""));
  return l.filter((m) => m.length < 120 && !/embed|whisper|tts|image|imagen|banana|lyria|genie|dall|sora|veo|audio|guard|moderation|ocr|live|aqa|voxtral|robotics|computer|realtime|transcribe|babbage|davinci|instruct-0|flux|rerank/i.test(m)).sort((a, b) => Number(b.endsWith(":free")) - Number(a.endsWith(":free"))).slice(0, 120);
}
async function chercher(cle: string, mot: string): Promise<O[]> {
  const r = await fetch(BASES.tavily + "/search", { method: "POST", redirect: "error", signal: AbortSignal.timeout(20000), headers: tete("tavily", cle), body: JSON.stringify({ query: mot.slice(0, 380), max_results: 6 }) });
  if (!r.ok) throw new Error(phrase(r.status));
  return ((await r.json()).results ?? []).map((x: O) => ({ titre: x.title, adresse: x.url, texte: String(x.content ?? "").slice(0, 1200) }));
}
async function parler(c: O, systeme: string, demande: string, max: number): Promise<string> {
  if (c.fournisseur === "tavily") { await chercher(c.cle, demande); return "ok"; }
  const r = await fetch(BASES[c.fournisseur] + "/chat/completions", { method: "POST", redirect: "error", signal: AbortSignal.timeout(c.temps ?? 40000), headers: tete(c.fournisseur, c.cle), body: JSON.stringify({ model: c.modele, [c.fournisseur === "openai" ? "max_completion_tokens" : "max_tokens"]: max, messages: [{ role: "system", content: systeme }, { role: "user", content: demande }] }) });
  if (!r.ok) throw new Error(phrase(r.status, (await r.text().catch(() => "")).slice(0, 2000)));
  const t = String((await r.json()).choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  if (!t) throw new Error("Réponse vide."); return t;
}
const clair = (e: unknown) => { const m = String((e as Error)?.message ?? ""); return /^(Cette|Ration|Ce |Réponse|Limite)/.test(m) ? m : "Cette IA est trop lente ou ne répond pas."; };
async function avecRepli(c: O, systeme: string, demande: string, max: number): Promise<[string, string | null]> {
  try { return [await parler(c, systeme, demande, max), null]; }
  catch (e) {
    if (!/crédit|n’existe plus|\(400\)/.test(clair(e))) throw e;
    const l: string[] = c.modeles ?? [], essais = [...new Set((REPLI[c.fournisseur] ?? []).map((x) => l.find((m) => x.test(m))).filter((m): m is string => !!m && m !== c.modele))];
    for (const modele of essais) { try { return [await parler({ ...c, modele, temps: 20000 }, systeme, demande, max), "Ce modèle demande du crédit. En attendant, " + modele + " répond, gratuitement."]; } catch { /* au suivant */ } }
    throw e;
  }
}
async function compter(c: O) { const { data: ok } = await sb.rpc("cerveau_compter", { p_id: c.id }); if (ok !== true) throw new Error("Limite du jour atteinte."); }
async function noter(c: O, erreur: string | null) { if ((c.erreur ?? null) !== erreur) await sb.from("pilote_cerveaux").update({ erreur }).eq("id", c.id); }
async function demanderA(c: O, systeme: string, demande: string, max: number): Promise<string> {
  try { await compter(c); const [t, note] = await avecRepli(c, systeme, demande, max); await noter(c, note); return t; }
  catch (e) { await noter(c, clair(e)); throw e; }
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ erreur: "Méthode refusée" }, 405);
  const lui = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("authorization") ?? "" } } });
  const jeton = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const [{ error: non }, { data: u }] = await Promise.all([lui.rpc("cerveaux_lister"), sb.auth.getUser(jeton)]);
  if (non || !u?.user) return rep({ erreur: "Réservé au fondateur, avec la double protection." }, 403);
  const moi = u.user.id, d: O = await req.json().catch(() => ({}));
  if (d.action === "brancher") {
    const f = String(d.fournisseur), cle = String(d.cle ?? "").trim();
    if (!Object.hasOwn(BASES, f) || !/^[\x21-\x7e]{10,400}$/.test(cle)) return rep({ erreur: "Vérifiez l’IA choisie et la clé." }, 400);
    try {
      const l = await modeles(f, cle); if (!l.length) return rep({ erreur: "Aucun modèle trouvé avec cette clé." }, 400);
      const modele = (PREFERE[f] ?? []).map((x) => l.filter((m) => x.test(m)).sort().pop()).find(Boolean) ?? l[0];
      let erreur: string | null = null; try { erreur = (await avecRepli({ fournisseur: f, cle, modele, modeles: l }, "Réponds par un mot.", "Dis bonjour.", 400))[1]; } catch (e) { erreur = clair(e); if (erreur === "Cette clé n’est pas acceptée.") return rep({ erreur }, 400); }
      const { error } = await sb.from("pilote_cerveaux").upsert({ proprietaire_id: moi, fournisseur: f, cle, modele, modeles: l, actif: true, erreur, max_jour: PAYANTS.includes(f) ? 30 : 200 }, { onConflict: "proprietaire_id,fournisseur" });
      if (error) return rep({ erreur: "La clé n’a pas pu être rangée. Réessayez." }, 500);
      return rep({ ok: true, modele, erreur });
    } catch (e) { return rep({ erreur: clair(e) }, 400); }
  }
  const { data } = await sb.from("pilote_cerveaux").select("*").eq("proprietaire_id", moi).eq("actif", true).order("cree_le");
  const tous: O[] = data ?? [], enPanne = (c: O) => c.erreur && !/gratuitement/.test(c.erreur), rang = (c: O) => (c.principal ? 0 : 10) + (enPanne(c) ? 15 : 0) + (PAYANTS.includes(c.fournisseur) ? 2 : 0), l = tous.filter((c) => c.fournisseur !== "tavily").sort((a, b) => rang(a) - rang(b));
  if (d.action === "ecrire") {
    const debut = Date.now();
    for (const c of l) {
      if (Date.now() - debut > 40000) break;
      try { return rep({ texte: await demanderA(c, String(d.systeme ?? "").slice(0, 20000), String(d.demande ?? "").slice(0, 90000), 4000), cerveau: c.fournisseur }); } catch { /* au suivant */ }
    }
    return rep({ aucun: true });
  }
  // Plusieurs cerveaux réfléchissent à la même question, en même temps
  if (d.action === "avis") {
    const r = await Promise.all(l.slice(0, 4).map((c) => demanderA(c, "Tu es un expert. Réponds en français simple, avec des faits, sans inventer.", String(d.demande ?? "").slice(0, 6000), 1500).then((texte) => ({ cerveau: c.fournisseur, texte: texte.slice(0, 3500) })).catch(() => null)));
    return rep({ avis: r.filter(Boolean) });
  }
  if (d.action === "web") {
    const c = tous.find((x) => x.fournisseur === "tavily"); if (!c) return rep({ aucun: true });
    try { await compter(c); const resultats = await chercher(c.cle, String(d.demande ?? "")); await noter(c, null); return rep({ resultats }); } catch (e) { await noter(c, clair(e)); return rep({ aucun: true }); }
  }
  return rep({ erreur: "Demande inconnue" }, 400);
});
