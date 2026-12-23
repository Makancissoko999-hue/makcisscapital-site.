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

// Traduction automatique de l'interface et des contenus (espagnol, anglais) pour tout le monde.
// Chaque texte n'est traduit qu'une seule fois : la traduction est gardée pour toujours dans le KV.
// Plafond quotidien de nouveaux textes pour rester dans la ration gratuite.
const NOUVEAUX_PAR_JOUR = 1200;
async function empreinte(t) {
  const h = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function apiTraduirePublic(req, env, ecrire, cors) {
  const entetes = { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405, headers: cors });
  const c = await req.json().catch(() => ({}));
  const code = c.langue === "es" || c.langue === "en" ? c.langue : null;
  if (!code) return new Response(JSON.stringify({ erreur: "Langue inconnue" }), { status: 400, headers: entetes });
  const textes = [...new Set((Array.isArray(c.textes) ? c.textes : []).map((t) => String(t).replace(/\s+/g, " ").trim()).filter((t) => t.length > 1 && t.length <= 240))].slice(0, 40);
  const resultat = {}, manquants = [];
  for (const t of textes) {
    const cle = "tr1:" + code + ":" + await empreinte(t);
    const v = await env.EXEMPLES.get(cle);
    if (v != null) resultat[t] = v; else manquants.push([t, cle]);
  }
  if (manquants.length) {
    const jour = "tr1:jour:" + new Date().toISOString().slice(0, 10);
    const faits = Number(await env.EXEMPLES.get(jour) || 0);
    if (faits < NOUVEAUX_PAR_JOUR) {
      const lot = manquants.slice(0, 25), langue = code === "es" ? "espagnol" : "anglais";
      try {
        const t = await ecrire(env,
          `Tu traduis l'interface et les contenus d'une application de commerce (MAKCISS CAPITAL) du français vers l'${langue}, de façon simple, naturelle et exacte. ` +
          "Tu gardes tels quels : les noms propres, les marques, MAKCISS, MAKCISS TV, les nombres, les prix, les devises, les emojis et la ponctuation. Tu ne rajoutes rien. Si un texte n'est pas en français, tu le recopies tel quel.",
          `Traduis chaque élément. Réponds uniquement par un tableau JSON de ${lot.length} chaînes, dans le même ordre.\n` + JSON.stringify(lot.map((x) => x[0])), 2200);
        const out = JSON.parse(t.slice(t.indexOf("["), t.lastIndexOf("]") + 1));
        if (Array.isArray(out) && out.length === lot.length) {
          for (let i = 0; i < lot.length; i++) {
            const tr = String(out[i] || "").slice(0, 400);
            if (!tr) continue;
            resultat[lot[i][0]] = tr;
            await env.EXEMPLES.put(lot[i][1], tr);
          }
          await env.EXEMPLES.put(jour, String(faits + lot.length), { expirationTtl: 3 * 86400 });
        }
      } catch (e) { /* ration épuisée ou réponse illisible : on renvoie ce qui est déjà connu */ }
    }
  }
  return new Response(JSON.stringify({ traductions: resultat }), { headers: entetes });
}
