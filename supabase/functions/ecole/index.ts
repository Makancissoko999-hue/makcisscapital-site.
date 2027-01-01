// Porte de l'École des agents : donne une leçon à préparer ou un élève à faire travailler, reçoit le résultat,
// et sert le Bibliothécaire (choisir de vrais sujets, ranger une vraie leçon). Aucune règle d'écriture n'est exposée au public :
// seul ce programme écrit, et seulement après avoir vérifié la signature GitHub (OIDC), le dépôt, la branche et le fichier exact.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks")), DEPOT = "Makancissoko999-hue/makcisscapital-site.";
async function verifie(j: string | null): Promise<boolean> {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-ecole" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/ecole.yml@refs/heads/main" && ["schedule", "workflow_dispatch", "push"].includes(String(p.event_name));
  } catch { return false; }
}
const rep = (d: unknown, e: { message: string } | null) => e ? Response.json({ erreur: e.message }, { status: 500 }) : Response.json({ donnee: d });
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  const d = await req.json().catch(() => ({}));
  if (d.action === "prendre") { const { data, error } = await sb.rpc("ecole_prendre"); return rep(data, error); }
  if (d.action === "lecon") { const { data, error } = await sb.rpc("ecole_rendre_lecon", { p_id: d.id, p_utile: d.utile === true, p_branches: Array.isArray(d.branches) ? d.branches.map(Number).filter(Number.isInteger) : [], p_titre: String(d.titre ?? ""), p_contenu: String(d.contenu ?? ""), p_questions: Array.isArray(d.questions) ? d.questions : [] }); return rep(data, error); }
  if (d.action === "eleve") { const { data, error } = await sb.rpc("ecole_rendre_eleve", { p_examen: d.examen, p_lecon: d.lecon ?? null, p_note: String(d.note ?? ""), p_reponses: d.reponses && typeof d.reponses === "object" ? d.reponses : {} }); return rep(data, error); }
  // --- Inspecteurs : la base choisit la leçon et l'inspecteur ; l'avis revient, la base décide ---
  if (d.action === "a_controler") { const { data, error } = await sb.rpc("ecole_a_controler"); return rep(data, error); }
  if (d.action === "controle") { const { data, error } = await sb.rpc("ecole_controle_rendre", { p_id: Number(d.id), p_avis: d.avis === true, p_choix: Number.isInteger(d.choix) ? d.choix : null, p_raison: String(d.raison ?? "").slice(0, 300) }); return rep(data, error); }
  // --- Bibliothécaire : la base donne la recherche de la classe la plus pauvre, puis range plusieurs textes d'un coup ---
  if (d.action === "a_lire") { const { data, error } = await sb.rpc("ecole_a_lire"); return rep(data, error); }
  if (d.action === "ranger_lot") { const { data, error } = await sb.rpc("ecole_ranger", { p_source: Number(d.source), p_lus: Math.min(Math.max(Number(d.lus) || 0, 0), 20), p_textes: (Array.isArray(d.textes) ? d.textes : []).slice(0, 40) }); return rep(data, error); }
  // --- Bibliothécaire : choisir les sujets à chercher, branches les plus pauvres en leçons d'abord ---
  if (d.action === "sources") {
    const n = Math.min(Math.max(Number(d.n) || 20, 1), 40);
    const { data: libres, error: e1 } = await sb.from("ecole_sources").select("id,branche,recherche").eq("finie", false).limit(400);
    if (e1) return rep(null, e1);
    const { data: faites, error: e2 } = await sb.from("prive_academie").select("ecole_branche").eq("theme", "Bibliothèque");
    if (e2) return rep(null, e2);
    const compte = new Map<number, number>();
    for (const r of faites ?? []) compte.set(r.ecole_branche, (compte.get(r.ecole_branche) || 0) + 1);
    const tri = (libres ?? []).sort((a, b) => (compte.get(a.branche) || 0) - (compte.get(b.branche) || 0) || Math.random() - 0.5);
    return rep(tri.slice(0, n), null);
  }
  // --- Bibliothécaire : les branches les plus pauvres en leçons d'abord (pour ne jamais manquer, chercher sans fin) ---
  if (d.action === "branches_pauvres") {
    const n = Math.min(Math.max(Number(d.n) || 12, 1), 100);
    const { data: branches, error: e1 } = await sb.from("ecole_branches").select("id,nom,sujet");
    if (e1) return rep(null, e1);
    const { data: faites, error: e2 } = await sb.from("prive_academie").select("ecole_branche").eq("theme", "Bibliothèque");
    if (e2) return rep(null, e2);
    const compte = new Map<number, number>();
    for (const r of faites ?? []) compte.set(r.ecole_branche, (compte.get(r.ecole_branche) || 0) + 1);
    const tri = (branches ?? []).map((b) => ({ id: b.id, nom: b.nom, sujet: b.sujet, deja: compte.get(b.id) || 0 }))
      .sort((a, b) => a.deja - b.deja || Math.random() - 0.5);
    return rep(tri.slice(0, n), null);
  }
  // --- Bibliothécaire : ranger une vraie leçon (règle anti-doublon : une source = un article unique) ---
  if (d.action === "ranger") {
    const branche = Number(d.branche), lien = String(d.lien ?? ""), contenu = String(d.contenu ?? "");
    let range = false;
    if (lien.length > 5 && contenu.length >= 180) {
      const { error } = await sb.from("prive_academie").insert({
        theme: "Bibliothèque", titre: String(d.titre ?? "").slice(0, 190), contenu, source: lien, auteur: "Bibliothécaire",
        ecole_branche: Number.isInteger(branche) && branche >= 1 && branche <= 100 ? branche : null,
      });
      if (error && String(error.code) !== "23505" && !String(error.message).toLowerCase().includes("duplicate")) return rep(null, error);
      range = !error;
    }
    if (d.source_id != null) await sb.from("ecole_sources").update({ finie: true, vu_le: new Date().toISOString() }).eq("id", d.source_id);
    return rep({ range }, null);
  }
  return new Response("Action inconnue", { status: 400 });
});
