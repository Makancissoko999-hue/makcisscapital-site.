"""Atelier numérique : fabrique « Clients qui reviennent », un classeur de fidélité pour salons, cafés et boutiques, en français, espagnol et anglais.
Chaque langue donne deux fichiers : un exemple rempli et un classeur vide. controle_fidelite.py recalcule tout à part et refuse la moindre erreur."""
import sys, os, datetime as D, random
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.drawing.line import LineProperties
from classeur import Classeur, figer, VERT, JAUNE, ROUGE, BLEU, NEUTRE, GRIS

VERSION = "1.0"
NC, NV, NL, P0 = 500, 5000, 100, 6      # clients, visites, lignes des listes ; première ligne de données
FC, FV = P0 + NC - 1, P0 + NV - 1

T = {
 "fr": dict(nom="Clients qui reviennent", fichier="Clients-qui-reviennent", vide="vide", ex="exemple", tva=.20,
  feuilles=["Départ", "Tableau de bord", "Clients", "Visites", "À rappeler", "Récompenses prêtes", "Ma récompense", "Mois", "Aide"],
  sous="Savoir qui revient, qui s’éloigne, et ce que votre carte de fidélité vous coûte vraiment.",
  etapes=["1. Réglages : remplissez les cases jaunes ci-dessous. Choisissez des points selon le montant, ou un tampon par visite.", "2. Clients : une ligne par client. Notez s’il accepte de recevoir vos messages.", "3. Visites : une ligne à chaque passage. Les points se comptent tout seuls.", "4. Chaque semaine : ouvrez « À rappeler » et « Récompenses prêtes »."],
  regle="Vous écrivez seulement dans les cases jaunes. Le reste se calcule tout seul.",
  reg=["Nom du commerce", "La récompense", "Comment compter", "Points gagnés pour 1 €", "Points ou tampons pour une récompense", "Ce que la récompense vous coûte, sans taxe", "Taxe sur les ventes (TVA)", "Votre marge, avant loyer et salaires", "Premier jour du suivi", "Date du jour (vide : aujourd’hui)", "Jours entre deux visites, si on ne sait pas encore", "Retard accepté avant de rappeler", "Perdu de vue après (jours)", "Fiche à effacer après (jours sans visite)"],
  modes=["Par montant", "Par visite"], recompense="un soin offert", oui=["Oui", "Non"],
  exemple="EXEMPLE : commerce, clients et chiffres inventés pour montrer le fonctionnement.",
  limites="Ce classeur compte ce que vous notez. Il n’est relié ni à votre caisse, ni à un téléphone, et n’envoie aucun message. Il ne remplace ni votre comptable, ni un conseil juridique.",
  cli=["Client", "Téléphone ou email", "Accepte vos messages", "Accord donné le", "Points au départ", "Visites", "Dernière visite", "Jours depuis", "Son rythme, en jours", "Dépensé", "Panier moyen", "Points", "Récompenses prêtes", "État"],
  cli_aide="Un nom court ou un numéro de carte par client, toujours écrit pareil. Demandez l’accord avant d’envoyer un message, et notez la date.",
  etats=["À vérifier", "Sans visite", "À effacer", "Perdu de vue", "À rappeler", "Nouveau", "Régulier"],
  vis=["Date", "Client", "Montant payé", "Récompenses données", "Contrôle", "Points gagnés"], vis_aide="Montant taxe comprise. Si le client utilise sa récompense, écrivez 1 : les points sont retirés tout seuls. Avec les tampons, le montant est facultatif.",
  ctl=["OK", "Date ?", "Client ?", "Montant ?", "Récompense ?"],
  rap=["Rang", "Client", "Contact", "Dernière visite", "Jours depuis", "Son rythme, en jours", "Dépensé", "Message prêt à copier"], rap_aide="Ils venaient, et ils sont en retard sur leur propre rythme. Ceux qui ont le plus dépensé d’abord. Vous pouvez changer le texte en jaune : avec des tampons, écrivez « tampons » au lieu de « points ».",
  mots=["{client}","{commerce}","{manque}","{recompense}"], modele="Votre texte", m1="Bonjour {client}, c’est {commerce}. Plus que {manque} points pour {recompense}. À bientôt ? Répondez STOP pour ne plus recevoir nos messages.", m2="Bonjour {client}, c’est {commerce}. Votre récompense est prête : {recompense}. Elle vous attend ! Répondez STOP pour ne plus recevoir nos messages.",
  non="Pas d’accord noté : parlez-lui à sa prochaine visite.",
  rec=["Rang", "Client", "Contact", "Points", "Récompenses prêtes", "Dernière visite", "Message prêt à copier"], rec_aide="Un client qui a gagné sa récompense a une bonne raison de revenir. Dites-le-lui.", rec_t=["Clients concernés", "Récompenses à donner", "Coût si tous viennent"],
  sim_aide="Votre récompense est-elle trop généreuse ? Essayez deux autres idées dans les cases jaunes.", sim_h=["", "Aujourd’hui", "Idée 1", "Idée 2"], lim="Part de votre gain que vous acceptez d’offrir", pan="Panier moyen, si aucune visite n’est notée",
  sim=["Points ou tampons demandés", "Coût de la récompense, sans taxe", "Le client achète pour environ", "Nombre de visites, environ", "Ces achats, sans taxe", "Ce que vous gagnez dessus", "Il vous reste après la récompense", "Part du gain offerte", "Avis", "Points minimum pour tenir votre limite"], sim_a=["Bien", "Trop généreux", "Vous perdez"],
  sim_note="Le gain est calculé avec votre marge, avant loyer et salaires. « Environ » : les centimes perdus en arrondissant les points ne sont pas comptés.",
  moi=["Mois", "Visites", "Ventes", "Nouveaux clients", "Visites de clients déjà venus", "Récompenses données", "Coût des récompenses"], moi_aide="Les douze derniers mois. Un client est nouveau le mois de sa première visite notée, sauf s’il avait déjà des points au départ.",
  tab=["Clients suivis", "Venus depuis 30 jours", "À rappeler", "Ont une récompense prête", "Clients revenus au moins une fois", "À corriger ou à effacer"], tab_aide="Ouvrez cette feuille chaque semaine. Tout se met à jour avec vos visites.", t_rap="À rappeler d’abord", t_best="Vos meilleurs clients", g_mois="Visites par mois : nouveaux clients et clients déjà venus", g_s=["Nouveaux clients", "Déjà venus"], col_r=["Client", "Dernière visite", "Jours depuis", "Dépensé"], col_b=["Client", "Visites", "Dépensé", "État"],
  aide=[("Par où commencer ?", "Par vos clients réguliers. Ajoutez les autres à leur prochaine visite. Si quelqu’un a déjà des points ou des tampons sur une carte, écrivez-les dans « Points au départ »."), ("Comment savoir qu’un client est en retard ?", "Après trois visites, le classeur connaît son rythme. S’il vient tous les 30 jours et que vous acceptez 50 % de retard, il apparaît après 45 jours. Avant trois visites, le rythme des réglages est utilisé."), ("Un client est « À vérifier » ?", "Son nom apparaît deux fois, ou il a utilisé plus de points qu’il n’en a."), ("Une visite est en rouge ?", "Le contrôle dit quelle case corriger. Tant qu’elle est rouge, la visite ne compte pas."), ("Puis-je écrire à tous mes clients ?", "Non. Écrivez seulement à ceux qui ont accepté vos messages. Avoir une carte de fidélité ne suffit pas. Arrêtez dès qu’ils le demandent."), ("Que dois-je dire à mes clients sur leurs données ?", "Dites pourquoi vous les notez, combien de temps, et qu’ils peuvent les voir ou les faire effacer. Notez le minimum. N’écrivez rien sur la santé ou la vie privée."), ("Pourquoi « À effacer » ?", "On ne garde pas une fiche sans fin. Le réglage est de trois ans sans visite, durée souvent prise comme repère en France. Vérifiez la règle de votre pays. Effacez la fiche et le nom dans Visites."), ("Protéger le fichier", "Mettez un mot de passe : Fichier, Informations, Protéger le classeur. Ne l’envoyez à personne."), ("Combien de place ?", "500 clients et 5 000 visites. Ensuite : gardez une copie, reportez les points dans « Points au départ », changez le premier jour et videz les visites."), ("Cela marche sans internet ?", "Oui. Aucune macro, aucune connexion. Excel 2013 ou plus récent, ou LibreOffice.")],
  commerce="Salon Exemple"),
 "es": dict(nom="Clientes que vuelven", fichier="Clientes-que-vuelven", vide="vacio", ex="ejemplo", tva=.21,
  feuilles=["Inicio", "Panel", "Clientes", "Visitas", "Para contactar", "Premios listos", "Mi premio", "Meses", "Ayuda"],
  sous="Saber quién vuelve, quién se aleja y cuánto te cuesta de verdad tu tarjeta de fidelidad.",
  etapes=["1. Ajustes: rellena las casillas amarillas de abajo. Elige puntos según el importe o un sello por visita.", "2. Clientes: una línea por cliente. Anota si acepta recibir tus mensajes.", "3. Visitas: una línea cada vez que viene. Los puntos se cuentan solos.", "4. Cada semana: abre «Para contactar» y «Premios listos»."],
  regle="Escribe solo en las casillas amarillas. Lo demás se calcula solo.",
  reg=["Nombre del negocio", "El premio", "Cómo contar", "Puntos ganados por 1 €", "Puntos o sellos para un premio", "Lo que te cuesta el premio, sin IVA", "Impuesto sobre las ventas (IVA)", "Tu margen, antes de alquiler y salarios", "Primer día del control", "Fecha de hoy (vacío: hoy)", "Días entre dos visitas, si aún no se sabe", "Retraso aceptado antes de contactar", "Perdido de vista tras (días)", "Ficha para borrar tras (días sin visita)"],
  modes=["Por importe", "Por visita"], recompense="un tratamiento de regalo", oui=["Sí", "No"],
  exemple="EJEMPLO: negocio, clientes y cifras inventados para mostrar cómo funciona.",
  limites="Este libro cuenta lo que tú anotas. No está conectado a tu caja ni a un teléfono, y no envía ningún mensaje. No sustituye a tu gestor ni a un asesor legal.",
  cli=["Cliente", "Teléfono o email", "Acepta tus mensajes", "Permiso dado el", "Puntos al empezar", "Visitas", "Última visita", "Días desde entonces", "Su ritmo, en días", "Gastado", "Compra media", "Puntos", "Premios listos", "Estado"],
  cli_aide="Un nombre corto o un número de tarjeta por cliente, escrito siempre igual. Pide permiso antes de enviar un mensaje y anota la fecha.",
  etats=["A revisar", "Sin visitas", "Para borrar", "Perdido de vista", "Contactar", "Nuevo", "Habitual"],
  vis=["Fecha", "Cliente", "Importe pagado", "Premios entregados", "Control", "Puntos ganados"], vis_aide="Importe con IVA. Si el cliente usa su premio, escribe 1: los puntos se restan solos. Con los sellos, el importe es opcional.",
  ctl=["OK", "¿Fecha?", "¿Cliente?", "¿Importe?", "¿Premio?"],
  rap=["Puesto", "Cliente", "Contacto", "Última visita", "Días desde entonces", "Su ritmo, en días", "Gastado", "Mensaje listo para copiar"], rap_aide="Venían, y van con retraso según su propio ritmo. Primero, los que más han gastado. Puedes cambiar el texto en amarillo: si usas sellos, escribe «sellos» en lugar de «puntos».",
  mots=["{cliente}","{negocio}","{faltan}","{premio}"], modele="Tu texto", m1="Hola, {cliente}, somos {negocio}. Te faltan {faltan} puntos para conseguir {premio}. ¿Nos vemos pronto? Responde BAJA para no recibir más mensajes.", m2="Hola, {cliente}, somos {negocio}. Tu premio está listo: {premio}. ¡Te espera! Responde BAJA para no recibir más mensajes.",
  non="Sin permiso anotado: díselo en su próxima visita.",
  rec=["Puesto", "Cliente", "Contacto", "Puntos", "Premios listos", "Última visita", "Mensaje listo para copiar"], rec_aide="Un cliente que ya ha ganado su premio tiene un buen motivo para volver. Díselo.", rec_t=["Clientes con premio", "Premios por entregar", "Coste si vienen todos"],
  sim_aide="¿Tu premio es demasiado generoso? Prueba otras dos ideas en las casillas amarillas.", sim_h=["", "Hoy", "Idea 1", "Idea 2"], lim="Parte de tu ganancia que aceptas regalar", pan="Compra media, si no hay visitas anotadas",
  sim=["Puntos o sellos necesarios", "Coste del premio, sin IVA", "El cliente compra por unos", "Número de visitas, aproximado", "Esas compras, sin IVA", "Lo que ganas con ellas", "Te queda después del premio", "Parte de la ganancia regalada", "Opinión", "Puntos mínimos para respetar tu límite"], sim_a=["Bien", "Demasiado generoso", "Pierdes dinero"],
  sim_note="La ganancia se calcula con tu margen, antes de alquiler y salarios. Es una cifra aproximada: no cuenta los céntimos perdidos al redondear los puntos.",
  moi=["Mes", "Visitas", "Ventas", "Clientes nuevos", "Visitas de clientes que ya vinieron", "Premios entregados", "Coste de los premios"], moi_aide="Los últimos doce meses. Un cliente es nuevo el mes de su primera visita anotada, salvo si ya tenía puntos al empezar.",
  tab=["Clientes controlados", "Han venido en 30 días", "Para contactar", "Tienen un premio listo", "Clientes que han vuelto al menos una vez", "Por corregir o borrar"], tab_aide="Abre esta hoja cada semana. Todo se actualiza con tus visitas.", t_rap="Contacta primero con", t_best="Tus mejores clientes", g_mois="Visitas por mes: clientes nuevos y clientes que ya vinieron", g_s=["Clientes nuevos", "Ya vinieron"], col_r=["Cliente", "Última visita", "Días desde entonces", "Gastado"], col_b=["Cliente", "Visitas", "Gastado", "Estado"],
  aide=[("¿Por dónde empiezo?", "Por tus clientes habituales. Añade a los demás en su próxima visita. Si alguien ya tiene puntos o sellos en una tarjeta, escríbelos en «Puntos al empezar»."), ("¿Cómo se sabe que un cliente va con retraso?", "Después de tres visitas, el libro conoce su ritmo. Si viene cada 30 días y aceptas un 50 % de retraso, aparece después de 45 días. Antes de tres visitas se usa el ritmo de los ajustes."), ("¿Un cliente está «A revisar»?", "Su nombre aparece dos veces, o ha usado más puntos de los que tiene."), ("¿Una visita está en rojo?", "El control dice qué casilla corregir. Mientras está en rojo, la visita no cuenta."), ("¿Puedo escribir a todos mis clientes?", "No. Escribe solo a quienes han aceptado tus mensajes. Tener una tarjeta de fidelidad no basta. Para en cuanto te lo pidan."), ("¿Qué digo a mis clientes sobre sus datos?", "Di para qué los anotas, cuánto tiempo, y que pueden verlos o pedir que los borres. Anota lo mínimo. No escribas nada sobre salud o vida privada."), ("¿Por qué «Para borrar»?", "Una ficha no se guarda para siempre. El ajuste es de tres años sin visita, un plazo usado como referencia en Francia. Comprueba la norma de tu país. Borra la ficha y el nombre en Visitas."), ("Proteger el archivo", "Pon una contraseña: Archivo, Información, Proteger libro. No lo envíes a nadie."), ("¿Cuánto espacio hay?", "500 clientes y 5.000 visitas. Después: guarda una copia, pasa los puntos a «Puntos al empezar», cambia el primer día y vacía las visitas."), ("¿Funciona sin internet?", "Sí. Sin macros y sin conexión. Excel 2013 o posterior, o LibreOffice.")],
  commerce="Salón Ejemplo"),
 "en": dict(nom="Returning Customers", fichier="Returning-Customers", vide="blank", ex="example", tva=.20,
  feuilles=["Start", "Dashboard", "Customers", "Visits", "To contact", "Rewards ready", "My reward", "Months", "Help"],
  sous="Know who comes back, who is drifting away, and what your loyalty card really costs you.",
  etapes=["1. Settings: fill in the yellow cells below. Choose points by amount spent, or one stamp per visit.", "2. Customers: one line per customer. Note whether they agree to receive your messages.", "3. Visits: one line each time they come. Points are counted for you.", "4. Every week: open “To contact” and “Rewards ready”."],
  regle="Type only in the yellow cells. Everything else is calculated for you.",
  reg=["Business name", "The reward", "How to count", "Points earned per £1", "Points or stamps for one reward", "What the reward costs you, before tax", "Sales tax (VAT)", "Your margin, before rent and wages", "First day of tracking", "Today’s date (blank: today)", "Days between visits, when not yet known", "Lateness allowed before contacting", "Lost after (days)", "Delete record after (days without a visit)"],
  modes=["By amount", "By visit"], recompense="a free treatment", oui=["Yes", "No"],
  exemple="EXAMPLE: invented business, customers and figures, to show how it works.",
  limites="This workbook counts what you note. It is not connected to your till or a phone, and it sends no messages. It does not replace your accountant or legal advice.",
  cli=["Customer", "Phone or email", "Accepts your messages", "Agreed on", "Points at the start", "Visits", "Last visit", "Days since", "Their rhythm, in days", "Spent", "Average purchase", "Points", "Rewards ready", "Status"],
  cli_aide="One short name or card number per customer, always spelled the same way. Ask before sending a message, and note the date they agreed.",
  etats=["Check", "No visits", "Delete", "Lost", "Contact", "New", "Regular"],
  vis=["Date", "Customer", "Amount paid", "Rewards given", "Check", "Points earned"], vis_aide="Amount with tax included. If the customer uses a reward, type 1: the points are taken off for you. With stamps, the amount is optional.",
  ctl=["OK", "Date?", "Customer?", "Amount?", "Reward?"],
  rap=["Rank", "Customer", "Contact", "Last visit", "Days since", "Their rhythm, in days", "Spent", "Message ready to copy"], rap_aide="They used to come, and they are late by their own rhythm. Biggest spenders first. You can change the yellow text: if you use stamps, write “stamps” instead of “points”.",
  mots=["{customer}","{business}","{missing}","{reward}"], modele="Your text", m1="Hello {customer}, this is {business}. You are {missing} points away from {reward}. See you soon? Reply STOP to stop receiving our messages.", m2="Hello {customer}, this is {business}. Your reward is ready: {reward}. It is waiting for you! Reply STOP to stop receiving our messages.",
  non="No agreement noted: tell them at their next visit.",
  rec=["Rank", "Customer", "Contact", "Points", "Rewards ready", "Last visit", "Message ready to copy"], rec_aide="A customer who has earned a reward has a good reason to come back. Tell them.", rec_t=["Customers with a reward", "Rewards to give", "Cost if they all come"],
  sim_aide="Is your reward too generous? Try two other ideas in the yellow cells.", sim_h=["", "Today", "Idea 1", "Idea 2"], lim="Share of your earnings you agree to give away", pan="Average purchase, if no visits are noted",
  sim=["Points or stamps required", "Cost of the reward, before tax", "The customer buys for about", "Number of visits, roughly", "Those purchases, before tax", "What you earn on them", "Left for you after the reward", "Share of earnings given away", "Verdict", "Minimum points to stay within your limit"], sim_a=["Good", "Too generous", "You lose money"],
  sim_note="Earnings use your margin, before rent and wages. Figures are approximate: pennies lost when points are rounded down are not counted.",
  moi=["Month", "Visits", "Sales", "New customers", "Visits by returning customers", "Rewards given", "Cost of rewards"], moi_aide="The last twelve months. A customer is new in the month of their first noted visit, unless they already had points at the start.",
  tab=["Customers tracked", "Came in the last 30 days", "To contact", "Have a reward ready", "Customers who came back at least once", "To fix or delete"], tab_aide="Open this sheet every week. Everything updates with your visits.", t_rap="Contact these first", t_best="Your best customers", g_mois="Visits per month: new and returning customers", g_s=["New customers", "Returning"], col_r=["Customer", "Last visit", "Days since", "Spent"], col_b=["Customer", "Visits", "Spent", "Status"],
  aide=[("Where do I start?", "With your regulars. Add the others at their next visit. If someone already has points or stamps on a card, type them in “Points at the start”."), ("How do you know a customer is late?", "After three visits, the workbook knows their rhythm. If they come every 30 days and you allow 50% lateness, they appear after 45 days. Before three visits, the rhythm in the settings is used."), ("A customer says “Check”?", "Their name appears twice, or they have used more points than they have."), ("A visit is red?", "The check tells you which cell to fix. While it is red, the visit does not count."), ("Can I message all my customers?", "No. Only message those who agreed to it. Having a loyalty card is not enough. Stop as soon as they ask."), ("What do I tell customers about their data?", "Say why you note it, for how long, and that they can see it or have it deleted. Note the minimum. Write nothing about health or private life."), ("Why “Delete”?", "A record should not be kept forever. The setting is three years without a visit, a period used as a guide in France. Check the rule in your country. Delete the record and the name in Visits."), ("Protect the file", "Add a password: File, Info, Protect Workbook. Do not send it to anyone."), ("How much room do I have?", "500 customers and 5,000 visits. After that: save a copy, move the points to “Points at the start”, change the first day and clear the visits."), ("Does it work offline?", "Yes. It has no macros and no connection. Excel 2013 or later, or LibreOffice.")],
  commerce="Example Salon"),
}
# La fiche de vente, écrite avec le produit : le brouillon Gumroad se prépare seul. Les limites y sont dites, aucun gain n'est promis.
FICHE = dict(nom="Returning Customers: loyalty tracker for salons, cafés and shops (EN, ES, FR)", permalien="returning-customers", categorie="business-and-money", mots=["loyalty", "customer retention", "small business", "excel template", "salon", "spreadsheet"],
 resume="Excel workbook: who comes back, who is drifting away, and what your loyalty card really costs.", couvertures=[f"assets/numerique/gumroad-fidelite-{n}.jpg" for n in (1, 2, 3, 4)],
 description="<p><strong>Know who comes back, who is drifting away, and what your loyalty card really costs you.</strong></p><p>You note each visit. The workbook counts the points, learns each customer’s own rhythm, and tells you who is late.</p><h3>What it answers</h3><ul><li>Which regular customers have stopped coming, biggest spenders first.</li><li>Who has earned a reward, with a short message ready to copy.</li><li>Whether your reward is too generous, and how many points to ask for instead.</li></ul><h3>What you get</h3><ul><li>A blank Excel workbook, ready for your own customers.</li><li>The same workbook already filled in, so you can see how it works.</li><li>Both files in English, Spanish and French: six files.</li><li>Points by amount spent, or one stamp per visit.</li><li>Room for 500 customers and 5,000 visits.</li><li>New and returning customers, month by month.</li></ul><h3>Good to know</h3><ul><li>You need Excel or LibreOffice. A computer is easier than a phone for filling it in.</li><li>You note the visits yourself: it is not connected to your till.</li><li>It does not send messages. It only prepares one for customers who agreed to receive them.</li><li>It holds your customers’ data: protect the file and follow the privacy rules of your country.</li><li>The salon, customers and figures in the pictures are made up for the example.</li><li>We do not promise any earnings.</li></ul><h3>Español</h3><p>Sabe quién vuelve, quién se aleja y cuánto te cuesta de verdad tu tarjeta de fidelidad. Recibes un libro de Excel vacío y otro ya relleno, en español, inglés y francés. Anotas las visitas tú: no está conectado a tu caja y no envía mensajes. No prometemos ganancias.</p><h3>Français</h3><p>Sachez qui revient, qui s’éloigne, et ce que votre carte de fidélité vous coûte vraiment. Vous recevez un classeur Excel vide et un exemple déjà rempli, en français, anglais et espagnol. Vous notez les visites vous-même : il n’est pas relié à votre caisse et n’envoie aucun message. Nous ne promettons pas de gains.</p>")

