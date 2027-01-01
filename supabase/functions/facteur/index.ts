// Facteur : envoie d'abord les nouvelles des commandes (demande reçue, devis, paiement, envoi, livraison), dans la langue du client,
// et prévient le commerçant d'une commande, d'une réservation, d'un rendez-vous ou d'un paiement, et chacun d'un message resté non lu.
// Ensuite le Radar VIP : envoie la confirmation d'inscription, puis les achats publics ouverts du secteur choisi.
// Écrit SEULEMENT aux personnes qui se sont inscrites et ont confirmé. Le plafond (60 emails par 24 h) est tenu par la base.
import { createClient } from "npm:@supabase/supabase-js@2";
import { e, habiller } from "./modele.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CLE = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("MAKCISS_EXPEDITEUR") || "MAKCISS CAPITAL <contact@makcisscapital.com>";
const PAGE = "https://makcisscapital.com/radar-vip.html";
type Achat = { id: string; titre: string; acheteur: string; date_limite: string | null; lien: string; simple?: string | null };
type Lettre = { id: string; jeton: string; email: string; langue: "fr" | "es" | "en"; genre: "confirmation" | "alerte"; vip: boolean; secteur: string; pays: string; offre: { ouvert: boolean; prix: number }; achats: Achat[] };
const SECTEURS_ES: Record<string, string> = { "Automobile et pièces": "Automoción y recambios", "Électronique": "Electrónica e informática", "Maison et mobilier": "Hogar y mobiliario", "Machines et équipements": "Maquinaria y equipos", "Matériaux de construction": "Materiales de construcción", "Agroalimentaire": "Alimentación", "Textile et mode": "Textil y ropa", "Agriculture et matières premières": "Agricultura y materias primas", "Cosmétiques et beauté": "Higiene y belleza" };
const SECTEURS_EN: Record<string, string> = { "Automobile et pièces": "Vehicles and parts", "Électronique": "Electronics and IT", "Maison et mobilier": "Home and furniture", "Machines et équipements": "Machinery and equipment", "Matériaux de construction": "Building materials", "Agroalimentaire": "Food", "Textile et mode": "Textiles and clothing", "Agriculture et matières premières": "Agriculture and raw materials", "Cosmétiques et beauté": "Hygiene and beauty" };
const lienSur = (u: string, l: string) => /^https:\/\//.test(u) ? u.replace("ted.europa.eu/fr/", "ted.europa.eu/" + l + "/") : PAGE;

