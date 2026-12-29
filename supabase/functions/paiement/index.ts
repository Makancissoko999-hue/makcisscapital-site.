// Paiement par carte, Apple Pay et Google Pay sur la page sécurisée de Stripe. MAKCISS ne voit jamais la carte.
// POST ?stripe : message officiel de Stripe, signature vérifiée. POST {jeton} ou {essai} : ouvre la page de paiement.
// POST {verifier} : appelé par la base (secret), prépare la réception des messages. Cette fonction ne retire et ne rembourse rien.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ICI = Deno.env.get("SUPABASE_URL") + "/functions/v1/paiement?stripe=", SITE = "https://makcisscapital.com";
type O = Record<string, any>;
const H = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store", "Content-Type": "application/json" };
const dire = (d: O, s = 200) => new Response(JSON.stringify(d), { status: s, headers: H });
const uuid = (x: unknown) => typeof x === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x) ? x : null;
async function coffre(m: string): Promise<O | null> { const { data } = await sb.rpc("stripe_secret", { p_mode: m }); return data ? JSON.parse(data) : null; }
async function stripe(cle: string, methode: string, chemin: string, corps: Record<string, string> = {}, unique?: string): Promise<O> {
  const r = await fetch("https://api.stripe.com/v1" + chemin, { method: methode, headers: { Authorization: "Bearer " + cle, "Content-Type": "application/x-www-form-urlencoded", ...(unique ? { "Idempotency-Key": unique } : {}) }, body: methode === "POST" ? new URLSearchParams(corps) : undefined, signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error("Stripe " + r.status + " " + String(d?.error?.code ?? d?.error?.type ?? "")); return d;
}
async function signe(brut: string, entete: string, secret: string) {
  const p = entete.split(",").map((x) => x.split("=")), t = p.find((x) => x[0] === "t")?.[1] ?? "", v = p.filter((x) => x[0] === "v1").map((x) => x[1] ?? "");
  if (!/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const s of v) if (/^[0-9a-f]{64}$/.test(s) && await crypto.subtle.verify("HMAC", k, Uint8Array.from(s.match(/../g)!, (h) => parseInt(h, 16)), new TextEncoder().encode(t + "." + brut))) return true;
  return false;
}
async function recevoir(req: Request, mode: string) {
  const brut = await req.text(), c = await coffre(mode); if (brut.length > 200000 || !c?.wh || !(await signe(brut, req.headers.get("stripe-signature") ?? "", c.wh))) return dire({ erreur: "signature" }, 400);
  const e = JSON.parse(brut), s = e.data?.object ?? {};
  if (e.livemode !== (mode === "reel")) return dire({ erreur: "mode" }, 400);
  if (!["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(e.type) || s.payment_status !== "paid") return dire({ ok: "ignore" });
  const { data, error } = await sb.rpc("stripe_confirmer", { p_evenement: e.id, p_transaction: String(s.payment_intent ?? s.id), p_ref: String(s.client_reference_id ?? ""), p_centimes: s.amount_total, p_devise: String(s.currency ?? ""), p_reel: e.livemode });
  if (error) { console.error("confirmer", error.message); return dire({ erreur: "base" }, 500); } // Stripe renverra le message
  return dire({ ok: data });
}
async function verifier(m: string) {
  const c = await coffre(m); if (!c) return dire({ erreur: "cle" }, 400);
  try {
    const w = await stripe(c.cle, "POST", "/webhook_endpoints", { url: ICI + m, "enabled_events[0]": "checkout.session.completed", "enabled_events[1]": "checkout.session.async_payment_succeeded", description: "MAKCISS CAPITAL" });
    if (c.wh_id) await stripe(c.cle, "DELETE", "/webhook_endpoints/" + c.wh_id).catch(() => null);
    await sb.rpc("stripe_note", { p_mode: m, p_ok: true, p_texte: "Clé acceptée par Stripe", p_secret: JSON.stringify({ cle: c.cle, wh: w.secret, wh_id: w.id }) }); return dire({ ok: true });
  } catch (e) { await sb.rpc("stripe_note", { p_mode: m, p_ok: false, p_texte: String((e as Error).message) }); return dire({ erreur: "refus" }, 502); }
}
async function ouvrir(b: O) {
  const jeton = uuid(b.jeton), essai = uuid(b.essai); if (!jeton && !essai) return dire({ erreur: "Demande incomplète" }, 400);
  const { data: p } = await sb.rpc("stripe_a_payer", { p_jeton: jeton, p_essai: essai }); if (!p) return dire({ erreur: "Le paiement par carte n’est pas ouvert pour cette réservation." }, 409);
  const c = await coffre(p.mode); if (!c?.wh) return dire({ erreur: "Le paiement par carte n’est pas encore prêt." }, 409);
  const retour = essai ? SITE + "/app.html?carte=retour#prive/carte" : SITE + "/" + (p.page ?? "reservation.html") + "?carte=retour#" + jeton;
  try {
    const s = await stripe(c.cle, "POST", "/checkout/sessions", { mode: "payment", client_reference_id: p.ref, "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": p.devise.toLowerCase(), "line_items[0][price_data][unit_amount]": String(p.centimes), "line_items[0][price_data][product_data][name]": String(p.titre).slice(0, 200), success_url: retour, cancel_url: essai ? SITE + "/app.html#prive/carte" : SITE + "/" + (p.page ?? "reservation.html") + "#" + jeton, expires_at: String(Math.floor(Date.now() / 600000) * 600 + 3600), ...(p.email ? { customer_email: p.email } : {}) }, p.ref + ":" + p.centimes + ":" + Math.floor(Date.now() / 600000));
    return /^https:\/\/checkout\.stripe\.com\//.test(s.url ?? "") ? dire({ url: s.url }) : dire({ erreur: "Réessayez dans un instant." }, 502);
  } catch (e) { console.error("ouvrir", (e as Error).message); return dire({ erreur: "La page de paiement ne s’ouvre pas. Réessayez dans un instant." }, 502); }
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  if (req.method !== "POST") return dire({ erreur: "méthode" }, 405);
  const m = new URL(req.url).searchParams.get("stripe"); if (m === "essai" || m === "reel") return recevoir(req, m);
  const b = await req.json().catch(() => ({})) as O;
  if (b.verifier === "essai" || b.verifier === "reel") {
    const { data } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
    return data?.valeur && req.headers.get("x-makciss-secret") === data.valeur ? verifier(b.verifier) : dire({ erreur: "refusé" }, 401);
  }
  return ouvrir(b);
});
