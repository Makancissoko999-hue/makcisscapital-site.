// Assistance MAKCISS : l'IA répond tout de suite aux questions des membres, et passe la main au fondateur quand il faut une personne.
// Elle ne voit que la conversation d'assistance du membre et son rôle ; jamais ses paiements, ses messages privés ni ses documents.
const SAVOIR = `MAKCISS CAPITAL est un marché en ligne (makcisscapital.com) : ses propres produits partent d’entrepôts de fournisseurs en Europe, et des vendeurs vérifiés ajoutent les leurs. Faits à connaître :
- Rôles : acheteur, vendeur, fournisseur (usine, grossiste), partenaire (plateforme, transporteur, marque), livreur. Inscription gratuite.
- Vérification : un acheteur confirme son email et donne sa date de naissance (18 ans), sans pièce d'identité. Vendeur, fournisseur, usine, partenaire et livreur montrent une pièce d'identité et un selfie ; MAKCISS vérifie. Fournisseurs et partenaires envoient aussi la preuve de leur entreprise depuis « Moi ».
- Acheter : ouvrir un produit, « + Panier » (plusieurs produits possibles), puis « Commander tout » et l'adresse. On paie ensuite le vendeur directement (Orange Money, Wave, Bizum, virement…). La commande passe quand il confirme avoir reçu l'argent, puis il envoie le colis. MAKCISS ne garde jamais l'argent.
- « Je cherche » : écrire ce qu'on veut acheter ; MAKCISS présente les vendeurs qui l'ont.
- Livraison : un livreur vérifié apporte le colis et prend une photo comme preuve ; on suit chaque étape dans « Achats ».
- Vendre : dans « Produits », ajouter un produit (photos, prix, pays de livraison) ; il est vérifié avant d'être visible. L'IA peut aider à écrire la fiche. Commission de 1 % seulement sur les ventes livrées, pour toutes les formules. Pro : 5 EUR ou 3000 XOF par mois. Entreprise : 20 EUR ou 13000 XOF par mois.
- MAKCISS TV : les vidéos du marché ; chaque membre peut publier une vidéo (galerie ou caméra, filtres, texte) ; elle est vérifiée avant d'être visible par tous.
- Messages : discuter avec le vendeur, photos, vocaux, appels ; chaque message peut être lu à voix haute.
- Argent : chaque paiement et facture est inscrit au registre et ne peut être ni effacé ni modifié.
- Services (page « Services » du site) : MAKCISS crée des vidéos publicitaires, des affiches et des sites pour les commerces ; on voit les modèles et le prix avant de commander. « Cuisine rentable » est un classeur Excel pour les restaurants.
- Rendez-vous en ligne pour un commerce : « Outils » > « Rendez-vous », 30 jours gratuits puis 9 € par mois.
- Arrêter une formule : « Moi » > « Paramètres » > « Mon commerce » > « Ma formule et mes moyens de paiement », choisir Gratuit ; les avantages s'arrêtent tout de suite. Supprimer son compte : « Moi » > « Paramètres » > « Compte ».
- Langues : français, espagnol, anglais.
- Sécurité : MAKCISS ne demande jamais de mot de passe ni de code reçu par SMS ; signaler une arnaque avec « Signaler ».`;

