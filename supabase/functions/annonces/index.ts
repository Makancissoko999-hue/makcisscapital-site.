// Agent Annonces : le calendrier (data/videos-pro.json) dit quels sujets partent chaque jour ; chaque sujet sort en
// trois vidéos (français, espagnol, anglais) publiées en même temps
// sur TikTok, Facebook, Instagram et Telegram. Une seule langue par publication. Il n'écrit à personne et ne dépense rien.
// Appelé par GitHub seulement (identité OIDC signée : dépôt, branche et fichier exacts).
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLES = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const DEPOT = "Makancissoko999-hue/makcisscapital-site.", SITE = "https://makcisscapital.com/", G = "https://graph.facebook.com/v25.0";
const LANGUES = ["fr", "es", "en"] as const;
const APPEL = { fr: "Inscription", es: "Registro", en: "Sign up" };
type O = Record<string, any>;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function verifie(j: string | null): Promise<boolean> {
  if (!j) return false;
  try {
    const { payload: p } = await jwtVerify(j, CLES, { issuer: "https://token.actions.githubusercontent.com", audience: "makciss-annonces" });
    return p.repository === DEPOT && p.ref === "refs/heads/main" && p.job_workflow_ref === DEPOT + "/.github/workflows/annonces.yml@refs/heads/main" && ["schedule", "workflow_dispatch"].includes(String(p.event_name));
  } catch { return false; }
}
async function secret(nom: string): Promise<O | null> { const { data } = await sb.rpc("diffuseur_secret", { p_nom: nom }); return data ? JSON.parse(data) : null; }
async function graph(chemin: string, corps: O, methode = "GET"): Promise<O> {
  const p = new URLSearchParams(Object.entries(corps).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
  const r = await fetch(G + chemin + (methode === "GET" ? "?" + p : ""), { method: methode, ...(methode === "POST" ? { body: p } : {}), signal: AbortSignal.timeout(60000) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.error) throw Object.assign(new Error(String(d?.error?.message ?? "Facebook ne répond pas").slice(0, 200)), { sur: !!d?.error && r.status < 500 });
  return d;
}
async function facebook(page: O, video: string, titre: string, texte: string): Promise<string> {
  return (await graph("/" + page.id + "/videos", { file_url: video, title: titre, description: texte, access_token: page.jeton }, "POST")).id;
}
async function instagram(page: O, video: string, texte: string): Promise<string> {
  const c = await graph("/" + page.ig + "/media", { media_type: "REELS", video_url: video, caption: texte, access_token: page.jeton }, "POST");
  for (let i = 0; ; i++) {
    const s = await graph("/" + c.id, { fields: "status_code", access_token: page.jeton });
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || i >= 29) throw Object.assign(new Error("Instagram n’a pas accepté la vidéo"), { sur: true });
    await pause(3000);
  }
  return (await graph("/" + page.ig + "/media_publish", { creation_id: c.id, access_token: page.jeton }, "POST")).id;
}
// Une publication Meta : une ligne au registre, jamais deux fois la même vidéo le même jour (sauf refus clair)
async function meta(reseau: "facebook" | "instagram", image: string, lien: string, texte: string, jour: string, envoyer: () => Promise<string>): Promise<O> {
  const { data: deja } = await sb.from("diffusions").select("id,statut").eq("reseau", reseau).eq("genre", "annonce").eq("image", image).gte("cree_le", jour).neq("statut", "refusee").limit(1);
  if (deja?.length) return { id: deja[0].id, etat: "déjà fait" };
  const { data: l, error } = await sb.from("diffusions").insert({ reseau, genre: "annonce", image, lien, texte, statut: "en_envoi" }).select("id").single();
  if (error) return { etat: "erreur", erreur: "registre : " + error.message };
  try {
    const post = await envoyer();
    await sb.from("diffusions").update({ statut: "publiee", post, publie_le: new Date().toISOString() }).eq("id", l.id);
    return { id: l.id, etat: "publiée" };
  } catch (e) {
    const f = e as Error & { sur?: boolean }, erreur = f.message.slice(0, 220);
    await sb.from("diffusions").update({ statut: f.sur ? "refusee" : "incertaine", erreur }).eq("id", l.id);
    return { id: l.id, etat: "erreur", erreur };
  }
}
async function telegram(t: O, ligne: string, video: string, texte: string): Promise<O> {
  // Même vidéo déjà sur Telegram aujourd'hui (même si Facebook l'a refusée) : on ne l'envoie pas deux fois
  const { data: l } = await sb.from("diffusions").select("image").eq("id", ligne).single();
  const { data: d } = await sb.from("diffusions").select("id").eq("genre", "annonce").eq("image", l?.image).gte("cree_le", new Date().toISOString().slice(0, 10)).not("telegram_post", "is", null).limit(1);
  if (d?.length) return { etat: "déjà fait" };
  const r = await fetch("https://api.telegram.org/bot" + t.jeton + "/sendVideo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: t.canal, video, caption: texte.slice(0, 1000), supports_streaming: true }), signal: AbortSignal.timeout(50000) }).catch(() => null);
  const j = await r?.json().catch(() => null);
  const erreur = j?.ok ? null : String(j?.description ?? "Telegram ne répond pas").slice(0, 150);
  await sb.from("diffusions").update(erreur ? { telegram_erreur: erreur } : { telegram_post: String(j.result.message_id), telegram_erreur: null }).eq("id", ligne);
  return erreur ? { etat: "erreur", erreur } : { etat: "publiée" };
}
const LANGUE_TIKTOK = "es"; // le compte makcisscapital parle espagnol, comme ses vidéos de produits
async function tiktok(video: string, texte: string): Promise<O> {
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/tiktok", { method: "POST", headers: { "Content-Type": "application/json", "x-makciss-secret": s?.valeur ?? "" }, body: JSON.stringify({ marque: { video, texte } }), signal: AbortSignal.timeout(120000) }).catch(() => null);
  const d = await r?.json().catch(() => null);
  const erreur = !d ? "TikTok ne répond pas" : d.erreur ?? d.envoi?.erreur ?? null;
  return erreur ? { etat: "erreur", erreur } : { etat: d.envoi ? "envoyée" : String(d.attente ?? "rien") };
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  if (!(await verifie(req.headers.get("x-github-identite")))) return new Response("Refusé", { status: 401 });
  try {
    const { data: ok } = await sb.rpc("agents_autorises");
    const { data: auto } = await sb.from("prive_config").select("valeur").eq("cle", "diffusion_auto").maybeSingle();
    if (ok !== true || auto?.valeur !== "oui") return Response.json({ arret: true });
    const plan: O = await (await fetch(SITE + "data/videos-pro.json", { signal: AbortSignal.timeout(15000) })).json();
    // Trois créneaux par jour (heures UTC) : midi, début de soirée, soir
    const maintenant = new Date(), jour = maintenant.toISOString().slice(0, 10), h = maintenant.getUTCHours();
    // Un jour avec un seul sujet : les passages suivants le reprennent (rien en double, les refus sont réessayés)
    const liste: string[] = plan.calendrier[jour] ?? [], id: string | undefined = liste[Math.min(h < 14 ? 0 : h < 19 ? 1 : 2, liste.length - 1)];
    if (!id) return Response.json({ rien: "aucun sujet prévu à cette heure" });
    const sujet = plan.sujets[id], date = jour.slice(8, 10) + "/" + jour.slice(5, 7);
    const page = await secret("meta_page"), tg = await secret("telegram");
    const out = await Promise.all(LANGUES.map(async (lg) => {
      const chemin = "tv/marque/" + id + "-" + lg + ".mp4", video = SITE + chemin, image = video.replace(/mp4$/, "jpg");
      const t = await fetch(video, { method: "HEAD", signal: AbortSignal.timeout(12000) }).catch(() => null);
      if (!t?.ok) return { langue: lg, attente: "vidéo pas en ligne" };
      const lien = (r: string) => SITE + "app.html?l=" + lg + "&s=" + r + "#inscription";
      const texte = (r: string) => sujet[lg].texte + "\n\n" + APPEL[lg] + " : " + lien(r) + "\n\n" + sujet[lg].hashtags + "\n" + date;
      const fiche: O = { langue: lg };
      const [fb, ig, tk] = await Promise.all([
        page?.jeton ? meta("facebook", image, lien("facebook"), texte("facebook"), jour, () => facebook(page, video, sujet[lg].titre, texte("facebook"))) : { etat: "erreur", erreur: "page Facebook non reliée" },
        page?.ig ? meta("instagram", image, lien("instagram"), texte("instagram"), jour, () => instagram(page, video, texte("instagram"))) : { etat: "erreur", erreur: "Instagram non relié" },
        lg === LANGUE_TIKTOK ? tiktok(chemin, texte("tiktok")) : { etat: "autre langue" }, // une seule langue par compte TikTok
      ]);
      Object.assign(fiche, { facebook: fb, instagram: ig, tiktok: tk });
      if (tg && (fb as O).id) fiche.telegram = await telegram(tg, (fb as O).id, video, texte("telegram"));
      return fiche;
    }));
    const pannes = out.flatMap((f: O) => ["facebook", "instagram", "tiktok", "telegram"].filter((r) => f[r]?.etat === "erreur").map((r) => r + " " + f.langue + " : " + f[r].erreur));
    if (pannes.length) await sb.rpc("alerter", { p_agent: "orchestrateur", p_gravite: "attention", p_titre: "Vidéos du jour : " + pannes.length + " publication(s) en échec", p_detail: pannes.join(" · ").slice(0, 900), p_type: "annonces", p_id: null, p_empreinte: "annonces-" + jour + "-" + id });
    const bon = out.reduce((s: number, f: O) => s + ["facebook", "instagram", "tiktok", "telegram"].filter((r) => ["publiée", "envoyée", "déjà fait", "déjà publiée"].includes(f[r]?.etat)).length, 0);
    return Response.json({ sujet: id, reussies: bon, echecs: pannes.length });
  } catch (e) { console.error("annonces", (e as Error).message.slice(0, 150)); return new Response("Erreur", { status: 500 }); }
});
