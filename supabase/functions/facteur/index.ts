// Facteur VIP : envoie la confirmation d'inscription, puis les achats publics ouverts du secteur choisi.
// Écrit SEULEMENT aux personnes qui se sont inscrites et ont confirmé. Le plafond (60 emails par 24 h) est tenu par la base.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLE = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>";
const PAGE = "https://makcisscapital.com/radar-vip.html";
type Achat = { id: string; titre: string; acheteur: string; date_limite: string | null; lien: string; simple?: string | null };
type Lettre = { id: string; jeton: string; email: string; langue: "fr" | "es" | "en"; genre: "confirmation" | "alerte"; vip: boolean; secteur: string; pays: string; offre: { ouvert: boolean; prix: number }; achats: Achat[] };
const SECTEURS_ES: Record<string, string> = { "Automobile et pièces": "Automoción y recambios", "Électronique": "Electrónica e informática", "Maison et mobilier": "Hogar y mobiliario", "Machines et équipements": "Maquinaria y equipos", "Matériaux de construction": "Materiales de construcción", "Agroalimentaire": "Alimentación", "Textile et mode": "Textil y ropa", "Agriculture et matières premières": "Agricultura y materias primas", "Cosmétiques et beauté": "Higiene y belleza" };
const SECTEURS_EN: Record<string, string> = { "Automobile et pièces": "Vehicles and parts", "Électronique": "Electronics and IT", "Maison et mobilier": "Home and furniture", "Machines et équipements": "Machinery and equipment", "Matériaux de construction": "Building materials", "Agroalimentaire": "Food", "Textile et mode": "Textiles and clothing", "Agriculture et matières premières": "Agriculture and raw materials", "Cosmétiques et beauté": "Hygiene and beauty" };
const e = (t: unknown) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lienSur = (u: string, l: string) => /^https:\/\//.test(u) ? u.replace("ted.europa.eu/fr/", "ted.europa.eu/" + l + "/") : PAGE;