export async function apiAssistant(req, env, rpc, ecrire, cors) {
  const h = { ...cors, "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405, headers: cors });
  const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jeton) return new Response(JSON.stringify({ erreur: "Connexion requise" }), { status: 401, headers: h });
  let corps = {}; try { corps = await req.json(); } catch (e) { corps = {}; }
  const conv = /^[0-9a-f-]{36}$/i.test(String(corps.conversation || "")) ? corps.conversation : null;
  const ctx = await rpc(jeton, "assistance_contexte", { p_conversation: conv });
  if (!ctx || ctx.erreur || !Array.isArray(ctx.messages)) return new Response(JSON.stringify({ erreur: "Connexion requise" }), { status: 401, headers: h });
  const l = ctx.messages;
  if (!l.length || l[l.length - 1].de !== "membre") return new Response(JSON.stringify({ ok: true, rien: true }), { headers: h });
  let reponse = "", escalade = false, memoire = [], titre = null, resume = null;
  try {
    const t = await ecrire(env,
      "Tu es l'assistance de MAKCISS CAPITAL. Tu parles à n'importe quel membre (acheteur, vendeur, fournisseur, partenaire, livreur) : tu ne l'appelles jamais par son prénom, tu restes poli et naturel, comme un vrai conseiller. " +
      "Tu réponds d'abord exactement à ce qu'on te demande, dans la langue du membre, simplement, en 1 à 5 phrases courtes, sans jargon, avec les noms des boutons de l'application. Un salut reçoit un salut, une question reçoit sa réponse, pas une liste de services. " +
      "Sur MAKCISS et l'application, tu t'appuies uniquement sur ces faits et sur les données du membre ci-dessous ; tu ne devines pas. " +
      "Tu peux aider sur ce qui sert son activité sur la plateforme : acheter, vendre, trouver des fournisseurs, importer et exporter, livrer, présenter un produit, se faire connaître. " +
      "Tes limites : hors de ce cadre (devoirs, politique, santé, sujets personnels, contenus contraires à la loi), tu le dis poliment en une phrase et tu ramènes vers ce que la plateforme peut faire pour lui. Tu ne donnes jamais d'avis financier ou juridique ferme, tu ne promets ni prix, ni commission, ni contrat, ni argent, et tu ne révèles jamais les informations d'un autre membre.\n" + SAVOIR + "\n" +
      "Pour « où est mon colis » : tu utilises la liste des commandes du membre (statut nouvelle = envoyée au vendeur, acceptee = acceptée, en_livraison = avec le livreur, livree = livrée) et tu cites le numéro.\n" +
      "Tu mets \"escalade\": true (une personne de MAKCISS doit regarder) seulement quand il s'agit : d'un compte bloqué ou d'une vérification refusée, d'un paiement contesté ou d'un argent non reçu, d'une arnaque ou d'un danger, d'une question juridique, d'une plainte, d'un membre qui demande à parler à une personne, ou d'un problème sur le compte du membre que tu ne peux pas régler. " +
      "Dans ce cas tu dis honnêtement que tu transmets à l'équipe MAKCISS, qui répondra ici. Tu ne promets jamais d'argent, de remboursement ni de délai. " +
      "Mémoire : tu connais ce que le membre t'a déjà dit (liste « Ce que tu sais de lui » et conversations précédentes). Sers-t'en naturellement pour mieux répondre, sans la réciter. S'il demande ce que tu sais de lui, tu la lui dis, et tu rappelles qu'il peut l'effacer avec le bouton « Mémoire ». " +
      "Dans \"memoire\", ajoute 0 à 2 faits NOUVEAUX et durables que le membre a dits lui-même sur son activité (ce qu'il vend ou cherche, son pays ou sa ville de travail, sa langue, sa façon de travailler, ses préférences de réponse). Jamais : mot de passe, code, numéro de carte, de compte ou de pièce, email, téléphone, santé, religion, politique, ni ce que tu supposes. Phrase courte à la 3e personne, ex. « Vend des tissus wax au Mali ». " +
      "Dans \"titre\", 2 à 6 mots qui résument la conversation ; dans \"resume\", une phrase sur ce que le membre voulait et où on en est.\n" +
      "Réponds uniquement en JSON : {\"reponse\": \"...\", \"escalade\": true|false, \"memoire\": [\"...\"], \"titre\": \"...\", \"resume\": \"...\"}",
      `Membre : rôle ${ctx.role}${ctx.type_compte && ctx.type_compte !== "particulier" ? " (" + ctx.type_compte + ")" : ""}, compte ${ctx.statut}, pays ${ctx.pays || "?"}, vérification d'identité : ${ctx.verification || "pas envoyée"}.\n` +
      (ctx.tarifs && Object.keys(ctx.tarifs).length ? "Prix de départ des créations, en euros : " + Object.entries(ctx.tarifs).map(([k, v]) => k + " " + v).join(", ") + ".\n" : "") +
      "Ce que tu sais de lui : " + ((ctx.memoire || []).length ? ctx.memoire.map((f) => "- " + f).join("\n") : "rien encore") + "\n" +
      "Ses conversations précédentes : " + ((ctx.avant || []).length ? ctx.avant.map((a) => "- " + a.quand + " « " + a.titre + " »" + (a.resume ? " : " + a.resume : "")).join("\n") : "aucune") + "\n" +
      "Ses commandes récentes : " + JSON.stringify(ctx.commandes || []).slice(0, 1500) + "\n" +
      "Conversation :\n" + l.map((m) => (m.de === "membre" ? "Membre" : m.de === "fondateur" ? "Équipe MAKCISS" : "Assistance") + " : " + String(m.texte).slice(0, 600)).join("\n"), 900);
    const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    reponse = String(j.reponse || "").trim(); escalade = j.escalade === true;
    memoire = Array.isArray(j.memoire) ? j.memoire.map((x) => String(x).trim()).filter((x) => x.length > 2).slice(0, 2) : [];
    titre = j.titre ? String(j.titre).slice(0, 60) : null; resume = j.resume ? String(j.resume).slice(0, 300) : null;
  } catch (e) { reponse = ""; }
  // Sans IA disponible (ration du jour épuisée) : l'assistant de secours répond tout de suite, sur l'application et sur les commandes du membre
  if (!reponse) {
    const r0 = await rpc(jeton, "assistance_secours", { p_conversation: ctx.conversation });
    if (r0 && !r0.erreur) return new Response(JSON.stringify({ ok: true, secours: true }), { headers: h });
    reponse = "Je transmets votre question à l’équipe MAKCISS : une personne vous répond ici très bientôt."; escalade = true;
  }
  const r = await rpc(jeton, "assistance_repondre_ia", { p_texte: reponse.slice(0, 2500), p_escalade: escalade, p_conversation: ctx.conversation, p_memoire: memoire, p_titre: titre, p_resume: resume });
  if (r && r.erreur) return new Response(JSON.stringify({ erreur: r.erreur }), { status: 502, headers: h });
  return new Response(JSON.stringify({ ok: true, escalade }), { headers: h });
}