function ecrire(m: Lettre) {
  const i = m.langue === "es" ? 1 : m.langue === "en" ? 2 : 0, t = (...x: string[]) => x[i], s = [m.secteur, SECTEURS_ES[m.secteur], SECTEURS_EN[m.secteur]][i] ?? m.secteur, l = i ? "&l=" + m.langue : "";
  const url = (a: string) => PAGE + "?a=" + a + l + "#" + m.jeton;
  const date = (d: string | null) => d ? new Date(d + "T12:00:00Z").toLocaleDateString(t("fr-FR", "es-ES", "en-GB"), { day: "numeric", month: "long", year: "numeric" }) : t("non indiquée", "no indicada", "not stated");
  const ACH = t("Acheteur", "Comprador", "Buyer"), FIN = t("Date limite", "Fecha límite", "Deadline");
  let objet: string, blocs: string[], texte: string[], bouton: [string, string] | undefined;
  if (m.genre === "confirmation") {
    objet = t("Confirmez vos alertes : ", "Confirma tus alertas: ", "Confirm your alerts: ") + s + " · " + m.pays;
    const p = t("Quelqu’un a demandé à recevoir sur cet email les achats publics ouverts : " + s + ", " + m.pays + ". Si c’est vous, confirmez avec le bouton. Sinon, ne faites rien : nous effacerons votre email.",
      "Alguien ha pedido recibir en este email las compras públicas abiertas: " + s + ", " + m.pays + ". Si has sido tú, confirma con el botón. Si no, no hagas nada: borraremos tu email.",
      "Someone asked to receive open public purchases at this email: " + s + ", " + m.pays + ". If it was you, confirm with the button. If not, do nothing: we will erase your email.");
    const b = t("Confirmer", "Confirmar", "Confirm"); bouton = [b, url("confirmer")];
    blocs = ["<p style=\"margin:0\">" + e(p) + "</p>"];
    texte = [p, b + " : " + url("confirmer")];
  } else {
    const n = m.achats.length;
    objet = n + t(" achat(s) public(s) ouvert(s) : ", " compra(s) pública(s) abierta(s): ", " open public purchase(s): ") + s + " · " + m.pays;
    const p = t("Ces administrations cherchent un fournisseur maintenant. Les conditions complètes sont dans l’avis officiel.", "Estas administraciones buscan proveedor ahora. Las condiciones completas están en el anuncio oficial.", "These public bodies are looking for a supplier now. The full conditions are in the official notice.");
    const voir = t("Voir l’avis officiel", "Ver el anuncio oficial", "See the official notice");
    blocs = ["<p style=\"margin:0 0 12px\">" + e(p) + "</p>", ...m.achats.map((a) => `<div style="border-top:1px solid #ddd;padding:14px 0"><strong>${e(a.simple || a.titre)}</strong><br>${a.simple ? e(a.titre) + "<br>" : ""}${ACH} : ${e(a.acheteur || "—")}<br>${FIN} : ${e(date(a.date_limite))}<br><a href="${e(lienSur(a.lien, m.langue))}">${voir}</a></div>`)];
    texte = [p, ...m.achats.map((a) => (a.simple ? a.simple + "\n" : "") + a.titre + "\n" + ACH + " : " + (a.acheteur || "—") + "\n" + FIN + " : " + date(a.date_limite) + "\n" + lienSur(a.lien, m.langue))];
    if (m.achats.some((a) => a.simple)) { const ia = t("Les phrases simples sont écrites par une IA, puis relues par une autre. L’avis officiel fait foi.", "Las frases sencillas las escribe una IA y otra las revisa. Solo el anuncio oficial es válido.", "The plain sentences are written by an AI and checked by another. Only the official notice is binding."); blocs.push(`<p style="font-size:13px;color:#555">${e(ia)}</p>`); texte.push(ia); }
    if (!m.vip && m.offre?.ouvert) {
      const v = t("Avec l’alerte gratuite, vous recevez 3 achats par semaine. Avec le VIP (" + m.offre.prix + " € par mois), jusqu’à 15 chaque jour.", "Con la alerta gratis recibes 3 compras por semana. Con el VIP (" + m.offre.prix + " € al mes) recibes hasta 15 cada día.", "With the free alert you receive 3 purchases a week. With VIP (€" + m.offre.prix + " a month), up to 15 every day.");
      blocs.push(`<p style="border-top:1px solid #ddd;padding-top:14px">${e(v)} <a href="${e(url("vip"))}">${t("Demander le VIP", "Pedir el VIP", "Request VIP")}</a></p>`); texte.push(v + " " + url("vip"));
    }
  }
  const stop = url("arreter"), pied = t("Vous recevez ce message car cet email a été inscrit sur makcisscapital.com. Source des achats : avis publics officiels (TED, AchatsCanada). MAKCISS CAPITAL n’est pas une administration.", "Recibes este mensaje porque alguien inscribió este email en makcisscapital.com. Fuente de las compras: anuncios públicos oficiales (TED, CanadaBuys). MAKCISS CAPITAL no es una administración.", "You receive this message because this email was registered on makcisscapital.com. Source of the purchases: official public notices (TED, CanadaBuys). MAKCISS CAPITAL is not a public body.");
  const fin = t("Ne plus recevoir et effacer mon email", "Dejar de recibir y borrar mi email", "Stop receiving and erase my email");
  return { objet: objet.slice(0, 150), stop, texte: texte.join("\n\n") + "\n\n—\n" + pied + "\n" + fin + " : " + stop,
    html: habiller({ langue: m.langue, image: "recherche", titre: objet, apercu: t("Vos alertes d’achats publics", "Tus alertas de compras públicas", "Your public purchase alerts"), corps: blocs.join(""), bouton, pied: `${e(pied)}<br><a href="${e(stop)}" style="color:#15204B">${fin}</a>` }) };
}

