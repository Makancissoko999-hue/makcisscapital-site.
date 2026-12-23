// Ouvrir la page de paiement de Stripe. Le montant vient TOUJOURS de la base, jamais du téléphone du client.
import { timingSafeEqual } from "node:crypto";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SANS_CENTIMES = new Set(["XOF", "XAF", "JPY", "KRW", "GNF"]);
const API = "https://api.stripe.com";
export const centimes = (m, d) => { const x = SANS_CENTIMES.has(d) ? Number(m) : Number(m) * 100, r = Math.round(x); if (!Number.isFinite(x) || Math.abs(x - r) > 1e-6 || r <= 0) throw new Error("montant impossible"); return r; };
// En essai, seule une clé de test passe ; en réel, seule une clé réelle passe. On ne peut pas se tromper de monde.
export const bonneCle = (cle, mode) => mode === "essai" ? /^(sk|rk)_test_/.test(cle ?? "") : mode === "reel" ? /^(sk|rk)_live_/.test(cle ?? "") : false;

export function formulaire(a, site) {
  const retour = a.jeton ? `${site}/reservation.html?paiement=ETAT#${a.jeton}` : `${site}/app.html?paiement=ETAT#portefeuille`;
  const f = { mode: "payment", locale: ["fr", "es", "en"].includes(a.langue) ? a.langue : "auto", client_reference_id: a.ref, "metadata[ref]": a.ref, "payment_intent_data[metadata][ref]": a.ref, "payment_intent_data[description]": `MAKCISS CAPITAL ${a.numero}`,
    "line_items[0][quantity]": a.quantite, "line_items[0][price_data][currency]": a.devise.toLowerCase(), "line_items[0][price_data][unit_amount]": centimes(a.prix, a.devise), "line_items[0][price_data][product_data][name]": String(a.titre).slice(0, 120),
    "adaptive_pricing[enabled]": "false", // le client paie exactement le prix affiché, dans la même devise
    expires_at: a.expire, success_url: retour.replace("ETAT", "fait"), cancel_url: retour.replace("ETAT", "annule") };
  // Vendeur : Stripe partage l'argent au moment du paiement. La vente est au nom du vendeur, MAKCISS garde sa commission.
  if (a.partage) { const p = a.partage, part = Math.round((Number(p.commission) + Number(p.frais)) * 100); if (!/^acct_[A-Za-z0-9]{6,60}$/.test(p.compte) || !(part > 0 && part < centimes(a.prix, a.devise) * a.quantite)) throw new Error("partage impossible");
    f["payment_intent_data[application_fee_amount]"] = part; f["payment_intent_data[transfer_data][destination]"] = p.compte; f["payment_intent_data[on_behalf_of]"] = p.compte; }
  if (a.email) f.customer_email = a.email;
  return new URLSearchParams(Object.entries(f).map(([k, v]) => [k, String(v)]));
}
export async function payer(req, d) {
  const dire = (status, corps) => ({ status, corps });
  if (req.method !== "POST") return dire(405, { erreur: "Méthode refusée" });
  let b; try { const t = await req.text(); if (t.length > 2000) return dire(413, { erreur: "Trop grand" }); b = JSON.parse(t); } catch { return dire(400, { erreur: "Demande illisible" }); }
  const commande = b?.commande ?? null, jeton = b?.jeton ?? null;
  if ((commande === null) === (jeton === null) || !UUID.test(commande ?? jeton)) return dire(400, { erreur: "Commande introuvable" });
  let uid = null; if (commande) { uid = await d.quiEstLa(req.headers.get("authorization")); if (!uid) return dire(401, { erreur: "Connectez-vous" }); }
  const a = await d.preparer({ commande, jeton, uid, langue: String(b.langue ?? "").slice(0, 2) });
  if (a.refus) return dire(409, { erreur: a.refus });
  if (!bonneCle(d.cle, a.mode)) return dire(503, { erreur: "Paiement par carte pas encore ouvert" });
  if (a.url) return dire(200, { url: a.url });
  let r, s; try {
    r = await d.fetch((d.api ?? API) + "/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + d.cle, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": a.cle }, body: formulaire(a, d.site), signal: AbortSignal.timeout(15000) });
    s = await r.json();
  } catch { return dire(502, { erreur: "Stripe ne répond pas. Réessayez." }); }
  if (!r.ok) { d.noter?.("stripe " + r.status + " " + (s?.error?.code ?? s?.error?.type ?? "")); return dire(502, { erreur: "Paiement impossible pour le moment. Réessayez." }); }
  if (!d.simulateur && (s.amount_total !== centimes(a.prix, a.devise) * a.quantite || s.currency !== a.devise.toLowerCase() || s.metadata?.ref !== a.ref || s.livemode !== (a.mode === "reel"))) { d.noter?.("réponse différente de la commande " + a.ref); return dire(502, { erreur: "Paiement impossible pour le moment. Réessayez." }); }
  let hote = ""; try { hote = new URL(s.url).host; } catch { /* vide */ }
  if (hote !== "checkout.stripe.com" && !d.simulateur) return dire(502, { erreur: "Paiement impossible pour le moment. Réessayez." });
  await d.ouvrir(a.cle, s.id, s.url); return dire(200, { url: s.url });
}
// La liste de Stripe, page par page, pour la comparer à nos preuves. Seuls nos paiements (avec une référence) comptent.
export async function lireListe(d, depuis) {
  const l = []; let apres = "";
  for (let page = 0; page < 200; page++) {
    const q = new URLSearchParams({ limit: "100", "created[gte]": String(Math.floor(depuis / 1000)), "expand[]": "data.balance_transaction" }); if (apres) q.set("starting_after", apres);
    const r = await d.fetch((d.api ?? API) + "/v1/charges?" + q, { headers: { Authorization: "Bearer " + d.cle }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error("Stripe " + r.status);
    const j = await r.json(); for (const c of j.data) if (c.paid && c.status === "succeeded" && c.metadata?.ref && typeof c.payment_intent === "string") { const v = c.currency.toUpperCase(), k = SANS_CENTIMES.has(v) ? 1 : 100; l.push({ transaction: c.payment_intent, montant: c.amount / k, devise: v, rembourse: c.amount_refunded / k, ...(c.balance_transaction?.currency === "eur" ? { frais: c.balance_transaction.fee / 100 } : {}) }); }
    if (!j.has_more || !j.data.length) return l; apres = j.data.at(-1).id;
  }
  throw new Error("liste trop longue");
}
export const memeSecret = (a, b) => { const x = Buffer.from(String(a ?? "")), y = Buffer.from(String(b ?? "")); return y.length >= 20 && x.length === y.length && timingSafeEqual(x, y); };
