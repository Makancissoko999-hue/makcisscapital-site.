// Le vendeur relie son compte pour recevoir les cartes. Stripe fait la vérification d'identité et garde l'IBAN ; nous gardons seulement un numéro de compte.
import { bonneCle } from "../payer/coeur.js";
const API = "https://api.stripe.com";
export const PAYS = { "Allemagne": "DE", "Autriche": "AT", "Belgique": "BE", "Bulgarie": "BG", "Chypre": "CY", "Croatie": "HR", "Danemark": "DK", "Espagne": "ES", "Estonie": "EE", "Finlande": "FI", "France": "FR", "Grèce": "GR", "Hongrie": "HU", "Irlande": "IE", "Italie": "IT", "Lettonie": "LV", "Lituanie": "LT", "Luxembourg": "LU", "Malte": "MT", "Pays-Bas": "NL", "Pologne": "PL", "Portugal": "PT", "Roumanie": "RO", "Slovaquie": "SK", "Slovénie": "SI", "Suède": "SE", "Tchéquie": "CZ" };
const COMPTE = /^acct_[A-Za-z0-9]{6,60}$/;
export async function relier(req, d) {
  const dire = (status, corps) => ({ status, corps }), rate = (m) => { d.noter?.(m); return dire(502, { erreur: "Stripe ne répond pas. Réessayez." }); };
  if (req.method !== "POST") return dire(405, { erreur: "Méthode refusée" });
  let b; try { const t = await req.text(); if (t.length > 500) return dire(413, { erreur: "Trop grand" }); b = JSON.parse(t); } catch { return dire(400, { erreur: "Demande illisible" }); }
  if (!["relier", "etat"].includes(b?.action)) return dire(400, { erreur: "Demande inconnue" });
  const qui = await d.quiEstLa(req.headers.get("authorization")); if (!qui) return dire(401, { erreur: "Connectez-vous" });
  const v = await d.vendeur(qui.id); if (v.refus) return dire(409, { erreur: v.refus });
  if (!bonneCle(d.cle, v.mode)) return dire(503, { erreur: "Paiement par carte pas encore ouvert" });
  const appel = async (chemin, corps, idem) => {
    const r = await d.fetch((d.api ?? API) + chemin, { method: corps ? "POST" : "GET", headers: { Authorization: "Bearer " + d.cle, ...(corps ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(idem ? { "Idempotency-Key": idem } : {}) }, body: corps ? new URLSearchParams(corps) : undefined, signal: AbortSignal.timeout(15000) });
    const j = await r.json(); if (!r.ok) throw new Error("stripe " + r.status + " " + (j?.error?.code ?? j?.error?.type ?? "")); return j;
  };
  try {
    let compte = v.compte;
    if (!compte) {
      if (b.action === "etat") return dire(200, { etat: "absent" });
      const pays = PAYS[v.pays]; if (!pays) return dire(409, { erreur: "Stripe n’accepte pas encore les vendeurs de votre pays. Gardez votre compte de réception actuel." });
      const c = await appel("/v1/accounts", { type: "express", country: pays, email: qui.email ?? "", "capabilities[card_payments][requested]": "true", "capabilities[transfers][requested]": "true", "metadata[vendeur]": qui.id,
        "settings[payouts][schedule][interval]": "weekly", "settings[payouts][schedule][weekly_anchor]": "monday" }, `compte-${v.mode}-${qui.id}`);
      if (!COMPTE.test(c.id ?? "")) return rate("compte étrange"); compte = c.id; await d.enregistrer(qui.id, compte, v.mode, false, false);
    }
    if (b.action === "etat") {
      const c = await appel("/v1/accounts/" + compte); if (c.id !== compte && !d.simulateur) return rate("autre compte");
      const encaisse = c.charges_enabled === true && c.capabilities?.transfers === "active", verse = c.payouts_enabled === true;
      await d.enregistrer(qui.id, compte, v.mode, encaisse, verse); return dire(200, { etat: encaisse && verse ? "pret" : "a_completer" });
    }
    const l = await appel("/v1/account_links", { account: compte, type: "account_onboarding", refresh_url: d.site + "/app.html?carte=reprendre#portefeuille", return_url: d.site + "/app.html?carte=retour#portefeuille" });
    let h = ""; try { h = new URL(l.url).host; } catch { /* vide */ } if (h !== "connect.stripe.com" && !d.simulateur) return rate("adresse étrange");
    return dire(200, { url: l.url });
  } catch (e) { return rate(String(e?.message ?? e).slice(0, 120)); }
}
