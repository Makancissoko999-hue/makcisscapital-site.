// Traduction groupée pour nos agents : jusqu'à 30 textes courts en un seul appel à l'IA (économe en ration gratuite).
// Seuls nos agents peuvent l'appeler : la base vérifie leur secret, le moteur ne le connaît pas.
const LANGUES = { fr: "français", es: "espagnol", en: "anglais", ar: "arabe", pt: "portugais", wo: "wolof", bm: "bambara" };
export async function apiTraduireLot(req, env, sb, cle, ecrire) {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const c = await req.json().catch(() => ({}));
  const v = await fetch(sb + "/rest/v1/rpc/secret_agents_valide", { method: "POST", headers: { apikey: cle, Authorization: "Bearer " + cle, "Content-Type": "application/json" },
    body: JSON.stringify({ p_secret: String(c.secret || "") }) });
  if (!v.ok || (await v.json()) !== true) return new Response(JSON.stringify({ erreur: "Refusé" }), { status: 403 });
  const textes = (Array.isArray(c.textes) ? c.textes : []).slice(0, 30).map((t) => String(t).slice(0, 300));
  const langue = LANGUES[c.langue] || "français";
  if (!textes.length) return Response.json({ traductions: [] });
  const t = await ecrire(env, `Tu traduis des titres d'appels d'offres et d'actualités du commerce en ${langue} simple et exact. Tu gardes les noms propres, les nombres et les références. Tu ne rajoutes rien.`,
    `Traduis chaque élément en ${langue}. Réponds uniquement par un tableau JSON de ${textes.length} chaînes, dans le même ordre.\n` + JSON.stringify(textes), 1800);
  let out = [];
  try { out = JSON.parse(t.slice(t.indexOf("["), t.lastIndexOf("]") + 1)); } catch (e) { out = []; }
  if (!Array.isArray(out) || out.length !== textes.length) return Response.json({ erreur: "Traduction incomplète", traductions: [] }, { status: 502 });
  return Response.json({ traductions: out.map((x) => String(x).slice(0, 400)) });
}
