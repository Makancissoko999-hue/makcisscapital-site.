// Preuve de paiement : tout ce qui se vérifie SANS base de données. Rien n'est cru avant que la signature du prestataire soit bonne.
import { createHmac, createHash, createVerify, timingSafeEqual, X509Certificate } from "node:crypto";

export const TAILLE_MAX = 256 * 1024;
const SANS_CENTIMES = new Set(["XOF", "XAF", "JPY", "KRW", "CLP", "VND", "GNF", "BIF", "DJF", "KMF", "MGA", "PYG", "RWF", "UGX", "VUV", "XPF"]);
const REF = /^[cr]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
class Refus extends Error {}
const refuser = (m) => { throw new Refus(m); };
export const estRefus = (e) => e instanceof Refus;

// Stripe : HMAC-SHA256 de « t.corps » avec le secret du point d'accès ; seul le schéma v1 compte ; 5 minutes au plus
export function verifierStripe(corps, entete, secret, maintenant = Date.now()) {
  if (!secret) refuser("secret absent");
  let t = ""; const v1 = [];
  for (const x of String(entete ?? "").split(",")) { const i = x.indexOf("="), k = x.slice(0, i).trim(), v = x.slice(i + 1).trim(); if (k === "t") t = v; else if (k === "v1") v1.push(v); }
  if (!/^\d{9,11}$/.test(t) || !v1.length) refuser("signature absente");
  const attendu = createHmac("sha256", secret).update(t + ".").update(corps).digest();
  if (!v1.some((s) => /^[0-9a-f]{64}$/.test(s) && timingSafeEqual(Buffer.from(s, "hex"), attendu))) refuser("signature fausse");
  if (Math.abs(maintenant / 1000 - Number(t)) > 300) refuser("message trop vieux");
}