type Etape = { cle: string; genre: "etape" | "recue"; quoi: "creation" | "produit"; etape: string; numero: number; jeton: string; email: string; langue: "fr" | "es" | "en"; montant: number | null; devise: string; suivi: string | null };
const MOTS: Record<string, [string, string][]> = {
  recue: [["Nous avons reçu votre commande", "Votre demande est bien arrivée. Gardez cet email : le bouton ouvre votre page privée, où vous suivez tout. Ne partagez pas ce lien. Si vous n’avez rien demandé, ne faites rien."], ["Hemos recibido tu pedido", "Tu solicitud ha llegado bien. Guarda este email: el botón abre tu página privada, donde puedes seguirlo todo. No compartas este enlace. Si no has pedido nada, no hagas nada."], ["We have received your order", "Your request has arrived. Keep this email: the button opens your private page, where you can follow everything. Do not share this link. If you did not ask for anything, do nothing."]],
  devis: [["Votre devis est prêt", "Lisez le prix et le contrat sur votre page, puis décidez. Vous ne payez rien avant d’accepter."], ["Tu presupuesto está listo", "Lee el precio y el contrato en tu página, y decide. No pagas nada antes de aceptar."], ["Your quote is ready", "Read the price and the contract on your page, then decide. You pay nothing before you accept."]],
  acceptee: [["Votre produit est disponible", "Vous pouvez payer maintenant. Vous avez 3 jours. Votre colis part après le paiement."], ["Tu producto está disponible", "Ya puedes pagar. Tienes 3 días. Tu paquete sale después del pago."], ["Your product is available", "You can pay now. You have 3 days. Your parcel leaves after payment."]],
  non_recu: [["Votre paiement n’est pas encore trouvé", "Nous ne voyons pas encore votre paiement. Regardez votre banque, puis ouvrez votre page. Ne payez pas deux fois : en cas de doute, répondez à cet email."], ["Aún no encontramos tu pago", "Todavía no vemos tu pago. Mira tu banco y abre tu página. No pagues dos veces: si tienes dudas, responde a este email."], ["We have not found your payment yet", "We cannot see your payment yet. Check your bank, then open your page. Do not pay twice: if in doubt, reply to this email."]],
  payee: [["Votre paiement est arrivé", "Merci. Nous préparons votre commande."], ["Tu pago ha llegado", "Gracias. Estamos preparando tu pedido."], ["Your payment has arrived", "Thank you. We are preparing your order."]],
  envoyee: [["Votre colis est en route", "Votre colis part vers vous."], ["Tu paquete está en camino", "Tu paquete va hacia ti."], ["Your parcel is on its way", "Your parcel is heading to you."]],
  livree: [["Votre commande est prête", "Ouvrez votre page pour la voir."], ["Tu pedido está listo", "Abre tu página para verlo."], ["Your order is ready", "Open your page to see it."]],
  refusee: [["Votre demande n’est pas acceptée", "Désolé, nous ne pouvons pas faire cette commande. Vous n’avez rien à payer."], ["Tu solicitud no ha sido aceptada", "Lo sentimos, no podemos hacer este pedido. No tienes que pagar nada."], ["Your request was not accepted", "Sorry, we cannot take this order. You have nothing to pay."]],
};
function ecrireEtape(m: Etape) {
  const i = m.langue === "es" ? 1 : m.langue === "en" ? 2 : 0, t = (...x: string[]) => x[i], [titre, corps] = MOTS[m.etape][i], N = t("n° ", "n.º ", "no. ") + m.numero;
  const lien = "https://makcisscapital.com/" + (m.quoi === "creation" ? "video-pro.html" : "reservation.html") + (i ? "?l=" + m.langue : "") + "#" + m.jeton, L = [corps];
  if (["devis", "acceptee"].includes(m.etape) && m.montant) L.push(t("Prix total : ", "Precio total: ", "Total price: ") + Number(m.montant).toLocaleString(t("fr-FR", "es-ES", "en-GB"), { style: "currency", currency: m.devise || "EUR" }));
  if (m.etape === "envoyee" && m.suivi) L.push(t("Numéro de suivi : ", "Número de seguimiento: ", "Tracking number: ") + m.suivi);
  const b = t("Ouvrir ma page", "Abrir mi página", "Open my page"), pied = t("Vous recevez cet email car cette adresse a été donnée pour une commande sur makcisscapital.com.", "Recibes este email porque esta dirección se dio para un pedido en makcisscapital.com.", "You receive this email because this address was given for an order on makcisscapital.com.");
  return { objet: titre + " · " + N, texte: [titre, ...L, b + " : " + lien, "MAKCISS CAPITAL\n" + pied].join("\n\n"),
    html: habiller({ langue: m.langue, image: ({ recue: "colis", devis: "argent", acceptee: "ok", non_recu: "argent", payee: "argent", envoyee: "camion", livree: "ok", refusee: "alerte" } as Record<string, string>)[m.etape] ?? "colis", titre, sur: t("Commande ", "Pedido ", "Order ") + N, apercu: corps, corps: L.map((x, k) => `<p style="margin:${k ? 12 : 0}px 0 0">${k ? "<strong>" + e(x) + "</strong>" : e(x)}</p>`).join(""), bouton: [b, lien], pied: e(pied) }) };
}
// Le commerçant apprend qu'on lui demande quelque chose. Ni nom ni texte du client ici : il les lit dans son espace.
type Pro = { cle: string; sujet: string; email: string; lien: string; langue: "fr" | "es" | "en"; mots?: [string, string][] | null };
// Un texte donné par la base (table courrier_mots) passe avant ceux d'ici : un nouvel email ne demande plus de changer ce fichier
const PROS: Record<string, [string, string][]> = {
  commande: [["Vous avez une nouvelle commande", "Un client attend votre réponse. Ouvrez la commande pour voir les produits et le jour choisi."], ["Tienes un nuevo pedido", "Un cliente espera tu respuesta. Abre el pedido para ver los productos y el día elegido."], ["You have a new order", "A customer is waiting for your answer. Open the order to see the products and the chosen day."]],
  reservation: [["Vous avez une nouvelle réservation", "Un client attend votre réponse. Ouvrez la demande pour voir le jour et l’heure."], ["Tienes una nueva reserva", "Un cliente espera tu respuesta. Abre la solicitud para ver el día y la hora."], ["You have a new booking", "A customer is waiting for your answer. Open the request to see the day and time."]],
  cadeau: [["On vous demande une carte cadeau", "Ouvrez la demande. Confirmez seulement après avoir reçu le paiement."], ["Te piden una tarjeta regalo", "Abre la solicitud. Confirma solo después de recibir el pago."], ["Someone wants a gift card", "Open the request. Confirm only after you receive the payment."]],
  annulee: [["Un client a annulé", "Ouvrez votre espace pour voir la demande. Ne la préparez plus."], ["Un cliente ha anulado", "Abre tu espacio para ver la solicitud. Ya no la prepares."], ["A customer has cancelled", "Open your space to see the request. Do not prepare it any more."]],
  rdv: [["Vous avez un nouveau rendez-vous", "Un client a réservé une heure. Ouvrez votre agenda pour la voir."], ["Tienes una nueva cita", "Un cliente ha reservado una hora. Abre tu agenda para verla."], ["You have a new appointment", "A customer has booked a time. Open your calendar to see it."]],
  rdv_annule: [["Un rendez-vous est annulé", "L’heure est de nouveau libre dans votre agenda."], ["Se ha anulado una cita", "La hora vuelve a estar libre en tu agenda."], ["An appointment was cancelled", "The time is free again in your calendar."]],
  a_confirmer: [["Une commande attend votre réponse", "Dites si vous pouvez livrer. Le client paie seulement après votre oui."], ["Un pedido espera tu respuesta", "Di si puedes entregarlo. El cliente paga solo después de tu sí."], ["An order is waiting for your answer", "Say if you can deliver. The customer pays only after your yes."]],
  a_envoyer: [["Une commande payée est à envoyer", "Le paiement est confirmé. Préparez le colis, puis indiquez l’envoi."], ["Un pedido pagado está por enviar", "El pago está confirmado. Prepara el paquete y luego indica el envío."], ["A paid order is ready to ship", "The payment is confirmed. Prepare the parcel, then mark it as sent."]],
  paiement: [["Un client dit avoir payé", "Regardez votre compte bancaire avant de confirmer. N’envoyez rien avant d’avoir vu l’argent."], ["Un cliente dice que ha pagado", "Mira tu cuenta bancaria antes de confirmar. No envíes nada hasta ver el dinero."], ["A customer says they have paid", "Check your bank account before you confirm. Do not ship anything until you see the money."]],
  achat_paye: [["Votre paiement est confirmé", "Le vendeur a bien reçu votre argent. Il prépare votre colis."], ["Tu pago está confirmado", "El vendedor ha recibido tu dinero. Está preparando tu paquete."], ["Your payment is confirmed", "The seller has received your money. They are preparing your parcel."]],
  achat_conteste: [["Le vendeur ne trouve pas votre paiement", "Regardez votre banque, puis ouvrez votre espace. Ne payez pas deux fois. En cas de doute, répondez à cet email."], ["El vendedor no encuentra tu pago", "Mira tu banco y abre tu espacio. No pagues dos veces. Si tienes dudas, responde a este email."], ["The seller cannot find your payment", "Check your bank, then open your space. Do not pay twice. If in doubt, reply to this email."]],
  achat_route: [["Votre colis est en route", "Quand vous l’aurez reçu, dites-le dans votre espace."], ["Tu paquete está en camino", "Cuando lo recibas, dilo en tu espacio."], ["Your parcel is on its way", "When you receive it, say so in your space."]],
  achat_arrete: [["Une commande est arrêtée", "Cette commande est refusée ou annulée. Ouvrez votre espace pour voir laquelle. Ne payez plus et n’envoyez plus rien pour elle."], ["Un pedido se ha detenido", "Este pedido se ha rechazado o anulado. Abre tu espacio para ver cuál. No pagues ni envíes nada más por él."], ["An order has been stopped", "This order was declined or cancelled. Open your space to see which one. Do not pay or ship anything more for it."]],
  achat_a_payer: [["Votre commande attend votre paiement", "Le colis part quand le vendeur a reçu l’argent. Sans paiement, la commande est annulée après 3 jours. Si vous avez déjà payé, dites-le dans votre espace."], ["Tu pedido espera tu pago", "El paquete sale cuando el vendedor ha recibido el dinero. Sin pago, el pedido se anula a los 3 días. Si ya has pagado, dilo en tu espacio."], ["Your order is waiting for your payment", "The parcel leaves once the seller has received the money. Without payment, the order is cancelled after 3 days. If you have already paid, say so in your space."]],
  achat_recu: [["Avez-vous reçu votre colis ?", "Si oui, dites-le dans votre espace. Sinon, touchez « Un problème ? » sur votre commande."], ["¿Has recibido tu paquete?", "Si es así, dilo en tu espacio. Si no, toca «¿Algún problema?» en tu pedido."], ["Have you received your parcel?", "If so, say it in your space. If not, tap “A problem?” on your order."]],
  achat_retard: [["Votre colis n’est pas encore parti", "Le vendeur a reçu l’argent il y a plus de 5 jours. Écrivez-lui, ou touchez « Un problème ? » sur votre commande."], ["Tu paquete todavía no ha salido", "El vendedor recibió el dinero hace más de 5 días. Escríbele, o toca «¿Algún problema?» en tu pedido."], ["Your parcel has not left yet", "The seller received the money more than 5 days ago. Write to them, or tap “A problem?” on your order."]],
  identite_ok: [["Vos papiers sont acceptés", "Votre compte est à jour. Ouvrez votre espace pour continuer."], ["Tus documentos están aceptados", "Tu cuenta está al día. Abre tu espacio para continuar."], ["Your documents are accepted", "Your account is up to date. Open your space to continue."]],
  identite_non: [["Vos papiers ne sont pas acceptés", "Ouvrez votre espace pour lire la raison et recommencer. N’envoyez jamais vos papiers par email."], ["Tus documentos no se han aceptado", "Abre tu espacio para leer el motivo y volver a empezar. No envíes nunca tus documentos por email."], ["Your documents were not accepted", "Open your space to read the reason and try again. Never send your documents by email."]],
  assistance: [["MAKCISS vous a répondu", "Ouvrez votre espace pour lire la réponse."], ["MAKCISS te ha respondido", "Abre tu espacio para leer la respuesta."], ["MAKCISS has replied to you", "Open your space to read the answer."]],
  agenda_fin: [["Votre essai Rendez-vous finit bientôt", "Après l’essai, vos clients ne pourront plus réserver. Ouvrez votre espace si vous voulez garder la page."], ["Tu prueba de Citas termina pronto", "Después de la prueba, tus clientes ya no podrán reservar. Abre tu espacio si quieres conservar la página."], ["Your Appointments trial ends soon", "After the trial, your customers can no longer book. Open your space if you want to keep the page."]],
  agenda_ferme: [["Votre page de rendez-vous est fermée", "Votre essai est fini : vos clients ne peuvent plus réserver. Vous pouvez la rouvrir dans votre espace."], ["Tu página de citas está cerrada", "Tu prueba ha terminado: tus clientes ya no pueden reservar. Puedes reabrirla en tu espacio."], ["Your appointments page is closed", "Your trial has ended: your customers can no longer book. You can reopen it in your space."]],
  message: [["Vous avez un message non lu", "Quelqu’un vous a écrit sur MAKCISS CAPITAL. Ouvrez la discussion pour lire et répondre."], ["Tienes un mensaje sin leer", "Alguien te ha escrito en MAKCISS CAPITAL. Abre la conversación para leer y responder."], ["You have an unread message", "Someone wrote to you on MAKCISS CAPITAL. Open the chat to read and reply."]],
  appel: [["Vous avez un appel manqué", "Quelqu’un vous a appelé sur MAKCISS CAPITAL. Ouvrez la discussion pour rappeler ou répondre."], ["Tienes una llamada perdida", "Alguien te ha llamado en MAKCISS CAPITAL. Abre la conversación para devolver la llamada o responder."], ["You have a missed call", "Someone called you on MAKCISS CAPITAL. Open the chat to call back or reply."]],
};
const IMAGE: Record<string, string> = { commande: "colis", reservation: "rdv", cadeau: "cadeau", annulee: "alerte", rdv: "rdv", rdv_annule: "rdv", a_confirmer: "colis", a_envoyer: "camion", paiement: "argent", achat_paye: "argent", achat_conteste: "alerte", achat_route: "camion", achat_arrete: "alerte", achat_a_payer: "argent", achat_recu: "colis", achat_retard: "camion", identite_ok: "papiers", identite_non: "papiers", assistance: "aide", agenda_fin: "rdv", agenda_ferme: "rdv", message: "message", appel: "appel" };
function ecrirePro(m: Pro) {
  const i = m.langue === "es" ? 1 : m.langue === "en" ? 2 : 0, t = (...x: string[]) => x[i], [titre, corps] = (m.mots ?? PROS[m.sujet])[i], p = /^#(ma-boutique|mon-site)\/(\d+)$/.exec(m.lien), q = i ? "?l=" + m.langue : "";
  const lien = "https://makcisscapital.com/" + (p ? p[1] + ".html" + q + "#" + p[2] : "app.html" + q + (/^#[a-z]+(\/[0-9a-f-]{36})?$/.test(m.lien) ? m.lien : ""));
  const chat = m.sujet === "message" || m.sujet === "appel", b = chat ? t("Ouvrir la discussion", "Abrir la conversación", "Open the chat") : t("Ouvrir mon espace", "Abrir mi espacio", "Open my space"), pied = chat ? t("Vous recevez un seul email, jusqu’à ce que vous lisiez vos messages. Vous avez un compte MAKCISS CAPITAL.", "Recibes un solo email hasta que leas tus mensajes. Tienes una cuenta en MAKCISS CAPITAL.", "You receive a single email until you read your messages. You have a MAKCISS CAPITAL account.") : /^(identite|assistance)/.test(m.sujet) ? t("Vous recevez cet email car vous avez un compte MAKCISS CAPITAL.", "Recibes este email porque tienes una cuenta en MAKCISS CAPITAL.", "You receive this email because you have a MAKCISS CAPITAL account.") : t("Vous recevez cet email car vous achetez, vendez ou prenez des rendez-vous avec MAKCISS CAPITAL.", "Recibes este email porque compras, vendes o das citas con MAKCISS CAPITAL.", "You receive this email because you buy, sell or take appointments with MAKCISS CAPITAL.");
  return { objet: titre, texte: [titre, corps, b + " : " + lien, "MAKCISS CAPITAL\n" + pied].join("\n\n"),
    html: habiller({ langue: m.langue, image: IMAGE[m.sujet] ?? (/^remb_/.test(m.sujet) ? "argent" : "cloche"), titre, apercu: corps, corps: `<p style="margin:0">${e(corps)}</p>`, bouton: [b, lien], pied: e(pied) }) };
}
type Prete = { cle: string; genre: string; email: string; objet: string; texte: string; html: string };
// Les lettres du client, puis celles du commerçant. Une panne d'un côté n'arrête pas l'autre.
async function etapes(): Promise<{ n: number; faute: string | null }> {
  const A = await sb.rpc("courrier_etapes", { p_max: 10 }), B = await sb.rpc("courrier_pros", { p_max: 10 });
  const P: Prete[] = [...((A.data ?? []) as Etape[]).filter((m) => MOTS[m.etape]).map((m) => ({ cle: m.cle, genre: m.genre as string, email: m.email, ...ecrireEtape(m) })), ...((B.data ?? []) as Pro[]).filter((m) => m.mots ?? PROS[m.sujet]).map((m) => ({ cle: m.cle, genre: "commerce", email: m.email, ...ecrirePro(m) }))];
  let n = 0, faute: string | null = (A.error ?? B.error)?.message.slice(0, 80) ?? null;
  for (const m of P) {
    try {
      const { data: place, error: er } = await sb.rpc("reserver_envoi", { p_cle: m.cle, p_genre: m.genre, p_email: m.email });
      if (er) { faute = er.message.slice(0, 80); break; } if (place === "arret") break; if (place !== "ok") continue;
      const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + CLE, "Content-Type": "application/json", "Idempotency-Key": m.cle }, body: JSON.stringify({ from: DE, to: [m.email], subject: m.objet, text: m.texte, html: m.html }), signal: AbortSignal.timeout(20000) });
      if (!r.ok) { faute = r.status + " " + (await r.text()).slice(0, 80); const panne = [401, 403, 429].includes(r.status); if (r.status < 500 && r.status !== 409) await sb.rpc("envoi_rate", { p_cle: m.cle, p_erreur: faute, p_compte: !panne }); if (panne) break; continue; }
      await sb.rpc("envoi_parti", { p_cle: m.cle, p_ids: [] }); n++; await new Promise((ok) => setTimeout(ok, 600));
    } catch (x) { faute = String(x).slice(0, 80); }
  }
  return { n, faute };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  if (!CLE) { await sb.rpc("radar_facteur_bilan", { p_partis: 0, p_erreur: "service d’email absent" }); return Response.json({ envoyes: 0 }); }
  const corps = await req.json().catch(() => ({})), E = await etapes();
  if (corps?.etapes === true) { if (E.faute) await sb.rpc("radar_facteur_bilan", { p_partis: E.n, p_erreur: E.faute }); return Response.json({ envoyes: E.n, faute: E.faute }); }
  const { data, error } = await sb.rpc("radar_courrier", { p_max: 15 });
  if (error) { await sb.rpc("radar_facteur_bilan", { p_partis: 0, p_erreur: error.message }); return Response.json({ erreur: error.message }, { status: 500 }); }
  let n = E.n, faute: string | null = E.faute;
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
