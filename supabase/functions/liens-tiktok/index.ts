// Retrouve le numéro du produit derrière un lien partagé par TikTok. Réservé au fondateur. Il lit seulement l'adresse d'arrivée, jamais la page.
import { createClient } from "npm:@supabase/supabase-js@2";
const H = { "Access-Control-Allow-Origin": "https://makcisscapital.com", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" };
const dire = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: H });
const chezTikTok = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" && (x.hostname === "tiktok.com" || x.hostname.endsWith(".tiktok.com")) && !x.port ? x : null; } catch { return null; } };
const numero = (u: string) => { let d = u; try { d = decodeURIComponent(u); } catch { /* adresse brute */ } return d.match(/(?:product|pdp)\/(?:[^\/?#]+\/)?(\d{17,20})/i)?.[1] ?? d.match(/product_?id["=:%\s]+(\d{17,20})/i)?.[1] ?? null; };
async function suivre(lien: string) {
  let u = chezTikTok(lien);
  for (let i = 0; u && i < 4; i++) {
    const n = numero(u.href); if (n) return { lien, produit: n };
    const r = await fetch(u.href, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148" } }).catch(() => null);
    const loc = r?.headers.get("location") ?? ""; await r?.body?.cancel(); if (!loc) break;
    const m = numero(loc); if (m) return { lien, produit: m };
    if (/showcase/i.test(loc)) return { lien, vitrine: true };
    let suite = ""; try { suite = new URL(loc, u.href).href; } catch { break; } u = chezTikTok(suite);
  }
  return { lien, inconnu: true };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  if (req.method !== "POST") return dire({ erreur: "méthode" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: ok } = await sb.rpc("est_fondateur"); if (ok !== true) return dire({ erreur: "Réservé au fondateur" }, 403);
  const b = await req.json().catch(() => ({})), liens = (Array.isArray(b.liens) ? b.liens : []).filter((x: unknown) => typeof x === "string" && x.length < 1500 && chezTikTok(x)).slice(0, 60), sortie: unknown[] = [];
  for (let i = 0; i < liens.length; i += 6) sortie.push(...await Promise.all(liens.slice(i, i + 6).map(suivre)));
  return dire({ liens: sortie });
});