const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = (b) => { let c = 0xffffffff; for (const o of b) c = TABLE[(c ^ o) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// Le certificat est pris seulement chez PayPal, jamais à une adresse donnée par un inconnu
export function adresseCertificat(u, essai) {
  let a; try { a = new URL(u); } catch { refuser("adresse du certificat fausse"); }
  if (a.protocol !== "https:" || a.port || a.username || a.search || a.host !== (essai ? "api.sandbox.paypal.com" : "api.paypal.com") || !/^\/v1\/notifications\/certs\/[A-Za-z0-9_-]+$/.test(a.pathname)) refuser("certificat hors de PayPal");
  return a.href;
}
// PayPal : RSA-SHA256 de « id|heure|webhook|crc32 du corps »
export async function verifierPaypal(corps, h, webhook, essai, lireCertificat, maintenant = Date.now()) {
  if (!webhook) refuser("identifiant du webhook absent");
  const id = h("paypal-transmission-id"), heure = h("paypal-transmission-time"), sig = h("paypal-transmission-sig");
  if (!id || !heure || !sig) refuser("signature absente");
  if (h("paypal-auth-algo") !== "SHA256withRSA") refuser("méthode de signature inconnue");
  const pem = await lireCertificat(adresseCertificat(h("paypal-cert-url"), essai));
  let c; try { c = new X509Certificate(pem); } catch { refuser("certificat illisible"); }
  if (new Date(c.validTo) < maintenant || new Date(c.validFrom) > maintenant) refuser("certificat périmé");
  if (!createVerify("RSA-SHA256").update(`${id}|${heure}|${webhook}|${crc32(corps)}`).verify(c.publicKey, sig, "base64")) refuser("signature fausse");
}

// Traduction en un seul langage : { evenement, type, ref, transaction, montant, devise, essai } ; null = message sans intérêt pour nous
export function lireStripe(e) {
  const o = e?.data?.object ?? {}, dev = String(o.currency ?? "").toUpperCase(), eur = (n) => SANS_CENTIMES.has(dev) ? Number(n) : Number(n) / 100;
  const b = { evenement: e.id, transaction: typeof o.payment_intent === "string" ? o.payment_intent : null, devise: dev, essai: e.livemode !== true };
  if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(e.type)) return o.payment_status === "paid" ? { ...b, type: "paye", ref: o.metadata?.ref ?? null, montant: eur(o.amount_total) } : null;
  if (e.type === "charge.refunded") return { ...b, type: "rembourse", montant: eur(o.amount_refunded) };
  if (e.type === "charge.dispute.created") return { ...b, type: "litige", montant: eur(o.amount) };
  if (e.type === "charge.dispute.closed") return { ...b, type: o.status === "won" ? "litige_gagne" : "litige", montant: eur(o.amount) };
  return null;
}
export function lirePaypal(e, essai) {
  const o = e?.resource ?? {}, m = o.amount ?? {}, b = { evenement: e.id, devise: String(m.currency_code ?? ""), essai };
  if (e.event_type === "PAYMENT.CAPTURE.COMPLETED") return o.status && o.status !== "COMPLETED" ? null : { ...b, type: "paye", ref: o.custom_id ?? null, transaction: o.id, montant: Number(m.value) };
  if (["PAYMENT.CAPTURE.REFUNDED", "PAYMENT.CAPTURE.REVERSED"].includes(e.event_type)) {
    const haut = (o.links ?? []).find((l) => l.rel === "up")?.href ?? "", tot = o.seller_payable_breakdown?.total_refunded_amount?.value;
    return { ...b, type: "rembourse", transaction: haut.split("/").pop() || null, montant: Number(tot ?? m.value) };
  }
  return null;
}
export function controler(x) {
  if (typeof x.evenement !== "string" || x.evenement.length < 6 || x.evenement.length > 120) refuser("événement sans numéro");
  if (typeof x.transaction !== "string" || x.transaction.length < 6 || x.transaction.length > 120) refuser("paiement sans numéro");
  if (!/^[A-Z]{3}$/.test(x.devise)) refuser("devise fausse");
  if (!(Number.isFinite(x.montant) && x.montant > 0)) refuser("montant faux");
  if (x.type === "paye" && !REF.test(x.ref ?? "")) refuser("commande inconnue");
  return x;
}

// Le trajet complet. `d` donne l'extérieur : secrets, lecture du certificat, base de données.
export async function recevoir(req, d) {
  const dire = (status, x) => ({ status, corps: x });
  if (req.method !== "POST") return dire(405, { erreur: "Méthode refusée" });
  const p = new URL(req.url).searchParams.get("p");
  if (!["stripe", "paypal"].includes(p)) return dire(404, { erreur: "Inconnu" });
  if (Number(req.headers.get("content-length") ?? 0) > TAILLE_MAX) return dire(413, { erreur: "Trop grand" });
  const corps = Buffer.from(await req.arrayBuffer()); if (corps.length > TAILLE_MAX) return dire(413, { erreur: "Trop grand" });
  const h = (n) => req.headers.get(n);
  if (p === "stripe" ? !d.stripeSecret : !d.paypalWebhook) return dire(503, { erreur: "Pas encore relié" });
  try {
    if (p === "stripe") verifierStripe(corps, h("stripe-signature"), d.stripeSecret, d.maintenant?.()); else await verifierPaypal(corps, h, d.paypalWebhook, d.essai, d.lireCertificat, d.maintenant?.());
    const e = JSON.parse(corps.toString("utf8")), x = p === "stripe" ? lireStripe(e) : lirePaypal(e, d.essai);
    if (!x) return dire(200, { resultat: "sans objet" });
    controler(x);
    const r = await d.enregistrer({ ...x, prestataire: p, empreinte: createHash("sha256").update(corps).digest("hex") });
    return dire(200, { resultat: r });
  } catch (e) {
    if (estRefus(e) || e instanceof SyntaxError) { await d.noterRefus?.(p, estRefus(e) ? e.message : "message illisible"); return dire(400, { erreur: "Refusé" }); }
    return dire(500, { erreur: "Réessayez" }); // le prestataire renvoie le message plus tard
  }
}