# Exemple inventé et signalé comme tel : client, premier jour (après le début), rythme en jours, panier, arrêt (jour, 999 : jamais), points au départ, accord
DEBUT, JOUR = D.date(2026, 1, 5), D.date(2026, 12, 15)
REG = dict(taux=1, besoin=200, cout=6, marge=.65, rythme=45, retard=.5, perdu=180, effacer=1095, limite=.10, panier=25)
IDEES = [(150, 6), (100, 9)]
CLI = [("Amina B.", 2, 28, 42, 999, 60, 1), ("Lucas M.", 5, 35, 24, 999, 0, 1), ("Sofia R.", 9, 42, 68, 999, 0, 1), ("Hugo P.", 12, 30, 22, 240, 0, 1), ("Nadia K.", 1, 49, 75, 999, 120, 1), ("Carlos G.", 20, 33, 21, 999, 0, 0), ("Emma T.", 15, 56, 58, 999, 0, 1), ("Youssef A.", 25, 28, 20, 999, 0, 1),
 ("Laura V.", 31, 40, 62, 265, 0, 1), ("Marco D.", 36, 30, 23, 120, 0, 0), ("Inès C.", 44, 45, 70, 999, 0, 1), ("Paul J.", 50, 35, 22, 999, 0, 0), ("Fatou S.", 3, 38, 54, 255, 40, 1), ("Elena O.", 62, 60, 80, 999, 0, 1), ("Thomas W.", 70, 28, 21, 999, 0, 1), ("Chloé N.", 77, 42, 48, 130, 0, 1),
 ("Diego F.", 85, 31, 20, 999, 0, 1), ("Aïcha H.", 95, 50, 66, 999, 0, 0), ("Julia L.", 110, 45, 52, 270, 0, 0), ("Omar Z.", 118, 30, 22, 999, 0, 1), ("Clara E.", 140, 48, 60, 999, 0, 1), ("Adam Q.", 160, 28, 21, 999, 0, 1), ("Rosa I.", 175, 55, 72, 999, 0, 1), ("Victor U.", 190, 35, 23, 200, 0, 0),
 ("Lina X.", 215, 40, 50, 999, 0, 1), ("Samuel Y.", 240, 30, 22, 999, 0, 1), ("Maya D.", 262, 45, 64, 999, 0, 1), ("Noah B.", 285, 35, 24, 290, 0, 1), ("Alba M.", 318, 45, 55, 999, 0, 1), ("Karim T.", 330, 30, 22, 999, 0, 0)]