function ecrire(m: Lettre) {
  const i = m.langue === "es" ? 1 : m.langue === "en" ? 2 : 0, t = (...x: string[]) => x[i], s = [m.secteur, SECTEURS_ES[m.secteur], SECTEURS_EN[m.secteur]][i] ?? m.secteur, l = i ? "&l=" + m.langue : "";
  const url = (a: string) => PAGE + "?a=" + a + l + "#" + m.jeton;
  const date = (d: string | null) => d ? new Date(d + "T12:00:00Z").toLocaleDateString(t("fr-FR", "es-ES", "en-GB"), { day: "numeric", month: "long", year: "numeric" }) : t("non indiquée", "no indicada", "not stated");
  const ACH = t("Acheteur", "Comprador", "Buyer"), FIN = t("Date limite", "Fecha límite", "Deadline");
  let objet: string, blocs: string[], texte: string[];
  if (m.genre === "confirmation") {
    objet = t("Confirmez vos alertes : ", "Confirme sus alertas: ", "Confirm your alerts: ") + s + " · " + m.pays;
    const p = t("Quelqu’un a demandé à recevoir sur cet email les achats publics ouverts : " + s + ", " + m.pays + ". Si c’est vous, confirmez avec le bouton. Sinon, ne faites rien : nous effacerons votre email.",
      "Alguien ha pedido recibir en este email las compras públicas abiertas: " + s + ", " + m.pays + ". Si ha sido usted, confirme con el botón. Si no, no haga nada: borraremos su email.",
      "Someone asked to receive open public purchases at this email: " + s + ", " + m.pays + ". If it was you, confirm with the button. If not, do nothing: we will erase your email.");
    const b = t("Confirmer", "Confirmar", "Confirm");
    blocs = ["<p>" + e(p) + "</p>", `<p><a href="${e(url("confirmer"))}" style="display:inline-block;background:#1B2150;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${b}</a></p>`];
    texte = [p, b + " : " + url("confirmer")];
  } else {
    const n = m.achats.length;
    objet = n + t(" achat(s) public(s) ouvert(s) : ", " compra(s) pública(s) abierta(s): ", " open public purchase(s): ") + s + " · " + m.pays;
    const p = t("Ces administrations cherchent un fournisseur maintenant. Les conditions complètes sont dans l’avis officiel.", "Estas administraciones buscan proveedor ahora. Las condiciones completas están en el anuncio oficial.", "These public bodies are looking for a supplier now. The full conditions are in the official notice.");
    const voir = t("Voir l’avis officiel", "Ver el anuncio oficial", "See the official notice");
    blocs = ["<p>" + e(p) + "</p>", ...m.achats.map((a) => `<div style="border-top:1px solid #ddd;padding:14px 0"><strong>${e(a.simple || a.titre)}</strong><br>${a.simple ? e(a.titre) + "<br>" : ""}${ACH} : ${e(a.acheteur || "—")}<br>${FIN} : ${e(date(a.date_limite))}<br><a href="${e(lienSur(a.lien, m.langue))}">${voir}</a></div>`)];
    texte = [p, ...m.achats.map((a) => (a.simple ? a.simple + "\n" : "") + a.titre + "\n" + ACH + " : " + (a.acheteur || "—") + "\n" + FIN + " : " + date(a.date_limite) + "\n" + lienSur(a.lien, m.langue))];
    if (m.achats.some((a) => a.simple)) { const ia = t("Les phrases simples sont écrites par une IA, puis relues par une autre. L’avis officiel fait foi.", "Las frases sencillas las escribe una IA y otra las revisa. Solo el anuncio oficial es válido.", "The plain sentences are written by an AI and checked by another. Only the official notice is binding."); blocs.push(`<p style="font-size:13px;color:#555">${e(ia)}</p>`); texte.push(ia); }
    if (!m.vip && m.offre?.ouvert) {
      const v = t("Avec l’alerte gratuite, vous recevez 3 achats par semaine. Avec le VIP (" + m.offre.prix + " € par mois), jusqu’à 15 chaque jour.", "Con la alerta gratis recibe 3 compras por semana. Con el VIP (" + m.offre.prix + " € al mes) recibe hasta 15 cada día.", "With the free alert you receive 3 purchases a week. With VIP (€" + m.offre.prix + " a month), up to 15 every day.");
      blocs.push(`<p style="border-top:1px solid #ddd;padding-top:14px">${e(v)} <a href="${e(url("vip"))}">${t("Demander le VIP", "Pedir el VIP", "Request VIP")}</a></p>`); texte.push(v + " " + url("vip"));
    }
  }
  const stop = url("arreter"), pied = t("Vous recevez ce message car cet email a été inscrit sur makcisscapital.com. Source des achats : avis publics officiels (TED, AchatsCanada). MAKCISS CAPITAL n’est pas une administration.", "Recibe este mensaje porque alguien inscribió este email en makcisscapital.com. Fuente de las compras: anuncios públicos oficiales (TED, CanadaBuys). MAKCISS CAPITAL no es una administración.", "You receive this message because this email was registered on makcisscapital.com. Source of the purchases: official public notices (TED, CanadaBuys). MAKCISS CAPITAL is not a public body.");
  const fin = t("Ne plus recevoir et effacer mon email", "Dejar de recibir y borrar mi email", "Stop receiving and erase my email");
  return { objet: objet.slice(0, 150), stop, texte: texte.join("\n\n") + "\n\n—\n" + pied + "\n" + fin + " : " + stop,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1B2150;max-width:600px">${blocs.join("")}<hr style="border:0;border-top:1px solid #ddd;margin:24px 0"><p style="font-size:12px;color:#666">${e(pied)}<br><a href="${e(stop)}">${fin}</a></p></div>` };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  if (!CLE) { await sb.rpc("radar_facteur_bilan", { p_partis: 0, p_erreur: "service d’email absent" }); return Response.json({ envoyes: 0 }); }
  const { data, error } = await sb.rpc("radar_courrier", { p_max: 15 });
  if (error) { await sb.rpc("radar_facteur_bilan", { p_partis: 0, p_erreur: error.message }); return Response.json({ erreur: error.message }, { status: 500 }); }
  let n = 0, faute: string | null = null;
  for (const m of (data ?? []) as Lettre[]) {
    const l = ecrire(m);
    try {
      // Réservé avant de partir : deux passages en même temps ne peuvent pas envoyer la même lettre
      const cle = "fac-" + m.id + "-" + m.genre + (m.genre === "alerte" ? "-" + new Date().toISOString().slice(0, 10) : "");
      const { data: place, error: er } = await sb.rpc("reserver_envoi", { p_cle: cle, p_genre: m.genre, p_email: m.email });
      if (er) { faute = er.message.slice(0, 80); break; } if (place === "arret" || place === "plafond") break; if (place !== "ok") continue;
      const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json", "Idempotency-Key": cle },
        body: JSON.stringify({ from: DE, to: [m.email], subject: l.objet, text: l.texte, html: l.html, headers: { "List-Unsubscribe": "<" + l.stop + ">" } }), signal: AbortSignal.timeout(20000) });
      if (!r.ok) {
        faute = r.status + " " + (await r.text()).slice(0, 80); const panne = [401, 403, 429].includes(r.status);
        if (r.status < 500 && r.status !== 409) await sb.rpc("envoi_rate", { p_cle: cle, p_erreur: faute, p_compte: !panne });
        if (panne) break; continue;
      }
      await sb.rpc("envoi_parti", { p_cle: cle, p_ids: m.achats.map((a) => a.id) }); n++;
      await new Promise((ok) => setTimeout(ok, 600));
    } catch (x) { faute = String(x).slice(0, 80); }
  }
  await sb.rpc("radar_facteur_bilan", { p_partis: n, p_erreur: faute });
  return Response.json({ envoyes: n, faute });
});
