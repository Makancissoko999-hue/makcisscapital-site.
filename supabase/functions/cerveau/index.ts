// Porte du Cerveau : donne à l'Agent Juge les produits à contrôler et reçoit ses avis.
// Aucune clé partagée : GitHub signe l'identité du programme (OIDC). On vérifie la signature, le dépôt, la branche et le fichier exact.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const DEPOT = "Makancissoko999-hue/makcisscapital-site.";
type O = Record<string, any>;
async function verifie(j: string | null): Promise<boolean> {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-cerveau" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/cerveau.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "push"].includes(String(p.event_name));
  } catch { return false; }
}
function texteSimple(h: string, max = 1500) {
  const t = h.replace(/<img[^>]*>/gi, " ").replace(/<\/(p|li|div|h\d)>|<br\s*\/?>/gi, ". ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&amp;|&[a-z]+;/g, " ").replace(/[\s\u200b]+/g, " ").replace(/(\s*[.:]\s*){2,}/g, ". ").trim();
  let r = ""; for (const p of t.split(/(?<=[.!])\s+/)) { if (/(best|perfect|100%|guarantee|professional|gift|tested|premium|unique|warranty|satisf|contact us|refund|dhl|amazon|perfekt|garantie|geschenk)/i.test(p) || p.length < 12) continue; if (r.length + p.length > max) break; r += (r ? " " : "") + p; } return r;
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const { data: ok } = await sb.rpc("agents_autorises"); if (ok !== true) return Response.json({ produits: [], arret: true });
  const d = await req.json().catch(() => ({}));
  if (d.rendre) {
    if (!/^[A-Za-z0-9-]{5,60}$/.test(String(d.rendre)) || !["oui", "non", "attente"].includes(d.avis?.verdict)) return new Response("Avis illisible", { status: 400 });
    const { data, error } = await sb.rpc("cj_juger", { p_pid: String(d.rendre), p_avis: d.avis }); return error ? Response.json({ erreur: error.message }, { status: 500 }) : Response.json({ note: data });
  }
  const { data: garde } = await sb.rpc("cj_secret", { p_nom: "cj_jeton" }); if (!garde) return Response.json({ produits: [] });
  // Plusieurs Juges à la fois : chaque produit est réservé à un seul
  const jeton = JSON.parse(garde).jeton, { data: file } = await sb.rpc("cj_reserver_a_juger", { p_max: Math.min(Number(d.prendre) || 2, 6) }), produits: O[] = [];
  for (const p of file ?? []) {
    const x: O = { pid: p.pid, titre: p.titre_original, variante: p.variante, photos: p.photos, texte: "" };
    try {
      const r = await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/query?pid=" + encodeURIComponent(p.pid) + "&countryCode=" + p.entrepot, { headers: { "CJ-Access-Token": jeton }, signal: AbortSignal.timeout(20000) }), c = await r.json();
      if (c.result === true && c.data) x.texte = texteSimple(String(c.data.description ?? "")); else x.erreur = "CJ " + (c.code ?? r.status) + " : " + String(c.message ?? "").slice(0, 100);
    } catch { x.erreur = "lecture ratée"; }
    produits.push(x); await new Promise((k) => setTimeout(k, 1200)); // CJ : une demande par seconde
  }
  return Response.json({ produits });
});