def visites():
    """Une année de visites inventées, toujours les mêmes : (jour, client, montant, récompenses données)."""
    h = random.Random(20261215); V = []; fin = (JOUR - DEBUT).days
    for i, (_, j, rythme, panier, arret, depart, _) in enumerate(CLI):
        pts = depart
        while j <= min(fin, arret):
            m = round(panier * h.uniform(.8, 1.25) * 2) / 2; r = 1 if pts >= REG["besoin"] and h.random() < .6 else None
            V.append((DEBUT + D.timedelta(days=j), i, m, r)); pts += int(m * REG["taux"]) - (REG["besoin"] if r else 0); j += max(5, round(rythme * h.uniform(.8, 1.2)))
    return sorted(V, key=lambda v: (v[0], v[1]))

def nom_fichier(lg, rempli): t = T[lg]; return f"{t['fichier']}-{t['ex'] if rempli else t['vide']}.xlsx"

def fabriquer(lg, rempli, chemin):
    t = T[lg]; k = Classeur(lg, t["nom"], t["feuilles"], VERSION); De, Ta, Cl, Vi, Ra, Re, Si, Mi, Ai = k.S; eur, ent = k.eur, k.ent
    R = lambda i: f"{k.q(0)}$B${12 + i}"                         # réglages, un par ligne
    COM, REC, MODE, TAUX, BES, COUT, TVA, MAR, DEB, RYT, RET, PER, EFF = [R(i) for i in (0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13)]; AUJ = f"{k.q(0)}$D$21"
    cl = lambda c: k.plage(2, c, P0, FC); vl = lambda c: k.plage(3, c, P0, FV); E, C, M = t["etats"], t["ctl"], t["modes"]; oui = t["oui"][0]
    # Départ
    k.tete(De, t["nom"], t["sous"], 4); k.largeurs(De, [56, 30, 4, 26])
    for i, x in enumerate(t["etapes"]): k.texte(De, 5 + i, 1, x, haut=36 if len(x) > 118 else 21, jusqua=4)
    k.texte(De, 10, 1, t["regle"], gras=True, encre="15204B", jusqua=4)
    vals = [t["commerce"] if rempli else None, t["recompense"] if rempli else None, M[0], REG["taux"], REG["besoin"] if rempli else 100, REG["cout"] if rempli else None, t["tva"], REG["marge"] if rempli else None, DEBUT if rempli else None, JOUR if rempli else None, REG["rythme"], REG["retard"], REG["perdu"], REG["effacer"]]
    for i, (n, v) in enumerate(zip(t["reg"], vals)):
        k.case(De, 12 + i, 1, n); k.case(De, 12 + i, 2, v, {3: "General", 4: "0", 5: eur, 6: "0.0%", 7: "0%", 8: k.jour, 9: k.jour, 10: "0", 11: "0%", 12: "0", 13: "0"}.get(i), saisie=True).alignment = Alignment(horizontal="left"); De.row_dimensions[12 + i].height = 24
    k.case(De, 21, 4, '=IF(B21="",TODAY(),B21)', k.jour).alignment = Alignment(horizontal="left")
    k.liste(De, "B14", '"' + ",".join(M) + '"'); k.nombre(De, "B15", 0, 1000); k.nombre(De, "B16", 1, 100000, "whole"); k.nombre(De, "B17", 0, 100000); k.nombre(De, "B18:B19", 0, 1); k.nombre(De, "B22", 1, 1000, "whole"); k.nombre(De, "B23", 0, 10); k.nombre(De, "B24:B25", 1, 10000, "whole")
    if rempli: k.texte(De, 27, 1, t["exemple"], gras=True, encre="8A1C10", haut=22, jusqua=4)
    k.texte(De, 28, 1, t["limites"], 12, encre=GRIS, haut=52, jusqua=4)
    # Clients. Colonnes O à U : calculs d'aide, cachés (O doublon, P première visite, Q récompenses données, R à rappeler, S prêtes, T meilleurs, U première visite d'un vrai nouveau)
    k.tete(Cl, t["feuilles"][2], t["cli_aide"], 14); k.entetes(Cl, 5, t["cli"], droite={5, 6, 7, 8, 9, 10, 11, 12, 13}); k.largeurs(Cl, [26, 28, 13, 14, 11, 10, 14, 11, 12, 13, 12, 11, 14, 19]); Cl.freeze_panes = "B6"; Cl.row_dimensions[5].height = 50
    for n in range(NC):
        r = P0 + n; p = CLI[n] if rempli and n < len(CLI) else None; v = f'A{r}=""'; rien = f'N(F{r})=0'
        for c, x, f in ((1, p and p[0], None), (2, p and f"client{n + 1}@example.com", None), (3, p and t["oui"][0 if p[6] else 1], None), (4, DEBUT + D.timedelta(days=p[1]) if p and p[6] else None, k.jour), (5, p and p[5] or None, "0")): k.case(Cl, r, c, x, f, saisie=True)
        k.case(Cl, r, 6, f'=IF({v},"",COUNTIFS({vl("B")},A{r},{vl("E")},"{C[0]}"))', "0"); k.case(Cl, r, 7, f'=IF({rien},"",SUMPRODUCT(MAX(({vl("H")}={n + 1})*{vl("G")})))', k.jour); k.case(Cl, r, 8, f'=IF({rien},"",{AUJ}-G{r})', "0")
        k.case(Cl, r, 9, f'=IF({v},"",IF(N(F{r})>=3,MAX(1,ROUND((G{r}-P{r})/(F{r}-1),0)),{RYT}))', "0"); k.case(Cl, r, 10, f'=IF({v},"",SUMIFS({vl("C")},{vl("B")},A{r},{vl("E")},"{C[0]}"))', eur); k.case(Cl, r, 11, f'=IF({rien},"",J{r}/F{r})', eur)
        k.case(Cl, r, 12, f'=IF({v},"",N(E{r})+SUMIFS({vl("F")},{vl("B")},A{r},{vl("E")},"{C[0]}")-Q{r}*{BES})', "0", gras=True); k.case(Cl, r, 13, f'=IF({v},"",IF(N({BES})<=0,0,MAX(0,INT(L{r}/{BES}))))', '0;-0;"–"', gras=True)
        tard = f'I{r}*(1+{RET})'
        k.case(Cl, r, 14, f'=IF({v},"",IF(OR(O{r}>1,L{r}<0),"{E[0]}",IF(F{r}=0,"{E[1]}",IF(H{r}>{EFF},"{E[2]}",IF(H{r}>MAX({PER},{tard}),"{E[3]}",IF(H{r}>{tard},"{E[4]}",IF(AND(F{r}=1,N(E{r})=0),"{E[5]}","{E[6]}")))))))', gras=True, texte=True)
        for c, f in ((15, f'=IF({v},0,COUNTIF({cl("A")},A{r}))'), (16, f'=IF({rien},"",100000-SUMPRODUCT(MAX(({vl("H")}={n + 1})*({vl("G")}>0)*(100000-{vl("G")}))))'), (17, f'=IF({v},0,SUMIFS({vl("D")},{vl("B")},A{r},{vl("E")},"{C[0]}"))'), (18, f'=IF(N{r}="{E[4]}",J{r}-ROW()/1000000,"")'), (19, f'=IF(AND(N(M{r})>0,N{r}<>"{E[0]}",N{r}<>"{E[2]}"),L{r}-ROW()/1000000,"")'), (20, f'=IF(N(J{r})>0,J{r}-ROW()/1000000,"")'), (21, f'=IF(N(E{r})=0,P{r},"")')): Cl.cell(r, c, f)
    for c in "OPQRSTU": Cl.column_dimensions[c].hidden = True
    k.liste(Cl, f"C{P0}:C{FC}", '"' + ",".join(t["oui"]) + '"'); k.nombre(Cl, f"E{P0}:E{FC}", 0, 1000000)
    COUL = list(zip(E, (ROUGE, NEUTRE, ROUGE, NEUTRE, JAUNE, BLEU, VERT))); k.couleurs(Cl, f"N{P0}:N{FC}", f"$N{P0}", COUL); Cl.auto_filter.ref = f"A5:N{FC}"
    # Visites. G : date comptée ; H : ligne du client
    k.tete(Vi, t["feuilles"][3], t["vis_aide"], 6); k.entetes(Vi, 5, t["vis"], droite={3, 4, 6}); k.largeurs(Vi, [16, 30, 16, 16, 18, 15]); Vi.freeze_panes = "A6"; V = visites() if rempli else []
    for n in range(NV):
        r = P0 + n; m = V[n] if n < len(V) else None; bon = f'E{r}="{C[0]}"'
        for c, x, f in ((1, m and m[0], k.jour), (2, m and CLI[m[1]][0], None), (3, m and m[2], eur), (4, m and m[3], "0")): k.case(Vi, r, c, x, f, saisie=True)
        k.case(Vi, r, 5, f'=IF(AND(A{r}="",B{r}="",C{r}="",D{r}=""),"",IF(NOT(ISNUMBER(A{r})),"{C[1]}",IF(OR(A{r}<{DEB},A{r}>{AUJ}),"{C[1]}",IF(H{r}=0,"{C[2]}",IF(OR(AND(C{r}="",{MODE}<>"{M[1]}"),AND(C{r}<>"",NOT(ISNUMBER(C{r}))),N(C{r})<0),"{C[3]}",IF(OR(AND(D{r}<>"",NOT(ISNUMBER(D{r}))),N(D{r})<0,N(D{r})<>INT(N(D{r}))),"{C[4]}","{C[0]}"))))))')
        k.case(Vi, r, 6, f'=IF({bon},IF({MODE}="{M[1]}",1,INT(ROUND(N(C{r})*{TAUX},6))),"")', "0"); Vi.cell(r, 7, f'=IF({bon},INT(A{r}),0)'); Vi.cell(r, 8, f'=IF(B{r}="",0,IFERROR(MATCH(B{r},{cl("A")},0),0))')
    for c in "GH": Vi.column_dimensions[c].hidden = True
    k.liste(Vi, f"B{P0}:B{FV}", "=" + cl("A"), souple=True); k.nombre(Vi, f"C{P0}:C{FV}", 0, 1000000); k.nombre(Vi, f"D{P0}:D{FV}", 0, 100, "whole"); k.couleurs(Vi, f"E{P0}:E{FV}", f"$E{P0}", [(C[0], VERT)] + [(x, ROUGE) for x in C[1:]])
    def rang(s, r, n, cle, cols):
        s.cell(r, 26, f'=IF(COUNT({cl(cle)})<{n},0,MATCH(LARGE({cl(cle)},{n}),{cl(cle)},0))'); s.column_dimensions["Z"].hidden = True
        for c, (src, f) in cols.items(): k.case(s, r, c, f'=IF($Z{r}=0,"",INDEX({cl(src)},$Z{r}){"&" + chr(34) * 2 if src == "B" else ""})', f, gras=c == 2 and s in (Ra, Re))
    def centrer(s, r, fin):
        for c in range(1, fin + 1): a = s.cell(r, c).alignment; s.cell(r, c).alignment = Alignment(horizontal=a.horizontal, indent=a.indent, wrap_text=c == fin, vertical="center")
    X1, X2 = k.q(4) + "$B$5", k.q(5) + "$B$8"
    def message(r, texte):
        x = texte
        for cle, v in zip(t["mots"], (f'INDEX({cl("A")},Z{r})', COM, f'({BES}-MOD(MAX(0,INDEX({cl("L")},Z{r})),MAX(1,{BES})))', REC)): x = f'SUBSTITUTE({x},"{cle}",{v})'
        return f'=IF(Z{r}=0,"",IF(INDEX({cl("C")},Z{r})="{oui}",{x},"{t["non"]}"))'
    def zone(s, r, x, fin):
        k.case(s, r, 1, t["modele"], gras=True).alignment = Alignment(vertical="center"); s.merge_cells(start_row=r, start_column=2, end_row=r, end_column=fin); k.case(s, r, 2, x, saisie=True).alignment = Alignment(wrap_text=True, vertical="center"); s.row_dimensions[r].height = 42
    # À rappeler
    k.tete(Ra, t["feuilles"][4], t["rap_aide"], 8); zone(Ra, 5, t["m1"], 8); k.entetes(Ra, 7, t["rap"], droite={4, 5, 6, 7}); k.largeurs(Ra, [12, 22, 27, 14, 11, 12, 13, 88]); Ra.freeze_panes = "C8"
    for n in range(1, NL + 1):
        r = 7 + n; rang(Ra, r, n, "R", {2: ("A", None), 3: ("B", None), 4: ("G", k.jour), 5: ("H", "0"), 6: ("I", "0"), 7: ("J", eur)}); k.case(Ra, r, 1, f'=IF(Z{r}=0,"",{n})').alignment = Alignment(horizontal="left")
        k.case(Ra, r, 8, message(r, f'IF(INDEX({cl("M")},Z{r})>0,{X2},{X1})')).alignment = Alignment(wrap_text=True, vertical="top", indent=1)
        centrer(Ra, r, 8)
        if rempli and n <= 5: Ra.row_dimensions[r].height = 36
    # Récompenses prêtes
    k.tete(Re, t["feuilles"][5], t["rec_aide"], 7); k.largeurs(Re, [21, 23, 28, 12, 14, 15, 88]); zone(Re, 8, t["m2"], 7)
    k.chiffres(Re, 5, t["rec_t"], [(f'=COUNT({cl("S")})', "0"), (f'=SUMIFS({cl("M")},{cl("S")},">0")', "0"), (f'=B6*N({COUT})', eur)]); k.entetes(Re, 10, t["rec"], droite={4, 5, 6}); Re.freeze_panes = "C11"
    for n in range(1, NL + 1):
        r = 10 + n; rang(Re, r, n, "S", {2: ("A", None), 3: ("B", None), 4: ("L", "0"), 5: ("M", "0"), 6: ("G", k.jour)}); k.case(Re, r, 1, f'=IF(Z{r}=0,"",{n})').alignment = Alignment(horizontal="left")
        Re.cell(r, 6).value = f'=IF($Z{r}=0,"",INDEX({cl("G")},$Z{r}))'; k.case(Re, r, 7, message(r, X2)).alignment = Alignment(wrap_text=True, vertical="top", indent=1)
        centrer(Re, r, 7)
        if rempli and n <= 12: Re.row_dimensions[r].height = 36
    # Ma récompense : aujourd'hui et deux idées
    k.tete(Si, t["feuilles"][6], t["sim_aide"], 4); k.largeurs(Si, [52, 22, 22, 22]); k.case(Si, 5, 1, t["lim"], gras=True); k.case(Si, 5, 2, REG["limite"], "0%", saisie=True); k.nombre(Si, "B5", 0, 1); k.case(Si, 6, 1, t["pan"]); k.case(Si, 6, 2, None, eur, saisie=True); k.nombre(Si, "B6", 0, 1000000)
    k.entetes(Si, 8, t["sim_h"], droite={2, 3, 4}); Si.row_dimensions[8].height = 26
    PAN = f'IF(COUNTIFS({vl("E")},"{C[0]}",{vl("C")},">0")=0,N($B$6),SUMIFS({vl("C")},{vl("E")},"{C[0]}")/COUNTIFS({vl("E")},"{C[0]}",{vl("C")},">0"))'
    for i, x in enumerate(t["sim"]): k.case(Si, 9 + i, 1, x, gras=i in (6, 8)); Si.row_dimensions[9 + i].height = 24
    for j, c in enumerate("BCD"):
        a = IDEES[j - 1] if j and rempli else (None, None)
        k.case(Si, 9, 2 + j, a[0] if j else f"=N({BES})", "0", saisie=bool(j)); k.case(Si, 10, 2 + j, a[1] if j else f"=N({COUT})", eur, saisie=bool(j)); non = f'OR(N({c}9)<=0,N({c}10)<=0,N({MAR})<=0,N({c}11)<=0)'
        k.case(Si, 11, 2 + j, f'=IF(N({c}9)<=0,"",IF({MODE}="{M[1]}",{c}9*{PAN},IF(N({TAUX})>0,{c}9/{TAUX},"")))', eur); k.case(Si, 12, 2 + j, f'=IF(OR(N({c}11)<=0,{PAN}<=0),"",ROUNDUP(ROUND({c}11/{PAN},6),0))', "0")
        k.case(Si, 13, 2 + j, f'=IF({non},"",{c}11/(1+{TVA}))', eur); k.case(Si, 14, 2 + j, f'=IF({non},"",{c}13*{MAR})', eur); k.case(Si, 15, 2 + j, f'=IF({non},"",{c}14-{c}10)', eur, gras=True); k.case(Si, 16, 2 + j, f'=IF({non},"",{c}10/{c}14)', "0%")
        k.case(Si, 17, 2 + j, f'=IF({non},"",IF({c}15<0,"{t["sim_a"][2]}",IF({c}16>$B$5,"{t["sim_a"][1]}","{t["sim_a"][0]}")))', gras=True).alignment = Alignment(horizontal="right"); k.case(Si, 18, 2 + j, f'=IF(OR({non},N($B$5)<=0),"",ROUNDUP(ROUND({c}10/$B$5/({c}14/{c}9),6),0))', "0")
    k.nombre(Si, "C9:D9", 1, 100000, "whole"); k.nombre(Si, "C10:D10", 0, 1000000); k.couleurs(Si, "B17:D17", "B17", list(zip(t["sim_a"], (VERT, JAUNE, ROUGE)))); k.texte(Si, 20, 1, t["sim_note"], 12, encre=GRIS, haut=36, jusqua=4)
    # Mois : les douze derniers
    k.tete(Mi, t["feuilles"][7], t["moi_aide"], 7); k.entetes(Mi, 5, t["moi"], droite=set(range(2, 8))); k.largeurs(Mi, [16] + [18] * 6); un = lambda x: f'DATE(YEAR({x}),MONTH({x}),1)'
    for n in range(12):
        r = 6 + n; k.case(Mi, r, 1, f'=IF({DEB}="","",EDATE(MAX({un(DEB)},EDATE({un(AUJ)},-11)),{n}))', "mm/yyyy").alignment = Alignment(horizontal="left"); v = f'IF(A{r}="",TRUE,A{r}>{AUJ})'; dans = lambda p: f'{p},">="&A{r},{p},"<"&EDATE(A{r},1)'; ok = f'{vl("E")},"{C[0]}"'
        for c, f, x in ((2, f'COUNTIFS({ok},{dans(vl("A"))})', "0"), (3, f'SUMIFS({vl("C")},{ok},{dans(vl("A"))})', eur), (4, f'COUNTIFS({dans(cl("U"))})', "0"), (5, f'B{r}-D{r}', "0"), (6, f'SUMIFS({vl("D")},{ok},{dans(vl("A"))})', "0"), (7, f'F{r}*N({COUT})', eur)): k.case(Mi, r, c, f'=IF({v},"",{f})', x)
    # Tableau de bord
    k.tete(Ta, t["feuilles"][1], t["tab_aide"], 6); k.largeurs(Ta, [30, 21, 21, 21, 23, 21])
    k.chiffres(Ta, 5, t["tab"], [(f'=COUNTIF({cl("A")},"?*")', "0"), (f'=COUNTIF({cl("G")},">"&({AUJ}-30))', "0"), (f'=COUNTIF({cl("N")},"{E[4]}")', "0"), (f'=COUNT({cl("S")})', "0"), (f'=IF(COUNTIF({cl("F")},">0")=0,0,COUNTIF({cl("F")},">1")/COUNTIF({cl("F")},">0"))', "0%"),
        (f'=COUNTIF({cl("N")},"{E[0]}")+COUNTIF({cl("N")},"{E[2]}")+COUNTIF({vl("E")},"?*")-COUNTIF({vl("E")},"{C[0]}")', "0")])
    k.titre(Ta, 8, t["t_rap"]); k.entetes(Ta, 9, t["col_r"], droite={2, 3, 4}); k.titre(Ta, 16, t["t_best"]); k.entetes(Ta, 17, t["col_b"], droite={2, 3})
    for s0 in (9, 17): Ta.row_dimensions[s0].height = 24
    for n in range(1, 6): rang(Ta, 9 + n, n, "R", {1: ("A", None), 2: ("G", k.jour), 3: ("H", "0"), 4: ("J", eur)}); rang(Ta, 17 + n, n, "T", {1: ("A", None), 2: ("F", "0"), 3: ("J", eur), 4: ("N", None)}); Ta.cell(17 + n, 4).alignment = Alignment(indent=1)
    k.couleurs(Ta, "D18:D22", "$D18", COUL)
    g = BarChart(); g.type = "col"; g.grouping = "stacked"; g.overlap = 100; g.title = t["g_mois"]; g.title.overlay = False; g.legend.position = "b"
    from openpyxl.chart import Series
    for c, nom, encre in ((5, t["g_s"][1], "15204B"), (4, t["g_s"][0], "E0A100")): s = Series(Reference(Mi, min_col=c, min_row=6, max_row=17), title=nom); s.graphicalProperties.solidFill = encre; g.series.append(s)
    g.set_categories(Reference(Mi, min_col=1, min_row=6, max_row=17)); g.height, g.width = 8.4, 24.5; g.gapWidth = 60; g.x_axis.number_format = "mm/yy"; g.x_axis.delete = g.y_axis.delete = False; g.y_axis.number_format = "0"; g.y_axis.majorGridlines.spPr = GraphicalProperties(ln=LineProperties(solidFill="E3E7F4")); Ta.add_chart(g, "A25")
    # Aide
    k.tete(Ai, t["feuilles"][8], t["sous"], 2); k.largeurs(Ai, [44, 92])
    for n, (qn, rp) in enumerate(t["aide"]): k.texte(Ai, 5 + n, 1, qn, gras=True, encre="15204B", haut=56); k.texte(Ai, 5 + n, 2, rp)
    k.finir(chemin)

if __name__ == "__main__":
    d = sys.argv[1]; os.makedirs(d, exist_ok=True)
    for lg in sys.argv[2:] or T:
        for rempli in (True, False): f = os.path.join(d, nom_fichier(lg, rempli)); fabriquer(lg, rempli, f); figer(f); print(f)
