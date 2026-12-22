// Facteur VIP : envoie la confirmation d'inscription, puis les achats publics ouverts du secteur choisi.
// Écrit SEULEMENT aux personnes qui se sont inscrites et ont confirmé. Le plafond (60 emails par 24 h) est tenu par la base.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLE = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>";
const PAGE = "https://makcisscapital.com/radar-vip.html";
type Achat = { id: string; titre: string; acheteur: string; date_limite: string | null; lien: string };
type Lettre = { id: string; jeton: string; email: string; langue: "fr" | "es"; genre: "confirmation" | "alerte"; vip: boolean; secteur: string; pays: string; offre: { ouvert: boolean; prix: number }; achats: Achat[] };
const SECTEURS_ES: Record<string, string> = { "Automobile et pièces": "Automoción y recambios", "Électronique": "Electrónica e informática", "Maison et mobilier": "Hogar y mobiliario", "Machines et équipements": "Maquinaria y equipos", "Matériaux de construction": "Materiales de construcción", "Agroalimentaire": "Alimentación", "Textile et mode": "Textil y ropa", "Agriculture et matières premières": "Agricultura y materias primas", "Cosmétiques et beauté": "Higiene y belleza" };
const e = (t: unknown) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lienSur = (u: string, l: string) => /^https:\/\//.test(u) ? (l === "es" ? u.replace("ted.europa.eu/fr/", "ted.europa.eu/es/") : u) : PAGE;

function ecrire(m: Lettre) {
  const es = m.langue === "es", s = es ? SECTEURS_ES[m.secteur] ?? m.secteur : m.secteur, l = es ? "&l=es" : "";
  const url = (a: string) => PAGE + "?a=" + a + l + "#" + m.jeton;
  const date = (d: string | null) => d ? new Date(d + "T12:00:00Z").toLocaleDateString(es ? "es-ES" : "fr-FR", { day: "numeric", month: "long", year: "numeric" }) : (es ? "no indicada" : "non indiquée");
  let objet: string, blocs: string[], texte: string[];
  if (m.genre === "confirmation") {
    objet = es ? "Confirme sus alertas: " + s + " · " + m.pays : "Confirmez vos alertes : " + s + " · " + m.pays;
    const t = es ? "Alguien ha pedido recibir en este email las compras públicas abiertas: " + s + ", " + m.pays + ". Si ha sido usted, confirme con el botón. Si no, no haga nada: borraremos su email." : "Quelqu’un a demandé à recevoir sur cet email les achats publics ouverts : " + s + ", " + m.pays + ". Si c’est vous, confirmez avec le bouton. Sinon, ne faites rien : nous effacerons votre email.";
    const b = es ? "Confirmar" : "Confirmer";
    blocs = ["<p>" + e(t) + "</p>", `<p><a href="${e(url("confirmer"))}" style="display:inline-block;background:#1B2150;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${b}</a></p>`];
    texte = [t, b + " : " + url("confirmer")];
  } else {
    const n = m.achats.length;
    objet = es ? n + " compra(s) pública(s) abierta(s): " + s + " · " + m.pays : n + " achat(s) public(s) ouvert(s) : " + s + " · " + m.pays;
    const t = es ? "Estas administraciones buscan proveedor ahora. Las condiciones completas están en el anuncio oficial." : "Ces administrations cherchent un fournisseur maintenant. Les conditions complètes sont dans l’avis officiel.";
    blocs = ["<p>" + e(t) + "</p>", ...m.achats.map((a) => `<div style="border-top:1px solid #ddd;padding:14px 0"><strong>${e(a.titre)}</strong><br>${es ? "Comprador" : "Acheteur"} : ${e(a.acheteur || "—")}<br>${es ? "Fecha límite" : "Date limite"} : ${e(date(a.date_limite))}<br><a href="${e(lienSur(a.lien, m.langue))}">${es ? "Ver el anuncio oficial" : "Voir l’avis officiel"}</a></div>`)];
    texte = [t, ...m.achats.map((a) => a.titre + "\n" + (es ? "Comprador" : "Acheteur") + " : " + (a.acheteur || "—") + "\n" + (es ? "Fecha límite" : "Date limite") + " : " + date(a.date_limite) + "\n" + lienSur(a.lien, m.langue))];
    if (!m.vip && m.offre?.ouvert) {
      const v = es ? "Con la alerta gratis recibe 3 compras por semana. Con el VIP (" + m.offre.prix + " € al mes) recibe hasta 15 cada día." : "Avec l’alerte gratuite, vous recevez 3 achats par semaine. Avec le VIP (" + m.offre.prix + " € par mois), jusqu’à 15 chaque jour.";
      blocs.push(`<p style="border-top:1px solid #ddd;padding-top:14px">${e(v)} <a href="${e(url("vip"))}">${es ? "Pedir el VIP" : "Demander le VIP"}</a></p>`); texte.push(v + " " + url("vip"));
    }
  }
  const stop = url("arreter"), pied = es ? "Recibe este mensaje porque alguien inscribió este email en makcisscapital.com. Fuente de las compras: anuncios públicos oficiales (TED, CanadaBuys). MAKCISS CAPITAL no es una administración." : "Vous recevez ce message car cet email a été inscrit sur makcisscapital.com. Source des achats : avis publics officiels (TED, AchatsCanada). MAKCISS CAPITAL n’est pas une administration.";
  const fin = es ? "Dejar de recibir y borrar mi email" : "Ne plus recevoir et effacer mon email";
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
