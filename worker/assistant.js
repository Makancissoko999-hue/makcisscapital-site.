// Assistance MAKCISS : l'IA répond tout de suite aux questions des membres, et passe la main au fondateur quand il faut une personne.
// Elle ne voit que la conversation d'assistance du membre et son rôle ; jamais ses paiements, ses messages privés ni ses documents.
const SAVOIR = `MAKCISS CAPITAL est un marché mondial sans stock (makcisscapital.com). Faits à connaître :
- Rôles : acheteur, vendeur, fournisseur (usine, grossiste), partenaire (plateforme, transporteur, marque), livreur. Inscription gratuite.
- Vérification : chaque compte confirme son email puis montre une pièce d'identité et un selfie ; MAKCISS vérifie. Fournisseurs et partenaires envoient aussi la preuve de leur entreprise depuis « Moi ».
- Acheter : ouvrir un produit, « + Panier » (plusieurs produits possibles), puis « Commander tout » et l'adresse. On paie directement le vendeur (à la livraison, Orange Money, Wave, Bizum, virement…). MAKCISS ne garde jamais l'argent.
- « Je cherche » : écrire ce qu'on veut acheter ; MAKCISS présente les vendeurs qui l'ont.
- Livraison : un livreur vérifié apporte le colis et prend une photo comme preuve ; on suit chaque étape dans « Achats ».
- Vendre : dans « Produits », ajouter un produit (photos, prix, pays de livraison) ; il est vérifié avant d'être visible. L'IA peut aider à écrire la fiche. Commission de 5 % seulement sur les ventes livrées (formule Gratuit). Pro : 5 EUR ou 3000 XOF par mois, commission 3 %. Entreprise : 20 EUR ou 13000 XOF par mois, commission 1,5 %.
- MAXIS TV : les vidéos du marché ; chaque membre peut publier une vidéo (galerie ou caméra, filtres, texte) ; elle est vérifiée avant d'être visible par tous.
- Messages : discuter avec le vendeur, photos, vocaux, appels ; chaque message peut être lu à voix haute.
- Argent : chaque paiement et facture est inscrit au registre et ne peut être ni effacé ni modifié.
- Langues : français, espagnol, anglais.
- Sécurité : MAKCISS ne demande jamais de mot de passe ni de code reçu par SMS ; signaler une arnaque avec « Signaler ».`;

export async function apiAssistant(req, env, rpc, ecrire, cors) {
  const h = { ...cors, "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405, headers: cors });
  const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jeton) return new Response(JSON.stringify({ erreur: "Connexion requise" }), { status: 401, headers: h });
  const ctx = await rpc(jeton, "assistance_contexte", {});
  if (!ctx || ctx.erreur || !Array.isArray(ctx.messages)) return new Response(JSON.stringify({ erreur: "Connexion requise" }), { status: 401, headers: h });
  const l = ctx.messages;
  if (!l.length || l[l.length - 1].de !== "membre") return new Response(JSON.stringify({ ok: true, rien: true }), { headers: h });
  let reponse = "", escalade = false;
  try {
    const t = await ecrire(env,
      "Tu es l'assistance de MAKCISS CAPITAL. Tu réponds dans la langue du membre, simplement, en 2 à 5 phrases courtes, sans jargon, avec les noms des boutons de l'application. " +
      "Tu t'appuies uniquement sur ces faits ; si tu ne sais pas, tu ne devines pas.\n" + SAVOIR + "\n" +
      "Tu mets \"escalade\": true (une personne de MAKCISS doit regarder) quand il s'agit : d'un compte bloqué ou d'une vérification refusée, d'un paiement contesté ou d'un argent non reçu, d'une arnaque ou d'un danger, d'une question juridique, d'une plainte, ou de quelque chose que les faits ne couvrent pas. " +
      "Dans ce cas tu dis honnêtement que tu transmets à l'équipe MAKCISS, qui répondra ici. Tu ne promets jamais d'argent, de remboursement ni de délai. " +
      "Réponds uniquement en JSON : {\"reponse\": \"...\", \"escalade\": true|false}",
      `Membre : rôle ${ctx.role}${ctx.type_compte && ctx.type_compte !== "particulier" ? " (" + ctx.type_compte + ")" : ""}, compte ${ctx.statut}, pays ${ctx.pays || "?"}, prénom ${ctx.prenom || "?"}.\n` +
      "Conversation :\n" + l.map((m) => (m.de === "membre" ? "Membre" : m.de === "fondateur" ? "Équipe MAKCISS" : "Assistance") + " : " + String(m.texte).slice(0, 600)).join("\n"), 700);
    const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    reponse = String(j.reponse || "").trim(); escalade = j.escalade === true;
  } catch (e) { reponse = ""; }
  if (!reponse) { reponse = "Je transmets votre question à l’équipe MAKCISS : une personne vous répond ici très bientôt."; escalade = true; }
  const r = await rpc(jeton, "assistance_repondre_ia", { p_texte: reponse.slice(0, 2500), p_escalade: escalade });
  if (r && r.erreur) return new Response(JSON.stringify({ erreur: r.erreur }), { status: 502, headers: h });
  return new Response(JSON.stringify({ ok: true, escalade }), { headers: h });
}
