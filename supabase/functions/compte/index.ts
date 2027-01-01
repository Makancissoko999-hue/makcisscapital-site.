// Comptes : inscription, confirmation et mot de passe oublié. L'email part de contact@makcisscapital.com (Resend), dans la langue du membre.
// Pourquoi : le service d'email d'essai de Supabase refuse toute adresse hors de l'équipe du projet. Le mot de passe n'est ni gardé ni écrit dans un journal ici.
import { createClient } from "npm:@supabase/supabase-js@2";
import { e, habiller } from "./modele.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLE = Deno.env.get("RESEND_API_KEY") ?? "", DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>";
const SITES = new Set(["https://makcisscapital.com", "https://www.makcisscapital.com"]);
type L = "fr" | "es" | "en";
const T = {
  signup: { fr: ["Confirmez votre compte MAKCISS CAPITAL", "Bienvenue. Touchez le bouton pour confirmer votre email et ouvrir votre compte.", "Confirmer mon compte", "Si vous n’avez pas créé de compte, ne faites rien."], es: ["Confirma tu cuenta de MAKCISS CAPITAL", "Te damos la bienvenida. Toca el botón para confirmar tu email y abrir tu cuenta.", "Confirmar mi cuenta", "Si no has creado una cuenta, no hagas nada."], en: ["Confirm your MAKCISS CAPITAL account", "Welcome. Tap the button to confirm your email and open your account.", "Confirm my account", "If you did not create an account, do nothing."] },
  recovery: { fr: ["Nouveau mot de passe MAKCISS CAPITAL", "Touchez le bouton pour choisir un nouveau mot de passe.", "Choisir un mot de passe", "Si vous n’avez rien demandé, ne faites rien : votre mot de passe ne change pas."], es: ["Nueva contraseña de MAKCISS CAPITAL", "Toca el botón para elegir una nueva contraseña.", "Elegir contraseña", "Si no lo has pedido, no hagas nada: tu contraseña no cambia."], en: ["New MAKCISS CAPITAL password", "Tap the button to choose a new password.", "Choose a password", "If you did not ask for this, do nothing: your password stays the same."] },
  lien: { fr: ["Votre lien pour entrer sur MAKCISS CAPITAL", "Touchez le bouton pour entrer dans votre compte, sans mot de passe. Le lien marche une seule fois.", "Entrer", "Si vous n’avez rien demandé, ne faites rien et ne donnez ce lien à personne."], es: ["Tu enlace para entrar en MAKCISS CAPITAL", "Toca el botón para entrar en tu cuenta sin contraseña. El enlace funciona una sola vez.", "Entrar", "Si no lo has pedido, no hagas nada y no des este enlace a nadie."], en: ["Your link to enter MAKCISS CAPITAL", "Tap the button to enter your account without a password. The link works only once.", "Enter", "If you did not ask for this, do nothing and give this link to nobody."] },
  existe: { fr: ["Vous avez déjà un compte MAKCISS CAPITAL", "Quelqu’un a voulu créer un compte avec cet email, mais il existe déjà. Connectez-vous, ou touchez « Mot de passe oublié » sur la page de connexion.", "Me connecter", "Si ce n’était pas vous, ne faites rien."], es: ["Ya tienes una cuenta de MAKCISS CAPITAL", "Alguien ha intentado crear una cuenta con este email, pero ya existe. Inicia sesión o toca «¿Olvidaste la contraseña?» en la página de acceso.", "Iniciar sesión", "Si no has sido tú, no hagas nada."], en: ["You already have a MAKCISS CAPITAL account", "Someone tried to create an account with this email, but it already exists. Sign in, or tap “Forgot password” on the sign-in page.", "Sign in", "If this was not you, do nothing."] },
};
// Un code de validation accompagne chaque lien : on peut le recopier sur le site sans quitter la page
const CODE = { fr: " Ou recopiez ce code sur le site.", es: " O copia este código en la web.", en: " Or copy this code on the site." };
const GARDE = { fr: "Ne donnez ce code à personne. MAKCISS ne vous le demandera jamais, ni par téléphone ni par message.", es: "No des este código a nadie. MAKCISS nunca te lo pedirá, ni por teléfono ni por mensaje.", en: "Do not give this code to anyone. MAKCISS will never ask you for it, by phone or by message." };
const PIED = { fr: "Vous recevez cet email car cette adresse a été écrite sur makcisscapital.com.", es: "Recibes este email porque alguien escribió esta dirección en makcisscapital.com.", en: "You receive this email because this address was entered on makcisscapital.com." };
async function envoyer(email: string, genre: keyof typeof T, l: L, jeton?: string, modele = "", code = "") {
  const [objet, texte, bouton, fin] = T[genre][l];
  const url = "https://makcisscapital.com/app.html?l=" + l + (jeton ? "&confirmer=" + encodeURIComponent(jeton) + "&genre=" + genre + (modele ? "&modele=" + modele : "") : "");
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ from: DE, to: [email], subject: objet, text: texte + (code ? CODE[l] + "\n\n" + code + "\n\n" + GARDE[l] : "") + "\n\n" + bouton + " : " + url + "\n\n" + fin + "\n\nMAKCISS CAPITAL · makcisscapital.com",
      html: habiller({ langue: l, image: genre === "recovery" || genre === "lien" ? "cle" : "compte", titre: objet.replace(/( de| sur| en)? MAKCISS CAPITAL/, ""), apercu: texte, corps: `<p style="margin:0">${e(texte + (code ? CODE[l] : ""))}</p>`, code: code || undefined, bouton: [bouton, url], note: (code ? GARDE[l] + " " : "") + fin, pied: e(PIED[l]) }) }) });
  if (!r.ok) throw new Error("email " + r.status);
}
const court = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "", h = { "Access-Control-Allow-Origin": SITES.has(o) ? o : "https://makcisscapital.com", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST", Vary: "Origin" };
  const dire = (x: unknown, status = 200) => Response.json(x, { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return dire({ erreur: "Méthode refusée" }, 405);
  let b: Record<string, unknown>; try { b = await req.json(); } catch { return dire({ erreur: "Demande illisible" }, 400); }
  const email = court(b.email, 160).toLowerCase(), l = (["fr", "es", "en"].includes(String(b.langue)) ? b.langue : "fr") as L, action = String(b.action);
  if (!/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,20}$/.test(email)) return dire({ erreur: "Écrivez un email correct" }, 400);
  if (!["inscrire", "renvoyer", "oublie", "lien"].includes(action)) return dire({ erreur: "Action inconnue" }, 400);
  if (!CLE) return dire({ erreur: "L’envoi d’emails est en panne. Réessayez plus tard" }, 503);
  // Le modèle de site choisi avant l'inscription : un code court, jamais une donnée personnelle
  const modele = /^[a-z]{3,20}-[0-9]{2,6}\.(simple|pro|max)$/.test(String(b.modele ?? "")) ? String(b.modele) : "";
  const mdp = String(b.motdepasse ?? "");
  if (action === "inscrire" && new TextEncoder().encode(mdp).length > 72) return dire({ erreur: "Le mot de passe est trop long : 72 caractères au maximum." }, 400);
  if (action === "inscrire" && mdp.length < 8) return dire({ erreur: "Le mot de passe doit contenir au moins 8 caractères." }, 400);
  const { data: place, error: ep } = await sb.rpc("compte_place", { p_email: email });
  if (ep) return dire({ erreur: "Réessayez dans un instant" }, 500);
  if (place !== "ok") return dire({ erreur: place === "email" ? "Un email vient déjà d’être envoyé. Regardez aussi dans les indésirables, ou attendez une heure." : "Trop de demandes aujourd’hui. Réessayez demain." }, 429);
  try {
    if (action === "inscrire") {
      const d = (b.data ?? {}) as Record<string, unknown>, data = { role: court(d.role, 20), nom: court(d.nom, 120), telephone: court(d.telephone, 30), pays: court(d.pays, 60), ville: court(d.ville, 80), entreprise: court(d.entreprise, 120), invite: court(d.invite, 12), prenom: court(d.prenom, 60), deuxieme_prenom: court(d.deuxieme_prenom, 60), nom_famille: court(d.nom_famille, 60), rue: court(d.rue, 160), quartier: court(d.quartier, 80), code_postal: court(d.code_postal, 16) };
      const { data: g, error } = await sb.auth.admin.generateLink({ type: "signup", email, password: mdp, options: { data } });
      if (error) { if (/already|exist/i.test(error.message + " " + (error as { code?: string }).code)) { await envoyer(email, "existe", l); return dire({ ok: true }); } if (/password/i.test(error.message)) return dire({ erreur: "Choisissez un mot de passe plus difficile à deviner." }, 400); throw error; }
      await envoyer(email, "signup", l, g.properties!.hashed_token, modele, g.properties!.email_otp);
    } else if (action === "renvoyer") {
      const { data: en } = await sb.rpc("compte_etat", { p_email: email });
      // Compte jamais confirmé : un lien magique confirme aussi l'email, sans toucher au mot de passe
      if (en === "a_confirmer") { const { data: g, error } = await sb.auth.admin.generateLink({ type: "magiclink", email }); if (error) throw error; await envoyer(email, "signup", l, "m." + g.properties!.hashed_token, modele, g.properties!.email_otp); }
    } else if (action === "lien") {
      const { data: en } = await sb.rpc("compte_etat", { p_email: email });
      if (en) { const { data: g, error } = await sb.auth.admin.generateLink({ type: "magiclink", email }); if (error) throw error; await envoyer(email, "lien", l, "m." + g.properties!.hashed_token, "", g.properties!.email_otp); }
    } else {
      const { data: en } = await sb.rpc("compte_etat", { p_email: email });
      if (en) { const { data: g, error } = await sb.auth.admin.generateLink({ type: "recovery", email }); if (error) throw error; await envoyer(email, "recovery", l, g.properties!.hashed_token, "", g.properties!.email_otp); }
    }
    return dire({ ok: true });
  } catch (e) { console.error("compte", action, (e as Error).message?.slice(0, 120)); return dire({ erreur: "L’email n’est pas parti. Réessayez dans un instant." }, 502); }
});
